/**
 * Okey — 106 taş, gösterge, okey (joker), 3 bilgisayar rakip, hamle süresi.
 * 101 Okey: 101 puanla (seri/per) ya da 5 çiftle el açılır; açılan gruplar ortak masada herkese görünür,
 * açan oyuncu masadaki gruplara taş işleyebilir. Yerden (soldaki oyuncunun attığı) taş alan o el
 * onu kullanmak zorundadır. Elini ilk bitiren kazanır, diğerleri ceza puanı alır.
 * Klasik Okey: 14 taşla seri/per ya da 7 çift bitirme.
 */
(function () {
    'use strict';
    const COLORS = ['#E53935', '#F2A100', '#1E6FD9', '#222222'];
    const CNAMES = ['Kırmızı', 'Sarı', 'Mavi', 'Siyah'];
    const NAMES = ['Sen', 'Ece', 'Can', 'Ali'];
    const SLOTS = 26;

    // ---------------------------------------------------------------- çözücü
    /** okey bilgisiyle taşı "somut" hale getirir: wild => null */
    function effective(t, okey) {
        if (!t.fake && t.c === okey.c && t.n === okey.n) return null;
        if (t.fake) return { c: okey.c, n: okey.n };
        return { c: t.c, n: t.n };
    }
    function toCounts(tiles, okey) {
        const cnt = new Array(52).fill(0);
        let w = 0;
        for (const t of tiles) {
            const e = effective(t, okey);
            if (!e) w++;
            else cnt[e.c * 13 + e.n - 1]++;
        }
        return { cnt, w };
    }
    /** Tüm taşlar gruplara girebilir mi? (bitirme) */
    function canMeld(cnt, w, memo = new Map()) {
        let i = cnt.findIndex((x) => x > 0);
        if (i < 0) return true;
        const key = cnt.join('') + '|' + w;
        if (memo.has(key)) return memo.get(key);
        let ok = false;
        const c = Math.floor(i / 13), n = (i % 13) + 1;
        cnt[i]--;
        // per (aynı sayı, farklı renk)
        const others = [0, 1, 2, 3].filter((x) => x !== c && cnt[x * 13 + n - 1] > 0);
        const subsets = [[]];
        for (const o of others) for (const s of subsets.slice()) subsets.push(s.concat(o));
        for (const s of subsets) {
            if (ok) break;
            for (let size = 3; size <= 4 && !ok; size++) {
                const need = size - 1 - s.length;
                if (need < 0 || need > w || 1 + s.length + need > 4) continue;
                s.forEach((o) => cnt[o * 13 + n - 1]--);
                ok = canMeld(cnt, w - need, memo);
                s.forEach((o) => cnt[o * 13 + n - 1]++);
            }
        }
        // seri (aynı renk ardışık) — bu taş en düşük ya da önünde joker var
        const runFrom = (start, firstIdx) => {
            // start: serinin ilk değeri; firstIdx sayısında öncü joker
            const used = [];
            let wl = w - firstIdx;
            if (wl < 0) return false;
            let len = firstIdx + 1;
            let found = false;
            for (let v = n + 1; v <= 14 && !found; v++) {
                const val = v === 14 ? 1 : v;
                const idx = c * 13 + val - 1;
                if (cnt[idx] > 0) { cnt[idx]--; used.push(idx); }
                else if (wl > 0) { wl--; used.push(-1); }
                else break;
                len++;
                if (len >= 3 && canMeld(cnt, wl, memo)) found = true;
                if (v === 14) break;
            }
            for (const u of used) if (u >= 0) cnt[u]++;
            return found;
        };
        for (let p = 0; p <= 2 && !ok; p++) {
            if (n - p < 1) break;
            if (p > 0) {
                // öncü jokerlerle kısa seri de olabilir (örn. J J 3)
                if (p === 2 && w >= 2 && canMeld(cnt, w - 2, memo)) { ok = true; break; }
            }
            ok = runFrom(n - p, p);
        }
        // 12-13-1: 1 en sonda
        if (!ok && n === 1) {
            const i13 = c * 13 + 12, i12 = c * 13 + 11;
            const opts = [[i12, i13]];
            for (const [a, b] of opts) {
                const ua = cnt[a] > 0, ub = cnt[b] > 0;
                const needW = (ua ? 0 : 1) + (ub ? 0 : 1);
                if (needW > w) continue;
                if (ua) cnt[a]--;
                if (ub) cnt[b]--;
                ok = canMeld(cnt, w - needW, memo);
                if (ua) cnt[a]++;
                if (ub) cnt[b]++;
            }
        }
        cnt[i]++;
        memo.set(key, ok);
        return ok;
    }
    function isWinning(tiles, okey) {
        if (tiles.length !== 14) return false;
        const { cnt, w } = toCounts(tiles, okey);
        // 7 çift
        let singles = 0;
        for (const x of cnt) singles += x % 2;
        if (singles <= w) return 'cift';
        return canMeld(cnt.slice(), w) ? 'seri' : false;
    }
    /** Kazanan eli gruplarına ayırır (gösterim için). Bulamazsa null. */
    function partition(tiles, okey) {
        const eff = (t) => effective(t, okey);
        const wild = tiles.filter((t) => !eff(t));
        const conc = tiles.filter((t) => eff(t)).sort((a, b) => eff(a).c * 13 + eff(a).n - (eff(b).c * 13 + eff(b).n));
        // 7 çift
        const pairsTry = () => {
            const rem = conc.slice(), w = wild.slice(), out = [];
            while (rem.length) {
                const t = rem.shift();
                const j = rem.findIndex((x) => eff(x).c === eff(t).c && eff(x).n === eff(t).n);
                if (j >= 0) out.push([t, rem.splice(j, 1)[0]]);
                else if (w.length) out.push([t, w.shift()]);
                else return null;
            }
            while (w.length >= 2) out.push([w.shift(), w.shift()]);
            return out;
        };
        const rec = (rem, w) => {
            if (!rem.length) return w.length ? [w.slice()] : [];
            const t = rem[0], e = eff(t);
            const take = (arr, x) => { const k = arr.indexOf(x); const c = arr.slice(); c.splice(k, 1); return c; };
            // seriler (önünde 0-2 joker olabilir)
            for (let p = 0; p <= Math.min(2, w.length) && e.n - p >= 1; p++) {
                let r = take(rem, t), ww = w.slice(), seq = [];
                for (let k = 0; k < p; k++) seq.push(ww.shift());
                seq.push(t);
                for (let v = e.n + 1; v <= 14; v++) {
                    const val = v === 14 ? 1 : v;
                    const f = r.find((x) => eff(x).c === e.c && eff(x).n === val);
                    if (f) { seq.push(f); r = take(r, f); }
                    else if (ww.length) seq.push(ww.shift());
                    else break;
                    if (seq.length >= 3) { const sub = rec(r, ww); if (sub) return [seq.slice(), ...sub]; }
                    if (v === 14) break;
                }
                if (seq.length >= 3 && p === 2) { const sub = rec(take(rem, t), w.slice(2)); if (sub) return [[w[0], w[1], t], ...sub]; }
            }
            // 12-13-1
            if (e.n === 1) {
                let r = take(rem, t), ww = w.slice(), seq = [];
                for (const val of [12, 13]) {
                    const f = r.find((x) => eff(x).c === e.c && eff(x).n === val);
                    if (f) { seq.push(f); r = take(r, f); } else if (ww.length) seq.push(ww.shift()); else { seq = null; break; }
                }
                if (seq) { const sub = rec(r, ww); if (sub) return [[...seq, t], ...sub]; }
            }
            // perler
            const others = [0, 1, 2, 3].filter((c) => c !== e.c).map((c) => rem.find((x) => eff(x).c === c && eff(x).n === e.n)).filter(Boolean);
            const subsets = [[]];
            for (const o of others) for (const sub of subsets.slice()) subsets.push(sub.concat(o));
            subsets.sort((a, b) => b.length - a.length);
            for (const sub of subsets) {
                for (let need = Math.max(0, 2 - sub.length); need <= Math.min(w.length, 3 - sub.length); need++) {
                    let r = take(rem, t);
                    sub.forEach((x) => (r = take(r, x)));
                    const res = rec(r, w.slice(need));
                    if (res) return [[t, ...sub, ...w.slice(0, need)], ...res];
                }
            }
            return null;
        };
        return rec(conc, wild) || pairsTry();
    }

    /** Elin değeri: gruplara girebilen en fazla taş (dal-sınır araması) + yarım grup bonusu */
    function handValue(tiles, okey) {
        const { cnt, w } = toCounts(tiles, okey);
        let remaining = cnt.reduce((a, b) => a + b, 0);
        let best = 0, nodes = 0;
        const rec = (acc, wl) => {
            if (++nodes > 6000) return;
            if (acc + remaining + wl <= best) return;
            const i = cnt.findIndex((x) => x > 0);
            if (i < 0) { best = Math.max(best, acc + wl); return; }
            const c = Math.floor(i / 13), n = (i % 13) + 1;
            cnt[i]--;
            remaining--;
            // seri
            const used = [];
            let wu = 0, len = 1;
            for (let vv = n + 1; vv <= 14; vv++) {
                const val = vv === 14 ? 1 : vv, idx = c * 13 + val - 1;
                if (cnt[idx] > 0) { cnt[idx]--; remaining--; used.push(idx); }
                else if (wu < wl) { wu++; used.push(-1); }
                else break;
                len++;
                if (len >= 3) rec(acc + len, wl - wu);
                if (vv === 14) break;
            }
            for (const u of used) if (u >= 0) { cnt[u]++; remaining++; }
            // per
            const others = [0, 1, 2, 3].filter((x) => x !== c && cnt[x * 13 + n - 1] > 0);
            const subsets = [[]];
            for (const o of others) for (const sub of subsets.slice()) subsets.push(sub.concat(o));
            for (const sub of subsets) {
                const need = Math.max(0, 2 - sub.length);
                if (need > wl || sub.length + 1 + need > 4) continue;
                sub.forEach((o) => { cnt[o * 13 + n - 1]--; remaining--; });
                rec(acc + sub.length + 1 + need, wl - need);
                sub.forEach((o) => { cnt[o * 13 + n - 1]++; remaining++; });
            }
            // bu taşı kullanma
            rec(acc, wl);
            cnt[i]++;
            remaining++;
        };
        rec(0, w);
        let v = best;
        // yarım gruplar (ikililer)
        let part = 0;
        for (let i = 0; i < 52; i++) {
            if (!cnt[i]) continue;
            const c = Math.floor(i / 13), n = (i % 13) + 1;
            if (n < 13 && cnt[c * 13 + n]) part++;
            if (n < 12 && cnt[c * 13 + n + 1]) part += 0.6;
            for (let o = c + 1; o < 4; o++) if (cnt[o * 13 + n - 1]) part += 0.8;
            if (cnt[i] >= 2) part += 0.5;
        }
        return v + part * 0.3;
    }

    // ---------------------------------------------------------------- 101 yardımcıları
    /** Tek bir grubu doğrular: seri, per ya da çift. Taşları görüntü sırasına dizer, puanını hesaplar. */
    function meldInfo(tiles, okey) {
        const eff = (t) => effective(t, okey);
        const wild = tiles.filter((t) => !eff(t)), conc = tiles.filter((t) => eff(t));
        const L = tiles.length;
        if (L === 2) {
            if (wild.length === 2) return { type: 'pair', value: 0, order: tiles.slice() };
            if (wild.length === 1) return { type: 'pair', value: eff(conc[0]).n * 2, order: [conc[0], wild[0]] };
            const a = eff(conc[0]), b = eff(conc[1]);
            return a.c === b.c && a.n === b.n ? { type: 'pair', value: a.n * 2, order: tiles.slice() } : null;
        }
        if (L < 3 || !conc.length) return null;
        const cands = [];
        // per: aynı sayı, farklı renkler (3-4 taş)
        if (L <= 4) {
            const n = eff(conc[0]).n, cols = new Set();
            let ok = true;
            for (const t of conc) {
                const e = eff(t);
                if (e.n !== n || cols.has(e.c)) { ok = false; break; }
                cols.add(e.c);
            }
            if (ok) cands.push({ type: 'set', value: n * L, order: conc.concat(wild) });
        }
        // seri: aynı renk ardışık (1, 13'ten sonra da gelebilir)
        const c = eff(conc[0]).c;
        if (L <= 14 && conc.every((t) => eff(t).c === c)) {
            for (const hi of [false, true]) {
                const vals = conc.map((t) => (hi && eff(t).n === 1 ? 14 : eff(t).n));
                if (new Set(vals).size !== vals.length) continue;
                const mn = Math.min(...vals), mx = Math.max(...vals);
                const s = Math.min(mn, 15 - L);
                if (s < Math.max(1, mx - L + 1)) continue;
                const order = [], ww = wild.slice();
                let value = 0;
                for (let v = s; v < s + L; v++) {
                    const k = vals.indexOf(v);
                    order.push(k >= 0 ? conc[k] : ww.shift());
                    value += v === 14 ? 1 : v;
                }
                cands.push({ type: 'run', value, order });
            }
        }
        cands.sort((a, b) => b.value - a.value);
        const best = cands[0] || null;
        return best;
    }
    /** Masadaki gruba taş eklenebilir mi? Yeni bilgiyi döndürür. */
    function extendMeld(meld, add, okey) {
        if (meld.type === 'pair') return null;
        const info = meldInfo(meld.tiles.concat(add), okey);
        return info && info.type === meld.type ? info : null;
    }
    /** En yüksek puanlı grup kümesi (dal-sınır). mustInclude verilirse çözüm o taşı içermeli. */
    function bestMelds(tiles, okey, mustInclude = null) {
        const eff = (t) => effective(t, okey);
        const wild = tiles.filter((t) => !eff(t));
        const conc = tiles.filter((t) => eff(t)).sort((a, b) => eff(a).c * 13 + eff(a).n - (eff(b).c * 13 + eff(b).n));
        let best = { value: 0, melds: [] }, nodes = 0;
        const sumRem = (rem) => rem.reduce((a, t) => a + eff(t).n, 0);
        const without = (arr, xs) => arr.filter((x) => !xs.includes(x));
        const rec = (rem, w, acc, melds) => {
            if (++nodes > 20000) return;
            if (acc + sumRem(rem) + w.length * 13 <= best.value) return;
            if (!rem.length) {
                if (mustInclude && !melds.some((m) => m.includes(mustInclude))) return;
                if (acc > best.value) best = { value: acc, melds: melds.slice() };
                return;
            }
            const t = rem[0], e = eff(t);
            const r0 = rem.slice(1);
            // seriler
            for (let p = 0; p <= Math.min(2, w.length) && e.n - p >= 1; p++) {
                let r = r0, ww = w.slice(p);
                const seq = w.slice(0, p).concat([t]);
                for (let v = e.n + 1; v <= 14; v++) {
                    const val = v === 14 ? 1 : v;
                    const f = r.find((x) => eff(x).c === e.c && eff(x).n === val);
                    if (f) { seq.push(f); r = without(r, [f]); }
                    else if (ww.length) seq.push(ww.shift());
                    else break;
                    if (seq.length >= 3) {
                        const info = meldInfo(seq, okey);
                        if (info) rec(r, ww.slice(), acc + info.value, melds.concat([info.order]));
                    }
                    if (v === 14) break;
                }
            }
            // 12-13-1
            if (e.n === 1) {
                const a = r0.find((x) => eff(x).c === e.c && eff(x).n === 12), b = r0.find((x) => eff(x).c === e.c && eff(x).n === 13);
                const need = (a ? 0 : 1) + (b ? 0 : 1);
                if (need <= w.length && (a || b)) {
                    const seq = [a || w[0], b || w[need === 2 ? 1 : 0], t];
                    const info = meldInfo(seq, okey);
                    if (info) rec(without(r0, [a, b]), w.slice(need), acc + info.value, melds.concat([info.order]));
                }
            }
            // perler
            const others = [0, 1, 2, 3].filter((c) => c !== e.c).map((c) => r0.find((x) => eff(x).c === c && eff(x).n === e.n)).filter(Boolean);
            const subsets = [[]];
            for (const o of others) for (const sub of subsets.slice()) subsets.push(sub.concat(o));
            subsets.sort((a, b) => b.length - a.length);
            for (const sub of subsets) {
                for (let need = Math.max(0, 2 - sub.length); need <= Math.min(w.length, 3 - sub.length); need++) {
                    const m = [t, ...sub, ...w.slice(0, need)];
                    rec(without(r0, sub), w.slice(need), acc + e.n * m.length, melds.concat([m]));
                }
            }
            // bu taşı kullanma
            rec(r0, w, acc, melds);
        };
        rec(conc, wild, 0, []);
        return best;
    }
    /** Çift listesi (aynı renk + sayı ya da okeyle) */
    function findPairs(tiles, okey) {
        const eff = (t) => effective(t, okey);
        const wild = tiles.filter((t) => !eff(t));
        const rem = tiles.filter((t) => eff(t)).sort((a, b) => eff(b).n - eff(a).n);
        const pairs = [], singles = [];
        while (rem.length) {
            const t = rem.shift();
            const j = rem.findIndex((x) => eff(x).c === eff(t).c && eff(x).n === eff(t).n);
            if (j >= 0) pairs.push([t, rem.splice(j, 1)[0]]);
            else singles.push(t);
        }
        for (const wl of wild) if (singles.length) pairs.push([singles.shift(), wl]);
        return pairs;
    }
    const tilePoints = (t, okey) => { const e = effective(t, okey); return e ? e.n : 0; };

    const TURN = { '101': 45, klasik: 30 };
    const AV_COLORS = ['#7C5CFF', '#FF6FB5', '#5EB8FF', '#FFB648'];

    class Okey extends BG.Game {
        constructor(host, meta) {
            super(host, meta);
            this.topbar.querySelector('.g-title').textContent = 'Okey';
            const bar = BG.el('div', 'ok-bar');
            bar.innerHTML = `<button data-a="seri">Seri Diz</button><button data-a="cift">Çift Diz</button>` +
                `<button data-a="open" class="hl">El Aç</button><button data-a="lay" class="hl">Yerleştir</button><button data-a="back" class="warn">Geri Bırak</button>`;
            bar.querySelectorAll('button').forEach((b) => BG.tap(b, () => this.button(b.dataset.a)));
            this.$btn = {};
            bar.querySelectorAll('button').forEach((b) => (this.$btn[b.dataset.a] = b));
            this.ui.appendChild(bar);
            this.$bar = bar;
            this.wins = BG.store.get('best.okey', 0);
            this.flying = [];
            this.sel = new Set();
            this.totals = [0, 0, 0, 0];
            this.state = 'menu';
            this.onResize();
            this.showMenu();
        }
        showMenu() {
            this.state = 'menu';
            this.updateButtons();
            this.panel({
                title: 'Okey',
                subtitle: `101 Okey: 101 puanla ya da 5 çiftle el aç, masadaki gruplara taş işle, elindeki taşları bitir. Kazandığın el: ${this.wins}`,
                buttons: [
                    { label: '101 Okey · Kolay Rakipler', kind: 'primary', action: () => this.start('101', 'easy') },
                    { label: '101 Okey · Normal Rakipler', kind: 'secondary', action: () => this.start('101', 'normal') },
                    { label: 'Klasik Okey (14 taş)', kind: 'secondary', action: () => this.start('klasik', 'easy') },
                    { label: 'Ana Menü', icon: 'home', kind: 'ghost', action: () => this.exit() },
                ],
            });
        }
        restart() { this.start(this.mode || '101', this.level || 'easy'); }
        start(mode, level) {
            this.closePanel();
            this.mode = mode;
            this.level = level;
            const deck = [];
            let id = 0;
            for (let c = 0; c < 4; c++) for (let n = 1; n <= 13; n++) for (let k = 0; k < 2; k++) deck.push({ id: id++, c, n, fake: false });
            deck.push({ id: id++, c: -1, n: 0, fake: true }, { id: id++, c: -1, n: 0, fake: true });
            BG.shuffle(deck);
            this.indicator = deck.splice(deck.findIndex((t) => !t.fake), 1)[0];
            this.okey = { c: this.indicator.c, n: (this.indicator.n % 13) + 1 };
            const base = mode === '101' ? 21 : 14;
            this.hands = [[], [], [], []];
            for (let p = 0; p < 4; p++) for (let k = 0; k < base + (p === 0 ? 1 : 0); k++) this.hands[p].push(deck.pop());
            this.deck = deck;
            this.discards = [[], [], [], []];
            this.slots = new Array(SLOTS).fill(null);
            this.hands[0].forEach((t, i) => (this.slots[i] = t));
            this.table = [];
            this.opened = [false, false, false, false];
            this.openKind = [null, null, null, null];
            this.openPts = [0, 0, 0, 0];
            this.isleCeza = [0, 0, 0, 0];
            this.mustUse = null;
            this.turn = 0;
            this.phase = 'discard'; // ilk oyuncu fazla taşla başlar
            this.timer = TURN[mode];
            this.sel = new Set();
            this.drag = null;
            this.flying = [];
            this.notice = null;
            this.state = 'play';
            this.arrange('seri', true);
            this.updateButtons();
            this.say('Oyun başladı. Sıra sende: bir taş at' + (mode === '101' ? ' ya da önce el aç.' : '.'));
        }
        isWild(t) { return !t.fake && t.c === this.okey.c && t.n === this.okey.n; }
        myTiles() { return this.slots.filter(Boolean); }
        say(text, color = '#FFE9A8', dur = 3) { this.notice = { text, color, t: dur }; }
        updateButtons() {
            const is101 = this.mode === '101' && this.state === 'play';
            const myTurn = this.state === 'play' && this.turn === 0;
            const show = (k, v) => (this.$btn[k].style.display = v ? '' : 'none');
            show('seri', this.state === 'play');
            show('cift', this.state === 'play');
            show('open', is101 && !this.opened[0]);
            show('lay', is101 && this.opened[0]);
            show('back', is101 && myTurn && this.mustUse && this.myTiles().includes(this.mustUse));
            this.$btn.open.classList.toggle('dim', !(myTurn && this.phase === 'discard'));
            this.$btn.lay.classList.toggle('dim', !(myTurn && this.phase === 'discard' && this.sel.size > 0));
        }
        button(a) {
            if (this.state !== 'play') return;
            if (a === 'seri' || a === 'cift') return this.arrange(a);
            if (a === 'open') return this.tryOpen();
            if (a === 'lay') return this.layNew();
            if (a === 'back') return this.giveBack();
        }

        // ------------------------------------------------------------ dizme
        arrange(mode, silent) {
            if (this.state !== 'play') return;
            const tiles = this.myTiles(), okey = this.okey;
            const eff = (t) => effective(t, okey);
            const key = (t) => (eff(t) ? eff(t).c * 13 + eff(t).n : 999);
            let order = [];
            if (mode === 'cift') {
                const pairs = findPairs(tiles, okey);
                const used = new Set(pairs.flat());
                for (const p of pairs) order.push(...p, null);
                order.push(...tiles.filter((t) => !used.has(t)).sort((a, b) => key(a) - key(b)));
            } else {
                const bm = bestMelds(tiles, okey);
                const used = new Set(bm.melds.flat());
                for (const m of bm.melds) order.push(...m, null);
                const rest = tiles.filter((t) => !used.has(t)).sort((a, b) => key(a) - key(b));
                order.push(...rest);
            }
            while (order.length > SLOTS) { const k = order.lastIndexOf(null); if (k < 0) break; order.splice(k, 1); }
            this.slots = new Array(SLOTS).fill(null);
            order.slice(0, SLOTS).forEach((t, i) => (this.slots[i] = t));
            if (!silent) BG.sfx('whoosh');
        }

        // ------------------------------------------------------------ yerleşim
        onResize() {
            const w = this.w;
            this.cols = 13;
            this.sw = Math.floor((w - 12) / this.cols);
            this.th = Math.round(this.sw * 1.4);
            this.rackY = this.h - 14 - BG.insets.bottom - this.th * 2 - 20;
            this.rackX = Math.round((w - this.sw * this.cols) / 2);
            this.mw = 30;
            this.mh = 42;
            this.pilesY = this.rackY - 46 - 12 - this.mh;
            this.deckPos = [w / 2 - this.mw - 5, this.pilesY];
            this.indPos = [w / 2 + 5, this.pilesY];
            this.leftPile = [16, this.pilesY];
            this.myPile = [w - this.mw - 16, this.pilesY];
            const cy = BG.insets.top + 84;
            this.avatar = [null, [w * 0.83, cy], [w * 0.5, cy], [w * 0.17, cy]];
            this.tableTop = cy + 60;
            this.tableBottom = this.pilesY - 40;
            if (this.$bar) this.$bar.style.top = this.rackY - 44 + 'px';
            this.tcache = {};
        }
        slotRect(i) {
            const row = Math.floor(i / this.cols), col = i % this.cols;
            return [this.rackX + col * this.sw + 1, this.rackY + 8 + row * (this.th + 4), this.sw - 2, this.th];
        }
        slotAt(x, y) {
            for (let i = 0; i < SLOTS; i++) {
                const [sx, sy, sw, sh] = this.slotRect(i);
                if (x >= sx - 1 && x < sx + sw + 1 && y >= sy - 3 && y < sy + sh + 3) return i;
            }
            return -1;
        }
        inRect(x, y, [rx, ry], w = this.mw, h = this.mh, pad = 14) {
            return x > rx - pad && x < rx + w + pad && y > ry - pad && y < ry + h + pad;
        }
        /** Masadaki açılmış grupların yerleşimi (herkesin grupları, sahiplerine göre satırlar) */
        layoutTable() {
            const out = { labels: [], melds: [] };
            if (!this.table.length) return out;
            const area = this.tableBottom - this.tableTop;
            for (let scale = 1; scale >= 0.5; scale -= 0.08) {
                const tw = Math.round(19 * scale), th = Math.round(27 * scale), lh = th + 6;
                out.labels = [];
                out.melds = [];
                let y = this.tableTop;
                for (const owner of [0, 1, 2, 3]) {
                    const ms = this.table.map((m, i) => ({ m, i })).filter((o) => o.m.owner === owner);
                    if (!ms.length) continue;
                    out.labels.push({ owner, y });
                    let x = 58;
                    for (const { m, i } of ms) {
                        const wd = m.tiles.length * (tw + 1);
                        if (x + wd > this.w - 8 && x > 58) { x = 58; y += lh; }
                        out.melds.push({ i, x, y, w: wd, h: th, tw, th });
                        x += wd + 7;
                    }
                    y += lh + 2;
                }
                if (y - this.tableTop <= area) break;
            }
            return out;
        }
        /** Noktaya en yakın masa grubu; tiles verilirse o taşları kabul eden gruplar tercih edilir. */
        meldAt(x, y, tiles = null, pad = 14) {
            const L = this.tl || this.layoutTable();
            let best = -1, bd = Infinity;
            for (const r of L.melds) {
                const dx = Math.max(r.x - x, 0, x - (r.x + r.w)), dy = Math.max(r.y - y, 0, y - (r.y + r.h));
                let d = Math.hypot(dx, dy);
                if (tiles && !extendMeld(this.table[r.i], tiles, this.okey)) d += 1000;
                if (d < bd) { bd = d; best = r.i; }
            }
            const lim = tiles ? 34 : pad;
            return bd <= lim || (bd >= 1000 && bd - 1000 <= pad) ? best : -1;
        }
        /** Seçili/sürüklenen taşları kabul eden gruplar */
        validMelds(tiles) {
            if (!tiles.length || this.mode !== '101') return new Set();
            return new Set(this.table.map((m, i) => (extendMeld(m, tiles, this.okey) ? i : -1)).filter((i) => i >= 0));
        }
        whyNotAdd() {
            if (this.turn !== 0) return 'Sıranı bekle, şu an ' + NAMES[this.turn] + ' oynuyor.';
            if (this.phase === 'draw') return 'İşlemeden önce ortadan ya da yerden taş al.';
            if (!this.opened[0]) return 'Masaya taş işlemek için önce el açmalısın.';
            return null;
        }

        // ------------------------------------------------------------ oyuncu girişi
        onDown(x, y) {
            if (this.state !== 'play') return;
            const s = this.slotAt(x, y);
            if (s >= 0 && this.slots[s]) {
                this.drag = { slot: s, t: this.slots[s], x, y, sx: x, sy: y, moved: false };
                return;
            }
            // masaya dokunuş: işleme
            if (this.mode === '101' && y > this.tableTop - 10 && y < this.tableBottom + 4 && this.meldAt(x, y) >= 0) {
                const why = this.whyNotAdd();
                if (why) { BG.sfx('bad'); return this.say(why, '#FF9A9A'); }
                if (!this.sel.size) return this.say('Önce istakadan işlemek istediğin taşı seç, sonra gruba dokun.');
                const mi = this.meldAt(x, y, [...this.sel]);
                return this.addToMeld(mi >= 0 ? mi : this.meldAt(x, y), [...this.sel]);
            }
            if (this.turn !== 0) return;
            if (this.phase === 'draw') {
                if (this.inRect(x, y, this.deckPos)) return this.draw('deck');
                if (this.inRect(x, y, this.leftPile) && this.discards[3].length) return this.mode === '101' ? this.tryTakePile() : this.draw('pile');
            }
            if (this.phase === 'discard') {
                if (this.inRect(x, y, this.myPile, this.mw, this.mh, 20) && this.sel.size === 1) return this.discardMine([...this.sel][0]);
            }
        }
        onMove(x, y) {
            const d = this.drag;
            if (!d) return;
            d.x = x;
            d.y = y;
            if (Math.hypot(x - d.sx, y - d.sy) > 8) d.moved = true;
        }
        onUp(x, y) {
            const d = this.drag;
            this.drag = null;
            if (!d || this.state !== 'play') return;
            if (!d.moved) {
                if (this.sel.has(d.t)) this.sel.delete(d.t); else this.sel.add(d.t);
                BG.sfx('click');
                this.updateButtons();
                return;
            }
            // sürüklenen taşın görünen merkezi parmağın biraz üstünde
            const ty = y - this.th * 0.4;
            if (this.turn === 0 && this.phase === 'discard' && this.inRect(x, y, this.myPile, this.mw, this.mh, 30)) return this.discardMine(d.t);
            if (this.mode === '101' && ty < this.tableBottom + 10 && ty > this.tableTop - 20) {
                const why = this.whyNotAdd();
                if (why) { BG.sfx('bad'); return this.say(why, '#FF9A9A'); }
                const mi = this.meldAt(x, ty, [d.t]);
                if (mi >= 0) return this.addToMeld(mi, [d.t]);
                BG.sfx('bad');
                return this.say('Bu taşı işleyebileceğin bir grup yok.', '#FF9A9A');
            }
            const to = this.slotAt(x, y);
            if (to >= 0 && to !== d.slot) {
                const other = this.slots[to];
                this.slots[to] = d.t;
                this.slots[d.slot] = other;
                BG.sfx('tap');
            }
        }
        firstEmpty() {
            const i = this.slots.indexOf(null);
            return i < 0 ? SLOTS - 1 : i;
        }
        removeMine(tiles) {
            for (const t of tiles) {
                const i = this.slots.indexOf(t);
                if (i >= 0) this.slots[i] = null;
                this.sel.delete(t);
            }
        }
        draw(src) {
            let t;
            if (src === 'deck') {
                if (!this.deck.length) return this.endDraw();
                t = this.deck.pop();
            } else {
                t = this.discards[3].pop();
                if (this.mode === '101') {
                    this.mustUse = t;
                    this.say(this.opened[0] ? 'Yerden aldığın taşı bu el masaya koymalısın (işle ya da grup yap).' : 'Yerden aldın: bu el bu taşla EL AÇMALISIN. Açamazsan "Geri Bırak".', '#FFD27A', 5);
                }
            }
            const slot = this.firstEmpty();
            this.slots[slot] = t;
            t.fresh = 1.4;
            this.phase = 'discard';
            const [tx, ty] = this.slotRect(slot);
            this.fly(t, src === 'deck' ? this.deckPos : this.leftPile, [tx, ty], src === 'pile', null, 0.3);
            BG.sfx('swap');
            this.updateButtons();
        }
        /** Yerden almadan önce: bu taşla el açılabiliyor / kullanılabiliyor mu? */
        pileCheck(top) {
            const hand = this.myTiles(), okey = this.okey, all = hand.concat([top]);
            if (!this.opened[0]) {
                const ms = this.keepOne(bestMelds(all, okey, top).melds, all.length);
                const value = ms.some((m) => m.includes(top)) ? ms.reduce((a, m) => a + meldInfo(m, okey).value, 0) : 0;
                const pairs = findPairs(all, okey).slice(0, Math.floor((all.length - 1) / 2));
                const pairOk = pairs.length >= 5 && pairs.some((p) => p.includes(top));
                if (value >= 101) return { ok: true, msg: `Bu taşla açabilirsin: ${value} puan. Almak için el açmak ZORUNLU.` };
                if (pairOk) return { ok: true, msg: `Bu taşla çiftten açabilirsin (${pairs.length} çift). Almak için el açmak ZORUNLU.` };
                return { ok: false, msg: value ? `Bu taşla el açamazsın: en fazla ${value} puan yapıyorsun, 101 gerekli. Yerden alan o el açmak zorunda.` : 'Bu taş elindeki hiçbir seri ya da perde kullanılamıyor. Yerden alan o el bu taşla açmak zorunda.' };
            }
            if (this.openKind[0] === 'cift') {
                const ok = hand.some((t) => meldInfo([t, top], okey)) || this.table.some((m) => extendMeld(m, [top], okey));
                return ok ? { ok: true, msg: 'Bu taşı bu el masaya koymalısın.' } : { ok: false, msg: 'Bu taşı kullanabileceğin bir çift ya da grup yok.' };
            }
            const ok = this.table.some((m) => extendMeld(m, [top], okey)) || bestMelds(all, okey, top).value > 0;
            return ok ? { ok: true, msg: 'Bu taşı bu el masaya koymalısın (işle ya da grup yap).' } : { ok: false, msg: 'Bu taşı işleyebileceğin ya da grup yapabileceğin bir yer yok.' };
        }
        tryTakePile() {
            const top = this.discards[3][this.discards[3].length - 1];
            const chk = this.pileCheck(top);
            if (chk.ok) { this.draw('pile'); return this.say(chk.msg, '#FFD27A', 5); }
            BG.sfx('bad');
            this.panel({
                title: 'Yerden Alamazsın',
                subtitle: chk.msg,
                html: `<div class="ok-reveal">${this.tilesHTML([top])}</div>`,
                dismiss: 'close',
                buttons: [
                    { label: 'Ortadan Çek', kind: 'primary', action: () => { this.closePanel(); this.draw('deck'); } },
                    { label: 'Vazgeç', kind: 'ghost', action: () => this.closePanel() },
                ],
            });
        }
        giveBack() {
            const t = this.mustUse;
            if (!t || !this.myTiles().includes(t)) return;
            this.removeMine([t]);
            this.discards[3].push(t);
            this.mustUse = null;
            this.phase = 'draw';
            this.say('Taş geri bırakıldı, ortadan çek.');
            BG.sfx('whoosh');
            this.updateButtons();
        }
        mustUseBlocking() {
            return this.mode === '101' && this.mustUse && this.myTiles().includes(this.mustUse);
        }
        /** Masadaki açılmış bir gruba eklenebilen taş ("işler taş") mı? */
        isIsler(t) {
            return this.mode === '101' && this.table.some((m) => extendMeld(m, [t], this.okey));
        }
        islerSet() {
            const key = this.table.map((m) => m.tiles.length).join(',') + '|' + this.myTiles().map((t) => t.id).join(',');
            if (key !== this._islerKey) {
                this._islerKey = key;
                this._isler = new Set(this.myTiles().filter((t) => this.isIsler(t)));
            }
            return this._isler;
        }
        cezaYaz(p) {
            this.isleCeza[p] += 101;
            BG.sfx('bad');
            BG.haptic(60);
            this.say(p === 0 ? 'İşler taş attın: +101 ceza!' : `${NAMES[p]} işler taş attı: +101 ceza!`, '#FF8A8A', 3.5);
            const [x, y] = p === 0 ? [this.myPile[0] + this.mw / 2, this.myPile[1]] : this.avatar[p];
            this.texts.add(x, y - 10, '+101 ceza', { color: '#FF6A6A', size: 18, life: 1.6 });
        }
        discardMine(t, auto, confirmed) {
            if (this.turn !== 0 || this.phase !== 'discard') return;
            if (!auto && this.mustUseBlocking()) {
                BG.sfx('bad');
                this.say(this.opened[0] ? 'Önce yerden aldığın taşı masaya koy.' : 'Yerden taş aldın: önce el açmalısın ya da "Geri Bırak".', '#FF9A9A', 4);
                return;
            }
            const isler = this.isIsler(t);
            if (isler && !auto && !confirmed) {
                BG.sfx('bad');
                this.panel({
                    title: 'Bu Taş İşler!',
                    subtitle: 'Bu taş masadaki açılmış bir gruba eklenebilir. Atarsan 101 ceza puanı yazılır.',
                    html: `<div class="ok-reveal">${this.tilesHTML([t])}</div>`,
                    dismiss: 'close',
                    buttons: [
                        { label: 'Vazgeç', kind: 'primary', action: () => this.closePanel() },
                        { label: 'Yine de At (+101 ceza)', kind: 'ghost', action: () => { this.closePanel(); this.discardMine(t, false, true); } },
                    ],
                });
                return;
            }
            if (isler) this.cezaYaz(0);
            const slot = this.slots.indexOf(t);
            if (slot < 0) return;
            this.slots[slot] = null;
            this.sel.delete(t);
            const [sx, sy] = this.slotRect(slot);
            const rest = this.myTiles();
            if (this.mode === 'klasik') {
                const win = isWinning(rest, this.okey);
                if (win) {
                    this.fly(t, [sx, sy], [this.w / 2 - this.mw / 2, this.pilesY - 60], true, null, 0.35);
                    return this.finishKlasik(0, win, this.isWild(t));
                }
            }
            this.fly(t, [sx, sy], this.myPile, true, () => this.discards[0].push(t), 0.28);
            BG.sfx('drop', 3);
            if (this.mode === '101' && rest.length === 0) return this.finish101(0);
            this.nextTurn();
        }
        fly(t, from, to, faceUp, done, dur = 0.35) {
            this.flying.push({ t, from, to, faceUp, done, k: 0, dur });
        }

        // ------------------------------------------------------------ 101: el açma, yerleştirme, işleme
        /** Açılışta en az bir taş elde kalmalı (atmak için) */
        keepOne(melds, handCount) {
            const used = melds.reduce((a, m) => a + m.length, 0);
            if (used < handCount || !melds.length) return melds;
            const vals = melds.map((m) => (meldInfo(m, this.okey) || { value: 0 }).value);
            const k = vals.indexOf(Math.min(...vals));
            return melds.filter((_, i) => i !== k);
        }
        tryOpen() {
            if (this.turn !== 0 || this.phase !== 'discard') { BG.sfx('bad'); return this.say('El açmak için sıranın gelmesini ve taş çekmeyi bekle.', '#FF9A9A'); }
            const hand = this.myTiles(), okey = this.okey;
            const must = this.mustUseBlocking() ? this.mustUse : null;
            let bm = bestMelds(hand, okey, must);
            const melds = this.keepOne(bm.melds, hand.length);
            const value = melds.reduce((a, m) => a + meldInfo(m, okey).value, 0);
            let pairs = findPairs(hand, okey);
            if (pairs.length >= hand.length / 2) pairs = pairs.slice(0, Math.floor((hand.length - 1) / 2));
            const pairsOk = pairs.length >= 5 && (!must || pairs.some((p) => p.includes(must)));
            const seriOk = value >= 101 && (!must || melds.some((m) => m.includes(must)));
            if (!seriOk && !pairsOk) {
                BG.sfx('bad');
                return this.say(`Açmak için 101 puan ya da 5 çift gerekli. Elinle en fazla ${value} puan, ${pairs.length} çift.`, '#FF9A9A', 4);
            }
            const html = (ms) => `<div class="ok-reveal">${ms.map((g) => `<span class="ok-grp">${this.tilesHTML(g)}</span>`).join('')}</div>`;
            const btns = [];
            if (seriOk) btns.push({ label: `Seriden Aç (${value} puan)`, kind: 'primary', action: () => { this.closePanel(); this.commitOpen(melds, 'seri', value); } });
            if (pairsOk) btns.push({ label: `Çiftten Aç (${pairs.length} çift)`, kind: seriOk ? 'secondary' : 'primary', action: () => { this.closePanel(); this.commitOpen(pairs, 'cift', pairs.length); } });
            btns.push({ label: 'Vazgeç', kind: 'ghost', action: () => this.closePanel() });
            this.panel({ title: 'El Aç', subtitle: 'Bu gruplar masaya açılacak. Herkes görecek.', html: html(seriOk ? melds : pairs), buttons: btns, dismiss: 'close' });
        }
        commitOpen(melds, kind, pts) {
            const okey = this.okey;
            for (const m of melds) {
                const info = meldInfo(m, okey);
                this.removeMine(m);
                this.table.push({ owner: 0, tiles: info.order, type: info.type });
            }
            if (this.mustUse && melds.some((m) => m.includes(this.mustUse))) this.mustUse = null;
            this.opened[0] = true;
            this.openKind[0] = kind;
            this.openPts[0] = pts;
            BG.sfx('power');
            BG.haptic(40);
            this.say(kind === 'cift' ? `Çiftten el açtın (${pts} çift)!` : `El açtın: ${pts} puan!`, '#9BFFB5');
            this.updateButtons();
        }
        layNew() {
            if (this.turn !== 0 || this.phase !== 'discard') return BG.sfx('bad');
            const tiles = [...this.sel];
            if (!tiles.length) return this.say('Önce istakadan taşları seç (dokunarak).');
            if (tiles.length >= this.myTiles().length) return this.say('Atmak için elinde en az bir taş kalmalı.', '#FF9A9A');
            const info = meldInfo(tiles, this.okey);
            const wantPair = this.openKind[0] === 'cift';
            if (!info || (wantPair ? info.type !== 'pair' : info.type === 'pair')) {
                BG.sfx('bad');
                return this.say(wantPair ? 'Çiftten açtığın için sadece çift koyabilirsin.' : 'Seçtiğin taşlar geçerli bir seri ya da per değil.', '#FF9A9A');
            }
            this.removeMine(tiles);
            this.table.push({ owner: 0, tiles: info.order, type: info.type });
            if (tiles.includes(this.mustUse)) this.mustUse = null;
            BG.sfx('pop', 6);
            this.updateButtons();
        }
        addToMeld(mi, tiles) {
            if (this.mode !== '101') return;
            if (!this.opened[0]) { BG.sfx('bad'); return this.say('Masaya taş işlemek için önce el açmalısın.', '#FF9A9A'); }
            if (tiles.length >= this.myTiles().length) return this.say('Atmak için elinde en az bir taş kalmalı.', '#FF9A9A');
            const m = this.table[mi];
            const ext = extendMeld(m, tiles, this.okey);
            if (!ext) { BG.sfx('bad'); return this.say('Bu taş(lar) o gruba uymuyor.', '#FF9A9A'); }
            this.removeMine(tiles);
            m.tiles = ext.order;
            m.flash = 1;
            if (tiles.includes(this.mustUse)) this.mustUse = null;
            BG.sfx('pop', 7);
            BG.haptic(15);
            this.say(`${NAMES[m.owner] === 'Sen' ? 'Kendi grubuna' : NAMES[m.owner] + ' grubuna'} işledin.`, '#9BFFB5', 2);
            this.updateButtons();
        }

        // ------------------------------------------------------------ sıra ve süre
        nextTurn() {
            this.turn = (this.turn + 1) % 4;
            this.phase = this.turn === 0 ? 'draw' : 'wait';
            this.timer = TURN[this.mode];
            this.mustUse = null;
            this.sel.clear();
            this.updateButtons();
            if (this.turn === 0) {
                if (!this.deck.length && !this.discards[3].length) return this.endDraw();
                this.say('Sıra sende: ortadan ya da soldan (YERDEN) taş al.', '#FFE9A8', 3);
                BG.haptic(20);
                return;
            }
            this.after(1.3 + Math.random() * 0.9, () => this.aiTurn(this.turn));
        }
        autoPlay() {
            this.say('Süre doldu! Hamle otomatik yapıldı.', '#FF9A9A', 3);
            BG.sfx('bad');
            if (this.phase === 'draw') {
                if (!this.deck.length) return this.endDraw();
                this.draw('deck');
            }
            if (this.mustUseBlocking()) {
                this.giveBack();
                if (!this.deck.length) return this.endDraw();
                this.draw('deck');
            }
            let ts = this.myTiles().filter((t) => !this.isWild(t));
            const safe = ts.filter((t) => !this.isIsler(t));
            if (safe.length) ts = safe;
            let bi = 0, bv = -Infinity;
            ts.forEach((t, i) => {
                const v = handValue(this.myTiles().filter((x) => x !== t), this.okey);
                if (v > bv) { bv = v; bi = i; }
            });
            this.discardMine(ts[bi] || this.myTiles()[0], true);
        }

        // ------------------------------------------------------------ bilgisayar
        aiTurn(p) {
            if (this.state !== 'play' || this.turn !== p) return;
            const hand = this.hands[p], okey = this.okey;
            const prev = (p + 3) % 4, pile = this.discards[prev];
            const top = pile[pile.length - 1];
            const easy = this.level === 'easy';
            let take = false;
            if (top) {
                if (this.mode === '101') {
                    if (this.isWild(top)) take = true;
                    else if (!this.opened[p]) {
                        const bm = bestMelds(hand.concat([top]), okey, top);
                        const ms = this.keepOne(bm.melds, hand.length + 1);
                        take = ms.some((m) => m.includes(top)) && ms.reduce((a, m) => a + meldInfo(m, okey).value, 0) >= 101 && !(easy && Math.random() < 0.35);
                    } else take = this.table.some((m) => extendMeld(m, [top], okey)) || bestMelds(hand.concat([top]), okey, top).value > 0;
                } else {
                    const now = handValue(hand, okey);
                    let after = -1;
                    for (let i = 0; i < hand.length; i++) after = Math.max(after, handValue(hand.filter((_, j) => j !== i).concat([top]), okey));
                    take = after - now >= (easy ? 1.6 : 0.9) || this.isWild(top);
                    if (easy && Math.random() < 0.3) take = false;
                }
            }
            let drawn;
            if (take) { drawn = pile.pop(); this.fly(drawn, this.pilePosOf(prev), this.avatar[p], true, null, 0.3); }
            else {
                if (!this.deck.length) return this.endDraw();
                drawn = this.deck.pop();
                this.fly(drawn, this.deckPos, this.avatar[p], false, null, 0.3);
            }
            hand.push(drawn);
            BG.sfx('swap');
            this.after(1.1 + Math.random() * 0.7, () => {
                if (this.state !== 'play') return;
                if (this.mode === 'klasik') return this.aiDiscardKlasik(p);
                const before = this.table.length;
                this.aiPlay101(p, take ? drawn : null);
                this.after(this.table.length !== before ? 1.6 : 0.8, () => this.aiDiscard101(p));
            });
        }
        pilePosOf(p) {
            return p === 3 ? this.leftPile : p === 0 ? this.myPile : [this.avatar[p][0] + 18, this.avatar[p][1] - 22];
        }
        aiPlay101(p, must) {
            const hand = this.hands[p], okey = this.okey, easy = this.level === 'easy';
            const put = (m) => {
                const info = meldInfo(m, okey);
                for (const t of m) hand.splice(hand.indexOf(t), 1);
                this.table.push({ owner: p, tiles: info.order, type: info.type, flash: 1 });
                m.forEach((t, i) => this.fly(t, this.avatar[p], [this.w / 2, this.tableTop + 20], true, null, 0.35 + i * 0.03));
            };
            if (!this.opened[p]) {
                const bm = bestMelds(hand, okey, must);
                const ms = this.keepOne(bm.melds, hand.length);
                const value = ms.reduce((a, m) => a + meldInfo(m, okey).value, 0);
                const pairs = findPairs(hand, okey).slice(0, Math.floor((hand.length - 1) / 2));
                if (value >= 101 && (!easy || Math.random() < 0.85)) {
                    ms.forEach(put);
                    this.opened[p] = true;
                    this.openKind[p] = 'seri';
                    this.openPts[p] = value;
                    this.say(`${NAMES[p]} el açtı: ${value} puan`, '#9BD8FF', 3);
                    BG.sfx('power');
                } else if (pairs.length >= (easy ? 6 : 5) && value < 80) {
                    pairs.forEach(put);
                    this.opened[p] = true;
                    this.openKind[p] = 'cift';
                    this.openPts[p] = pairs.length;
                    this.say(`${NAMES[p]} çiftten açtı (${pairs.length} çift)`, '#9BD8FF', 3);
                    BG.sfx('power');
                }
                return;
            }
            // açmışsa: yeni gruplar + işleme
            if (this.openKind[p] === 'cift') {
                const pairs = findPairs(hand, okey);
                for (const pr of pairs) if (hand.length > 2) put(pr);
            } else {
                const bm = bestMelds(hand, okey);
                this.keepOne(bm.melds, hand.length).forEach(put);
            }
            let changed = true;
            while (changed && hand.length > 1) {
                changed = false;
                for (const t of hand.slice()) {
                    if (hand.length <= 1) break;
                    if (this.isWild(t) && hand.length > 2 && easy) continue;
                    const m = this.table.find((mm) => extendMeld(mm, [t], okey));
                    if (!m) continue;
                    m.tiles = extendMeld(m, [t], okey).order;
                    m.flash = 1;
                    hand.splice(hand.indexOf(t), 1);
                    this.fly(t, this.avatar[p], [this.w / 2, this.tableTop + 20], true, null, 0.35);
                    changed = true;
                }
            }
        }
        aiDiscard101(p) {
            if (this.state !== 'play') return;
            const hand = this.hands[p], okey = this.okey, easy = this.level === 'easy';
            const isler = hand.map((t) => this.isIsler(t));
            const anySafe = isler.some((x, i) => !x && !this.isWild(hand[i]));
            let bi = 0, bv = -Infinity;
            for (let i = 0; i < hand.length; i++) {
                if (this.isWild(hand[i]) && hand.length > 1) continue;
                if (isler[i] && anySafe) continue;
                let v = handValue(hand.filter((_, j) => j !== i), okey) + hand[i].n * 0.02;
                if (easy) v += Math.random() * 1.5;
                if (v > bv) { bv = v; bi = i; }
            }
            if (this.isIsler(hand[bi])) this.cezaYaz(p);
            const t = hand.splice(bi, 1)[0];
            this.fly(t, this.avatar[p], this.pilePosOf(p), true, () => this.discards[p].push(t), 0.3);
            BG.sfx('drop', 3);
            if (!hand.length) return this.after(0.5, () => this.finish101(p));
            this.after(0.6, () => this.nextTurn());
        }
        aiDiscardKlasik(p) {
            const hand = this.hands[p], okey = this.okey, easy = this.level === 'easy';
            for (let i = 0; i < hand.length; i++) {
                if (this.isWild(hand[i]) && hand.length > 1) continue;
                const res = isWinning(hand.filter((_, j) => j !== i), okey);
                if (res) {
                    const t = hand.splice(i, 1)[0];
                    this.fly(t, this.avatar[p], [this.w / 2 - this.mw / 2, this.pilesY - 60], true, null, 0.35);
                    return this.finishKlasik(p, res, this.isWild(t));
                }
            }
            let bi = 0, bv = -Infinity;
            for (let i = 0; i < hand.length; i++) {
                if (this.isWild(hand[i])) continue;
                let v = handValue(hand.filter((_, j) => j !== i), okey) + hand[i].n * 0.01;
                if (easy) v += Math.random() * 1.5;
                if (v > bv) { bv = v; bi = i; }
            }
            const t = hand.splice(bi, 1)[0];
            this.fly(t, this.avatar[p], this.pilePosOf(p), true, () => this.discards[p].push(t), 0.3);
            BG.sfx('drop', 3);
            this.after(0.6, () => this.nextTurn());
        }

        // ------------------------------------------------------------ el sonu
        penalties(winner) {
            return [0, 1, 2, 3].map((q) => {
                const ceza = this.isleCeza ? this.isleCeza[q] : 0;
                if (q === winner) return -101 + ceza;
                const hand = q === 0 ? this.myTiles() : this.hands[q];
                if (!this.opened[q]) return 202 + ceza;
                return hand.reduce((a, t) => a + (this.isWild(t) ? 101 : tilePoints(t, this.okey)), 0) + ceza;
            });
        }
        scoreHTML(pen) {
            const rows = [0, 1, 2, 3].map((q) => `<tr><td>${NAMES[q]}</td><td>${this.opened[q] ? (this.openKind[q] === 'cift' ? 'Çift' : 'Açtı') : 'Açmadı'}${this.isleCeza && this.isleCeza[q] ? `<br><small style="color:#FF8A8A">işler ×${this.isleCeza[q] / 101}</small>` : ''}</td><td>${pen[q] > 0 ? '+' : ''}${pen[q]}</td><td><b>${this.totals[q]}</b></td></tr>`).join('');
            return `<table class="ok-score"><tr><th>Oyuncu</th><th>Durum</th><th>Bu el</th><th>Toplam</th></tr>${rows}</table><p class="ok-note">Ceza puanı: az olan önde.</p>`;
        }
        finish101(p) {
            this.state = 'over';
            const pen = this.penalties(p);
            pen.forEach((v, q) => (this.totals[q] += v));
            if (p === 0) {
                this.wins++;
                BG.store.set('best.okey', this.wins);
                BG.sfx('win');
                BG.haptic(80);
                this.particles.emit(this.w / 2, this.h * 0.4, { count: 90, colors: COLORS.concat(['#fff', '#FFD23F']), shape: 'square', speed: [120, 420], size: [3, 7], life: [0.8, 1.5], gravity: 350 });
            } else BG.sfx('lose');
            this.updateButtons();
            this.after(1.0, () => this.panel({
                badge: p === 0 ? 'OKEY!' : null,
                title: p === 0 ? 'Elini Bitirdin!' : `${NAMES[p]} Bitirdi`,
                html: this.scoreHTML(pen),
                buttons: [
                    { label: 'Yeni El', icon: 'restart', kind: 'primary', action: () => this.start(this.mode, this.level) },
                    { label: 'Ana Menü', icon: 'home', kind: 'ghost', action: () => this.exit() },
                ],
            }));
        }
        endDraw() {
            if (this.state !== 'play') return;
            this.state = 'over';
            this.updateButtons();
            const pen = this.mode === '101' ? this.penalties(-1) : null;
            if (pen) pen.forEach((v, q) => (this.totals[q] += v));
            this.panel({
                title: 'Taşlar Bitti',
                subtitle: 'Kimse bitiremedi.',
                html: pen ? this.scoreHTML(pen) : '',
                buttons: [
                    { label: 'Yeni El', icon: 'restart', kind: 'primary', action: () => this.start(this.mode, this.level) },
                    { label: 'Ana Menü', icon: 'home', kind: 'ghost', action: () => this.exit() },
                ],
            });
        }
        finishKlasik(p, how, withOkey) {
            this.state = 'over';
            this.updateButtons();
            const me = p === 0;
            if (me) {
                this.wins++;
                BG.store.set('best.okey', this.wins);
                BG.sfx('win');
                BG.haptic(80);
                this.particles.emit(this.w / 2, this.h * 0.4, { count: 90, colors: COLORS.concat(['#fff', '#FFD23F']), shape: 'square', speed: [120, 420], size: [3, 7], life: [0.8, 1.5], gravity: 350 });
            } else BG.sfx('lose');
            const hand = me ? this.myTiles() : this.hands[p];
            const parts = how === 'cift' ? null : partition(hand, this.okey);
            const tilesHTML = parts ? parts.map((g) => `<span class="ok-grp">${this.tilesHTML(g)}</span>`).join('') : this.tilesHTML(hand);
            this.after(1.0, () => this.panel({
                badge: me ? 'OKEY!' : null,
                title: me ? 'Sen Bitirdin!' : `${NAMES[p]} Bitirdi`,
                subtitle: (how === 'cift' ? 'Çiftten bitti' : 'Seriden bitti') + (withOkey ? ' · Okey atarak!' : ''),
                html: `<div class="ok-reveal">${tilesHTML}</div>`,
                stats: [{ label: 'Kazandığın El', value: this.wins, hl: true }],
                buttons: [
                    { label: 'Yeni El', icon: 'restart', kind: 'primary', action: () => this.start(this.mode, this.level) },
                    { label: 'Ana Menü', icon: 'home', kind: 'ghost', action: () => this.exit() },
                ],
            }));
        }
        tilesHTML(hand) {
            return hand.map((t) => {
                if (t.fake) return `<span class="ok-t fake">✦</span>`;
                return `<span class="ok-t${this.isWild(t) ? ' wild' : ''}" style="color:${COLORS[t.c]}">${t.n}</span>`;
            }).join('');
        }

        // ------------------------------------------------------------ güncelleme ve çizim
        update(dt) {
            for (let i = this.flying.length - 1; i >= 0; i--) {
                const f = this.flying[i];
                f.k += dt / f.dur;
                if (f.k >= 1) {
                    this.flying.splice(i, 1);
                    if (f.done) f.done();
                }
            }
            if (this.slots) for (const t of this.slots) if (t && t.fresh > 0) t.fresh -= dt;
            if (this.table) for (const m of this.table) if (m.flash > 0) m.flash -= dt;
            if (this.notice) { this.notice.t -= dt; if (this.notice.t <= 0) this.notice = null; }
            if (this.state === 'play' && !this.panelEl) {
                this.timer -= dt;
                if (this.timer <= 0 && this.turn === 0) {
                    this.timer = TURN[this.mode];
                    this.autoPlay();
                }
            }
        }
        tileSprite(t, w, h, faceUp) {
            this.tcache = this.tcache || {};
            const wild = faceUp && this.isWild(t);
            const key = (faceUp ? (t.fake ? 'f' : t.c + ':' + t.n) : 'back') + (wild ? 'w' : '') + ':' + w + 'x' + h;
            if (this.tcache[key]) return this.tcache[key];
            const c = BG.sprite(w, h + 3, this.dpr, (x) => {
                x.fillStyle = 'rgba(0,0,0,0.3)';
                BG.roundRect(x, 0, 3, w, h, w * 0.16);
                x.fill();
                if (!faceUp) {
                    const g = x.createLinearGradient(0, 0, 0, h);
                    g.addColorStop(0, '#3A8F6A');
                    g.addColorStop(1, '#22664A');
                    x.fillStyle = g;
                    BG.roundRect(x, 0, 0, w, h, w * 0.16);
                    x.fill();
                    x.strokeStyle = 'rgba(255,255,255,0.25)';
                    x.lineWidth = 1.5;
                    BG.roundRect(x, w * 0.15, h * 0.12, w * 0.7, h * 0.76, w * 0.1);
                    x.stroke();
                    return;
                }
                const g = x.createLinearGradient(0, 0, 0, h);
                g.addColorStop(0, '#FFFDF6');
                g.addColorStop(1, '#EFE5CC');
                x.fillStyle = g;
                BG.roundRect(x, 0, 0, w, h, w * 0.16);
                x.fill();
                if (wild) {
                    x.strokeStyle = '#FFB300';
                    x.lineWidth = Math.max(1.5, w * 0.08);
                    BG.roundRect(x, 1, 1, w - 2, h - 2, w * 0.14);
                    x.stroke();
                }
                x.textAlign = 'center';
                x.textBaseline = 'middle';
                if (t.fake) {
                    x.fillStyle = '#2E9E5A';
                    x.font = `700 ${h * 0.5}px sans-serif`;
                    x.fillText('✦', w / 2, h * 0.45);
                    if (h > 30) { x.font = `600 ${h * 0.16}px Fredoka, sans-serif`; x.fillText('SAHTE', w / 2, h * 0.82); }
                    return;
                }
                x.fillStyle = COLORS[t.c];
                x.font = `700 ${h * 0.5}px Fredoka, sans-serif`;
                x.fillText(t.n, w / 2, h * 0.42);
                x.beginPath();
                x.arc(w / 2, h * 0.76, h * 0.07, 0, Math.PI * 2);
                x.fill();
                if (wild) {
                    x.fillStyle = '#FFB300';
                    x.font = `700 ${h * 0.22}px sans-serif`;
                    x.fillText('★', w * 0.8, h * 0.16);
                }
            });
            this.tcache[key] = c;
            return c;
        }
        drawTile(ctx, t, x, y, w, h, faceUp = true) {
            ctx.drawImage(this.tileSprite(t, w, h, faceUp), x, y, w, h + 3);
        }
        render(ctx) {
            const w = this.w;
            this.drawLayer(ctx, 'bg', (c) => {
                const g = c.createRadialGradient(w / 2, this.h * 0.4, 40, w / 2, this.h * 0.4, this.h * 0.7);
                g.addColorStop(0, '#2E8B57');
                g.addColorStop(1, '#0F3D26');
                c.fillStyle = g;
                c.fillRect(0, 0, w, this.h);
                c.fillStyle = 'rgba(0,0,0,0.14)';
                BG.roundRect(c, 6, this.tableTop - 8, w - 12, this.tableBottom - this.tableTop + 12, 14);
                c.fill();
                c.fillStyle = '#7A4A22';
                BG.roundRect(c, this.rackX - 6, this.rackY - 2, this.sw * this.cols + 12, this.th * 2 + 22, 12);
                c.fill();
                c.fillStyle = '#9A6232';
                BG.roundRect(c, this.rackX - 6, this.rackY - 2, this.sw * this.cols + 12, 7, 6);
                c.fill();
                c.strokeStyle = 'rgba(255,255,255,0.18)';
                c.setLineDash([5, 5]);
                c.lineWidth = 1.5;
                for (const [px, py] of [this.leftPile, this.myPile]) { BG.roundRect(c, px - 3, py - 3, this.mw + 6, this.mh + 6, 8); c.stroke(); }
                c.setLineDash([]);
            });
            if (this.state === 'menu' || !this.hands) return;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            const turnFrac = Math.max(0, this.timer / TURN[this.mode]);
            // rakipler
            for (let p = 1; p < 4; p++) {
                const [ax, ay] = this.avatar[p];
                const active = this.turn === p && this.state === 'play';
                ctx.fillStyle = 'rgba(0,0,0,0.25)';
                ctx.beginPath();
                ctx.arc(ax, ay, 22, 0, Math.PI * 2);
                ctx.fill();
                if (active) {
                    ctx.strokeStyle = turnFrac > 0.3 ? '#7CFF8A' : '#FF6A6A';
                    ctx.lineWidth = 4;
                    ctx.beginPath();
                    ctx.arc(ax, ay, 22, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * turnFrac);
                    ctx.stroke();
                }
                ctx.fillStyle = AV_COLORS[p];
                ctx.beginPath();
                ctx.arc(ax, ay, 17, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#fff';
                ctx.font = '700 16px Fredoka, sans-serif';
                ctx.fillText(NAMES[p][0], ax, ay + 1);
                ctx.font = '600 11px Fredoka, sans-serif';
                ctx.fillStyle = 'rgba(255,255,255,0.9)';
                ctx.fillText(`${NAMES[p]} · ${this.hands[p].length} taş`, ax, ay + 32);
                if (this.mode === '101') {
                    ctx.font = '600 10px Fredoka, sans-serif';
                    ctx.fillStyle = this.opened[p] ? '#9BFFB5' : 'rgba(255,255,255,0.45)';
                    ctx.fillText(this.opened[p] ? (this.openKind[p] === 'cift' ? `Çift açtı (${this.openPts[p]})` : `Açtı (${this.openPts[p]})`) : 'Açmadı', ax, ay + 45);
                }
                if (this.isleCeza && this.isleCeza[p]) {
                    ctx.font = '700 10px Fredoka, sans-serif';
                    ctx.fillStyle = '#FF8A8A';
                    ctx.fillText(`Ceza +${this.isleCeza[p]}`, ax, ay - 30);
                }
                // son attığı taş
                const pile = this.discards[p];
                if (pile.length && p !== 3) this.drawTile(ctx, pile[pile.length - 1], ax + 26, ay - 20, 18, 25);
            }
            // ortak masa: açılmış gruplar
            this.tl = this.layoutTable();
            if (this.mode === '101') {
                if (!this.table.length) {
                    ctx.font = '600 13px Fredoka, sans-serif';
                    ctx.fillStyle = 'rgba(255,255,255,0.35)';
                    ctx.fillText('Açılan eller burada herkese görünür', w / 2, (this.tableTop + this.tableBottom) / 2);
                }
                for (const L of this.tl.labels) {
                    ctx.textAlign = 'left';
                    ctx.font = '700 11px Fredoka, sans-serif';
                    ctx.fillStyle = L.owner === 0 ? '#C9B8FF' : AV_COLORS[L.owner];
                    ctx.fillText(NAMES[L.owner], 12, L.y + 13);
                }
                ctx.textAlign = 'center';
                const canAdd = this.turn === 0 && this.phase === 'discard' && this.opened[0];
                const cand = this.drag && this.drag.moved ? [this.drag.t] : [...this.sel];
                const valid = canAdd ? this.validMelds(cand) : new Set();
                const hover = this.drag && this.drag.moved && canAdd ? this.meldAt(this.drag.x, this.drag.y - this.th * 0.4, [this.drag.t]) : -1;
                for (const r of this.tl.melds) {
                    const m = this.table[r.i];
                    if (valid.has(r.i)) {
                        ctx.fillStyle = r.i === hover ? 'rgba(124,255,138,0.45)' : 'rgba(124,255,138,0.16)';
                        BG.roundRect(ctx, r.x - 4, r.y - 4, r.w + 6, r.h + 9, 6);
                        ctx.fill();
                        ctx.strokeStyle = '#7CFF8A';
                        ctx.lineWidth = r.i === hover ? 3 : 2;
                        ctx.stroke();
                    }
                    if (m.flash > 0) {
                        ctx.fillStyle = `rgba(255,255,255,${m.flash * 0.35})`;
                        BG.roundRect(ctx, r.x - 3, r.y - 3, r.w + 4, r.h + 7, 5);
                        ctx.fill();
                    }
                    m.tiles.forEach((t, k) => this.drawTile(ctx, t, r.x + k * (r.tw + 1), r.y, r.tw, r.th));
                }
            }
            // deste, gösterge, atık yerleri
            const [dx, dy] = this.deckPos;
            const glowDraw = this.turn === 0 && this.phase === 'draw' && this.state === 'play';
            const glow = (x, y) => {
                ctx.strokeStyle = `rgba(255,214,60,${0.6 + Math.sin(this.time * 6) * 0.3})`;
                ctx.lineWidth = 3;
                BG.roundRect(ctx, x - 5, y - 5, this.mw + 10, this.mh + 10, 9);
                ctx.stroke();
            };
            if (this.deck.length) {
                for (let k = Math.min(3, Math.ceil(this.deck.length / 12)); k >= 0; k--) this.drawTile(ctx, this.indicator, dx - k * 1.5, dy - k * 2, this.mw, this.mh, false);
                ctx.fillStyle = '#fff';
                ctx.font = '700 13px Fredoka, sans-serif';
                ctx.fillText(this.deck.length, dx + this.mw / 2, dy + this.mh / 2);
                if (glowDraw) glow(dx, dy);
            }
            this.drawTile(ctx, this.indicator, this.indPos[0], this.indPos[1], this.mw, this.mh);
            ctx.font = '600 9px Fredoka, sans-serif';
            ctx.fillStyle = 'rgba(255,255,255,0.7)';
            ctx.fillText('ORTA', dx + this.mw / 2, dy + this.mh + 11);
            ctx.fillText('GÖSTERGE', this.indPos[0] + this.mw / 2, this.indPos[1] + this.mh + 11);
            const lp = this.discards[3], lt = lp[lp.length - 1];
            if (lt) this.drawTile(ctx, lt, this.leftPile[0], this.leftPile[1], this.mw, this.mh);
            if (glowDraw && lt) glow(this.leftPile[0], this.leftPile[1]);
            ctx.fillText('YERDEN (Ali)', this.leftPile[0] + this.mw / 2 + 8, this.leftPile[1] + this.mh + 11);
            const mp = this.discards[0], mt = mp[mp.length - 1];
            if (mt) this.drawTile(ctx, mt, this.myPile[0], this.myPile[1], this.mw, this.mh);
            ctx.fillText('AT', this.myPile[0] + this.mw / 2, this.myPile[1] + this.mh + 11);
            // elindeki taşların toplamı ve açılış puanı
            const mine = this.myTiles();
            const sum = mine.reduce((a, t) => a + (this.isWild(t) ? 0 : tilePoints(t, this.okey)), 0);
            const gapL = (this.leftPile[0] + this.mw + this.deckPos[0]) / 2, gapR = (this.indPos[0] + this.mw + this.myPile[0]) / 2;
            ctx.font = '600 10px Fredoka, sans-serif';
            ctx.fillStyle = 'rgba(255,255,255,0.65)';
            ctx.fillText('ELİMDEKİ TOPLAM', gapL, this.pilesY + 10);
            ctx.font = '700 20px Fredoka, sans-serif';
            ctx.fillStyle = '#FFE27A';
            ctx.fillText(sum, gapL, this.pilesY + 29);
            ctx.font = '600 10px Fredoka, sans-serif';
            ctx.fillStyle = 'rgba(255,255,255,0.65)';
            if (this.isleCeza && this.isleCeza[0]) ctx.fillStyle = '#FF8A8A';
            ctx.fillText(this.isleCeza && this.isleCeza[0] ? `${mine.length} taş · ceza ${this.isleCeza[0]}` : `${mine.length} taş`, gapL, this.pilesY + 45);
            if (this.mode === '101') {
                const sig = mine.map((t) => t.id).sort((a, b) => a - b).join(',') + '|' + this.opened[0];
                if (sig !== this._sig) {
                    this._sig = sig;
                    const ms = this.keepOne(bestMelds(mine, this.okey).melds, mine.length);
                    this._power = ms.reduce((a, m) => a + meldInfo(m, this.okey).value, 0);
                    this._pairs = Math.min(findPairs(mine, this.okey).length, Math.floor((mine.length - 1) / 2));
                }
                ctx.fillStyle = 'rgba(255,255,255,0.65)';
                ctx.fillText(this.opened[0] ? 'ELDEKİ GRUPLAR' : 'AÇILIŞ PUANI', gapR, this.pilesY + 10);
                ctx.font = '700 20px Fredoka, sans-serif';
                ctx.fillStyle = this.opened[0] ? '#9BFFB5' : this._power >= 101 ? '#7CFF8A' : '#FFFFFF';
                ctx.fillText(this.opened[0] ? this._power : `${this._power}/101`, gapR, this.pilesY + 29);
                ctx.font = '600 10px Fredoka, sans-serif';
                ctx.fillStyle = this._pairs >= 5 && !this.opened[0] ? '#7CFF8A' : 'rgba(255,255,255,0.65)';
                ctx.fillText(`${this._pairs} çift`, gapR, this.pilesY + 45);
            }
            // durum yazısı + süre
            ctx.font = '600 11px Fredoka, sans-serif';
            ctx.fillStyle = 'rgba(255,255,255,0.8)';
            ctx.fillText(`OKEY: ${CNAMES[this.okey.c]} ${this.okey.n}`, w / 2, this.pilesY - 11);
            if (this.state === 'play' && this.turn === 0) {
                const bw = this.sw * this.cols;
                ctx.fillStyle = 'rgba(0,0,0,0.35)';
                ctx.fillRect(this.rackX, this.rackY - 6, bw, 4);
                ctx.fillStyle = turnFrac > 0.3 ? '#7CFF8A' : '#FF6A6A';
                ctx.fillRect(this.rackX, this.rackY - 6, bw * turnFrac, 4);
            }
            // istaka (kırmızı nokta = işler taş)
            const isler = this.mode === '101' && this.state === 'play' ? this.islerSet() : new Set();
            for (let i = 0; i < SLOTS; i++) {
                const t = this.slots[i];
                if (!t || (this.drag && this.drag.moved && this.drag.t === t) || this.flying.some((f) => f.t === t)) continue;
                const [sx, sy, sw, sh] = this.slotRect(i);
                const lift = this.sel.has(t) ? 7 : 0;
                this.drawTile(ctx, t, sx, sy - lift, sw, sh);
                if (isler.has(t)) {
                    const px = sx + sw - 5, py = sy - lift + 5;
                    ctx.fillStyle = '#fff';
                    ctx.beginPath();
                    ctx.arc(px, py, 5.5, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.fillStyle = `rgba(229,30,40,${0.8 + Math.sin(this.time * 5) * 0.2})`;
                    ctx.beginPath();
                    ctx.arc(px, py, 4, 0, Math.PI * 2);
                    ctx.fill();
                }
                if (t === this.mustUse || t.fresh > 0) {
                    ctx.strokeStyle = t === this.mustUse ? '#FF8A3D' : `rgba(94,224,255,${Math.min(1, t.fresh)})`;
                    ctx.lineWidth = 2.5;
                    BG.roundRect(ctx, sx, sy - lift, sw, sh, sw * 0.16);
                    ctx.stroke();
                }
            }
            for (const f of this.flying) {
                const k = BG.ease.inOutQuad(Math.min(1, f.k));
                const x = BG.lerp(f.from[0], f.to[0], k), y = BG.lerp(f.from[1], f.to[1], k) - Math.sin(k * Math.PI) * 20;
                this.drawTile(ctx, f.t, x, y, this.mw * 0.8, this.mh * 0.8, f.faceUp);
            }
            if (this.drag && this.drag.moved) this.drawTile(ctx, this.drag.t, this.drag.x - this.sw / 2, this.drag.y - this.th * 0.9, this.sw, this.th);
            // bildirim
            const msg = this.notice ? this.notice : this.state === 'play' ? { text: this.turn === 0 ? (this.phase === 'draw' ? `Sıra sende · ${Math.ceil(this.timer)} sn · taş al` : `Sıra sende · ${Math.ceil(this.timer)} sn · taş at`) : `${NAMES[this.turn]} düşünüyor…`, color: 'rgba(255,255,255,0.85)', t: 1 } : null;
            if (msg) {
                ctx.font = '600 12px Fredoka, sans-serif';
                const tw = Math.min(w - 20, ctx.measureText(msg.text).width + 22);
                const y = this.tableBottom + 13;
                ctx.globalAlpha = Math.min(1, msg.t * 2);
                ctx.fillStyle = 'rgba(0,0,0,0.45)';
                BG.roundRect(ctx, w / 2 - tw / 2, y - 11, tw, 22, 11);
                ctx.fill();
                ctx.fillStyle = msg.color;
                ctx.fillText(msg.text, w / 2, y + 1, w - 30);
                ctx.globalAlpha = 1;
            }
            this.particles.draw(ctx);
        }
        canPause() {
            return this.state === 'play';
        }
    }

    BG.register('okey', Okey);
    Okey.engine = { isWinning, handValue, effective, meldInfo, extendMeld, bestMelds, findPairs };
})();
