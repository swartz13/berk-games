/**
 * Tetris — modern kurallar: 7'li torba, SRS döndürme + duvar tekmeleri, tutma, sıradaki 3 parça,
 * gölge, kilit gecikmesi, T-spin, kombo, back-to-back. Dokunmatik jestler + düğmeler.
 */
(function () {
    'use strict';
    const COLS = 10, ROWS = 22, HIDDEN = 2;
    const PIECES = {
        I: { m: [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]], c: '#34E1FF' },
        J: { m: [[1, 0, 0], [1, 1, 1], [0, 0, 0]], c: '#4D7CFF' },
        L: { m: [[0, 0, 1], [1, 1, 1], [0, 0, 0]], c: '#FF9A2E' },
        O: { m: [[1, 1], [1, 1]], c: '#FFD93B' },
        S: { m: [[0, 1, 1], [1, 1, 0], [0, 0, 0]], c: '#45E07A' },
        T: { m: [[0, 1, 0], [1, 1, 1], [0, 0, 0]], c: '#B45CFF' },
        Z: { m: [[1, 1, 0], [0, 1, 1], [0, 0, 0]], c: '#FF4D6A' },
    };
    const rotCW = (m) => m[0].map((_, c) => m.map((row) => row[c]).reverse());
    const ROT = {};
    for (const k in PIECES) {
        ROT[k] = [PIECES[k].m];
        for (let i = 1; i < 4; i++) ROT[k].push(rotCW(ROT[k][i - 1]));
    }
    // SRS tekme tabloları (x sağ, y yukarı) — anahtar "from>to"
    const KICK = {
        '0>1': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]], '1>0': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
        '1>2': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]], '2>1': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
        '2>3': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]], '3>2': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
        '3>0': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]], '0>3': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
    };
    const KICK_I = {
        '0>1': [[0, 0], [-2, 0], [1, 0], [-2, -1], [1, 2]], '1>0': [[0, 0], [2, 0], [-1, 0], [2, 1], [-1, -2]],
        '1>2': [[0, 0], [-1, 0], [2, 0], [-1, 2], [2, -1]], '2>1': [[0, 0], [1, 0], [-2, 0], [1, -2], [-2, 1]],
        '2>3': [[0, 0], [2, 0], [-1, 0], [2, 1], [-1, -2]], '3>2': [[0, 0], [-2, 0], [1, 0], [-2, -1], [1, 2]],
        '3>0': [[0, 0], [1, 0], [-2, 0], [1, -2], [-2, 1]], '0>3': [[0, 0], [-1, 0], [2, 0], [-1, 2], [2, -1]],
    };
    const CLEAR_NAMES = ['', 'Tek', 'Çift', 'Üçlü', 'TETRIS!'];

    class Tetris extends BG.Game {
        constructor(host, meta) {
            super(host, meta);
            this.hudEl = this.hud(`<div class="g-pill"><small>Skor</small><b class="sc">0</b></div><div class="g-pill"><small>Seviye</small><b class="lv">1</b></div><div class="g-pill"><small>Satır</small><b class="ln">0</b></div>`);
            this.$sc = this.hudEl.querySelector('.sc');
            this.$lv = this.hudEl.querySelector('.lv');
            this.$ln = this.hudEl.querySelector('.ln');
            const ctl = BG.el('div', 'tt-ctl');
            ctl.innerHTML = `<button data-a="hold">TUT</button><button data-a="ccw">${BG.icon.restart}</button><button data-a="cw" class="flip">${BG.icon.restart}</button><button data-a="drop">${BG.icon.next}</button>`;
            ctl.querySelectorAll('button').forEach((b) => {
                b.addEventListener('pointerdown', (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (this.paused || this.over) return;
                    const a = b.dataset.a;
                    if (a === 'hold') this.hold();
                    else if (a === 'ccw') this.rotate(-1);
                    else if (a === 'cw') this.rotate(1);
                    else this.hardDrop();
                });
            });
            this.ui.appendChild(ctl);
            this.blockCache = {};
            this.restart();
        }

        restart() {
            this.board = Array.from({ length: ROWS }, () => new Array(COLS).fill(null));
            this.bag = [];
            this.queue = [];
            this.holdP = null;
            this.canHold = true;
            this.score = 0;
            this.disp = 0;
            this.lines = 0;
            this.level = 1;
            this.combo = -1;
            this.b2b = false;
            this.over = false;
            this.clearAnim = null;
            this.words = [];
            this.particles.clear();
            for (let i = 0; i < 5; i++) this.queue.push(this.nextFromBag());
            this.spawn();
            this.updateHud();
        }

        nextFromBag() {
            if (!this.bag.length) this.bag = BG.shuffle(Object.keys(PIECES));
            return this.bag.pop();
        }
        spawn(type) {
            const t = type || this.queue.shift();
            if (!type) this.queue.push(this.nextFromBag());
            const size = ROT[t][0].length;
            this.cur = { t, r: 0, x: Math.floor((COLS - size) / 2), y: t === 'I' ? 0 : 0 };
            this.lockT = 0;
            this.lockResets = 0;
            this.fallT = 0;
            this.lastRotate = false;
            this.lowestY = this.cur.y;
            if (this.collides(this.cur)) {
                this.cur.y -= 1;
                if (this.collides(this.cur)) this.endGame();
            }
        }
        cells(p) {
            const m = ROT[p.t][p.r];
            const out = [];
            for (let r = 0; r < m.length; r++) for (let c = 0; c < m.length; c++) if (m[r][c]) out.push([p.y + r, p.x + c]);
            return out;
        }
        collides(p) {
            for (const [r, c] of this.cells(p)) {
                if (c < 0 || c >= COLS || r >= ROWS) return true;
                if (r >= 0 && this.board[r][c]) return true;
            }
            return false;
        }
        get gravity() {
            return Math.pow(0.8 - (this.level - 1) * 0.007, this.level - 1);
        }

        move(dx) {
            if (!this.cur || this.clearAnim) return false;
            const p = { ...this.cur, x: this.cur.x + dx };
            if (this.collides(p)) return false;
            this.cur = p;
            this.lastRotate = false;
            this.resetLock();
            BG.sfx('move');
            return true;
        }
        rotate(dir) {
            if (!this.cur || this.clearAnim || this.cur.t === 'O') return;
            const from = this.cur.r, to = (from + dir + 4) % 4;
            const table = this.cur.t === 'I' ? KICK_I : KICK;
            for (const [kx, ky] of table[from + '>' + to]) {
                const p = { ...this.cur, r: to, x: this.cur.x + kx, y: this.cur.y - ky };
                if (!this.collides(p)) {
                    this.cur = p;
                    this.lastRotate = true;
                    this.resetLock();
                    BG.sfx('rotate');
                    BG.haptic(6);
                    return;
                }
            }
        }
        resetLock() {
            if (this.onGround() && this.lockResets < 15) {
                this.lockT = 0;
                this.lockResets++;
            }
        }
        onGround() {
            return this.collides({ ...this.cur, y: this.cur.y + 1 });
        }
        softDrop() {
            if (!this.cur || this.clearAnim) return;
            if (!this.onGround()) {
                this.cur.y++;
                this.score += 1;
                this.fallT = 0;
                this.lastRotate = false;
            }
        }
        hardDrop() {
            if (!this.cur || this.clearAnim) return;
            let n = 0;
            while (!this.onGround()) {
                this.cur.y++;
                n++;
            }
            if (n > 0) this.lastRotate = false;
            this.score += n * 2;
            const C = this.cell;
            for (const [r, c] of this.cells(this.cur)) {
                this.particles.emit(this.bx + (c + 0.5) * C, this.by + (r - HIDDEN) * C, { count: 2, color: PIECES[this.cur.t].c, speed: [20, 80], angle: -Math.PI / 2, spread: 0.8, gravity: 0, life: [0.2, 0.4], size: [1.5, 3], glow: true });
            }
            this.dropTrail = { cells: this.cells(this.cur), t: 0, color: PIECES[this.cur.t].c, n };
            this.shake(2.5, 0.12);
            BG.sfx('thud');
            BG.haptic(18);
            this.lock();
        }
        hold() {
            if (!this.cur || !this.canHold || this.clearAnim) return;
            const t = this.cur.t;
            if (this.holdP) this.spawn(this.holdP);
            else this.spawn();
            this.holdP = t;
            this.canHold = false;
            BG.sfx('whoosh');
        }
        ghostY() {
            const p = { ...this.cur };
            while (!this.collides({ ...p, y: p.y + 1 })) p.y++;
            return p.y;
        }

        isTSpin() {
            if (this.cur.t !== 'T' || !this.lastRotate) return false;
            const cy = this.cur.y + 1, cx = this.cur.x + 1;
            let n = 0;
            for (const [dy, dx] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
                const r = cy + dy, c = cx + dx;
                if (c < 0 || c >= COLS || r >= ROWS || (r >= 0 && this.board[r][c])) n++;
            }
            return n >= 3;
        }

        lock() {
            const tspin = this.isTSpin();
            let above = true;
            for (const [r, c] of this.cells(this.cur)) {
                if (r >= 0) this.board[r][c] = PIECES[this.cur.t].c;
                if (r >= HIDDEN) above = false;
            }
            BG.sfx('lock');
            if (above) { this.cur = null; this.endGame(); return; }
            const full = [];
            for (let r = 0; r < ROWS; r++) if (this.board[r].every((v) => v)) full.push(r);
            const n = full.length;
            let pts = 0, label = '';
            if (tspin) {
                pts = [400, 800, 1200, 1600][n];
                label = 'T-SPIN' + (n ? ' ' + ['', 'TEK', 'ÇİFT', 'ÜÇLÜ'][n] : '');
            } else if (n) {
                pts = [0, 100, 300, 500, 800][n];
                label = n >= 2 ? CLEAR_NAMES[n] : '';
            }
            const difficult = n === 4 || (tspin && n > 0);
            if (n > 0) {
                if (difficult && this.b2b) { pts *= 1.5; label = 'B2B ' + label; }
                this.b2b = difficult ? true : false;
                this.combo++;
                if (this.combo > 0) pts += 50 * this.combo;
            } else this.combo = -1;
            pts = Math.round(pts * this.level);
            this.score += pts;
            if (label) this.words.push({ text: label, t: 0, big: n === 4 || tspin });
            if (this.combo > 0) this.words.push({ text: `Kombo ${this.combo}`, t: -0.25, small: true });
            if (n > 0) {
                this.clearAnim = { rows: full, t: 0 };
                BG.sfx('pop', 3 + n * 2);
                if (n === 4 || tspin) BG.sfx('magic');
                BG.haptic(25 + n * 15);
                if (n === 4) this.shake(7, 0.35);
                const C = this.cell;
                for (const r of full) for (let c = 0; c < COLS; c++) {
                    this.particles.emit(this.bx + (c + 0.5) * C, this.by + (r - HIDDEN + 0.5) * C, { count: 3, colors: [this.board[r][c], '#fff'], shape: 'square', size: [2, 5], speed: [60, 240], life: [0.4, 0.9], gravity: 500 });
                }
                this.cur = null;
            } else {
                this.spawn();
                this.canHold = true;
            }
            this.updateHud();
        }
        finishClear() {
            const rows = this.clearAnim.rows;
            this.board = this.board.filter((_, r) => !rows.includes(r));
            while (this.board.length < ROWS) this.board.unshift(new Array(COLS).fill(null));
            const before = this.level;
            this.lines += rows.length;
            this.level = Math.floor(this.lines / 10) + 1;
            if (this.level > before) {
                this.words.push({ text: `Seviye ${this.level}`, t: -0.5, big: true });
                BG.sfx('level');
            }
            this.clearAnim = null;
            this.spawn();
            this.canHold = true;
            this.updateHud();
        }

        endGame() {
            if (this.over) return;
            this.over = true;
            BG.haptic(100);
            this.shake(6, 0.4);
            this.after(1.0, () => this.gameOver({ score: this.score, extraStats: [{ label: 'Satır', value: this.lines }, { label: 'Seviye', value: this.level }] }));
        }
        updateHud() {
            this.$lv.textContent = this.level;
            this.$ln.textContent = this.lines;
        }

        // ---------------------------------------------------------------- giriş
        onDown(x, y) {
            this.touch = { x, y, x0: x, y0: y, t: performance.now(), moved: false, ax: 0, ay: 0 };
        }
        onMove(x, y) {
            const T = this.touch;
            if (!T || this.over) return;
            const C = this.cell * 0.9;
            let dx = x - T.x0 - T.ax;
            while (Math.abs(dx) >= C) {
                const s = Math.sign(dx);
                this.move(s);
                T.ax += s * C;
                dx -= s * C;
                T.moved = true;
            }
            let dy = y - T.y0 - T.ay;
            const el = performance.now() - T.t;
            if (dy > C) {
                // hızlı aşağı fırlatma = sert düşüş
                const v = (y - T.y0) / Math.max(1, el);
                if (v > 1.1 && el < 260 && !T.moved) {
                    T.dropped = true;
                    this.touch = null;
                    this.hardDrop();
                    return;
                }
                while (dy >= C) {
                    this.softDrop();
                    T.ay += C;
                    dy -= C;
                }
                T.moved = true;
            }
            if (y - T.y0 < -this.cell * 2.2 && !T.moved && el < 300) {
                T.moved = true;
                this.hold();
            }
        }
        onUp(x, y) {
            const T = this.touch;
            this.touch = null;
            if (!T || this.over) return;
            if (!T.moved && Math.hypot(x - T.x0, y - T.y0) < 12) this.rotate(x < this.w * 0.33 ? -1 : 1);
        }

        // ---------------------------------------------------------------- döngü
        onResize() {
            const top = BG.insets.top + 124, bottom = this.h - 84 - BG.insets.bottom;
            const C = Math.floor(Math.min((this.w - 150) / COLS, (bottom - top) / (ROWS - HIDDEN)));
            this.cell = C;
            this.bw = C * COLS;
            this.bh = C * (ROWS - HIDDEN);
            this.bx = Math.round((this.w - this.bw) / 2);
            this.by = Math.round(top + (bottom - top - this.bh) / 2);
            this.blockCache = {};
        }
        update(dt) {
            if (this.disp < this.score) {
                this.disp = Math.min(this.score, this.disp + Math.max(1, (this.score - this.disp) * dt * 10));
                this.$sc.textContent = BG.fmt(this.disp);
            }
            for (let i = this.words.length - 1; i >= 0; i--) {
                this.words[i].t += dt;
                if (this.words[i].t > 1.3) this.words.splice(i, 1);
            }
            if (this.dropTrail) {
                this.dropTrail.t += dt;
                if (this.dropTrail.t > 0.25) this.dropTrail = null;
            }
            if (this.over) return;
            if (this.clearAnim) {
                this.clearAnim.t += dt;
                if (this.clearAnim.t > 0.32) this.finishClear();
                return;
            }
            if (!this.cur) return;
            if (this.onGround()) {
                this.lockT += dt;
                if (this.lockT >= 0.5) this.lock();
            } else {
                this.fallT += dt;
                const g = this.gravity;
                while (this.fallT >= g && this.cur && !this.onGround()) {
                    this.fallT -= g;
                    this.cur.y++;
                    this.lastRotate = false;
                    if (this.cur.y > this.lowestY) {
                        this.lowestY = this.cur.y;
                        this.lockResets = 0;
                    }
                }
            }
        }

        block(color, size) {
            const key = color + size;
            if (this.blockCache[key]) return this.blockCache[key];
            const px = Math.ceil(size * this.dpr);
            const cv = document.createElement('canvas');
            cv.width = cv.height = px;
            const x = cv.getContext('2d');
            x.scale(this.dpr, this.dpr);
            const p = Math.max(1, size * 0.06);
            const g = x.createLinearGradient(0, 0, size, size);
            g.addColorStop(0, BG.shade(color, 0.35));
            g.addColorStop(1, BG.shade(color, -0.25));
            BG.roundRect(x, p, p, size - p * 2, size - p * 2, size * 0.18);
            x.fillStyle = g;
            x.fill();
            x.fillStyle = 'rgba(255,255,255,0.35)';
            BG.roundRect(x, size * 0.2, size * 0.16, size * 0.6, size * 0.16, size * 0.08);
            x.fill();
            x.strokeStyle = BG.shade(color, 0.5);
            x.lineWidth = Math.max(1, size * 0.05);
            BG.roundRect(x, p, p, size - p * 2, size - p * 2, size * 0.18);
            x.stroke();
            this.blockCache[key] = cv;
            return cv;
        }
        drawMini(ctx, t, cx, cy, size) {
            const m = ROT[t][0];
            let minR = 9, maxR = -1, minC = 9, maxC = -1;
            for (let r = 0; r < m.length; r++) for (let c = 0; c < m.length; c++) if (m[r][c]) {
                minR = Math.min(minR, r); maxR = Math.max(maxR, r); minC = Math.min(minC, c); maxC = Math.max(maxC, c);
            }
            const w = (maxC - minC + 1) * size, h = (maxR - minR + 1) * size;
            const img = this.block(PIECES[t].c, size);
            for (let r = minR; r <= maxR; r++) for (let c = minC; c <= maxC; c++) if (m[r][c]) ctx.drawImage(img, cx - w / 2 + (c - minC) * size, cy - h / 2 + (r - minR) * size, size, size);
        }

        render(ctx) {
            const C = this.cell, w = this.w;
            this.drawLayer(ctx, 'bg', (c) => this.paintBg(c));
            // yerleşik bloklar
            const clearRows = this.clearAnim ? new Set(this.clearAnim.rows) : null;
            for (let r = HIDDEN; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
                const v = this.board[r][c];
                if (!v) continue;
                const x = this.bx + c * C, y = this.by + (r - HIDDEN) * C;
                if (clearRows && clearRows.has(r)) {
                    const k = this.clearAnim.t / 0.32;
                    const s = 1 - k;
                    ctx.fillStyle = `rgba(255,255,255,${1 - k * 0.6})`;
                    BG.roundRect(ctx, x + (C * (1 - s)) / 2, y + (C * (1 - s)) / 2, C * s, C * s, 3);
                    ctx.fill();
                } else ctx.drawImage(this.block(this.over ? '#5A5470' : v, C), x, y, C, C);
            }
            // gölge + aktif parça
            if (this.cur && !this.over) {
                const gy = this.ghostY();
                const col = PIECES[this.cur.t].c;
                ctx.strokeStyle = BG.rgba(col, 0.6);
                ctx.fillStyle = BG.rgba(col, 0.12);
                ctx.lineWidth = 2;
                for (const [r, c] of this.cells({ ...this.cur, y: gy })) {
                    if (r < HIDDEN) continue;
                    BG.roundRect(ctx, this.bx + c * C + 2, this.by + (r - HIDDEN) * C + 2, C - 4, C - 4, C * 0.18);
                    ctx.fill();
                    ctx.stroke();
                }
                const img = this.block(col, C);
                const lockFade = this.onGround() ? 0.75 + Math.cos(this.lockT * 20) * 0.25 : 1;
                ctx.globalAlpha = lockFade;
                for (const [r, c] of this.cells(this.cur)) {
                    if (r < HIDDEN) continue;
                    ctx.drawImage(img, this.bx + c * C, this.by + (r - HIDDEN) * C, C, C);
                }
                ctx.globalAlpha = 1;
            }
            if (this.dropTrail) {
                const k = this.dropTrail.t / 0.25;
                ctx.globalCompositeOperation = 'lighter';
                for (const [r, c] of this.dropTrail.cells) {
                    if (r < HIDDEN) continue;
                    const g = ctx.createLinearGradient(0, this.by + (r - HIDDEN - this.dropTrail.n) * C, 0, this.by + (r - HIDDEN) * C);
                    g.addColorStop(0, BG.rgba(this.dropTrail.color, 0));
                    g.addColorStop(1, BG.rgba(this.dropTrail.color, 0.35 * (1 - k)));
                    ctx.fillStyle = g;
                    ctx.fillRect(this.bx + c * C + 2, this.by + (r - HIDDEN - this.dropTrail.n) * C, C - 4, this.dropTrail.n * C);
                }
                ctx.globalCompositeOperation = 'source-over';
            }
            // yan paneller
            const side = (this.bx - 16) / 2 + 4;
            const mini = Math.min(13, Math.floor((this.bx - 18) / 4.4));
            if (this.holdP) {
                ctx.globalAlpha = this.canHold ? 1 : 0.35;
                this.drawMini(ctx, this.holdP, side, this.by + 16 + mini * 1.8, mini);
                ctx.globalAlpha = 1;
            }
            const nx = w - side;
            for (let i = 0; i < 3; i++) this.drawMini(ctx, this.queue[i], nx, this.by + 16 + mini * (1.8 + i * 3.5), i === 0 ? mini : mini * 0.85);
            this.particles.draw(ctx);
            // yazılar
            for (const wd of this.words) {
                if (wd.t < 0) continue;
                const k = wd.t / 1.3;
                const s = k < 0.15 ? BG.ease.outBack(k / 0.15) : 1;
                ctx.save();
                ctx.globalAlpha = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1;
                ctx.translate(w / 2, this.by + this.bh * 0.4 + (wd.small ? 40 : 0) - k * 26);
                ctx.scale(s, s);
                ctx.font = `700 ${wd.small ? 22 : wd.big ? 38 : 30}px Fredoka, sans-serif`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.lineJoin = 'round';
                ctx.lineWidth = 7;
                ctx.strokeStyle = '#1A0B50';
                ctx.strokeText(wd.text, 0, 0);
                const g = ctx.createLinearGradient(0, -18, 0, 18);
                g.addColorStop(0, '#FFFFFF');
                g.addColorStop(1, wd.big ? '#FFC93C' : '#B98CFF');
                ctx.fillStyle = g;
                ctx.fillText(wd.text, 0, 0);
                ctx.restore();
            }
        }
        paintBg(ctx) {
            const C = this.cell, w = this.w;
            this.fillBg(ctx, '#2A1B6E', '#140C3D', '#0A0624');
            ctx.fillStyle = 'rgba(180,92,255,0.1)';
            ctx.beginPath();
            ctx.arc(w * 0.1, this.h * 0.3, 200, 0, Math.PI * 2);
            ctx.fill();
            ctx.save();
            ctx.shadowColor = 'rgba(120,60,255,0.45)';
            ctx.shadowBlur = 30;
            BG.roundRect(ctx, this.bx - 6, this.by - 6, this.bw + 12, this.bh + 12, 14);
            ctx.fillStyle = '#0B0726';
            ctx.fill();
            ctx.restore();
            BG.roundRect(ctx, this.bx - 6, this.by - 6, this.bw + 12, this.bh + 12, 14);
            ctx.strokeStyle = 'rgba(180,140,255,0.35)';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.strokeStyle = 'rgba(255,255,255,0.04)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            for (let c = 1; c < COLS; c++) {
                ctx.moveTo(this.bx + c * C, this.by);
                ctx.lineTo(this.bx + c * C, this.by + this.bh);
            }
            for (let r = 1; r < ROWS - HIDDEN; r++) {
                ctx.moveTo(this.bx, this.by + r * C);
                ctx.lineTo(this.bx + this.bw, this.by + r * C);
            }
            ctx.stroke();
            const side = (this.bx - 16) / 2 + 4;
            const mini = Math.min(13, Math.floor((this.bx - 18) / 4.4));
            const label = (txt, x, y) => {
                ctx.font = '600 11px Fredoka, sans-serif';
                ctx.fillStyle = 'rgba(255,255,255,0.6)';
                ctx.textAlign = 'center';
                ctx.fillText(txt, x, y);
            };
            label('TUT', side, this.by + 8);
            BG.roundRect(ctx, side - mini * 2.4, this.by + 16, mini * 4.8, mini * 3.6, 10);
            ctx.fillStyle = 'rgba(255,255,255,0.06)';
            ctx.fill();
            const nx = w - side;
            label('SIRADAKİ', nx, this.by + 8);
            BG.roundRect(ctx, nx - mini * 2.4, this.by + 16, mini * 4.8, mini * 11, 10);
            ctx.fillStyle = 'rgba(255,255,255,0.06)';
            ctx.fill();
        }
        canPause() {
            return !this.over;
        }
    }

    BG.register('tetris', Tetris);
})();
