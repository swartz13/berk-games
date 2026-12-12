/**
 * Sudoku — tek çözümlü bulmaca üretici, 3 zorluk, not modu, ipucu, geri al, kaldığın yerden devam.
 */
(function () {
    'use strict';
    const LEVELS = { easy: { name: 'Kolay', clues: 44 }, normal: { name: 'Orta', clues: 35 }, hard: { name: 'Zor', clues: 28 } };

    // ---------------------------------------------------------------- üretici
    function solveCount(g, limit) {
        let count = 0;
        const rows = Array.from({ length: 9 }, () => new Set()), cols = Array.from({ length: 9 }, () => new Set()), boxes = Array.from({ length: 9 }, () => new Set());
        const empty = [];
        for (let i = 0; i < 81; i++) {
            const r = (i / 9) | 0, c = i % 9, b = ((r / 3) | 0) * 3 + ((c / 3) | 0), v = g[i];
            if (v) { rows[r].add(v); cols[c].add(v); boxes[b].add(v); } else empty.push(i);
        }
        const rec = (k) => {
            if (count >= limit) return;
            if (k === empty.length) { count++; return; }
            // en az seçenekli hücreyi seç
            let best = k, bestN = 10;
            for (let j = k; j < empty.length; j++) {
                const i = empty[j], r = (i / 9) | 0, c = i % 9, b = ((r / 3) | 0) * 3 + ((c / 3) | 0);
                let n = 0;
                for (let v = 1; v <= 9; v++) if (!rows[r].has(v) && !cols[c].has(v) && !boxes[b].has(v)) n++;
                if (n < bestN) { bestN = n; best = j; if (n <= 1) break; }
            }
            [empty[k], empty[best]] = [empty[best], empty[k]];
            const i = empty[k], r = (i / 9) | 0, c = i % 9, b = ((r / 3) | 0) * 3 + ((c / 3) | 0);
            for (let v = 1; v <= 9; v++) {
                if (rows[r].has(v) || cols[c].has(v) || boxes[b].has(v)) continue;
                rows[r].add(v); cols[c].add(v); boxes[b].add(v); g[i] = v;
                rec(k + 1);
                rows[r].delete(v); cols[c].delete(v); boxes[b].delete(v); g[i] = 0;
                if (count >= limit) break;
            }
            [empty[k], empty[best]] = [empty[best], empty[k]];
        };
        rec(0);
        return count;
    }
    function fullGrid() {
        const g = new Array(81).fill(0);
        const ok = (i, v) => {
            const r = (i / 9) | 0, c = i % 9;
            for (let k = 0; k < 9; k++) if (g[r * 9 + k] === v || g[k * 9 + c] === v) return false;
            const br = r - (r % 3), bc = c - (c % 3);
            for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) if (g[(br + a) * 9 + bc + b] === v) return false;
            return true;
        };
        const fill = (i) => {
            if (i === 81) return true;
            for (const v of BG.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9])) {
                if (ok(i, v)) { g[i] = v; if (fill(i + 1)) return true; g[i] = 0; }
            }
            return false;
        };
        fill(0);
        return g;
    }
    function makePuzzle(clues) {
        const sol = fullGrid();
        const puz = sol.slice();
        let filled = 81;
        for (const i of BG.shuffle([...Array(81).keys()])) {
            if (filled <= clues) break;
            const keep = puz[i];
            puz[i] = 0;
            if (solveCount(puz.slice(), 2) !== 1) puz[i] = keep;
            else filled--;
        }
        return { puz, sol };
    }

    class Sudoku extends BG.Game {
        constructor(host, meta) {
            super(host, meta);
            this.hudEl = this.hud(`<div class="g-pill"><small>Zorluk</small><b class="lv">-</b></div><div class="g-pill"><small>Hata</small><b class="er">0</b></div><div class="g-pill"><small>Süre</small><b class="tm">0:00</b></div>`);
            this.$lv = this.hudEl.querySelector('.lv');
            this.$er = this.hudEl.querySelector('.er');
            this.$tm = this.hudEl.querySelector('.tm');
            const pad = BG.el('div', 'sd-pad');
            pad.innerHTML = `<div class="sd-tools">
                <button data-t="undo">${BG.icon.undo}<span>Geri</span></button>
                <button data-t="erase"><b>⌫</b><span>Sil</span></button>
                <button data-t="note"><b>✎</b><span>Not</span></button>
                <button data-t="hint"><b>💡</b><span>İpucu <i class="hc">3</i></span></button>
            </div><div class="sd-nums">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button data-n="${n}">${n}<i></i></button>`).join('')}</div>`;
            this.ui.appendChild(pad);
            this.pad = pad;
            pad.querySelectorAll('[data-n]').forEach((b) => BG.tap(b, () => this.input(+b.dataset.n)));
            pad.querySelectorAll('[data-t]').forEach((b) => BG.tap(b, () => this.tool(b.dataset.t)));
            this.state = 'menu';
            this.showMenu();
        }
        showMenu() {
            const saved = BG.store.get('sudoku.save', null);
            const btns = [];
            if (saved && saved.cells) btns.push({ label: `Devam Et (${LEVELS[saved.level].name})`, icon: 'play', kind: 'primary', action: () => this.load(saved) });
            for (const k of ['easy', 'normal', 'hard']) btns.push({ label: LEVELS[k].name, kind: k === 'easy' && !btns.length ? 'primary' : 'secondary', action: () => this.newGame(k) });
            btns.push({ label: 'Ana Menü', icon: 'home', kind: 'ghost', action: () => this.exit() });
            this.panel({ title: 'Sudoku', subtitle: 'Her satır, sütun ve 3×3 kutuya 1-9 arası rakamları yerleştir.', buttons: btns });
        }
        restart() {
            this.showMenu();
        }
        newGame(level) {
            this.closePanel();
            const { puz, sol } = makePuzzle(LEVELS[level].clues);
            this.load({ level, cells: puz.map((v, i) => ({ v, given: !!v, notes: [], sol: sol[i] })), time: 0, errors: 0, hints: 3 });
        }
        load(st) {
            this.closePanel();
            this.level = st.level;
            this.cells = st.cells.map((c) => ({ ...c, notes: [...c.notes], bad: c.v && c.v !== c.sol }));
            this.time = st.time;
            this.errors = st.errors;
            this.hints = st.hints;
            this.history = [];
            this.sel = this.cells.findIndex((c) => !c.v);
            this.noteMode = false;
            this.state = 'play';
            this.$lv.textContent = LEVELS[this.level].name;
            this.refresh();
        }
        save() {
            if (this.state !== 'play') return;
            BG.store.set('sudoku.save', { level: this.level, cells: this.cells.map((c) => ({ v: c.v, given: c.given, notes: c.notes, sol: c.sol })), time: this.time, errors: this.errors, hints: this.hints });
        }
        refresh() {
            this.$er.textContent = this.errors;
            this.pad.querySelector('.hc').textContent = this.hints;
            this.pad.querySelector('[data-t=note]').classList.toggle('on', this.noteMode);
            const counts = new Array(10).fill(0);
            for (const c of this.cells) if (c.v && !c.bad) counts[c.v]++;
            this.pad.querySelectorAll('[data-n]').forEach((b) => {
                const n = +b.dataset.n;
                b.classList.toggle('done', counts[n] >= 9);
                b.querySelector('i').textContent = 9 - counts[n] > 0 ? 9 - counts[n] : '';
            });
        }
        peers(i) {
            const r = (i / 9) | 0, c = i % 9, br = r - (r % 3), bc = c - (c % 3);
            const s = new Set();
            for (let k = 0; k < 9; k++) { s.add(r * 9 + k); s.add(k * 9 + c); }
            for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) s.add((br + a) * 9 + bc + b);
            s.delete(i);
            return s;
        }
        input(n) {
            if (this.state !== 'play' || this.sel < 0) return;
            const c = this.cells[this.sel];
            if (c.given || (c.v && !c.bad)) { BG.sfx('bad'); return; }
            this.history.push({ i: this.sel, v: c.v, notes: [...c.notes], bad: c.bad });
            if (this.noteMode) {
                c.v = 0;
                c.bad = false;
                const k = c.notes.indexOf(n);
                if (k >= 0) c.notes.splice(k, 1); else c.notes.push(n);
                BG.sfx('tap');
            } else {
                c.v = n;
                c.notes = [];
                c.pop = 1;
                if (n !== c.sol) {
                    c.bad = true;
                    this.errors++;
                    BG.sfx('bad');
                    BG.haptic(60);
                    this.shake(3, 0.2);
                } else {
                    c.bad = false;
                    BG.sfx('pop', 5);
                    BG.haptic(10);
                    for (const p of this.peers(this.sel)) {
                        const k = this.cells[p].notes.indexOf(n);
                        if (k >= 0) this.cells[p].notes.splice(k, 1);
                    }
                    this.checkUnits(this.sel);
                }
            }
            this.refresh();
            this.save();
            this.checkWin();
        }
        checkUnits(i) {
            const r = (i / 9) | 0, c = i % 9, br = r - (r % 3), bc = c - (c % 3);
            const units = [[...Array(9)].map((_, k) => r * 9 + k), [...Array(9)].map((_, k) => k * 9 + c), [...Array(9)].map((_, k) => (br + ((k / 3) | 0)) * 9 + bc + (k % 3))];
            for (const u of units) {
                if (u.every((j) => this.cells[j].v && !this.cells[j].bad)) {
                    u.forEach((j, k) => { this.cells[j].glow = -k * 0.04; });
                    BG.sfx('magic');
                }
            }
        }
        tool(t) {
            if (this.state !== 'play') return;
            if (t === 'note') { this.noteMode = !this.noteMode; BG.sfx('tap'); }
            else if (t === 'erase') {
                const c = this.cells[this.sel];
                if (!c || c.given || (c.v && !c.bad)) return;
                this.history.push({ i: this.sel, v: c.v, notes: [...c.notes], bad: c.bad });
                c.v = 0; c.notes = []; c.bad = false;
                BG.sfx('tap');
            } else if (t === 'undo') {
                const h = this.history.pop();
                if (!h) { BG.sfx('bad'); return; }
                Object.assign(this.cells[h.i], { v: h.v, notes: h.notes, bad: h.bad });
                this.sel = h.i;
                BG.sfx('whoosh');
            } else if (t === 'hint') {
                if (this.hints <= 0) { BG.sfx('bad'); return; }
                let i = this.sel;
                if (i < 0 || this.cells[i].given || (this.cells[i].v && !this.cells[i].bad)) i = this.cells.findIndex((c) => !c.v || c.bad);
                if (i < 0) return;
                this.hints--;
                this.sel = i;
                const c = this.cells[i];
                c.v = c.sol; c.bad = false; c.notes = []; c.given = true; c.pop = 1; c.hinted = true;
                BG.sfx('power');
                this.checkUnits(i);
                this.checkWin();
            }
            this.refresh();
            this.save();
        }
        checkWin() {
            if (!this.cells.every((c) => c.v === c.sol)) return;
            this.state = 'won';
            BG.store.set('sudoku.save', null);
            const t = Math.floor(this.time);
            const key = 'sudoku.time.' + this.level, best = BG.store.get(key, 0);
            if (!best || t < best) BG.store.set(key, t);
            BG.store.set('best.sudoku', BG.store.get('best.sudoku', 0) + 1);
            BG.sfx('win');
            this.particles.emit(this.w / 2, this.h * 0.4, { count: 80, colors: ['#FFD23F', '#7C9CFF', '#FF6FB5', '#3DDC84', '#fff'], shape: 'square', speed: [120, 420], size: [3, 7], life: [0.8, 1.5], gravity: 350 });
            this.after(1.2, () => this.panel({
                badge: 'TEBRİKLER',
                title: 'Sudoku Çözüldü!',
                subtitle: LEVELS[this.level].name,
                stats: [{ label: 'Süre', value: this.fmtTime(t), hl: true }, { label: 'Hata', value: this.errors }],
                buttons: [
                    { label: 'Yeni Bulmaca', icon: 'restart', kind: 'primary', action: () => this.newGame(this.level) },
                    { label: 'Zorluk Seç', kind: 'secondary', action: () => this.showMenu() },
                    { label: 'Ana Menü', icon: 'home', kind: 'ghost', action: () => this.exit() },
                ],
            }));
        }
        fmtTime(t) {
            return Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
        }

        onResize() {
            const top = BG.insets.top + 118, bottom = this.h - 190 - BG.insets.bottom;
            this.cs = Math.floor(Math.min((this.w - 16) / 9, (bottom - top) / 9));
            this.bs = this.cs * 9;
            this.bx = Math.round((this.w - this.bs) / 2);
            this.by = Math.round(top + Math.max(0, (bottom - top - this.bs) / 2));
        }
        onDown(x, y) {
            if (this.state !== 'play') return;
            const c = Math.floor((x - this.bx) / this.cs), r = Math.floor((y - this.by) / this.cs);
            if (r < 0 || c < 0 || r > 8 || c > 8) return;
            this.sel = r * 9 + c;
            BG.sfx('click');
        }
        update(dt) {
            if (this.state === 'play') {
                const b = Math.floor(this.time);
                this.time += dt;
                if (Math.floor(this.time) !== b) {
                    this.$tm.textContent = this.fmtTime(this.time);
                    if (Math.floor(this.time) % 5 === 0) this.save();
                }
            }
            if (this.cells) for (const c of this.cells) {
                if (c.pop > 0) c.pop = Math.max(0, c.pop - dt * 5);
                if (c.glow != null) { c.glow += dt; if (c.glow > 0.6) c.glow = null; }
            }
        }
        render(ctx) {
            this.drawLayer(ctx, 'bg', (c) => this.fillBg(c, '#1C2559', '#121A42', '#0A0F2A'));
            if (!this.cells) return;
            const cs = this.cs, bx = this.bx, by = this.by;
            BG.roundRect(ctx, bx - 4, by - 4, this.bs + 8, this.bs + 8, 12);
            ctx.fillStyle = '#F7F8FF';
            ctx.fill();
            const sel = this.sel, selC = sel >= 0 ? this.cells[sel] : null;
            const peers = sel >= 0 ? this.peers(sel) : new Set();
            for (let i = 0; i < 81; i++) {
                const c = this.cells[i], r = (i / 9) | 0, col = i % 9, x = bx + col * cs, y = by + r * cs;
                let bg = null;
                if (i === sel) bg = '#BBD0FF';
                else if (selC && selC.v && c.v === selC.v && !c.bad) bg = '#D6E2FF';
                else if (peers.has(i)) bg = '#E9EEFF';
                if (c.glow != null && c.glow > 0) bg = `rgba(255,214,90,${0.8 * (1 - c.glow / 0.6)})`;
                if (bg) { ctx.fillStyle = bg; ctx.fillRect(x, y, cs, cs); }
                if (c.v) {
                    const s = 1 + c.pop * 0.3;
                    ctx.font = `${c.given && !c.hinted ? 600 : 500} ${Math.round(cs * 0.62 * s)}px Fredoka, sans-serif`;
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillStyle = c.bad ? '#E53935' : c.given && !c.hinted ? '#1C2559' : c.hinted ? '#2E9E5A' : '#3A5BFF';
                    ctx.fillText(c.v, x + cs / 2, y + cs / 2 + 1);
                } else if (c.notes.length) {
                    ctx.font = `500 ${Math.round(cs * 0.27)}px Fredoka, sans-serif`;
                    ctx.fillStyle = '#6A7090';
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    for (const n of c.notes) ctx.fillText(n, x + (((n - 1) % 3) + 0.5) * (cs / 3), y + (((n - 1) / 3 | 0) + 0.5) * (cs / 3));
                }
            }
            ctx.strokeStyle = '#C5CBE3';
            ctx.lineWidth = 1;
            ctx.beginPath();
            for (let k = 1; k < 9; k++) {
                if (k % 3 === 0) continue;
                ctx.moveTo(bx + k * cs, by); ctx.lineTo(bx + k * cs, by + this.bs);
                ctx.moveTo(bx, by + k * cs); ctx.lineTo(bx + this.bs, by + k * cs);
            }
            ctx.stroke();
            ctx.strokeStyle = '#2B356E';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            for (let k = 0; k <= 9; k += 3) {
                ctx.moveTo(bx + k * cs, by); ctx.lineTo(bx + k * cs, by + this.bs);
                ctx.moveTo(bx, by + k * cs); ctx.lineTo(bx + this.bs, by + k * cs);
            }
            ctx.stroke();
            this.particles.draw(ctx);
        }
        canPause() {
            return this.state === 'play';
        }
        onPause() {
            this.save();
        }
    }

    BG.register('sudoku', Sudoku);
})();
