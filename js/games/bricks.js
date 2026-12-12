/**
 * Tuğla Kırıcı — 40 desenli bölüm, çok vuruşlu / metal / patlayıcı tuğlalar, güçlendiriciler, kalınan yerden devam.
 */
(function () {
    'use strict';
    const COLS = 10, ROWS = 12, LEVELS = 40;
    const HP_COLORS = ['', '#3DDC84', '#26C6FF', '#B45CFF', '#FF4F8B'];
    const POWERS = {
        W: { color: '#26C6FF', label: 'Geniş' },
        M: { color: '#FFB020', label: 'Çoklu Top' },
        L: { color: '#FF4F8B', label: 'Lazer' },
        S: { color: '#3DDC84', label: 'Yavaş' },
        F: { color: '#FF6A3D', label: 'Ateş Topu' },
        '+': { color: '#FFE14D', label: '+1 Can' },
    };

    // desenler: (r, c, n) -> 0 yok | 1-4 can | 'M' metal | 'X' patlayıcı
    const PATTERNS = [
        (r) => (r >= 2 && r < 7 ? 1 : 0),
        (r, c) => (r >= 1 && r < 8 && Math.abs(c - 4.5) <= (r - 1) * 0.7 + 0.5 ? 1 : 0),
        (r, c) => ((r + c) % 2 === 0 && r < 9 ? 1 : 0),
        (r, c) => (r < 9 && Math.abs(c - 4.5) + Math.abs(r - 4.5) < 5 ? 2 : 0),
        (r, c) => (r >= 1 && r < 9 && c % 3 !== 2 ? 1 : 0),
        (r, c) => { const hx = Math.abs(c - 4.5); return r >= 1 && r < 9 && ((r < 3 && hx > 0.5 && hx < 4) || (r >= 3 && hx < 9 - r - 0.5)) ? 1 : 0; },
        (r, c) => (r < 10 && (r === 1 || r === 8 || c === 0 || c === 9) && r >= 1 ? 2 : r >= 3 && r < 7 && c >= 3 && c <= 6 ? 1 : 0),
        (r, c) => (r < 10 && r >= 1 && (c + r) % 4 < 2 ? 1 : 0),
        (r, c) => { const inv = ['0011111100', '0110110110', '1111111111', '1011111101', '1010000101', '0001101100']; return r >= 2 && r < 8 && inv[r - 2][c] === '1' ? 1 : 0; },
        (r, c) => (r >= 1 && r < 9 && (Math.abs(c - 4.5) < 1 || r === 4 || r === 5) ? 2 : r >= 1 && r < 9 ? 1 : 0),
        (r, c) => (r >= 1 && r < 10 && r % 2 === 1 ? 1 + (c % 2) : 0),
        (r, c) => { const d = Math.hypot(c - 4.5, (r - 5) * 1.2); return d < 5 && d > 2.2 ? 1 : 0; },
    ];

    function buildLevel(n) {
        const pat = PATTERNS[(n - 1) % PATTERNS.length];
        const tier = Math.floor((n - 1) / PATTERNS.length); // 0..3
        let seed = n * 977;
        const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
        const bricks = [];
        for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
            let v = pat(r, c, n);
            if (!v) continue;
            if (typeof v === 'number') {
                v = Math.min(4, v + tier + (rnd() < 0.15 * tier ? 1 : 0));
                if (n >= 6 && rnd() < 0.05 + tier * 0.03) v = 'X';
                else if (n >= 9 && rnd() < 0.04 + tier * 0.03) v = 'M';
            }
            bricks.push({ r, c, hp: typeof v === 'number' ? v : v === 'M' ? Infinity : 1, type: typeof v === 'number' ? 'n' : v === 'M' ? 'm' : 'x', max: typeof v === 'number' ? v : 1 });
        }
        return bricks;
    }

    class Bricks extends BG.Game {
        constructor(host, meta) {
            super(host, meta);
            this.hudEl = this.hud(`<div class="g-pill"><small>Skor</small><b class="sc">0</b></div><div class="g-pill"><small>Bölüm</small><b class="lv">1</b></div><div class="g-pill"><small>Can</small><b class="lf"></b></div>`);
            this.$sc = this.hudEl.querySelector('.sc');
            this.$lv = this.hudEl.querySelector('.lv');
            this.$lf = this.hudEl.querySelector('.lf');
            this.state = 'menu';
            this.levelN = 1;
            this.bricks = [];
            this.balls = [];
            this.drops = [];
            this.lasers = [];
            this.paddle = { x: this.w / 2, w: 84, tx: this.w / 2 };
            this.showMenu();
        }
        onResize() {
            this.fieldTop = BG.insets.top + 122;
            this.bw = (this.w - 16) / COLS;
            this.bh = BG.clamp(this.bw * 0.62, 18, 28);
            this.bx = 8;
            this.py = this.h - 70 - BG.insets.bottom;
            this.sprites = {};
        }

        showMenu() {
            const maxL = BG.store.get('bricks.level', 1);
            const btns = [{ label: 'Bölüm 1\'den Başla', icon: 'play', kind: maxL > 1 ? 'secondary' : 'primary', action: () => this.startRun(1) }];
            if (maxL > 1) btns.unshift({ label: `Devam Et (Bölüm ${maxL})`, icon: 'next', kind: 'primary', action: () => this.startRun(maxL) });
            btns.push({ label: 'Ana Menü', icon: 'home', kind: 'ghost', action: () => this.exit() });
            this.panel({ title: 'Tuğla Kırıcı', subtitle: `${LEVELS} bölüm · güçlendiriciler · ateş topu`, buttons: btns });
        }
        startRun(n) {
            this.closePanel();
            this.score = 0;
            this.lives = 3;
            this.loadLevel(n);
        }
        restart() {
            this.state = 'menu';
            this.balls = [];
            this.showMenu();
        }
        loadLevel(n) {
            this.levelN = n;
            this.bricks = buildLevel(n);
            this.drops = [];
            this.lasers = [];
            this.effects = { W: 0, L: 0, S: 0, F: 0 };
            this.paddle.w = 84;
            this.resetBall();
            this.state = 'play';
            this.banner = { t: 0, text: `Bölüm ${n}` };
            this.updateHud();
            BG.store.set('bricks.level', Math.max(BG.store.get('bricks.level', 1), n));
        }
        resetBall() {
            this.balls = [{ x: this.paddle.x, y: this.py - 12, vx: 0, vy: 0, stuck: true, trail: [] }];
        }
        updateHud() {
            this.$sc.textContent = BG.fmt(this.score || 0);
            this.$lv.textContent = this.levelN;
            this.$lf.innerHTML = `<span style="color:#FF4F8B">${'♥'.repeat(Math.max(0, this.lives || 0))}</span>`;
        }
        get speed() {
            return (360 + Math.min(220, this.levelN * 7)) * (this.effects && this.effects.S > 0 ? 0.65 : 1);
        }
        launch() {
            for (const b of this.balls) {
                if (!b.stuck) continue;
                b.stuck = false;
                const a = BG.rand(-0.35, 0.35);
                b.vx = Math.sin(a) * this.speed;
                b.vy = -Math.cos(a) * this.speed;
            }
            BG.sfx('tap');
        }

        onDown(x) {
            if (this.state !== 'play') return;
            this.dragOff = this.paddle.tx - x;
            this.downAt = performance.now();
        }
        onMove(x) {
            if (this.state !== 'play' || this.dragOff == null) return;
            this.paddle.tx = BG.clamp(x + this.dragOff, this.paddle.w / 2, this.w - this.paddle.w / 2);
        }
        onUp() {
            this.dragOff = null;
        }
        onTap() {
            if (this.state === 'play' && this.balls.some((b) => b.stuck)) this.launch();
        }

        brickRect(b) {
            return { x: this.bx + b.c * this.bw + 2, y: this.fieldTop + b.r * this.bh + 2, w: this.bw - 4, h: this.bh - 4 };
        }
        hitBrick(b, ball) {
            if (b.type === 'm') {
                BG.sfx('clank');
                b.flash = 1;
                return false;
            }
            b.hp--;
            b.flash = 1;
            if (b.hp > 0) {
                BG.sfx('hit', 3);
                return false;
            }
            this.destroyBrick(b);
            return true;
        }
        destroyBrick(b) {
            if (b.dead) return;
            b.dead = true;
            const R = this.brickRect(b);
            const col = b.type === 'x' ? '#FF6A3D' : HP_COLORS[Math.min(4, b.max)];
            this.particles.emit(R.x + R.w / 2, R.y + R.h / 2, { count: 10, colors: [col, '#fff'], shape: 'square', size: [2, 5], speed: [60, 220], life: [0.3, 0.7], gravity: 500 });
            this.score += 10 * b.max;
            this.combo = (this.combo || 0) + 1;
            BG.sfx('pop', Math.min(12, this.combo));
            BG.haptic(8);
            if (b.type === 'x') {
                BG.sfx('smallboom');
                this.shake(4, 0.2);
                this.particles.ring(R.x + R.w / 2, R.y + R.h / 2, '#FF6A3D', 70, 0.35, 5);
                for (const o of this.bricks) {
                    if (!o.dead && o.type !== 'm' && Math.abs(o.r - b.r) <= 1 && Math.abs(o.c - b.c) <= 1) {
                        o.hp = 0;
                        this.after(0.06, () => this.destroyBrick(o));
                    }
                }
            }
            if (Math.random() < 0.14) {
                const keys = Object.keys(POWERS);
                let k = BG.pick(keys);
                if (k === '+' && Math.random() < 0.6) k = 'M';
                this.drops.push({ x: R.x + R.w / 2, y: R.y + R.h / 2, k });
            }
            this.updateHud();
        }

        update(dt) {
            if (this.banner) { this.banner.t += dt; if (this.banner.t > 1.6) this.banner = null; }
            for (const b of this.bricks) if (b.flash > 0) b.flash -= dt * 5;
            if (this.state !== 'play') return;
            const P = this.paddle;
            const targetW = this.effects.W > 0 ? 130 : 84;
            P.w += (targetW - P.w) * Math.min(1, dt * 8);
            P.x += (P.tx - P.x) * Math.min(1, dt * 22);
            P.x = BG.clamp(P.x, P.w / 2, this.w - P.w / 2);
            for (const k in this.effects) if (this.effects[k] > 0) this.effects[k] -= dt;
            // lazer
            if (this.effects.L > 0) {
                this.laserT = (this.laserT || 0) - dt;
                if (this.laserT <= 0) {
                    this.laserT = 0.28;
                    this.lasers.push({ x: P.x - P.w / 2 + 8, y: this.py - 8 }, { x: P.x + P.w / 2 - 8, y: this.py - 8 });
                    BG.sfx('laser');
                }
            }
            for (let i = this.lasers.length - 1; i >= 0; i--) {
                const l = this.lasers[i];
                l.y -= 700 * dt;
                let hit = l.y < this.fieldTop - 10;
                for (const b of this.bricks) {
                    if (b.dead) continue;
                    const R = this.brickRect(b);
                    if (l.x > R.x && l.x < R.x + R.w && l.y > R.y && l.y < R.y + R.h) {
                        this.hitBrick(b);
                        hit = true;
                        break;
                    }
                }
                if (hit) this.lasers.splice(i, 1);
            }
            // toplar
            const ballR = 7;
            const sub = 3;
            for (let bi = this.balls.length - 1; bi >= 0; bi--) {
                const ball = this.balls[bi];
                if (ball.stuck) {
                    ball.x = P.x;
                    ball.y = this.py - 12;
                    continue;
                }
                const sp = this.speed, cur = Math.hypot(ball.vx, ball.vy) || 1;
                ball.vx *= sp / cur;
                ball.vy *= sp / cur;
                for (let s = 0; s < sub; s++) {
                    ball.x += (ball.vx * dt) / sub;
                    ball.y += (ball.vy * dt) / sub;
                    if (ball.x < ballR) { ball.x = ballR; ball.vx = Math.abs(ball.vx); BG.sfx('hit', 1); }
                    if (ball.x > this.w - ballR) { ball.x = this.w - ballR; ball.vx = -Math.abs(ball.vx); BG.sfx('hit', 1); }
                    if (ball.y < this.fieldTop - 6 + ballR) { ball.y = this.fieldTop - 6 + ballR; ball.vy = Math.abs(ball.vy); BG.sfx('hit', 1); }
                    // raket
                    if (ball.vy > 0 && ball.y + ballR >= this.py - 7 && ball.y < this.py + 6 && Math.abs(ball.x - P.x) < P.w / 2 + ballR) {
                        const off = BG.clamp((ball.x - P.x) / (P.w / 2), -1, 1);
                        const a = off * 1.05;
                        ball.vx = Math.sin(a) * sp;
                        ball.vy = -Math.cos(a) * sp;
                        ball.y = this.py - 7 - ballR;
                        this.combo = 0;
                        BG.sfx('hit', 4);
                        BG.haptic(8);
                        P.bump = 1;
                    }
                    // tuğlalar
                    for (const b of this.bricks) {
                        if (b.dead) continue;
                        const R = this.brickRect(b);
                        const nx = BG.clamp(ball.x, R.x, R.x + R.w), ny = BG.clamp(ball.y, R.y, R.y + R.h);
                        const dx = ball.x - nx, dy = ball.y - ny;
                        if (dx * dx + dy * dy > ballR * ballR) continue;
                        const fire = this.effects.F > 0 && b.type !== 'm';
                        if (fire) { b.hp = 0; this.destroyBrick(b); continue; }
                        // yansıma ekseni
                        const overX = Math.min(ball.x + ballR - R.x, R.x + R.w - (ball.x - ballR));
                        const overY = Math.min(ball.y + ballR - R.y, R.y + R.h - (ball.y - ballR));
                        if (overX < overY) { ball.vx = ball.x < R.x + R.w / 2 ? -Math.abs(ball.vx) : Math.abs(ball.vx); }
                        else { ball.vy = ball.y < R.y + R.h / 2 ? -Math.abs(ball.vy) : Math.abs(ball.vy); }
                        this.hitBrick(b, ball);
                        break;
                    }
                }
                // çok yatay gitmesin
                if (Math.abs(ball.vy) < sp * 0.25) ball.vy = Math.sign(ball.vy || -1) * sp * 0.25;
                ball.trail.push([ball.x, ball.y]);
                if (ball.trail.length > 8) ball.trail.shift();
                if (ball.y > this.h + 20) this.balls.splice(bi, 1);
            }
            if (P.bump > 0) P.bump -= dt * 6;
            this.bricks = this.bricks.filter((b) => !b.dead || false);
            // düşen güçler
            for (let i = this.drops.length - 1; i >= 0; i--) {
                const d = this.drops[i];
                d.y += 150 * dt;
                if (d.y > this.h + 20) { this.drops.splice(i, 1); continue; }
                if (d.y > this.py - 12 && d.y < this.py + 10 && Math.abs(d.x - P.x) < P.w / 2 + 12) {
                    this.drops.splice(i, 1);
                    this.applyPower(d.k);
                }
            }
            if (!this.balls.length) this.loseLife();
            if (!this.bricks.some((b) => b.type !== 'm')) this.levelDone();
        }
        applyPower(k) {
            BG.sfx('power');
            BG.haptic(25);
            this.texts.add(this.paddle.x, this.py - 30, POWERS[k].label, { color: POWERS[k].color, size: 18 });
            if (k === 'M') {
                const src = this.balls.find((b) => !b.stuck) || this.balls[0];
                if (!src) return;
                for (const a of [-0.4, 0.4]) {
                    const sp = this.speed, ang = Math.atan2(src.vx || 0.01, -(src.vy || -1)) + a;
                    this.balls.push({ x: src.x, y: src.y, vx: Math.sin(ang) * sp, vy: -Math.abs(Math.cos(ang) * sp), stuck: false, trail: [] });
                }
            } else if (k === '+') {
                this.lives++;
                this.updateHud();
            } else this.effects[k] = k === 'F' ? 7 : 10;
        }
        loseLife() {
            this.lives--;
            this.updateHud();
            BG.sfx('bad');
            BG.haptic(80);
            this.shake(6, 0.3);
            if (this.lives <= 0) {
                this.state = 'over';
                this.after(0.8, () => this.gameOver({ score: this.score, extraStats: [{ label: 'Bölüm', value: this.levelN }] }));
                return;
            }
            this.effects = { W: 0, L: 0, S: 0, F: 0 };
            this.drops = [];
            this.resetBall();
        }
        levelDone() {
            this.state = 'clear';
            this.score += 500 + this.lives * 100;
            this.updateHud();
            BG.sfx('win');
            BG.haptic(60);
            this.particles.emit(this.w / 2, this.h / 2, { count: 60, colors: ['#FFD23F', '#3DDC84', '#26C6FF', '#FF4F8B', '#fff'], shape: 'square', speed: [100, 380], size: [3, 7], life: [0.6, 1.3], gravity: 300 });
            if (this.levelN >= LEVELS) {
                this.after(1.2, () => this.gameOver({ title: 'Tüm Bölümler Bitti!', score: this.score }));
                return;
            }
            this.after(1.4, () => this.loadLevel(this.levelN + 1));
        }

        ballSprite(fire) {
            const key = fire ? 'ballF' : 'ball';
            if (!this.sprites[key]) this.sprites[key] = BG.sprite(32, 32, this.dpr, (x) => {
                const g = x.createRadialGradient(16, 16, 4, 16, 16, 16);
                g.addColorStop(0, fire ? 'rgba(255,140,60,0.7)' : 'rgba(180,240,255,0.6)');
                g.addColorStop(1, 'rgba(0,0,0,0)');
                x.fillStyle = g;
                x.fillRect(0, 0, 32, 32);
                x.fillStyle = fire ? '#FFD08A' : '#fff';
                x.beginPath();
                x.arc(16, 16, 7, 0, Math.PI * 2);
                x.fill();
            });
            return this.sprites[key];
        }
        brickSprite(color, w, h) {
            const key = color + w.toFixed(1) + h.toFixed(1);
            if (this.sprites[key]) return this.sprites[key];
            const c = document.createElement('canvas');
            c.width = Math.ceil(w * this.dpr);
            c.height = Math.ceil(h * this.dpr);
            const x = c.getContext('2d');
            x.scale(this.dpr, this.dpr);
            const g = x.createLinearGradient(0, 0, 0, h);
            g.addColorStop(0, BG.shade(color, 0.35));
            g.addColorStop(1, BG.shade(color, -0.25));
            BG.roundRect(x, 0, 0, w, h, 5);
            x.fillStyle = g;
            x.fill();
            x.fillStyle = 'rgba(255,255,255,0.35)';
            BG.roundRect(x, 3, 2, w - 6, h * 0.28, 3);
            x.fill();
            this.sprites[key] = c;
            return c;
        }

        render(ctx) {
            const w = this.w, h = this.h;
            this.drawLayer(ctx, 'bg', (c) => {
                this.fillBg(c, '#0E3B4A', '#0A2238', '#06101E');
                c.strokeStyle = 'rgba(94,224,255,0.05)';
                c.lineWidth = 1;
                c.beginPath();
                for (let x = 0; x < w; x += 24) { c.moveTo(x, 0); c.lineTo(x, h); }
                for (let y = 0; y < h; y += 24) { c.moveTo(0, y); c.lineTo(w, y); }
                c.stroke();
                c.fillStyle = 'rgba(94,224,255,0.25)';
                c.fillRect(0, this.fieldTop - 8, w, 2);
            });
            // tuğlalar
            for (const b of this.bricks) {
                if (b.dead) continue;
                const R = this.brickRect(b);
                let col;
                if (b.type === 'm') col = '#8A97B5';
                else if (b.type === 'x') col = '#FF6A3D';
                else col = HP_COLORS[Math.min(4, b.hp)];
                ctx.drawImage(this.brickSprite(col, R.w, R.h), R.x, R.y, R.w, R.h);
                if (b.type === 'm') {
                    ctx.fillStyle = 'rgba(255,255,255,0.5)';
                    for (const fx of [0.15, 0.85]) { ctx.beginPath(); ctx.arc(R.x + R.w * fx, R.y + R.h / 2, 1.8, 0, Math.PI * 2); ctx.fill(); }
                } else if (b.type === 'x') {
                    ctx.fillStyle = '#FFF3B0';
                    ctx.font = `700 ${R.h * 0.8}px Fredoka, sans-serif`;
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillText('✸', R.x + R.w / 2, R.y + R.h / 2 + 1);
                } else if (b.max > 1) {
                    ctx.fillStyle = 'rgba(0,0,0,0.25)';
                    for (let i = 0; i < b.hp; i++) ctx.fillRect(R.x + R.w / 2 - (b.hp * 5) / 2 + i * 5, R.y + R.h - 5, 3, 2);
                }
                if (b.flash > 0) {
                    ctx.fillStyle = `rgba(255,255,255,${b.flash * 0.6})`;
                    BG.roundRect(ctx, R.x, R.y, R.w, R.h, 5);
                    ctx.fill();
                }
            }
            // güçler
            for (const d of this.drops) {
                const p = POWERS[d.k];
                ctx.save();
                ctx.translate(d.x, d.y);
                ctx.fillStyle = BG.rgba(p.color, 0.3);
                BG.roundRect(ctx, -19, -12, 38, 24, 12);
                ctx.fill();
                ctx.fillStyle = p.color;
                BG.roundRect(ctx, -16, -9, 32, 18, 9);
                ctx.fill();
                ctx.fillStyle = '#fff';
                ctx.font = '700 13px Fredoka, sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(d.k, 0, 1);
                ctx.restore();
            }
            // lazerler
            ctx.fillStyle = '#FF7AA8';
            for (const l of this.lasers) ctx.fillRect(l.x - 1.5, l.y - 8, 3, 14);
            // raket
            const P = this.paddle;
            if (this.state !== 'menu') {
                const pw = P.w, ph = 12, by = this.py - (P.bump > 0 ? P.bump * 3 : 0);
                ctx.save();
                ctx.fillStyle = this.effects && this.effects.L > 0 ? 'rgba(255,79,139,0.25)' : 'rgba(94,224,255,0.25)';
                BG.roundRect(ctx, P.x - pw / 2 - 5, by - ph / 2 - 5, pw + 10, ph + 10, 11);
                ctx.fill();
                const g = ctx.createLinearGradient(0, by - ph / 2, 0, by + ph / 2);
                g.addColorStop(0, '#E8FBFF');
                g.addColorStop(1, '#5EB8FF');
                ctx.fillStyle = g;
                BG.roundRect(ctx, P.x - pw / 2, by - ph / 2, pw, ph, 6);
                ctx.fill();
                ctx.restore();
                if (this.effects && this.effects.L > 0) {
                    ctx.fillStyle = '#FF4F8B';
                    ctx.fillRect(P.x - pw / 2 + 5, by - ph / 2 - 6, 6, 8);
                    ctx.fillRect(P.x + pw / 2 - 11, by - ph / 2 - 6, 6, 8);
                }
            }
            // toplar
            const fire = this.effects && this.effects.F > 0;
            for (const b of this.balls) {
                b.trail.forEach(([x, y], i) => {
                    ctx.fillStyle = fire ? `rgba(255,120,40,${(i / b.trail.length) * 0.5})` : `rgba(120,220,255,${(i / b.trail.length) * 0.35})`;
                    ctx.beginPath();
                    ctx.arc(x, y, 7 * (i / b.trail.length), 0, Math.PI * 2);
                    ctx.fill();
                });
                const bi = this.ballSprite(fire);
                ctx.drawImage(bi, b.x - 16, b.y - 16, 32, 32);
            }
            this.particles.draw(ctx);
            this.texts.draw(ctx);
            if (this.state === 'play' && this.balls.some((b) => b.stuck)) {
                ctx.font = '600 16px Fredoka, sans-serif';
                ctx.textAlign = 'center';
                ctx.fillStyle = `rgba(255,255,255,${0.55 + Math.sin(this.time * 4) * 0.3})`;
                ctx.fillText('Fırlatmak için dokun · Raketi kaydır', w / 2, this.py - 50);
            }
            if (this.banner) {
                const k = this.banner.t;
                ctx.save();
                ctx.globalAlpha = k > 1.2 ? 1 - (k - 1.2) / 0.4 : Math.min(1, k * 4);
                ctx.font = '700 36px Fredoka, sans-serif';
                ctx.textAlign = 'center';
                ctx.lineWidth = 7;
                ctx.strokeStyle = '#06101E';
                ctx.strokeText(this.banner.text, w / 2, h * 0.62);
                ctx.fillStyle = '#5EE0FF';
                ctx.fillText(this.banner.text, w / 2, h * 0.62);
                ctx.restore();
            }
            // aktif efekt göstergeleri
            if (this.effects) {
                let ex = 12;
                for (const k of ['W', 'L', 'S', 'F']) {
                    if (this.effects[k] <= 0) continue;
                    ctx.fillStyle = POWERS[k].color;
                    BG.roundRect(ctx, ex, h - 34 - BG.insets.bottom, 28, 20, 8);
                    ctx.fill();
                    ctx.fillStyle = '#fff';
                    ctx.font = '700 12px Fredoka, sans-serif';
                    ctx.textAlign = 'center';
                    ctx.fillText(k + Math.ceil(this.effects[k]), ex + 14, h - 20 - BG.insets.bottom);
                    ex += 34;
                }
            }
        }
        canPause() {
            return this.state === 'play';
        }
    }

    BG.register('bricks', Bricks);
})();
