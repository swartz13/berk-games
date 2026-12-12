/**
 * Hava Hokeyi — 3 zorlukta yapay zekâ, disk fiziği, gol animasyonu, 7 golde biten maç.
 */
(function () {
    'use strict';
    const WIN = 7;
    const LEVELS = {
        // speed: raket hızı, react: savunma tahmini, aim: isabet, attack: saldırı isteği,
        // shot: vuruş gücü, err: konum hatası (px), lazy: bazen duraksama olasılığı
        easy: { name: 'Kolay', speed: 170, react: 0.3, aim: 0.1, attack: 0.25, shot: 0.4, err: 34, lazy: 0.5 },
        normal: { name: 'Orta', speed: 320, react: 0.6, aim: 0.5, attack: 0.5, shot: 0.72, err: 12, lazy: 0.18 },
        hard: { name: 'Zor', speed: 450, react: 0.85, aim: 0.8, attack: 0.7, shot: 0.9, err: 5, lazy: 0.08 },
    };

    class Hockey extends BG.Game {
        constructor(host, meta) {
            super(host, meta);
            this.hudEl = this.hud(`<div class="g-pill"><small>Rakip</small><b class="ai">0</b></div><div class="g-pill"><small>Sen</small><b class="me">0</b></div>`);
            this.$ai = this.hudEl.querySelector('.ai');
            this.$me = this.hudEl.querySelector('.me');
            this.state = 'menu';
            this.layoutTable();
            this.resetObjects();
            this.showMenu();
        }
        onResize() {
            this.layoutTable();
        }
        layoutTable() {
            const top = BG.insets.top + 116, bottom = this.h - 16 - BG.insets.bottom;
            this.tx = 14;
            this.tw = this.w - 28;
            this.ty = top;
            this.th = bottom - top;
            this.cy = this.ty + this.th / 2;
            this.goalW = this.tw * 0.38;
            this.pr = Math.min(18, this.tw * 0.055);
            this.mr = this.pr * 1.65;
            this.mallets = {};
        }
        resetObjects(serveTo) {
            this.puck = { x: this.w / 2, y: this.cy + (serveTo === 'ai' ? -60 : serveTo === 'me' ? 60 : 0), vx: 0, vy: 0, trail: [] };
            this.me = { x: this.w / 2, y: this.ty + this.th - this.mr * 2.2, vx: 0, vy: 0, tx: this.w / 2, ty: this.ty + this.th - this.mr * 2.2 };
            this.ai = { x: this.w / 2, y: this.ty + this.mr * 2.2, vx: 0, vy: 0 };
        }
        showMenu() {
            this.panel({
                title: 'Hava Hokeyi',
                subtitle: `İlk ${WIN} golü atan kazanır. Zorluk seç:`,
                buttons: [
                    { label: 'Kolay', kind: 'secondary', action: () => this.start('easy') },
                    { label: 'Orta', kind: 'primary', action: () => this.start('normal') },
                    { label: 'Zor', kind: 'secondary', action: () => this.start('hard') },
                    { label: 'Ana Menü', icon: 'home', kind: 'ghost', action: () => this.exit() },
                ],
            });
        }
        start(level) {
            this.closePanel();
            this.level = level;
            this.cfg = LEVELS[level];
            this.score = { me: 0, ai: 0 };
            this.updateHud();
            this.resetObjects('me');
            this.state = 'play';
            this.pauseT = 0.6;
        }
        restart() {
            this.state = 'menu';
            this.showMenu();
        }
        updateHud() {
            this.$ai.textContent = this.score ? this.score.ai : 0;
            this.$me.textContent = this.score ? this.score.me : 0;
        }

        onDown(x, y) {
            this.touch = true;
            this.onMove(x, y);
        }
        onMove(x, y) {
            if (!this.touch || this.state !== 'play') return;
            this.me.tx = x;
            this.me.ty = y - this.mr * 0.6;
        }
        onUp() {
            this.touch = false;
        }

        clampMallet(m, top) {
            const r = this.mr;
            m.x = BG.clamp(m.x, this.tx + r, this.tx + this.tw - r);
            if (top) m.y = BG.clamp(m.y, this.ty + r, this.cy - r);
            else m.y = BG.clamp(m.y, this.cy + r, this.ty + this.th - r);
        }
        collide(m) {
            const p = this.puck;
            const dx = p.x - m.x, dy = p.y - m.y, d = Math.hypot(dx, dy), min = this.pr + this.mr;
            if (d >= min || d === 0) return;
            const nx = dx / d, ny = dy / d;
            p.x = m.x + nx * min;
            p.y = m.y + ny * min;
            const rvx = p.vx - m.vx, rvy = p.vy - m.vy;
            const vn = rvx * nx + rvy * ny;
            if (vn < 0) {
                p.vx -= 1.9 * vn * nx;
                p.vy -= 1.9 * vn * ny;
            }
            const isAI = m === this.ai;
            const power = isAI ? this.cfg.shot : 1;
            if (isAI) { p.vx *= 0.6 + 0.4 * power; p.vy *= 0.6 + 0.4 * power; }
            p.vx += m.vx * 0.35 * power;
            p.vy += m.vy * 0.35 * power;
            const sp = Math.hypot(p.vx, p.vy), max = isAI ? 500 + 900 * power : 1600;
            if (sp > max) { p.vx *= max / sp; p.vy *= max / sp; }
            if (this.time - (this._lastHit || 0) > 0.06) {
                this._lastHit = this.time;
                BG.sfx('hit', Math.min(6, sp / 250));
                if (m === this.me) BG.haptic(Math.min(40, 8 + sp / 50));
                this.particles.emit(p.x - nx * this.pr, p.y - ny * this.pr, { count: 6, colors: ['#fff', '#5EE0FF'], speed: [40, 160], size: [1.5, 3], life: [0.2, 0.4], gravity: 0, glow: true });
            }
        }

        update(dt) {
            if (this.goalAnim) {
                this.goalAnim.t += dt;
                if (this.goalAnim.t > 1.6) {
                    const who = this.goalAnim.who;
                    this.goalAnim = null;
                    if (this.score.me >= WIN || this.score.ai >= WIN) this.finish();
                    else { this.resetObjects(who === 'me' ? 'ai' : 'me'); this.pauseT = 0.5; }
                }
                return;
            }
            if (this.state !== 'play') return;
            if (this.pauseT > 0) { this.pauseT -= dt; }
            const steps = 4, h = dt / steps;
            for (let s = 0; s < steps && !this.goalAnim; s++) this.physics(h);
            const p = this.puck;
            p.trail.push([p.x, p.y]);
            if (p.trail.length > 10) p.trail.shift();
        }
        physics(dt) {
            const me = this.me, ai = this.ai, p = this.puck, cfg = this.cfg;
            // oyuncu raketi
            const ox = me.x, oy = me.y;
            me.x += (me.tx - me.x) * Math.min(1, dt * 30);
            me.y += (me.ty - me.y) * Math.min(1, dt * 30);
            this.clampMallet(me, false);
            me.vx = (me.x - ox) / dt;
            me.vy = (me.y - oy) / dt;
            // yapay zekâ
            const aox = ai.x, aoy = ai.y;
            let tx, ty;
            const homeY = this.ty + this.mr * 2;
            if (p.y < this.cy && (p.vy < 120 || Math.random() < cfg.attack * dt * 4)) {
                // saldırı: diskin arkasına geçip kaleye vur
                const goalX = this.w / 2 + (Math.random() - 0.5) * this.goalW * (1 - cfg.aim);
                const ang = Math.atan2(this.ty + this.th - p.y, goalX - p.x);
                tx = p.x - Math.cos(ang) * (this.mr * 0.6);
                ty = p.y - Math.sin(ang) * (this.mr * 0.6) - 4;
                if (p.y < ai.y) { tx = p.x + (p.x < this.w / 2 ? 1 : -1) * this.mr * 1.5; ty = p.y - this.mr; }
            } else {
                // savunma: kale ile disk arasına geç
                const predX = p.vy < 0 ? p.x + (p.vx * (p.y - homeY)) / Math.max(1, -p.vy) * cfg.react : p.x;
                tx = this.w / 2 + (BG.clamp(predX, this.tx, this.tx + this.tw) - this.w / 2) * 0.7 * cfg.react;
                ty = homeY + (p.y < this.cy ? 20 : 0);
            }
            // insan gibi hata: yavaşça değişen sapma ve ara sıra duraksama
            tx += Math.sin(this.time * 1.3) * cfg.err;
            ty += Math.cos(this.time * 0.9) * cfg.err * 0.4;
            this.lazyT = (this.lazyT || 0) - dt;
            if (this.lazyT <= 0) {
                this.lazyT = 0.6 + Math.random() * 0.8;
                this.lazy = Math.random() < cfg.lazy ? 0.35 + Math.random() * 0.35 : 0;
            }
            if (this.lazy > 0) { this.lazy -= dt; tx = ai.x; ty = ai.y; }
            const dx = tx - ai.x, dy = ty - ai.y, d = Math.hypot(dx, dy);
            if (d > 1 && this.pauseT <= 0) {
                const step = Math.min(d, cfg.speed * dt);
                ai.x += (dx / d) * step;
                ai.y += (dy / d) * step;
            }
            this.clampMallet(ai, true);
            ai.vx = (ai.x - aox) / dt;
            ai.vy = (ai.y - aoy) / dt;
            // disk
            const fr = Math.pow(0.55, dt);
            p.vx *= fr;
            p.vy *= fr;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            const L = this.tx + this.pr, R = this.tx + this.tw - this.pr;
            if (p.x < L) { p.x = L; p.vx = Math.abs(p.vx) * 0.9; this.wallHit(); }
            if (p.x > R) { p.x = R; p.vx = -Math.abs(p.vx) * 0.9; this.wallHit(); }
            const inMouth = Math.abs(p.x - this.w / 2) < this.goalW / 2 - this.pr * 0.3;
            if (p.y < this.ty + this.pr) {
                if (inMouth) { if (p.y < this.ty - this.pr) return this.goal('me'); }
                else { p.y = this.ty + this.pr; p.vy = Math.abs(p.vy) * 0.9; this.wallHit(); }
            }
            if (p.y > this.ty + this.th - this.pr) {
                if (inMouth) { if (p.y > this.ty + this.th + this.pr) return this.goal('ai'); }
                else { p.y = this.ty + this.th - this.pr; p.vy = -Math.abs(p.vy) * 0.9; this.wallHit(); }
            }
            this.collide(me);
            this.collide(ai);
            // raket diski duvara sıkıştırırsa masanın içinde tut
            p.x = BG.clamp(p.x, L, R);
            const inMouth2 = Math.abs(p.x - this.w / 2) < this.goalW / 2 - this.pr * 0.3;
            if (!inMouth2) p.y = BG.clamp(p.y, this.ty + this.pr, this.ty + this.th - this.pr);
        }
        wallHit() {
            if (this.time - (this._lastWall || 0) > 0.08) {
                this._lastWall = this.time;
                BG.sfx('hit', 1);
            }
        }
        goal(who) {
            this.score[who]++;
            this.updateHud();
            this.goalAnim = { who, t: 0 };
            const y = who === 'me' ? this.ty : this.ty + this.th;
            this.particles.emit(this.w / 2, y, { count: 50, colors: who === 'me' ? ['#5EE0FF', '#fff', '#7CFF8A'] : ['#FF4F8B', '#fff', '#FFB648'], shape: 'square', speed: [100, 420], size: [3, 7], life: [0.6, 1.2], gravity: 200 });
            this.shake(8, 0.4);
            BG.sfx(who === 'me' ? 'win' : 'bad');
            BG.haptic(who === 'me' ? 60 : 120);
        }
        finish() {
            this.state = 'over';
            const won = this.score.me > this.score.ai;
            if (won) {
                const wins = BG.store.get('hockey.wins', 0) + 1;
                BG.store.set('hockey.wins', wins);
                BG.store.set('best.hockey', wins);
            }
            BG.sfx(won ? 'win' : 'lose');
            this.panel({
                badge: won ? 'KAZANDIN!' : null,
                title: won ? 'Tebrikler!' : 'Kaybettin',
                subtitle: `Zorluk: ${this.cfg.name}`,
                stats: [{ label: 'Sen', value: this.score.me, hl: won }, { label: 'Rakip', value: this.score.ai }],
                buttons: [
                    { label: 'Rövanş', icon: 'restart', kind: 'primary', action: () => this.start(this.level) },
                    { label: 'Zorluk Değiştir', kind: 'secondary', action: () => { this.closePanel(); this.showMenu(); } },
                    { label: 'Ana Menü', icon: 'home', kind: 'ghost', action: () => this.exit() },
                ],
            });
        }

        drawMallet(ctx, m, color) {
            const r = this.mr, S = r * 3;
            this.mallets = this.mallets || {};
            const key = color + r;
            if (!this.mallets[key]) this.mallets[key] = BG.sprite(S, S, this.dpr, (x) => { x.translate(S / 2, S / 2); this.paintMallet(x, color); });
            ctx.drawImage(this.mallets[key], m.x - S / 2, m.y - S / 2, S, S);
        }
        paintMallet(ctx, color) {
            const r = this.mr;
            ctx.save();
            ctx.fillStyle = 'rgba(0,0,0,0.35)';
            ctx.beginPath();
            ctx.ellipse(3, 6, r, r * 0.9, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowColor = color;
            ctx.shadowBlur = 18;
            const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 2, 0, 0, r);
            g.addColorStop(0, BG.shade(color, 0.5));
            g.addColorStop(1, BG.shade(color, -0.3));
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(0, 0, r, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
            ctx.fillStyle = BG.shade(color, -0.15);
            ctx.beginPath();
            ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
            ctx.fill();
            const g2 = ctx.createRadialGradient(-r * 0.15, -r * 0.2, 1, 0, 0, r * 0.4);
            g2.addColorStop(0, '#fff');
            g2.addColorStop(1, BG.shade(color, 0.2));
            ctx.fillStyle = g2;
            ctx.beginPath();
            ctx.arc(0, 0, r * 0.38, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }
        render(ctx) {
            const w = this.w;
            this.drawLayer(ctx, 'table', (c) => this.paintTable(c));
            this.renderPlay(ctx, w);
        }
        paintTable(ctx) {
            const w = this.w;
            this.fillBg(ctx, '#1A0B3A', '#120728', '#08031A');
            const { tx, ty, tw, th, cy } = this;
            // masa
            ctx.save();
            ctx.shadowColor = 'rgba(94,224,255,0.4)';
            ctx.shadowBlur = 24;
            BG.roundRect(ctx, tx, ty, tw, th, 28);
            const g = ctx.createLinearGradient(0, ty, 0, ty + th);
            g.addColorStop(0, '#E9F6FF');
            g.addColorStop(0.5, '#FFFFFF');
            g.addColorStop(1, '#E9F6FF');
            ctx.fillStyle = g;
            ctx.fill();
            ctx.restore();
            // hava delikleri
            ctx.fillStyle = 'rgba(80,120,170,0.12)';
            for (let y = ty + 16; y < ty + th; y += 18) for (let x = tx + 16; x < tx + tw; x += 18) ctx.fillRect(x, y, 2, 2);
            // çizgiler
            ctx.strokeStyle = 'rgba(255,79,139,0.55)';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(tx, cy);
            ctx.lineTo(tx + tw, cy);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(w / 2, cy, tw * 0.17, 0, Math.PI * 2);
            ctx.stroke();
            ctx.strokeStyle = 'rgba(46,140,255,0.45)';
            for (const [yy, dir] of [[ty, 1], [ty + th, -1]]) {
                ctx.beginPath();
                ctx.arc(w / 2, yy, this.goalW * 0.62, dir > 0 ? 0 : Math.PI, dir > 0 ? Math.PI : Math.PI * 2);
                ctx.stroke();
            }
            // kaleler
            for (const [yy, col] of [[ty, '#FF4F8B'], [ty + th, '#26C6FF']]) {
                ctx.fillStyle = '#1A1030';
                BG.roundRect(ctx, w / 2 - this.goalW / 2, yy - 6, this.goalW, 12, 6);
                ctx.fill();
                ctx.fillStyle = col;
                BG.roundRect(ctx, w / 2 - this.goalW / 2, yy - 2, this.goalW, 4, 2);
                ctx.fill();
            }
            // kenar
            BG.roundRect(ctx, tx, ty, tw, th, 28);
            ctx.strokeStyle = '#5B6B8A';
            ctx.lineWidth = 6;
            ctx.stroke();
        }
        renderPlay(ctx, w) {
            const cy = this.cy;
            // disk izi
            const p = this.puck;
            p.trail.forEach(([x, y], i) => {
                ctx.fillStyle = `rgba(40,60,120,${(i / p.trail.length) * 0.18})`;
                ctx.beginPath();
                ctx.arc(x, y, this.pr * (i / p.trail.length), 0, Math.PI * 2);
                ctx.fill();
            });
            // disk
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.fillStyle = 'rgba(0,0,0,0.25)';
            ctx.beginPath();
            ctx.ellipse(2, 4, this.pr, this.pr * 0.85, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#1C1C2C';
            ctx.beginPath();
            ctx.arc(0, 0, this.pr, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#FFD23F';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(0, 0, this.pr * 0.65, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
            this.drawMallet(ctx, this.ai, '#FF4F8B');
            this.drawMallet(ctx, this.me, '#26C6FF');
            this.particles.draw(ctx);
            if (this.goalAnim) {
                const k = this.goalAnim.t;
                const s = k < 0.3 ? BG.ease.outBack(k / 0.3) : 1;
                ctx.save();
                ctx.globalAlpha = k > 1.2 ? 1 - (k - 1.2) / 0.4 : 1;
                ctx.translate(w / 2, cy);
                ctx.scale(s, s);
                ctx.font = '700 64px Fredoka, sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.lineWidth = 10;
                ctx.lineJoin = 'round';
                ctx.strokeStyle = '#1A0B3A';
                ctx.strokeText('GOL!', 0, 0);
                ctx.fillStyle = this.goalAnim.who === 'me' ? '#26C6FF' : '#FF4F8B';
                ctx.fillText('GOL!', 0, 0);
                ctx.restore();
            }
        }
        canPause() {
            return this.state === 'play';
        }
    }

    BG.register('hockey', Hockey);
})();
