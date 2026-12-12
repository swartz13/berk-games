/**
 * Mayın Tarlası — 3 zorluk, ilk dokunuş güvenli, uzun bas = bayrak, bayrak modu, sayıya dokununca hızlı açma.
 */
(function () {
    'use strict';
    const LEVELS = {
        easy: { name: 'Kolay', cols: 8, rows: 10, mines: 10 },
        normal: { name: 'Orta', cols: 10, rows: 14, mines: 22 },
        hard: { name: 'Zor', cols: 12, rows: 18, mines: 40 },
    };
    const NUM_COLORS = ['', '#1976D2', '#388E3C', '#D32F2F', '#7B1FA2', '#FF8F00', '#0097A7', '#424242', '#9E9E9E'];

    class Mines extends BG.Game {
        constructor(host, meta) {
            super(host, meta);
            this.hudEl = this.hud(`<div class="g-pill"><small>Mayın</small><b class="mn">0</b></div><div class="g-pill"><small>Süre</small><b class="tm">0</b></div>`);
            this.$mn = this.hudEl.querySelector('.mn');
            this.$tm = this.hudEl.querySelector('.tm');
            const ctl = BG.el('div', 'tt-ctl');
            ctl.innerHTML = `<button class="mn-mode" style="width:auto;padding:0 20px;display:flex;gap:8px;align-items:center"><span class="ic">⛏️</span><span class="lb">Kazma</span></button>`;
            this.$mode = ctl.querySelector('.mn-mode');
            BG.tap(this.$mode, () => this.toggleMode());
            this.ui.appendChild(ctl);
            this.state = 'menu';
            this.showMenu();
        }
        toggleMode() {
            this.flagMode = !this.flagMode;
            this.$mode.querySelector('.ic').textContent = this.flagMode ? '🚩' : '⛏️';
            this.$mode.querySelector('.lb').textContent = this.flagMode ? 'Bayrak' : 'Kazma';
            this.$mode.style.background = this.flagMode ? 'rgba(255,80,80,0.35)' : '';
            BG.sfx('tap');
        }
        showMenu() {
            const t = (k) => { const v = BG.store.get('mines.time.' + k, 0); return v ? ` · en iyi ${v} sn` : ''; };
            this.panel({
                title: 'Mayın Tarlası',
                subtitle: 'Tüm güvenli kareleri aç. Uzun basarak bayrak koy.',
                buttons: [
                    { label: 'Kolay (8×10)' + t('easy'), kind: 'primary', action: () => this.start('easy') },
                    { label: 'Orta (10×14)' + t('normal'), kind: 'secondary', action: () => this.start('normal') },
                    { label: 'Zor (12×18)' + t('hard'), kind: 'secondary', action: () => this.start('hard') },
                    { label: 'Ana Menü', icon: 'home', kind: 'ghost', action: () => this.exit() },
                ],
            });
        }
        restart() {
            if (this.level) this.start(this.level);
            else this.showMenu();
        }
        start(level) {
            this.closePanel();
            this.level = level;
            const L = LEVELS[level];
            this.C = L.cols;
            this.R = L.rows;
            this.M = L.mines;
            this.cells = [];
            for (let r = 0; r < this.R; r++) for (let c = 0; c < this.C; c++) this.cells.push({ r, c, mine: false, n: 0, open: false, flag: false, anim: 0 });
            this.placed = false;
            this.state = 'play';
            this.timer = 0;
            this.flags = 0;
            this.opened = 0;
            this.boom = null;
            this.particles.clear();
            this.layout();
            this.updateHud();
        }
        layout() {
            if (!this.C) return;
            const top = BG.insets.top + 120, bottom = this.h - 90 - BG.insets.bottom;
            this.cs = Math.floor(Math.min((this.w - 16) / this.C, (bottom - top) / this.R, 46));
            this.bx = Math.round((this.w - this.cs * this.C) / 2);
            this.by = Math.round(top + (bottom - top - this.cs * this.R) / 2);
        }
        onResize() {
            this.layout();
        }
        cell(r, c) {
            if (r < 0 || c < 0 || r >= this.R || c >= this.C) return null;
            return this.cells[r * this.C + c];
        }
        around(cl) {
            const out = [];
            for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
                if (!dr && !dc) continue;
                const n = this.cell(cl.r + dr, cl.c + dc);
                if (n) out.push(n);
            }
            return out;
        }
        placeMines(safe) {
            const banned = new Set([safe, ...this.around(safe)]);
            const pool = this.cells.filter((c) => !banned.has(c));
            BG.shuffle(pool);
            for (let i = 0; i < this.M; i++) pool[i].mine = true;
            for (const c of this.cells) c.n = this.around(c).filter((x) => x.mine).length;
            this.placed = true;
        }
        updateHud() {
            this.$mn.textContent = this.M - this.flags;
            this.$tm.textContent = Math.floor(this.timer);
        }

        at(x, y) {
            const c = Math.floor((x - this.bx) / this.cs), r = Math.floor((y - this.by) / this.cs);
            return this.cell(r, c);
        }
        onDown(x, y) {
            if (this.state !== 'play') return;
            this.press = { x, y, t: 0, cell: this.at(x, y), done: false };
        }
        onMove(x, y) {
            if (this.press && Math.hypot(x - this.press.x, y - this.press.y) > 12) this.press = null;
        }
        onUp() {
            const p = this.press;
            this.press = null;
            if (!p || p.done || !p.cell || this.state !== 'play') return;
            if (this.flagMode && !p.cell.open) this.flag(p.cell);
            else this.reveal(p.cell);
        }
        flag(cl) {
            if (cl.open) return;
            cl.flag = !cl.flag;
            this.flags += cl.flag ? 1 : -1;
            cl.anim = 1;
            BG.sfx(cl.flag ? 'pop' : 'tap', 6);
            BG.haptic(25);
            this.updateHud();
        }
        reveal(cl) {
            if (cl.flag) return;
            if (!this.placed) this.placeMines(cl);
            if (cl.open) {
                // hızlı açma: bayrak sayısı tutuyorsa komşuları aç
                const nb = this.around(cl);
                if (cl.n > 0 && nb.filter((x) => x.flag).length === cl.n) {
                    let any = false;
                    for (const x of nb) if (!x.open && !x.flag) { any = true; this.open(x); }
                    if (any) BG.sfx('pop', 4);
                }
                this.check();
                return;
            }
            this.open(cl);
            BG.sfx('pop', Math.min(10, 2 + cl.n));
            BG.haptic(8);
            this.check();
        }
        open(cl) {
            if (cl.open || cl.flag || this.state !== 'play') return;
            if (cl.mine) { this.lose(cl); return; }
            const stack = [cl];
            let wave = 0;
            while (stack.length) {
                const x = stack.shift();
                if (x.open || x.flag) continue;
                x.open = true;
                x.anim = -wave * 0.012;
                wave++;
                this.opened++;
                if (x.n === 0) for (const y of this.around(x)) if (!y.open && !y.mine) stack.push(y);
            }
        }
        check() {
            if (this.state === 'play' && this.opened === this.C * this.R - this.M) this.win();
        }
        win() {
            this.state = 'won';
            const t = Math.max(1, Math.floor(this.timer));
            const key = 'mines.time.' + this.level, best = BG.store.get(key, 0);
            const isBest = !best || t < best;
            if (isBest) BG.store.set(key, t);
            BG.store.set('best.mines', BG.store.get('best.mines', 0) + 1);
            for (const c of this.cells) if (c.mine && !c.flag) { c.flag = true; c.anim = 1; }
            BG.sfx('win');
            BG.haptic(60);
            this.particles.emit(this.w / 2, this.h / 2, { count: 70, colors: ['#FFD23F', '#3DDC84', '#26C6FF', '#FF4F8B', '#fff'], shape: 'square', speed: [120, 420], size: [3, 7], life: [0.7, 1.4], gravity: 350 });
            this.after(1.2, () => this.panel({
                badge: isBest ? 'YENİ REKOR!' : 'TEBRİKLER',
                title: 'Tarlayı Temizledin!',
                subtitle: LEVELS[this.level].name,
                stats: [{ label: 'Süre', value: t + ' sn', hl: true }, { label: 'En İyi', value: BG.store.get(key, t) + ' sn' }],
                buttons: [
                    { label: 'Tekrar Oyna', icon: 'restart', kind: 'primary', action: () => this.start(this.level) },
                    { label: 'Zorluk Seç', kind: 'secondary', action: () => { this.closePanel(); this.showMenu(); } },
                    { label: 'Ana Menü', icon: 'home', kind: 'ghost', action: () => this.exit() },
                ],
            }));
        }
        lose(cl) {
            this.state = 'lost';
            this.boom = cl;
            cl.open = true;
            BG.sfx('boom');
            BG.haptic(200);
            this.shake(10, 0.5);
            const [x, y] = this.cc(cl);
            this.particles.emit(x, y, { count: 40, colors: ['#FFD23F', '#FF7A1A', '#FF2D2D', '#fff'], speed: [100, 420], size: [2, 6], life: [0.5, 1.1], gravity: 200, shape: 'spark', glow: true });
            const mines = this.cells.filter((c) => c.mine && c !== cl && !c.flag);
            mines.forEach((m, i) => this.after(0.15 + i * 0.05, () => { m.open = true; m.anim = 0.01; BG.sfx('smallboom'); }));
            this.after(1 + mines.length * 0.05, () => this.panel({
                title: 'Kaboom!',
                subtitle: 'Bir mayına bastın.',
                buttons: [
                    { label: 'Tekrar Dene', icon: 'restart', kind: 'primary', action: () => this.start(this.level) },
                    { label: 'Zorluk Seç', kind: 'secondary', action: () => { this.closePanel(); this.showMenu(); } },
                    { label: 'Ana Menü', icon: 'home', kind: 'ghost', action: () => this.exit() },
                ],
            }));
        }
        cc(cl) {
            return [this.bx + (cl.c + 0.5) * this.cs, this.by + (cl.r + 0.5) * this.cs];
        }

        update(dt) {
            if (this.state === 'play' && this.placed) {
                const before = Math.floor(this.timer);
                this.timer += dt;
                if (Math.floor(this.timer) !== before) this.updateHud();
            }
            if (this.press && !this.press.done && this.state === 'play') {
                this.press.t += dt;
                if (this.press.t > 0.38 && this.press.cell && !this.press.cell.open) {
                    this.press.done = true;
                    this.flag(this.press.cell);
                }
            }
            if (this.cells) for (const c of this.cells) {
                if (c.anim < 0) c.anim += dt;
                else if (c.anim > 0) c.anim = Math.max(0, c.anim - dt * 4);
            }
        }

        render(ctx) {
            this.drawLayer(ctx, 'bg', (c) => this.fillBg(c, '#1E3A2A', '#132A1D', '#0A1A10'));
            if (!this.cells) return;
            const cs = this.cs;
            BG.roundRect(ctx, this.bx - 6, this.by - 6, cs * this.C + 12, cs * this.R + 12, 12);
            ctx.fillStyle = '#4A7A2A';
            ctx.fill();
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.font = `700 ${Math.round(cs * 0.58)}px Fredoka, sans-serif`;
            for (const cl of this.cells) {
                const x = this.bx + cl.c * cs, y = this.by + cl.r * cs;
                const odd = (cl.r + cl.c) % 2;
                if (cl.open && cl.anim >= 0) {
                    ctx.fillStyle = cl === this.boom ? '#FF5A5A' : odd ? '#E5C29F' : '#D7B899';
                    ctx.fillRect(x, y, cs, cs);
                    if (cl.mine) {
                        ctx.fillStyle = '#222';
                        ctx.beginPath();
                        ctx.arc(x + cs / 2, y + cs / 2, cs * 0.26, 0, Math.PI * 2);
                        ctx.fill();
                        ctx.fillStyle = 'rgba(255,255,255,0.6)';
                        ctx.beginPath();
                        ctx.arc(x + cs * 0.42, y + cs * 0.42, cs * 0.07, 0, Math.PI * 2);
                        ctx.fill();
                    } else if (cl.n) {
                        ctx.fillStyle = NUM_COLORS[cl.n];
                        ctx.fillText(cl.n, x + cs / 2, y + cs / 2 + 1);
                    }
                } else {
                    ctx.fillStyle = odd ? '#A9D751' : '#A2D149';
                    ctx.fillRect(x, y, cs, cs);
                    ctx.fillStyle = 'rgba(255,255,255,0.12)';
                    ctx.fillRect(x, y, cs, cs * 0.12);
                    if (cl.flag) {
                        const s = 1 + cl.anim * 0.4;
                        ctx.save();
                        ctx.translate(x + cs / 2, y + cs / 2);
                        ctx.scale(s, s);
                        ctx.fillStyle = '#5A3A1A';
                        ctx.fillRect(-cs * 0.05, -cs * 0.3, cs * 0.08, cs * 0.6);
                        ctx.fillStyle = '#F2392B';
                        ctx.beginPath();
                        ctx.moveTo(cs * 0.02, -cs * 0.3);
                        ctx.lineTo(cs * 0.3, -cs * 0.17);
                        ctx.lineTo(cs * 0.02, -cs * 0.04);
                        ctx.fill();
                        ctx.restore();
                    }
                }
            }
            // basılı tutma göstergesi
            if (this.press && !this.press.done && this.press.cell && !this.press.cell.open && this.press.t > 0.1) {
                const [x, y] = this.cc(this.press.cell);
                ctx.strokeStyle = '#fff';
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.arc(x, y, cs * 0.42, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, this.press.t / 0.38));
                ctx.stroke();
            }
            this.particles.draw(ctx);
        }
        canPause() {
            return this.state === 'play';
        }
    }

    BG.register('mines', Mines);
})();
