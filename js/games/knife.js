/**
 * Bıçak Atma — aşamalar, değişen dönüş desenleri, saplı bıçaklar, elmalar, her 5. aşamada boss hedefi.
 */
(function () {
    'use strict';
    const TARGETS = [
        { name: 'Kütük', face: ['#C98A4E', '#9A5E2C'], ring: '#7A4520', bark: '#5E3416' },
        { name: 'Peynir', face: ['#FFE07A', '#F5B82E'], ring: '#E09A10', bark: '#C77F00', holes: true, boss: true },
        { name: 'Portakal', face: ['#FFB347', '#FF8A00'], ring: '#FFE1A8', bark: '#E06A00', slices: true, boss: true },
        { name: 'Lastik', face: ['#4A4A58', '#2A2A33'], ring: '#6A6A7A', bark: '#15151C', tire: true, boss: true },
        { name: 'Kurabiye', face: ['#E8B27A', '#C47F3C'], ring: '#A86425', bark: '#7A4518', chips: true, boss: true },
    ];

    class KnifeHit extends BG.Game {
        constructor(host, meta) {
            super(host, meta);
            this.hudEl = this.hud(`<div class="g-pill"><small>Skor</small><b class="sc">0</b></div><div class="g-pill"><small>Aşama</small><b class="st">1</b></div><div class="g-pill"><small>Elma</small><b class="ap">0</b></div>`);
            this.$sc = this.hudEl.querySelector('.sc');
            this.$st = this.hudEl.querySelector('.st');
            this.$ap = this.hudEl.querySelector('.ap');
            this.apples = BG.store.get('knife.apples', 0);
            this.sprites = {};
            this.restart();
        }
        onResize() {
            this.R = Math.min(this.w * 0.25, 100);
            this.cx = this.w / 2;
            this.cy = BG.insets.top + 130 + this.R + 30;
            this.knifeY = this.h - 120 - BG.insets.bottom;
            this.sprites = {};
        }
        restart() {
            this.score = 0;
            this.stage = 0;
            this.state = 'play';
            this.particles.clear();
            this.nextStage();
        }
        nextStage() {
            this.stage++;
            const s = this.stage, boss = s % 5 === 0;
            this.target = boss ? TARGETS[1 + ((s / 5 - 1) % 4)] : TARGETS[0];
            this.isBoss = boss;
            this.knivesLeft = Math.min(11, 5 + Math.floor(s / 2) + (boss ? 2 : 0));
            this.stuck = [];
            this.applesOn = [];
            this.rot = 0;
            this.rotT = 0;
            this.pattern = boss ? 3 + (s % 2) : Math.min(4, Math.floor((s - 1) / 2)) % 5;
            this.baseSpeed = 1.6 + Math.min(2.2, s * 0.12) + (boss ? 0.6 : 0);
            const pre = boss ? 2 : Math.min(4, Math.floor((s - 1) / 2));
            for (let i = 0; i < pre; i++) {
                let a, n = 0;
                do { a = Math.random() * Math.PI * 2; } while (this.stuck.some((k) => this.angDist(k.a, a) < 0.5) && n++ < 50);
                this.stuck.push({ a, pre: true });
            }
            if (Math.random() < 0.7 || s === 1) {
                const nA = Math.random() < 0.3 ? 2 : 1;
                for (let i = 0; i < nA; i++) {
                    let a, n = 0;
                    do { a = Math.random() * Math.PI * 2; } while ((this.stuck.some((k) => this.angDist(k.a, a) < 0.4) || this.applesOn.some((p) => this.angDist(p.a, a) < 0.5)) && n++ < 50);
                    this.applesOn.push({ a });
                }
            }
            this.flying = null;
            this.bounce = null;
            this.pieces = null;
            this.hitFlash = 0;
            this.ready = 0;
            this.intro = 0;
            this.$st.textContent = this.stage;
            this.$sc.textContent = this.score;
            this.$ap.textContent = this.apples;
            this.banner = { t: 0, text: boss ? `BOSS: ${this.target.name}` : `Aşama ${s}` };
            if (boss) BG.sfx('zap');
        }
        angDist(a, b) {
            let d = Math.abs(((a - b) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2));
            return Math.min(d, Math.PI * 2 - d);
        }
        speedAt(t) {
            const b = this.baseSpeed;
            switch (this.pattern) {
                case 0: return b;
                case 1: return b * (0.6 + 0.6 * Math.sin(t * 1.2));
                case 2: return Math.sin(t * 0.7) > 0 ? b : -b * 0.9;
                case 3: return b * 1.4 * Math.sin(t * 1.1) + b * 0.3;
                case 4: return (Math.floor(t / 1.6) % 2 ? -1 : 1) * b * (1 + Math.sin(t * 4) * 0.5);
                default: return b;
            }
        }

        onDown() {
            if (this.state !== 'play' || this.flying || this.pieces || this.knivesLeft <= 0 || this.ready > 0) return;
            this.knivesLeft--;
            this.flying = { y: this.knifeY };
            this.ready = 0.08;
            BG.sfx('whoosh');
        }

        update(dt) {
            if (this.banner) { this.banner.t += dt; if (this.banner.t > 1.4) this.banner = null; }
            if (this.intro < 1) this.intro = Math.min(1, this.intro + dt * 3);
            if (this.ready > 0) this.ready -= dt;
            if (this.hitFlash > 0) this.hitFlash -= dt * 6;
            if (!this.pieces) {
                this.rotT += dt;
                this.rot += this.speedAt(this.rotT) * dt;
            }
            const knifeLen = 74;
            if (this.flying) {
                this.flying.y -= 2600 * dt;
                const contactY = this.cy + this.R + knifeLen * 0.42;
                if (this.flying.y <= contactY) {
                    const local = Math.PI / 2 - this.rot;
                    const hit = this.stuck.find((k) => this.angDist(k.a, local) < 0.2);
                    if (hit) {
                        this.fail();
                    } else {
                        this.stuck.push({ a: local, t: 0 });
                        this.flying = null;
                        this.hitFlash = 1;
                        this.score++;
                        this.$sc.textContent = this.score;
                        BG.sfx('thud');
                        BG.haptic(18);
                        this.particles.emit(this.cx, this.cy + this.R, { count: 8, colors: [this.target.face[0], this.target.bark], shape: 'square', size: [2, 4], speed: [60, 180], angle: Math.PI / 2, spread: 1.6, life: [0.3, 0.6], gravity: 600 });
                        const ap = this.applesOn.findIndex((p) => this.angDist(p.a, local) < 0.22);
                        if (ap >= 0) this.sliceApple(ap);
                        if (this.knivesLeft === 0) this.stageClear();
                    }
                }
            }
            if (this.bounce) {
                const b = this.bounce;
                b.vy += 1800 * dt;
                b.x += b.vx * dt;
                b.y += b.vy * dt;
                b.rot += b.vr * dt;
            }
            if (this.pieces) {
                for (const p of this.pieces) {
                    p.vy += 1600 * dt;
                    p.x += p.vx * dt;
                    p.y += p.vy * dt;
                    p.rot += p.vr * dt;
                }
            }
            for (const k of this.stuck) if (k.t != null && k.t < 1) k.t += dt * 8;
        }
        sliceApple(i) {
            const p = this.applesOn.splice(i, 1)[0];
            const ang = p.a + this.rot;
            const x = this.cx + Math.cos(ang) * (this.R + 14), y = this.cy + Math.sin(ang) * (this.R + 14);
            this.apples++;
            this.score += 2;
            BG.store.set('knife.apples', this.apples);
            this.$ap.textContent = this.apples;
            this.$sc.textContent = this.score;
            this.particles.emit(x, y, { count: 16, colors: ['#FF3B5C', '#FFF4D6', '#fff'], speed: [80, 260], size: [2, 5], life: [0.4, 0.8], gravity: 700 });
            this.texts.add(x, y - 10, '+2', { color: '#FFE27A', size: 20 });
            BG.sfx('splat');
        }
        stageClear() {
            this.state = 'clear';
            BG.sfx(this.isBoss ? 'win' : 'level');
            BG.haptic(60);
            this.shake(6, 0.3);
            this.score += this.isBoss ? 10 : 0;
            this.$sc.textContent = this.score;
            this.after(0.25, () => {
                this.pieces = [];
                for (let i = 0; i < 4; i++) {
                    const a = (i / 4) * Math.PI * 2 + this.rot;
                    this.pieces.push({ x: this.cx, y: this.cy, vx: Math.cos(a + 0.4) * 260, vy: Math.sin(a + 0.4) * 260 - 300, rot: this.rot, vr: BG.rand(-6, 6), a0: (i / 4) * Math.PI * 2 });
                }
                this.particles.emit(this.cx, this.cy, { count: 40, colors: [this.target.face[0], this.target.bark, '#fff'], shape: 'square', size: [3, 7], speed: [100, 400], life: [0.6, 1.2], gravity: 700 });
                BG.sfx('boom');
            });
            this.after(1.4, () => {
                this.state = 'play';
                this.nextStage();
            });
        }
        fail() {
            this.state = 'over';
            this.bounce = { x: this.cx, y: this.flying.y, vx: BG.rand(-200, 200), vy: 300, rot: 0, vr: BG.rand(10, 18) * (Math.random() < 0.5 ? -1 : 1) };
            this.flying = null;
            this.shake(10, 0.35);
            BG.sfx('clank');
            BG.haptic(150);
            this.flashRed = 1;
            this.after(1.3, () => this.gameOver({ score: this.score, extraStats: [{ label: 'Aşama', value: this.stage }, { label: 'Elma', value: this.apples }] }));
        }

        // ---------------------------------------------------------------- çizim
        targetSprite() {
            const T = this.target, key = 't' + T.name;
            if (this.sprites[key]) return this.sprites[key];
            const R = this.R, S = R * 2 + 8, px = Math.ceil(S * this.dpr);
            const c = document.createElement('canvas');
            c.width = c.height = px;
            const x = c.getContext('2d');
            x.scale(this.dpr, this.dpr);
            x.translate(S / 2, S / 2);
            x.beginPath();
            x.arc(0, 0, R, 0, Math.PI * 2);
            x.fillStyle = T.bark;
            x.fill();
            const g = x.createRadialGradient(-R * 0.2, -R * 0.2, R * 0.1, 0, 0, R * 0.92);
            g.addColorStop(0, T.face[0]);
            g.addColorStop(1, T.face[1]);
            x.beginPath();
            x.arc(0, 0, R * 0.9, 0, Math.PI * 2);
            x.fillStyle = g;
            x.fill();
            x.strokeStyle = T.ring;
            if (T.tire) {
                x.lineWidth = 3;
                for (let i = 0; i < 24; i++) {
                    const a = (i / 24) * Math.PI * 2;
                    x.beginPath();
                    x.moveTo(Math.cos(a) * R * 0.7, Math.sin(a) * R * 0.7);
                    x.lineTo(Math.cos(a) * R * 0.9, Math.sin(a) * R * 0.9);
                    x.stroke();
                }
                x.fillStyle = '#9A9AAA';
                x.beginPath();
                x.arc(0, 0, R * 0.42, 0, Math.PI * 2);
                x.fill();
                x.fillStyle = '#5A5A68';
                x.beginPath();
                x.arc(0, 0, R * 0.15, 0, Math.PI * 2);
                x.fill();
            } else if (T.slices) {
                x.lineWidth = 3;
                for (let i = 0; i < 10; i++) {
                    const a = (i / 10) * Math.PI * 2;
                    x.beginPath();
                    x.moveTo(0, 0);
                    x.lineTo(Math.cos(a) * R * 0.86, Math.sin(a) * R * 0.86);
                    x.stroke();
                }
                x.beginPath();
                x.arc(0, 0, R * 0.12, 0, Math.PI * 2);
                x.fillStyle = T.ring;
                x.fill();
            } else {
                x.lineWidth = 2;
                for (let i = 1; i <= 4; i++) {
                    x.globalAlpha = 0.5;
                    x.beginPath();
                    x.arc(Math.sin(i) * 2, Math.cos(i) * 2, R * 0.2 * i, 0, Math.PI * 2);
                    x.stroke();
                }
                x.globalAlpha = 1;
                if (T.holes || T.chips) {
                    x.fillStyle = T.holes ? '#E09A10' : '#5A2E10';
                    for (let i = 0; i < 9; i++) {
                        const a = i * 2.4, d = R * (0.2 + (i % 4) * 0.17);
                        x.beginPath();
                        x.arc(Math.cos(a) * d, Math.sin(a) * d, T.holes ? R * (0.07 + (i % 3) * 0.03) : R * 0.06, 0, Math.PI * 2);
                        x.fill();
                    }
                }
            }
            this.sprites[key] = c;
            return c;
        }
        drawKnife(ctx) {
            if (!this.sprites.knife) this.sprites.knife = BG.sprite(24, 80, this.dpr, (x) => { x.translate(12, 40); this.paintKnife(x); });
            ctx.drawImage(this.sprites.knife, -12, -40, 24, 80);
        }
        paintKnife(ctx, len = 74) {
            const w = 11;
            // sap
            const hg = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
            hg.addColorStop(0, '#2A2A3A');
            hg.addColorStop(0.5, '#4A4A64');
            hg.addColorStop(1, '#1A1A26');
            ctx.fillStyle = hg;
            BG.roundRect(ctx, -w / 2, len * 0.08, w, len * 0.42, 4);
            ctx.fill();
            ctx.fillStyle = '#C9A24A';
            ctx.fillRect(-w / 2 - 2, len * 0.04, w + 4, 5);
            // bıçak
            const bg = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
            bg.addColorStop(0, '#F5F8FF');
            bg.addColorStop(0.55, '#C8D2E6');
            bg.addColorStop(1, '#8A97B5');
            ctx.fillStyle = bg;
            ctx.beginPath();
            ctx.moveTo(-w / 2, len * 0.04);
            ctx.lineTo(-w / 2, -len * 0.38);
            ctx.lineTo(0, -len * 0.5);
            ctx.lineTo(w / 2, -len * 0.3);
            ctx.lineTo(w / 2, len * 0.04);
            ctx.closePath();
            ctx.fill();
        }
        render(ctx) {
            const w = this.w, h = this.h;
            this.drawLayer(ctx, this.isBoss ? 'bgB' : 'bg', (c) => {
                this.fillBg(c, this.isBoss ? '#3A0D2E' : '#2E1A0E', this.isBoss ? '#1E0618' : '#1C0F07', '#0C0603');
                const glow = c.createRadialGradient(this.cx, this.cy, this.R * 0.8, this.cx, this.cy, this.R * 2.6);
                glow.addColorStop(0, this.isBoss ? 'rgba(255,60,140,0.22)' : 'rgba(255,170,80,0.18)');
                glow.addColorStop(1, 'rgba(0,0,0,0)');
                c.fillStyle = glow;
                c.fillRect(0, 0, w, h);
            });
            // aşama noktaları
            const base = Math.floor((this.stage - 1) / 5) * 5;
            for (let i = 0; i < 5; i++) {
                const n = base + i + 1, x = w / 2 + (i - 2) * 26, y = BG.insets.top + 124;
                ctx.fillStyle = n < this.stage ? '#FFB648' : n === this.stage ? '#fff' : 'rgba(255,255,255,0.2)';
                ctx.beginPath();
                if (i === 4) BG.starPath(ctx, x, y, 9, 4, 5); else ctx.arc(x, y, 6, 0, Math.PI * 2);
                ctx.fill();
            }
            const k0 = BG.ease.outBack(this.intro);
            if (!this.pieces) {
                // elmalar
                for (const p of this.applesOn) {
                    const a = p.a + this.rot;
                    const x = this.cx + Math.cos(a) * (this.R + 14), y = this.cy + Math.sin(a) * (this.R + 14);
                    ctx.save();
                    ctx.translate(x, y);
                    ctx.rotate(a + Math.PI / 2);
                    const g = ctx.createRadialGradient(-4, -4, 1, 0, 0, 13);
                    g.addColorStop(0, '#FF8A9A');
                    g.addColorStop(1, '#C0102A');
                    ctx.fillStyle = g;
                    ctx.beginPath();
                    ctx.arc(0, 0, 12, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.fillStyle = '#4CBB3A';
                    ctx.beginPath();
                    ctx.ellipse(4, -13, 6, 3, -0.5, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.restore();
                }
                // saplı bıçaklar
                for (const kn of this.stuck) {
                    const a = kn.a + this.rot;
                    const d = this.R + 30 + (kn.t != null && kn.t < 1 ? (1 - kn.t) * 8 : 0);
                    ctx.save();
                    ctx.translate(this.cx + Math.cos(a) * d, this.cy + Math.sin(a) * d);
                    ctx.rotate(a - Math.PI / 2);
                    this.drawKnife(ctx);
                    ctx.restore();
                }
                // hedef
                const img = this.targetSprite();
                const S = img.width / this.dpr;
                ctx.save();
                ctx.translate(this.cx, this.cy - this.hitFlash * 5);
                ctx.scale(k0, k0);
                ctx.rotate(this.rot);
                ctx.drawImage(img, -S / 2, -S / 2, S, S);
                if (this.hitFlash > 0) {
                    ctx.globalCompositeOperation = 'lighter';
                    ctx.globalAlpha = this.hitFlash * 0.4;
                    ctx.drawImage(img, -S / 2, -S / 2, S, S);
                }
                ctx.restore();
            } else {
                const img = this.targetSprite();
                const S = img.width / this.dpr;
                for (const p of this.pieces) {
                    ctx.save();
                    ctx.translate(p.x, p.y);
                    ctx.rotate(p.rot);
                    ctx.beginPath();
                    ctx.moveTo(0, 0);
                    ctx.arc(0, 0, S, p.a0, p.a0 + Math.PI / 2);
                    ctx.closePath();
                    ctx.clip();
                    ctx.drawImage(img, -S / 2, -S / 2, S, S);
                    ctx.restore();
                }
            }
            // uçan / sekip düşen bıçak
            if (this.flying) {
                ctx.save();
                ctx.translate(this.cx, this.flying.y);
                this.drawKnife(ctx);
                ctx.restore();
            } else if (this.state === 'play' && this.knivesLeft > 0 && !this.pieces) {
                ctx.save();
                ctx.translate(this.cx, this.knifeY + (this.ready > 0 ? this.ready * 300 : 0));
                this.drawKnife(ctx);
                ctx.restore();
            }
            if (this.bounce) {
                ctx.save();
                ctx.translate(this.bounce.x, this.bounce.y);
                ctx.rotate(this.bounce.rot);
                this.drawKnife(ctx);
                ctx.restore();
            }
            // kalan bıçaklar
            for (let i = 0; i < this.knivesLeft; i++) {
                ctx.save();
                ctx.translate(26, h - 60 - BG.insets.bottom - i * 24);
                ctx.scale(0.36, 0.36);
                this.drawKnife(ctx);
                ctx.restore();
            }
            this.particles.draw(ctx);
            this.texts.draw(ctx);
            if (this.banner) {
                const k = this.banner.t;
                ctx.save();
                ctx.globalAlpha = k > 1 ? 1 - (k - 1) / 0.4 : 1;
                ctx.font = `700 ${this.isBoss ? 30 : 26}px Fredoka, sans-serif`;
                ctx.textAlign = 'center';
                ctx.fillStyle = this.isBoss ? '#FF6FA8' : '#FFE0B0';
                ctx.fillText(this.banner.text, w / 2, this.cy + this.R + 70);
                ctx.restore();
            }
            if (this.state === 'play' && this.stage === 1 && this.stuck.length === 0) {
                ctx.font = '600 16px Fredoka, sans-serif';
                ctx.textAlign = 'center';
                ctx.fillStyle = `rgba(255,255,255,${0.5 + Math.sin(this.time * 4) * 0.3})`;
                ctx.fillText('Bıçak atmak için dokun', w / 2, this.knifeY + 70);
            }
        }
        canPause() {
            return this.state !== 'over';
        }
    }

    BG.register('knife', KnifeHit);
})();
