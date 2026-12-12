/**
 * Galaksi Savaşı — sürükleyerek uçur, otomatik ateş, dalgalar, 4 düşman tipi, her 5 dalgada boss,
 * silah seviyesi (1-5), kalkan, bomba, can.
 */
(function () {
    'use strict';

    const ENEMY = {
        scout: { r: 14, hp: 1, score: 50, color: '#FF4F8B' },
        fighter: { r: 18, hp: 3, score: 120, color: '#FFB020' },
        diver: { r: 15, hp: 2, score: 100, color: '#3DDC84' },
        tank: { r: 26, hp: 10, score: 400, color: '#B45CFF' },
    };

    class Shooter extends BG.Game {
        constructor(host, meta) {
            super(host, meta);
            this.hudEl = this.hud(`<div class="g-pill"><small>Skor</small><b class="sc">0</b></div><div class="g-pill"><small>Dalga</small><b class="wv">1</b></div><div class="g-pill"><small>Can</small><b class="lv"></b></div>`);
            this.$sc = this.hudEl.querySelector('.sc');
            this.$wv = this.hudEl.querySelector('.wv');
            this.$lv = this.hudEl.querySelector('.lv');
            this.sprites = {};
            this.restart();
        }

        onResize() {
            this.sprites = {};
            this.makeStars();
        }
        makeStars() {
            this.stars = [];
            for (let i = 0; i < 90; i++) this.stars.push({ x: Math.random() * this.w, y: Math.random() * this.h, z: Math.random() });
            this.nebula = [0, 1, 2].map((i) => ({ x: Math.random() * this.w, y: Math.random() * this.h * 2 - this.h, r: 140 + Math.random() * 120, c: ['#5B2BD6', '#D6246E', '#1E7BD6'][i] }));
        }

        restart() {
            this.ship = { x: this.w / 2, y: this.h * 0.8, tx: this.w / 2, ty: this.h * 0.8, inv: 2, bank: 0 };
            this.bullets = [];
            this.ebullets = [];
            this.enemies = [];
            this.drops = [];
            this.boss = null;
            this.score = 0;
            this.lives = 3;
            this.power = 1;
            this.shield = 0;
            this.wave = 0;
            this.waveQueue = [];
            this.waveT = 1.5;
            this.fireT = 0;
            this.state = 'play';
            this.flash = 0;
            this.particles.clear();
            this.updateHud();
        }
        updateHud() {
            this.$sc.textContent = BG.fmt(this.score);
            this.$wv.textContent = this.wave || 1;
            this.$lv.innerHTML = `<span style="color:#FF4F8B">${'♥'.repeat(Math.max(0, this.lives))}</span>`;
        }

        // ---------------------------------------------------------------- sprite'lar
        sprite(key, size, draw) {
            if (this.sprites[key]) return this.sprites[key];
            const px = Math.ceil(size * this.dpr);
            const c = document.createElement('canvas');
            c.width = c.height = px;
            const x = c.getContext('2d');
            x.scale(this.dpr, this.dpr);
            x.translate(size / 2, size / 2);
            draw(x, size / 2);
            this.sprites[key] = c;
            return c;
        }
        shipSprite() {
            return this.sprite('ship', 64, (x, R) => {
                x.fillStyle = '#FF4F8B';
                x.beginPath();
                x.moveTo(-R * 0.3, R * 0.1); x.lineTo(-R * 0.95, R * 0.65); x.lineTo(-R * 0.3, R * 0.55); x.closePath();
                x.moveTo(R * 0.3, R * 0.1); x.lineTo(R * 0.95, R * 0.65); x.lineTo(R * 0.3, R * 0.55); x.closePath();
                x.fill();
                const g = x.createLinearGradient(-R * 0.4, 0, R * 0.4, 0);
                g.addColorStop(0, '#B8C6E0');
                g.addColorStop(0.5, '#FFFFFF');
                g.addColorStop(1, '#8A9BBF');
                x.fillStyle = g;
                x.beginPath();
                x.moveTo(0, -R * 0.95);
                x.bezierCurveTo(R * 0.4, -R * 0.5, R * 0.42, R * 0.3, R * 0.3, R * 0.7);
                x.lineTo(-R * 0.3, R * 0.7);
                x.bezierCurveTo(-R * 0.42, R * 0.3, -R * 0.4, -R * 0.5, 0, -R * 0.95);
                x.fill();
                x.fillStyle = '#26C6FF';
                x.beginPath();
                x.ellipse(0, -R * 0.2, R * 0.14, R * 0.26, 0, 0, Math.PI * 2);
                x.fill();
                x.fillStyle = 'rgba(255,255,255,0.7)';
                x.beginPath();
                x.ellipse(-R * 0.04, -R * 0.3, R * 0.05, R * 0.1, 0, 0, Math.PI * 2);
                x.fill();
                x.fillStyle = '#5A6A8A';
                x.fillRect(-R * 0.22, R * 0.62, R * 0.44, R * 0.14);
            });
        }
        enemySprite(type) {
            const e = ENEMY[type];
            const S = e.r * 2.6;
            return this.sprite('e' + type, S, (x, R) => {
                const r = e.r;
                const g = x.createLinearGradient(0, -r, 0, r);
                g.addColorStop(0, BG.shade(e.color, 0.3));
                g.addColorStop(1, BG.shade(e.color, -0.4));
                x.fillStyle = g;
                x.strokeStyle = BG.shade(e.color, 0.6);
                x.lineWidth = 1.5;
                x.beginPath();
                if (type === 'scout') {
                    x.moveTo(0, r); x.lineTo(r, -r * 0.4); x.lineTo(r * 0.4, -r * 0.2); x.lineTo(0, -r * 0.8); x.lineTo(-r * 0.4, -r * 0.2); x.lineTo(-r, -r * 0.4);
                } else if (type === 'fighter') {
                    x.moveTo(0, r); x.lineTo(r * 0.5, r * 0.2); x.lineTo(r * 1.1, r * 0.4); x.lineTo(r * 0.9, -r * 0.5); x.lineTo(r * 0.3, -r * 0.3); x.lineTo(0, -r * 0.9); x.lineTo(-r * 0.3, -r * 0.3); x.lineTo(-r * 0.9, -r * 0.5); x.lineTo(-r * 1.1, r * 0.4); x.lineTo(-r * 0.5, r * 0.2);
                } else if (type === 'diver') {
                    x.moveTo(0, r * 1.1); x.lineTo(r * 0.8, -r * 0.6); x.lineTo(0, -r * 0.2); x.lineTo(-r * 0.8, -r * 0.6);
                } else {
                    for (let i = 0; i < 8; i++) {
                        const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
                        const rr = i % 2 ? r : r * 0.82;
                        x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
                    }
                }
                x.closePath();
                x.fill();
                x.stroke();
                x.fillStyle = '#FFF6B0';
                x.beginPath();
                x.arc(0, type === 'tank' ? 0 : r * 0.1, r * 0.22, 0, Math.PI * 2);
                x.fill();
                x.fillStyle = 'rgba(255,255,255,0.35)';
                x.beginPath();
                x.ellipse(-r * 0.25, -r * 0.3, r * 0.25, r * 0.1, -0.4, 0, Math.PI * 2);
                x.fill();
            });
        }
        bossSprite() {
            return this.sprite('boss', 170, (x, R) => {
                const r = 72;
                const g = x.createLinearGradient(0, -r, 0, r);
                g.addColorStop(0, '#FF7AA8');
                g.addColorStop(0.5, '#B0124D');
                g.addColorStop(1, '#4A0620');
                x.fillStyle = g;
                x.beginPath();
                x.moveTo(0, r * 0.7);
                x.lineTo(r * 0.5, r * 0.45); x.lineTo(r * 1.15, r * 0.6); x.lineTo(r * 1.0, -r * 0.1); x.lineTo(r * 0.6, -r * 0.5);
                x.lineTo(r * 0.25, -r * 0.35); x.lineTo(0, -r * 0.6); x.lineTo(-r * 0.25, -r * 0.35); x.lineTo(-r * 0.6, -r * 0.5);
                x.lineTo(-r * 1.0, -r * 0.1); x.lineTo(-r * 1.15, r * 0.6); x.lineTo(-r * 0.5, r * 0.45);
                x.closePath();
                x.fill();
                x.strokeStyle = '#FFB3CD';
                x.lineWidth = 2;
                x.stroke();
                x.fillStyle = '#26C6FF';
                x.beginPath();
                x.ellipse(0, 0, r * 0.2, r * 0.28, 0, 0, Math.PI * 2);
                x.fill();
                for (const s of [-1, 1]) {
                    x.fillStyle = '#FFD23F';
                    x.beginPath();
                    x.arc(s * r * 0.7, r * 0.25, r * 0.1, 0, Math.PI * 2);
                    x.fill();
                }
            });
        }

        // ---------------------------------------------------------------- dalgalar
        nextWave() {
            this.wave++;
            this.updateHud();
            const n = this.wave;
            this.banner = { text: n % 5 === 0 ? 'BOSS GELİYOR!' : `Dalga ${n}`, t: 0, boss: n % 5 === 0 };
            BG.sfx(n % 5 === 0 ? 'zap' : 'level');
            if (n % 5 === 0) {
                this.after(1.5, () => this.spawnBoss());
                return;
            }
            const q = [];
            const groups = 2 + Math.min(6, Math.floor(n * 0.8));
            for (let g = 0; g < groups; g++) {
                const pattern = BG.pick(['line', 'vee', 'sine', 'side', 'dive']);
                const type = n < 2 ? 'scout' : BG.pick(n < 4 ? ['scout', 'scout', 'fighter', 'diver'] : ['scout', 'fighter', 'diver', 'diver', 'tank']);
                const count = type === 'tank' ? 1 + Math.floor(n / 8) : BG.randInt(3, 6);
                q.push({ t: g * 2.2, pattern, type, count });
            }
            this.waveQueue = q;
            this.waveClock = 0;
        }
        spawnGroup(gq) {
            const { pattern, type, count } = gq;
            const side = Math.random() < 0.5 ? -1 : 1;
            for (let i = 0; i < count; i++) {
                const e = { type, ...ENEMY[type], maxHp: ENEMY[type].hp + Math.floor(this.wave / 6), t: -i * 0.35, pattern, i, side, fireT: BG.rand(1, 3) };
                e.hp = e.maxHp;
                if (pattern === 'line') { e.x0 = ((i + 0.5) / count) * this.w; e.t = -i * 0.05; }
                else if (pattern === 'vee') { e.x0 = this.w / 2 + (i - (count - 1) / 2) * 40; e.t = -Math.abs(i - (count - 1) / 2) * 0.2; }
                else e.x0 = this.w * (0.2 + Math.random() * 0.6);
                e.x = e.x0;
                e.y = -40;
                this.enemies.push(e);
            }
        }
        spawnBoss() {
            const hp = 90 + this.wave * 18;
            this.boss = { x: this.w / 2, y: -100, hp, maxHp: hp, t: 0, phase: 0, fireT: 1, r: 62 };
        }

        moveEnemy(e, dt) {
            e.t += dt;
            if (e.t < 0) return;
            const t = e.t, H = this.h;
            switch (e.pattern) {
                case 'line':
                case 'vee':
                    e.y = -40 + t * 110;
                    e.x = e.x0 + Math.sin(t * 2) * 20;
                    break;
                case 'sine':
                    e.y = -40 + t * 120;
                    e.x = this.w / 2 + Math.sin(t * 1.6 + e.i * 0.5) * this.w * 0.38;
                    break;
                case 'side':
                    e.x = e.side < 0 ? -30 + t * 140 : this.w + 30 - t * 140;
                    e.y = H * 0.12 + Math.sin(t * 2.5) * 30 + e.i * 22 + t * 30;
                    break;
                case 'dive':
                default:
                    if (t < 1) e.y = -40 + t * 200;
                    else {
                        if (!e.dvx) {
                            const a = Math.atan2(this.ship.y - e.y, this.ship.x - e.x);
                            e.dvx = Math.cos(a) * 260;
                            e.dvy = Math.sin(a) * 260;
                        }
                        e.x += e.dvx * dt;
                        e.y += e.dvy * dt;
                    }
            }
            if (e.type === 'diver' && e.pattern !== 'dive' && t > 1.5 && !e.dvx && Math.random() < dt * 0.5) {
                const a = Math.atan2(this.ship.y - e.y, this.ship.x - e.x);
                e.dvx = Math.cos(a) * 280;
                e.dvy = Math.sin(a) * 280;
                e.pattern = 'dive';
                e.t = 1.01;
            }
            // ateş
            if ((e.type === 'fighter' || e.type === 'tank') && e.y > 0 && e.y < H * 0.6) {
                e.fireT -= dt;
                if (e.fireT <= 0) {
                    e.fireT = e.type === 'tank' ? 1.6 : BG.rand(1.6, 2.6);
                    const a = Math.atan2(this.ship.y - e.y, this.ship.x - e.x);
                    if (e.type === 'tank') for (let k = -2; k <= 2; k++) this.ebullet(e.x, e.y, a + k * 0.22, 170);
                    else this.ebullet(e.x, e.y, a, 210);
                }
            }
        }
        ebullet(x, y, a, sp) {
            this.ebullets.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 5 });
        }

        // ---------------------------------------------------------------- giriş
        onDown(x, y) {
            this.touch = { x, y, sx: this.ship.tx, sy: this.ship.ty };
        }
        onMove(x, y) {
            if (!this.touch || this.state !== 'play') return;
            this.ship.tx = BG.clamp(this.touch.sx + (x - this.touch.x) * 1.3, 20, this.w - 20);
            this.ship.ty = BG.clamp(this.touch.sy + (y - this.touch.y) * 1.3, this.h * 0.25, this.h - 40);
        }
        onUp() {
            this.touch = null;
        }

        fire() {
            const s = this.ship, p = this.power;
            const add = (dx, a) => this.bullets.push({ x: s.x + dx, y: s.y - 26, vx: Math.sin(a) * 700, vy: -Math.cos(a) * 700 });
            if (p === 1) add(0, 0);
            else if (p === 2) { add(-7, 0); add(7, 0); }
            else if (p === 3) { add(0, 0); add(-8, -0.12); add(8, 0.12); }
            else if (p === 4) { add(-6, 0); add(6, 0); add(-10, -0.18); add(10, 0.18); }
            else { add(0, 0); add(-7, -0.08); add(7, 0.08); add(-12, -0.22); add(12, 0.22); }
            if (this.time - (this._lastLaser || 0) > 0.12) { this._lastLaser = this.time; BG.sfx('laser'); }
        }

        hitShip() {
            const s = this.ship;
            if (s.inv > 0 || this.state !== 'play') return;
            if (this.shield > 0) { this.shield = 0; s.inv = 1; BG.sfx('clank'); this.particles.ring(s.x, s.y, '#5EE0FF', 50, 0.4, 5); return; }
            this.lives--;
            this.power = Math.max(1, this.power - 1);
            s.inv = 2.2;
            this.flash = 0.6;
            this.shake(10, 0.4);
            BG.sfx('boom');
            BG.haptic(150);
            this.explode(s.x, s.y, '#FF4F8B', 40);
            this.updateHud();
            if (this.lives <= 0) {
                this.state = 'over';
                this.after(1.5, () => this.gameOver({ score: this.score, extraStats: [{ label: 'Dalga', value: this.wave }] }));
            }
        }
        explode(x, y, color, n = 20) {
            this.particles.emit(x, y, { count: n, colors: [color, '#FFD23F', '#fff'], speed: [60, 280], size: [2, 5], life: [0.3, 0.8], gravity: 0, drag: 0.94, shape: 'spark', glow: true });
            this.particles.ring(x, y, color, n * 2, 0.35, 4);
        }
        killEnemy(e) {
            this.score += e.score;
            this.explode(e.x, e.y, e.color, e.type === 'tank' ? 40 : 18);
            BG.sfx(e.type === 'tank' ? 'boom' : 'smallboom');
            if (e.type === 'tank') this.shake(5, 0.25);
            const roll = Math.random();
            const chance = e.type === 'tank' ? 0.9 : 0.09;
            if (roll < chance) {
                const kind = BG.pick(this.power < 5 ? ['P', 'P', 'S', 'B', 'P'] : ['S', 'B', 'S']);
                this.drops.push({ x: e.x, y: e.y, kind: Math.random() < 0.06 ? 'H' : kind, t: 0 });
            }
            this.updateHud();
        }
        bomb() {
            this.flash = 0.8;
            this.shake(10, 0.5);
            BG.sfx('boom');
            BG.haptic(120);
            this.ebullets = [];
            for (const e of this.enemies) if (e.t >= 0) { e.hp -= 6; if (e.hp <= 0) { e.dead = true; this.killEnemy(e); } }
            if (this.boss) this.boss.hp -= 25;
            this.particles.ring(this.ship.x, this.ship.y, '#fff', this.h, 0.7, 10);
        }

        update(dt) {
            if (!this.stars) this.makeStars();
            for (const s of this.stars) {
                s.y += (20 + s.z * 120) * dt;
                if (s.y > this.h) { s.y = 0; s.x = Math.random() * this.w; }
            }
            for (const n of this.nebula) {
                n.y += 12 * dt;
                if (n.y - n.r > this.h) { n.y = -n.r - Math.random() * this.h; n.x = Math.random() * this.w; }
            }
            if (this.banner) { this.banner.t += dt; if (this.banner.t > 2) this.banner = null; }
            if (this.flash > 0) this.flash -= dt * 2;
            const s = this.ship;
            if (this.state === 'play') {
                const px = s.x;
                s.x += (s.tx - s.x) * Math.min(1, dt * 14);
                s.y += (s.ty - s.y) * Math.min(1, dt * 14);
                s.bank = BG.lerp(s.bank, BG.clamp((s.x - px) / Math.max(dt, 0.001) / 900, -0.5, 0.5), Math.min(1, dt * 10));
                if (s.inv > 0) s.inv -= dt;
                if (this.shield > 0) this.shield -= dt;
                this.fireT -= dt;
                if (this.fireT <= 0) { this.fire(); this.fireT = 0.11; }
                if (Math.random() < 0.7) this.particles.emit(s.x + BG.rand(-4, 4), s.y + 24, { count: 1, colors: ['#FFB648', '#FF4F8B', '#FFF3B0'], speed: [80, 160], angle: Math.PI / 2, spread: 0.3, size: [2, 4], life: [0.15, 0.3], gravity: 0, glow: true });
            }
            // dalga akışı
            if (this.state === 'play') {
                if (this.waveQueue.length) {
                    this.waveClock += dt;
                    while (this.waveQueue.length && this.waveQueue[0].t <= this.waveClock) this.spawnGroup(this.waveQueue.shift());
                } else if (!this.enemies.length && !this.boss) {
                    this.waveT -= dt;
                    if (this.waveT <= 0) { this.nextWave(); this.waveT = 2; }
                }
            }
            // mermiler
            for (let i = this.bullets.length - 1; i >= 0; i--) {
                const b = this.bullets[i];
                b.x += b.vx * dt;
                b.y += b.vy * dt;
                if (b.y < -20 || b.x < -20 || b.x > this.w + 20) { this.bullets.splice(i, 1); continue; }
                let hit = false;
                for (const e of this.enemies) {
                    if (e.dead || e.t < 0) continue;
                    if (Math.hypot(e.x - b.x, e.y - b.y) < e.r + 4) {
                        e.hp--;
                        e.flash = 0.08;
                        hit = true;
                        if (e.hp <= 0) { e.dead = true; this.killEnemy(e); }
                        break;
                    }
                }
                if (!hit && this.boss && this.boss.y > 0 && Math.abs(b.x - this.boss.x) < 70 && Math.abs(b.y - this.boss.y) < 40) {
                    this.boss.hp--;
                    this.boss.flash = 0.06;
                    hit = true;
                    if (Math.random() < 0.3) this.particles.emit(b.x, b.y, { count: 2, color: '#FFD23F', speed: [40, 120], size: [1, 3], life: [0.2, 0.3], gravity: 0 });
                }
                if (hit) this.bullets.splice(i, 1);
            }
            // düşmanlar
            for (let i = this.enemies.length - 1; i >= 0; i--) {
                const e = this.enemies[i];
                if (e.flash > 0) e.flash -= dt;
                if (!e.dead) this.moveEnemy(e, dt);
                if (e.dead || e.y > this.h + 60 || e.x < -80 || e.x > this.w + 80) {
                    if (e.dead || e.t > 0.5) this.enemies.splice(i, 1);
                    continue;
                }
                if (e.t >= 0 && this.state === 'play' && Math.hypot(e.x - s.x, e.y - s.y) < e.r + 14) {
                    e.dead = true;
                    this.killEnemy(e);
                    this.hitShip();
                }
            }
            // boss
            const B = this.boss;
            if (B) {
                B.t += dt;
                if (B.flash > 0) B.flash -= dt;
                if (B.y < BG.insets.top + 210) B.y += 70 * dt;
                else {
                    B.x = this.w / 2 + Math.sin(B.t * 0.7) * this.w * 0.3;
                    B.fireT -= dt;
                    if (B.fireT <= 0) {
                        const phase = Math.floor(B.t / 5) % 3;
                        if (phase === 0) {
                            for (let k = 0; k < 14; k++) this.ebullet(B.x, B.y + 20, (k / 14) * Math.PI * 2 + B.t, 150);
                            B.fireT = 1.3;
                        } else if (phase === 1) {
                            const a = Math.atan2(s.y - B.y, s.x - B.x);
                            for (let k = -1; k <= 1; k++) this.ebullet(B.x, B.y + 30, a + k * 0.15, 240);
                            B.fireT = 0.45;
                        } else {
                            for (const sx of [-50, 50]) this.ebullet(B.x + sx, B.y + 20, Math.PI / 2 + Math.sin(B.t * 3) * 0.6, 200);
                            B.fireT = 0.18;
                        }
                    }
                }
                if (B.hp <= 0) {
                    this.score += 3000 + this.wave * 200;
                    for (let k = 0; k < 6; k++) this.after(k * 0.15, () => this.explode(B.x + BG.rand(-60, 60), B.y + BG.rand(-30, 30), BG.pick(['#FF4F8B', '#FFD23F', '#5EE0FF']), 30));
                    this.shake(14, 0.8);
                    BG.sfx('boom');
                    BG.sfx('win');
                    BG.haptic(250);
                    this.drops.push({ x: B.x - 30, y: B.y, kind: 'P', t: 0 }, { x: B.x + 30, y: B.y, kind: 'H', t: 0 });
                    this.boss = null;
                    this.updateHud();
                }
            }
            // düşman mermileri
            for (let i = this.ebullets.length - 1; i >= 0; i--) {
                const b = this.ebullets[i];
                b.x += b.vx * dt;
                b.y += b.vy * dt;
                if (b.y > this.h + 20 || b.y < -40 || b.x < -20 || b.x > this.w + 20) { this.ebullets.splice(i, 1); continue; }
                if (this.state === 'play' && Math.hypot(b.x - s.x, b.y - s.y) < (this.shield > 0 ? 30 : 10)) {
                    this.ebullets.splice(i, 1);
                    this.hitShip();
                }
            }
            // güçler
            for (let i = this.drops.length - 1; i >= 0; i--) {
                const d = this.drops[i];
                d.t += dt;
                d.y += 90 * dt;
                d.x += Math.sin(d.t * 3) * 30 * dt;
                if (d.y > this.h + 20) { this.drops.splice(i, 1); continue; }
                if (this.state === 'play' && Math.hypot(d.x - s.x, d.y - s.y) < 34) {
                    this.drops.splice(i, 1);
                    BG.sfx('power');
                    BG.haptic(30);
                    const label = { P: 'Güç +1', S: 'Kalkan', B: 'BOMBA!', H: '+1 Can' }[d.kind];
                    this.texts.add(s.x, s.y - 40, label, { color: '#FFE27A', size: 20 });
                    if (d.kind === 'P') this.power = Math.min(5, this.power + 1);
                    else if (d.kind === 'S') this.shield = 8;
                    else if (d.kind === 'B') this.bomb();
                    else { this.lives = Math.min(5, this.lives + 1); this.updateHud(); }
                }
            }
        }

        render(ctx) {
            const w = this.w, h = this.h;
            this.drawLayer(ctx, 'bg', (c) => this.fillBg(c, '#0B0A2A', '#060418', '#020108'));
            for (const n of this.nebula) {
                const img = this.sprite('neb' + n.c + Math.round(n.r), n.r * 2, (x, R) => {
                    const g = x.createRadialGradient(0, 0, 0, 0, 0, R);
                    g.addColorStop(0, BG.rgba(n.c, 0.28));
                    g.addColorStop(1, BG.rgba(n.c, 0));
                    x.fillStyle = g;
                    x.fillRect(-R, -R, R * 2, R * 2);
                });
                ctx.drawImage(img, n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
            }
            for (const s of this.stars) {
                ctx.fillStyle = `rgba(255,255,255,${0.3 + s.z * 0.7})`;
                ctx.fillRect(s.x, s.y, 1 + s.z * 1.5, 1 + s.z * 1.5 + s.z * 3);
            }
            // güçler
            for (const d of this.drops) {
                const img = this.sprite('drop' + d.kind, 48, (x) => {
                    const col = { P: '#FF4F8B', S: '#26C6FF', B: '#FFB020', H: '#3DDC84' }[d.kind];
                    x.shadowColor = col;
                    x.shadowBlur = 12;
                    x.fillStyle = col;
                    BG.roundRect(x, -14, -14, 28, 28, 9);
                    x.fill();
                    x.shadowBlur = 0;
                    x.fillStyle = '#fff';
                    x.font = '700 17px Fredoka, sans-serif';
                    x.textAlign = 'center';
                    x.textBaseline = 'middle';
                    x.fillText(d.kind === 'H' ? '♥' : d.kind, 0, 1);
                });
                ctx.drawImage(img, d.x - 24, d.y - 24, 48, 48);
            }
            // mermiler
            const pb = this.sprite('pbullet', 24, (x) => {
                x.fillStyle = 'rgba(94,224,255,0.4)';
                BG.roundRect(x, -4, -10, 8, 20, 4);
                x.fill();
                x.fillStyle = '#E8FBFF';
                BG.roundRect(x, -1.5, -8, 3, 16, 2);
                x.fill();
            });
            for (const b of this.bullets) ctx.drawImage(pb, b.x - 12, b.y - 12, 24, 24);
            const eb = this.sprite('ebullet', 20, (x) => {
                const g = x.createRadialGradient(0, 0, 0, 0, 0, 9);
                g.addColorStop(0, '#fff');
                g.addColorStop(0.4, '#FF5FA2');
                g.addColorStop(1, 'rgba(255,40,120,0)');
                x.fillStyle = g;
                x.beginPath();
                x.arc(0, 0, 9, 0, Math.PI * 2);
                x.fill();
            });
            for (const b of this.ebullets) ctx.drawImage(eb, b.x - 10, b.y - 10, 20, 20);
            // düşmanlar
            for (const e of this.enemies) {
                if (e.t < 0 || e.dead) continue;
                const img = this.enemySprite(e.type);
                const S = img.width / this.dpr;
                ctx.save();
                ctx.translate(e.x, e.y);
                if (e.type === 'tank') ctx.rotate(this.time * 0.8);
                ctx.drawImage(img, -S / 2, -S / 2, S, S);
                if (e.flash > 0) {
                    ctx.globalCompositeOperation = 'lighter';
                    ctx.drawImage(img, -S / 2, -S / 2, S, S);
                }
                ctx.restore();
                if (e.maxHp > 2 && e.hp < e.maxHp) {
                    ctx.fillStyle = 'rgba(0,0,0,0.5)';
                    ctx.fillRect(e.x - e.r, e.y - e.r - 10, e.r * 2, 4);
                    ctx.fillStyle = '#3DDC84';
                    ctx.fillRect(e.x - e.r, e.y - e.r - 10, (e.r * 2 * e.hp) / e.maxHp, 4);
                }
            }
            if (this.boss) {
                const B = this.boss, img = this.bossSprite(), S = img.width / this.dpr;
                ctx.save();
                ctx.translate(B.x, B.y);
                ctx.drawImage(img, -S / 2, -S / 2, S, S);
                if (B.flash > 0) {
                    ctx.globalCompositeOperation = 'lighter';
                    ctx.globalAlpha = 0.6;
                    ctx.drawImage(img, -S / 2, -S / 2, S, S);
                }
                ctx.restore();
                const bw = w - 60;
                ctx.fillStyle = 'rgba(0,0,0,0.5)';
                BG.roundRect(ctx, 30, this.top + 64, bw, 10, 5);
                ctx.fill();
                ctx.fillStyle = '#FF4F8B';
                BG.roundRect(ctx, 30, this.top + 64, Math.max(0, (bw * B.hp) / B.maxHp), 10, 5);
                ctx.fill();
            }
            // gemi
            const s = this.ship;
            if (this.state === 'play' && !(s.inv > 0 && Math.floor(this.time * 14) % 2 === 0)) {
                const img = this.shipSprite(), S = img.width / this.dpr;
                ctx.save();
                ctx.translate(s.x, s.y);
                ctx.scale(1 - Math.abs(s.bank) * 0.35, 1);
                ctx.drawImage(img, -S / 2, -S / 2, S, S);
                ctx.restore();
                if (this.shield > 0) {
                    ctx.strokeStyle = `rgba(94,224,255,${0.5 + Math.sin(this.time * 10) * 0.2})`;
                    ctx.lineWidth = 3;
                    ctx.beginPath();
                    ctx.arc(s.x, s.y, 34, 0, Math.PI * 2);
                    ctx.stroke();
                }
            }
            this.particles.draw(ctx);
            this.texts.draw(ctx);
            if (this.banner) {
                const k = this.banner.t;
                ctx.save();
                ctx.globalAlpha = k > 1.5 ? 1 - (k - 1.5) / 0.5 : Math.min(1, k * 4);
                ctx.font = '700 36px Fredoka, sans-serif';
                ctx.textAlign = 'center';
                ctx.lineWidth = 7;
                ctx.strokeStyle = '#1A0B50';
                ctx.strokeText(this.banner.text, w / 2, h * 0.42);
                ctx.fillStyle = this.banner.boss ? '#FF4F8B' : '#5EE0FF';
                ctx.fillText(this.banner.text, w / 2, h * 0.42);
                ctx.restore();
            }
            if (this.flash > 0) {
                ctx.fillStyle = `rgba(255,255,255,${Math.min(0.8, this.flash)})`;
                ctx.fillRect(0, 0, w, h);
            }
            // güç göstergesi
            ctx.font = '600 12px Fredoka, sans-serif';
            ctx.textAlign = 'left';
            ctx.fillStyle = 'rgba(255,255,255,0.7)';
            ctx.fillText('SİLAH', 14, h - 22 - BG.insets.bottom);
            for (let i = 0; i < 5; i++) {
                ctx.fillStyle = i < this.power ? '#5EE0FF' : 'rgba(255,255,255,0.15)';
                BG.roundRect(ctx, 56 + i * 14, h - 31 - BG.insets.bottom, 10, 12, 3);
                ctx.fill();
            }
        }
        canPause() {
            return this.state === 'play';
        }
    }

    BG.register('shooter', Shooter);
})();
