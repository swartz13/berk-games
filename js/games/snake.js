/**
 * Yılan — 10 farklı haritalı bölüm, akıcı ara kare hareketi, altın yıldız bonusu, hızlanma.
 */
(function () {
    'use strict';
    const COLS = 17;
    const APPLES_PER_LEVEL = 8;

    // Her harita (c, r, C, R) -> duvar mı?
    const MAPS = [
        { name: 'Çayır', wall: () => false },
        { name: 'Dört Köşe', wall: (c, r, C, R) => (c < 4 || c > C - 5) && (r < 5 || r > R - 6) && (c === 3 || c === C - 4 || r === 4 || r === R - 5) && !(c < 3 && r < 4) && !(c > C - 4 && r < 4) && !(c < 3 && r > R - 5) && !(c > C - 4 && r > R - 5) },
        { name: 'Artı', wall: (c, r, C, R) => (c === Math.floor(C / 2) && Math.abs(r - R / 2) < R * 0.25) || (r === Math.floor(R / 2) && Math.abs(c - C / 2) < C * 0.3) },
        { name: 'Raylar', wall: (c, r, C, R) => (r === Math.floor(R * 0.3) || r === Math.floor(R * 0.7)) && c > 2 && c < C - 3 },
        { name: 'Kutu', wall: (c, r, C, R) => { const x0 = 3, x1 = C - 4, y0 = 5, y1 = R - 6; const onRing = ((c === x0 || c === x1) && r >= y0 && r <= y1) || ((r === y0 || r === y1) && c >= x0 && c <= x1); return onRing && !(c === Math.floor(C / 2)) && !(r === Math.floor(R / 2)); } },
        { name: 'Sütunlar', wall: (c, r, C, R) => c % 4 === 2 && r % 5 === 2 && r > 1 && r < R - 2 },
        { name: 'Zikzak', wall: (c, r, C, R) => { const band = Math.floor(R / 5); return r % band === 0 && r > 0 && r < R - 2 && ((Math.floor(r / band) % 2 === 0) ? c < C - 4 : c > 3); } },
        { name: 'Kum Saati', wall: (c, r, C, R) => { const mid = R / 2; const d = Math.abs(r - mid); return (r === Math.floor(R * 0.25) || r === Math.floor(R * 0.75)) && (c < C / 2 - 2 || c > C / 2 + 1) && d > 0; } },
        { name: 'H Kapısı', wall: (c, r, C, R) => ((c === 4 || c === C - 5) && r > 3 && r < R - 4 && Math.abs(r - R / 2) > 1.5) || (r === Math.floor(R / 2) && c > 4 && c < C - 5 && Math.abs(c - C / 2) > 1.5) },
        { name: 'Labirent', wall: (c, r, C, R) => (r % 6 === 3 && c % 8 !== (Math.floor(r / 6) % 2 ? 1 : 6) && c > 0 && c < C - 1) || (c === Math.floor(C / 2) && r % 6 === 0 && r > 0) },
    ];

    class Snake extends BG.Game {
        constructor(host, meta) {
            super(host, meta);
            this.hudEl = this.hud(`<div class="g-pill"><small>Skor</small><b class="sc">0</b></div><div class="g-pill"><small>Bölüm</small><b class="lv">1</b></div><div class="g-pill"><small>Elma</small><b class="ap">0/${APPLES_PER_LEVEL}</b></div>`);
            this.$sc = this.hudEl.querySelector('.sc');
            this.$lv = this.hudEl.querySelector('.lv');
            this.$ap = this.hudEl.querySelector('.ap');
            this.swipeThreshold = 18;
            this.restart();
        }

        onResize() {
            const top = BG.insets.top + 124, bottom = this.h - 20 - BG.insets.bottom;
            this.cs = Math.floor((this.w - 16) / COLS);
            this.rows = Math.max(18, Math.floor((bottom - top) / this.cs));
            this.bx = Math.round((this.w - this.cs * COLS) / 2);
            this.by = Math.round(top + (bottom - top - this.rows * this.cs) / 2);
        }

        restart() {
            this.score = 0;
            this.level = 1;
            this.state = 'ready';
            this.particles.clear();
            this.loadLevel();
        }
        loadLevel() {
            const C = COLS, R = this.rows;
            const map = MAPS[(this.level - 1) % MAPS.length];
            this.mapName = map.name;
            this.walls = new Set();
            for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) if (map.wall(c, r, C, R)) this.walls.add(r * C + c);
            // başlangıç: alt ortada, yukarı bakan
            const sc = Math.floor(C / 2) - 3, sr = R - 3;
            for (let i = 0; i < 6; i++) { this.walls.delete(sr * C + sc + i); this.walls.delete((sr - 1) * C + sc + i); }
            this.body = [[sr, sc + 3], [sr, sc + 2], [sr, sc + 1]];
            this.prev = this.body.map((p) => [...p]);
            this.dir = [0, 1];
            this.queue = [];
            this.grow = 0;
            this.apples = 0;
            this.stepT = 0;
            this.star = null;
            this.starT = BG.rand(8, 14);
            this.speed = Math.max(0.055, 0.15 - (this.level - 1) * 0.01);
            this.placeFood();
            this.$lv.textContent = this.level;
            this.$ap.textContent = `0/${APPLES_PER_LEVEL}`;
            this.$sc.textContent = BG.fmt(this.score);
            this.banner = { text: `Bölüm ${this.level}`, sub: this.mapName, t: 0 };
            if (this._layers) for (const k in this._layers) if (k !== 'lvl' + this.level) delete this._layers[k];
            if (this._layers) delete this._layers['lvl' + this.level];
            this.state = 'ready';
        }
        free(r, c) {
            if (r < 0 || c < 0 || r >= this.rows || c >= COLS) return false;
            if (this.walls.has(r * COLS + c)) return false;
            return !this.body.some(([br, bc]) => br === r && bc === c);
        }
        placeFood() {
            let r, c, n = 0;
            do {
                r = BG.randInt(1, this.rows - 2);
                c = BG.randInt(1, COLS - 2);
            } while ((!this.free(r, c) || (this.star && this.star.r === r && this.star.c === c)) && n++ < 500);
            this.food = { r, c, t: 0 };
        }

        onSwipe(dir) {
            const d = { up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1] }[dir];
            if (this.state === 'ready') this.state = 'play';
            if (this.state !== 'play') return;
            const last = this.queue.length ? this.queue[this.queue.length - 1] : this.dir;
            if (d[0] === -last[0] && d[1] === -last[1]) return;
            if (d[0] === last[0] && d[1] === last[1]) return;
            if (this.queue.length < 2) this.queue.push(d);
            BG.haptic(6);
        }
        onTap() {
            if (this.state === 'ready') this.state = 'play';
        }

        step() {
            if (this.queue.length) this.dir = this.queue.shift();
            const [hr, hc] = this.body[0];
            const nr = hr + this.dir[0], nc = hc + this.dir[1];
            this.prev = this.body.map((p) => [...p]);
            const tailWillMove = this.grow === 0;
            const hitSelf = this.body.some(([r, c], i) => r === nr && c === nc && !(tailWillMove && i === this.body.length - 1));
            if (nr < 0 || nc < 0 || nr >= this.rows || nc >= COLS || this.walls.has(nr * COLS + nc) || hitSelf) {
                this.die();
                return;
            }
            this.body.unshift([nr, nc]);
            if (this.grow > 0) {
                this.grow--;
                this.prev.push([...this.prev[this.prev.length - 1]]);
            } else this.body.pop();
            const [x, y] = this.cc(nr, nc);
            if (nr === this.food.r && nc === this.food.c) {
                this.grow += 2;
                this.apples++;
                this.score += 10 * this.level;
                this.particles.emit(x, y, { count: 14, colors: ['#FF3B5C', '#FF8A9A', '#fff'], speed: [60, 180], size: [2, 4], life: [0.3, 0.6], gravity: 0 });
                this.texts.add(x, y - 10, '+' + 10 * this.level, { color: '#fff', size: 18 });
                BG.sfx('eat', this.apples);
                BG.haptic(15);
                this.$ap.textContent = `${this.apples}/${APPLES_PER_LEVEL}`;
                this.$sc.textContent = BG.fmt(this.score);
                if (this.apples >= APPLES_PER_LEVEL) {
                    this.levelUp();
                    return;
                }
                this.placeFood();
            }
            if (this.star && nr === this.star.r && nc === this.star.c) {
                this.score += 50 * this.level;
                this.grow += 1;
                this.particles.emit(x, y, { count: 24, colors: ['#FFD23F', '#fff'], shape: 'star', speed: [80, 220], size: [3, 6], life: [0.4, 0.8], gravity: 0 });
                this.texts.add(x, y - 10, '+' + 50 * this.level, { color: '#FFE27A', size: 22 });
                BG.sfx('coin');
                this.star = null;
                this.$sc.textContent = BG.fmt(this.score);
            }
        }
        levelUp() {
            this.state = 'between';
            BG.sfx('level');
            BG.haptic(40);
            this.particles.emit(this.w / 2, this.h / 2, { count: 60, colors: ['#FFD23F', '#7CFF8A', '#5EE0FF', '#fff'], shape: 'square', speed: [100, 380], size: [3, 7], life: [0.6, 1.2], gravity: 300 });
            this.after(1.2, () => {
                this.level++;
                this.loadLevel();
            });
        }
        die() {
            this.state = 'dead';
            this.deadT = 0;
            this.shake(8, 0.4);
            BG.sfx('thud');
            BG.sfx('lose');
            BG.haptic(120);
            const [x, y] = this.cc(this.body[0][0], this.body[0][1]);
            this.particles.emit(x, y, { count: 30, colors: ['#8F6BFF', '#5EE0FF', '#fff'], speed: [80, 260], size: [2, 5], life: [0.4, 0.9], gravity: 200 });
            this.after(1.2, () => this.gameOver({ score: this.score, extraStats: [{ label: 'Bölüm', value: this.level }, { label: 'Uzunluk', value: this.body.length }] }));
        }

        paintLevel(ctx) {
            const cs = this.cs, C = COLS, R = this.rows;
            this.fillBg(ctx, '#123B2A', '#0B2A1E', '#071A12');
            ctx.save();
            ctx.shadowColor = 'rgba(0,0,0,0.45)';
            ctx.shadowBlur = 20;
            BG.roundRect(ctx, this.bx - 6, this.by - 6, C * cs + 12, R * cs + 12, 14);
            ctx.fillStyle = '#2E7D32';
            ctx.fill();
            ctx.restore();
            for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
                ctx.fillStyle = (r + c) % 2 ? '#9BD85A' : '#A8E26A';
                ctx.fillRect(this.bx + c * cs, this.by + r * cs, cs, cs);
            }
            for (const k of this.walls) {
                const r = Math.floor(k / C), c = k % C;
                const x = this.bx + c * cs, y = this.by + r * cs;
                ctx.fillStyle = '#3E4A5C';
                BG.roundRect(ctx, x + 1, y + 1, cs - 2, cs - 2, cs * 0.2);
                ctx.fill();
                ctx.fillStyle = '#5B6B82';
                BG.roundRect(ctx, x + 2, y + 2, cs - 4, cs * 0.55, cs * 0.18);
                ctx.fill();
            }
        }
        cc(r, c) {
            return [this.bx + (c + 0.5) * this.cs, this.by + (r + 0.5) * this.cs];
        }

        update(dt) {
            if (this.banner) {
                this.banner.t += dt;
                if (this.banner.t > 2 && this.state !== 'ready') this.banner = null;
            }
            if (this.food) this.food.t += dt;
            if (this.state !== 'play') return;
            this.stepT += dt;
            while (this.stepT >= this.speed && this.state === 'play') {
                this.stepT -= this.speed;
                this.step();
            }
            this.starT -= dt;
            if (this.starT <= 0 && !this.star) {
                let r, c, n = 0;
                do { r = BG.randInt(1, this.rows - 2); c = BG.randInt(1, COLS - 2); } while (!this.free(r, c) && n++ < 300);
                this.star = { r, c, life: 6 };
                this.starT = BG.rand(10, 18);
            }
            if (this.star) {
                this.star.life -= dt;
                if (this.star.life <= 0) this.star = null;
            }
        }

        render(ctx) {
            const cs = this.cs, R = this.rows;
            this.drawLayer(ctx, 'lvl' + this.level, (c) => this.paintLevel(c));
            // yem
            if (this.food) {
                const [x, y] = this.cc(this.food.r, this.food.c);
                const s = 1 + Math.sin(this.food.t * 6) * 0.06;
                ctx.save();
                ctx.translate(x, y);
                ctx.scale(s, s);
                ctx.fillStyle = 'rgba(0,0,0,0.18)';
                ctx.beginPath();
                ctx.ellipse(0, cs * 0.32, cs * 0.34, cs * 0.12, 0, 0, Math.PI * 2);
                ctx.fill();
                const g = ctx.createRadialGradient(-cs * 0.12, -cs * 0.12, 1, 0, 0, cs * 0.45);
                g.addColorStop(0, '#FF8A9A');
                g.addColorStop(0.6, '#F0233F');
                g.addColorStop(1, '#A0001A');
                ctx.fillStyle = g;
                ctx.beginPath();
                ctx.arc(0, 0, cs * 0.4, 0, Math.PI * 2);
                ctx.fill();
                ctx.strokeStyle = '#6B3A1A';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(0, -cs * 0.35);
                ctx.lineTo(cs * 0.06, -cs * 0.5);
                ctx.stroke();
                ctx.fillStyle = '#3FBF3F';
                ctx.beginPath();
                ctx.ellipse(cs * 0.16, -cs * 0.46, cs * 0.14, cs * 0.07, -0.5, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            }
            if (this.star) {
                const [x, y] = this.cc(this.star.r, this.star.c);
                const blink = this.star.life < 2 ? (Math.sin(this.time * 20) > 0 ? 1 : 0.3) : 1;
                ctx.globalAlpha = blink;
                ctx.save();
                ctx.translate(x, y);
                ctx.rotate(this.time * 2);
                BG.starPath(ctx, 0, 0, cs * 0.5, cs * 0.22, 5);
                ctx.fillStyle = '#FFD23F';
                ctx.shadowColor = '#FFD23F';
                ctx.shadowBlur = 12;
                ctx.fill();
                ctx.restore();
                ctx.globalAlpha = 1;
            }
            // yılan
            const t = this.state === 'play' ? Math.min(1, this.stepT / this.speed) : 1;
            const pts = this.body.map((p, i) => {
                const q = this.prev[i] || p;
                return this.cc(BG.lerp(q[0], p[0], t), BG.lerp(q[1], p[1], t));
            });
            const dead = this.state === 'dead';
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            const drawPath = (width, color) => {
                ctx.strokeStyle = color;
                ctx.lineWidth = width;
                ctx.beginPath();
                pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
                ctx.stroke();
            };
            ctx.save();
            ctx.translate(0, 3);
            drawPath(cs * 0.8, 'rgba(0,0,0,0.18)');
            ctx.restore();
            drawPath(cs * 0.8, dead ? '#7A7A8A' : '#4B3BD6');
            drawPath(cs * 0.62, dead ? '#9A9AAA' : '#6E5BFF');
            ctx.strokeStyle = dead ? 'rgba(255,255,255,0.2)' : 'rgba(170,200,255,0.55)';
            ctx.lineWidth = cs * 0.16;
            ctx.setLineDash([cs * 0.1, cs * 0.5]);
            ctx.beginPath();
            pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
            ctx.stroke();
            ctx.setLineDash([]);
            // kafa
            const [hx, hy] = pts[0];
            const ang = Math.atan2(this.dir[0], this.dir[1]);
            ctx.save();
            ctx.translate(hx, hy);
            ctx.rotate(ang);
            ctx.fillStyle = dead ? '#9A9AAA' : '#7A68FF';
            ctx.beginPath();
            ctx.ellipse(0, 0, cs * 0.5, cs * 0.44, 0, 0, Math.PI * 2);
            ctx.fill();
            if (!dead && Math.sin(this.time * 7) > 0.6) {
                ctx.strokeStyle = '#FF3B5C';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(cs * 0.45, 0);
                ctx.lineTo(cs * 0.75, 0);
                ctx.lineTo(cs * 0.85, -cs * 0.08);
                ctx.moveTo(cs * 0.75, 0);
                ctx.lineTo(cs * 0.85, cs * 0.08);
                ctx.stroke();
            }
            for (const s of [-1, 1]) {
                ctx.fillStyle = '#fff';
                ctx.beginPath();
                ctx.arc(cs * 0.14, s * cs * 0.2, cs * 0.15, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#1A1040';
                if (dead) {
                    ctx.strokeStyle = '#1A1040';
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.moveTo(cs * 0.08, s * cs * 0.2 - 3); ctx.lineTo(cs * 0.2, s * cs * 0.2 + 3);
                    ctx.moveTo(cs * 0.2, s * cs * 0.2 - 3); ctx.lineTo(cs * 0.08, s * cs * 0.2 + 3);
                    ctx.stroke();
                } else {
                    ctx.beginPath();
                    ctx.arc(cs * 0.19, s * cs * 0.2, cs * 0.075, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
            ctx.restore();
            this.particles.draw(ctx);
            this.texts.draw(ctx);
            // bölüm afişi
            if (this.banner || this.state === 'ready') {
                const b = this.banner || { text: `Bölüm ${this.level}`, sub: this.mapName, t: 1 };
                const k = Math.min(1, b.t / 0.3);
                const a = this.state === 'ready' ? 1 : b.t > 1.6 ? Math.max(0, 1 - (b.t - 1.6) / 0.4) : 1;
                ctx.save();
                ctx.globalAlpha = a;
                const cy = this.by + R * cs * 0.4;
                ctx.translate(this.w / 2, cy);
                ctx.scale(BG.ease.outBack(k), BG.ease.outBack(k));
                BG.roundRect(ctx, -120, -48, 240, this.state === 'ready' ? 118 : 96, 22);
                ctx.fillStyle = 'rgba(20,40,30,0.82)';
                ctx.fill();
                ctx.font = '700 30px Fredoka, sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillStyle = '#fff';
                ctx.fillText(b.text, 0, -16);
                ctx.font = '600 17px Fredoka, sans-serif';
                ctx.fillStyle = '#A8E26A';
                ctx.fillText(b.sub, 0, 16);
                if (this.state === 'ready') {
                    ctx.font = '500 14px Fredoka, sans-serif';
                    ctx.fillStyle = 'rgba(255,255,255,0.8)';
                    ctx.fillText('Yön vermek için kaydır', 0, 48);
                }
                ctx.restore();
            }
        }
        canPause() {
            return this.state !== 'dead';
        }
    }

    BG.register('snake', Snake);
})();
