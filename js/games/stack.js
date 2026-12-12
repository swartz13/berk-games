/**
 * Kule Yap — izometrik bloklar, dokununca bırak, taşan kısım kesilip düşer, mükemmel yerleştirme kombosu.
 */
(function () {
    'use strict';
    const SIZE = 120, H = 24, RANGE = 170, PERFECT = 5;

    class Stack extends BG.Game {
        constructor(host, meta) {
            super(host, meta);
            this.restart();
        }
        restart() {
            this.closePanel();
            this.blocks = [{ x: -SIZE / 2, z: -SIZE / 2, w: SIZE, d: SIZE, y: 0, hue: 200 }];
            for (let i = 1; i <= 3; i++) this.blocks.unshift({ x: -SIZE / 2, z: -SIZE / 2, w: SIZE, d: SIZE, y: -i * H, hue: 200 });
            this.debris = [];
            this.rings = [];
            this.score = 0;
            this.combo = 0;
            this.camY = 0;
            this.state = 'ready';
            this.spawn();
        }
        top() {
            return this.blocks[this.blocks.length - 1];
        }
        spawn() {
            const t = this.top();
            const axis = this.blocks.length % 2 ? 'x' : 'z';
            this.cur = { ...t, y: t.y + H, hue: (t.hue + 9) % 360, axis, dir: 1, t: 0 };
            this.cur[axis] = (axis === 'x' ? t.x : t.z) - RANGE;
            this.speed = Math.min(330, 150 + this.score * 4);
        }
        onDown() {
            if (this.state === 'ready') { this.state = 'play'; return; }
            if (this.state !== 'play') return;
            this.place();
        }
        place() {
            const c = this.cur, p = this.top(), ax = c.axis;
            const pos = ax === 'x' ? 'x' : 'z', len = ax === 'x' ? 'w' : 'd';
            let delta = c[pos] - p[pos];
            if (Math.abs(delta) <= PERFECT) {
                c[pos] = p[pos];
                delta = 0;
                this.combo++;
                this.rings.push({ b: { ...c }, t: 0 });
                BG.sfx('pop', Math.min(12, 4 + this.combo));
                BG.haptic(20);
                if (this.combo >= 3) {
                    // ödül: blok biraz büyür
                    const grow = Math.min(10, SIZE - c[len]);
                    if (grow > 0) { c[len] += grow; c[pos] -= grow / 2; }
                }
                if (this.combo >= 2) this.texts.add(this.w / 2, this.h * 0.32, this.combo >= 5 ? 'Mükemmel x' + this.combo : 'Mükemmel!', { color: '#fff', size: 26 });
            } else {
                this.combo = 0;
                const overlap = c[len] - Math.abs(delta);
                if (overlap <= 0) {
                    this.debris.push({ ...c, vy: 0, rot: 0 });
                    this.cur = null;
                    return this.lose();
                }
                const cutLen = Math.abs(delta);
                const piece = { ...c };
                if (delta > 0) {
                    piece[pos] = p[pos] + p[len];
                    c[pos] = c[pos];
                } else {
                    piece[pos] = c[pos];
                    c[pos] = p[pos];
                }
                piece[len] = cutLen;
                c[len] = overlap;
                this.debris.push({ ...piece, vy: 0 });
                BG.sfx('thud');
                BG.haptic(12);
            }
            delete c.t;
            this.blocks.push(c);
            if (this.blocks.length > 40) this.blocks.shift();
            this.score++;
            this.spawn();
        }
        lose() {
            this.state = 'over';
            BG.sfx('lose');
            BG.haptic(100);
            this.after(1.2, () => this.gameOver({ title: 'Kule Bitti', score: this.score }));
        }

        update(dt) {
            if (this.cur && this.state === 'play') {
                const c = this.cur, p = this.top(), pos = c.axis;
                const base = pos === 'x' ? p.x : p.z;
                c[pos] += c.dir * this.speed * dt;
                if (c[pos] > base + RANGE) { c[pos] = base + RANGE; c.dir = -1; }
                if (c[pos] < base - RANGE) { c[pos] = base - RANGE; c.dir = 1; }
            }
            for (let i = this.debris.length - 1; i >= 0; i--) {
                const d = this.debris[i];
                d.vy -= 900 * dt;
                d.y += d.vy * dt;
                if (d.y < this.camY - 900) this.debris.splice(i, 1);
            }
            for (let i = this.rings.length - 1; i >= 0; i--) {
                this.rings[i].t += dt;
                if (this.rings[i].t > 0.5) this.rings.splice(i, 1);
            }
            const target = this.top().y;
            this.camY += (target - this.camY) * Math.min(1, dt * 4);
        }

        proj(x, y, z) {
            const k = this.k;
            return [this.w / 2 + (x - z) * 0.866 * k, this.h * 0.58 + ((x + z) * 0.5 - (y - this.camY)) * k];
        }
        drawBox(ctx, b, alpha = 1) {
            const { x, z, w, d, y } = b;
            const P = (a, yy, c) => this.proj(a, yy, c);
            const top = [P(x, y + H, z), P(x + w, y + H, z), P(x + w, y + H, z + d), P(x, y + H, z + d)];
            const bot = [P(x + w, y, z), P(x + w, y, z + d), P(x, y, z + d)];
            const poly = (pts, color) => {
                ctx.fillStyle = color;
                ctx.beginPath();
                ctx.moveTo(pts[0][0], pts[0][1]);
                for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
                ctx.closePath();
                ctx.fill();
            };
            ctx.globalAlpha = alpha;
            poly([top[1], top[2], bot[1], bot[0]], `hsl(${b.hue},62%,48%)`);
            poly([top[2], top[3], bot[2], bot[1]], `hsl(${b.hue},62%,38%)`);
            poly(top, `hsl(${b.hue},70%,64%)`);
            ctx.globalAlpha = 1;
        }
        onResize() {
            this.k = Math.min(1.25, this.w / 330);
        }
        render(ctx) {
            const hue = this.top().hue;
            const g = ctx.createLinearGradient(0, 0, 0, this.h);
            g.addColorStop(0, `hsl(${(hue + 30) % 360},55%,72%)`);
            g.addColorStop(1, `hsl(${(hue + 60) % 360},45%,40%)`);
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, this.w, this.h);
            for (const b of this.blocks) this.drawBox(ctx, b);
            for (const r of this.rings) {
                const k = r.t / 0.5, b = r.b, e = 10 + k * 18;
                const pts = [this.proj(b.x - e, b.y + H, b.z - e), this.proj(b.x + b.w + e, b.y + H, b.z - e), this.proj(b.x + b.w + e, b.y + H, b.z + b.d + e), this.proj(b.x - e, b.y + H, b.z + b.d + e)];
                ctx.strokeStyle = `rgba(255,255,255,${1 - k})`;
                ctx.lineWidth = 3;
                ctx.beginPath();
                pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
                ctx.closePath();
                ctx.stroke();
            }
            if (this.cur) this.drawBox(ctx, this.cur);
            for (const d of this.debris) this.drawBox(ctx, d, 0.9);
            // skor
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.font = '700 64px Fredoka, sans-serif';
            ctx.fillStyle = 'rgba(255,255,255,0.92)';
            ctx.fillText(this.score, this.w / 2, BG.insets.top + 130);
            if (this.state === 'ready') {
                ctx.font = '700 30px Fredoka, sans-serif';
                ctx.fillText('Kule Yap', this.w / 2, this.h * 0.2 + 40);
                ctx.font = '600 17px Fredoka, sans-serif';
                ctx.fillText('Bloğu bırakmak için dokun', this.w / 2, this.h * 0.86);
                const best = BG.best(this.id);
                if (best) ctx.fillText('En iyi: ' + best, this.w / 2, this.h * 0.86 + 26);
            }
            this.texts.draw(ctx);
        }
        canPause() {
            return this.state === 'play';
        }
    }

    BG.register('stack', Stack);
})();
