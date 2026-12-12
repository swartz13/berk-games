/**
 * Rubik Küp — three.js ile gerçek 3D küp (2x2, 3x3, 4x4).
 * Bir yüzü parmakla kaydır: o katman parmağı takip ederek döner. Boş alanda kaydır: küpün etrafında dön.
 * Geri al, karıştır ve otomatik çöz (tüm hamleleri tersinden oynatır).
 */
(function () {
    'use strict';
    const T = window.THREE;
    if (!T) return;

    const MODES = [
        { id: '2', n: 2, scramble: 10, label: '2x2 Mini', sub: 'Isınma turu' },
        { id: '3e', n: 3, scramble: 5, label: '3x3 Başlangıç', sub: 'Sadece 5 hamle karışık' },
        { id: '3', n: 3, scramble: 22, label: '3x3 Klasik', sub: 'Gerçek Rubik küpü' },
        { id: '4', n: 4, scramble: 34, label: '4x4 Usta', sub: 'Zorlu' },
    ];
    // yüz renkleri: sağ, sol, üst, alt, ön, arka
    const COLORS = { px: 0xE8262E, nx: 0xFF8A1C, py: 0xF4F4F4, ny: 0xFFD21F, pz: 0x1DB954, nz: 0x1E6FE8 };
    const AXES = ['x', 'y', 'z'];
    const VEC = { x: new T.Vector3(1, 0, 0), y: new T.Vector3(0, 1, 0), z: new T.Vector3(0, 0, 1) };
    const QUARTER = Math.PI / 2;

    function roundedRect(size, r) {
        const s = new T.Shape(), h = size / 2;
        s.moveTo(-h + r, -h);
        s.lineTo(h - r, -h); s.quadraticCurveTo(h, -h, h, -h + r);
        s.lineTo(h, h - r); s.quadraticCurveTo(h, h, h - r, h);
        s.lineTo(-h + r, h); s.quadraticCurveTo(-h, h, -h, h - r);
        s.lineTo(-h, -h + r); s.quadraticCurveTo(-h, -h, -h + r, -h);
        return s;
    }
    const fmtTime = (t) => {
        const s = Math.floor(t);
        return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    };

    class Rubik extends BG.Game {
        constructor(host, meta) {
            super(host, meta);
            this.prog = BG.store.get('rubik', { best: {}, solves: 0 });
            // WebGL tuvali 2D tuvalin altında; 2D tuval dokunmaları ve konfetiyi taşır
            this.gl = BG.el('canvas', 'rb-gl');
            this.root.insertBefore(this.gl, this.canvas);
            this.renderer = new T.WebGLRenderer({ canvas: this.gl, antialias: true, alpha: true });
            this.renderer.setClearColor(0x000000, 0);
            this.scene = new T.Scene();
            this.camera = new T.PerspectiveCamera(38, 1, 0.1, 100);
            this.scene.add(new T.AmbientLight(0xffffff, 0.55));
            const key = new T.DirectionalLight(0xffffff, 0.75);
            key.position.set(5, 9, 7);
            const fill = new T.DirectionalLight(0xbfd4ff, 0.35);
            fill.position.set(-7, -4, -5);
            this.scene.add(key, fill);
            this.cube = new T.Group();
            this.pivot = new T.Group();
            this.scene.add(this.cube, this.pivot);
            this.ray = new T.Raycaster();
            this.theta = -0.62;
            this.phi = 0.95;

            this.hudEl = this.hud(`<div class="g-pill"><small>Süre</small><b class="tm">0:00</b></div><div class="g-pill"><small>Hamle</small><b class="mv">0</b></div><div class="g-pill"><small>En İyi</small><b class="bs">-</b></div>`);
            this.$tm = this.hudEl.querySelector('.tm');
            this.$mv = this.hudEl.querySelector('.mv');
            this.$bs = this.hudEl.querySelector('.bs');
            const bar = BG.el('div', 'rb-bar');
            bar.innerHTML = `<button data-a="undo">${BG.icon.undo}<span>Geri Al</span></button><button data-a="mix">${BG.icon.restart}<span>Karıştır</span></button>` +
                `<button data-a="solve">${BG.icon.star}<span>Çöz</span></button><button data-a="mode">${BG.icon.gear}<span>Boyut</span></button>`;
            this.ui.appendChild(bar);
            this.$hint = BG.el('div', 'rb-hint', 'Bir yüzü kaydır: katman döner · Boşlukta kaydır: küpü çevir');
            this.ui.appendChild(this.$hint);
            bar.querySelectorAll('button').forEach((b) => BG.tap(b, () => this.action(b.dataset.a)));

            this.mats = {};
            for (const k in COLORS) this.mats[k] = new T.MeshPhongMaterial({ color: COLORS[k], shininess: 70, specular: 0x333333 });
            this.bodyMat = new T.MeshPhongMaterial({ color: 0x141418, shininess: 30, specular: 0x222222 });
            this.queue = [];
            this.anim = null;
            this.history = [];
            this.scrambleMoves = [];
            this.state = 'menu';
            this.onResize();
            this.build(3);
            this.after(0.3, () => this.showModes());
        }
        onDestroy() {
            this.scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
            for (const k in this.mats) this.mats[k].dispose();
            this.bodyMat.dispose();
            this.renderer.dispose();
            try { this.renderer.forceContextLoss(); } catch (e) { /* yok say */ }
        }
        onResize() {
            if (!this.renderer) return;
            this.renderer.setPixelRatio(this.dpr);
            this.renderer.setSize(this.w, this.h, false);
            this.gl.style.width = this.w + 'px';
            this.gl.style.height = this.h + 'px';
            this.camera.aspect = this.w / this.h;
            this.placeCamera();
        }
        placeCamera() {
            const n = this.n || 3;
            // küpü saran küre ekranın dar kenarına sığsın (dikey ekranda genişlik belirler)
            const half = Math.min(this.camera.fov / 2, (Math.atan(Math.tan((this.camera.fov / 2) * Math.PI / 180) * this.camera.aspect) * 180) / Math.PI);
            const dist = (n * 0.8) / Math.sin((half * Math.PI) / 180);
            const c = this.camera;
            c.position.set(dist * Math.sin(this.theta) * Math.sin(this.phi), dist * Math.cos(this.phi), dist * Math.cos(this.theta) * Math.sin(this.phi));
            c.lookAt(0, -n * 0.04, 0);
            c.updateProjectionMatrix();
            c.updateMatrixWorld();
            this.dirty = true;
        }

        // ------------------------------------------------------------ küp kurulumu
        build(n) {
            this.n = n;
            for (const c of this.cube.children.slice()) this.cube.remove(c);
            for (const c of this.pivot.children.slice()) this.pivot.remove(c);
            this.pivot.rotation.set(0, 0, 0);
            if (this.bodyGeo) this.bodyGeo.dispose();
            if (this.stickerGeo) this.stickerGeo.dispose();
            const bev = 0.07;
            const g = new T.ExtrudeGeometry(roundedRect(0.97 - bev * 2, 0.08), { depth: 0.97 - bev * 2, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 2, curveSegments: 3 });
            g.center();
            this.bodyGeo = g;
            this.stickerGeo = new T.ShapeGeometry(roundedRect(0.8, 0.13), 3);
            const half = (n - 1) / 2;
            this.cubies = [];
            for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let k = 0; k < n; k++) {
                const p = [i - half, j - half, k - half];
                if (n > 2 && p.every((v) => Math.abs(v) < half)) continue; // görünmeyen iç parçalar
                const cubie = new T.Group();
                cubie.position.set(p[0], p[1], p[2]);
                cubie.add(new T.Mesh(this.bodyGeo, this.bodyMat));
                const face = (axis, sign, key) => {
                    const s = new T.Mesh(this.stickerGeo, this.mats[key]);
                    const nrm = VEC[axis].clone().multiplyScalar(sign);
                    s.position.copy(nrm).multiplyScalar(0.487);
                    s.quaternion.setFromUnitVectors(VEC.z, nrm);
                    s.userData.color = key;
                    cubie.add(s);
                };
                if (p[0] === half) face('x', 1, 'px');
                if (p[0] === -half) face('x', -1, 'nx');
                if (p[1] === half) face('y', 1, 'py');
                if (p[1] === -half) face('y', -1, 'ny');
                if (p[2] === half) face('z', 1, 'pz');
                if (p[2] === -half) face('z', -1, 'nz');
                this.cube.add(cubie);
                this.cubies.push(cubie);
            }
            this.placeCamera();
        }

        // ------------------------------------------------------------ modlar ve akış
        showModes() {
            this.state = 'menu';
            const card = this.panel({
                title: 'Rubik Küp',
                subtitle: 'Bir boyut seç',
                html: '<div class="rb-modes">' + MODES.map((m) => {
                    const b = this.prog.best[m.id];
                    return `<button data-m="${m.id}"><b>${m.label}</b><small>${m.sub}${b ? ` · En iyi ${fmtTime(b)}` : ''}</small></button>`;
                }).join('') + '</div>',
                buttons: [{ label: 'Ana Menü', icon: 'home', kind: 'ghost', action: () => this.exit() }],
            });
            card.querySelectorAll('.rb-modes button').forEach((b) => BG.tap(b, () => {
                BG.sfx('tap');
                this.closePanel();
                this.start(MODES.find((m) => m.id === b.dataset.m));
            }));
        }
        restart() {
            this.start(this.mode || MODES[2]);
        }
        start(mode) {
            this.mode = mode;
            this.queue.length = 0;
            if (this.anim) this.endTurn(this.anim.group);
            if (this.drag && this.drag.group) this.endTurn(this.drag.group);
            this.anim = null;
            this.drag = null;
            if (this.n !== mode.n) this.build(mode.n);
            else this.resetCube();
            this.history = [];
            this.moves = 0;
            this.timer = 0;
            this.timing = false;
            this.auto = false;
            this.$bs.textContent = this.prog.best[mode.id] ? fmtTime(this.prog.best[mode.id]) : '-';
            this.updateHud();
            // karıştırma: aynı katmanı art arda geri çevirmeyen rastgele hamleler
            const half = (mode.n - 1) / 2;
            const layers = [];
            for (let i = 0; i < mode.n; i++) layers.push(i - half);
            this.scrambleMoves = [];
            let last = null;
            while (this.scrambleMoves.length < mode.scramble) {
                const m = { axis: BG.pick(AXES), layer: BG.pick(layers), dir: Math.random() < 0.5 ? 1 : -1 };
                if (mode.n === 3 && m.layer === 0 && mode.scramble < 10) continue; // başlangıç modunda orta katman yok
                if (last && last.axis === m.axis && last.layer === m.layer) continue;
                this.scrambleMoves.push(m);
                last = m;
            }
            this.state = 'scramble';
            this.scrambleMoves.forEach((m) => this.queue.push({ ...m, dur: 0.11, kind: 'scramble' }));
            BG.sfx('whoosh');
        }
        resetCube() {
            this.build(this.n);
        }
        action(a) {
            if (this.state === 'menu' || this.paused) return;
            BG.sfx('tap');
            if (a === 'mode') return this.showModes();
            if (a === 'mix') return this.start(this.mode);
            if (this.state !== 'play' || this.anim || this.queue.length) return;
            if (a === 'undo') {
                const m = this.history.pop();
                if (!m) { BG.sfx('bad'); return; }
                this.moves = Math.max(0, this.moves - 1);
                this.queue.push({ ...m, dir: -m.dir, dur: 0.2, kind: 'undo' });
                this.updateHud();
            } else if (a === 'solve') {
                this.panel({
                    title: 'Otomatik Çöz',
                    subtitle: 'Küp tüm hamleleri tersinden oynayarak çözülecek. Bu çözüm rekor sayılmaz.',
                    buttons: [
                        { label: 'Çöz', icon: 'play', kind: 'primary', action: () => { this.closePanel(); this.autoSolve(); } },
                        { label: 'Vazgeç', kind: 'ghost', action: () => this.closePanel() },
                    ],
                });
            }
        }
        autoSolve() {
            const all = this.scrambleMoves.concat(this.history);
            this.history = [];
            this.auto = true;
            this.timing = false;
            this.state = 'solving';
            const dur = Math.max(0.07, Math.min(0.22, 7 / Math.max(1, all.length)));
            for (let i = all.length - 1; i >= 0; i--) this.queue.push({ ...all[i], dir: -all[i].dir, dur, kind: 'solve' });
        }
        updateHud() {
            this.$tm.textContent = fmtTime(this.timer || 0);
            this.$mv.textContent = this.moves || 0;
        }

        // ------------------------------------------------------------ katman döndürme
        layerOf(axis, layer) {
            return this.cubies.filter((c) => Math.abs(c.position[axis] - layer) < 0.1);
        }
        beginTurn(axis, layer) {
            this.pivot.rotation.set(0, 0, 0);
            this.pivot.updateMatrixWorld();
            const group = this.layerOf(axis, layer);
            group.forEach((c) => this.pivot.attach(c));
            return group;
        }
        endTurn(group) {
            this.pivot.updateMatrixWorld();
            const m = new T.Matrix4();
            group.forEach((c) => {
                this.cube.attach(c);
                c.position.set(Math.round(c.position.x * 2) / 2, Math.round(c.position.y * 2) / 2, Math.round(c.position.z * 2) / 2);
                // kayan nokta hatası birikmesin: dönüşü tam 90° katlarına oturt
                m.makeRotationFromQuaternion(c.quaternion);
                const e = m.elements;
                for (let i = 0; i < 16; i++) e[i] = Math.round(e[i]);
                c.quaternion.setFromRotationMatrix(m);
            });
            this.pivot.rotation.set(0, 0, 0);
            this.dirty = true;
        }
        startAnim(mv, from = 0, group = null) {
            this.anim = { ...mv, t: 0, from, to: mv.dir * QUARTER * (mv.q || 1), group: group || this.beginTurn(mv.axis, mv.layer) };
            if (mv.kind !== 'scramble' && mv.kind !== 'solve') BG.sfx('rotate');
            else if (Math.random() < 0.5) BG.sfx('move');
        }
        finishAnim() {
            const a = this.anim;
            this.anim = null;
            this.endTurn(a.group);
            if (a.kind === 'player' && a.to !== 0) {
                BG.haptic(10);
                this.checkSolved();
            } else if (a.kind === 'undo') this.checkSolved();
            if (!this.queue.length) {
                if (this.state === 'scramble') {
                    this.state = 'play';
                    if (this.isSolved()) return this.start(this.mode); // şans eseri çözülmüş karıştırma
                    this.$hint.classList.add('show');
                    this.after(4, () => this.$hint.classList.remove('show'));
                } else if (this.state === 'solving') {
                    this.state = 'done';
                    BG.sfx('magic');
                    this.after(0.4, () => this.panel({
                        title: 'Küp Çözüldü',
                        subtitle: 'Otomatik çözüldü. Kendin çözmeyi denemek için yeniden karıştır!',
                        buttons: [
                            { label: 'Yeniden Karıştır', icon: 'restart', kind: 'primary', action: () => { this.closePanel(); this.start(this.mode); } },
                            { label: 'Boyut Seç', icon: 'gear', kind: 'secondary', action: () => this.showModes() },
                            { label: 'Ana Menü', icon: 'home', kind: 'ghost', action: () => this.exit() },
                        ],
                    }));
                }
            }
        }
        isSolved() {
            const faces = {};
            const n = new T.Vector3();
            for (const c of this.cubies) {
                for (const s of c.children) {
                    if (!s.userData.color) continue;
                    n.set(0, 0, 1).applyQuaternion(s.quaternion).applyQuaternion(c.quaternion);
                    const k = n.x > 0.5 ? 'px' : n.x < -0.5 ? 'nx' : n.y > 0.5 ? 'py' : n.y < -0.5 ? 'ny' : n.z > 0.5 ? 'pz' : 'nz';
                    if (faces[k] && faces[k] !== s.userData.color) return false;
                    faces[k] = s.userData.color;
                }
            }
            return true;
        }
        checkSolved() {
            if (this.state !== 'play' || !this.isSolved()) return;
            this.state = 'done';
            this.timing = false;
            const id = this.mode.id, t = this.timer;
            const prev = this.prog.best[id];
            const record = !prev || t < prev;
            if (record) this.prog.best[id] = t;
            this.prog.solves = (this.prog.solves || 0) + 1;
            BG.store.set('rubik', this.prog);
            BG.store.set('best.rubik', this.prog.solves);
            BG.sfx('win');
            BG.haptic(60);
            for (let i = 0; i < 4; i++) {
                this.after(i * 0.18, () => this.particles.emit(BG.rand(this.w * 0.2, this.w * 0.8), this.h * 0.35, {
                    count: 30, colors: ['#E8262E', '#FF8A1C', '#F4F4F4', '#FFD21F', '#1DB954', '#1E6FE8'], shape: 'square', speed: [120, 420], size: [4, 8], life: [0.8, 1.5], gravity: 500,
                }));
            }
            const stars = this.mode.id === '3e' ? 3 : this.moves <= this.mode.scramble * 1.3 ? 3 : this.moves <= this.mode.scramble * 3 ? 2 : 1;
            this.after(1.1, () => this.panel({
                badge: record ? 'YENİ REKOR!' : 'TEBRİKLER',
                title: 'Küpü Çözdün!',
                subtitle: this.mode.label,
                stars,
                stats: [{ label: 'Süre', value: fmtTime(t), hl: true }, { label: 'Hamle', value: this.moves }],
                buttons: [
                    { label: 'Yeniden Oyna', icon: 'restart', kind: 'primary', action: () => { this.closePanel(); this.start(this.mode); } },
                    { label: 'Boyut Seç', icon: 'gear', kind: 'secondary', action: () => this.showModes() },
                    { label: 'Ana Menü', icon: 'home', kind: 'ghost', action: () => this.exit() },
                ],
            }));
        }

        // ------------------------------------------------------------ dokunma
        pick(x, y) {
            this.ray.setFromCamera(new T.Vector2((x / this.w) * 2 - 1, -(y / this.h) * 2 + 1), this.camera);
            const hit = this.ray.intersectObjects(this.cubies, true)[0];
            if (!hit) return null;
            const cubie = hit.object.parent;
            const wn = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
            const ax = Math.abs(wn.x) > Math.abs(wn.y) ? (Math.abs(wn.x) > Math.abs(wn.z) ? 'x' : 'z') : Math.abs(wn.y) > Math.abs(wn.z) ? 'y' : 'z';
            const normal = VEC[ax].clone().multiplyScalar(Math.sign(wn[ax]));
            return { cubie, point: hit.point, normal, nAxis: ax };
        }
        toScreen(v) {
            const p = v.clone().project(this.camera);
            return { x: (p.x + 1) * 0.5 * this.w, y: (1 - p.y) * 0.5 * this.h };
        }
        onDown(x, y) {
            if (this.state === 'menu') return;
            const canTurn = this.state === 'play' && !this.anim && !this.queue.length;
            const hit = canTurn ? this.pick(x, y) : null;
            this.drag = { x0: x, y0: y, x, y, hit, mode: hit ? 'pending' : 'orbit' };
        }
        onMove(x, y) {
            const d = this.drag;
            if (!d) return;
            const dx = x - d.x, dy = y - d.y;
            d.x = x;
            d.y = y;
            if (d.mode === 'orbit') {
                this.theta -= dx * 0.0085;
                this.phi = Math.max(0.25, Math.min(Math.PI - 0.25, this.phi - dy * 0.0085));
                this.placeCamera();
                return;
            }
            const DX = x - d.x0, DY = y - d.y0;
            if (d.mode === 'pending') {
                if (Math.hypot(DX, DY) < 10) return;
                // sürükleme yönüne en uygun dönme ekseni (yüz normaline dik iki eksenden biri)
                const h = d.hit;
                let best = null;
                for (const a of AXES) {
                    if (a === h.nAxis) continue;
                    const tan = new T.Vector3().crossVectors(VEC[a], h.normal);
                    const s0 = this.toScreen(h.point), s1 = this.toScreen(h.point.clone().add(tan));
                    const sx = s1.x - s0.x, sy = s1.y - s0.y, len = Math.hypot(sx, sy) || 1;
                    const score = (DX * sx + DY * sy) / len;
                    if (!best || Math.abs(score) > Math.abs(best.score)) best = { a, score, ux: sx / len, uy: sy / len, len };
                }
                d.axis = best.a;
                d.ux = best.ux;
                d.uy = best.uy;
                // ekranda bir birimlik yayın uzunluğu: yaklaşık 90° = küp yarıçapı kadar sürükleme
                d.pxPerRad = Math.max(40, best.len * (this.n / 2 + 0.5)) / 1.0;
                d.layer = Math.round(h.cubie.position[best.a] * 2) / 2;
                d.group = this.beginTurn(d.axis, d.layer);
                d.mode = 'turn';
                this.$hint.classList.remove('show');
            }
            if (d.mode === 'turn') {
                const along = DX * d.ux + DY * d.uy;
                d.angle = Math.max(-Math.PI, Math.min(Math.PI, along / d.pxPerRad));
                this.pivot.rotation.set(0, 0, 0);
                this.pivot.rotation[d.axis] = d.angle;
                this.dirty = true;
            }
        }
        onUp() {
            const d = this.drag;
            this.drag = null;
            if (!d || d.mode !== 'turn') return;
            let q = Math.round(d.angle / QUARTER);
            if (q === 0 && Math.abs(d.angle) > QUARTER * 0.3) q = Math.sign(d.angle); // hızlı küçük kaydırma da sayılır
            q = Math.max(-2, Math.min(2, q));
            const dir = q >= 0 ? 1 : -1;
            this.anim = { axis: d.axis, layer: d.layer, dir, q: Math.abs(q), t: 0, from: d.angle, to: q * QUARTER, group: d.group, kind: 'player', dur: 0.16 };
            if (q !== 0) {
                for (let i = 0; i < Math.abs(q); i++) this.history.push({ axis: d.axis, layer: d.layer, dir });
                this.moves += Math.abs(q);
                if (!this.timing && this.state === 'play') this.timing = true;
                BG.sfx('rotate');
                this.updateHud();
            }
        }

        // ------------------------------------------------------------ döngü
        update(dt) {
            if (this.timing && this.state === 'play') {
                this.timer += dt;
                if (Math.floor(this.timer) !== this._shown) { this._shown = Math.floor(this.timer); this.updateHud(); }
            }
            if (!this.anim && this.queue.length) this.startAnim(this.queue.shift());
            const a = this.anim;
            if (a) {
                a.t += dt / a.dur;
                const k = a.t >= 1 ? 1 : BG.ease.outCubic(a.t);
                this.pivot.rotation.set(0, 0, 0);
                this.pivot.rotation[a.axis] = a.from + (a.to - a.from) * k;
                this.dirty = true;
                if (a.t >= 1) this.finishAnim();
            }
            if (this.state === 'menu') {
                // menüde küp yavaşça döner
                this.theta += dt * 0.35;
                this.placeCamera();
            }
        }
        render(ctx) {
            if (this.dirty) {
                this.renderer.render(this.scene, this.camera);
                this.dirty = false;
            }
            ctx.clearRect(-20, -20, this.w + 40, this.h + 40);
            this.particles.draw(ctx);
        }
        canPause() {
            return this.state === 'play';
        }
    }

    BG.register('rubik', Rubik);
})();
