/**
 * Top Sıralama — 200 bölüm (çözülebilir üretilir), geri alma, +1 tüp yardımı.
 */
(function () {
    'use strict';
    const CAP = 4, LEVELS = 200;
    const COLORS = ['#FF3B5C', '#2D96FF', '#FFD23F', '#34C94A', '#A64DFF', '#FF8A1C', '#26D7D0', '#FF6FB5', '#8D6E63', '#9AA5B1', '#1F3A93', '#B6E04A'];

    function rng(seed) {
        let s = seed >>> 0;
        return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
    }
    function colorsFor(n) {
        return Math.min(COLORS.length, 3 + Math.floor((n - 1) / 6));
    }
    /** DFS çözücü (düğüm sınırlı) */
    function solvable(tubes, cap, limit = 30000) {
        const seen = new Set();
        let nodes = 0;
        const key = (t) => t.map((x) => x.join(',')).sort().join('|');
        const done = (t) => t.every((x) => x.length === 0 || (x.length === cap && x.every((v) => v === x[0])));
        const rec = (t) => {
            if (done(t)) return true;
            if (++nodes > limit) return false;
            const k = key(t);
            if (seen.has(k)) return false;
            seen.add(k);
            for (let a = 0; a < t.length; a++) {
                const A = t[a];
                if (!A.length) continue;
                const top = A[A.length - 1];
                if (A.length === cap && A.every((v) => v === top)) continue;
                let run = 0;
                for (let i = A.length - 1; i >= 0 && A[i] === top; i--) run++;
                let emptyTried = false;
                for (let b = 0; b < t.length; b++) {
                    if (a === b) continue;
                    const B = t[b];
                    if (B.length >= cap) continue;
                    if (B.length && B[B.length - 1] !== top) continue;
                    if (!B.length) {
                        if (emptyTried || run === A.length) continue;
                        emptyTried = true;
                    }
                    const n = Math.min(run, cap - B.length);
                    const nt = t.map((x) => x.slice());
                    for (let i = 0; i < n; i++) nt[b].push(nt[a].pop());
                    if (rec(nt)) return true;
                }
            }
            return false;
        };
        return rec(tubes.map((x) => x.slice()));
    }
    function makeLevel(n) {
        const r = rng(n * 7919 + 13);
        const k = colorsFor(n);
        for (let attempt = 0; attempt < 50; attempt++) {
            const balls = [];
            for (let c = 0; c < k; c++) for (let i = 0; i < CAP; i++) balls.push(c);
            for (let i = balls.length - 1; i > 0; i--) {
                const j = Math.floor(r() * (i + 1));
                [balls[i], balls[j]] = [balls[j], balls[i]];
            }
            const tubes = [];
            for (let c = 0; c < k; c++) tubes.push(balls.slice(c * CAP, c * CAP + CAP));
            tubes.push([], []);
            if (tubes.some((t) => t.length && t.every((v) => v === t[0]))) continue;
            if (solvable(tubes, CAP)) return tubes;
        }
        return null;
    }

    class BallSort extends BG.Game {
        constructor(host, meta) {
            super(host, meta);
            this.hudEl = this.hud(`<div class="g-pill"><small>Bölüm</small><b class="lv">1</b></div><div class="g-pill"><small>Hamle</small><b class="mv">0</b></div>`);
            this.$lv = this.hudEl.querySelector('.lv');
            this.$mv = this.hudEl.querySelector('.mv');
            const ctl = BG.el('div', 'tt-ctl');
            ctl.innerHTML = `<button data-a="undo" style="width:auto;padding:0 16px;display:flex;gap:6px;align-items:center">${BG.icon.undo}<span>Geri</span></button>
                <button data-a="tube" style="width:auto;padding:0 16px;display:flex;gap:6px;align-items:center"><b style="font-size:20px">+</b><span>Tüp</span></button>
                <button data-a="restart" style="width:auto;padding:0 16px;display:flex;gap:6px;align-items:center">${BG.icon.restart}</button>
                <button data-a="levels" style="width:auto;padding:0 16px;display:flex;gap:6px;align-items:center">${BG.icon.map}</button>`;
            ctl.querySelectorAll('button').forEach((b) => BG.tap(b, () => this.action(b.dataset.a)));
            this.$tubeBtn = ctl.querySelector('[data-a=tube]');
            this.ui.appendChild(ctl);
            this.prog = BG.store.get('ballsort', { unlocked: 1 });
            this.startLevel(Math.min(this.prog.unlocked, LEVELS));
        }
        action(a) {
            if (this.state === 'won') return;
            BG.sfx('tap');
            if (a === 'undo') this.undo();
            else if (a === 'restart') this.startLevel(this.n);
            else if (a === 'levels') this.showLevels();
            else if (a === 'tube') {
                if (this.extraUsed) { BG.sfx('bad'); return; }
                this.extraUsed = true;
                this.tubes.push({ balls: [], x: 0, y: 0 });
                this.$tubeBtn.style.opacity = 0.35;
                this.layout();
                BG.sfx('power');
            }
        }
        showLevels() {
            this.levelSelect({ title: 'Bölüm Seç', count: LEVELS, unlocked: this.prog.unlocked, onPick: (n) => this.startLevel(n), buttons: [{ label: 'Kapat', kind: 'ghost', action: () => this.closePanel() }] });
        }
        restart() {
            this.startLevel(this.n);
        }
        startLevel(n) {
            this.closePanel();
            this.n = n;
            const t = makeLevel(n) || makeLevel(n + 1000);
            this.tubes = t.map((b) => ({ balls: b.slice() }));
            this.history = [];
            this.moves = 0;
            this.sel = null;
            this.flying = [];
            this.extraUsed = false;
            this.$tubeBtn.style.opacity = 1;
            this.state = 'play';
            this.particles.clear();
            this.$lv.textContent = n;
            this.$mv.textContent = 0;
            this.layout();
        }
        layout() {
            if (!this.tubes) return;
            const n = this.tubes.length;
            const perRow = n <= 7 ? n : Math.ceil(n / 2);
            const rows = Math.ceil(n / perRow);
            const top = BG.insets.top + 130, bottom = this.h - 100 - BG.insets.bottom;
            this.br = Math.min(22, (this.w - 20) / perRow / 2 - 5, ((bottom - top) / rows - 40) / (CAP * 2 + 1));
            const tw = this.br * 2 + 10, th = this.br * 2 * CAP + this.br * 1.2 + 10;
            const totalH = rows * th + (rows - 1) * 50;
            const y0 = top + (bottom - top - totalH) / 2 + 30;
            this.tw = tw;
            this.th = th;
            this.tubes.forEach((t, i) => {
                const row = Math.floor(i / perRow), col = i % perRow;
                const inRow = Math.min(perRow, n - row * perRow);
                const gx = (this.w - inRow * tw) / (inRow + 1);
                t.x = gx + col * (tw + gx);
                t.y = y0 + row * (th + 50);
            });
        }
        onResize() {
            this.layout();
        }
        ballPos(t, i) {
            return [t.x + this.tw / 2, t.y + this.th - 5 - this.br - i * this.br * 2];
        }
        tubeAt(x, y) {
            return this.tubes.findIndex((t) => x > t.x - 8 && x < t.x + this.tw + 8 && y > t.y - this.br * 3 && y < t.y + this.th + 10);
        }
        complete(t) {
            return t.balls.length === CAP && t.balls.every((v) => v === t.balls[0]);
        }
        onDown(x, y) {
            if (this.state !== 'play' || this.flying.length) return;
            const i = this.tubeAt(x, y);
            if (i < 0) { this.sel = null; return; }
            const t = this.tubes[i];
            if (this.sel == null) {
                if (!t.balls.length || this.complete(t)) { BG.sfx('bad'); return; }
                this.sel = i;
                BG.sfx('tap');
                BG.haptic(8);
                return;
            }
            if (this.sel === i) { this.sel = null; BG.sfx('drop'); return; }
            const A = this.tubes[this.sel], B = t;
            const top = A.balls[A.balls.length - 1];
            if (B.balls.length >= CAP || (B.balls.length && B.balls[B.balls.length - 1] !== top)) {
                BG.sfx('bad');
                BG.haptic(30);
                if (B.balls.length && this.tubes[i].balls.length && !this.complete(B)) { this.sel = i; return; }
                this.sel = null;
                return;
            }
            let run = 0;
            for (let k = A.balls.length - 1; k >= 0 && A.balls[k] === top; k--) run++;
            const cnt = Math.min(run, CAP - B.balls.length);
            this.history.push(this.tubes.map((tb) => tb.balls.slice()));
            for (let k = 0; k < cnt; k++) {
                const fromI = A.balls.length - 1;
                const [fx, fy] = this.ballPos(A, fromI);
                A.balls.pop();
                B.balls.push(top);
                const [tx, ty] = this.ballPos(B, B.balls.length - 1);
                this.flying.push({ c: top, fx, fy: A.y - this.br * 1.5, sx: fx, sy: fy, tx, ty, t: -k * 0.06, B, idx: B.balls.length - 1 });
            }
            this.sel = null;
            this.moves++;
            this.$mv.textContent = this.moves;
            BG.sfx('swap');
        }
        undo() {
            const h = this.history.pop();
            if (!h || this.flying.length) { BG.sfx('bad'); return; }
            h.forEach((b, i) => (this.tubes[i].balls = b));
            this.tubes.forEach((t) => (t.done = this.complete(t)));
            this.sel = null;
            BG.sfx('whoosh');
        }
        landed(f) {
            const B = f.B;
            BG.sfx('drop', 3);
            if (this.complete(B) && !B.done) {
                B.done = true;
                const [x, y] = this.ballPos(B, CAP - 1);
                this.particles.emit(x, y - 10, { count: 26, colors: [COLORS[B.balls[0]], '#fff'], shape: 'star', speed: [60, 220], size: [3, 6], life: [0.5, 0.9], gravity: 200 });
                BG.sfx('magic');
                BG.haptic(30);
            }
            if (this.tubes.every((t) => t.balls.length === 0 || this.complete(t))) this.win();
        }
        win() {
            this.state = 'won';
            if (this.n >= this.prog.unlocked && this.n < LEVELS) this.prog.unlocked = this.n + 1;
            BG.store.set('ballsort', this.prog);
            BG.store.set('best.ballsort', Math.max(BG.best('ballsort'), this.n));
            BG.sfx('win');
            this.particles.emit(this.w / 2, this.h * 0.4, { count: 70, colors: COLORS, shape: 'square', speed: [120, 400], size: [3, 7], life: [0.8, 1.4], gravity: 350 });
            this.after(1.1, () => this.panel({
                badge: 'HARİKA',
                title: `Bölüm ${this.n} Tamam!`,
                stats: [{ label: 'Hamle', value: this.moves, hl: true }, { label: 'Bölüm', value: this.n }],
                buttons: [
                    { label: 'Sonraki Bölüm', icon: 'next', kind: 'primary', action: () => this.startLevel(Math.min(LEVELS, this.n + 1)) },
                    { label: 'Ana Menü', icon: 'home', kind: 'ghost', action: () => this.exit() },
                ],
            }));
        }

        update(dt) {
            for (let i = this.flying.length - 1; i >= 0; i--) {
                const f = this.flying[i];
                f.t += dt * 3.2;
                if (f.t >= 1) {
                    this.flying.splice(i, 1);
                    this.landed(f);
                }
            }
        }
        ballSprite(c) {
            this.bs = this.bs || {};
            const key = c + ':' + this.br.toFixed(1);
            if (!this.bs[key]) {
                const R = this.br, S = R * 2 + 4;
                this.bs[key] = BG.sprite(S, S, this.dpr, (x) => {
                    x.translate(S / 2, S / 2);
                    const g = x.createRadialGradient(-R * 0.35, -R * 0.4, R * 0.1, 0, 0, R);
                    g.addColorStop(0, BG.shade(COLORS[c], 0.6));
                    g.addColorStop(0.5, COLORS[c]);
                    g.addColorStop(1, BG.shade(COLORS[c], -0.35));
                    x.fillStyle = g;
                    x.beginPath();
                    x.arc(0, 0, R - 0.5, 0, Math.PI * 2);
                    x.fill();
                    x.fillStyle = 'rgba(255,255,255,0.7)';
                    x.beginPath();
                    x.ellipse(-R * 0.32, -R * 0.38, R * 0.3, R * 0.16, -0.6, 0, Math.PI * 2);
                    x.fill();
                });
            }
            return this.bs[key];
        }
        render(ctx) {
            this.drawLayer(ctx, 'bg', (c) => this.fillBg(c, '#203A6E', '#14244A', '#0A1228'));
            if (!this.tubes) return;
            const R = this.br, S = R * 2 + 4;
            const flyingIdx = new Set(this.flying.map((f) => f.B));
            this.tubes.forEach((t, ti) => {
                const lift = this.sel === ti ? 1 : 0;
                // tüp
                BG.roundRect(ctx, t.x, t.y, this.tw, this.th, this.tw / 2);
                ctx.fillStyle = t.done ? 'rgba(255,214,90,0.16)' : 'rgba(255,255,255,0.08)';
                ctx.fill();
                ctx.strokeStyle = t.done ? 'rgba(255,214,90,0.8)' : 'rgba(255,255,255,0.45)';
                ctx.lineWidth = 2.5;
                ctx.stroke();
                ctx.fillStyle = 'rgba(255,255,255,0.15)';
                ctx.fillRect(t.x + 4, t.y + 10, 3, this.th - 24);
                // toplar
                t.balls.forEach((c, i) => {
                    if (flyingIdx.has(t) && this.flying.some((f) => f.B === t && f.idx === i)) return;
                    let [x, y] = this.ballPos(t, i);
                    if (lift && i === t.balls.length - 1) y = t.y - R * 1.6 + Math.sin(this.time * 6) * 2;
                    ctx.drawImage(this.ballSprite(c), x - S / 2, y - S / 2, S, S);
                });
            });
            // uçan toplar (yay çizerek)
            for (const f of this.flying) {
                if (f.t < 0) {
                    ctx.drawImage(this.ballSprite(f.c), f.sx - S / 2, f.sy - S / 2, S, S);
                    continue;
                }
                const k = BG.ease.inOutQuad(Math.min(1, f.t));
                const topY = Math.min(f.fy, f.B.y - R * 1.6) - 20;
                let x, y;
                if (k < 0.25) { const q = k / 0.25; x = f.sx; y = BG.lerp(f.sy, topY, q); }
                else if (k < 0.7) { const q = (k - 0.25) / 0.45; x = BG.lerp(f.sx, f.tx, q); y = topY - Math.sin(q * Math.PI) * 18; }
                else { const q = (k - 0.7) / 0.3; x = f.tx; y = BG.lerp(topY, f.ty, BG.ease.inQuad(q)); }
                ctx.drawImage(this.ballSprite(f.c), x - S / 2, y - S / 2, S, S);
            }
            this.particles.draw(ctx);
        }
        canPause() {
            return this.state === 'play';
        }
    }

    BG.register('ballsort', BallSort);
    BallSort.makeLevel = makeLevel;
})();
