/**
 * Arı Kalkanı — tek çizgi çizerek köpeği arılardan koru (Matter.js fiziği).
 * Çizgi parmak kalkınca katı cisme dönüşüp düşer; ardından kovandan arılar saldırır.
 * Süre bitene kadar hiçbir arı köpeğe değmezse bölüm kazanılır. Az mürekkep = çok yıldız.
 */
(function () {
    'use strict';
    const M = window.Matter;
    if (!M) return;
    const { Engine, Bodies, Body, Composite, Events } = M;

    const W = 400, H = 720, GY = 440, STEP = 1000 / 60;
    const LINE = 7, DOG_R = 26, BEE_R = 7, EDGE = 26, BEE_SPEED = 2.6;

    function rng(seed) {
        let s = seed >>> 0;
        return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
    }
    const angDist = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
    const smooth = (e0, e1, x) => { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
    const arc = (cx, cy, rx, ry, a0, a1, n, mod) => {
        const out = [];
        for (let i = 0; i <= n; i++) {
            const t = a0 + ((a1 - a0) * i) / n, k = mod ? mod(t) : 1;
            out.push([cx + rx * k * Math.cos(t), cy + ry * k * Math.sin(t)]);
        }
        return out;
    };
    const pathLen = (p) => { let s = 0; for (let i = 1; i < p.length; i++) s += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return s; };
    // köpeğin üstüne kubbe (yarım daire) çözüm çizgisi
    const dome = (x, y, r) => arc(x, y, r, r, Math.PI, Math.PI * 2, 24);
    const lid = (x1, x2, y, th) => (th ? [[x1, y - th], [x2, y - th], [x2, y], [x1, y], [x1, y - th]] : [[x1, y], [x2, y]]);

    // ------------------------------------------------------------------ arazi parçaları
    const STYLES = {
        ellipse: () => 1,
        bear: (t) => 1 + 0.3 * Math.exp(-(angDist(t, -Math.PI / 2 - 0.95) ** 2) / 0.03) + 0.3 * Math.exp(-(angDist(t, -Math.PI / 2 + 0.95) ** 2) / 0.03),
        flower: (t) => 1 + 0.08 * Math.sin(6 * t) * smooth(0.45, 0.9, angDist(t, -Math.PI / 2)),
        blob: (t) => 1 + (0.12 * Math.sin(2 * t + 0.7) + 0.06 * Math.sin(3 * t)) * smooth(0.45, 0.9, angDist(t, -Math.PI / 2)),
    };
    /** Boyunlu oyuk (şişe gibi). Yol soldan sağa gider, katı toprak yolun "sağ" tarafında kalır. */
    function bowl(cx, nw, nh, rx, ry, style, top = GY, off = 0) {
        const hw = nw / 2, yN = top + nh, mod = STYLES[style] || STYLES.ellipse;
        ry = Math.min(ry, (690 - DOG_R - yN) / 2);
        const cy = yN + ry * Math.sqrt(Math.max(0, 1 - (hw / rx) ** 2));
        const tL = Math.atan2((yN - cy) / ry, -hw / rx), tR = Math.atan2((yN - cy) / ry, hw / rx);
        const pts = [[cx - hw + off, top], [cx - hw, yN], ...arc(cx, cy, rx, ry, tL, tR - Math.PI * 2, 40, mod), [cx + hw, yN], [cx + hw + off, top]];
        const by = cy + ry * mod(Math.PI / 2);
        return { pts, dog: [cx, by - DOG_R - 2], open: [cx - hw + off, cx + hw + off, top] };
    }
    function pit(cx, w, depth, dogOff = 0, top = GY) {
        const r = 34, l = cx - w / 2, rr = cx + w / 2, b = top + depth;
        const pts = [[l, top], [l, b - r], ...arc(l + r, b - r, r, r, Math.PI, Math.PI / 2, 8), ...arc(rr - r, b - r, r, r, Math.PI / 2, 0, 8), [rr, top]];
        return { pts, dog: [cx + dogOff, b - DOG_R - 1], open: [l, rr, top] };
    }
    function valley(cx, w, depth, bw, top = GY) {
        const b = top + depth;
        return { pts: [[cx - w / 2, top], [cx - bw / 2, b], [cx + bw / 2, b], [cx + w / 2, top]], dog: [cx, b - DOG_R - 1], open: [cx - w / 2, cx + w / 2, top] };
    }

    // ------------------------------------------------------------------ bölüm planı (30 farklı bölüm)
    const PLAN = [
        ['bowl', 'ellipse', 'Şişe Yuva'], ['pit', '', 'Derin Çukur'], ['bowl', 'bear', 'Ayıcık Mağarası'], ['pillars', 'ellipse', 'İki Sütun'], ['flat', '', 'Açık Çayır'],
        ['valley', '', 'Vadi'], ['slant', 'ellipse', 'Eğri Tünel'], ['shelf', '', 'Uçan Kaya'], ['bowl', 'flower', 'Çiçek Oyuğu'], ['cliff', '', 'Uçurum Dibi'],
        ['double', 'ellipse', 'İkiz Oyuk'], ['pit', 'wide', 'Geniş Hendek'], ['pillars', 'bear', 'Kuleli Yuva'], ['flat', 'bumps', 'Tepeli Çayır'], ['valley', 'deep', 'Derin Vadi'],
        ['slant', 'blob', 'Kayan Geçit'], ['shelf', 'low', 'Alçak Kaya'], ['bowl', 'blob', 'Damla Mağara'], ['cliff', 'mirror', 'Sağ Uçurum'], ['double', 'pit', 'Çukur ve Yuva'],
        ['bowl', 'tall', 'Kuyu'], ['pillars', 'flower', 'Bahçe Kapısı'], ['pit', 'rock', 'Kayalı Hendek'], ['valley', 'rock', 'Kayalı Vadi'], ['slant', 'bear', 'Gizli Tünel'],
        ['shelf', 'rock', 'Kaya Adası'], ['flat', 'two', 'İki Kovan'], ['cliff', 'rock', 'Taşlı Uçurum'], ['double', 'valley', 'Vadi ve Yuva'], ['bowl', 'bear2', 'Büyük Final'],
    ];

    function makeLevel(n) {
        const [kind, flag, name] = PLAN[n - 1];
        const r = rng(n * 977 + 13);
        const R = (a, b) => a + r() * (b - a);
        let surf, dog, rocks = [], sols = [], hives = [];
        const flatL = (x, y = GY) => [[-600, y], [x, y]];
        const flatR = (x, y = GY) => [[x, y], [W + 600, y]];
        const withLid = (o, extra = 34) => {
            sols.push(lid(o[0] - extra, o[1] + extra, o[2] - 4, 0));
            sols.push(lid(o[0] - extra, o[1] + extra, o[2] - 4, 22));
            sols.push(arc((o[0] + o[1]) / 2, o[2] - 4, (o[1] - o[0]) / 2 + extra, (o[1] - o[0]) / 2 + extra, Math.PI, Math.PI * 2, 20));
            sols.push(lid(o[0] - extra - 30, o[1] + extra + 30, o[2] - 4, 22));
        };
        if (kind === 'bowl' || kind === 'slant' || kind === 'pillars') {
            const cx = R(150, 250);
            const style = flag === 'tall' ? 'ellipse' : flag === 'bear2' ? 'bear' : flag;
            const rx = flag === 'tall' ? R(62, 72) : flag === 'bear2' ? 135 : R(95, 125);
            const ry = flag === 'tall' ? R(100, 108) : flag === 'bear2' ? 92 : R(72, 92);
            const nw = flag === 'tall' ? R(70, 80) : R(66, 104);
            if (kind === 'pillars') {
                const ph = R(50, 80), pw = R(34, 48);
                const b = bowl(cx, nw, R(30, 50) + ph, rx, ry, style, GY - ph);
                surf = [...flatL(cx - nw / 2 - pw), [cx - nw / 2 - pw, GY - ph], ...b.pts, [cx + nw / 2 + pw, GY - ph], ...flatR(cx + nw / 2 + pw)];
                dog = b.dog;
                withLid(b.open, Math.min(pw - 6, 34));
            } else {
                const off = kind === 'slant' ? (r() < 0.5 ? -1 : 1) * R(45, 70) : 0;
                const b = bowl(cx, nw, R(28, 55), rx, ry, style, GY, off);
                surf = [...flatL(b.open[0]), ...b.pts, ...flatR(b.open[1])];
                dog = b.dog;
                withLid(b.open);
            }
        } else if (kind === 'pit') {
            const w = flag === 'wide' ? R(180, 210) : R(120, 150);
            const cx = R(130 + w / 2 - 60, 270 - w / 2 + 60);
            const p = pit(cx, w, R(120, 160), R(-20, 20));
            surf = [...flatL(p.open[0]), ...p.pts, ...flatR(p.open[1])];
            dog = p.dog;
            withLid(p.open);
            sols.push(dome(dog[0], dog[1] + DOG_R + 1 - 4, DOG_R * 2 + 18));
            if (flag === 'rock') rocks.push({ x: cx + R(-40, 40), y: GY - 150, w: 90, h: 26 });
        } else if (kind === 'valley') {
            const w = flag === 'deep' ? R(170, 200) : R(190, 220), depth = flag === 'deep' ? R(170, 200) : R(110, 140);
            const v = valley(200 + R(-30, 30), w, depth, 74);
            surf = [...flatL(v.open[0]), ...v.pts, ...flatR(v.open[1])];
            dog = v.dog;
            withLid(v.open, 46);
            // vadinin içinde iki eğik duvar arasına sıkışan kapak
            const vy = GY + depth * 0.35, half = (w / 2) - ((w - 74) / 2) * 0.35;
            sols.push(lid(v.dog[0] - half + 4, v.dog[0] + half - 4, vy, 0));
            sols.push(lid(v.dog[0] - half + 4, v.dog[0] + half - 4, vy, 18));
            if (flag === 'rock') rocks.push({ x: v.open[0] + 30, y: GY - 120, w: 80, h: 24 });
        } else if (kind === 'flat') {
            const y = GY + 80, x = R(150, 250);
            surf = [[-600, y], [W + 600, y]];
            if (flag === 'bumps') surf = [[-600, y], [x - 120, y], [x - 95, y - 30], [x - 70, y], [x + 70, y], [x + 95, y - 30], [x + 120, y], [W + 600, y]];
            dog = [x, y - DOG_R - 1];
            for (const rr of [DOG_R * 2 + 18, DOG_R * 2 + 40]) sols.push(dome(x, y - 4, rr));
            sols.push([[x - DOG_R - 40, y - 4], [x - DOG_R - 40, y - DOG_R * 2 - 40], [x + DOG_R + 40, y - DOG_R * 2 - 40], [x + DOG_R + 40, y - 4]]);
            if (flag === 'bumps') sols.push(arc(x, y - 22, 105, 95, Math.PI, Math.PI * 2, 24));
        } else if (kind === 'shelf') {
            const px = R(150, 250), py = flag === 'low' ? GY + 20 : GY - 40, pw = 210;
            surf = [[-600, GY + 170], [W + 600, GY + 170]];
            rocks.push({ x: px, y: py, w: pw, h: 26 });
            for (const sd of [-1, 1]) rocks.push({ x: px + sd * (pw / 2 - 9), y: py - 20, w: 18, h: 16 }); // uçlarda tutamak taşları
            dog = [px + R(-20, 20), py - 13 - DOG_R - 1];
            for (const rr of [DOG_R * 2 + 18, DOG_R * 2 + 34]) sols.push(dome(dog[0], py - 13 - 4, rr));
            // köpeği ve kayayı tamamen saran halka
            sols.push(arc(px, py - 20, 108, 108, -Math.PI / 2, Math.PI * 1.5 - 0.05, 40));
            if (flag === 'rock') rocks.push({ x: px + (px < 200 ? 110 : -110), y: py - 140, w: 80, h: 24 });
        } else if (kind === 'cliff') {
            const cx = R(110, 150), top = GY - 30, bot = GY + 100;
            surf = [[-600, top], [cx, top], [cx, bot], [W + 600, bot]];
            dog = [cx + DOG_R + 3, bot - DOG_R - 1];
            const fx = cx + DOG_R * 2 + 70;
            // uçurumun üstünden başlayıp köşeden aşağı inen çatı
            sols.push([[cx - 40, top - 4], [cx + 1, top - 4], [fx, bot - 4]]);
            sols.push([[cx - 60, top - 4], [cx + 1, top - 4], [fx, bot - 4], [fx + 30, bot - 4]]);
            sols.push([[cx - 40, top - 4], [cx + 1, top - 4], ...arc(cx + 1, bot - 4, fx - cx, bot - top, -Math.PI / 2, 0, 18).slice(1)]);
            if (flag === 'rock') rocks.push({ x: 300, y: GY - 120, w: 90, h: 24 });
        } else if (kind === 'double') {
            const dogLeft = r() < 0.5;
            const a = 115, b2 = 285;
            const mk = (cx, f) => (f === 'pit' ? pit(cx, 110, 130) : f === 'valley' ? valley(cx, 170, 130, 74) : bowl(cx, 64, 34, 80, 70, 'ellipse'));
            const A = mk(a, dogLeft ? flag : 'ellipse'), B = mk(b2, dogLeft ? 'ellipse' : flag);
            surf = [...flatL(A.open[0]), ...A.pts, [A.open[1], GY], [B.open[0], GY], ...B.pts, ...flatR(B.open[1])];
            const D = dogLeft ? A : B;
            dog = D.dog;
            withLid(D.open, 24);
        }
        if (flag === 'mirror') {
            surf = surf.map(([x, y]) => [W - x, y]).reverse();
            dog = [W - dog[0], dog[1]];
            sols = sols.map((s) => s.map(([x, y]) => [W - x, y]));
            rocks = rocks.map((k) => ({ ...k, x: W - k.x }));
        }
        // kovan(lar): köpeğin tam tepesinde olmasın
        const hx = dog[0] < 200 ? R(250, 350) : R(50, 150);
        hives.push({ x: kind === 'cliff' ? (flag === 'mirror' ? R(40, 90) : R(310, 360)) : n % 3 === 0 ? 200 + (dog[0] < 200 ? 60 : -60) : hx, y: R(150, 190) });
        if (flag === 'two' || n >= 24) hives.push({ x: W - hives[0].x, y: R(150, 190) });
        const ink = Math.max(460, Math.max(...sols.map(pathLen)) * 1.6);
        return {
            name, surf, dog, rocks, sols, hives, ink,
            time: Math.min(10, 6 + Math.floor((n - 1) / 6)),
            bees: Math.min(26, 8 + Math.round(n * 0.6)),
        };
    }
    // ------------------------------------------------------------------ üretilen bölümler (31–130)
    // Her bölüm farklı bir "şekil + kovan sayısı + uçan taş" birleşimidir; aynı şekil yeniden gelirse ters yönde ve farklı ölçülerle gelir.
    const SHAPES = {
        'bowl:ellipse': 'Şişe Yuva', 'bowl:bear': 'Ayıcık Mağarası', 'bowl:flower': 'Çiçek Oyuğu', 'bowl:blob': 'Damla Mağara', 'bowl:tall': 'Kuyu',
        'bowl:wide': 'Geniş Mağara', 'bowl:neck': 'Uzun Boyunlu Şişe',
        'pillars:ellipse': 'İki Sütun', 'pillars:bear': 'Kuleli Yuva', 'pillars:flower': 'Bahçe Kapısı', 'pillars:blob': 'Taş Kapı',
        'slant:ellipse': 'Eğri Tünel', 'slant:bear': 'Gizli Tünel', 'slant:blob': 'Kayan Geçit', 'slant:flower': 'Yan Kapı',
        'pit:narrow': 'Derin Çukur', 'pit:wide': 'Geniş Hendek', 'pit:shallow': 'Sığ Çukur',
        'valley:normal': 'Vadi', 'valley:deep': 'Derin Vadi', 'valley:flat': 'Düz Dipli Vadi',
        'flat:plain': 'Açık Çayır', 'flat:bumps': 'Tepeli Çayır', 'flat:low': 'Alçak Ova',
        'shelf:high': 'Uçan Kaya', 'shelf:low': 'Alçak Kaya', 'shelf:narrow': 'Dar Kaya',
        'cliff:normal': 'Uçurum Dibi', 'cliff:tall': 'Yüksek Uçurum', 'cliff:short': 'Alçak Basamak',
        'double:bowl': 'İkiz Oyuk', 'double:pit': 'Çukur ve Yuva', 'double:valley': 'Vadi ve Yuva',
        'tunnel:low': 'Maden Ağzı', 'tunnel:high': 'Yamaçtaki İn', 'tunnel:wide': 'Saçak Altı',
        'mushroom:wide': 'Mantar Kaya', 'mushroom:tall': 'Uzun Mantar',
        'crater:pit': 'Yanardağ Ağzı', 'crater:bowl': 'Krater Yuva',
        'hill:mesa': 'Düz Tepe', 'hill:gentle': 'Yumuşak Tepe',
        'stairs:two': 'Merdiven', 'stairs:three': 'Çentik',
        'basin:mound': 'Havuzdaki Ada', 'wave:twin': 'İki Tümsek Arası',
    };
    // ilk 30 bölümde kullanılmış birleşimler (şekil:kovan:taş)
    const OLD_SIGS = new Set(['bowl:ellipse:1:0', 'pit:narrow:1:0', 'bowl:bear:1:0', 'pillars:ellipse:1:0', 'flat:plain:1:0', 'valley:normal:1:0', 'slant:ellipse:1:0',
        'shelf:high:1:0', 'bowl:flower:1:0', 'cliff:normal:1:0', 'double:bowl:1:0', 'pit:wide:1:0', 'pillars:bear:1:0', 'flat:bumps:1:0', 'valley:deep:1:0',
        'slant:blob:1:0', 'shelf:low:1:0', 'bowl:blob:1:0', 'double:pit:1:0', 'bowl:tall:1:0', 'pillars:flower:1:0', 'pit:narrow:1:1', 'valley:normal:2:1',
        'slant:bear:2:0', 'shelf:high:2:1', 'flat:plain:2:0', 'cliff:normal:2:1', 'double:valley:2:0', 'bowl:bear:2:0']);
    const OLD_SHAPES = new Set([...OLD_SIGS].map((s) => s.split(':').slice(0, 2).join(':')));
    const solidAt = (surf, x, y) => {
        const poly = surf.concat([[W + 600, H + 400], [-600, H + 400]]);
        let inside = false;
        for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
            const [xi, yi] = poly[i], [xj, yj] = poly[j];
            if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
        }
        return inside;
    };
    const samplePath = (p, step = 6) => {
        const out = [];
        for (let i = 1; i < p.length; i++) {
            const [ax, ay] = p[i - 1], [bx, by] = p[i], k = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / step));
            for (let j = 0; j <= k; j++) out.push([ax + ((bx - ax) * j) / k, ay + ((by - ay) * j) / k]);
        }
        return out;
    };

    function buildShape(key, R) {
        const [kind, v] = key.split(':');
        let surf, dog, rocks = [], sols = [], side = 0;
        const flatL = (x, y = GY) => [[-600, y], [x, y]];
        const flatR = (x, y = GY) => [[x, y], [W + 600, y]];
        const withLid = (o, extra = 34) => {
            sols.push(lid(o[0] - extra, o[1] + extra, o[2] - 4, 0));
            sols.push(lid(o[0] - extra, o[1] + extra, o[2] - 4, 22));
            sols.push(arc((o[0] + o[1]) / 2, o[2] - 4, (o[1] - o[0]) / 2 + extra, (o[1] - o[0]) / 2 + extra, Math.PI, Math.PI * 2, 20));
            sols.push(lid(o[0] - extra - 30, o[1] + extra + 30, o[2] - 4, 22));
        };
        const domes = (x, y, rs) => rs.forEach((rr) => sols.push(dome(x, y, rr)));
        // uçurum gibi basamaklarda üst kenardan aşağı inen çatı
        const leanTo = (cx, top, bot) => {
            const fx = cx + DOG_R * 2 + 70 + Math.max(0, (bot - top - 130) * 0.5);
            sols.push([[cx - 40, top - 4], [cx + 1, top - 4], [fx, bot - 4]]);
            sols.push([[cx - 60, top - 4], [cx + 1, top - 4], [fx, bot - 4], [fx + 30, bot - 4]]);
            sols.push([[cx - 40, top - 4], [cx + 1, top - 4], ...arc(cx + 1, bot - 4, fx - cx, bot - top, -Math.PI / 2, 0, 18).slice(1)]);
        };
        if (kind === 'bowl' || kind === 'pillars' || kind === 'slant') {
            let cx = R(150, 250), rx = R(95, 125), ry = R(72, 92), nw = R(66, 104), nh = R(28, 55), style = v;
            if (v === 'tall') { style = 'ellipse'; rx = R(62, 72); ry = R(100, 108); nw = R(70, 80); }
            if (v === 'wide') { style = 'ellipse'; cx = R(190, 210); rx = R(138, 150); ry = R(62, 74); nw = R(90, 116); }
            if (v === 'neck') { style = 'blob'; rx = R(88, 104); ry = R(66, 76); nh = R(85, 105); nw = R(70, 84); }
            if (kind === 'pillars') {
                const ph = R(50, 80), pw = R(34, 48);
                const b = bowl(cx, nw, R(30, 50) + ph, rx, ry, style, GY - ph);
                surf = [...flatL(cx - nw / 2 - pw), [cx - nw / 2 - pw, GY - ph], ...b.pts, [cx + nw / 2 + pw, GY - ph], ...flatR(cx + nw / 2 + pw)];
                dog = b.dog;
                withLid(b.open, Math.min(pw - 6, 34));
            } else {
                const off = kind === 'slant' ? (R(0, 1) < 0.5 ? -1 : 1) * R(45, 70) : 0;
                const b = bowl(cx, nw, nh, rx, ry, style, GY, off);
                surf = [...flatL(b.open[0]), ...b.pts, ...flatR(b.open[1])];
                dog = b.dog;
                withLid(b.open);
            }
        } else if (kind === 'pit') {
            const w = v === 'wide' ? R(180, 210) : R(120, 150), depth = v === 'shallow' ? R(88, 98) : R(120, 160);
            const cx = R(130 + w / 2 - 60, 270 - w / 2 + 60);
            const p = pit(cx, w, depth, R(-20, 20));
            surf = [...flatL(p.open[0]), ...p.pts, ...flatR(p.open[1])];
            dog = p.dog;
            withLid(p.open);
            if (w > 170) domes(dog[0], dog[1] + DOG_R + 1 - 4, [DOG_R * 2 + 18]);
        } else if (kind === 'valley') {
            const bw = v === 'flat' ? 172 : 74;
            const w = v === 'deep' ? R(170, 200) : v === 'flat' ? R(244, 262) : R(190, 220), depth = v === 'deep' ? R(170, 200) : v === 'flat' ? R(100, 118) : R(110, 140);
            const vv = valley(200 + R(-25, 25), w, depth, bw);
            surf = [...flatL(vv.open[0]), ...vv.pts, ...flatR(vv.open[1])];
            dog = vv.dog;
            withLid(vv.open, 46);
            const vy = GY + depth * 0.35, half = w / 2 - ((w - bw) / 2) * 0.35;
            sols.push(lid(dog[0] - half + 4, dog[0] + half - 4, vy, 0));
            sols.push(lid(dog[0] - half + 4, dog[0] + half - 4, vy, 18));
            if (v === 'flat') domes(dog[0], dog[1] + DOG_R + 1 - 4, [DOG_R * 2 + 18]);
        } else if (kind === 'flat') {
            const y = v === 'low' ? GY + 170 : GY + 80, x = R(150, 250);
            surf = [[-600, y], [W + 600, y]];
            if (v === 'bumps') surf = [[-600, y], [x - 120, y], [x - 95, y - 30], [x - 70, y], [x + 70, y], [x + 95, y - 30], [x + 120, y], [W + 600, y]];
            dog = [x, y - DOG_R - 1];
            domes(x, y - 4, [DOG_R * 2 + 18, DOG_R * 2 + 40]);
            sols.push([[x - DOG_R - 40, y - 4], [x - DOG_R - 40, y - DOG_R * 2 - 40], [x + DOG_R + 40, y - DOG_R * 2 - 40], [x + DOG_R + 40, y - 4]]);
            if (v === 'bumps') sols.push(arc(x, y - 22, 105, 95, Math.PI, Math.PI * 2, 24));
        } else if (kind === 'shelf') {
            const px = R(150, 250), py = v === 'low' ? GY + 20 : GY - 40, pw = v === 'narrow' ? 170 : 210;
            surf = [[-600, GY + 170], [W + 600, GY + 170]];
            rocks.push({ x: px, y: py, w: pw, h: 26 });
            for (const sd of [-1, 1]) rocks.push({ x: px + sd * (pw / 2 - 9), y: py - 20, w: 18, h: 16 });
            dog = [px + R(-15, 15), py - 13 - DOG_R - 1];
            domes(dog[0], py - 13 - 4, [DOG_R * 2 + 18, DOG_R * 2 + 30]);
            sols.push(arc(px, py - 20, pw / 2 + 16, pw / 2 + 16, -Math.PI / 2, Math.PI * 1.5 - 0.05, 40));
        } else if (kind === 'cliff') {
            const cx = R(110, 150), top = v === 'tall' ? GY - 75 : v === 'short' ? GY + 20 : GY - 30, bot = v === 'tall' ? GY + 105 : v === 'short' ? GY + 115 : GY + 100;
            surf = [[-600, top], [cx, top], [cx, bot], [W + 600, bot]];
            dog = [cx + DOG_R + 3, bot - DOG_R - 1];
            leanTo(cx, top, bot);
            side = 1;
        } else if (kind === 'double') {
            const dogLeft = R(0, 1) < 0.5, a = 115, b2 = 285;
            const mk = (cx, f) => (f === 'pit' ? pit(cx, 110, 130) : f === 'valley' ? valley(cx, 170, 130, 74) : bowl(cx, 64, 34, 80, 70, 'ellipse'));
            const A = mk(a, dogLeft ? v : 'bowl'), B = mk(b2, dogLeft ? 'bowl' : v);
            surf = [...flatL(A.open[0]), ...A.pts, [A.open[1], GY], [B.open[0], GY], ...B.pts, ...flatR(B.open[1])];
            const D = dogLeft ? A : B;
            dog = D.dog;
            withLid(D.open, 24);
        } else if (kind === 'tunnel') {
            // yamaçta yana açılan in: ağzı solda, köpek içeride
            const bot = GY + R(95, 120), cx = R(150, 180);
            const floor = v === 'high' ? bot - R(50, 60) : bot;
            const mouth = v === 'wide' ? R(96, 104) : R(70, 78);
            const ceil = floor - mouth, top = Math.min(ceil - R(48, 60), GY - 10);
            const depth = v === 'wide' ? R(110, 130) : R(130, 160);
            surf = [[-600, bot], [cx, bot], ...(v === 'high' ? [[cx, floor]] : []), [cx + depth, floor], [cx + depth, ceil], [cx, ceil], [cx, top], [W + 600, top]];
            dog = [cx + depth - (v === 'wide' ? 75 : DOG_R + 12), floor - DOG_R - 1];
            // ağzın önünde küçük taş: yaslanan çizginin alt ucu kaymasın
            const foot = v === 'high' ? 66 : 46;
            rocks.push({ x: cx - foot - 16, y: bot - 8, w: 16, h: 16 });
            sols.push([[cx - foot, bot - 4], [cx - 3, ceil - 28]]);
            sols.push([[cx - foot, bot - 4], [cx - 3, ceil - 48]]);
            sols.push([[cx - foot, bot - 4], [cx - 3, top - 5], [cx + 36, top - 5]]);
            sols.push([[cx - foot - 49, bot - 4], [cx - 3, top - 5], [cx + 40, top - 5]]);
            if (v === 'wide') domes(dog[0], floor - 4, [DOG_R * 2 + 18]);
            side = -1;
        } else if (kind === 'mushroom') {
            const cx = R(175, 225), bot = GY + R(160, 190), stem = R(50, 66), capW = v === 'tall' ? R(196, 206) : R(220, 240);
            const capT = v === 'tall' ? GY - R(30, 50) : GY + R(0, 30), capH = R(34, 42), l = cx - capW / 2, rr = cx + capW / 2;
            surf = [[-600, bot], [cx - stem / 2, bot], [cx - stem / 2, capT + capH], [l, capT + capH], [l, capT], [rr, capT], [rr, capT + capH], [cx + stem / 2, capT + capH], [cx + stem / 2, bot], [W + 600, bot]];
            dog = [cx + R(-12, 12), capT - DOG_R - 1];
            domes(dog[0], capT - 4, [DOG_R * 2 + 18, DOG_R * 2 + 30]);
            // şapkanın iki kenarından aşağı sarkan masa
            sols.push([[l - 9, capT + capH - 8], [l - 9, capT - 74], [rr + 9, capT - 74], [rr + 9, capT + capH - 8]]);
        } else if (kind === 'crater') {
            const cx = R(188, 212), base = GY + R(70, 95), rim = GY - R(10, 35), slope = R(55, 75), rimW = v === 'bowl' ? 40 : 18;
            const inner = v === 'pit' ? pit(cx, R(110, 130), R(110, 135), R(-12, 12), rim) : bowl(cx, R(60, 70), R(24, 32), R(74, 82), R(58, 66), 'ellipse', rim);
            const [l, rr] = inner.open;
            surf = [[-600, base], [l - rimW - slope, base], [l - rimW, rim], ...inner.pts, [rr + rimW, rim], [rr + rimW + slope, base], [W + 600, base]];
            dog = inner.dog;
            withLid(inner.open, v === 'bowl' ? 30 : 16);
        } else if (kind === 'hill') {
            const cx = R(180, 220), top = GY - R(10, 40), base = GY + R(110, 140);
            const tw = v === 'mesa' ? R(176, 196) : R(186, 196), sl = v === 'mesa' ? 18 : R(70, 80);
            const l = cx - tw / 2, rr = cx + tw / 2;
            surf = v === 'mesa'
                ? [[-600, base], [l - sl, base], [l, top], [rr, top], [rr + sl, base], [W + 600, base]]
                : [[-600, base], [l - sl, base], [l, top], [l, top - 14], [l + 12, top - 14], [l + 12, top], [rr - 12, top], [rr - 12, top - 14], [rr, top - 14], [rr, top], [rr + sl, base], [W + 600, base]];
            dog = [cx + R(-6, 6), top - DOG_R - 1];
            domes(dog[0], top - 4, [DOG_R * 2 + 18, DOG_R * 2 + 28]);
            if (v === 'mesa') sols.push([[l - 8, top + 26], [l - 8, top - 72], [rr + 8, top - 72], [rr + 8, top + 26]]);
        } else if (kind === 'stairs') {
            if (v === 'two') {
                const t1 = GY - R(40, 60), t2 = t1 + R(100, 120), t3 = t2 + R(70, 90), x1 = R(90, 120), x2 = x1 + R(155, 175);
                surf = [[-600, t1], [x1, t1], [x1, t2], [x2, t2], [x2, t3], [W + 600, t3]];
                dog = [x1 + DOG_R + 3, t2 - DOG_R - 1];
                leanTo(x1, t1, t2);
                side = 1;
            } else {
                // iki yanı farklı yükseklikte duvarlı çentik
                const t1 = GY - R(40, 60), fl = t1 + R(130, 145), tr = t1 + R(55, 70), x1 = R(110, 140), x2 = x1 + R(140, 160);
                surf = [[-600, t1], [x1, t1], [x1, fl], [x2, fl], [x2, tr], [W + 600, tr]];
                dog = [(x1 + x2) / 2 + R(-20, 20), fl - DOG_R - 1];
                sols.push([[x1 - 6, t1 - 4], [x2 + 30, tr - 4]]);
                sols.push([[x1 - 6, t1 - 4], [x2 + 30, tr - 4], [x2 + 30, tr - 24], [x1 - 6, t1 - 24], [x1 - 6, t1 - 4]]);
                sols.push([[x1 - 40, t1 - 4], [x1 + 1, t1 - 4], [x2 + 2, tr - 4], [x2 + 40, tr - 4]]);
            }
        } else if (kind === 'basin') {
            // geniş havuzun ortasında tümsek, köpek tümseğin üstünde
            const cx = R(190, 210), w = R(276, 292), b = GY + R(140, 160), l = cx - w / 2, rr = cx + w / 2, mh = R(35, 50), mw = R(150, 160);
            surf = [...flatL(l), [l, b - 30], [l + 30, b], [cx - mw / 2 - 24, b], [cx - mw / 2, b - mh], [cx + mw / 2, b - mh], [cx + mw / 2 + 24, b], [rr - 30, b], [rr, b - 30], ...flatR(rr)];
            dog = [cx, b - mh - DOG_R - 1];
            withLid([l, rr, GY], 24);
            domes(cx, b - mh - 4, [DOG_R * 2 + 18]);
        } else if (kind === 'wave') {
            const y = GY + R(80, 100), cx = R(185, 215), d = R(80, 95), h = R(62, 78);
            const hump = (xc) => arc(xc, y, 55, h, Math.PI, Math.PI * 2, 12);
            surf = [[-600, y], ...hump(cx - d), ...hump(cx + d), [W + 600, y]];
            dog = [cx, y - DOG_R - 1];
            sols.push(lid(cx - d - 10, cx + d + 10, y - h - 4, 0));
            sols.push(lid(cx - d - 10, cx + d + 10, y - h - 4, 22));
            sols.push(arc(cx, y - h - 4, d + 10, d * 0.5, Math.PI, Math.PI * 2, 20));
            domes(cx, y - 4, [DOG_R * 2 + 18]);
        }
        return { surf, dog, rocks, sols, side };
    }

    // bot testinde sağlam çözümü çıkmayan birleşimler için farklı tohum
    const RESEED = { 'tunnel:high:1:0': 5, 'valley:flat:1:1': 6, 'mushroom:tall:1:0': 6, 'cliff:tall:1:1': 5 };
    function genLevel(key, hiveCount, withRock, mirror) {
        const sig = `${key}:${hiveCount}:${withRock}`;
        let hsh = 2166136261;
        for (let i = 0; i < sig.length; i++) hsh = Math.imul(hsh ^ sig.charCodeAt(i), 16777619);
        const r = rng((hsh >>> 0) + (RESEED[sig] || 0) * 7919);
        const R = (a, b) => a + r() * (b - a);
        let { surf, dog, rocks, sols, side } = buildShape(key, R);
        if (mirror) {
            surf = surf.map(([x, y]) => [W - x, y]).reverse();
            dog = [W - dog[0], dog[1]];
            sols = sols.map((s) => s.map(([x, y]) => [W - x, y]));
            rocks = rocks.map((k) => ({ ...k, x: W - k.x }));
            side = -side;
        }
        const hives = [];
        const hx = side < 0 ? R(40, 110) : side > 0 ? R(300, 360) : dog[0] < 200 ? R(250, 350) : R(50, 150);
        hives.push({ x: hx, y: R(150, 190) });
        if (hiveCount > 1) hives.push({ x: W - hx, y: R(150, 190) });
        let placed = !withRock;
        if (withRock) {
            // kovan ile köpek arasında, çözüm çizgilerine ve toprağa değmeyen uçan taş
            const pts = sols.flatMap((s) => samplePath(s));
            for (let t = 0; t < 120 && !placed; t++) {
                const hv = hives[t % hives.length], f = R(0.3, 0.7);
                const k = { x: hv.x + (dog[0] - hv.x) * f + R(-40, 40), y: R(235, 335), w: Math.round(R(70, 100)), h: 24 };
                if (k.x < k.w / 2 + 10 || k.x > W - k.w / 2 - 10) continue;
                const near = (x, y, m) => Math.abs(x - k.x) < k.w / 2 + m && Math.abs(y - k.y) < k.h / 2 + m;
                if (pts.some(([x, y]) => near(x, y, 20))) continue;
                if (hives.some((h) => near(h.x, h.y, 45)) || near(dog[0], dog[1], 60)) continue;
                let bad = false;
                for (let dx = -1; dx <= 1 && !bad; dx += 0.5) for (const dy of [-1, 1]) if (solidAt(surf, k.x + dx * (k.w / 2 + 25), k.y + dy * (k.h / 2 + 25))) bad = true;
                if (bad) continue;
                rocks.push(k);
                placed = true;
            }
        }
        if (!placed) return null;
        const ink = Math.max(460, Math.max(...sols.map(pathLen)) * 1.6);
        const name = (withRock ? 'Taşlı ' : '') + (hiveCount > 1 ? 'Kalabalık ' : '') + SHAPES[key];
        return { name, key, sig, surf, dog, rocks, sols, hives, ink, time: 10, bees: 26 };
    }

    function extraLevels(count) {
        const r = rng(4242);
        const COMBOS = [[1, 0], [1, 1], [2, 0], [2, 1]];
        const queues = Object.keys(SHAPES).map((k) => COMBOS.filter(([h, s]) => !OLD_SIGS.has(`${k}:${h}:${s}`)).map(([h, s], i) => [k, h, s, (i + (OLD_SHAPES.has(k) ? 1 : 0)) % 2 === 1]));
        const order = [];
        for (let round = 0; round < 4 && order.length < count; round++) {
            const row = queues.filter((q) => q[round]).map((q) => q[round]);
            for (let i = row.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [row[i], row[j]] = [row[j], row[i]]; }
            order.push(...row);
        }
        // aynı tür arazi arka arkaya gelmesin
        const kindOf = (o) => o[0].split(':')[0];
        for (let i = 1; i < order.length; i++) {
            if (kindOf(order[i]) !== kindOf(order[i - 1])) continue;
            const j = order.findIndex((o, k) => k > i && kindOf(o) !== kindOf(order[i - 1]) && (!order[i + 1] || kindOf(o) !== kindOf(order[i + 1])));
            if (j > 0) [order[i], order[j]] = [order[j], order[i]];
        }
        const out = [], names = new Set(PLAN.map((p) => p[2]));
        for (const [key, h, s, mirror] of order) {
            if (out.length >= count) break;
            const L = genLevel(key, h, s, mirror);
            if (!L) continue;
            if (names.has(L.name)) L.name += ' 2';
            names.add(L.name);
            out.push(L);
        }
        return out;
    }
    const LEVELS = Array.from({ length: PLAN.length }, (_, i) => makeLevel(i + 1)).concat(extraLevels(100));
    // ipucu: her bölümde test botunun 3/3 kazandığı çözüm çizgisinin sırası
    const HINTS = {
        1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 4, 13: 0, 14: 3, 15: 0, 16: 0, 17: 0, 18: 0, 19: 0, 20: 0, 21: 0, 22: 0, 23: 0, 24: 0, 25: 0, 26: 0,
        27: 0, 28: 0, 29: 0, 30: 0, 31: 4, 32: 0, 33: 0, 34: 0, 35: 0, 36: 0, 37: 4, 38: 0, 39: 0, 40: 0, 41: 0, 42: 0, 43: 0, 44: 0, 45: 0, 46: 0, 47: 0, 48: 2, 49: 1, 50: 0, 51: 0, 52: 2,
        53: 0, 54: 0, 55: 4, 56: 0, 57: 0, 58: 0, 59: 0, 60: 0, 61: 0, 62: 4, 63: 0, 64: 0, 65: 0, 66: 0, 67: 0, 68: 0, 69: 0, 70: 0, 71: 0, 72: 3, 73: 0, 74: 0, 75: 0, 76: 0, 77: 4, 78: 0,
        79: 0, 80: 0, 81: 1, 82: 0, 83: 0, 84: 0, 85: 0, 86: 0, 87: 0, 88: 4, 89: 0, 90: 0, 91: 0, 92: 0, 93: 2, 94: 0, 95: 0, 96: 0, 97: 0, 98: 0, 99: 0, 100: 0, 101: 0, 102: 0, 103: 0, 104: 0,
        105: 0, 106: 4, 107: 3, 108: 0, 109: 0, 110: 0, 111: 0, 112: 0, 113: 0, 114: 4, 115: 0, 116: 0, 117: 0, 118: 0, 119: 0, 120: 0, 121: 0, 122: 0, 123: 0, 124: 0, 125: 0, 126: 0, 127: 0, 128: 0, 129: 0, 130: 0,
    };

    class Bees extends BG.Game {
        constructor(host, meta) {
            super(host, meta);
            this.hudEl = this.hud(`<div class="g-pill"><small>Bölüm</small><b class="lv">1</b></div><div class="g-pill bz-ink"><small>Mürekkep</small><i><b></b></i></div><div class="g-pill"><small>Süre</small><b class="tm">0</b></div>`);
            this.$lv = this.hudEl.querySelector('.lv');
            this.$ink = this.hudEl.querySelector('.bz-ink i b');
            this.$tm = this.hudEl.querySelector('.tm');
            const bar = BG.el('div', 'rb-bar bz-bar');
            bar.innerHTML = `<button data-a="hint">${BG.icon.star}<span>İpucu</span></button><button data-a="retry">${BG.icon.restart}<span>Tekrar</span></button><button data-a="levels">${BG.icon.map}<span>Bölümler</span></button>`;
            this.ui.appendChild(bar);
            bar.querySelectorAll('button').forEach((b) => BG.tap(b, () => this.action(b.dataset.a)));
            this.prog = BG.store.get('bees', { unlocked: 1, stars: {}, best: {} });
            this.engine = Engine.create();
            // yüksek yineleme: uzun kapaklar dik köşelere oturunca titreşip fırlamasın
            this.engine.positionIterations = 14;
            this.engine.velocityIterations = 10;
            this.acc = 0;
            this.state = 'menu';
            Events.on(this.engine, 'beforeUpdate', () => this.steer());
            this.after(0.3, () => this.showLevels());
        }
        onDestroy() {
            Composite.clear(this.engine.world, false);
            Engine.clear(this.engine);
        }
        onResize() {
            // dünyanın y=80..715 arası üst bilgi çubuğu ile alt düğmeler arasına sığsın; toprak ekranın altına kadar uzar
            const top = BG.insets.top + 112, bottom = this.h - BG.insets.bottom - 88;
            this.s = Math.min(this.w / W, (bottom - top) / 635);
            this.ox = (this.w - W * this.s) / 2;
            this.oy = bottom - 715 * this.s;
        }
        toWorld(x, y) {
            return { x: (x - this.ox) / this.s, y: (y - this.oy) / this.s };
        }
        save() {
            BG.store.set('bees', this.prog);
            let total = 0;
            for (const k in this.prog.stars) total += this.prog.stars[k];
            BG.store.set('best.bees', total);
        }
        showLevels() {
            this.state = 'menu';
            this.levelSelect({
                title: 'Arı Kalkanı',
                subtitle: 'Tek çizgiyle köpeği arılardan koru!',
                count: LEVELS.length,
                unlocked: this.prog.unlocked,
                stars: this.prog.stars,
                onPick: (n) => this.loadLevel(n - 1),
                buttons: [
                    { label: 'Tüm Bölümleri Aç', kind: 'ghost', action: () => { this.prog.unlocked = LEVELS.length; this.save(); this.closePanel(); this.showLevels(); } },
                    { label: 'Ana Menü', icon: 'home', kind: 'ghost', action: () => this.exit() },
                ],
            });
        }
        restart() {
            this.loadLevel(this.idx || 0);
        }
        action(a) {
            if (this.paused) return;
            BG.sfx('tap');
            if (a === 'levels') return this.showLevels();
            if (this.state === 'menu') return;
            if (a === 'retry') return this.loadLevel(this.idx);
            if (a === 'hint' && this.state === 'draw') {
                const L = this.L;
                this.hint = { pts: L.sols[HINTS[this.idx + 1] || 0], t: 0 };
            }
        }

        // ------------------------------------------------------------ bölüm kurma
        loadLevel(i) {
            this.closePanel();
            this.idx = i;
            const L = LEVELS[i];
            this.L = L;
            const world = this.engine.world;
            Composite.clear(world, false);
            this._timers.length = 0;
            this.dropLayer('bg');
            this.particles.clear();
            this.texts.list.length = 0;
            this.bees = [];
            this.line = null;
            this.stroke = null;
            this.inkUsed = 0;
            this.hint = null;
            this.mark = null;
            this.timeLeft = L.time;
            this.spawned = 0;
            this.state = 'draw';
            this.mood = 'idle';
            this.acc = 0;
            // zemin kenarları: köşelerde gönye ile birleşen yamuk statik parçalar.
            // (Üst üste binen dikdörtgenler ek yerinde çizgiyi yakalayıp fırlatıyordu.)
            const s = L.surf.filter((p, k, arr) => !k || Math.hypot(p[0] - arr[k - 1][0], p[1] - arr[k - 1][1]) > 0.5);
            const nrm = (k) => { const [ax, ay] = s[k], [bx, by] = s[k + 1], l = Math.hypot(bx - ax, by - ay); return [-(by - ay) / l, (bx - ax) / l]; };
            const miter = (k) => {
                const n1 = nrm(Math.max(0, k - 1)), n2 = nrm(Math.min(s.length - 2, k));
                let mx = n1[0] + n2[0], my = n1[1] + n2[1];
                const ml = Math.hypot(mx, my) || 1;
                mx /= ml; my /= ml;
                const len = EDGE / Math.max(0.35, mx * n2[0] + my * n2[1]);
                return [s[k][0] + mx * len, s[k][1] + my * len];
            };
            const inner = s.map((_, k) => miter(k));
            for (let k = 0; k < s.length - 1; k++) {
                const verts = [s[k], s[k + 1], inner[k + 1], inner[k]].map(([x, y]) => ({ x, y }));
                Composite.add(world, Body.create({ position: M.Vertices.centre(verts), vertices: verts, isStatic: true, friction: 0.9 }));
            }
            for (const k of L.rocks) Composite.add(world, Bodies.rectangle(k.x, k.y, k.w, k.h, { isStatic: true, friction: 0.9, chamfer: { radius: 8 } }));
            Composite.add(world, [
                Bodies.rectangle(-13, H / 2 - 300, 26, H + 800, { isStatic: true }),
                Bodies.rectangle(W + 13, H / 2 - 300, 26, H + 800, { isStatic: true }),
            ]);
            this.dogBody = Bodies.circle(L.dog[0], L.dog[1], DOG_R, { isStatic: true, friction: 0.8 });
            Composite.add(world, this.dogBody);
            this.$lv.textContent = `${i + 1}/${LEVELS.length}`;
            this.banner = { text: L.name, t: 0 };
            this.updateHud();
        }
        updateHud() {
            this.$ink.style.width = Math.max(0, 100 - (this.inkUsed / this.L.ink) * 100) + '%';
            this.$tm.textContent = Math.ceil(this.timeLeft);
        }

        // ------------------------------------------------------------ çizim
        inSolid(x, y) {
            if (y > H - 2) return true;
            const s = this.L.surf;
            let inside = false;
            const poly = s.concat([[W + 600, H + 400], [-600, H + 400]]);
            for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
                const [xi, yi] = poly[i], [xj, yj] = poly[j];
                if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
            }
            if (inside) return true;
            for (const k of this.L.rocks) if (Math.abs(x - k.x) < k.w / 2 + 4 && Math.abs(y - k.y) < k.h / 2 + 4) return true;
            const d = this.L.dog;
            if (Math.hypot(x - d[0], y - d[1]) < DOG_R + 7) return true;
            for (const hv of this.L.hives) if (Math.hypot(x - hv.x, y - hv.y) < 30) return true;
            return false;
        }
        crosses(a, b) {
            const seg = (p, q, r2, s2) => {
                const d = (q[0] - p[0]) * (s2[1] - r2[1]) - (q[1] - p[1]) * (s2[0] - r2[0]);
                if (Math.abs(d) < 1e-9) return false;
                const u = ((r2[0] - p[0]) * (s2[1] - r2[1]) - (r2[1] - p[1]) * (s2[0] - r2[0])) / d;
                const v = ((r2[0] - p[0]) * (q[1] - p[1]) - (r2[1] - p[1]) * (q[0] - p[0])) / d;
                return u > 0 && u < 1 && v > 0 && v < 1;
            };
            const s = this.L.surf;
            for (let k = 1; k < s.length; k++) if (seg(a, b, s[k - 1], s[k])) return true;
            // kısa adımlar: ara noktaları da kontrol et (kaya ve köpek)
            const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4);
            for (let i = 1; i < n; i++) if (this.inSolid(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n)) return true;
            return false;
        }
        addPoint(x, y) {
            const st = this.stroke;
            if (!st) return;
            const last = st[st.length - 1];
            if (!last) {
                if (!this.inSolid(x, y)) st.push([x, y]);
                return;
            }
            const d = Math.hypot(x - last[0], y - last[1]);
            if (d < 6) return;
            if (this.inSolid(x, y) || this.crosses(last, [x, y])) return;
            if (this.inkUsed + d > this.L.ink) return;
            this.inkUsed += d;
            st.push([x, y]);
            this.updateHud();
        }
        onDown(x, y) {
            if (this.state !== 'draw') return;
            const p = this.toWorld(x, y);
            this.stroke = [];
            this.hint = null;
            this.addPoint(p.x, p.y);
        }
        onMove(x, y) {
            if (!this.stroke || this.state !== 'draw') return;
            const p = this.toWorld(x, y);
            this.addPoint(p.x, p.y);
        }
        onUp() {
            const st = this.stroke;
            if (!st || this.state !== 'draw') return;
            this.stroke = null;
            if (st.length < 2 || pathLen(st) < 20) {
                this.inkUsed = 0;
                this.updateHud();
                return;
            }
            this.release(st);
        }
        /** Çizgiyi katı cisme çevir ve arıları saldırt. */
        release(st) {
            // fizik için seyrek parçalar: çok sık küçük parça ve eklem daireleri kenar köşelerinde çizgiyi titretip fırlatıyordu
            const ph = [st[0]];
            for (let i = 1; i < st.length; i++) {
                const p = ph[ph.length - 1], q = st[i], d = Math.hypot(q[0] - p[0], q[1] - p[1]);
                let turn = 0;
                if (ph.length > 1 && i < st.length - 1) {
                    const o = ph[ph.length - 2], n = st[i + 1];
                    turn = angDist(Math.atan2(p[1] - o[1], p[0] - o[0]), Math.atan2(n[1] - q[1], n[0] - q[0]));
                }
                if (d >= 16 || (turn > 0.6 && d >= 6) || i === st.length - 1) ph.push(q);
            }
            const parts = [];
            for (let i = 1; i < ph.length; i++) {
                const [ax, ay] = ph[i - 1], [bx, by] = ph[i];
                const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy);
                if (len < 1) continue;
                parts.push(Bodies.rectangle((ax + bx) / 2, (ay + by) / 2, len + 2, LINE, { angle: Math.atan2(dy, dx), density: 0.012 }));
            }
            const body = Body.create({ parts, friction: 0.9, frictionStatic: 1, restitution: 0.02 });
            body.pts = st.map(([x, y]) => [x - body.position.x, y - body.position.y]);
            Composite.add(this.engine.world, body);
            this.line = body;
            this.state = 'defend';
            this.timeLeft = this.L.time;
            BG.sfx('drop');
            BG.haptic(15);
        }

        // ------------------------------------------------------------ arılar
        spawnBee() {
            const hv = this.L.hives[this.spawned % this.L.hives.length];
            this.spawned++;
            const b = Bodies.circle(hv.x + BG.rand(-8, 8), hv.y + 18, BEE_R, {
                frictionAir: 0, friction: 0, restitution: 0.7, density: 0.0003, collisionFilter: { category: 2, mask: 1 },
            });
            b.phase = Math.random() * 6.28;
            b.wob = BG.rand(0.6, 1.3);
            Body.setVelocity(b, { x: BG.rand(-2.5, 2.5), y: BG.rand(0.5, 2.5) });
            Composite.add(this.engine.world, b);
            this.bees.push(b);
        }
        steer() {
            const g = this.engine.gravity;
            const d = this.L.dog;
            for (const b of this.bees) {
                b.force.y -= b.mass * g.y * g.scale; // arılar yer çekiminden etkilenmez
                let tx = d[0], ty = d[1];
                if (this.state === 'won') { tx = b.position.x + (b.phase - 3) * 30; ty = -200; }
                const dx = tx - b.position.x, dy = ty - b.position.y, dist = Math.hypot(dx, dy) || 1;
                const sp = this.state === 'won' ? 4 : BEE_SPEED * b.wob;
                // hedefe yönel + yana salınım (boşlukları bulsunlar)
                const wx = -dy / dist, wy = dx / dist, wv = Math.sin(this.time * 3 + b.phase) * 1.1;
                const vx = (dx / dist) * sp + wx * wv, vy = (dy / dist) * sp + wy * wv;
                const k = 0.055;
                Body.setVelocity(b, { x: b.velocity.x + (vx - b.velocity.x) * k, y: b.velocity.y + (vy - b.velocity.y) * k });
                // takılırsa rastgele itiş
                if (b.speed < 0.4) { b.stuck = (b.stuck || 0) + 1; if (b.stuck > 25) { b.stuck = 0; Body.setVelocity(b, { x: BG.rand(-3, 3), y: BG.rand(-3, 1) }); } }
            }
        }
        sting(b) {
            this.state = 'lost';
            this.mood = 'cry';
            this.mark = { kind: 'x', t: 0 };
            BG.sfx('bad');
            BG.haptic(80);
            this.shake(6, 0.3);
            this.particles.emit(b.position.x, b.position.y, { count: 14, colors: ['#FF5252', '#FFD54F', '#fff'], speed: [60, 200], size: [3, 6], life: [0.4, 0.8], gravity: 300 });
            this.after(1.5, () => this.panel({
                title: 'Köpek Sokuldu!',
                subtitle: 'Arılar bir boşluk buldu. Çizgini sağlam ve geniş yap.',
                buttons: [
                    { label: 'Tekrar Dene', icon: 'restart', kind: 'primary', action: () => this.loadLevel(this.idx) },
                    { label: 'İpucu Göster', icon: 'star', kind: 'secondary', action: () => { this.loadLevel(this.idx); this.action('hint'); } },
                    { label: 'Bölümler', icon: 'map', kind: 'ghost', action: () => this.showLevels() },
                ],
            }));
        }
        win() {
            this.state = 'won';
            this.mood = 'happy';
            this.mark = { kind: 'ok', t: 0 };
            const used = this.inkUsed / this.L.ink;
            const stars = used <= 0.6 ? 3 : used <= 0.85 ? 2 : 1;
            const i = this.idx, n = i + 1;
            this.prog.stars[n] = Math.max(this.prog.stars[n] || 0, stars);
            this.prog.unlocked = Math.max(this.prog.unlocked, Math.min(LEVELS.length, n + 1));
            this.save();
            BG.sfx('win');
            BG.haptic(50);
            this.particles.emit(this.L.dog[0], this.L.dog[1] - 30, { count: 30, colors: ['#FFD54F', '#81C784', '#4FC3F7', '#F48FB1'], shape: 'star', speed: [100, 300], size: [4, 8], life: [0.7, 1.3], gravity: 300 });
            this.after(1.4, () => this.panel({
                badge: 'KURTARDIN',
                title: 'Köpek Güvende!',
                subtitle: this.L.name,
                stars,
                stats: [{ label: 'Mürekkep', value: Math.round(used * 100) + '%', hl: true }, { label: 'Bölüm', value: n + '/' + LEVELS.length }],
                buttons: [
                    n < LEVELS.length ? { label: 'Sonraki Bölüm', icon: 'next', kind: 'primary', action: () => this.loadLevel(i + 1) } : { label: 'Bölümler', icon: 'map', kind: 'primary', action: () => this.showLevels() },
                    { label: 'Tekrar Oyna', icon: 'restart', kind: 'secondary', action: () => this.loadLevel(i) },
                    { label: 'Bölümler', icon: 'map', kind: 'ghost', action: () => this.showLevels() },
                ],
            }));
        }

        // ------------------------------------------------------------ döngü
        update(dt) {
            if (this.state === 'menu') return;
            if (this.banner) { this.banner.t += dt; if (this.banner.t > 2) this.banner = null; }
            if (this.hint) { this.hint.t += dt; if (this.hint.t > 4) this.hint = null; }
            if (this.mark) this.mark.t += dt;
            if (this.state === 'draw') return;
            this.acc += dt * 1000;
            let n = 0;
            while (this.acc >= STEP && n < 4) { Engine.update(this.engine, STEP); this.acc -= STEP; n++; }
            if (n === 4) this.acc = 0;
            const d = this.L.dog;
            if (this.state === 'defend') {
                const want = Math.min(this.L.bees, Math.floor((this.L.time - this.timeLeft) / 0.07) + 1);
                while (this.spawned < want) this.spawnBee();
                this.timeLeft -= dt;
                if (Math.ceil(this.timeLeft) !== this._shownT) { this._shownT = Math.ceil(this.timeLeft); this.updateHud(); }
                let near = false;
                for (const b of this.bees) {
                    const dist = Math.hypot(b.position.x - d[0], b.position.y - d[1]);
                    if (dist < DOG_R + BEE_R + 1.5) { this.sting(b); break; }
                    if (dist < DOG_R + 70) near = true;
                }
                if (this.state === 'defend') {
                    this.mood = near ? 'scared' : 'idle';
                    if (this.timeLeft <= 0) { this.timeLeft = 0; this.updateHud(); this.win(); }
                }
            }
            // ekrandan çıkan arıları temizle
            for (let i = this.bees.length - 1; i >= 0; i--) {
                const b = this.bees[i];
                if (b.position.y < -150 || b.position.y > H + 100) { Composite.remove(this.engine.world, b); this.bees.splice(i, 1); }
            }
        }

        // ------------------------------------------------------------ çizim (görüntü)
        paintBg(c) {
            const L = this.L;
            const g = c.createLinearGradient(0, 0, 0, this.h);
            g.addColorStop(0, '#7FD3FF');
            g.addColorStop(1, '#D9F3FF');
            c.fillStyle = g;
            c.fillRect(0, 0, this.w, this.h);
            c.save();
            c.translate(this.ox, this.oy);
            c.scale(this.s, this.s);
            const x0 = -this.ox / this.s - 5, x1 = (this.w - this.ox) / this.s + 5, y0 = -this.oy / this.s;
            // bulutlar
            c.fillStyle = 'rgba(255,255,255,0.85)';
            for (const [x, y, s] of [[70, 120, 1], [300, 70, 1.2], [210, 260, 0.8], [x0 + 30, y0 + 80, 0.9]]) {
                for (const [dx, dy, r] of [[0, 0, 20], [22, -9, 26], [46, 0, 19]]) { c.beginPath(); c.arc(x + dx * s, y + dy * s, r * s, 0, Math.PI * 2); c.fill(); }
            }
            // toprak
            const s = L.surf;
            const trace = () => {
                c.beginPath();
                c.moveTo(Math.min(s[0][0], x0), s[0][1]);
                for (const [x, y] of s) c.lineTo(x, y);
                c.lineTo(Math.max(s[s.length - 1][0], x1), s[s.length - 1][1]);
                c.lineTo(Math.max(s[s.length - 1][0], x1), H + 400);
                c.lineTo(Math.min(s[0][0], x0), H + 400);
                c.closePath();
            };
            trace();
            const sg = c.createLinearGradient(0, GY - 100, 0, H);
            sg.addColorStop(0, '#C98A4B');
            sg.addColorStop(1, '#9C6532');
            c.fillStyle = sg;
            c.fill();
            c.save();
            c.clip();
            c.fillStyle = 'rgba(90,50,20,0.18)';
            for (let i = 0; i < 70; i++) { c.beginPath(); c.ellipse((i * 97) % 460 - 30, GY - 80 + ((i * 53) % 380), 9, 5, 0, 0, Math.PI * 2); c.fill(); }
            c.restore();
            trace();
            c.lineJoin = 'round';
            c.lineCap = 'round';
            c.strokeStyle = '#4A2C14';
            c.lineWidth = 3;
            c.stroke();
            // çimen: üstü açık (toprağı altında olan) kenarlar
            c.strokeStyle = '#5DBB3F';
            c.lineWidth = 9;
            c.beginPath();
            for (let k = 1; k < s.length; k++) {
                const [ax, ay] = s[k - 1], [bx, by] = s[k];
                const len = Math.hypot(bx - ax, by - ay);
                if (len > 0 && (bx - ax) / len > 0.75) { c.moveTo(ax, ay + 3); c.lineTo(bx, by + 3); }
            }
            c.stroke();
            // kayalar
            for (const k of L.rocks) {
                c.fillStyle = '#8D99A6';
                c.strokeStyle = '#4E5965';
                c.lineWidth = 2.5;
                c.beginPath();
                c.roundRect ? c.roundRect(k.x - k.w / 2, k.y - k.h / 2, k.w, k.h, 8) : c.rect(k.x - k.w / 2, k.y - k.h / 2, k.w, k.h);
                c.fill();
                c.stroke();
                c.fillStyle = 'rgba(255,255,255,0.35)';
                c.fillRect(k.x - k.w / 2 + 8, k.y - k.h / 2 + 4, k.w - 16, 4);
            }
            // kovan(lar)
            for (const hv of L.hives) this.drawHive(c, hv);
            c.restore();
        }
        drawHive(c, hv) {
            c.strokeStyle = '#6B4423';
            c.lineWidth = 7;
            c.lineCap = 'round';
            c.beginPath();
            const toLeft = hv.x < 200;
            c.moveTo(toLeft ? -40 : W + 40, hv.y - 52);
            c.quadraticCurveTo(hv.x, hv.y - 60, hv.x + (toLeft ? 30 : -30), hv.y - 46);
            c.stroke();
            c.lineWidth = 3;
            c.beginPath();
            c.moveTo(hv.x, hv.y - 54);
            c.lineTo(hv.x, hv.y - 34);
            c.stroke();
            for (let i = 0; i < 4; i++) {
                const yy = hv.y - 26 + i * 15, rw = [17, 25, 26, 19][i];
                c.fillStyle = i % 2 ? '#F2A900' : '#FFC93C';
                c.beginPath();
                c.ellipse(hv.x, yy, rw, 9, 0, 0, Math.PI * 2);
                c.fill();
                c.strokeStyle = '#B57A00';
                c.lineWidth = 2;
                c.stroke();
            }
            c.fillStyle = '#4A2C00';
            c.beginPath();
            c.ellipse(hv.x, hv.y + 6, 7, 6, 0, 0, Math.PI * 2);
            c.fill();
        }
        render(ctx) {
            if (!this.L) {
                ctx.fillStyle = '#7FD3FF';
                ctx.fillRect(0, 0, this.w, this.h);
                return;
            }
            this.drawLayer(ctx, 'bg', (c) => this.paintBg(c));
            ctx.save();
            ctx.translate(this.ox, this.oy);
            ctx.scale(this.s, this.s);
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            // ipucu: kesik çizgi
            if (this.hint && this.hint.pts) {
                ctx.save();
                ctx.globalAlpha = 0.55 + Math.sin(this.time * 6) * 0.25;
                ctx.setLineDash([10, 9]);
                ctx.strokeStyle = '#FF4081';
                ctx.lineWidth = 5;
                ctx.beginPath();
                this.hint.pts.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
                ctx.stroke();
                ctx.restore();
            }
            this.drawDog(ctx);
            // çizilen çizgi
            ctx.strokeStyle = '#26221F';
            ctx.lineWidth = LINE;
            if (this.stroke && this.stroke.length) {
                ctx.beginPath();
                this.stroke.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
                if (this.stroke.length === 1) ctx.lineTo(this.stroke[0][0] + 0.1, this.stroke[0][1]);
                ctx.stroke();
            }
            if (this.line) {
                const b = this.line;
                ctx.save();
                ctx.translate(b.position.x, b.position.y);
                ctx.rotate(b.angle);
                ctx.beginPath();
                b.pts.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
                ctx.stroke();
                ctx.restore();
            }
            for (const b of this.bees) this.drawBee(ctx, b);
            this.particles.draw(ctx);
            this.texts.draw(ctx);
            // büyük geri sayım
            if (this.state === 'defend') {
                ctx.font = '700 64px Fredoka, sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillStyle = 'rgba(255,82,82,0.85)';
                ctx.strokeStyle = 'rgba(255,255,255,0.9)';
                ctx.lineWidth = 6;
                const txt = String(Math.max(0, Math.ceil(this.timeLeft)));
                ctx.strokeText(txt, 200, 90);
                ctx.fillText(txt, 200, 90);
            } else if (this.state === 'draw' && !this.stroke) {
                ctx.font = '600 19px Fredoka, sans-serif';
                ctx.textAlign = 'center';
                ctx.fillStyle = `rgba(40,40,60,${0.55 + Math.sin(this.time * 4) * 0.25})`;
                ctx.fillText('Köpeği korumak için bir çizgi çiz', 200, 300);
            }
            if (this.banner) {
                const k = this.banner.t;
                ctx.globalAlpha = k > 1.5 ? 1 - (k - 1.5) / 0.5 : 1;
                ctx.font = '700 32px Fredoka, sans-serif';
                ctx.textAlign = 'center';
                ctx.lineWidth = 7;
                ctx.strokeStyle = 'rgba(30,60,90,0.6)';
                ctx.strokeText(this.banner.text, 200, 230);
                ctx.fillStyle = '#FFFFFF';
                ctx.fillText(this.banner.text, 200, 230);
                ctx.globalAlpha = 1;
            }
            if (this.mark) this.drawMark(ctx);
            ctx.restore();
        }
        drawMark(ctx) {
            const k = Math.min(1, this.mark.t / 0.35), sc = BG.ease.outBack ? BG.ease.outBack(k) : k;
            ctx.save();
            ctx.translate(200, 330);
            ctx.scale(sc, sc);
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            if (this.mark.kind === 'x') {
                for (const [col, w] of [['#7F0000', 46], ['#FF3B3B', 32]]) {
                    ctx.strokeStyle = col;
                    ctx.lineWidth = w;
                    ctx.beginPath();
                    ctx.moveTo(-80, -80); ctx.lineTo(80, 80); ctx.moveTo(80, -80); ctx.lineTo(-80, 80);
                    ctx.stroke();
                }
            } else {
                for (const [col, w] of [['#1B5E20', 44], ['#4CD964', 30]]) {
                    ctx.strokeStyle = col;
                    ctx.lineWidth = w;
                    ctx.beginPath();
                    ctx.moveTo(-75, 0); ctx.lineTo(-20, 55); ctx.lineTo(85, -60);
                    ctx.stroke();
                }
            }
            ctx.restore();
        }
        drawBee(ctx, b) {
            const flip = b.velocity.x < 0 ? -1 : 1;
            ctx.save();
            ctx.translate(b.position.x, b.position.y);
            ctx.scale(flip, 1);
            const flap = Math.sin(this.time * 40 + b.phase) * 0.5 + 0.5;
            ctx.fillStyle = 'rgba(255,255,255,0.85)';
            ctx.beginPath();
            ctx.ellipse(-2, -7, 5, 3 + flap * 3, -0.4, 0, Math.PI * 2);
            ctx.ellipse(3, -7, 4, 2 + flap * 3, 0.4, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#FFC928';
            ctx.beginPath();
            ctx.ellipse(0, 0, 9, 6.5, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#2A2118';
            ctx.fillRect(-3.5, -6, 2.6, 12);
            ctx.fillRect(1.5, -6, 2.6, 12);
            ctx.beginPath();
            ctx.moveTo(-9, -1.5); ctx.lineTo(-13, 0); ctx.lineTo(-9, 1.5);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(6, -1.5, 1.4, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }
        drawDog(ctx) {
            const [x, y] = this.L.dog, R = DOG_R, mood = this.mood;
            const shakeX = mood === 'scared' ? Math.sin(this.time * 40) * 1.5 : 0;
            ctx.save();
            ctx.translate(x + shakeX, y);
            // kulaklar (sarkık)
            ctx.fillStyle = '#8B5A2B';
            for (const s of [-1, 1]) {
                ctx.beginPath();
                ctx.ellipse(s * R * 0.78, -R * 0.15, R * 0.32, R * 0.6, s * 0.35, 0, Math.PI * 2);
                ctx.fill();
            }
            // kafa
            const g = ctx.createRadialGradient(-R * 0.3, -R * 0.4, R * 0.2, 0, 0, R);
            g.addColorStop(0, '#FFE2B8');
            g.addColorStop(1, '#E8B27A');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(0, 0, R * 0.86, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#7A4A1E';
            ctx.lineWidth = 2;
            ctx.stroke();
            // göz bandı lekesi
            ctx.fillStyle = 'rgba(139,90,43,0.55)';
            ctx.beginPath();
            ctx.ellipse(R * 0.32, -R * 0.2, R * 0.26, R * 0.22, 0.3, 0, Math.PI * 2);
            ctx.fill();
            // ağız bölgesi
            ctx.fillStyle = '#FFF6EA';
            ctx.beginPath();
            ctx.ellipse(0, R * 0.32, R * 0.42, R * 0.3, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#2B1B12';
            ctx.beginPath();
            ctx.ellipse(0, R * 0.18, R * 0.13, R * 0.09, 0, 0, Math.PI * 2);
            ctx.fill();
            // gözler
            ctx.strokeStyle = '#2B1B12';
            ctx.fillStyle = '#2B1B12';
            ctx.lineWidth = 2.4;
            if (mood === 'happy') {
                for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(s * R * 0.32, -R * 0.15, R * 0.12, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
                ctx.fillStyle = '#E5546B';
                ctx.beginPath();
                ctx.ellipse(0, R * 0.48, R * 0.13, R * 0.16, 0, 0, Math.PI * 2);
                ctx.fill();
            } else if (mood === 'cry') {
                for (const s of [-1, 1]) {
                    ctx.beginPath(); ctx.moveTo(s * R * 0.44, -R * 0.2); ctx.lineTo(s * R * 0.2, -R * 0.12); ctx.stroke();
                    ctx.fillStyle = '#4FC3F7';
                    ctx.beginPath(); ctx.ellipse(s * R * 0.36, R * 0.05 + ((this.time * 30) % 10), 2.5, 4, 0, 0, Math.PI * 2); ctx.fill();
                }
                ctx.fillStyle = '#5D1A1A';
                ctx.beginPath();
                ctx.ellipse(0, R * 0.46, R * 0.16, R * 0.11, 0, 0, Math.PI * 2);
                ctx.fill();
                // şişlik
                ctx.fillStyle = '#FF6B6B';
                ctx.beginPath();
                ctx.arc(-R * 0.5, -R * 0.55, R * 0.16, 0, Math.PI * 2);
                ctx.fill();
            } else {
                const big = mood === 'scared' ? 1.35 : 1;
                for (const s of [-1, 1]) {
                    ctx.fillStyle = '#fff';
                    ctx.beginPath(); ctx.arc(s * R * 0.32, -R * 0.15, R * 0.14 * big, 0, Math.PI * 2); ctx.fill();
                    ctx.fillStyle = '#2B1B12';
                    ctx.beginPath(); ctx.arc(s * R * 0.32, -R * 0.13, R * 0.08 * big, 0, Math.PI * 2); ctx.fill();
                }
                ctx.beginPath();
                if (mood === 'scared') ctx.ellipse(0, R * 0.47, R * 0.09, R * 0.12, 0, 0, Math.PI * 2);
                else { ctx.arc(-R * 0.09, R * 0.36, R * 0.09, 0, Math.PI * 0.9); ctx.arc(R * 0.09, R * 0.36, R * 0.09, Math.PI * 0.1, Math.PI); }
                mood === 'scared' ? ctx.fill() : ctx.stroke();
                if (mood === 'scared') {
                    ctx.fillStyle = '#81D4FA';
                    ctx.beginPath(); ctx.ellipse(R * 0.78, -R * 0.55, 3, 5, 0, 0, Math.PI * 2); ctx.fill();
                }
            }
            // tasma
            ctx.fillStyle = '#E53935';
            ctx.beginPath();
            ctx.ellipse(0, R * 0.8, R * 0.5, R * 0.12, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#FFD54F';
            ctx.beginPath();
            ctx.arc(0, R * 0.93, R * 0.12, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }
        canPause() {
            return this.state === 'draw' || this.state === 'defend';
        }
    }

    BG.register('bees', Bees);
    Bees.LEVELS = LEVELS;
    Bees.HINTS = HINTS;
})();
