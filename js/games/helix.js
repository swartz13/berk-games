/**
 * Helix Zıpla — sürükleyerek kuleyi döndür, top boşluklardan düşsün, kırmızıya değmesin.
 * 3 platformu sekmeden geçince ateş topu olur ve bir sonraki platformu kırar.
 */
(function () {
    'use strict';
    const SECT = 12, GAP = 130;
    const THEMES = [
        { bg: ['#FFD3A5', '#FD6585'], plat: '#2E86DE', pillar: '#F1F2F6', ball: '#FF4757' },
        { bg: ['#A8E6CF', '#3D84A8'], plat: '#FF7F50', pillar: '#FFFFFF', ball: '#6C5CE7' },
        { bg: ['#E0C3FC', '#8EC5FC'], plat: '#20BF6B', pillar: '#FFFFFF', ball: '#FF9F1A' },
        { bg: ['#F6D365', '#FDA085'], plat: '#8854D0', pillar: '#FFF6E5', ball: '#0FB9B1' },
        { bg: ['#84FAB0', '#8FD3F4'], plat: '#EB3B5A', pillar: '#FFFFFF', ball: '#3867D6' },
    ];

    function rng(seed) {
        let s = seed >>> 0;
        return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
    }

    class Helix extends BG.Game {
        constructor(host, meta) {
            super(host, meta);
            this.hudEl = this.hud(`<div class="hx-bar"><span class="a">1</span><div class="hx-track"><i></i></div><span class="b">2</span></div>`);
            this.$a = this.hudEl.querySelector('.a');
            this.$b = this.hudEl.querySelector('.b');
            this.$fill = this.hudEl.querySelector('.hx-track i');
            this.level = BG.store.get('helix.level', 1);
            this.score = 0;
            this.startLevel();
        }
        restart() {
            this.score = 0;
            this.startLevel();
        }
        startLevel() {
            this.closePanel();
            const L = this.level;
            const r = rng(L * 977 + 3);
            this.theme = THEMES[(L - 1) % THEMES.length];
            const n = Math.min(40, 10 + L * 2);
            this.plats = [];
            for (let i = 0; i < n; i++) {
                const s = new Array(SECT).fill(0);
                if (i > 0) {
                    const gapLen = BG.clamp(3 - Math.floor(L / 6) + Math.floor(r() * 2), 1, 3);
                    const g0 = Math.floor(r() * SECT);
                    for (let k = 0; k < gapLen; k++) s[(g0 + k) % SECT] = 1;
                    const danger = Math.min(5, Math.floor((L - 1) / 2) + (r() < 0.5 ? 1 : 0) - (i < 3 ? 2 : 0));
                    for (let k = 0; k < danger; k++) {
                        const j = Math.floor(r() * SECT);
                        if (s[j] === 0 && s[(j + 1) % SECT] !== 1 && s[(j + SECT - 1) % SECT] !== 1) s[j] = 2;
                    }
                } else {
                    s[3] = 1; s[4] = 1; // ilk platformda ön tarafta olmayan bir boşluk
                }
                this.plats.push({ y: 200 + i * GAP, s, broken: 0, splats: [] });
            }
            this.plats.push({ y: 200 + n * GAP, s: new Array(SECT).fill(3), goal: true, broken: 0, splats: [] });
            this.ball = { y: 120, vy: 0, squash: 0 };
            this.theta = 0;
            this.cam = 0;
            this.combo = 0;
            this.passed = 0;
            this.state = 'ready';
            this.pieces = [];
            this.trail = [];
            this.$a.textContent = L;
            this.$b.textContent = L + 1;
            this.$fill.style.width = '0%';
        }
        onResize() {
            this.cx = this.w / 2;
            this.R = Math.min(this.w * 0.42, 160);
            this.pr = this.R * 0.17;
            this.e = 0.34;
            this.th = 16;
            this.br = 11;
        }
        onDown(x) {
            this.drag = x;
            if (this.state === 'ready') this.state = 'play';
        }
        onMove(x) {
            if (this.drag == null || this.state === 'over') return;
            this.theta += (x - this.drag) * 0.013;
            this.drag = x;
        }
        onUp() {
            this.drag = null;
        }
        sectorUnderBall() {
            // top ekranda öne (π/2) bakıyor
            let a = Math.PI / 2 - this.theta;
            a = ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
            return Math.floor(a / ((Math.PI * 2) / SECT));
        }
        update(dt) {
            if (this.state === 'ready' || this.state === 'over') {
                if (this.state === 'ready') this.ball.y = 120 + Math.abs(Math.sin(this.time * 4)) * -40;
                this.updatePieces(dt);
                return;
            }
            if (this.state === 'won') { this.updatePieces(dt); return; }
            const b = this.ball;
            const prevY = b.y;
            b.vy = Math.min(1100, b.vy + 2300 * dt);
            b.y += b.vy * dt;
            if (b.squash > 0) b.squash -= dt * 6;
            // platform kontrolü
            for (const p of this.plats) {
                if (p.broken) continue;
                const top = p.y - this.br;
                if (prevY <= top && b.y >= top && b.vy > 0) {
                    const sec = this.sectorUnderBall();
                    const kind = p.s[sec];
                    if (p.goal) { b.y = top; this.win(); return; }
                    if (kind === 1) { this.pass(p); continue; }
                    if (this.combo >= 3) { this.smash(p); continue; }
                    if (kind === 2) { b.y = top; this.die(p); return; }
                    // sek
                    b.y = top;
                    b.vy = -760;
                    b.squash = 1;
                    this.combo = 0;
                    p.splats.push({ a: Math.PI / 2 - this.theta, t: 0 });
                    if (p.splats.length > 3) p.splats.shift();
                    BG.sfx('drop', 2);
                    break;
                }
            }
            const target = b.y - this.h * 0.3;
            if (target > this.cam) this.cam += (target - this.cam) * Math.min(1, dt * 8);
            this.trail.push(b.y);
            if (this.trail.length > 8) this.trail.shift();
            this.updatePieces(dt);
            const total = this.plats.length - 1;
            this.$fill.style.width = Math.min(100, (this.passed / total) * 100) + '%';
        }
        updatePieces(dt) {
            for (let i = this.pieces.length - 1; i >= 0; i--) {
                const q = this.pieces[i];
                q.t += dt;
                q.vy += 900 * dt;
                q.dy += q.vy * dt;
                q.dr += q.vr * dt;
                if (q.t > 1.2) this.pieces.splice(i, 1);
            }
        }
        breakPlat(p, fiery) {
            p.broken = 1;
            for (let k = 0; k < SECT; k++) {
                if (p.s[k] === 1) continue;
                this.pieces.push({ y: p.y, k, kind: p.s[k], dy: 0, vy: -BG.rand(100, 300), dr: 0, vr: BG.rand(60, 160), t: 0, theta: this.theta, fiery });
            }
        }
        pass(p) {
            this.combo++;
            this.passed++;
            this.score += this.level * this.combo;
            this.breakPlat(p, false);
            BG.sfx('whoosh');
            if (this.combo === 3) { BG.sfx('power'); BG.haptic(30); }
            if (this.combo >= 2) this.texts.add(this.cx + 60, this.h * 0.4, '+' + this.level * this.combo, { color: '#fff', size: 22 });
        }
        smash(p) {
            this.passed++;
            this.score += this.level * 5;
            this.breakPlat(p, true);
            this.combo = 0;
            this.ball.vy = -500;
            this.shake(6, 0.25);
            BG.sfx('boom');
            BG.haptic(60);
        }
        die() {
            this.state = 'over';
            BG.sfx('splat');
            BG.sfx('lose');
            BG.haptic(120);
            this.shake(6, 0.3);
            BG.submitBest(this.id, this.score);
            this.after(0.9, () => this.panel({
                title: 'Kırmızıya Değdin!',
                subtitle: `Seviye ${this.level} · %${Math.round((this.passed / (this.plats.length - 1)) * 100)} tamamlandı`,
                stats: [{ label: 'Skor', value: this.score, hl: true }, { label: 'En İyi', value: BG.best(this.id) }],
                buttons: [
                    { label: 'Tekrar Dene', icon: 'restart', kind: 'primary', action: () => this.restart() },
                    { label: 'Ana Menü', icon: 'home', kind: 'ghost', action: () => this.exit() },
                ],
            }));
        }
        win() {
            this.state = 'won';
            this.score += this.level * 10;
            BG.submitBest(this.id, this.score);
            this.level++;
            BG.store.set('helix.level', this.level);
            this.$fill.style.width = '100%';
            BG.sfx('win');
            BG.haptic(60);
            this.particles.emit(this.cx, this.h * 0.5, { count: 70, colors: ['#FFD23F', '#fff', this.theme.plat, this.theme.ball], shape: 'square', speed: [120, 420], size: [3, 7], life: [0.8, 1.4], gravity: 300 });
            this.after(1.0, () => this.panel({
                badge: 'SEVİYE TAMAM',
                title: `Seviye ${this.level - 1} Bitti!`,
                stats: [{ label: 'Skor', value: this.score, hl: true }, { label: 'Sonraki', value: this.level }],
                buttons: [
                    { label: 'Devam Et', icon: 'next', kind: 'primary', action: () => this.startLevel() },
                    { label: 'Ana Menü', icon: 'home', kind: 'ghost', action: () => this.exit() },
                ],
            }));
        }

        // ------------------------------------------------------------ çizim
        sy(y) {
            return this.h * 0.3 + (y - this.cam);
        }
        sector(ctx, py, k, theta, color, side, len = 1) {
            const a0 = (k / SECT) * Math.PI * 2 + theta, a1 = ((k + len) / SECT) * Math.PI * 2 + theta;
            const R = this.R, r = this.pr, e = this.e, cx = this.cx;
            const N = 5 * len;
            if (side) {
                // ön yüz kalınlığı (sadece görünen yay: 0..π)
                const norm = (x) => ((x % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
                const n0 = norm(a0), span = a1 - a0;
                ctx.fillStyle = BG.shade(color, -0.3);
                for (const shift of [0, -Math.PI * 2]) {
                    const b0 = Math.max(n0 + shift, 0), b1 = Math.min(n0 + shift + span, Math.PI);
                    if (b1 <= b0) continue;
                    ctx.beginPath();
                    for (let i = 0; i <= N; i++) { const a = b0 + ((b1 - b0) * i) / N; ctx.lineTo(cx + Math.cos(a) * R, py + Math.sin(a) * R * e); }
                    for (let i = N; i >= 0; i--) { const a = b0 + ((b1 - b0) * i) / N; ctx.lineTo(cx + Math.cos(a) * R, py + Math.sin(a) * R * e + this.th); }
                    ctx.fill();
                }
                return;
            }
            ctx.fillStyle = color;
            ctx.beginPath();
            for (let i = 0; i <= N; i++) { const a = a0 + ((a1 - a0) * i) / N; ctx.lineTo(cx + Math.cos(a) * R, py + Math.sin(a) * R * e); }
            for (let i = N; i >= 0; i--) { const a = a0 + ((a1 - a0) * i) / N; ctx.lineTo(cx + Math.cos(a) * r, py + Math.sin(a) * r * e); }
            ctx.closePath();
            ctx.fill();
        }
        /** Aynı türdeki bitişik dilimleri tek yol olarak çizer */
        runs(ctx, py, p, side) {
            if (!p.runs) {
                p.runs = [];
                let start = p.s.findIndex((v, i) => v !== p.s[(i + SECT - 1) % SECT]);
                if (start < 0) start = 0;
                for (let i = 0; i < SECT;) {
                    const k = (start + i) % SECT, kind = p.s[k];
                    let len = 1;
                    while (i + len < SECT && p.s[(start + i + len) % SECT] === kind) len++;
                    if (kind !== 1) p.runs.push([k, len, kind]);
                    i += len;
                }
            }
            for (const [k, len, kind] of p.runs) this.sector(ctx, py, k, this.theta, this.colorOf(kind), side, len);
        }
        colorOf(kind) {
            return kind === 2 ? '#E8293B' : kind === 3 ? '#FFD23F' : this.theme.plat;
        }
        render(ctx) {
            const T = this.theme;
            this.drawLayer(ctx, 'bg' + T.bg[0], (c) => this.fillBg(c, T.bg[0], T.bg[1]));
            const cx = this.cx, pr = this.pr;
            // direk
            ctx.fillStyle = T.pillar;
            ctx.fillRect(cx - pr, 0, pr * 2, this.h);
            ctx.fillStyle = 'rgba(0,0,0,0.08)';
            ctx.fillRect(cx + pr * 0.3, 0, pr * 0.7, this.h);
            const vis = this.plats.filter((p) => !p.broken && this.sy(p.y) > -60 && this.sy(p.y) < this.h + 60);
            for (const p of vis) {
                const py = this.sy(p.y);
                // arka yarı + direğin önü
                this.runs(ctx, py, p, false);
                ctx.fillStyle = T.pillar;
                ctx.fillRect(cx - pr, py - pr * this.e - 2, pr * 2, pr * this.e + 2);
                ctx.fillStyle = 'rgba(0,0,0,0.08)';
                ctx.fillRect(cx + pr * 0.3, py - pr * this.e - 2, pr * 0.7, pr * this.e + 2);
                this.runs(ctx, py, p, true);
                // ön yarıyı tekrar çiz (direğin önünde)
                ctx.save();
                ctx.beginPath();
                ctx.rect(0, py, this.w, this.R * this.e + 2);
                ctx.clip();
                this.runs(ctx, py, p, false);
                ctx.restore();
                for (const s of p.splats) {
                    const a = s.a + this.theta, rr = (this.R + pr) / 2;
                    ctx.fillStyle = BG.rgba(T.ball, 0.55);
                    ctx.beginPath();
                    ctx.ellipse(cx + Math.cos(a) * rr, py + Math.sin(a) * rr * this.e, 9, 4, 0, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
            // kırılan parçalar
            for (const q of this.pieces) {
                const py = this.sy(q.y) + q.dy;
                ctx.globalAlpha = Math.max(0, 1 - q.t / 1.2);
                const R0 = this.R;
                this.R = R0 + q.dr;
                this.sector(ctx, py, q.k, q.theta, q.fiery ? '#FF8A3D' : this.colorOf(q.kind), false);
                this.R = R0;
                ctx.globalAlpha = 1;
            }
            // top
            const b = this.ball, by = this.sy(b.y) + ((this.R + pr) / 2) * this.e;
            const fiery = this.combo >= 3;
            this.trail.forEach((y, i) => {
                ctx.fillStyle = fiery ? `rgba(255,120,40,${(i / this.trail.length) * 0.5})` : BG.rgba(T.ball, (i / this.trail.length) * 0.25);
                ctx.beginPath();
                ctx.arc(cx, this.sy(y) + ((this.R + pr) / 2) * this.e, this.br * (i / this.trail.length), 0, Math.PI * 2);
                ctx.fill();
            });
            const sq = Math.max(0, b.squash);
            ctx.save();
            ctx.translate(cx, by + sq * 3);
            ctx.scale(1 + sq * 0.25, 1 - sq * 0.25);
            ctx.fillStyle = fiery ? '#FF6A1A' : T.ball;
            ctx.beginPath();
            ctx.arc(0, 0, this.br, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,0.6)';
            ctx.beginPath();
            ctx.arc(-3, -4, 3.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
            this.particles.draw(ctx);
            this.texts.draw(ctx);
            if (this.state === 'ready') {
                ctx.textAlign = 'center';
                ctx.font = '700 22px Fredoka, sans-serif';
                ctx.fillStyle = '#fff';
                ctx.fillText('Kuleyi döndürmek için sürükle', this.w / 2, this.h - 60 - BG.insets.bottom);
            }
        }
        canPause() {
            return this.state === 'play';
        }
    }

    BG.register('helix', Helix);
})();
