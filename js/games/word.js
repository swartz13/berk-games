/**
 * Kelime Avı — çarktaki harfleri parmakla birleştirip bulmacadaki kelimeleri bul.
 * Bulmacada olmayan geçerli kelimeler bonus sayılır. İpucu jetonla alınır.
 */
(function () {
    'use strict';
    const up = (s) => s.toLocaleUpperCase('tr-TR');
    const HINT_COST = 20;

    class WordGame extends BG.Game {
        constructor(host, meta) {
            super(host, meta);
            this.levels = window.WORD_LEVELS || [];
            this.dict = new Set(window.TR_WORDS || []);
            this.prog = BG.store.get('word', { unlocked: 1, coins: 60 });
            this.hudEl = this.hud(`<div class="g-pill"><small>Bölüm</small><b class="lv">1</b></div><div class="g-pill"><small>Bonus</small><b class="bn">0</b></div><div class="g-pill"><small>Jeton</small><b class="cn">0</b></div>`);
            this.$lv = this.hudEl.querySelector('.lv');
            this.$bn = this.hudEl.querySelector('.bn');
            this.$cn = this.hudEl.querySelector('.cn');
            const tools = BG.el('div', 'wd-tools');
            tools.innerHTML = `<button data-a="shuffle" class="wd-round">🔀</button><button data-a="hint" class="wd-round">💡<i>${HINT_COST}</i></button><button data-a="levels" class="wd-round">${BG.icon.map}</button>`;
            tools.querySelectorAll('button').forEach((b) => BG.tap(b, () => this.action(b.dataset.a)));
            this.ui.appendChild(tools);
            this.startLevel(Math.min(this.prog.unlocked, this.levels.length));
        }
        save() {
            BG.store.set('word', this.prog);
            this.$cn.textContent = this.prog.coins;
        }
        restart() {
            this.startLevel(this.n);
        }
        startLevel(n) {
            this.closePanel();
            this.n = n;
            const L = this.levels[n - 1];
            this.L = L;
            this.letters = L.letters.map((ch, i) => ({ ch, i }));
            BG.shuffle(this.letters);
            this.cells = new Map();
            for (const w of L.words) {
                for (let i = 0; i < w.w.length; i++) {
                    const r = w.r + (w.dir === 'v' ? i : 0), c = w.c + (w.dir === 'h' ? i : 0);
                    this.cells.set(r + ',' + c, { r, c, ch: w.w[i], shown: false, anim: 0 });
                }
            }
            this.found = new Set();
            this.bonus = new Set();
            this.path = [];
            this.state = 'play';
            this.msg = null;
            this.$lv.textContent = n;
            this.$bn.textContent = 0;
            this.save();
            this.layout();
        }
        layout() {
            if (!this.L) return;
            const L = this.L;
            const top = BG.insets.top + 116;
            this.wR = Math.min(118, this.w * 0.31);
            this.wcy = this.h - 46 - this.wR - BG.insets.bottom - 16;
            const gridBottom = this.wcy - this.wR - 70;
            this.cs = Math.floor(Math.min((this.w - 24) / L.cols, (gridBottom - top) / L.rows, 46));
            this.gx = Math.round((this.w - this.cs * L.cols) / 2);
            this.gy = Math.round(top + (gridBottom - top - this.cs * L.rows) / 2);
            this.lr = Math.min(28, this.wR * (this.letters.length > 6 ? 0.26 : 0.3));
            this.placeLetters();
        }
        placeLetters() {
            const n = this.letters.length;
            this.letters.forEach((l, k) => {
                const a = -Math.PI / 2 + (k / n) * Math.PI * 2;
                l.x = this.w / 2 + Math.cos(a) * (this.wR - this.lr - 8);
                l.y = this.wcy + Math.sin(a) * (this.wR - this.lr - 8);
            });
        }
        onResize() {
            this.layout();
        }
        action(a) {
            if (this.state !== 'play') return;
            if (a === 'levels') {
                this.levelSelect({ title: 'Bölüm Seç', count: this.levels.length, unlocked: this.prog.unlocked, onPick: (n) => this.startLevel(n), buttons: [{ label: 'Kapat', kind: 'ghost', action: () => this.closePanel() }] });
                return;
            }
            if (a === 'shuffle') {
                BG.shuffle(this.letters);
                this.placeLetters();
                BG.sfx('whoosh');
                return;
            }
            if (a === 'hint') {
                if (this.prog.coins < HINT_COST) { this.flash('Yeterli jeton yok', '#FF8A8A'); BG.sfx('bad'); return; }
                const hidden = [...this.cells.values()].filter((c) => !c.shown);
                if (!hidden.length) return;
                // bulunmamış bir kelimenin ilk gizli harfi
                const word = this.L.words.find((w) => !this.found.has(w.w) && this.wordCells(w).some((c) => !c.shown));
                const cell = word ? this.wordCells(word).find((c) => !c.shown) : hidden[0];
                cell.shown = true;
                cell.anim = 1;
                this.prog.coins -= HINT_COST;
                this.save();
                BG.sfx('magic');
                this.checkAutoFound();
            }
        }
        wordCells(w) {
            const out = [];
            for (let i = 0; i < w.w.length; i++) out.push(this.cells.get((w.r + (w.dir === 'v' ? i : 0)) + ',' + (w.c + (w.dir === 'h' ? i : 0))));
            return out;
        }
        checkAutoFound() {
            for (const w of this.L.words) if (!this.found.has(w.w) && this.wordCells(w).every((c) => c.shown)) this.found.add(w.w);
            if (this.found.size === this.L.words.length) this.win();
        }
        letterAt(x, y) {
            return this.letters.find((l) => Math.hypot(l.x - x, l.y - y) < this.lr + 6);
        }
        onDown(x, y) {
            if (this.state !== 'play') return;
            const l = this.letterAt(x, y);
            if (!l) return;
            this.path = [l];
            this.finger = [x, y];
            BG.sfx('pop', 3);
        }
        onMove(x, y) {
            if (!this.path.length) return;
            this.finger = [x, y];
            const l = this.letterAt(x, y);
            if (!l) return;
            if (this.path.length > 1 && this.path[this.path.length - 2] === l) {
                this.path.pop();
                BG.sfx('tap');
                return;
            }
            if (!this.path.includes(l)) {
                this.path.push(l);
                BG.sfx('pop', Math.min(12, 2 + this.path.length));
                BG.haptic(6);
            }
        }
        onUp() {
            if (!this.path.length) return;
            const word = this.path.map((l) => l.ch).join('');
            this.path = [];
            this.finger = null;
            if (word.length < 3) return;
            const w = this.L.words.find((x) => x.w === word);
            if (w) {
                if (this.found.has(word)) { this.flash('Zaten bulundu', '#FFE27A'); BG.sfx('bad'); return; }
                this.found.add(word);
                this.wordCells(w).forEach((c, i) => { if (!c.shown) { c.shown = true; c.anim = 1 + i * 0.12; } });
                BG.sfx('coin');
                BG.haptic(25);
                this.flash(up(word), '#7CFF8A');
                this.checkAutoFound();
            } else if (this.dict.has(word)) {
                if (this.bonus.has(word)) { this.flash('Bonus zaten var', '#FFE27A'); return; }
                this.bonus.add(word);
                this.prog.coins += 2;
                this.save();
                this.$bn.textContent = this.bonus.size;
                this.flash('Bonus: ' + up(word) + ' +2', '#5EE0FF');
                BG.sfx('power');
            } else {
                this.flash(up(word) + '?', '#FF8A8A');
                this.wrong = 0.35;
                BG.sfx('bad');
                BG.haptic(30);
            }
        }
        flash(text, color) {
            this.msg = { text, color, t: 0 };
        }
        win() {
            if (this.state !== 'play') return;
            this.state = 'won';
            const gain = 10 + this.bonus.size;
            this.prog.coins += gain;
            if (this.n >= this.prog.unlocked && this.n < this.levels.length) this.prog.unlocked = this.n + 1;
            this.save();
            BG.store.set('best.word', Math.max(BG.best('word'), this.n));
            BG.sfx('win');
            this.particles.emit(this.w / 2, this.gy + 60, { count: 70, colors: ['#FFD23F', '#FF8A3D', '#fff', '#7CFF8A'], shape: 'square', speed: [120, 400], size: [3, 7], life: [0.8, 1.4], gravity: 350 });
            this.after(1.4, () => this.panel({
                badge: 'HARİKA',
                title: `Bölüm ${this.n} Tamam!`,
                stats: [{ label: 'Jeton', value: '+' + gain, hl: true }, { label: 'Bonus', value: this.bonus.size }],
                buttons: [
                    { label: 'Sonraki Bölüm', icon: 'next', kind: 'primary', action: () => this.startLevel(Math.min(this.levels.length, this.n + 1)) },
                    { label: 'Ana Menü', icon: 'home', kind: 'ghost', action: () => this.exit() },
                ],
            }));
        }
        update(dt) {
            if (this.cells) for (const c of this.cells.values()) if (c.anim > 0) c.anim = Math.max(0, c.anim - dt * 3);
            if (this.msg) { this.msg.t += dt; if (this.msg.t > 1.3) this.msg = null; }
            if (this.wrong > 0) this.wrong -= dt;
        }
        render(ctx) {
            this.drawLayer(ctx, 'bg', (c) => {
                this.fillBg(c, '#FF9A56', '#E2563A', '#8E2A3E');
                c.fillStyle = 'rgba(255,255,255,0.07)';
                c.beginPath();
                c.arc(this.w / 2, this.wcy, this.wR + 6, 0, Math.PI * 2);
                c.fill();
            });
            if (!this.L) return;
            const cs = this.cs;
            // bulmaca
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            for (const cl of this.cells.values()) {
                const x = this.gx + cl.c * cs, y = this.gy + cl.r * cs;
                const k = cl.anim > 0 && cl.anim <= 1 ? 1 + Math.sin(cl.anim * Math.PI) * 0.25 : 1;
                const shown = cl.shown && cl.anim <= 1;
                ctx.save();
                ctx.translate(x + cs / 2, y + cs / 2);
                ctx.scale(k, k);
                BG.roundRect(ctx, -cs / 2 + 2, -cs / 2 + 2, cs - 4, cs - 4, cs * 0.2);
                ctx.fillStyle = shown ? '#FFFFFF' : 'rgba(255,255,255,0.28)';
                ctx.fill();
                if (shown) {
                    ctx.fillStyle = '#E2563A';
                    ctx.font = `700 ${Math.round(cs * 0.6)}px Fredoka, sans-serif`;
                    ctx.fillText(up(cl.ch), 0, 1);
                }
                ctx.restore();
            }
            // çark
            const shake = this.wrong > 0 ? Math.sin(this.wrong * 60) * 5 : 0;
            ctx.fillStyle = 'rgba(255,255,255,0.92)';
            ctx.beginPath();
            ctx.arc(this.w / 2 + shake, this.wcy, this.wR, 0, Math.PI * 2);
            ctx.fill();
            if (this.path.length) {
                ctx.strokeStyle = '#FF8A3D';
                ctx.lineWidth = 9;
                ctx.lineCap = 'round';
                ctx.lineJoin = 'round';
                ctx.beginPath();
                this.path.forEach((l, i) => (i ? ctx.lineTo(l.x, l.y) : ctx.moveTo(l.x, l.y)));
                if (this.finger) ctx.lineTo(this.finger[0], this.finger[1]);
                ctx.stroke();
            }
            for (const l of this.letters) {
                const on = this.path.includes(l);
                ctx.fillStyle = on ? '#FF8A3D' : 'rgba(0,0,0,0)';
                ctx.beginPath();
                ctx.arc(l.x + shake, l.y, this.lr, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = on ? '#fff' : '#E2563A';
                ctx.font = `700 ${Math.round(this.lr * 1.25)}px Fredoka, sans-serif`;
                ctx.fillText(up(l.ch), l.x + shake, l.y + 2);
            }
            // oluşan kelime / mesaj
            const cy = this.wcy - this.wR - 34;
            if (this.path.length) {
                const t = up(this.path.map((l) => l.ch).join(''));
                ctx.font = '700 26px Fredoka, sans-serif';
                const tw = ctx.measureText(t).width + 28;
                BG.roundRect(ctx, this.w / 2 - tw / 2, cy - 20, tw, 40, 14);
                ctx.fillStyle = '#FF8A3D';
                ctx.fill();
                ctx.fillStyle = '#fff';
                ctx.fillText(t, this.w / 2, cy + 1);
            } else if (this.msg) {
                ctx.globalAlpha = this.msg.t > 1 ? 1 - (this.msg.t - 1) / 0.3 : 1;
                ctx.font = '700 22px Fredoka, sans-serif';
                ctx.fillStyle = this.msg.color;
                ctx.fillText(this.msg.text, this.w / 2, cy - this.msg.t * 10);
                ctx.globalAlpha = 1;
            }
            this.particles.draw(ctx);
        }
        canPause() {
            return this.state === 'play';
        }
    }

    BG.register('word', WordGame);
})();
