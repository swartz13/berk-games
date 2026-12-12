/**
 * Mahjong — katmanlı taş eşleştirme. Dağıtım her zaman çözülebilir üretilir.
 * Serbest taş: üstünde taş yok ve solu ya da sağı boş.
 */
(function () {
    'use strict';

    // ---------------------------------------------------------------- dizilimler (yarım-taş birimi)
    function rect(z, x0, y0, w, h, out, skip) {
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            if (skip && skip(x, y, w, h)) continue;
            out.push([(x0 + x) * 2, (y0 + y) * 2, z]);
        }
    }
    const LAYOUTS = [
        { id: 'pyramid', name: 'Piramit', note: '34 taş · Kolay', build: (o) => { rect(0, 0, 0, 6, 4, o); rect(1, 1, 1, 4, 2, o); rect(2, 2, 1, 2, 1, o); } },
        { id: 'flower', name: 'Çiçek', note: '72 taş · Orta', build: (o) => { rect(0, 0, 0, 8, 6, o, (x, y, w, h) => (x === 0 || x === w - 1) && (y === 0 || y === h - 1)); rect(1, 1, 1, 6, 4, o); rect(2, 3, 2, 2, 2, o); } },
        { id: 'castle', name: 'Kale', note: '100 taş · Zor', build: (o) => { rect(0, 0, 0, 10, 6, o); rect(1, 1, 1, 8, 4, o); rect(2, 3, 2, 4, 2, o); } },
        {
            id: 'turtle', name: 'Kaplumbağa', note: '144 taş · Klasik', build: (o) => {
                const widths = [12, 8, 10, 12, 12, 10, 8, 12];
                widths.forEach((wd, y) => rect(0, (12 - wd) / 2, y, wd, 1, o));
                o.push([-2, 7, 0], [24, 7, 0], [26, 7, 0]);
                rect(1, 3, 1, 6, 6, o);
                rect(2, 4, 2, 4, 4, o);
                rect(3, 5, 3, 2, 2, o);
                o.push([11, 7, 4]);
            },
        },
    ];

    // ---------------------------------------------------------------- taş yüzleri
    const CN = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
    const KINDS = [];
    for (let i = 1; i <= 9; i++) KINDS.push({ t: 'dot', n: i });
    for (let i = 1; i <= 9; i++) KINDS.push({ t: 'bam', n: i });
    for (let i = 1; i <= 9; i++) KINDS.push({ t: 'chr', n: i });
    ['東', '南', '西', '北'].forEach((c) => KINDS.push({ t: 'wind', c }));
    KINDS.push({ t: 'drg', c: '中', col: '#D32F2F' }, { t: 'drg', c: '發', col: '#2E7D32' }, { t: 'white' }, { t: 'flower' }, { t: 'season' });

    const DOT_POS = {
        1: [[0.5, 0.5]], 2: [[0.5, 0.27], [0.5, 0.73]], 3: [[0.25, 0.22], [0.5, 0.5], [0.75, 0.78]],
        4: [[0.3, 0.28], [0.7, 0.28], [0.3, 0.72], [0.7, 0.72]], 5: [[0.28, 0.25], [0.72, 0.25], [0.5, 0.5], [0.28, 0.75], [0.72, 0.75]],
        6: [[0.3, 0.2], [0.7, 0.2], [0.3, 0.5], [0.7, 0.5], [0.3, 0.8], [0.7, 0.8]],
        7: [[0.22, 0.15], [0.5, 0.25], [0.78, 0.35], [0.3, 0.6], [0.7, 0.6], [0.3, 0.85], [0.7, 0.85]],
        8: [[0.3, 0.15], [0.7, 0.15], [0.3, 0.38], [0.7, 0.38], [0.3, 0.62], [0.7, 0.62], [0.3, 0.85], [0.7, 0.85]],
        9: [[0.2, 0.18], [0.5, 0.18], [0.8, 0.18], [0.2, 0.5], [0.5, 0.5], [0.8, 0.5], [0.2, 0.82], [0.5, 0.82], [0.8, 0.82]],
    };
    function drawFace(x, k, w, h) {
        const dotCols = ['#1E88E5', '#2E7D32', '#D32F2F'];
        if (k.t === 'dot') {
            const r = Math.min(w, h) * (k.n === 1 ? 0.3 : k.n <= 4 ? 0.14 : 0.11);
            DOT_POS[k.n].forEach(([px, py], i) => {
                const c = k.n === 1 ? '#D32F2F' : dotCols[(i + k.n) % 3];
                x.fillStyle = c;
                x.beginPath();
                x.arc(px * w, py * h, r, 0, Math.PI * 2);
                x.fill();
                x.fillStyle = '#FFF8E7';
                x.beginPath();
                x.arc(px * w, py * h, r * 0.45, 0, Math.PI * 2);
                x.fill();
                x.fillStyle = c;
                x.beginPath();
                x.arc(px * w, py * h, r * 0.2, 0, Math.PI * 2);
                x.fill();
            });
        } else if (k.t === 'bam') {
            const cols = Math.min(3, k.n <= 4 ? 2 : 3), rows = Math.ceil(k.n / cols);
            const sw = w * 0.13, sh = (h * 0.8) / rows - h * 0.04;
            let i = 0;
            for (let r = 0; r < rows; r++) {
                const inRow = Math.min(cols, k.n - r * cols);
                for (let c = 0; c < inRow; c++, i++) {
                    const cx = w / 2 + (c - (inRow - 1) / 2) * w * 0.26, cy = h * 0.1 + r * (sh + h * 0.04);
                    x.fillStyle = (i + r) % 3 === 0 && k.n > 1 ? '#D32F2F' : '#2E7D32';
                    BG.roundRect(x, cx - sw / 2, cy, sw, sh, sw / 2);
                    x.fill();
                    x.fillStyle = 'rgba(255,255,255,0.5)';
                    x.fillRect(cx - sw * 0.1, cy + sh * 0.15, sw * 0.2, sh * 0.7);
                }
            }
        } else if (k.t === 'chr') {
            x.textAlign = 'center';
            x.textBaseline = 'middle';
            x.fillStyle = '#1A237E';
            x.font = `700 ${h * 0.36}px sans-serif`;
            x.fillText(CN[k.n - 1], w / 2, h * 0.3);
            x.fillStyle = '#C62828';
            x.font = `700 ${h * 0.38}px sans-serif`;
            x.fillText('萬', w / 2, h * 0.72);
        } else if (k.t === 'wind' || k.t === 'drg') {
            x.textAlign = 'center';
            x.textBaseline = 'middle';
            x.fillStyle = k.col || '#212121';
            x.font = `700 ${h * 0.55}px sans-serif`;
            x.fillText(k.c, w / 2, h * 0.53);
        } else if (k.t === 'white') {
            x.strokeStyle = '#1E88E5';
            x.lineWidth = Math.max(2, w * 0.07);
            BG.roundRect(x, w * 0.2, h * 0.18, w * 0.6, h * 0.64, 4);
            x.stroke();
        } else if (k.t === 'flower') {
            for (let i = 0; i < 5; i++) {
                const a = (i / 5) * Math.PI * 2;
                x.fillStyle = '#EC407A';
                x.beginPath();
                x.ellipse(w / 2 + Math.cos(a) * w * 0.17, h / 2 + Math.sin(a) * w * 0.17, w * 0.14, w * 0.09, a, 0, Math.PI * 2);
                x.fill();
            }
            x.fillStyle = '#FFC107';
            x.beginPath();
            x.arc(w / 2, h / 2, w * 0.09, 0, Math.PI * 2);
            x.fill();
        } else if (k.t === 'season') {
            x.fillStyle = '#FFB300';
            x.beginPath();
            x.arc(w / 2, h / 2, w * 0.18, 0, Math.PI * 2);
            x.fill();
            x.strokeStyle = '#FF8F00';
            x.lineWidth = Math.max(1.5, w * 0.05);
            for (let i = 0; i < 8; i++) {
                const a = (i / 8) * Math.PI * 2;
                x.beginPath();
                x.moveTo(w / 2 + Math.cos(a) * w * 0.25, h / 2 + Math.sin(a) * w * 0.25);
                x.lineTo(w / 2 + Math.cos(a) * w * 0.36, h / 2 + Math.sin(a) * w * 0.36);
                x.stroke();
            }
        }
    }

    class Mahjong extends BG.Game {
        constructor(host, meta) {
            super(host, meta);
            this.hudEl = this.hud(`<div class="g-pill"><small>Kalan</small><b class="lf">0</b></div><div class="g-pill"><small>Hamle</small><b class="mv">0</b></div><div class="g-pill"><small>Süre</small><b class="tm">0:00</b></div>`);
            this.$lf = this.hudEl.querySelector('.lf');
            this.$mv = this.hudEl.querySelector('.mv');
            this.$tm = this.hudEl.querySelector('.tm');
            const ctl = BG.el('div', 'tt-ctl');
            ctl.innerHTML = ['undo:' + BG.icon.undo + '<span>Geri</span>', 'hint:<b>💡</b><span>İpucu</span>', 'shuffle:<b>🔀</b><span>Karıştır</span>', 'menu:' + BG.icon.map]
                .map((s) => { const [a, h] = s.split(/:(.*)/s); return `<button data-a="${a}" style="width:auto;padding:0 13px;display:flex;gap:5px;align-items:center;font-size:14px">${h}</button>`; }).join('');
            ctl.style.gap = '6px';
            ctl.querySelectorAll('button').forEach((b) => { b.style.padding = '0 10px'; BG.tap(b, () => this.action(b.dataset.a)); });
            this.ui.appendChild(ctl);
            this.state = 'menu';
            this.showMenu();
        }
        showMenu() {
            this.state = 'menu';
            this.panel({
                title: 'Mahjong',
                subtitle: 'Serbest (üstü kapalı olmayan, sağı ya da solu boş) aynı taşları eşleştir.',
                buttons: [
                    ...LAYOUTS.map((L, i) => {
                        const t = BG.store.get('mahjong.time.' + L.id, 0);
                        return { label: `${L.name} — ${L.note}${t ? ' · ' + this.fmt(t) : ''}`, kind: i === 0 ? 'primary' : 'secondary', action: () => this.start(i) };
                    }),
                    { label: 'Ana Menü', icon: 'home', kind: 'ghost', action: () => this.exit() },
                ],
            });
        }
        fmt(t) {
            return Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
        }
        restart() {
            if (this.li != null) this.start(this.li); else this.showMenu();
        }
        action(a) {
            if (this.state !== 'play') return;
            if (a === 'menu') return this.showMenu();
            if (a === 'undo') {
                const h = this.history.pop();
                if (!h) return BG.sfx('bad');
                h.forEach((t) => (t.gone = false));
                this.ver++;
                this.sel = null;
                this.moves--;
                BG.sfx('whoosh');
            } else if (a === 'hint') {
                const p = this.findPair();
                if (!p) return BG.sfx('bad');
                p.forEach((t) => (t.hint = 1.6));
                BG.sfx('magic');
            } else if (a === 'shuffle') {
                this.shuffle();
            }
            this.updateHud();
        }
        start(i) {
            this.closePanel();
            this.li = i;
            const L = LAYOUTS[i];
            const pos = [];
            L.build(pos);
            this.tiles = pos.map(([x, y, z], id) => ({ id, x, y, z, k: 0, gone: false, anim: 0, hint: 0 }));
            this.deal(this.tiles);
            this.history = [];
            this.moves = 0;
            this.time = 0;
            this.ver = (this.ver || 0) + 1;
            this.sel = null;
            this.state = 'play';
            this.layout();
            this.updateHud();
        }
        /** Çözülebilir dağıtım: tam tahtadan geriye doğru serbest çiftler seçilerek yüz atanır. */
        deal(tiles) {
            const n = tiles.length;
            for (let attempt = 0; attempt < 60; attempt++) {
                const kinds = [];
                const pool = BG.shuffle([...KINDS.keys()]);
                for (let i = 0; kinds.length < n / 2; i++) kinds.push(pool[i % pool.length]);
                BG.shuffle(kinds);
                const rem = new Set(tiles);
                const assign = new Map();
                let ok = true;
                for (const kd of kinds) {
                    const free = [...rem].filter((t) => this.isFree(t, rem));
                    if (free.length < 2) { ok = false; break; }
                    const a = free.splice(Math.floor(Math.random() * free.length), 1)[0];
                    const b = free[Math.floor(Math.random() * free.length)];
                    assign.set(a, kd); assign.set(b, kd);
                    rem.delete(a); rem.delete(b);
                }
                if (ok) { for (const [t, kd] of assign) t.k = kd; return true; }
            }
            return false;
        }
        isFree(t, set) {
            let left = false, right = false;
            for (const o of set) {
                if (o === t) continue;
                if (o.z === t.z + 1 && Math.abs(o.x - t.x) < 2 && Math.abs(o.y - t.y) < 2) return false;
                if (o.z === t.z && Math.abs(o.y - t.y) < 2) {
                    if (o.x === t.x - 2) left = true;
                    if (o.x === t.x + 2) right = true;
                }
            }
            return !(left && right);
        }
        live() {
            return new Set(this.tiles.filter((t) => !t.gone));
        }
        findPair() {
            const L = this.live();
            const free = [...L].filter((t) => this.isFree(t, L));
            for (let i = 0; i < free.length; i++) for (let j = i + 1; j < free.length; j++) if (free[i].k === free[j].k) return [free[i], free[j]];
            return null;
        }
        shuffle() {
            const rem = this.tiles.filter((t) => !t.gone);
            this.deal(rem);
            rem.forEach((t) => (t.anim = 1));
            this.ver++;
            this.sel = null;
            BG.sfx('whoosh');
        }
        updateHud() {
            this.$lf.textContent = this.tiles ? this.tiles.filter((t) => !t.gone).length : 0;
            this.$mv.textContent = this.moves || 0;
        }
        layout() {
            if (!this.tiles) return;
            let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, zm = 0;
            for (const t of this.tiles) { x0 = Math.min(x0, t.x); x1 = Math.max(x1, t.x + 2); y0 = Math.min(y0, t.y); y1 = Math.max(y1, t.y + 2); zm = Math.max(zm, t.z); }
            const top = BG.insets.top + 120, bottom = this.h - 90 - BG.insets.bottom;
            const ratio = 1.3;
            const hw = Math.min((this.w - 16) / ((x1 - x0) / 2 + 0.3), (bottom - top) / (((y1 - y0) / 2) * ratio + 0.3), 64);
            this.tw = hw;
            this.th = hw * ratio;
            this.dep = Math.max(3, hw * 0.12);
            const bw = ((x1 - x0) / 2) * this.tw, bh = ((y1 - y0) / 2) * this.th;
            this.ox = (this.w - bw) / 2 - (x0 / 2) * this.tw + (zm * this.dep) / 2;
            this.oy = top + (bottom - top - bh) / 2 - (y0 / 2) * this.th + (zm * this.dep) / 2;
            this.faces = {};
            this.ver = (this.ver || 0) + 1;
        }
        onResize() {
            this.layout();
        }
        tileRect(t) {
            return [this.ox + (t.x / 2) * this.tw - t.z * this.dep, this.oy + (t.y / 2) * this.th - t.z * this.dep, this.tw, this.th];
        }
        faceSprite(k) {
            if (!this.faces[k]) {
                const w = this.tw - this.dep * 0.6, h = this.th - this.dep * 0.6;
                this.faces[k] = BG.sprite(w, h, this.dpr, (x) => {
                    const g = x.createLinearGradient(0, 0, 0, h);
                    g.addColorStop(0, '#FFFDF5');
                    g.addColorStop(1, '#F2E6C8');
                    x.fillStyle = g;
                    BG.roundRect(x, 0, 0, w, h, Math.max(3, w * 0.12));
                    x.fill();
                    x.save();
                    x.translate(w * 0.08, h * 0.06);
                    drawFace(x, KINDS[k], w * 0.84, h * 0.88);
                    x.restore();
                });
            }
            return this.faces[k];
        }
        sorted() {
            return this.tiles.filter((t) => !t.gone).sort((a, b) => a.z - b.z || a.y - b.y || b.x - a.x);
        }
        onDown(px, py) {
            if (this.state !== 'play') return;
            const list = this.sorted().reverse();
            const hit = list.find((t) => {
                const [x, y, w, h] = this.tileRect(t);
                return px >= x && px <= x + w && py >= y && py <= y + h;
            });
            if (!hit) { this.sel = null; return; }
            const L = this.live();
            if (!this.isFree(hit, L)) {
                hit.shake = 0.3;
                BG.sfx('bad');
                BG.haptic(20);
                return;
            }
            if (!this.sel || this.sel === hit) {
                this.sel = this.sel === hit ? null : hit;
                BG.sfx('click');
                return;
            }
            if (this.sel.k === hit.k) {
                const a = this.sel, b = hit;
                a.gone = b.gone = true;
                this.ver++;
                this.history.push([a, b]);
                this.moves++;
                this.sel = null;
                for (const t of [a, b]) {
                    const [x, y, w, h] = this.tileRect(t);
                    this.particles.emit(x + w / 2, y + h / 2, { count: 12, colors: ['#FFF8E7', '#FFD23F', '#2EC2A0'], shape: 'star', speed: [60, 200], size: [2, 5], life: [0.4, 0.8], gravity: 150 });
                }
                BG.sfx('pop', 6);
                BG.haptic(15);
                this.updateHud();
                if (!this.tiles.some((t) => !t.gone)) return this.win();
                if (!this.findPair()) this.after(0.5, () => this.stuck());
            } else {
                this.sel = hit;
                BG.sfx('click');
            }
        }
        stuck() {
            if (this.state !== 'play' || this.findPair()) return;
            this.panel({
                title: 'Eşleşme Kalmadı',
                subtitle: 'Kalan taşları karıştırıp devam edebilirsin.',
                buttons: [
                    { label: 'Karıştır', kind: 'primary', action: () => { this.closePanel(); this.shuffle(); } },
                    { label: 'Geri Al', icon: 'restart', kind: 'secondary', action: () => { this.closePanel(); this.action('undo'); } },
                    { label: 'Ana Menü', icon: 'home', kind: 'ghost', action: () => this.exit() },
                ],
            });
        }
        win() {
            this.state = 'won';
            const L = LAYOUTS[this.li], key = 'mahjong.time.' + L.id, best = BG.store.get(key, 0);
            const t = Math.floor(this.time);
            if (!best || t < best) BG.store.set(key, t);
            BG.store.set('best.mahjong', BG.store.get('best.mahjong', 0) + 1);
            BG.sfx('win');
            this.particles.emit(this.w / 2, this.h * 0.4, { count: 80, colors: ['#FFD23F', '#2EC2A0', '#FF6FB5', '#fff'], shape: 'square', speed: [120, 420], size: [3, 7], life: [0.8, 1.5], gravity: 350 });
            this.after(1.1, () => this.panel({
                badge: 'TEBRİKLER',
                title: `${L.name} Bitti!`,
                stats: [{ label: 'Süre', value: this.fmt(t), hl: true }, { label: 'Hamle', value: this.moves }],
                buttons: [
                    { label: 'Tekrar Oyna', icon: 'restart', kind: 'primary', action: () => this.start(this.li) },
                    { label: 'Dizilim Seç', kind: 'secondary', action: () => this.showMenu() },
                    { label: 'Ana Menü', icon: 'home', kind: 'ghost', action: () => this.exit() },
                ],
            }));
        }
        update(dt) {
            if (this.state === 'play') {
                const b = Math.floor(this.time);
                this.time += dt;
                if (Math.floor(this.time) !== b) this.$tm.textContent = this.fmt(this.time);
            }
            if (this.tiles) for (const t of this.tiles) {
                if (t.hint > 0) t.hint -= dt;
                if (t.shake > 0) t.shake -= dt;
                if (t.anim > 0) t.anim -= dt * 2;
            }
        }
        render(ctx) {
            this.drawLayer(ctx, 'bg', (c) => {
                this.fillBg(c, '#0F5A50', '#0A3F3A', '#062824');
                c.fillStyle = 'rgba(255,255,255,0.03)';
                for (let i = 0; i < 40; i++) c.fillRect((i * 97) % this.w, 0, 1, this.h);
            });
            if (!this.tiles) return;
            const animating = this.tiles.some((t) => t.anim > 0);
            if (this._ver !== this.ver || animating) {
                this.dropLayer('board');
                this._ver = this.ver;
            }
            const L = this.state === 'play' ? this.live() : null;
            this.drawLayer(ctx, 'board', (c) => { for (const t of this.sorted()) this.drawTile(c, t, L, false); });
            // dinamik katman: seçim, ipucu, sallanma
            for (const t of this.sorted()) {
                if (this.sel === t || t.hint > 0 || t.shake > 0) this.drawTile(ctx, t, L, true);
            }
            this.particles.draw(ctx);
        }
        drawTile(ctx, t, L, dynamic) {
            const d = this.dep;
            {
                let [x, y, w, h] = this.tileRect(t);
                if (dynamic && t.shake > 0) x += Math.sin(t.shake * 60) * 3;
                const s = t.anim > 0 ? 1 - Math.sin(t.anim * Math.PI) * 0.15 : 1;
                ctx.save();
                ctx.translate(x + w / 2, y + h / 2);
                ctx.scale(s, s);
                ctx.translate(-w / 2, -h / 2);
                // gövde (sağ-alt kalınlık)
                ctx.fillStyle = 'rgba(0,0,0,0.25)';
                BG.roundRect(ctx, d * 0.9, d * 0.9, w, h, w * 0.14);
                ctx.fill();
                ctx.fillStyle = '#1F8A70';
                BG.roundRect(ctx, d * 0.5, d * 0.5, w - d * 0.2, h - d * 0.2, w * 0.14);
                ctx.fill();
                ctx.fillStyle = '#E8D9B0';
                BG.roundRect(ctx, d * 0.25, d * 0.25, w - d * 0.4, h - d * 0.4, w * 0.13);
                ctx.fill();
                ctx.drawImage(this.faceSprite(t.k), 0, 0, w - d * 0.6, h - d * 0.6);
                const fw = w - d * 0.6, fh = h - d * 0.6;
                if (dynamic && this.sel === t) {
                    ctx.fillStyle = 'rgba(255,214,60,0.45)';
                    BG.roundRect(ctx, 0, 0, fw, fh, w * 0.12);
                    ctx.fill();
                } else if (dynamic && t.hint > 0 && Math.floor(t.hint * 6) % 2 === 0) {
                    ctx.fillStyle = 'rgba(80,220,160,0.5)';
                    BG.roundRect(ctx, 0, 0, fw, fh, w * 0.12);
                    ctx.fill();
                } else if (L && !this.isFree(t, L)) {
                    ctx.fillStyle = 'rgba(0,40,30,0.18)';
                    BG.roundRect(ctx, 0, 0, fw, fh, w * 0.12);
                    ctx.fill();
                }
                ctx.restore();
            }
        }
        canPause() {
            return this.state === 'play';
        }
    }

    BG.register('mahjong', Mahjong);
})();
