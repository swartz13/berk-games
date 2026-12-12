/**
 * Meyve Ninja — parmakla kesme izi, ikiye ayrılan meyveler, meyve suyu lekeleri, kombo, bombalar.
 */
(function () {
    'use strict';
    const FRUITS = [
        { id: 'melon', r: 36, skin: '#2E9E45', skin2: '#1E6E30', flesh: '#FF3B5C', rim: '#EFFFD8', juice: '#FF3B5C', stripes: true, seeds: '#2A0A10' },
        { id: 'orange', r: 27, skin: '#FF9A1F', skin2: '#E06A00', flesh: '#FFC266', rim: '#FFF1D6', juice: '#FFA41F', segments: true },
        { id: 'apple', r: 25, skin: '#E8243C', skin2: '#9A0F20', flesh: '#FFF4D6', rim: '#FFF9EA', juice: '#FFF2C0', stem: true },
        { id: 'lemon', r: 24, skin: '#FFE03B', skin2: '#D9A800', flesh: '#FFF59A', rim: '#FFFDE0', juice: '#FFE84D', oval: 1.25 },
        { id: 'kiwi', r: 24, skin: '#8A5A2B', skin2: '#5C3A18', flesh: '#7BD84B', rim: '#D9FFB0', juice: '#8EE05A', seeds: '#1A1A1A', oval: 1.15 },
        { id: 'peach', r: 26, skin: '#FF9C7A', skin2: '#E8555A', flesh: '#FFD27A', rim: '#FFF0C2', juice: '#FFB36B', stem: true },
        { id: 'coconut', r: 28, skin: '#7A4A26', skin2: '#4A2A12', flesh: '#FFFFFF', rim: '#F2F2F2', juice: '#F5F5F5' },
        { id: 'plum', r: 22, skin: '#8E3FD1', skin2: '#4F1A85', flesh: '#FFD27A', rim: '#FFF0C2', juice: '#B65CFF' },
    ];

    class FruitNinja extends BG.Game {
        constructor(host, meta) {
            super(host, meta);
            this.hudEl = this.hud(`<div class="g-pill"><small>Skor</small><b class="sc">0</b></div><div class="g-pill"><small>En İyi</small><b class="bs">0</b></div><div class="g-pill fn-lives"><small>Can</small><b class="lv"></b></div>`);
            this.$sc = this.hudEl.querySelector('.sc');
            this.$bs = this.hudEl.querySelector('.bs');
            this.$lv = this.hudEl.querySelector('.lv');
            this.sprites = {};
            this.restart();
        }

        restart() {
            this.items = [];
            this.halves = [];
            this.splats = [];
            this.trail = [];
            this.score = 0;
            this.lives = 3;
            this.state = 'ready';
            this.spawnT = 1;
            this.elapsed = 0;
            this.comboList = [];
            this.flash = 0;
            this.particles.clear();
            this.$bs.textContent = BG.fmt(BG.best(this.id));
            this.$sc.textContent = '0';
            this.renderLives();
            // başlangıç karpuzu
            this.items.push({ f: FRUITS[0], x: this.w / 2, y: this.h * 0.55, vx: 0, vy: 0, rot: 0, vr: 0.6, start: true });
        }
        renderLives() {
            this.$lv.innerHTML = [0, 1, 2].map((i) => `<span style="color:${i < 3 - this.lives ? '#FF3B5C' : 'rgba(255,255,255,.25)'};margin:0 1px">✕</span>`).join('');
        }

        onResize() {
            this.bgCanvas = null;
            this.sprites = {};
            this.g = this.h * 1.05;
        }
        makeBg() {
            const c = document.createElement('canvas');
            c.width = Math.round(this.w * this.dpr);
            c.height = Math.round(this.h * this.dpr);
            const x = c.getContext('2d');
            x.scale(this.dpr, this.dpr);
            const g = x.createLinearGradient(0, 0, 0, this.h);
            g.addColorStop(0, '#6B3A1E');
            g.addColorStop(1, '#3A1C0B');
            x.fillStyle = g;
            x.fillRect(0, 0, this.w, this.h);
            const pw = this.w / 4;
            for (let i = 0; i < 5; i++) {
                const px = i * pw;
                x.fillStyle = i % 2 ? 'rgba(255,200,140,0.05)' : 'rgba(0,0,0,0.06)';
                x.fillRect(px, 0, pw, this.h);
                x.strokeStyle = 'rgba(0,0,0,0.35)';
                x.lineWidth = 3;
                x.beginPath();
                x.moveTo(px, 0);
                x.lineTo(px, this.h);
                x.stroke();
                // damarlar
                x.strokeStyle = 'rgba(40,15,0,0.25)';
                x.lineWidth = 1.5;
                for (let k = 0; k < 7; k++) {
                    const ox = px + 10 + Math.random() * (pw - 20);
                    x.beginPath();
                    x.moveTo(ox, 0);
                    for (let y = 0; y <= this.h; y += 40) x.lineTo(ox + Math.sin(y * 0.02 + k) * 6, y);
                    x.stroke();
                }
            }
            const v = x.createRadialGradient(this.w / 2, this.h / 2, this.h * 0.2, this.w / 2, this.h / 2, this.h * 0.75);
            v.addColorStop(0, 'rgba(0,0,0,0)');
            v.addColorStop(1, 'rgba(0,0,0,0.55)');
            x.fillStyle = v;
            x.fillRect(0, 0, this.w, this.h);
            this.bgCanvas = c;
        }

        fruitSprite(f) {
            if (this.sprites[f.id]) return this.sprites[f.id];
            const S = Math.ceil(f.r * 2.4), px = Math.ceil(S * this.dpr);
            const c = document.createElement('canvas');
            c.width = c.height = px;
            const x = c.getContext('2d');
            x.scale(this.dpr, this.dpr);
            x.translate(S / 2, S / 2);
            const R = f.r, oval = f.oval || 1;
            x.save();
            x.scale(oval, 1);
            x.beginPath();
            x.arc(0, 0, R, 0, Math.PI * 2);
            const g = x.createRadialGradient(-R * 0.35, -R * 0.4, R * 0.1, 0, 0, R * 1.1);
            g.addColorStop(0, BG.shade(f.skin, 0.4));
            g.addColorStop(0.55, f.skin);
            g.addColorStop(1, f.skin2);
            x.fillStyle = g;
            x.fill();
            if (f.stripes) {
                x.clip();
                x.strokeStyle = f.skin2;
                x.lineWidth = R * 0.16;
                for (let i = -3; i <= 3; i++) {
                    x.beginPath();
                    x.moveTo(i * R * 0.32, -R);
                    x.bezierCurveTo(i * R * 0.42 + R * 0.1, -R * 0.3, i * R * 0.42 - R * 0.1, R * 0.3, i * R * 0.32, R);
                    x.stroke();
                }
            }
            if (f.id === 'coconut') {
                x.strokeStyle = 'rgba(0,0,0,0.25)';
                x.lineWidth = 1.5;
                for (let i = 0; i < 18; i++) {
                    const a = Math.random() * 6.28, d = Math.random() * R * 0.8;
                    x.beginPath();
                    x.moveTo(Math.cos(a) * d, Math.sin(a) * d);
                    x.lineTo(Math.cos(a) * d + 5, Math.sin(a) * d + 2);
                    x.stroke();
                }
            }
            x.restore();
            if (f.stem) {
                x.strokeStyle = '#5A3A1A';
                x.lineWidth = 3;
                x.lineCap = 'round';
                x.beginPath();
                x.moveTo(0, -R * 0.85);
                x.quadraticCurveTo(R * 0.1, -R * 1.15, R * 0.25, -R * 1.2);
                x.stroke();
                x.fillStyle = '#4CBB3A';
                x.beginPath();
                x.ellipse(R * 0.32, -R * 1.02, R * 0.26, R * 0.12, -0.5, 0, Math.PI * 2);
                x.fill();
            }
            x.fillStyle = 'rgba(255,255,255,0.45)';
            x.beginPath();
            x.ellipse(-R * 0.35 * oval, -R * 0.42, R * 0.28, R * 0.14, -0.6, 0, Math.PI * 2);
            x.fill();
            this.sprites[f.id] = c;
            return c;
        }
        bombSprite() {
            if (this.sprites.bomb) return this.sprites.bomb;
            const R = 26, S = Math.ceil(R * 2.8), px = Math.ceil(S * this.dpr);
            const c = document.createElement('canvas');
            c.width = c.height = px;
            const x = c.getContext('2d');
            x.scale(this.dpr, this.dpr);
            x.translate(S / 2, S / 2 + 4);
            x.beginPath();
            x.arc(0, 0, R, 0, Math.PI * 2);
            const g = x.createRadialGradient(-R * 0.35, -R * 0.4, 2, 0, 0, R);
            g.addColorStop(0, '#6A6A80');
            g.addColorStop(0.5, '#25252F');
            g.addColorStop(1, '#0A0A10');
            x.fillStyle = g;
            x.fill();
            x.fillStyle = '#3A3A4A';
            BG.roundRect(x, -8, -R - 8, 16, 10, 3);
            x.fill();
            x.strokeStyle = '#C8A060';
            x.lineWidth = 3;
            x.beginPath();
            x.moveTo(0, -R - 8);
            x.quadraticCurveTo(8, -R - 18, 4, -R - 22);
            x.stroke();
            x.fillStyle = 'rgba(255,255,255,0.35)';
            x.beginPath();
            x.ellipse(-R * 0.35, -R * 0.4, R * 0.25, R * 0.12, -0.6, 0, Math.PI * 2);
            x.fill();
            x.fillStyle = '#FF2D2D';
            x.font = '700 22px Fredoka, sans-serif';
            x.textAlign = 'center';
            x.textBaseline = 'middle';
            x.fillText('✕', 0, 2);
            this.sprites.bomb = c;
            return c;
        }

        splatSprite(color, r, ang) {
            const S = r * 3.2;
            return BG.sprite(S, S, Math.min(this.dpr, 1.5), (x) => {
                x.translate(S / 2, S / 2);
                x.fillStyle = color;
                x.beginPath();
                x.arc(0, 0, r * 0.6, 0, Math.PI * 2);
                x.fill();
                for (let i = 0; i < 9; i++) {
                    const a = ang + (Math.random() - 0.5) * 2.4 + (i % 2 ? Math.PI : 0);
                    const d = r * (0.5 + Math.random() * 0.9);
                    x.beginPath();
                    x.arc(Math.cos(a) * d, Math.sin(a) * d, r * (0.08 + Math.random() * 0.18), 0, Math.PI * 2);
                    x.fill();
                }
            });
        }

        // ---------------------------------------------------------------- doğurma
        throwWave() {
            const lvl = Math.min(1, this.elapsed / 120);
            const n = BG.randInt(1, 2 + Math.floor(lvl * 4));
            const bombChance = 0.08 + lvl * 0.14;
            const burst = Math.random() < 0.25;
            for (let i = 0; i < n; i++) {
                const delay = burst ? i * 0.12 : 0;
                this.after(delay, () => {
                    if (this.state !== 'play') return;
                    const isBomb = Math.random() < bombChance && i === n - 1;
                    const x = BG.rand(this.w * 0.15, this.w * 0.85);
                    const peak = BG.rand(0.45, 0.82) * this.h;
                    const vy = -Math.sqrt(2 * this.g * peak);
                    const vx = (this.w / 2 - x) * BG.rand(0.3, 0.9) / 1.3;
                    this.items.push({ f: isBomb ? null : BG.pick(FRUITS), bomb: isBomb, x, y: this.h + 40, vx, vy, rot: BG.rand(0, 6), vr: BG.rand(-3, 3) });
                    BG.sfx('whoosh');
                });
            }
            this.spawnT = BG.rand(1.2, 2.2) * (1 - lvl * 0.45);
        }

        // ---------------------------------------------------------------- giriş
        onDown(x, y) {
            this.trail = [{ x, y, t: this.time }];
            this.swipeCount = 0;
        }
        onMove(x, y) {
            if (!this.trail.length) return;
            const last = this.trail[this.trail.length - 1];
            this.trail.push({ x, y, t: this.time });
            const dist = Math.hypot(x - last.x, y - last.y);
            if (dist < 4) return;
            if (this.time - (this._lastSwoosh || 0) > 0.25 && dist > 18) {
                this._lastSwoosh = this.time;
                BG.sfx('slice');
            }
            this.checkSlice(last.x, last.y, x, y);
        }
        onUp() {
            this.trail = [];
        }

        checkSlice(x1, y1, x2, y2) {
            const dx = x2 - x1, dy = y2 - y1, L2 = dx * dx + dy * dy;
            for (let i = this.items.length - 1; i >= 0; i--) {
                const it = this.items[i];
                const R = it.bomb ? 24 : it.f.r * (it.f.oval || 1);
                let t = L2 ? ((it.x - x1) * dx + (it.y - y1) * dy) / L2 : 0;
                t = BG.clamp(t, 0, 1);
                const px = x1 + dx * t, py = y1 + dy * t;
                if (Math.hypot(it.x - px, it.y - py) > R + 6) continue;
                this.items.splice(i, 1);
                if (it.bomb) { this.explode(it); return; }
                this.slice(it, Math.atan2(dy, dx));
            }
        }
        slice(it, ang) {
            const f = it.f;
            const nx = Math.cos(ang + Math.PI / 2), ny = Math.sin(ang + Math.PI / 2);
            for (const s of [-1, 1]) {
                this.halves.push({ f, x: it.x, y: it.y, vx: it.vx * 0.6 + nx * s * 70, vy: Math.min(it.vy, 0) * 0.4 + ny * s * 70 - 60, rot: ang, vr: s * BG.rand(2, 5), side: s, life: 3 });
            }
            this.particles.emit(it.x, it.y, { count: 22, colors: [f.juice, BG.shade(f.juice, 0.3)], speed: [80, 320], size: [2, 5], life: [0.4, 0.9], gravity: 700 });
            this.particles.emit(it.x, it.y, { count: 8, color: f.juice, speed: [180, 420], size: [3, 6], life: [0.3, 0.6], gravity: 700, angle: ang, spread: 0.5 });
            this.splats.push({ x: it.x, y: it.y, life: 4, img: this.splatSprite(f.juice, f.r * BG.rand(1.2, 1.9), ang) });
            if (this.splats.length > 14) this.splats.shift();
            BG.sfx('splat');
            BG.haptic(14);
            if (it.start) {
                this.state = 'play';
                this.spawnT = 0.6;
                BG.sfx('power');
                return;
            }
            this.score++;
            this.comboList.push(this.time);
            this.comboList = this.comboList.filter((t) => this.time - t < 0.28);
            if (this.comboList.length >= 3) {
                this.comboShown = { n: this.comboList.length, x: it.x, y: it.y, t: this.time };
            }
            this.$sc.textContent = BG.fmt(this.score);
        }
        explode(it) {
            this.state = 'over';
            this.flash = 1;
            this.shake(14, 0.6);
            BG.sfx('boom');
            BG.haptic(200);
            this.particles.emit(it.x, it.y, { count: 60, colors: ['#FFF', '#FFD23F', '#FF7A1A', '#FF2D2D'], speed: [100, 600], size: [2, 7], life: [0.5, 1.4], gravity: 200, shape: 'spark', glow: true });
            this.after(1.6, () => this.gameOver({ title: 'Bomba!', score: this.score }));
        }
        loseLife(it) {
            if (this.state !== 'play') return;
            this.lives--;
            this.renderLives();
            BG.sfx('bad');
            BG.haptic(50);
            this.texts.add(BG.clamp(it.x, 30, this.w - 30), this.h - 40, '✕', { color: '#FF3B5C', size: 34, vy: -60 });
            if (this.lives <= 0) {
                this.state = 'over';
                this.after(1.0, () => this.gameOver({ title: 'Meyveler Kaçtı!', score: this.score }));
            }
        }

        update(dt) {
            if (!this.bgCanvas) this.makeBg();
            if (this.state === 'play') {
                this.elapsed += dt;
                this.spawnT -= dt;
                if (this.spawnT <= 0) this.throwWave();
            }
            for (let i = this.items.length - 1; i >= 0; i--) {
                const it = this.items[i];
                if (it.start) {
                    it.y = this.h * 0.55 + Math.sin(this.time * 2) * 8;
                    it.rot += dt * 0.6;
                    continue;
                }
                it.vy += this.g * dt;
                it.x += it.vx * dt;
                it.y += it.vy * dt;
                it.rot += it.vr * dt;
                if (it.bomb && Math.random() < 0.6) {
                    const a = it.rot;
                    this.particles.emit(it.x + Math.cos(a - 1.2) * 34, it.y + Math.sin(a - 1.2) * 34, { count: 1, colors: ['#FFD23F', '#FF7A1A', '#fff'], speed: [20, 80], size: [1.5, 3], life: [0.2, 0.4], gravity: -100, glow: true });
                }
                if (it.vy > 0 && it.y > this.h + 60) {
                    this.items.splice(i, 1);
                    if (!it.bomb) this.loseLife(it);
                }
            }
            for (let i = this.halves.length - 1; i >= 0; i--) {
                const h = this.halves[i];
                h.vy += this.g * dt;
                h.x += h.vx * dt;
                h.y += h.vy * dt;
                h.rot += h.vr * dt;
                if (h.y > this.h + 80) this.halves.splice(i, 1);
            }
            for (let i = this.splats.length - 1; i >= 0; i--) {
                this.splats[i].life -= dt;
                if (this.splats[i].life <= 0) this.splats.splice(i, 1);
            }
            this.trail = this.trail.filter((p) => this.time - p.t < 0.14);
            if (this.flash > 0) this.flash -= dt * 1.2;
            if (this.comboShown && this.comboShown.n >= 3 && !this.comboShown.done && this.time - this.comboShown.t > 0.3) {
                const c = this.comboShown;
                c.done = true;
                this.score += c.n;
                this.$sc.textContent = BG.fmt(this.score);
                this.texts.add(BG.clamp(c.x, 80, this.w - 80), c.y - 20, `${c.n} Meyve Kombo! +${c.n}`, { color: '#FFE27A', size: 22, life: 1.2 });
                BG.sfx('coin');
            }
        }

        render(ctx) {
            if (this.bgCanvas) ctx.drawImage(this.bgCanvas, 0, 0, this.w, this.h);
            // lekeler
            for (const s of this.splats) {
                ctx.globalAlpha = Math.min(0.55, s.life / 4);
                const S = s.img.width / this.dpr;
                ctx.drawImage(s.img, s.x - S / 2, s.y - S / 2, S, S);
            }
            ctx.globalAlpha = 1;
            // başlangıç halkası
            for (const it of this.items) {
                if (!it.start) continue;
                ctx.save();
                ctx.translate(it.x, it.y);
                ctx.rotate(-this.time * 0.8);
                ctx.strokeStyle = 'rgba(255,255,255,0.55)';
                ctx.lineWidth = 4;
                ctx.setLineDash([14, 10]);
                ctx.beginPath();
                ctx.arc(0, 0, 70, 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();
                ctx.font = '700 22px Fredoka, sans-serif';
                ctx.textAlign = 'center';
                ctx.fillStyle = '#fff';
                ctx.fillText('Başlamak için karpuzu kes!', this.w / 2, it.y + 110);
            }
            // yarımlar
            for (const h of this.halves) {
                const img = this.fruitSprite(h.f);
                const S = img.width / this.dpr;
                ctx.save();
                ctx.translate(h.x, h.y);
                ctx.rotate(h.rot);
                ctx.beginPath();
                ctx.rect(-S, h.side < 0 ? -S : 0, S * 2, S);
                ctx.clip();
                ctx.drawImage(img, -S / 2, -S / 2, S, S);
                const R = h.f.r * (h.f.oval || 1);
                ctx.fillStyle = h.f.rim;
                ctx.beginPath();
                ctx.ellipse(0, 0, R * 0.95, R * 0.32, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = h.f.flesh;
                ctx.beginPath();
                ctx.ellipse(0, 0, R * 0.82, R * 0.24, 0, 0, Math.PI * 2);
                ctx.fill();
                if (h.f.seeds) {
                    ctx.fillStyle = h.f.seeds;
                    for (let i = -2; i <= 2; i++) {
                        ctx.beginPath();
                        ctx.ellipse(i * R * 0.25, 0, 1.6, 2.6, 0, 0, Math.PI * 2);
                        ctx.fill();
                    }
                }
                ctx.restore();
            }
            // meyveler
            for (const it of this.items) {
                const img = it.bomb ? this.bombSprite() : this.fruitSprite(it.f);
                const S = img.width / this.dpr;
                ctx.save();
                ctx.translate(it.x, it.y);
                ctx.rotate(it.rot);
                if (it.start) ctx.scale(1.8, 1.8);
                ctx.drawImage(img, -S / 2, -S / 2, S, S);
                ctx.restore();
            }
            // kılıç izi
            const tr = this.trail;
            if (tr.length > 1) {
                ctx.save();
                ctx.lineCap = 'round';
                ctx.lineJoin = 'round';
                for (let pass = 0; pass < 2; pass++) {
                    for (let i = 1; i < tr.length; i++) {
                        const k = i / tr.length;
                        ctx.strokeStyle = pass === 0 ? `rgba(140,220,255,${0.35 * k})` : `rgba(255,255,255,${k})`;
                        ctx.lineWidth = (pass === 0 ? 16 : 6) * k + 1;
                        ctx.beginPath();
                        ctx.moveTo(tr[i - 1].x, tr[i - 1].y);
                        ctx.lineTo(tr[i].x, tr[i].y);
                        ctx.stroke();
                    }
                }
                ctx.restore();
            }
            this.particles.draw(ctx);
            this.texts.draw(ctx);
            if (this.flash > 0) {
                ctx.fillStyle = `rgba(255,255,255,${Math.min(1, this.flash)})`;
                ctx.fillRect(0, 0, this.w, this.h);
            }
        }
        canPause() {
            return this.state !== 'over';
        }
    }

    BG.register('fruit', FruitNinja);
})();
