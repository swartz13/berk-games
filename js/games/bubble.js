/**
 * Balon Patlat — altıgen ızgara, duvardan seken nişan, 3+ eşleşme, düşen balonlar, 60 bölüm ve yıldızlar.
 */
(function () {
    'use strict';
    const COLS = 11, LEVELS = 60;
    const COLORS = ['#FF3B5C', '#2D96FF', '#FFD23F', '#34C94A', '#A64DFF', '#FF8A1C'];
    const PATTERNS = [
        (r, c) => true,
        (r, c, C) => Math.abs(c - (C - 1) / 2) <= r * 0.7 + 1,
        (r, c) => (r + c) % 3 !== 0,
        (r, c, C) => c < 3 || c > C - 4 || r < 2,
        (r, c, C) => Math.abs(c - (C - 1) / 2) >= r * 0.6,
        (r, c) => r % 3 !== 2,
        (r, c, C) => (Math.floor(c / 2) + Math.floor(r / 2)) % 2 === 0 || r < 1,
        (r, c, C, R) => Math.abs(c - (C - 1) / 2) + Math.abs(r - (R - 1) / 2) * 1.3 < C / 2,
    ];
    function rng(seed) {
        let s = seed >>> 0;
        return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
    }
    function makeLevel(n) {
        const r = rng(n * 104729 + 7);
        const rows = Math.min(10, 4 + Math.floor(n / 6));
        const ncol = Math.min(6, 3 + Math.floor((n - 1) / 8));
        const pat = PATTERNS[(n - 1) % PATTERNS.length];
        const grid = [];
        let count = 0;
        for (let row = 0; row < rows; row++) {
            const len = row % 2 ? COLS - 1 : COLS;
            const line = [];
            for (let c = 0; c < len; c++) {
                if (!pat(row, c, len, rows)) { line.push(-1); continue; }
                // aynı renk kümeleri oluşsun diye komşudan renk kopyala
                let col = Math.floor(r() * ncol);
                if (c > 0 && line[c - 1] >= 0 && r() < 0.45) col = line[c - 1];
                else if (row > 0 && grid[row - 1][Math.min(c, grid[row - 1].length - 1)] >= 0 && r() < 0.35) col = grid[row - 1][Math.min(c, grid[row - 1].length - 1)];
                line.push(col);
                count++;
            }
            grid.push(line);
        }
        return { grid, shots: Math.ceil(count / 2.1) + 6, colors: ncol };
    }

    class Bubble extends BG.Game {
        constructor(host, meta) {
            super(host, meta);
            this.hudEl = this.hud(`<div class="g-pill"><small>Bölüm</small><b class="lv">1</b></div><div class="g-pill"><small>Atış</small><b class="sh">0</b></div><div class="g-pill"><small>Skor</small><b class="sc">0</b></div>`);
            this.$lv = this.hudEl.querySelector('.lv');
            this.$sh = this.hudEl.querySelector('.sh');
            this.$sc = this.hudEl.querySelector('.sc');
            this.prog = BG.store.get('bubble', { unlocked: 1, stars: {} });
            this.state = 'menu';
            this.showLevels();
        }
        showLevels() {
            this.state = 'menu';
            this.levelSelect({ title: 'Balon Patlat', subtitle: 'Tüm balonları patlat!', count: LEVELS, unlocked: this.prog.unlocked, stars: this.prog.stars, onPick: (n) => this.startLevel(n) });
        }
        restart() {
            this.startLevel(this.n || 1);
        }
        onResize() {
            this.R = Math.floor((this.w - 8) / (COLS * 2));
            this.rowH = this.R * Math.sqrt(3);
            this.bx = Math.round((this.w - this.R * 2 * COLS) / 2);
            this.y0 = BG.insets.top + 118;
            this.sx = this.w / 2;
            this.sy = this.h - 96 - BG.insets.bottom;
            this.maxRows = Math.floor((this.sy - this.R * 3 - this.y0) / this.rowH);
            this.sprites = {};
        }
        startLevel(n) {
            this.closePanel();
            this.n = n;
            const L = makeLevel(n);
            this.grid = [];
            for (let r = 0; r < this.maxRows + 2; r++) {
                const len = r % 2 ? COLS - 1 : COLS;
                this.grid.push(r < L.grid.length ? L.grid[r].slice() : new Array(len).fill(-1));
            }
            this.shots = L.shots;
            this.maxShots = L.shots;
            this.score = 0;
            this.colorsN = L.colors;
            this.cur = this.randColor();
            this.next = this.randColor();
            this.shot = null;
            this.pops = [];
            this.falls = [];
            this.aim = null;
            this.state = 'play';
            this.particles.clear();
            this.$lv.textContent = n;
            this.updateHud();
        }
        updateHud() {
            this.$sh.textContent = this.shots;
            this.$sc.textContent = BG.fmt(this.score);
        }
        present() {
            const s = new Set();
            for (const row of this.grid) for (const v of row) if (v >= 0) s.add(v);
            return [...s];
        }
        randColor() {
            const p = this.present ? this.present() : [];
            return p.length ? BG.pick(p) : BG.randInt(0, this.colorsN - 1);
        }
        pos(r, c) {
            return [this.bx + this.R + c * 2 * this.R + (r % 2 ? this.R : 0), this.y0 + this.R + r * this.rowH];
        }
        neighbors(r, c) {
            const d = r % 2 ? [[0, -1], [0, 1], [-1, 0], [-1, 1], [1, 0], [1, 1]] : [[0, -1], [0, 1], [-1, -1], [-1, 0], [1, -1], [1, 0]];
            const out = [];
            for (const [dr, dc] of d) {
                const rr = r + dr, cc = c + dc;
                if (rr >= 0 && rr < this.grid.length && cc >= 0 && cc < this.grid[rr].length) out.push([rr, cc]);
            }
            return out;
        }

        // ------------------------------------------------------------ nişan
        setAim(x, y) {
            const dx = x - this.sx, dy = y - this.sy;
            if (dy > -20) { this.aim = null; return; }
            let a = Math.atan2(dy, dx);
            a = BG.clamp(a, -Math.PI + 0.12, -0.12);
            this.aim = a;
        }
        onDown(x, y) {
            if (this.state !== 'play' || this.shot) return;
            if (Math.hypot(x - this.sx - 60, y - this.sy) < 34) { this.swap(); return; }
            this.setAim(x, y);
        }
        onMove(x, y) {
            if (this.state !== 'play' || this.shot) return;
            this.setAim(x, y);
        }
        onUp(x, y) {
            if (this.state !== 'play' || this.shot || this.aim == null) return;
            this.fire();
        }
        swap() {
            [this.cur, this.next] = [this.next, this.cur];
            BG.sfx('swap');
        }
        trace(a, maxLen = 2000) {
            // nişan çizgisi: duvardan sekip ilk çarpmaya kadar
            const pts = [[this.sx, this.sy]];
            let x = this.sx, y = this.sy, vx = Math.cos(a), vy = Math.sin(a);
            const R = this.R, L = this.bx + R, Rr = this.bx + COLS * 2 * R - R;
            let len = 0;
            while (len < maxLen) {
                x += vx * 4; y += vy * 4; len += 4;
                if (x < L) { x = L; vx = -vx; pts.push([x, y]); }
                if (x > Rr) { x = Rr; vx = -vx; pts.push([x, y]); }
                if (y < this.y0 + R || this.hitTest(x, y)) break;
            }
            pts.push([x, y]);
            return pts;
        }
        hitTest(x, y) {
            const R = this.R;
            const r0 = Math.max(0, Math.floor((y - this.y0) / this.rowH) - 1);
            for (let r = r0; r <= r0 + 2 && r < this.grid.length; r++) {
                for (let c = 0; c < this.grid[r].length; c++) {
                    if (this.grid[r][c] < 0) continue;
                    const [px, py] = this.pos(r, c);
                    if (Math.hypot(px - x, py - y) < R * 1.7) return true;
                }
            }
            return false;
        }
        fire() {
            if (this.shots <= 0) return;
            this.shots--;
            this.updateHud();
            const sp = 1400;
            this.shot = { x: this.sx, y: this.sy, vx: Math.cos(this.aim) * sp, vy: Math.sin(this.aim) * sp, c: this.cur };
            this.cur = this.next;
            this.next = this.randColor();
            this.aim = null;
            BG.sfx('whoosh');
        }
        snap(s) {
            // en yakın boş hücre
            let best = null, bd = Infinity;
            const rGuess = Math.round((s.y - this.y0 - this.R) / this.rowH);
            for (let r = Math.max(0, rGuess - 1); r <= Math.min(this.grid.length - 1, rGuess + 1); r++) {
                for (let c = 0; c < this.grid[r].length; c++) {
                    if (this.grid[r][c] >= 0) continue;
                    const supported = r === 0 || this.neighbors(r, c).some(([rr, cc]) => this.grid[rr][cc] >= 0);
                    if (!supported) continue;
                    const [px, py] = this.pos(r, c);
                    const d = Math.hypot(px - s.x, py - s.y);
                    if (d < bd) { bd = d; best = [r, c]; }
                }
            }
            if (!best) best = [0, BG.clamp(Math.round((s.x - this.bx - this.R) / (2 * this.R)), 0, COLS - 1)];
            const [r, c] = best;
            this.grid[r][c] = s.c;
            this.land = { r, c, t: 0 };
            BG.sfx('drop', 4);
            this.resolve(r, c);
        }
        resolve(r, c) {
            const color = this.grid[r][c];
            const seen = new Set([r * 100 + c]);
            const q = [[r, c]], group = [];
            while (q.length) {
                const [a, b] = q.pop();
                group.push([a, b]);
                for (const [rr, cc] of this.neighbors(a, b)) {
                    const k = rr * 100 + cc;
                    if (!seen.has(k) && this.grid[rr][cc] === color) { seen.add(k); q.push([rr, cc]); }
                }
            }
            if (group.length >= 3) {
                group.forEach(([a, b], i) => {
                    const [x, y] = this.pos(a, b);
                    this.pops.push({ x, y, c: this.grid[a][b], t: -i * 0.03 });
                    this.grid[a][b] = -1;
                });
                this.score += group.length * 10;
                BG.sfx('pop', Math.min(12, 3 + group.length));
                BG.haptic(20);
                // tavana bağlı olmayanlar düşer
                const keep = new Set();
                const st = [];
                for (let cc = 0; cc < this.grid[0].length; cc++) if (this.grid[0][cc] >= 0) { keep.add(cc); st.push([0, cc]); }
                while (st.length) {
                    const [a, b] = st.pop();
                    for (const [rr, cc] of this.neighbors(a, b)) {
                        const k = rr * 100 + cc;
                        if (!keep.has(k) && this.grid[rr][cc] >= 0) { keep.add(k); st.push([rr, cc]); }
                    }
                }
                let dropped = 0;
                for (let a = 0; a < this.grid.length; a++) for (let b = 0; b < this.grid[a].length; b++) {
                    if (this.grid[a][b] < 0 || keep.has(a * 100 + b)) continue;
                    const [x, y] = this.pos(a, b);
                    this.falls.push({ x, y, vx: BG.rand(-60, 60), vy: BG.rand(-120, 0), c: this.grid[a][b] });
                    this.grid[a][b] = -1;
                    dropped++;
                }
                if (dropped) {
                    this.score += dropped * 20;
                    this.texts.add(this.w / 2, this.h * 0.5, `+${dropped * 20}`, { color: '#FFE27A', size: 26 });
                    BG.sfx('coin');
                }
                if (group.length + dropped >= 8) {
                    this.texts.add(this.w / 2, this.h * 0.45, BG.pick(['Harika!', 'Süper!', 'Muhteşem!']), { color: '#fff', size: 34, life: 1.1 });
                }
            }
            this.updateHud();
            // durum
            const remaining = this.grid.some((row) => row.some((v) => v >= 0));
            if (!remaining) return this.win();
            const low = this.grid.some((row, ri) => ri >= this.maxRows && row.some((v) => v >= 0));
            if (low || this.shots <= 0) return this.lose();
            if (!this.present().includes(this.cur)) this.cur = this.randColor();
            if (!this.present().includes(this.next)) this.next = this.randColor();
        }
        win() {
            this.state = 'won';
            const ratio = this.shots / this.maxShots;
            const stars = ratio >= 0.4 ? 3 : ratio >= 0.2 ? 2 : 1;
            this.score += this.shots * 50;
            const prev = this.prog.stars[this.n] || 0;
            this.prog.stars[this.n] = Math.max(prev, stars);
            if (this.n >= this.prog.unlocked && this.n < LEVELS) this.prog.unlocked = this.n + 1;
            BG.store.set('bubble', this.prog);
            let total = 0;
            for (const k in this.prog.stars) total += this.prog.stars[k];
            BG.store.set('best.bubble', total);
            BG.sfx('win');
            this.particles.emit(this.w / 2, this.h * 0.35, { count: 80, colors: COLORS, shape: 'circle', speed: [120, 420], size: [3, 8], life: [0.8, 1.5], gravity: 350 });
            this.after(1.2, () => this.panel({
                badge: 'TEBRİKLER',
                title: `Bölüm ${this.n} Tamam!`,
                stars,
                stats: [{ label: 'Skor', value: BG.fmt(this.score), hl: true }, { label: 'Kalan Atış', value: this.shots }],
                buttons: [
                    { label: 'Sonraki Bölüm', icon: 'next', kind: 'primary', action: () => this.startLevel(Math.min(LEVELS, this.n + 1)) },
                    { label: 'Bölümler', icon: 'map', kind: 'secondary', action: () => this.showLevels() },
                    { label: 'Ana Menü', icon: 'home', kind: 'ghost', action: () => this.exit() },
                ],
            }));
        }
        lose() {
            this.state = 'lost';
            BG.sfx('lose');
            this.after(0.8, () => this.panel({
                title: 'Atışlar Bitti',
                subtitle: 'Biraz kaldı, tekrar dene!',
                buttons: [
                    { label: 'Tekrar Dene', icon: 'restart', kind: 'primary', action: () => this.startLevel(this.n) },
                    { label: 'Bölümler', icon: 'map', kind: 'secondary', action: () => this.showLevels() },
                    { label: 'Ana Menü', icon: 'home', kind: 'ghost', action: () => this.exit() },
                ],
            }));
        }

        update(dt) {
            if (!this.grid) return;
            const s = this.shot;
            if (s) {
                const R = this.R, L = this.bx + R, Rr = this.bx + COLS * 2 * R - R;
                const steps = 6;
                for (let i = 0; i < steps && this.shot; i++) {
                    s.x += (s.vx * dt) / steps;
                    s.y += (s.vy * dt) / steps;
                    if (s.x < L) { s.x = L; s.vx = Math.abs(s.vx); BG.sfx('hit', 1); }
                    if (s.x > Rr) { s.x = Rr; s.vx = -Math.abs(s.vx); BG.sfx('hit', 1); }
                    if (s.y <= this.y0 + R || this.hitTest(s.x, s.y)) {
                        this.shot = null;
                        this.snap(s);
                    }
                }
            }
            for (let i = this.pops.length - 1; i >= 0; i--) {
                const p = this.pops[i];
                const before = p.t;
                p.t += dt;
                if (before < 0 && p.t >= 0) this.particles.emit(p.x, p.y, { count: 8, colors: [COLORS[p.c], '#fff'], speed: [60, 200], size: [2, 5], life: [0.3, 0.6], gravity: 300 });
                if (p.t > 0.2) this.pops.splice(i, 1);
            }
            for (let i = this.falls.length - 1; i >= 0; i--) {
                const f = this.falls[i];
                f.vy += 1400 * dt;
                f.x += f.vx * dt;
                f.y += f.vy * dt;
                if (f.y > this.h + 40) this.falls.splice(i, 1);
            }
            if (this.land) { this.land.t += dt; if (this.land.t > 0.25) this.land = null; }
        }
        sprite(c) {
            const key = c + ':' + this.R;
            if (!this.sprites[key]) {
                const R = this.R, S = R * 2 + 2;
                this.sprites[key] = BG.sprite(S, S, this.dpr, (x) => {
                    x.translate(S / 2, S / 2);
                    const g = x.createRadialGradient(-R * 0.35, -R * 0.4, R * 0.1, 0, 0, R);
                    g.addColorStop(0, BG.shade(COLORS[c], 0.65));
                    g.addColorStop(0.45, COLORS[c]);
                    g.addColorStop(1, BG.shade(COLORS[c], -0.4));
                    x.fillStyle = g;
                    x.beginPath();
                    x.arc(0, 0, R - 0.6, 0, Math.PI * 2);
                    x.fill();
                    x.fillStyle = 'rgba(255,255,255,0.75)';
                    x.beginPath();
                    x.ellipse(-R * 0.3, -R * 0.38, R * 0.32, R * 0.17, -0.6, 0, Math.PI * 2);
                    x.fill();
                });
            }
            return this.sprites[key];
        }
        drawBubble(ctx, c, x, y, s = 1) {
            const img = this.sprite(c), S = (img.width / this.dpr) * s;
            ctx.drawImage(img, x - S / 2, y - S / 2, S, S);
        }
        render(ctx) {
            this.drawLayer(ctx, 'bg', (c) => {
                this.fillBg(c, '#3A1C71', '#2A1458', '#160A33');
                c.fillStyle = 'rgba(255,255,255,0.06)';
                c.fillRect(this.bx, this.y0, COLS * 2 * this.R, 2);
                c.strokeStyle = 'rgba(255,90,140,0.35)';
                c.setLineDash([6, 6]);
                c.beginPath();
                const ly = this.y0 + this.maxRows * this.rowH + this.R * 0.2;
                c.moveTo(this.bx, ly);
                c.lineTo(this.bx + COLS * 2 * this.R, ly);
                c.stroke();
                c.setLineDash([]);
            });
            if (!this.grid) return;
            for (let r = 0; r < this.grid.length; r++) for (let c = 0; c < this.grid[r].length; c++) {
                const v = this.grid[r][c];
                if (v < 0) continue;
                const [x, y] = this.pos(r, c);
                const s = this.land && this.land.r === r && this.land.c === c ? 1 + Math.sin((this.land.t / 0.25) * Math.PI) * 0.15 : 1;
                this.drawBubble(ctx, v, x, y, s);
            }
            for (const p of this.pops) if (p.t < 0.2) this.drawBubble(ctx, p.c, p.x, p.y, p.t < 0 ? 1 : 1 + p.t * 2);
            for (const f of this.falls) this.drawBubble(ctx, f.c, f.x, f.y);
            // nişan
            if (this.aim != null && this.state === 'play') {
                const pts = this.trace(this.aim);
                ctx.fillStyle = BG.rgba(COLORS[this.cur], 0.9);
                let acc = 0;
                for (let i = 1; i < pts.length; i++) {
                    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
                    const L = Math.hypot(x1 - x0, y1 - y0);
                    for (let d = (12 - (acc % 12)) % 12; d < L; d += 12) {
                        const k = d / L;
                        ctx.beginPath();
                        ctx.arc(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, 3, 0, Math.PI * 2);
                        ctx.fill();
                    }
                    acc += L;
                }
            }
            if (this.shot) this.drawBubble(ctx, this.shot.c, this.shot.x, this.shot.y);
            // atıcı
            if (this.state === 'play' || this.state === 'won' || this.state === 'lost') {
                ctx.fillStyle = 'rgba(255,255,255,0.1)';
                ctx.beginPath();
                ctx.arc(this.sx, this.sy, this.R * 1.8, 0, Math.PI * 2);
                ctx.fill();
                if (!this.shot) this.drawBubble(ctx, this.cur, this.sx, this.sy, 1.15);
                this.drawBubble(ctx, this.next, this.sx + 60, this.sy + 6, 0.8);
                ctx.font = '600 11px Fredoka, sans-serif';
                ctx.textAlign = 'center';
                ctx.fillStyle = 'rgba(255,255,255,0.6)';
                ctx.fillText('değiştir', this.sx + 60, this.sy + 34);
                if (this.n === 1 && this.shots === this.maxShots && this.aim == null) {
                    ctx.font = '600 15px Fredoka, sans-serif';
                    ctx.fillStyle = 'rgba(255,255,255,0.85)';
                    ctx.fillText('Nişan almak için parmağını sürükle, bırakınca atar', this.w / 2, this.sy - 60);
                }
            }
            this.particles.draw(ctx);
            this.texts.draw(ctx);
        }
        canPause() {
            return this.state === 'play';
        }
    }

    BG.register('bubble', Bubble);
})();
