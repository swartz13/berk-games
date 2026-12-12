/**
 * Dama (Türk daması) — taşlar ileri ve yana gider, yeme zorunlu ve en çok taşı alan hamle seçilmeli,
 * son sıraya ulaşan taş dama olur (uçan dama), çoklu yemede 180° geri dönülemez.
 * Oyuncu: alt taraf (1/2), bilgisayar: üst taraf (-1/-2).
 */
(function () {
    'use strict';
    const LEVELS = { easy: { name: 'Kolay', depth: 1, noise: 120 }, normal: { name: 'Orta', depth: 2, noise: 25 }, hard: { name: 'Zor', depth: 4, noise: 0 } };
    const DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];

    // ---------------------------------------------------------------- kural motoru
    function initBoard() {
        const b = new Array(64).fill(0);
        for (let c = 0; c < 8; c++) { b[1 * 8 + c] = -1; b[2 * 8 + c] = -1; b[5 * 8 + c] = 1; b[6 * 8 + c] = 1; }
        return b;
    }
    const inb = (r, c) => r >= 0 && c >= 0 && r < 8 && c < 8;
    function genMoves(b, side) {
        const caps = [];
        let best = 0;
        for (let i = 0; i < 64; i++) {
            const p = b[i];
            if (!p || Math.sign(p) !== side) continue;
            const king = Math.abs(p) === 2;
            const r0 = (i / 8) | 0, c0 = i % 8;
            const dirs = king ? DIRS : DIRS.filter(([dr]) => dr !== side); // taş geri gidemez (oyuncu ileri = -1)
            const dfs = (bb, r, c, path, taken, lastDir) => {
                let extended = false;
                for (const d of dirs) {
                    if (lastDir && d[0] === -lastDir[0] && d[1] === -lastDir[1]) continue;
                    if (king) {
                        let rr = r + d[0], cc = c + d[1];
                        while (inb(rr, cc) && bb[rr * 8 + cc] === 0) { rr += d[0]; cc += d[1]; }
                        if (!inb(rr, cc) || Math.sign(bb[rr * 8 + cc]) !== -side) continue;
                        const er = rr, ec = cc;
                        rr += d[0]; cc += d[1];
                        while (inb(rr, cc) && bb[rr * 8 + cc] === 0) {
                            const nb = bb.slice();
                            nb[er * 8 + ec] = 0;
                            nb[r * 8 + c] = 0;
                            nb[rr * 8 + cc] = p;
                            extended = true;
                            dfs(nb, rr, cc, path.concat([rr * 8 + cc]), taken.concat([er * 8 + ec]), d);
                            rr += d[0]; cc += d[1];
                        }
                    } else {
                        const er = r + d[0], ec = c + d[1], lr = r + 2 * d[0], lc = c + 2 * d[1];
                        if (!inb(lr, lc) || Math.sign(bb[er * 8 + ec]) !== -side || bb[lr * 8 + lc] !== 0) continue;
                        const nb = bb.slice();
                        nb[er * 8 + ec] = 0;
                        nb[r * 8 + c] = 0;
                        nb[lr * 8 + lc] = p;
                        extended = true;
                        dfs(nb, lr, lc, path.concat([lr * 8 + lc]), taken.concat([er * 8 + ec]), d);
                    }
                }
                if (!extended && taken.length) {
                    if (taken.length > best) { best = taken.length; caps.length = 0; }
                    if (taken.length === best) caps.push({ from: i, path, taken });
                }
            };
            dfs(b, r0, c0, [i], [], null);
        }
        if (caps.length) return caps;
        const moves = [];
        for (let i = 0; i < 64; i++) {
            const p = b[i];
            if (!p || Math.sign(p) !== side) continue;
            const king = Math.abs(p) === 2;
            const r = (i / 8) | 0, c = i % 8;
            for (const d of DIRS) {
                if (!king && d[0] === side) continue;
                let rr = r + d[0], cc = c + d[1];
                while (inb(rr, cc) && b[rr * 8 + cc] === 0) {
                    moves.push({ from: i, path: [i, rr * 8 + cc], taken: [] });
                    if (!king) break;
                    rr += d[0]; cc += d[1];
                }
            }
        }
        return moves;
    }
    function applyMove(b, m) {
        const nb = b.slice();
        const p = nb[m.from];
        nb[m.from] = 0;
        for (const t of m.taken) nb[t] = 0;
        const to = m.path[m.path.length - 1];
        const row = (to / 8) | 0;
        nb[to] = Math.abs(p) === 1 && ((p > 0 && row === 0) || (p < 0 && row === 7)) ? p * 2 : p;
        return nb;
    }
    function evaluate(b) {
        // bilgisayar (-1) açısından
        let s = 0;
        for (let i = 0; i < 64; i++) {
            const p = b[i];
            if (!p) continue;
            const r = (i / 8) | 0;
            let v = Math.abs(p) === 2 ? 320 : 100 + (p > 0 ? 6 - r : r - 1) * 4;
            const c = i % 8;
            if (c === 0 || c === 7) v += 3;
            s += p < 0 ? v : -v;
        }
        return s;
    }
    function search(b, side, depth, alpha, beta) {
        const moves = genMoves(b, side);
        if (!moves.length) return { score: -100000 - depth };
        if (depth === 0) return { score: evaluate(b) * -side };
        moves.sort((a, c) => c.taken.length - a.taken.length);
        let best = null, bestScore = -Infinity;
        for (const m of moves) {
            // yemede ek derinlik (yatay etkisini azaltır)
            const sc = -search(applyMove(b, m), -side, depth - 1, -beta, -alpha).score;
            if (sc > bestScore) { bestScore = sc; best = m; }
            if (sc > alpha) alpha = sc;
            if (alpha >= beta) break;
        }
        return { score: bestScore, move: best };
    }

    class Dama extends BG.Game {
        constructor(host, meta) {
            super(host, meta);
            this.hudEl = this.hud(`<div class="g-pill"><small>Rakip</small><b class="ai">16</b></div><div class="g-pill"><small>Sıra</small><b class="tn">Sen</b></div><div class="g-pill"><small>Sen</small><b class="me">16</b></div>`);
            this.$ai = this.hudEl.querySelector('.ai');
            this.$me = this.hudEl.querySelector('.me');
            this.$tn = this.hudEl.querySelector('.tn');
            const ctl = BG.el('div', 'tt-ctl');
            ctl.innerHTML = `<button data-a="undo" style="width:auto;padding:0 18px;display:flex;gap:6px;align-items:center">${BG.icon.undo}<span>Geri Al</span></button><button data-a="new" style="width:auto;padding:0 18px;display:flex;gap:6px;align-items:center">${BG.icon.restart}<span>Yeni Oyun</span></button>`;
            ctl.querySelectorAll('button').forEach((b) => BG.tap(b, () => (b.dataset.a === 'undo' ? this.undo() : this.showMenu())));
            this.ui.appendChild(ctl);
            this.board = initBoard();
            this.state = 'menu';
            this.anim = null;
            this.showMenu();
        }
        showMenu() {
            this.state = 'menu';
            this.panel({
                title: 'Dama',
                subtitle: 'Türk daması: taşlar ileri ve yana gider, yemek zorunludur.',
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
            this.board = initBoard();
            this.turn = 1;
            this.history = [];
            this.sel = -1;
            this.quiet = 0;
            this.state = 'play';
            this.anim = null;
            this.refresh();
        }
        refresh() {
            this.moves = this.turn === 1 && this.state === 'play' ? genMoves(this.board, 1) : [];
            let me = 0, ai = 0;
            for (const p of this.board) { if (p > 0) me++; else if (p < 0) ai++; }
            this.$me.textContent = me;
            this.$ai.textContent = ai;
            this.$tn.textContent = this.turn === 1 ? 'Sen' : 'Rakip';
        }
        undo() {
            if (this.state !== 'play' || this.anim || this.turn !== 1) return;
            const h = this.history.pop();
            if (!h) return BG.sfx('bad');
            this.board = h;
            this.sel = -1;
            BG.sfx('whoosh');
            this.refresh();
        }
        onResize() {
            const top = BG.insets.top + 126, bottom = this.h - 90 - BG.insets.bottom;
            this.cs = Math.floor(Math.min((this.w - 16) / 8, (bottom - top) / 8));
            this.bx = Math.round((this.w - this.cs * 8) / 2);
            this.by = Math.round(top + (bottom - top - this.cs * 8) / 2);
        }
        onDown(x, y) {
            if (this.state !== 'play' || this.turn !== 1 || this.anim) return;
            const c = Math.floor((x - this.bx) / this.cs), r = Math.floor((y - this.by) / this.cs);
            if (!inb(r, c)) return;
            const i = r * 8 + c;
            if (this.board[i] > 0) {
                if (this.moves.some((m) => m.from === i)) { this.sel = i; BG.sfx('click'); }
                else { BG.sfx('bad'); this.hintCaps = 1; }
                return;
            }
            if (this.sel >= 0) {
                const m = this.moves.find((mm) => mm.from === this.sel && mm.path[mm.path.length - 1] === i);
                if (m) this.play(m);
                else BG.sfx('bad');
            }
        }
        play(m) {
            if (this.turn === 1) this.history.push(this.board.slice());
            this.sel = -1;
            this.anim = { m, step: 0, t: 0, piece: this.board[m.from], board: this.board.slice() };
            this.anim.board[m.from] = 0;
            BG.sfx('swap');
        }
        finishMove(m) {
            const before = this.board;
            this.board = applyMove(before, m);
            this.quiet = m.taken.length || Math.abs(before[m.from]) === 1 ? 0 : this.quiet + 1;
            if (Math.abs(this.board[m.path[m.path.length - 1]]) === 2 && Math.abs(before[m.from]) === 1) {
                const to = m.path[m.path.length - 1];
                const [x, y] = this.cc(to);
                this.particles.emit(x, y, { count: 24, colors: ['#FFD23F', '#fff'], shape: 'star', speed: [60, 200], size: [3, 6], life: [0.5, 0.9], gravity: 100 });
                this.texts.add(x, y - 20, 'DAMA!', { color: '#FFD23F', size: 22 });
                BG.sfx('power');
            }
            this.turn = -this.turn;
            this.refresh();
            const next = genMoves(this.board, this.turn);
            if (!next.length) return this.end(this.turn === 1 ? 'lose' : 'win');
            if (this.quiet >= 60) return this.end('draw');
            if (this.turn === -1) this.after(0.45, () => this.aiMove());
        }
        aiMove() {
            if (this.state !== 'play') return;
            const L = LEVELS[this.level];
            const moves = genMoves(this.board, -1);
            let pick;
            if (L.noise > 50 && Math.random() < 0.45) pick = BG.pick(moves.filter((m) => m.taken.length === moves[0].taken.length) || moves);
            else {
                let best = -Infinity;
                for (const m of moves) {
                    const sc = -search(applyMove(this.board, m), 1, L.depth - 1, -Infinity, Infinity).score + Math.random() * L.noise;
                    if (sc > best) { best = sc; pick = m; }
                }
            }
            this.play(pick || moves[0]);
        }
        end(res) {
            this.state = 'over';
            if (res === 'win') {
                BG.store.set('best.dama', BG.store.get('best.dama', 0) + 1);
                BG.sfx('win');
                this.particles.emit(this.w / 2, this.h * 0.4, { count: 70, colors: ['#FFD23F', '#fff', '#E05A4A'], shape: 'square', speed: [120, 400], size: [3, 7], life: [0.8, 1.4], gravity: 350 });
            } else BG.sfx(res === 'draw' ? 'bad' : 'lose');
            this.after(1, () => this.panel({
                badge: res === 'win' ? 'KAZANDIN!' : null,
                title: res === 'win' ? 'Tebrikler!' : res === 'draw' ? 'Berabere' : 'Kaybettin',
                subtitle: `Zorluk: ${LEVELS[this.level].name}`,
                buttons: [
                    { label: 'Tekrar Oyna', icon: 'restart', kind: 'primary', action: () => this.start(this.level) },
                    { label: 'Zorluk Değiştir', kind: 'secondary', action: () => this.showMenu() },
                    { label: 'Ana Menü', icon: 'home', kind: 'ghost', action: () => this.exit() },
                ],
            }));
        }
        cc(i) {
            return [this.bx + ((i % 8) + 0.5) * this.cs, this.by + (((i / 8) | 0) + 0.5) * this.cs];
        }
        update(dt) {
            if (this.hintCaps > 0) this.hintCaps -= dt;
            const a = this.anim;
            if (!a) return;
            a.t += dt / (a.m.taken.length ? 0.22 : 0.18);
            if (a.t >= 1) {
                // bir adım tamam
                if (a.m.taken[a.step] != null) {
                    const t = a.m.taken[a.step];
                    a.board[t] = 0;
                    const [x, y] = this.cc(t);
                    this.particles.emit(x, y, { count: 14, colors: ['#fff', '#E05A4A', '#333'], speed: [60, 200], size: [2, 5], life: [0.3, 0.6], gravity: 300 });
                    BG.sfx('hit', 4);
                    BG.haptic(25);
                }
                a.step++;
                a.t = 0;
                if (a.step >= a.m.path.length - 1) {
                    this.anim = null;
                    BG.sfx('drop', 3);
                    this.finishMove(a.m);
                }
            }
        }
        drawPiece(ctx, x, y, p, scale = 1) {
            this.pc = this.pc || {};
            const key = p + ':' + this.cs;
            const S = this.cs;
            if (!this.pc[key]) this.pc[key] = BG.sprite(S, S, this.dpr, (c) => this.paintPiece(c, S / 2 - 1, S / 2 - 2, p));
            const sz = S * scale;
            ctx.drawImage(this.pc[key], x - sz / 2 + scale, y - sz / 2 + 2 * scale, sz, sz);
        }
        paintPiece(ctx, x, y, p, scale = 1) {
            const R = this.cs * 0.4 * scale;
            const mine = p > 0;
            ctx.fillStyle = 'rgba(0,0,0,0.3)';
            ctx.beginPath();
            ctx.arc(x + 2, y + 4, R, 0, Math.PI * 2);
            ctx.fill();
            const g = ctx.createRadialGradient(x - R * 0.3, y - R * 0.35, R * 0.1, x, y, R);
            if (mine) { g.addColorStop(0, '#FFFFFF'); g.addColorStop(1, '#D9CFB8'); }
            else { g.addColorStop(0, '#5A5A6A'); g.addColorStop(1, '#141418'); }
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(x, y, R, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = mine ? 'rgba(120,100,70,0.5)' : 'rgba(255,255,255,0.18)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(x, y, R * 0.68, 0, Math.PI * 2);
            ctx.stroke();
            if (Math.abs(p) === 2) {
                ctx.fillStyle = '#FFC21A';
                ctx.beginPath();
                const s = R * 0.5;
                ctx.moveTo(x - s, y + s * 0.45);
                ctx.lineTo(x - s, y - s * 0.35);
                ctx.lineTo(x - s * 0.5, y + s * 0.05);
                ctx.lineTo(x, y - s * 0.55);
                ctx.lineTo(x + s * 0.5, y + s * 0.05);
                ctx.lineTo(x + s, y - s * 0.35);
                ctx.lineTo(x + s, y + s * 0.45);
                ctx.closePath();
                ctx.fill();
            }
        }
        render(ctx) {
            this.drawLayer(ctx, 'bg', (c) => {
                this.fillBg(c, '#4A1F1A', '#2E1210', '#160806');
                const cs = this.cs;
                BG.roundRect(c, this.bx - 8, this.by - 8, cs * 8 + 16, cs * 8 + 16, 12);
                c.fillStyle = '#6B3A1E';
                c.fill();
                for (let r = 0; r < 8; r++) for (let k = 0; k < 8; k++) {
                    c.fillStyle = (r + k) % 2 ? '#B97A45' : '#E9C38E';
                    c.fillRect(this.bx + k * cs, this.by + r * cs, cs, cs);
                }
            });
            const cs = this.cs;
            const board = this.anim ? this.anim.board : this.board;
            // son hamle / seçim / hedefler
            if (this.state === 'play' && this.turn === 1 && !this.anim) {
                const capturing = this.moves.length && this.moves[0].taken.length;
                for (const m of this.moves) {
                    if (capturing || this.hintCaps > 0) {
                        const [x, y] = this.cc(m.from);
                        ctx.strokeStyle = `rgba(255,214,60,${capturing ? 0.9 : 0.6})`;
                        ctx.lineWidth = 3;
                        ctx.beginPath();
                        ctx.arc(x, y, cs * 0.46, 0, Math.PI * 2);
                        ctx.stroke();
                    }
                }
                if (this.sel >= 0) {
                    const [sx, sy] = this.cc(this.sel);
                    ctx.fillStyle = 'rgba(80,200,120,0.45)';
                    ctx.fillRect(sx - cs / 2, sy - cs / 2, cs, cs);
                    for (const m of this.moves) {
                        if (m.from !== this.sel) continue;
                        const [x, y] = this.cc(m.path[m.path.length - 1]);
                        ctx.fillStyle = 'rgba(40,140,80,0.6)';
                        ctx.beginPath();
                        ctx.arc(x, y, cs * 0.16, 0, Math.PI * 2);
                        ctx.fill();
                    }
                }
            }
            for (let i = 0; i < 64; i++) {
                if (!board[i]) continue;
                const [x, y] = this.cc(i);
                this.drawPiece(ctx, x, y, board[i]);
            }
            if (this.anim) {
                const a = this.anim, p0 = a.m.path[a.step], p1 = a.m.path[a.step + 1];
                const [x0, y0] = this.cc(p0), [x1, y1] = this.cc(p1);
                const k = BG.ease.inOutQuad(Math.min(1, a.t));
                this.drawPiece(ctx, BG.lerp(x0, x1, k), BG.lerp(y0, y1, k) - Math.sin(k * Math.PI) * (a.m.taken.length ? 14 : 4), a.piece, 1.08);
            }
            this.particles.draw(ctx);
            this.texts.draw(ctx);
            if (this.turn === -1 && this.state === 'play' && !this.anim) {
                ctx.font = '600 15px Fredoka, sans-serif';
                ctx.textAlign = 'center';
                ctx.fillStyle = 'rgba(255,255,255,0.8)';
                ctx.fillText('Rakip düşünüyor…', this.w / 2, this.by - 14);
            }
        }
        canPause() {
            return this.state === 'play';
        }
    }

    BG.register('dama', Dama);
    Dama.engine = { initBoard, genMoves, applyMove, search };
})();
