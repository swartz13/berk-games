/**
 * Candy Saga — oyun mantığı (görüntüden bağımsız; Node'da bot testleri için de çalışır).
 *
 * Model her hamleyi senkron olarak sonuna kadar çözer ve görüntü katmanının oynatacağı
 * "faz" listesini üretir: swap, clear, fall, collect, transform, shuffle, choc, text.
 *
 * Yerleşim karakterleri:
 *   _ boş (tahta dışı)   . normal hücre     j jöle   J çift jöle
 *   1-5 krema (katman)   a-e kremanın altında jöle (1-5 katman)
 *   C çikolata           c çikolata + jöle
 *   L kilitli şeker      k kilitli şeker + jöle
 */
(function (root) {
    'use strict';

    const K = { N: 0, SH: 1, SV: 2, WR: 3, BOMB: 4, ING: 5 };
    const isStriped = (k) => k.kind === K.SH || k.kind === K.SV;
    const isSpecialSW = (k) => k.kind === K.SH || k.kind === K.SV || k.kind === K.WR;

    const PTS = { match3: 60, match4: 120, match5: 200, special: 60, jelly: 1000, frost: 20, choc: 20, lock: 20, ingredient: 10000, sugarMove: 1000 };

    class CandyModel {
        constructor(def, rng) {
            this.def = def;
            this.rng = rng || Math.random;
            this.nextId = 1;
            this.colors = def.colors || 5;
            const L = def.layout;
            this.rows = L.length;
            this.cols = Math.max(...L.map((s) => s.length));
            this.cells = [];
            this.grid = [];
            this.jellyLeft = 0;
            for (let r = 0; r < this.rows; r++) {
                this.cells.push([]);
                this.grid.push([]);
                for (let c = 0; c < this.cols; c++) {
                    const ch = L[r][c] || '_';
                    const cell = { on: ch !== '_', jelly: 0, frost: 0, choc: false, lock: false };
                    if (ch === 'j') cell.jelly = 1;
                    else if (ch === 'J') cell.jelly = 2;
                    else if (ch >= '1' && ch <= '5') cell.frost = +ch;
                    else if (ch >= 'a' && ch <= 'e') { cell.frost = ch.charCodeAt(0) - 96; cell.jelly = 1; }
                    else if (ch === 'C') cell.choc = true;
                    else if (ch === 'c') { cell.choc = true; cell.jelly = 1; }
                    else if (ch === 'L') cell.lock = true;
                    else if (ch === 'k') { cell.lock = true; cell.jelly = 1; }
                    this.jellyLeft += cell.jelly;
                    this.cells[r].push(cell);
                    this.grid[r].push(null);
                }
            }
            this.movesLeft = def.moves;
            this.movesUsed = 0;
            this.score = 0;
            this.goal = def.goal;
            this.ingrCollected = 0;
            this.ingrGot = [0, 0];
            this.ingrSpawned = 0;
            this.order = {};
            if (this.goal.type === 'order') for (const k in this.goal.items) this.order[k] = 0;
            this.phaseNo = 0;
            this.fillInitial();
        }

        // ------------------------------------------------------------ yardımcılar
        rnd(n) { return Math.floor(this.rng() * n); }
        inb(r, c) { return r >= 0 && c >= 0 && r < this.rows && c < this.cols; }
        blocked(cell) { return cell.frost > 0 || cell.choc; }
        isSlot(r, c) { // aday boş yuva
            const cell = this.cells[r][c];
            return cell.on && !this.blocked(cell) && !this.grid[r][c];
        }
        movable(r, c) {
            if (!this.inb(r, c)) return false;
            const cell = this.cells[r][c];
            return cell.on && !this.blocked(cell) && !cell.lock && !!this.grid[r][c];
        }
        mk(color, kind = K.N) { return { id: this.nextId++, color, kind, armed: 0, radius: 1 }; }
        colorAt(r, c) {
            const k = this.grid[r][c];
            if (!k || k.kind === K.BOMB || k.kind === K.ING) return -1;
            const cell = this.cells[r][c];
            if (this.blocked(cell)) return -1;
            return k.color;
        }

        // ------------------------------------------------------------ başlangıç
        fillInitial() {
            for (let attempt = 0; attempt < 60; attempt++) {
                for (let r = 0; r < this.rows; r++) {
                    for (let c = 0; c < this.cols; c++) {
                        const cell = this.cells[r][c];
                        this.grid[r][c] = null;
                        if (!cell.on || this.blocked(cell)) continue;
                        let col, tries = 0;
                        do {
                            col = this.rnd(this.colors);
                            tries++;
                        } while (tries < 30 && ((c >= 2 && this.colorAt(r, c - 1) === col && this.colorAt(r, c - 2) === col) || (r >= 2 && this.colorAt(r - 1, c) === col && this.colorAt(r - 2, c) === col)));
                        this.grid[r][c] = this.mk(col);
                    }
                }
                if (this.findGroups().length === 0 && this.findMoves(true).length > 0) break;
            }
            if (this.goal.type === 'ingredients') {
                const first = Math.min(this.goal.count, this.goal.count >= 3 ? 2 : 1);
                for (let i = 0; i < first; i++) this.placeIngredientTop();
            }
        }
        placeIngredientTop() {
            // en üstteki hareketli hücrelerden birine malzeme koy
            const cands = [];
            for (let c = 0; c < this.cols; c++) {
                for (let r = 0; r < this.rows; r++) {
                    const cell = this.cells[r][c];
                    if (!cell.on) continue;
                    if (this.movable(r, c) && this.grid[r][c].kind === K.N) cands.push([r, c]);
                    break;
                }
            }
            if (!cands.length) return;
            const [r, c] = cands[this.rnd(cands.length)];
            this.grid[r][c] = this.mk(-1, K.ING);
            this.grid[r][c].ingr = this.ingrSpawned % 2;
            this.ingrSpawned++;
        }
        ingredientsOnBoard() {
            let n = 0;
            for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) if (this.grid[r][c] && this.grid[r][c].kind === K.ING) n++;
            return n;
        }

        // ------------------------------------------------------------ eşleşme bulma
        findGroups() {
            const runs = [];
            for (let r = 0; r < this.rows; r++) {
                let c = 0;
                while (c < this.cols) {
                    const col = this.colorAt(r, c);
                    if (col < 0) { c++; continue; }
                    let e = c + 1;
                    while (e < this.cols && this.colorAt(r, e) === col) e++;
                    if (e - c >= 3) {
                        const cells = [];
                        for (let i = c; i < e; i++) cells.push([r, i]);
                        runs.push({ dir: 'h', color: col, cells });
                    }
                    c = e;
                }
            }
            for (let c = 0; c < this.cols; c++) {
                let r = 0;
                while (r < this.rows) {
                    const col = this.colorAt(r, c);
                    if (col < 0) { r++; continue; }
                    let e = r + 1;
                    while (e < this.rows && this.colorAt(e, c) === col) e++;
                    if (e - r >= 3) {
                        const cells = [];
                        for (let i = r; i < e; i++) cells.push([i, c]);
                        runs.push({ dir: 'v', color: col, cells });
                    }
                    r = e;
                }
            }
            if (!runs.length) return [];
            // ortak hücreli koşuları birleştir
            const parent = runs.map((_, i) => i);
            const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
            const owner = new Map();
            runs.forEach((run, i) => {
                for (const [r, c] of run.cells) {
                    const key = r * 32 + c;
                    if (owner.has(key)) parent[find(i)] = find(owner.get(key));
                    else owner.set(key, i);
                }
            });
            const groups = new Map();
            runs.forEach((run, i) => {
                const g = find(i);
                if (!groups.has(g)) groups.set(g, { color: run.color, runs: [], keys: new Set(), cells: [] });
                const G = groups.get(g);
                G.runs.push(run);
                for (const [r, c] of run.cells) {
                    const key = r * 32 + c;
                    if (!G.keys.has(key)) { G.keys.add(key); G.cells.push([r, c]); }
                }
            });
            return [...groups.values()];
        }

        /** Grup için oluşacak özel şekeri ve konumunu belirle. */
        decideSpecial(G, swap) {
            let maxLen = 0, hasH = false, hasV = false, longest = null;
            for (const run of G.runs) {
                if (run.cells.length > maxLen) { maxLen = run.cells.length; longest = run; }
                if (run.dir === 'h') hasH = true; else hasV = true;
            }
            let kind = null;
            if (maxLen >= 5) kind = K.BOMB;
            else if (hasH && hasV) kind = K.WR;
            else if (maxLen === 4) {
                if (swap && (G.keys.has(swap.a[0] * 32 + swap.a[1]) || G.keys.has(swap.b[0] * 32 + swap.b[1]))) kind = swap.a[0] === swap.b[0] ? K.SV : K.SH;
                else kind = longest.dir === 'h' ? K.SV : K.SH;
            }
            if (kind == null) return null;
            const ok = ([r, c]) => !this.cells[r][c].lock && this.grid[r][c] && this.grid[r][c].kind === K.N;
            let pos = null;
            if (swap) {
                for (const p of [swap.b, swap.a]) if (G.keys.has(p[0] * 32 + p[1]) && ok(p)) { pos = p; break; }
            }
            if (!pos && kind === K.WR) {
                // kesişim hücresi
                const hKeys = new Set();
                G.runs.filter((x) => x.dir === 'h').forEach((x) => x.cells.forEach(([r, c]) => hKeys.add(r * 32 + c)));
                for (const run of G.runs) if (run.dir === 'v') for (const p of run.cells) if (hKeys.has(p[0] * 32 + p[1]) && ok(p)) { pos = p; break; }
            }
            if (!pos) {
                const mid = longest.cells[Math.floor((longest.cells.length - 1) / 2)];
                if (ok(mid)) pos = mid;
            }
            if (!pos) pos = G.cells.find(ok) || null;
            if (!pos) return null;
            return { kind, pos };
        }

        // ------------------------------------------------------------ faz kaydı
        push(phases, ph) {
            ph.snap = { score: this.score, jelly: this.jellyLeft, ingr: this.ingrCollected, ingrGot: [...this.ingrGot], order: { ...this.order }, moves: this.movesLeft };
            phases.push(ph);
        }
        beginClear(cascade) {
            this.phaseNo++;
            this.P = { t: 'clear', cascade, removed: [], fx: [], cells: [], created: [], scores: [], hit: new Set(), q: [] };
            return this.P;
        }
        cellSnap(r, c, delay) {
            const cell = this.cells[r][c];
            this.P.cells.push({ r, c, delay, jelly: cell.jelly, frost: cell.frost, choc: cell.choc, lock: cell.lock });
        }
        addScore(pts, r, c, color) {
            this.score += pts;
            if (this.P) this.P.scores.push({ r, c, pts, color });
        }
        count(key, n = 1) {
            if (key in this.order) this.order[key] += n;
        }

        /** Bir hücreye vuruş. gen: zincir kuşağı (görsel gecikme için). */
        hit(r, c, gen, how = 'pop') {
            if (!this.inb(r, c)) return;
            const cell = this.cells[r][c];
            if (!cell.on) return;
            const key = r * 32 + c;
            if (this.P.hit.has(key)) return;
            this.P.hit.add(key);
            const delay = gen * 0.1;
            if (cell.frost > 0) {
                cell.frost--;
                this.count('frost');
                this.addScore(PTS.frost, r, c);
                this.cellSnap(r, c, delay);
                return;
            }
            if (cell.choc) {
                cell.choc = false;
                this.chocHit = true;
                this.count('choc');
                this.addScore(PTS.choc, r, c);
                this.cellSnap(r, c, delay);
                return;
            }
            const k = this.grid[r][c];
            if (!k) return;
            if (cell.lock) {
                cell.lock = false;
                this.count('lock');
                this.addScore(PTS.lock, r, c);
                this.cellSnap(r, c, delay);
                return;
            }
            if (k.kind === K.ING) return;
            if (k.kind !== K.N && !k.used) {
                if (k.kind === K.WR && !k.armed) {
                    k.armed = this.phaseNo;
                    this.P.q.push({ k, r, c, gen: gen + 1, first: true });
                    this.P.fx.push({ k: 'arm', r, c, id: k.id, delay });
                    return; // ilk patlamada yerinde kalır
                }
                k.used = true;
                this.P.q.push({ k, r, c, gen: gen + 1 });
            }
            this.remove(r, c, delay, how);
        }
        remove(r, c, delay, how = 'pop', to = null) {
            const k = this.grid[r][c];
            if (!k) return;
            this.grid[r][c] = null;
            this.P.removed.push({ id: k.id, r, c, delay, how, color: k.color, kind: k.kind, to });
            if (k.color >= 0) this.count('c' + k.color);
            const cell = this.cells[r][c];
            if (cell.jelly > 0) {
                cell.jelly--;
                this.jellyLeft--;
                this.addScore(PTS.jelly, r, c);
                this.cellSnap(r, c, delay);
            }
        }
        /** Eşleşmenin komşusundaki krema/çikolatayı kır. */
        hitAdjacentBlockers(r, c, gen) {
            for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                const rr = r + dr, cc = c + dc;
                if (!this.inb(rr, cc)) continue;
                const cell = this.cells[rr][cc];
                if (cell.on && this.blocked(cell)) this.hit(rr, cc, gen);
            }
        }

        /** Özel şekerin etkisi */
        activate(item) {
            const { k, r, c, gen } = item;
            const delay = gen * 0.1;
            switch (k.kind) {
                case K.SH:
                    this.count('striped');
                    this.P.fx.push({ k: 'row', r, c, color: k.color, delay });
                    this.addScore(PTS.special * 2, r, c, k.color);
                    for (let i = 1; i < this.cols; i++) {
                        this.hit(r, c - i, gen + i * 0.35, 'zap');
                        this.hit(r, c + i, gen + i * 0.35, 'zap');
                    }
                    break;
                case K.SV:
                    this.count('striped');
                    this.P.fx.push({ k: 'col', r, c, color: k.color, delay });
                    this.addScore(PTS.special * 2, r, c, k.color);
                    for (let i = 1; i < this.rows; i++) {
                        this.hit(r - i, c, gen + i * 0.35, 'zap');
                        this.hit(r + i, c, gen + i * 0.35, 'zap');
                    }
                    break;
                case K.WR: {
                    const R = k.radius || 1;
                    if (item.first) this.count('wrapped');
                    this.P.fx.push({ k: 'boom', r, c, radius: R, color: k.color, delay });
                    this.addScore(270 * R, r, c, k.color);
                    for (let dr = -R; dr <= R; dr++) for (let dc = -R; dc <= R; dc++) if (dr || dc) this.hit(r + dr, c + dc, gen + 0.5, 'boom');
                    break;
                }
                case K.BOMB: {
                    this.count('bomb');
                    const color = item.color != null ? item.color : this.commonColor();
                    const targets = [];
                    for (let rr = 0; rr < this.rows; rr++) for (let cc = 0; cc < this.cols; cc++) if (this.colorAt(rr, cc) === color) targets.push([rr, cc]);
                    this.P.fx.push({ k: 'bomb', r, c, targets, color, delay });
                    this.addScore(500, r, c, color);
                    targets.forEach(([rr, cc], i) => this.hit(rr, cc, gen + 1 + i * 0.08, 'zap'));
                    break;
                }
                default:
            }
        }
        commonColor() {
            const cnt = new Array(this.colors).fill(0);
            for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) {
                const col = this.colorAt(r, c);
                if (col >= 0) cnt[col]++;
            }
            let best = 0;
            for (let i = 1; i < cnt.length; i++) if (cnt[i] > cnt[best]) best = i;
            return best;
        }
        runQueue() {
            const q = this.P.q;
            let guard = 0;
            while (q.length && guard++ < 500) {
                q.sort((a, b) => a.gen - b.gen);
                this.activate(q.shift());
            }
        }
        endClear(phases) {
            this.runQueue();
            const P = this.P;
            delete P.hit;
            delete P.q;
            this.P = null;
            if (P.removed.length || P.fx.length || P.cells.length || P.created.length) this.push(phases, P);
        }

        // ------------------------------------------------------------ yerçekimi
        /** Hücre dikey yoldan doldurulabilir mi (üstten şeker / doğma noktası)? */
        canFillVert(r, c) {
            for (let rr = r - 1; rr >= 0; rr--) {
                const cell = this.cells[rr][c];
                if (!cell.on) continue;
                if (this.blocked(cell) || cell.lock) return false;
                if (this.grid[rr][c]) return true;
            }
            return true;
        }
        spawnCandy() {
            if (this.goal.type === 'ingredients' && this.ingrSpawned < this.goal.count) {
                const on = this.ingredientsOnBoard() + this._spawnedIngrNow;
                const maxOn = this.goal.count >= 3 ? 2 : 1;
                if (on < maxOn && this.rng() < (on === 0 ? 0.3 : 0.05)) {
                    const k = this.mk(-1, K.ING);
                    k.ingr = this.ingrSpawned % 2;
                    this.ingrSpawned++;
                    this._spawnedIngrNow++;
                    return k;
                }
            }
            return this.mk(this.rnd(this.colors));
        }
        settle(phases) {
            const paths = new Map();
            const spawns = [];
            const spawnCount = new Array(this.cols).fill(0);
            this._spawnedIngrNow = 0;
            const addPath = (k, from, to) => {
                let p = paths.get(k.id);
                if (!p) { p = [from]; paths.set(k.id, p); }
                p.push(to);
            };
            let changed = true, guard = 0;
            while (changed && guard++ < 400) {
                changed = false;
                // dikey düşüş
                for (let c = 0; c < this.cols; c++) {
                    for (let r = this.rows - 1; r >= 0; r--) {
                        if (!this.isSlot(r, c)) continue;
                        let rr = r - 1;
                        while (rr >= 0 && (!this.cells[rr][c].on || this.isSlot(rr, c))) rr--;
                        if (rr < 0) {
                            const k = this.spawnCandy();
                            this.grid[r][c] = k;
                            spawnCount[c]++;
                            const sp = { id: k.id, color: k.color, kind: k.kind, ingr: k.ingr, r, c, from: [this.topRow(c) - spawnCount[c], c] };
                            spawns.push(sp);
                            paths.set(k.id, [sp.from, [r, c]]);
                            changed = true;
                            continue;
                        }
                        if (this.movable(rr, c)) {
                            const k = this.grid[rr][c];
                            this.grid[rr][c] = null;
                            this.grid[r][c] = k;
                            addPath(k, [rr, c], [r, c]);
                            changed = true;
                        }
                    }
                }
                if (changed) continue;
                // çapraz kayma
                outer: for (let r = this.rows - 1; r >= 1; r--) {
                    for (let c = 0; c < this.cols; c++) {
                        if (!this.isSlot(r, c) || this.canFillVert(r, c)) continue;
                        const order = (r + c) % 2 ? [-1, 1] : [1, -1];
                        for (const dc of order) {
                            const cc = c + dc, rr = r - 1;
                            if (!this.inb(rr, cc) || !this.movable(rr, cc)) continue;
                            const k = this.grid[rr][cc];
                            this.grid[rr][cc] = null;
                            this.grid[r][c] = k;
                            addPath(k, [rr, cc], [r, c]);
                            changed = true;
                            break outer;
                        }
                    }
                }
            }
            if (!paths.size) return false;
            const moves = [];
            const spawnIds = new Set(spawns.map((s) => s.id));
            for (const [id, path] of paths) if (!spawnIds.has(id)) moves.push({ id, path });
            for (const s of spawns) {
                s.path = paths.get(s.id);
                [s.r, s.c] = s.path[s.path.length - 1];
            }
            this.push(phases, { t: 'fall', moves, spawns });
            return true;
        }
        topRow(c) {
            for (let r = 0; r < this.rows; r++) if (this.cells[r][c].on) return r;
            return 0;
        }
        isExit(r, c) {
            for (let rr = r + 1; rr < this.rows; rr++) if (this.cells[rr][c].on) return false;
            return true;
        }
        collectIngredients(phases) {
            const got = [];
            for (let c = 0; c < this.cols; c++) {
                for (let r = this.rows - 1; r >= 0; r--) {
                    if (!this.cells[r][c].on) continue;
                    const k = this.grid[r][c];
                    if (k && k.kind === K.ING && this.isExit(r, c)) {
                        this.grid[r][c] = null;
                        this.ingrCollected++;
                        this.ingrGot[k.ingr || 0]++;
                        this.score += PTS.ingredient;
                        got.push({ id: k.id, r, c });
                    }
                    break;
                }
            }
            if (got.length) this.push(phases, { t: 'collect', items: got });
            return got.length > 0;
        }
        fall(phases) {
            for (let i = 0; i < 10; i++) {
                this.settle(phases);
                if (!this.collectIngredients(phases)) break;
            }
        }

        // ------------------------------------------------------------ çözümleme döngüsü
        resolve(phases, swap) {
            let cascade = swap && swap.cascadeStart ? swap.cascadeStart : 0;
            for (let guard = 0; guard < 60; guard++) {
                const groups = this.findGroups();
                const armed = [];
                for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) {
                    const k = this.grid[r][c];
                    if (k && k.kind === K.WR && k.armed && !k.used) armed.push([r, c, k]);
                }
                if (!groups.length && !armed.length) break;
                const P = this.beginClear(cascade);
                const mult = cascade + 1;
                const creates = [];
                const useSwap = swap && !swap.cascadeStart && cascade === 0 ? swap : null;
                for (const G of groups) {
                    const sp = this.decideSpecial(G, useSwap);
                    const n = G.cells.length;
                    const base = n >= 5 ? PTS.match5 : n === 4 ? PTS.match4 : PTS.match3;
                    const pts = (base + (sp && sp.kind === K.WR ? 140 : 0) + Math.max(0, n - 5) * 60) * mult;
                    const ctr = G.cells[Math.floor(G.cells.length / 2)];
                    this.addScore(pts, ctr[0], ctr[1], G.color);
                    if (sp) creates.push({ kind: sp.kind, pos: sp.pos, color: G.color });
                    for (const [r, c] of G.cells) {
                        const to = sp ? sp.pos : null;
                        const k = this.grid[r][c];
                        if (to && k && k.kind === K.N && !this.cells[r][c].lock && !(r === to[0] && c === to[1])) {
                            this.P.hit.add(r * 32 + c);
                            this.remove(r, c, 0, 'merge', to);
                        } else this.hit(r, c, 0, to && r === to[0] && c === to[1] ? 'merge' : 'pop');
                        this.hitAdjacentBlockers(r, c, 0.2);
                    }
                }
                for (const [r, c, k] of armed) {
                    // ikinci patlama
                    const key = r * 32 + c;
                    if (P.hit.has(key)) continue;
                    P.hit.add(key);
                    k.used = true;
                    P.q.push({ k, r, c, gen: 0 });
                    this.remove(r, c, 0, 'boom');
                }
                this.runQueue();
                for (const cr of creates) {
                    const [r, c] = cr.pos;
                    if (!this.isSlot(r, c)) continue;
                    const k = this.mk(cr.kind === K.BOMB ? -1 : cr.color, cr.kind);
                    this.grid[r][c] = k;
                    P.created.push({ id: k.id, color: k.color, kind: k.kind, r, c });
                }
                this.endClear(phases);
                this.fall(phases);
                cascade++;
                if (cascade >= 2) this.push(phases, { t: 'combo', n: cascade });
            }
            return cascade;
        }

        // ------------------------------------------------------------ hamle
        validSwap(r1, c1, r2, c2) {
            const a = this.grid[r1][c1], b = this.grid[r2][c2];
            if (!a || !b) return false;
            if (a.kind === K.BOMB && b.kind !== K.ING) return true;
            if (b.kind === K.BOMB && a.kind !== K.ING) return true;
            if (isSpecialSW(a) && isSpecialSW(b)) return true;
            this.grid[r1][c1] = b;
            this.grid[r2][c2] = a;
            const m = this.matchAt(r1, c1) || this.matchAt(r2, c2);
            this.grid[r1][c1] = a;
            this.grid[r2][c2] = b;
            return m;
        }
        matchAt(r, c) {
            const col = this.colorAt(r, c);
            if (col < 0) return false;
            let n = 1;
            for (let i = c - 1; i >= 0 && this.colorAt(r, i) === col; i--) n++;
            for (let i = c + 1; i < this.cols && this.colorAt(r, i) === col; i++) n++;
            if (n >= 3) return true;
            n = 1;
            for (let i = r - 1; i >= 0 && this.colorAt(i, c) === col; i--) n++;
            for (let i = r + 1; i < this.rows && this.colorAt(i, c) === col; i++) n++;
            return n >= 3;
        }
        findMoves(firstOnly = false) {
            const res = [];
            for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) {
                if (!this.movable(r, c)) continue;
                if (this.movable(r, c + 1) && this.validSwap(r, c, r, c + 1)) {
                    res.push([[r, c], [r, c + 1]]);
                    if (firstOnly) return res;
                }
                if (this.movable(r + 1, c) && this.validSwap(r, c, r + 1, c)) {
                    res.push([[r, c], [r + 1, c]]);
                    if (firstOnly) return res;
                }
            }
            return res;
        }

        /** a -> b yönünde kaydırma (b: parmağın gittiği hücre). */
        trySwap(a, b, free = false) {
            const [r1, c1] = a, [r2, c2] = b;
            if (Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) return { ok: false };
            if (!this.movable(r1, c1) || !this.movable(r2, c2)) return { ok: false, locked: true };
            if (!free && !this.validSwap(r1, c1, r2, c2)) return { ok: false };
            const phases = [];
            this.push(phases, { t: 'swap', a, b });
            if (!free) {
                this.movesLeft--;
                this.movesUsed++;
            }
            this.chocHit = false;
            const A = this.grid[r1][c1], B = this.grid[r2][c2];
            this.grid[r1][c1] = B;
            this.grid[r2][c2] = A;
            // A şimdi b'de, B şimdi a'da
            const combo = this.swapCombo(A, B, b, a, phases);
            this.resolve(phases, combo ? { a, b, cascadeStart: 1 } : { a, b });
            this.endMove(phases);
            return { ok: true, phases };
        }

        swapCombo(A, B, pa, pb, phases) {
            // pa: A'nın yeni konumu (hedef), pb: B'nin yeni konumu
            const bombA = A.kind === K.BOMB, bombB = B.kind === K.BOMB;
            if (!(bombA || bombB) && !(isSpecialSW(A) && isSpecialSW(B))) return false;
            if ((bombA && B.kind === K.ING) || (bombB && A.kind === K.ING)) return false;
            this.beginClear(0);
            const P = this.P;
            const markRemove = (pos, how = 'zap') => {
                P.hit.add(pos[0] * 32 + pos[1]);
                const k = this.grid[pos[0]][pos[1]];
                if (k) k.used = true;
                this.remove(pos[0], pos[1], 0, how);
            };
            if (bombA && bombB) {
                // tüm tahta
                markRemove(pa); markRemove(pb);
                this.count('bomb', 2);
                P.fx.push({ k: 'bigbomb', r: pa[0], c: pa[1], delay: 0 });
                this.addScore(5000, pa[0], pa[1]);
                for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) {
                    const d = Math.hypot(r - pa[0], c - pa[1]);
                    this.hit(r, c, 1 + d * 0.5, 'zap');
                }
            } else if (bombA || bombB) {
                const bomb = bombA ? A : B, other = bombA ? B : A;
                const bpos = bombA ? pa : pb, opos = bombA ? pb : pa;
                const color = other.color;
                if (other.kind === K.N) {
                    markRemove(bpos);
                    this.P.q.push({ k: bomb, r: bpos[0], c: bpos[1], gen: 0, color });
                    bomb.used = true;
                } else {
                    // tüm aynı renkleri özel şekere çevir ve patlat
                    const kindFor = () => (other.kind === K.WR ? K.WR : this.rng() < 0.5 ? K.SH : K.SV);
                    const tr = [];
                    for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) {
                        const k = this.grid[r][c];
                        if (k && k !== other && k.kind === K.N && this.colorAt(r, c) === color && !this.cells[r][c].lock) {
                            k.kind = kindFor();
                            tr.push({ id: k.id, kind: k.kind, r, c });
                        }
                    }
                    this.count('bomb');
                    this.push(phases, { t: 'transform', items: tr, from: bpos, color });
                    markRemove(bpos);
                    this.addScore(1000, bpos[0], bpos[1], color);
                    this.hit(opos[0], opos[1], 0.5);
                    tr.forEach((x, i) => this.hit(x.r, x.c, 1 + i * 0.15));
                }
            } else if (isStriped(A) && isStriped(B)) {
                markRemove(pa); markRemove(pb);
                this.count('striped', 2);
                const [r, c] = pa;
                P.fx.push({ k: 'row', r, c, color: A.color, delay: 0 }, { k: 'col', r, c, color: B.color, delay: 0 });
                this.addScore(500, r, c, A.color);
                for (let i = 1; i < Math.max(this.rows, this.cols); i++) {
                    this.hit(r, c - i, i * 0.35, 'zap'); this.hit(r, c + i, i * 0.35, 'zap');
                    this.hit(r - i, c, i * 0.35, 'zap'); this.hit(r + i, c, i * 0.35, 'zap');
                }
            } else if (A.kind === K.WR && B.kind === K.WR) {
                // büyük çift patlama: biri kalır ve 5x5 iki kez patlar
                markRemove(pb, 'boom');
                const [r, c] = pa;
                A.radius = 2;
                P.hit.add(r * 32 + c);
                A.armed = this.phaseNo;
                this.count('wrapped', 2);
                this.P.q.push({ k: A, r, c, gen: 0 });
                P.fx.push({ k: 'arm', r, c, id: A.id, delay: 0 });
            } else {
                // çizgili + paketli: 3 satır + 3 sütun
                markRemove(pa); markRemove(pb);
                const st = isStriped(A) ? A : B;
                this.count('striped'); this.count('wrapped');
                const [r, c] = pa;
                for (let d = -1; d <= 1; d++) {
                    P.fx.push({ k: 'row', r: r + d, c, color: st.color, delay: 0, wide: true }, { k: 'col', r, c: c + d, color: st.color, delay: 0, wide: true });
                }
                this.addScore(1000, r, c, st.color);
                for (let i = 0; i < Math.max(this.rows, this.cols); i++) for (let d = -1; d <= 1; d++) {
                    this.hit(r + d, c - i, i * 0.35, 'zap'); this.hit(r + d, c + i, i * 0.35, 'zap');
                    this.hit(r - i, c + d, i * 0.35, 'zap'); this.hit(r + i, c + d, i * 0.35, 'zap');
                }
            }
            this.endClear(phases);
            this.fall(phases);
            return true;
        }

        endMove(phases) {
            // çikolata yayılması
            if (!this.chocHit && this.movesUsed > 0) this.spreadChocolate(phases);
            this.ensureMoves(phases);
        }
        spreadChocolate(phases) {
            const opts = [];
            for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) {
                if (!this.cells[r][c].on || !this.cells[r][c].choc) continue;
                for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                    const rr = r + dr, cc = c + dc;
                    if (!this.inb(rr, cc)) continue;
                    const cell = this.cells[rr][cc], k = this.grid[rr][cc];
                    if (cell.on && !this.blocked(cell) && !cell.lock && k && k.kind === K.N) opts.push([r, c, rr, cc]);
                }
            }
            if (!opts.length) return;
            const [r, c, rr, cc] = opts[this.rnd(opts.length)];
            const k = this.grid[rr][cc];
            this.grid[rr][cc] = null;
            this.cells[rr][cc].choc = true;
            this.push(phases, { t: 'choc', from: [r, c], to: [rr, cc], id: k.id });
        }
        ensureMoves(phases) {
            for (let i = 0; i < 5; i++) {
                if (this.findMoves(true).length) return;
                this.shuffle(phases);
            }
        }
        shuffle(phases) {
            const pos = [], items = [];
            for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) {
                if (this.movable(r, c) && this.grid[r][c].kind !== K.ING) { pos.push([r, c]); items.push(this.grid[r][c]); }
            }
            if (pos.length < 3) return;
            let ok = false;
            for (let attempt = 0; attempt < 80 && !ok; attempt++) {
                for (let i = items.length - 1; i > 0; i--) {
                    const j = this.rnd(i + 1);
                    [items[i], items[j]] = [items[j], items[i]];
                }
                if (attempt > 40) items.forEach((k) => { if (k.kind === K.N) k.color = this.rnd(this.colors); });
                pos.forEach(([r, c], i) => (this.grid[r][c] = items[i]));
                ok = this.findGroups().length === 0 && this.findMoves(true).length > 0;
            }
            this.push(phases, { t: 'shuffle', items: pos.map(([r, c], i) => ({ id: items[i].id, color: items[i].color, kind: items[i].kind, r, c })) });
            if (!ok) this.resolve(phases, null);
        }

        // ------------------------------------------------------------ güçlendiriciler
        boosterHammer(r, c) {
            const cell = this.cells[r][c];
            if (!cell.on) return null;
            const k = this.grid[r][c];
            if (!this.blocked(cell) && !k) return null;
            if (k && k.kind === K.ING) return null;
            const phases = [];
            this.chocHit = true;
            this.beginClear(0);
            this.P.fx.push({ k: 'hammer', r, c, delay: 0 });
            this.hit(r, c, 0, 'boom');
            this.endClear(phases);
            this.fall(phases);
            this.resolve(phases, null);
            this.ensureMoves(phases);
            return phases;
        }
        boosterShuffle() {
            const phases = [];
            this.shuffle(phases);
            this.resolve(phases, null);
            this.ensureMoves(phases);
            return phases;
        }

        // ------------------------------------------------------------ hedef ve durum
        goalDone() {
            const g = this.goal;
            switch (g.type) {
                case 'score': return this.score >= this.def.stars[0];
                case 'jelly': return this.jellyLeft <= 0;
                case 'ingredients': return this.ingrCollected >= g.count;
                case 'order': for (const k in g.items) if (this.order[k] < g.items[k]) return false; return true;
                default: return false;
            }
        }
        status() {
            if (this.goal.type !== 'score' && this.goalDone()) return 'won';
            if (this.movesLeft <= 0) return this.goalDone() ? 'won' : 'lost';
            return 'playing';
        }
        starsFor(score = this.score) {
            const s = this.def.stars;
            return score >= s[2] ? 3 : score >= s[1] ? 2 : 1;
        }

        /** Kalan hamleler çizgili şekere dönüşür ve tüm özel şekerler patlar. */
        sugarCrush() {
            const phases = [];
            this.push(phases, { t: 'text', text: 'Sugar Crush!', big: true });
            for (let round = 0; round < 12; round++) {
                const conv = [];
                if (this.movesLeft > 0) {
                    const normals = [];
                    for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) {
                        const k = this.grid[r][c];
                        if (k && k.kind === K.N && this.movable(r, c)) normals.push([r, c, k]);
                    }
                    const n = Math.min(this.movesLeft, normals.length, 12);
                    for (let i = 0; i < n; i++) {
                        const j = this.rnd(normals.length);
                        const [r, c, k] = normals.splice(j, 1)[0];
                        k.kind = this.rng() < 0.5 ? K.SH : K.SV;
                        conv.push({ id: k.id, kind: k.kind, r, c, delay: i * 0.08 });
                    }
                    this.movesLeft -= n;
                    if (this.movesLeft > 0 && normals.length === 0) this.movesLeft = 0;
                    this.score += n * PTS.sugarMove;
                    if (conv.length) this.push(phases, { t: 'transform', items: conv, sugar: true });
                }
                const specials = [];
                for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) {
                    const k = this.grid[r][c];
                    if (k && k.kind !== K.N && k.kind !== K.ING && !this.cells[r][c].lock && !this.blocked(this.cells[r][c])) specials.push([r, c]);
                }
                if (!specials.length && this.movesLeft <= 0) break;
                if (specials.length) {
                    this.beginClear(0);
                    specials.forEach(([r, c], i) => this.hit(r, c, i * 0.25));
                    this.endClear(phases);
                    this.fall(phases);
                    this.resolve(phases, { a: [-9, -9], b: [-9, -9], cascadeStart: 1 });
                }
            }
            return phases;
        }

        // ------------------------------------------------------------ bot için kopya
        clone() {
            const m = Object.create(CandyModel.prototype);
            Object.assign(m, this);
            m.cells = this.cells.map((row) => row.map((c) => ({ ...c })));
            m.grid = this.grid.map((row) => row.map((k) => (k ? { ...k } : null)));
            m.order = { ...this.order };
            m.ingrGot = [...this.ingrGot];
            m.P = null;
            return m;
        }

        /** Hedefe göre kalan iş miktarı (bot ve ipucu için). */
        remaining() {
            const g = this.goal;
            switch (g.type) {
                case 'score': return Math.max(0, this.def.stars[0] - this.score) / 1000;
                case 'jelly': return this.jellyLeft;
                case 'ingredients': return g.count - this.ingrCollected;
                case 'order': {
                    let s = 0;
                    for (const k in g.items) s += Math.max(0, g.items[k] - this.order[k]);
                    return s;
                }
                default: return 0;
            }
        }
    }

    CandyModel.K = K;
    CandyModel.PTS = PTS;
    root.CandyModel = CandyModel;
    if (typeof module !== 'undefined' && module.exports) module.exports = CandyModel;
})(typeof window !== 'undefined' ? window : globalThis);
