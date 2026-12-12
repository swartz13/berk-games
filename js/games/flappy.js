/**
 * Flappy Kuş — paralaks arka plan (gündüz → gün batımı → gece), kanat çırpma animasyonu, madalyalar.
 */
(function () {
    'use strict';
    const THEMES = [
        { sky: ['#4FC3F7', '#B3E5FC'], city: '#7FB8D6', hill: '#6CCB6A', ground: '#E0C178', grass: '#7ED957', cloud: 'rgba(255,255,255,0.9)' },
        { sky: ['#FF8A65', '#FFD180'], city: '#C47A6A', hill: '#8DB86A', ground: '#D9AE6A', grass: '#9BCB57', cloud: 'rgba(255,230,220,0.85)' },
        { sky: ['#1A1446', '#3B2B7A'], city: '#2A2160', hill: '#24504A', ground: '#8A7650', grass: '#3E8A4A', cloud: 'rgba(200,200,255,0.35)' },
    ];
    const MEDALS = [[50, 'Platin', '#E5F4FF'], [30, 'Altın', '#FFD23F'], [20, 'Gümüş', '#D0D6E0'], [10, 'Bronz', '#E0955A']];

    class Flappy extends BG.Game {
        constructor(host, meta) {
            super(host, meta);
            this.restart();
        }
        onResize() {
            this.k = this.h / 800;
            this.groundY = this.h - 90 - BG.insets.bottom;
            this.clouds = Array.from({ length: 6 }, (_, i) => ({ x: Math.random() * this.w, y: 140 + Math.random() * this.h * 0.35, s: 0.6 + Math.random() * 0.8 }));
            this.cityCanvas = null;
        }
        restart() {
            this.bird = { x: this.w * 0.3, y: this.h * 0.42, vy: 0, rot: 0, wing: 0 };
            this.pipes = [];
            this.score = 0;
            this.state = 'ready';
            this.scroll = 0;
            this.spawnX = 0;
            this.themeF = 0;
            this.particles.clear();
        }
        get gap() { return Math.max(132, 168 - this.score * 1.2) * this.k; }
        get speed() { return (150 + Math.min(60, this.score * 1.5)) * this.k; }

        onDown() {
            if (this.state === 'dead') return;
            if (this.state === 'ready') {
                this.state = 'play';
                this.spawnX = this.w + 40;
            }
            this.bird.vy = -470 * this.k;
            this.bird.wing = 1;
            BG.sfx('flap');
            BG.haptic(6);
        }

        update(dt) {
            const b = this.bird, k = this.k;
            if (b.wing > 0) b.wing = Math.max(0, b.wing - dt * 3.5);
            if (this.flash > 0) this.flash -= dt * 3;
            if (this.state !== 'dead' || b.y < this.groundY - 14) {
                if (this.state !== 'dead') this.scroll += this.speed * dt;
            }
            for (const c of this.clouds) {
                c.x -= (this.state === 'dead' ? 0 : 12 * c.s) * dt;
                if (c.x < -100) { c.x = this.w + 60; c.y = 140 + Math.random() * this.h * 0.35; }
            }
            const targetTheme = Math.floor(this.score / 15) % THEMES.length;
            this.themeF += (targetTheme - this.themeF) * Math.min(1, dt * 1.5);
            if (this.state === 'ready') {
                b.y = this.h * 0.42 + Math.sin(this.time * 4) * 8;
                b.wing = (Math.sin(this.time * 14) + 1) / 2;
                return;
            }
            b.vy += 1650 * k * dt;
            b.y += b.vy * dt;
            b.rot = BG.clamp(b.vy / (600 * k), -0.45, 1.4);
            if (b.y < 20) { b.y = 20; b.vy = 0; }
            if (this.state === 'play') {
                // borular
                for (const p of this.pipes) {
                    p.x -= this.speed * dt;
                    if (!p.passed && p.x + 34 * k < b.x) {
                        p.passed = true;
                        this.score++;
                        BG.sfx('coin');
                        BG.haptic(8);
                        this.pop = 1;
                    }
                }
                this.pipes = this.pipes.filter((p) => p.x > -100);
                this.spawnX -= this.speed * dt;
                if (this.spawnX <= this.w) {
                    const minY = 150 * k + this.gap / 2, maxY = this.groundY - 70 * k - this.gap / 2;
                    const last = this.pipes.length ? this.pipes[this.pipes.length - 1].cy : this.h * 0.45;
                    const cy = BG.clamp(last + BG.rand(-170, 170) * k, minY, maxY);
                    this.pipes.push({ x: this.spawnX, cy, gap: this.gap });
                    this.spawnX += 210 * k;
                }
                // çarpışma
                const r = 15 * k;
                let hit = b.y + r >= this.groundY;
                for (const p of this.pipes) {
                    const pw = 68 * k;
                    if (b.x + r > p.x && b.x - r < p.x + pw && (b.y - r < p.cy - p.gap / 2 || b.y + r > p.cy + p.gap / 2)) hit = true;
                }
                if (hit) this.die();
            }
            if (b.y > this.groundY - 14 * k) {
                b.y = this.groundY - 14 * k;
                b.vy = 0;
            }
            if (this.pop > 0) this.pop -= dt * 4;
        }
        die() {
            this.state = 'dead';
            this.flash = 1;
            this.shake(7, 0.3);
            BG.sfx('thud');
            BG.haptic(90);
            if (this.bird.vy < 0) this.bird.vy = 0;
            this.after(1.1, () => {
                const medal = MEDALS.find(([n]) => this.score >= n);
                this.gameOver({
                    score: this.score,
                    subtitle: medal ? `${medal[1]} madalya kazandın!` : 'Madalya için 10 boru geç!',
                    extraStats: [],
                });
                if (medal && this.panelEl) {
                    const card = this.panelEl.querySelector('.g-panel');
                    const m = BG.el('div', 'fl-medal');
                    m.style.background = `radial-gradient(circle at 35% 30%, #fff, ${medal[2]} 45%, ${BG.shade(medal[2], -0.35)})`;
                    m.innerHTML = BG.icon.star;
                    card.insertBefore(m, card.querySelector('.g-panel-sub'));
                }
            });
        }

        mixTheme(key) {
            const f = this.themeF, i = Math.floor(f), j = Math.min(THEMES.length - 1, i + 1), t = f - i;
            const a = THEMES[i][key], b = THEMES[j][key];
            if (Array.isArray(a)) return a.map((c, n) => mix(c, b[n], t));
            return a.startsWith('rgba') ? (t < 0.5 ? a : b) : mix(a, b, t);
        }
        render(ctx) {
            const w = this.w, h = this.h;
            const sky = this.mixTheme('sky');
            const g = ctx.createLinearGradient(0, 0, 0, this.groundY);
            g.addColorStop(0, sky[0]);
            g.addColorStop(1, sky[1]);
            ctx.fillStyle = g;
            ctx.fillRect(-20, -20, w + 40, h + 40);
            // yıldızlar (gece)
            if (this.themeF > 1.3) {
                ctx.fillStyle = `rgba(255,255,255,${(this.themeF - 1.3) * 1.2})`;
                for (let i = 0; i < 40; i++) ctx.fillRect((i * 97) % w, (i * 53) % (h * 0.5), 2, 2);
            }
            // bulutlar
            ctx.fillStyle = this.mixTheme('cloud');
            for (const c of this.clouds) {
                for (const [dx, dy, r] of [[0, 0, 22], [24, -8, 26], [50, 0, 20], [24, 6, 22]]) {
                    ctx.beginPath();
                    ctx.arc(c.x + dx * c.s, c.y + dy * c.s, r * c.s, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
            // şehir silueti
            const city = this.mixTheme('city');
            ctx.fillStyle = city;
            const off = (this.scroll * 0.2) % 60;
            for (let x = -off - 60, i = 0; x < w + 60; x += 30, i++) {
                const bh = 40 + ((i * 37) % 70);
                ctx.fillRect(x, this.groundY - 40 - bh, 26, bh + 40);
                if (this.themeF > 1.3) {
                    ctx.fillStyle = 'rgba(255,230,140,0.7)';
                    for (let wy = this.groundY - 30 - bh; wy < this.groundY - 40; wy += 10) for (let wx = 4; wx < 22; wx += 8) if (((i + wy + wx) % 3) === 0) ctx.fillRect(x + wx, wy, 3, 4);
                    ctx.fillStyle = city;
                }
            }
            // tepeler
            ctx.fillStyle = this.mixTheme('hill');
            const ho = (this.scroll * 0.45) % 140;
            for (let x = -ho - 140; x < w + 140; x += 140) {
                ctx.beginPath();
                ctx.arc(x + 70, this.groundY + 10, 70, Math.PI, 0);
                ctx.fill();
            }
            // borular
            for (const p of this.pipes) this.drawPipe(ctx, p);
            // zemin
            ctx.fillStyle = this.mixTheme('ground');
            ctx.fillRect(0, this.groundY, w, h - this.groundY);
            ctx.fillStyle = this.mixTheme('grass');
            ctx.fillRect(0, this.groundY, w, 14);
            ctx.fillStyle = 'rgba(0,0,0,0.12)';
            const so = this.scroll % 24;
            for (let x = -so; x < w; x += 24) {
                ctx.beginPath();
                ctx.moveTo(x, this.groundY + 14);
                ctx.lineTo(x + 12, this.groundY + 14);
                ctx.lineTo(x + 4, this.groundY + 26);
                ctx.lineTo(x - 8, this.groundY + 26);
                ctx.fill();
            }
            // kuş
            this.drawBird(ctx);
            this.particles.draw(ctx);
            // skor
            if (this.state !== 'ready') {
                const s = 1 + Math.max(0, this.pop || 0) * 0.25;
                ctx.save();
                ctx.translate(w / 2, BG.insets.top + 130);
                ctx.scale(s, s);
                ctx.font = '700 64px Fredoka, sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.lineJoin = 'round';
                ctx.lineWidth = 10;
                ctx.strokeStyle = 'rgba(40,30,60,0.75)';
                ctx.strokeText(this.score, 0, 0);
                ctx.fillStyle = '#fff';
                ctx.fillText(this.score, 0, 0);
                ctx.restore();
            } else {
                ctx.textAlign = 'center';
                ctx.font = '700 46px Fredoka, sans-serif';
                ctx.lineWidth = 9;
                ctx.lineJoin = 'round';
                ctx.strokeStyle = '#3A6A1A';
                ctx.strokeText('Hazır mısın?', w / 2, h * 0.27);
                ctx.fillStyle = '#FFE14D';
                ctx.fillText('Hazır mısın?', w / 2, h * 0.27);
                ctx.font = '600 18px Fredoka, sans-serif';
                ctx.fillStyle = '#fff';
                ctx.fillText('Kanat çırpmak için dokun', w / 2, h * 0.56);
                const best = BG.best(this.id);
                if (best) ctx.fillText(`En iyi: ${best}`, w / 2, h * 0.6);
            }
            if (this.flash > 0) {
                ctx.fillStyle = `rgba(255,255,255,${this.flash})`;
                ctx.fillRect(0, 0, w, h);
            }
        }
        drawPipe(ctx, p) {
            const k = this.k, pw = 68 * k, lip = 10 * k, lh = 28 * k;
            const top = p.cy - p.gap / 2, bot = p.cy + p.gap / 2;
            const grad = ctx.createLinearGradient(p.x, 0, p.x + pw, 0);
            grad.addColorStop(0, '#4CAF50');
            grad.addColorStop(0.3, '#A5E86B');
            grad.addColorStop(0.7, '#5CC04A');
            grad.addColorStop(1, '#2E7D32');
            ctx.fillStyle = grad;
            ctx.strokeStyle = '#1F5A22';
            ctx.lineWidth = 2;
            ctx.fillRect(p.x, -10, pw, top - lh + 10);
            ctx.strokeRect(p.x, -10, pw, top - lh + 10);
            ctx.fillRect(p.x, bot + lh, pw, this.groundY - bot - lh);
            ctx.strokeRect(p.x, bot + lh, pw, this.groundY - bot - lh);
            ctx.fillRect(p.x - lip / 2, top - lh, pw + lip, lh);
            ctx.strokeRect(p.x - lip / 2, top - lh, pw + lip, lh);
            ctx.fillRect(p.x - lip / 2, bot, pw + lip, lh);
            ctx.strokeRect(p.x - lip / 2, bot, pw + lip, lh);
        }
        drawBird(ctx) {
            const b = this.bird, k = this.k, r = 17 * k;
            ctx.save();
            ctx.translate(b.x, b.y);
            ctx.rotate(this.state === 'ready' ? 0 : b.rot);
            ctx.fillStyle = 'rgba(0,0,0,0.12)';
            ctx.beginPath();
            ctx.ellipse(2, 4, r * 1.15, r * 0.95, 0, 0, Math.PI * 2);
            ctx.fill();
            const g = ctx.createRadialGradient(-r * 0.3, -r * 0.4, 2, 0, 0, r * 1.2);
            g.addColorStop(0, '#FFF59D');
            g.addColorStop(0.6, '#FFD23F');
            g.addColorStop(1, '#F59E00');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.ellipse(0, 0, r * 1.15, r * 0.95, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#7A4A00';
            ctx.lineWidth = 2;
            ctx.stroke();
            // karın
            ctx.fillStyle = '#FFF3C4';
            ctx.beginPath();
            ctx.ellipse(-r * 0.15, r * 0.45, r * 0.65, r * 0.38, 0, 0, Math.PI * 2);
            ctx.fill();
            // kanat
            const wa = -0.5 + b.wing * 1.2;
            ctx.save();
            ctx.translate(-r * 0.45, r * 0.05);
            ctx.rotate(wa);
            ctx.fillStyle = '#FFB300';
            ctx.strokeStyle = '#7A4A00';
            ctx.beginPath();
            ctx.ellipse(-r * 0.25, 0, r * 0.62, r * 0.36, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
            // göz
            ctx.fillStyle = '#fff';
            ctx.beginPath();
            ctx.arc(r * 0.5, -r * 0.35, r * 0.38, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#1A1A1A';
            ctx.beginPath();
            ctx.arc(r * 0.62, -r * 0.33, r * 0.15, 0, Math.PI * 2);
            ctx.fill();
            // gaga
            ctx.fillStyle = '#FF6A2A';
            ctx.strokeStyle = '#8A2A00';
            BG.roundRect(ctx, r * 0.7, -r * 0.02, r * 0.78, r * 0.3, r * 0.14);
            ctx.fill();
            ctx.stroke();
            BG.roundRect(ctx, r * 0.66, r * 0.26, r * 0.7, r * 0.26, r * 0.12);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
        }
        canPause() {
            return this.state === 'play';
        }
    }

    function mix(a, b, t) {
        const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
        const r = Math.round(((pa >> 16) & 255) * (1 - t) + ((pb >> 16) & 255) * t);
        const g = Math.round(((pa >> 8) & 255) * (1 - t) + ((pb >> 8) & 255) * t);
        const bl = Math.round((pa & 255) * (1 - t) + (pb & 255) * t);
        return `rgb(${r},${g},${bl})`;
    }

    BG.register('flappy', Flappy);
})();
