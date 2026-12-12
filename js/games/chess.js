/**
 * Satranç — tam kurallar (rok, geçerken alma, terfi, şah/mat, pat, üç tekrar, 50 hamle, yetersiz taş).
 * Oyuncu beyaz (büyük harf), bilgisayar siyah (küçük harf). Alfa-beta + sükunet araması.
 */
(function () {
    'use strict';
    const LEVELS = { easy: { name: 'Kolay', depth: 1, noise: 90, q: false }, normal: { name: 'Orta', depth: 2, noise: 20, q: true }, hard: { name: 'Zor', depth: 3, noise: 0, q: true } };
    const VAL = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
    const PST = {
        p: [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5, 0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0],
        n: [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50],
        b: [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10, -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20],
        r: [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0],
        q: [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5, 0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20],
        k: [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20],
    };
    const N_OFF = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
    const K_OFF = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
    const isW = (p) => p && p === p.toUpperCase();
    const colorOf = (p) => (p ? (isW(p) ? 'w' : 'b') : null);
    const inb = (r, c) => r >= 0 && c >= 0 && r < 8 && c < 8;

    function initPos() {
        const rows = ['rnbqkbnr', 'pppppppp', '........', '........', '........', '........', 'PPPPPPPP', 'RNBQKBNR'];
        return { b: rows.join('').split('').map((x) => (x === '.' ? '' : x)), turn: 'w', castle: { K: true, Q: true, k: true, q: true }, ep: -1, half: 0 };
    }
    function attacked(b, sq, by) {
        const r = (sq / 8) | 0, c = sq % 8;
        const own = (p, t) => p && colorOf(p) === by && p.toLowerCase() === t;
        // piyon
        const pr = by === 'w' ? r + 1 : r - 1;
        for (const dc of [-1, 1]) if (inb(pr, c + dc) && own(b[pr * 8 + c + dc], 'p')) return true;
        for (const [dr, dc] of N_OFF) if (inb(r + dr, c + dc) && own(b[(r + dr) * 8 + c + dc], 'n')) return true;
        for (const [dr, dc] of K_OFF) if (inb(r + dr, c + dc) && own(b[(r + dr) * 8 + c + dc], 'k')) return true;
        for (const [dr, dc] of K_OFF) {
            let rr = r + dr, cc = c + dc;
            while (inb(rr, cc)) {
                const p = b[rr * 8 + cc];
                if (p) {
                    if (colorOf(p) === by) {
                        const t = p.toLowerCase();
                        if (t === 'q' || (t === 'r' && (!dr || !dc)) || (t === 'b' && dr && dc)) return true;
                    }
                    break;
                }
                rr += dr; cc += dc;
            }
        }
        return false;
    }
    function kingSq(b, col) {
        const k = col === 'w' ? 'K' : 'k';
        return b.indexOf(k);
    }
    function pseudo(pos) {
        const { b, turn } = pos, out = [];
        const add = (from, to, extra = {}) => out.push({ from, to, piece: b[from], cap: b[to], ...extra });
        for (let i = 0; i < 64; i++) {
            const p = b[i];
            if (!p || colorOf(p) !== turn) continue;
            const r = (i / 8) | 0, c = i % 8, t = p.toLowerCase();
            if (t === 'p') {
                const dir = turn === 'w' ? -1 : 1, start = turn === 'w' ? 6 : 1, last = turn === 'w' ? 0 : 7;
                const one = (r + dir) * 8 + c;
                const pushProm = (to, ex) => {
                    if (((to / 8) | 0) === last) for (const pr of ['q', 'r', 'b', 'n']) add(i, to, { ...ex, promo: turn === 'w' ? pr.toUpperCase() : pr });
                    else add(i, to, ex);
                };
                if (inb(r + dir, c) && !b[one]) {
                    pushProm(one);
                    const two = (r + 2 * dir) * 8 + c;
                    if (r === start && !b[two]) add(i, two, { double: true });
                }
                for (const dc of [-1, 1]) {
                    if (!inb(r + dir, c + dc)) continue;
                    const to = (r + dir) * 8 + c + dc;
                    if (b[to] && colorOf(b[to]) !== turn) pushProm(to);
                    else if (to === pos.ep) add(i, to, { epCap: r * 8 + c + dc, cap: b[r * 8 + c + dc] });
                }
            } else if (t === 'n' || t === 'k') {
                for (const [dr, dc] of t === 'n' ? N_OFF : K_OFF) {
                    if (!inb(r + dr, c + dc)) continue;
                    const to = (r + dr) * 8 + c + dc;
                    if (!b[to] || colorOf(b[to]) !== turn) add(i, to);
                }
                if (t === 'k') {
                    const opp = turn === 'w' ? 'b' : 'w', row = turn === 'w' ? 7 : 0;
                    const cs = turn === 'w' ? ['K', 'Q'] : ['k', 'q'];
                    if (i === row * 8 + 4 && !attacked(b, i, opp)) {
                        if (pos.castle[cs[0]] && !b[row * 8 + 5] && !b[row * 8 + 6] && !attacked(b, row * 8 + 5, opp) && !attacked(b, row * 8 + 6, opp)) add(i, row * 8 + 6, { castle: 'K' });
                        if (pos.castle[cs[1]] && !b[row * 8 + 3] && !b[row * 8 + 2] && !b[row * 8 + 1] && !attacked(b, row * 8 + 3, opp) && !attacked(b, row * 8 + 2, opp)) add(i, row * 8 + 2, { castle: 'Q' });
                    }
                }
            } else {
                const dirs = t === 'r' ? K_OFF.filter(([a, d]) => !a || !d) : t === 'b' ? K_OFF.filter(([a, d]) => a && d) : K_OFF;
                for (const [dr, dc] of dirs) {
                    let rr = r + dr, cc = c + dc;
                    while (inb(rr, cc)) {
                        const to = rr * 8 + cc;
                        if (b[to]) { if (colorOf(b[to]) !== turn) add(i, to); break; }
                        add(i, to);
                        rr += dr; cc += dc;
                    }
                }
            }
        }
        return out;
    }
    function make(pos, m) {
        const b = pos.b.slice();
        const castle = { ...pos.castle };
        b[m.to] = m.promo || b[m.from];
        b[m.from] = '';
        if (m.epCap != null) b[m.epCap] = '';
        if (m.castle) {
            const row = (m.from / 8) | 0;
            if (m.castle === 'K') { b[row * 8 + 5] = b[row * 8 + 7]; b[row * 8 + 7] = ''; }
            else { b[row * 8 + 3] = b[row * 8 + 0]; b[row * 8 + 0] = ''; }
        }
        const t = m.piece.toLowerCase();
        if (m.piece === 'K') castle.K = castle.Q = false;
        if (m.piece === 'k') castle.k = castle.q = false;
        for (const sq of [m.from, m.to]) {
            if (sq === 63) castle.K = false;
            if (sq === 56) castle.Q = false;
            if (sq === 7) castle.k = false;
            if (sq === 0) castle.q = false;
        }
        return { b, turn: pos.turn === 'w' ? 'b' : 'w', castle, ep: m.double ? (m.from + m.to) / 2 : -1, half: t === 'p' || m.cap ? 0 : pos.half + 1 };
    }
    function legal(pos) {
        const opp = pos.turn === 'w' ? 'b' : 'w';
        return pseudo(pos).filter((m) => {
            const np = make(pos, m);
            return !attacked(np.b, kingSq(np.b, pos.turn), opp);
        });
    }
    function inCheck(pos) {
        return attacked(pos.b, kingSq(pos.b, pos.turn), pos.turn === 'w' ? 'b' : 'w');
    }
    function evaluate(pos) {
        // sıradaki taraf açısından
        let s = 0;
        const b = pos.b;
        for (let i = 0; i < 64; i++) {
            const p = b[i];
            if (!p) continue;
            const t = p.toLowerCase();
            if (isW(p)) s += VAL[t] + PST[t][i];
            else s -= VAL[t] + PST[t][(7 - ((i / 8) | 0)) * 8 + (i % 8)];
        }
        return pos.turn === 'w' ? s : -s;
    }
    const order = (ms) => ms.sort((a, c) => (c.cap ? VAL[c.cap.toLowerCase()] * 10 - VAL[c.piece.toLowerCase()] : 0) + (c.promo ? 800 : 0) - ((a.cap ? VAL[a.cap.toLowerCase()] * 10 - VAL[a.piece.toLowerCase()] : 0) + (a.promo ? 800 : 0)));
    function quiesce(pos, alpha, beta, depth) {
        const stand = evaluate(pos);
        if (depth === 0) return stand;
        if (stand >= beta) return beta;
        if (stand > alpha) alpha = stand;
        const opp = pos.turn === 'w' ? 'b' : 'w';
        for (const m of order(pseudo(pos).filter((x) => x.cap))) {
            const np = make(pos, m);
            if (attacked(np.b, kingSq(np.b, pos.turn), opp)) continue;
            const sc = -quiesce(np, -beta, -alpha, depth - 1);
            if (sc >= beta) return beta;
            if (sc > alpha) alpha = sc;
        }
        return alpha;
    }
    let deadline = Infinity, nodes = 0;
    const TIMEOUT = {};
    function negamax(pos, depth, alpha, beta, ply, useQ) {
        if ((++nodes & 255) === 0 && performance.now() > deadline) throw TIMEOUT;
        const ms = legal(pos);
        if (!ms.length) return inCheck(pos) ? -100000 + ply : 0;
        if (depth === 0) return useQ ? quiesce(pos, alpha, beta, 3) : evaluate(pos);
        let best = -Infinity;
        for (const m of order(ms)) {
            const sc = -negamax(make(pos, m), depth - 1, -beta, -alpha, ply + 1, useQ);
            if (sc > best) best = sc;
            if (sc > alpha) alpha = sc;
            if (alpha >= beta) break;
        }
        return best;
    }
    const key = (pos) => pos.b.map((x) => x || '.').join('') + pos.turn + Object.values(pos.castle).map(Number).join('') + pos.ep;

    // ---------------------------------------------------------------- taş çizimleri
    function drawPieceShape(x, t, S, white) {
        const fill = white ? '#FBF7EE' : '#2A2A33', line = white ? '#3A3A44' : '#E8E3D6';
        x.fillStyle = fill;
        x.strokeStyle = line;
        x.lineWidth = S * 0.045;
        x.lineJoin = 'round';
        const base = () => {
            x.beginPath();
            BG.roundRect(x, S * 0.22, S * 0.78, S * 0.56, S * 0.1, S * 0.04);
            x.fill(); x.stroke();
        };
        x.beginPath();
        if (t === 'p') {
            x.moveTo(S * 0.34, S * 0.78); x.quadraticCurveTo(S * 0.36, S * 0.55, S * 0.44, S * 0.48); x.lineTo(S * 0.56, S * 0.48); x.quadraticCurveTo(S * 0.64, S * 0.55, S * 0.66, S * 0.78); x.closePath();
            x.fill(); x.stroke();
            x.beginPath(); x.arc(S * 0.5, S * 0.36, S * 0.13, 0, Math.PI * 2); x.fill(); x.stroke();
        } else if (t === 'r') {
            x.moveTo(S * 0.3, S * 0.78); x.lineTo(S * 0.34, S * 0.4); x.lineTo(S * 0.66, S * 0.4); x.lineTo(S * 0.7, S * 0.78); x.closePath(); x.fill(); x.stroke();
            x.beginPath();
            x.moveTo(S * 0.28, S * 0.4); x.lineTo(S * 0.28, S * 0.22); x.lineTo(S * 0.37, S * 0.22); x.lineTo(S * 0.37, S * 0.29); x.lineTo(S * 0.45, S * 0.29); x.lineTo(S * 0.45, S * 0.22);
            x.lineTo(S * 0.55, S * 0.22); x.lineTo(S * 0.55, S * 0.29); x.lineTo(S * 0.63, S * 0.29); x.lineTo(S * 0.63, S * 0.22); x.lineTo(S * 0.72, S * 0.22); x.lineTo(S * 0.72, S * 0.4); x.closePath();
            x.fill(); x.stroke();
        } else if (t === 'n') {
            x.moveTo(S * 0.3, S * 0.78); x.lineTo(S * 0.36, S * 0.56); x.quadraticCurveTo(S * 0.42, S * 0.46, S * 0.34, S * 0.5);
            x.lineTo(S * 0.24, S * 0.52); x.quadraticCurveTo(S * 0.18, S * 0.46, S * 0.24, S * 0.4); x.lineTo(S * 0.42, S * 0.22);
            x.lineTo(S * 0.44, S * 0.14); x.lineTo(S * 0.5, S * 0.2); x.quadraticCurveTo(S * 0.72, S * 0.26, S * 0.72, S * 0.5); x.lineTo(S * 0.7, S * 0.78); x.closePath();
            x.fill(); x.stroke();
            x.fillStyle = line;
            x.beginPath(); x.arc(S * 0.42, S * 0.33, S * 0.025, 0, Math.PI * 2); x.fill();
        } else if (t === 'b') {
            x.moveTo(S * 0.34, S * 0.78); x.quadraticCurveTo(S * 0.4, S * 0.62, S * 0.42, S * 0.56); x.lineTo(S * 0.58, S * 0.56); x.quadraticCurveTo(S * 0.6, S * 0.62, S * 0.66, S * 0.78); x.closePath(); x.fill(); x.stroke();
            x.beginPath(); x.ellipse(S * 0.5, S * 0.4, S * 0.13, S * 0.18, 0, 0, Math.PI * 2); x.fill(); x.stroke();
            x.beginPath(); x.arc(S * 0.5, S * 0.18, S * 0.05, 0, Math.PI * 2); x.fill(); x.stroke();
            x.beginPath(); x.moveTo(S * 0.47, S * 0.33); x.lineTo(S * 0.56, S * 0.42); x.stroke();
        } else if (t === 'q') {
            x.moveTo(S * 0.3, S * 0.78); x.lineTo(S * 0.22, S * 0.32); x.lineTo(S * 0.36, S * 0.5); x.lineTo(S * 0.42, S * 0.26); x.lineTo(S * 0.5, S * 0.48);
            x.lineTo(S * 0.58, S * 0.26); x.lineTo(S * 0.64, S * 0.5); x.lineTo(S * 0.78, S * 0.32); x.lineTo(S * 0.7, S * 0.78); x.closePath(); x.fill(); x.stroke();
            for (const px of [0.22, 0.42, 0.58, 0.78]) { x.beginPath(); x.arc(S * px, S * (px === 0.22 || px === 0.78 ? 0.3 : 0.24), S * 0.04, 0, Math.PI * 2); x.fill(); x.stroke(); }
        } else if (t === 'k') {
            x.moveTo(S * 0.3, S * 0.78); x.quadraticCurveTo(S * 0.2, S * 0.5, S * 0.34, S * 0.4); x.quadraticCurveTo(S * 0.5, S * 0.34, S * 0.66, S * 0.4); x.quadraticCurveTo(S * 0.8, S * 0.5, S * 0.7, S * 0.78); x.closePath();
            x.fill(); x.stroke();
            x.beginPath(); x.moveTo(S * 0.5, S * 0.12); x.lineTo(S * 0.5, S * 0.36); x.moveTo(S * 0.4, S * 0.2); x.lineTo(S * 0.6, S * 0.2);
            x.lineWidth = S * 0.07; x.strokeStyle = line; x.stroke();
            x.lineWidth = S * 0.035; x.strokeStyle = fill; x.stroke();
        }
        base();
    }

    class Chess extends BG.Game {
        constructor(host, meta) {
            super(host, meta);
            const ctl = BG.el('div', 'tt-ctl');
            ctl.innerHTML = `<button data-a="undo" style="width:auto;padding:0 18px;display:flex;gap:6px;align-items:center">${BG.icon.undo}<span>Geri Al</span></button><button data-a="new" style="width:auto;padding:0 18px;display:flex;gap:6px;align-items:center">${BG.icon.restart}<span>Yeni Oyun</span></button>`;
            ctl.querySelectorAll('button').forEach((b) => BG.tap(b, () => (b.dataset.a === 'undo' ? this.undo() : this.showMenu())));
            this.ui.appendChild(ctl);
            this.pos = initPos();
            this.state = 'menu';
            this.sprites = {};
            this.capW = [];
            this.capB = [];
            this.showMenu();
        }
        showMenu() {
            this.state = 'menu';
            this.panel({
                title: 'Satranç',
                subtitle: 'Beyaz taşlarla sen başlarsın.',
                buttons: [
                    { label: 'Kolay', kind: 'primary', action: () => this.start('easy') },
                    { label: 'Orta', kind: 'secondary', action: () => this.start('normal') },
                    { label: 'Zor', kind: 'secondary', action: () => this.start('hard') },
                    { label: 'Ana Menü', icon: 'home', kind: 'ghost', action: () => this.exit() },
                ],
            });
        }
        restart() { this.showMenu(); }
        start(level) {
            this.closePanel();
            this.level = level;
            this.pos = initPos();
            this.history = [];
            this.reps = new Map();
            this.last = null;
            this.sel = -1;
            this.anim = null;
            this.capW = [];
            this.capB = [];
            this.state = 'play';
            this.moves = legal(this.pos);
        }
        undo() {
            if (this.state !== 'play' || this.anim || this.pos.turn !== 'w') return;
            const h = this.history.pop();
            if (!h) return BG.sfx('bad');
            Object.assign(this, h);
            this.moves = legal(this.pos);
            this.sel = -1;
            BG.sfx('whoosh');
        }
        onResize() {
            const top = BG.insets.top + 100, bottom = this.h - 90 - BG.insets.bottom;
            this.cs = Math.floor(Math.min((this.w - 12) / 8, (bottom - top - 80) / 8));
            this.bx = Math.round((this.w - this.cs * 8) / 2);
            this.by = Math.round(top + (bottom - top - this.cs * 8) / 2);
            this.sprites = {};
        }
        sprite(p) {
            const key = p + this.cs;
            if (!this.sprites[key]) this.sprites[key] = BG.sprite(this.cs, this.cs, this.dpr, (x) => drawPieceShape(x, p.toLowerCase(), this.cs, isW(p)));
            return this.sprites[key];
        }
        onDown(x, y) {
            if (this.state !== 'play' || this.pos.turn !== 'w' || this.anim) return;
            const c = Math.floor((x - this.bx) / this.cs), r = Math.floor((y - this.by) / this.cs);
            if (!inb(r, c)) return;
            const i = r * 8 + c, p = this.pos.b[i];
            if (p && isW(p)) {
                this.sel = this.moves.some((m) => m.from === i) ? i : -1;
                BG.sfx('click');
                return;
            }
            if (this.sel < 0) return;
            const ms = this.moves.filter((m) => m.from === this.sel && m.to === i);
            if (!ms.length) { this.sel = -1; return; }
            if (ms.length > 1) return this.askPromo(ms);
            this.play(ms[0]);
        }
        askPromo(ms) {
            const card = this.panel({ title: 'Terfi', subtitle: 'Piyon neye dönüşsün?', html: '<div class="ch-promo"></div>', buttons: [] });
            const box = card.querySelector('.ch-promo');
            for (const t of ['Q', 'R', 'B', 'N']) {
                const m = ms.find((x) => x.promo === t);
                const btn = BG.el('button', 'ch-pbtn');
                const c = BG.sprite(64, 64, 2, (x) => drawPieceShape(x, t.toLowerCase(), 64, true));
                c.style.width = c.style.height = '56px';
                btn.appendChild(c);
                BG.tap(btn, () => { this.closePanel(); this.play(m); });
                box.appendChild(btn);
            }
        }
        play(m) {
            if (this.pos.turn === 'w') this.history.push({ pos: this.pos, last: this.last, capW: this.capW.slice(), capB: this.capB.slice(), reps: new Map(this.reps) });
            this.sel = -1;
            this.anim = { m, t: 0 };
            BG.sfx(m.cap ? 'hit' : 'swap', 4);
        }
        finish(m) {
            if (m.cap) (isW(m.cap) ? this.capW : this.capB).push(m.cap);
            this.pos = make(this.pos, m);
            this.last = m;
            const k = key(this.pos);
            this.reps.set(k, (this.reps.get(k) || 0) + 1);
            this.moves = legal(this.pos);
            const check = inCheck(this.pos);
            if (m.cap) BG.haptic(25);
            if (!this.moves.length) return this.end(check ? (this.pos.turn === 'w' ? 'lose' : 'win') : 'draw', check ? 'Şah mat!' : 'Pat — berabere');
            if (this.pos.half >= 100) return this.end('draw', '50 hamle kuralı');
            if (this.reps.get(k) >= 3) return this.end('draw', 'Üç kez tekrar');
            const pieces = this.pos.b.filter((x) => x && x.toLowerCase() !== 'k');
            if (!pieces.length || (pieces.length === 1 && 'nbNB'.includes(pieces[0]))) return this.end('draw', 'Yetersiz taş');
            if (check) { BG.sfx('zap'); this.texts.add(this.w / 2, this.by - 16, 'Şah!', { color: '#FF6A6A', size: 24 }); }
            if (this.pos.turn === 'b') this.after(0.35, () => this.ai());
        }
        ai() {
            if (this.state !== 'play') return;
            const L = LEVELS[this.level];
            // süre sınırlı kademeli derinleşme: önceki derinliğin en iyi hamlesi önce denenir
            const t0 = performance.now();
            deadline = t0 + 1200;
            let best = null, ordered = order(this.moves.slice());
            for (let d = 1; d <= L.depth; d++) {
                let db = null, ds = -Infinity;
                try {
                    for (const m of ordered) {
                        const sc = -negamax(make(this.pos, m), d - 1, -Infinity, -ds + 0, 1, L.q) + Math.random() * L.noise;
                        if (sc > ds) { ds = sc; db = m; }
                    }
                } catch (e) {
                    if (e !== TIMEOUT) throw e;
                    break;
                }
                best = db;
                ordered = [db, ...ordered.filter((m) => m !== db)];
                if (performance.now() - t0 > 400) break;
            }
            deadline = Infinity;
            if (!best) best = ordered[0];
            if (best && best.promo) best = this.moves.find((m) => m.from === best.from && m.to === best.to && m.promo === 'q') || best;
            this.play(best);
        }
        end(res, why) {
            this.state = 'over';
            if (res === 'win') {
                BG.store.set('best.chess', BG.store.get('best.chess', 0) + 1);
                BG.sfx('win');
                this.particles.emit(this.w / 2, this.h * 0.4, { count: 70, colors: ['#FFD23F', '#fff', '#8A6A4A'], shape: 'square', speed: [120, 400], size: [3, 7], life: [0.8, 1.4], gravity: 350 });
            } else BG.sfx(res === 'draw' ? 'bad' : 'lose');
            this.after(1.1, () => this.panel({
                badge: res === 'win' ? 'KAZANDIN!' : null,
                title: res === 'win' ? 'Tebrikler!' : res === 'draw' ? 'Berabere' : 'Kaybettin',
                subtitle: `${why} · ${LEVELS[this.level].name}`,
                buttons: [
                    { label: 'Tekrar Oyna', icon: 'restart', kind: 'primary', action: () => this.start(this.level) },
                    { label: 'Zorluk Değiştir', kind: 'secondary', action: () => this.showMenu() },
                    { label: 'Ana Menü', icon: 'home', kind: 'ghost', action: () => this.exit() },
                ],
            }));
        }
        update(dt) {
            if (this.anim) {
                this.anim.t += dt / 0.22;
                if (this.anim.t >= 1) {
                    const m = this.anim.m;
                    this.anim = null;
                    BG.sfx('drop', 2);
                    this.finish(m);
                }
            }
        }
        sq(i) {
            return [this.bx + (i % 8) * this.cs, this.by + ((i / 8) | 0) * this.cs];
        }
        render(ctx) {
            const cs = this.cs;
            this.drawLayer(ctx, 'bg', (c) => {
                this.fillBg(c, '#3E2E22', '#2A1E16', '#140E0A');
                BG.roundRect(c, this.bx - 10, this.by - 10, cs * 8 + 20, cs * 8 + 20, 12);
                c.fillStyle = '#5A3A22';
                c.fill();
                c.font = `600 ${Math.max(9, cs * 0.18)}px Fredoka, sans-serif`;
                for (let r = 0; r < 8; r++) for (let k = 0; k < 8; k++) {
                    const light = (r + k) % 2 === 0;
                    c.fillStyle = light ? '#F0D9B5' : '#B58863';
                    c.fillRect(this.bx + k * cs, this.by + r * cs, cs, cs);
                    c.fillStyle = light ? '#B58863' : '#F0D9B5';
                    if (k === 0) { c.textAlign = 'left'; c.textBaseline = 'top'; c.fillText(8 - r, this.bx + k * cs + 2, this.by + r * cs + 2); }
                    if (r === 7) { c.textAlign = 'right'; c.textBaseline = 'bottom'; c.fillText('abcdefgh'[k], this.bx + (k + 1) * cs - 2, this.by + 8 * cs - 1); }
                }
            });
            const b = this.pos.b;
            const mark = (i, color) => { const [x, y] = this.sq(i); ctx.fillStyle = color; ctx.fillRect(x, y, cs, cs); };
            if (this.last) { mark(this.last.from, 'rgba(255,214,60,0.35)'); mark(this.last.to, 'rgba(255,214,60,0.45)'); }
            if (this.state !== 'menu' && inCheck(this.pos)) {
                const k = kingSq(b, this.pos.turn), [x, y] = this.sq(k);
                const g = ctx.createRadialGradient(x + cs / 2, y + cs / 2, 2, x + cs / 2, y + cs / 2, cs * 0.7);
                g.addColorStop(0, 'rgba(255,40,40,0.9)');
                g.addColorStop(1, 'rgba(255,40,40,0)');
                ctx.fillStyle = g;
                ctx.fillRect(x, y, cs, cs);
            }
            if (this.sel >= 0) {
                mark(this.sel, 'rgba(80,200,120,0.5)');
                for (const m of this.moves) {
                    if (m.from !== this.sel) continue;
                    const [x, y] = this.sq(m.to);
                    ctx.fillStyle = 'rgba(30,90,50,0.45)';
                    ctx.beginPath();
                    if (m.cap) { ctx.lineWidth = cs * 0.08; ctx.strokeStyle = 'rgba(30,90,50,0.55)'; ctx.arc(x + cs / 2, y + cs / 2, cs * 0.44, 0, Math.PI * 2); ctx.stroke(); }
                    else { ctx.arc(x + cs / 2, y + cs / 2, cs * 0.15, 0, Math.PI * 2); ctx.fill(); }
                }
            }
            for (let i = 0; i < 64; i++) {
                if (!b[i]) continue;
                if (this.anim && (i === this.anim.m.from || i === this.anim.m.to)) { if (i === this.anim.m.to && this.anim.m.cap) { const [x, y] = this.sq(i); ctx.globalAlpha = 1 - this.anim.t; ctx.drawImage(this.sprite(b[i]), x, y, cs, cs); ctx.globalAlpha = 1; } continue; }
                const [x, y] = this.sq(i);
                ctx.drawImage(this.sprite(b[i]), x, y, cs, cs);
            }
            if (this.anim) {
                const m = this.anim.m, [x0, y0] = this.sq(m.from), [x1, y1] = this.sq(m.to), k = BG.ease.inOutQuad(Math.min(1, this.anim.t));
                if (m.castle) {
                    const row = (m.from / 8) | 0, rf = m.castle === 'K' ? row * 8 + 7 : row * 8, rt = m.castle === 'K' ? row * 8 + 5 : row * 8 + 3;
                    const [a0, b0] = this.sq(rf), [a1, b1] = this.sq(rt);
                    ctx.drawImage(this.sprite(b[rf]), BG.lerp(a0, a1, k), BG.lerp(b0, b1, k), cs, cs);
                }
                ctx.drawImage(this.sprite(m.piece), BG.lerp(x0, x1, k), BG.lerp(y0, y1, k) - Math.sin(k * Math.PI) * 6, cs, cs);
            }
            // alınan taşlar
            const row = (list, y) => list.forEach((p, i) => ctx.drawImage(this.sprite(p), this.bx + i * cs * 0.42, y, cs * 0.5, cs * 0.5));
            row(this.capW, this.by - 12 - cs * 0.5);
            row(this.capB, this.by + cs * 8 + 12);
            this.particles.draw(ctx);
            this.texts.draw(ctx);
            if (this.state === 'play' && this.pos.turn === 'b' && !this.anim) {
                ctx.font = '600 14px Fredoka, sans-serif';
                ctx.textAlign = 'right';
                ctx.fillStyle = 'rgba(255,255,255,0.8)';
                ctx.fillText('Rakip düşünüyor…', this.bx + cs * 8, this.by - 18);
            }
        }
        canPause() {
            return this.state === 'play';
        }
    }

    BG.register('chess', Chess);
    Chess.engine = { initPos, legal, make, negamax, inCheck };
})();
