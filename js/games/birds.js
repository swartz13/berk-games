/**
 * Kızgın Kuşlar — Matter.js fizikli sapan oyunu (yatay ekran).
 * Kullanıcının "Angry Birds - Ultimate Edition" sürümünden uyarlandı: 8 el yapımı bölüm + 22 üretilen bölüm,
 * 6 kuş türü ve özel güçleri, TNT, altın yumurta, kral domuz.
 * Düzeltmeler: sapan bırakma zamanlaması, ekran dışına düşen domuzlar, sıradaki kuşa geçiş (dünya durulunca),
 * ölçeklenen ekranda dokunma koordinatları, yüksek çözünürlüklü çizim, duraklatmada fiziğin durması.
 */
(function () {
    'use strict';
    const M = window.Matter;
    if (!M) return;
    const { Engine, Bodies, Composite, Body, Events, Vector } = M;

    const W = 1100, H = 620, GY = 570, SX = 210, SY = 440, MAXPULL = 115, LAUNCH = 0.172, STEP = 1000 / 60;
    const G_STEP = 0.2778; // yerçekimi (piksel / adım²)

    const BIRDS = {
        red: { name: 'Red', r: 18, dens: 0.0045, fill: '#E53935', dark: '#9F1B1B', desc: 'Havada dokun: şok dalgası' },
        yellow: { name: 'Chuck', r: 18, dens: 0.0045, fill: '#FDD835', dark: '#C79100', desc: 'Havada dokun: süper hız' },
        blue: { name: 'Maviler', r: 14, dens: 0.0045, fill: '#29B6F6', dark: '#0277BD', desc: 'Havada dokun: üçe bölün (buzu kırar)' },
        black: { name: 'Bomba', r: 19, dens: 0.0048, fill: '#2B2F36', dark: '#000000', desc: 'Havada dokun: dev patlama' },
        white: { name: 'Matilda', r: 19, dens: 0.0045, fill: '#F5F5F5', dark: '#9E9E9E', desc: 'Havada dokun: patlayan yumurta bırak' },
        big: { name: 'Terence', r: 25, dens: 0.011, fill: '#A31515', dark: '#5A0000', desc: 'Dev ağırlık: her şeyi ezer' },
    };
    const THEMES = {
        day: { sky: ['#29B6F6', '#E1F5FE'], hills: ['#AED581', '#9CCC65'], grass: '#689F38', soil: '#5D4037' },
        sunset: { sky: ['#FF7043', '#FFE082'], hills: ['#C5A35A', '#A98A44'], grass: '#8D9A3A', soil: '#5D4037' },
        snow: { sky: ['#1A237E', '#BBDEFB'], hills: ['#E3F2FD', '#BBDEFB'], grass: '#E1F5FE', soil: '#4E5B66' },
        volcano: { sky: ['#210B0B', '#8E24AA'], hills: ['#3E2723', '#271C19'], grass: '#BF360C', soil: '#2B1A14' },
        night: { sky: ['#0D1B3E', '#3A4A7A'], hills: ['#2E3B55', '#24304A'], grass: '#3B6B3B', soil: '#3A2A20' },
    };
    const HP = { ice: 9, wood: 20, stone: 42 };
    const DENS = { ice: 0.0015, wood: 0.0022, stone: 0.0042 };
    const PIG_HP = { normal: 10, helmet: 22, king: 32 };

    // ------------------------------------------------------------------ el yapımı bölümler (kullanıcının)
    const HAND = [
        { name: 'Başlangıç Kulesi', theme: 'day', birds: ['red', 'yellow', 'red'], build: (b) => {
            b.block(700, 515, 22, 110, 'wood'); b.block(800, 515, 22, 110, 'wood'); b.block(750, 445, 140, 22, 'wood'); b.pig(750, 548, 22);
            b.block(715, 391, 20, 85, 'ice'); b.block(785, 391, 20, 85, 'ice'); b.block(750, 338, 110, 20, 'wood'); b.pig(750, 413, 20); b.egg(750, 300);
        } },
        { name: 'Buzdan Barikat', theme: 'snow', birds: ['blue', 'blue', 'yellow'], build: (b) => {
            b.block(620, 515, 24, 110, 'ice'); b.block(700, 515, 24, 110, 'ice'); b.block(660, 445, 115, 22, 'ice'); b.pig(660, 550, 20);
            b.block(780, 515, 24, 110, 'ice'); b.block(860, 515, 24, 110, 'ice'); b.block(820, 445, 115, 22, 'ice'); b.pig(820, 550, 20, 'helmet');
            b.block(740, 422, 260, 22, 'wood'); b.tnt(740, 391); b.pig(660, 393, 18); b.pig(820, 393, 18);
        } },
        { name: 'Barut Fıçısı', theme: 'sunset', birds: ['red', 'black', 'yellow'], build: (b) => {
            b.block(640, 515, 25, 110, 'stone'); b.block(740, 515, 25, 110, 'wood'); b.block(840, 515, 25, 110, 'stone');
            b.block(690, 445, 125, 22, 'wood'); b.block(790, 445, 125, 22, 'wood');
            b.tnt(690, 551); b.pig(790, 548, 22, 'helmet'); b.pig(690, 414, 20); b.tnt(790, 415);
            b.block(740, 384, 230, 22, 'stone'); b.pig(740, 349, 24, 'helmet');
        } },
        { name: 'Hava Saldırısı', theme: 'day', birds: ['white', 'white', 'yellow', 'red'], build: (b) => {
            b.block(560, 500, 30, 140, 'stone'); b.block(560, 395, 30, 70, 'stone');
            b.block(670, 515, 22, 110, 'wood'); b.block(770, 515, 22, 110, 'wood'); b.block(720, 445, 140, 22, 'ice'); b.pig(720, 548, 22, 'helmet');
            b.block(830, 515, 22, 110, 'wood'); b.block(930, 515, 22, 110, 'wood'); b.block(880, 445, 140, 22, 'ice'); b.pig(880, 548, 22, 'helmet');
            b.tnt(800, 551); b.egg(880, 410);
        } },
        { name: 'İkiz Kaleler', theme: 'sunset', birds: ['blue', 'black', 'yellow', 'white'], build: (b) => {
            for (const [x, m1, m2] of [[635, 'stone', 'ice'], [845, 'ice', 'stone']]) {
                b.block(x - 45, 515, 24, 110, m1); b.block(x + 45, 515, 24, 110, m2); b.block(x, 445, 125, 22, 'stone'); b.pig(x, 550, 20, 'helmet');
                b.block(x - 35, 391, 20, 85, 'wood'); b.block(x + 35, 391, 20, 85, 'wood'); b.block(x, 338, 105, 20, 'wood'); b.pig(x, 415, 18);
            }
            b.tnt(740, 551);
        } },
        { name: 'Yıkım Güllesi', theme: 'snow', birds: ['big', 'black', 'blue'], build: (b) => {
            for (let i = 0; i < 4; i++) {
                const x = 610 + i * 95;
                b.block(x, 515, 26, 110, 'stone'); b.block(x + 45, 515, 26, 110, 'stone'); b.block(x + 22, 445, 85, 24, 'stone'); b.pig(x + 22, 551, 19, i % 2 === 0 ? 'helmet' : 'normal');
            }
            b.block(775, 421, 340, 24, 'wood'); b.tnt(680, 390); b.pig(775, 385, 24, 'helmet'); b.tnt(870, 390);
        } },
        { name: 'Domino Etkisi', theme: 'day', birds: ['yellow', 'red', 'black'], build: (b) => {
            for (const x of [560, 625, 690, 755]) b.block(x, 490, 20, 160, 'wood');
            b.tnt(815, 551); b.block(870, 515, 25, 110, 'stone'); b.block(960, 515, 25, 110, 'stone'); b.block(915, 445, 130, 24, 'stone');
            b.pig(915, 548, 22, 'helmet'); b.pig(915, 411, 22, 'helmet'); b.egg(560, 380);
        } },
        { name: 'Kralın Sarayı (BOSS)', theme: 'volcano', birds: ['blue', 'yellow', 'white', 'big', 'black'], build: (b) => {
            b.block(580, 515, 28, 110, 'stone'); b.block(690, 515, 24, 110, 'wood'); b.block(830, 515, 24, 110, 'wood'); b.block(940, 515, 28, 110, 'stone');
            b.block(635, 445, 135, 24, 'stone'); b.block(760, 445, 160, 24, 'stone'); b.block(885, 445, 135, 24, 'stone');
            b.pig(635, 550, 20, 'helmet'); b.pig(885, 550, 20, 'helmet'); b.pig(760, 536, 34, 'king');
            b.block(660, 385, 24, 95, 'ice'); b.block(860, 385, 24, 95, 'ice'); b.block(760, 325, 230, 24, 'stone');
            b.tnt(710, 413); b.tnt(810, 413); b.pig(760, 291, 22, 'helmet'); b.egg(600, 400); b.egg(920, 400);
        } },
    ];

    // ------------------------------------------------------------------ üretilen bölümler
    function rng(seed) {
        let s = seed >>> 0;
        return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
    }
    const PART_NAME = { hut: 'Kulübe', tower: 'Kule', pyramid: 'Piramit', bunker: 'Sığınak', bridge: 'Köprü', stairs: 'Merdiven', crates: 'Sandıklar', cage: 'Kafes',
        tpost: 'Terazi', mesa: 'Kaya Tepesi', needle: 'Direk', house: 'Çatılı Ev', depot: 'Barut Deposu', fort: 'Kale', island: 'Uçan Ada',
        arch: 'Kemer', twins: 'İkiz Kuleler', jenga: 'Kule Oyunu', domino: 'Domino', trench: 'Siper', skyhut: 'Gökyüzü Kulübesi', brickwall: 'Tuğla Duvar', kennel: 'Çift Kafes' };
    const THEME_ORDER = ['day', 'snow', 'sunset', 'night', 'volcano'];

    // Yapı parçaları. Her parça {w: genişlik, h: yükseklik, build(x, base)} döndürür; x = orta nokta, base = bastığı zeminin y'si.
    // Bölümler 2–3 parçanın birleşimidir; hiçbir bölüm aynı parça setini tekrar kullanmaz.
    function parts(c) {
        const { b, r, pick, mat, pigType } = c;
        const hut = (x, base, m, pt, wide) => {
            b.block(x - wide / 2 + 12, base - 55, 22, 110, m); b.block(x + wide / 2 - 12, base - 55, 22, 110, m);
            b.block(x, base - 121, wide + 16, 22, m === 'ice' ? 'wood' : m);
            if (pt) b.pig(x, base - 21, 20, pt);
            return base - 132;
        };
        const cage = (x, base, m) => {
            b.block(x - 31, base - 30, 10, 60, m); b.block(x + 31, base - 30, 10, 60, m);
            b.block(x, base - 65, 76, 10, m);
            b.pig(x, base - 20, 19, pigType());
        };
        return {
            hut: () => {
                const wide = 100 + Math.floor(r() * 3) * 14, m = mat(), tnt = r() < 0.4;
                return { w: wide + 16, h: 180, build: (x, base) => { const t = hut(x, base, m, pigType(), wide); if (tnt) b.tnt(x, t - 19); else b.pig(x, t - 19, 18, pigType()); } };
            },
            tower: () => {
                const f = c.d > 0.45 && r() < 0.5 ? 3 : 2, wide = 106 + Math.floor(r() * 2) * 14;
                return { w: wide + 16, h: f * 132 + 42, build: (x, base) => { let t = base; for (let k = 0; k < f; k++) t = hut(x, t, mat(), pigType(), wide - k * 14); b.pig(x, t - 21, 20, pigType()); } };
            },
            pyramid: () => {
                const rows = r() < 0.5 ? 3 : 4, s = 40, m = pick(['ice', 'wood', 'stone']);
                return { w: rows * s, h: rows * s + 40, build: (x, base) => {
                    for (let row = 0; row < rows; row++) {
                        const cnt = rows - row;
                        for (let i = 0; i < cnt; i++) b.block(x + (i - (cnt - 1) / 2) * s, base - s / 2 - row * s, s - 1, s - 1, (row + i) % 3 === 2 ? 'ice' : m);
                    }
                    b.pig(x, base - rows * s - 20, 20, pigType());
                } };
            },
            bunker: () => ({ w: 150, h: 150, build: (x, base) => {
                b.block(x - 60, base - 45, 26, 90, 'stone'); b.block(x + 60, base - 45, 26, 90, 'stone');
                b.block(x, base - 101, 150, 22, pick(['ice', 'wood', 'stone']));
                b.pig(x - 18, base - 20, 19, pigType()); b.pig(x + 22, base - 20, 19, pigType());
                b.tnt(x, base - 131);
            } }),
            bridge: () => {
                const span = 170 + Math.floor(r() * 4) * 20, m = mat();
                return { w: span + 50, h: 200, build: (x, base) => {
                    b.block(x - span / 2, base - 70, 26, 140, 'stone'); b.block(x + span / 2, base - 70, 26, 140, 'stone');
                    b.block(x, base - 151, span + 50, 22, m);
                    b.pig(x - 40, base - 182, 20, pigType()); b.pig(x + 40, base - 182, 20, pigType());
                    b.pig(x, base - 21, 21, pigType());
                } };
            },
            stairs: () => {
                const steps = r() < 0.5 ? 3 : 4, up = r() < 0.6, sw = 56;
                return { w: steps * sw, h: steps * 50 + 50, build: (x, base) => {
                    for (let i = 0; i < steps; i++) {
                        const cx = x + (i - (steps - 1) / 2) * sw, h = 50 + (up ? i : steps - 1 - i) * 50;
                        b.block(cx, base - h / 2, sw - 1, h, i % 2 ? 'stone' : 'wood');
                        b.block(cx - sw / 2 + 6, base - h - 18, 10, 36, 'ice');
                        b.pig(cx + 6, base - h - 17, 16, pigType());
                    }
                } };
            },
            crates: () => {
                const cols = 2 + Math.floor(r() * 2), rows = 2 + Math.floor(r() * 2), s = 42, m = pick(['wood', 'ice']);
                return { w: cols * s, h: rows * s + 40, build: (x, base) => {
                    for (let cI = 0; cI < cols; cI++) for (let row = 0; row < rows; row++) b.block(x + (cI - (cols - 1) / 2) * s, base - s / 2 - row * s, s - 1, s - 1, row === rows - 1 && cI % 2 ? 'stone' : m);
                    b.pig(x - ((cols - 1) / 2) * s, base - rows * s - 18, 18, pigType());
                    b.pig(x + ((cols - 1) / 2) * s, base - rows * s - 18, 18, pigType());
                } };
            },
            cage: () => {
                const m = pick(['ice', 'wood']);
                return { w: 76, h: 75, build: (x, base) => cage(x, base, m) };
            },
            tpost: () => {
                const h = 100 + Math.floor(r() * 3) * 25;
                return { w: 170, h: h + 60, build: (x, base) => {
                    b.block(x, base - h / 2, 40, h, 'stone');
                    b.block(x, base - h - 10, 170, 20, 'wood');
                    b.pig(x - 60, base - h - 38, 18, pigType()); b.pig(x + 60, base - h - 38, 18, pigType());
                } };
            },
            mesa: () => {
                const rw = 110 + Math.floor(r() * 3) * 10, rh = 70 + Math.floor(r() * 4) * 25, withCage = r() < 0.5, m = mat();
                return { w: rw, h: rh + 180, build: (x, base) => {
                    b.rock(x, base - rh / 2, rw, rh);
                    // 51+ bölümlerde yan domuz kafesin üstünde: kayanın arkasına yuvarlanıp vurulamaz hale gelmesin
                    if (withCage) { cage(x, base - rh, m); if (c.n > 50) b.pig(x, base - rh - 86, 16, pigType()); else b.pig(x + 48, base - rh - 18, 16, pigType()); }
                    else hut(x, base - rh, m, pigType(), rw - 30);
                } };
            },
            needle: () => ({ w: 110, h: 290, build: (x, base) => {
                b.block(x, base - 60, 40, 120, 'stone');
                b.block(x, base - 128, 110, 16, 'wood');
                b.pig(x - 38, base - 152, 16, pigType()); b.pig(x + 38, base - 152, 16, pigType());
                b.block(x, base - 181, 30, 90, 'wood');
                b.block(x, base - 233, 80, 14, 'wood');
                b.pig(x, base - 256, 16, pigType());
            } }),
            house: () => {
                const m = mat();
                return { w: 126, h: 215, build: (x, base) => {
                    const t = hut(x, base, m, pigType(), 110);
                    b.block(x, t - 7, 100, 14, 'wood'); b.block(x, t - 21, 70, 14, 'wood'); b.block(x, t - 35, 40, 14, 'wood');
                    b.pig(x, t - 58, 16, pigType());
                } };
            },
            depot: () => ({ w: 165, h: 100, build: (x, base) => {
                b.tnt(x - 20, base - 19); b.tnt(x + 20, base - 19); b.tnt(x, base - 57);
                b.pig(x - 62, base - 20, 19, pigType()); b.pig(x + 62, base - 20, 19, pigType());
            } }),
            fort: () => ({ w: 180, h: 185, build: (x, base) => {
                b.block(x - 72, base - 60, 26, 120, 'stone'); b.block(x + 72, base - 60, 26, 120, 'stone');
                b.block(x, base - 131, 180, 22, 'wood');
                b.block(x - 79, base - 159, 22, 34, 'stone'); b.block(x + 79, base - 159, 22, 34, 'stone');
                b.pig(x, base - 161, 19, pigType());
                b.pig(x - 30, base - 20, 19, pigType()); b.pig(x + 30, base - 20, 19, pigType());
            } }),
            island: () => {
                // 51+ bölümlerde ada biraz alçak: uzaktaki yüksek adaya kuş yetişsin
                const m = pick(['ice', 'wood']), y = (c.n > 50 ? 165 : 210) + Math.floor(r() * 3) * 25;
                return { w: 120, h: y + 90, build: (x, base) => { b.rock(x, base - y, 120, 24); cage(x, base - y - 12, m); } };
            },
            // ---- 51. bölümden sonra gelen parçalar
            arch: () => {
                const m = mat();
                return { w: 140, h: 190, build: (x, base) => {
                    b.block(x - 50, base - 45, 24, 90, 'stone'); b.block(x + 50, base - 45, 24, 90, 'stone');
                    b.block(x, base - 99, 140, 18, m === 'ice' ? 'wood' : m);
                    b.block(x - 25, base - 128, 40, 40, 'ice'); b.block(x + 25, base - 128, 40, 40, 'ice');
                    b.pig(x, base - 20, 19, pigType()); b.pig(x, base - 167, 18, pigType());
                } };
            },
            twins: () => {
                const m = mat();
                return { w: 150, h: 205, build: (x, base) => {
                    for (let k = 0; k < 3; k++) for (const sd of [-1, 1]) b.block(x + sd * 55, base - 25 - k * 50, 36, 49, k === 1 ? 'wood' : m);
                    b.block(x, base - 157, 150, 14, 'wood');
                    b.pig(x, base - 183, 18, pigType()); b.pig(x, base - 20, 19, pigType());
                } };
            },
            jenga: () => {
                const m = pick(['wood', 'ice']), lv = r() < 0.5 ? 3 : 4;
                return { w: 84, h: lv * 52 + 40, build: (x, base) => {
                    for (let k = 0; k < lv; k++) {
                        const y0 = base - k * 52;
                        b.block(x - 30, y0 - 20, 12, 40, m); b.block(x + 30, y0 - 20, 12, 40, m);
                        b.block(x, y0 - 46, 84, 12, 'wood');
                        if (k % 2 === 0) b.pig(x, y0 - 17, 16, pigType());
                    }
                    b.pig(x, base - lv * 52 - 17, 16, pigType());
                } };
            },
            domino: () => {
                const m = pick(['wood', 'ice']);
                return { w: 210, h: 100, build: (x, base) => {
                    for (let i = 0; i < 5; i++) b.block(x - 98 + i * 34, base - 45, 14, 90, i === 4 ? 'wood' : m);
                    b.pig(x + 82, base - 20, 19, pigType());
                    b.pig(x - 81, base - 20, 15, 'normal');
                } };
            },
            trench: () => ({ w: 124, h: 150, build: (x, base) => {
                b.rock(x - 50, base - 30, 24, 60); b.rock(x + 50, base - 30, 24, 60);
                b.pig(x, base - 20, 19, pigType());
                b.block(x, base - 67, 124, 14, 'ice');
                b.block(x, base - 94, 40, 40, 'wood');
                b.pig(x, base - 132, 16, pigType());
            } }),
            skyhut: () => {
                const m = pick(['ice', 'wood']), y = 200 + Math.floor(r() * 3) * 25;
                return { w: 130, h: y + 120, build: (x, base) => {
                    const yy = base - y;
                    b.rock(x, yy, 130, 20);
                    b.block(x - 45, yy - 50, 16, 80, m); b.block(x + 45, yy - 50, 16, 80, m);
                    b.block(x, yy - 98, 120, 16, 'wood');
                    b.pig(x, yy - 29, 18, pigType());
                    b.tnt(x, base - 19);
                } };
            },
            brickwall: () => {
                const m = mat();
                return { w: 170, h: 160, build: (x, base) => {
                    // şaşırtmalı tuğla örgüsü: tek sıralarda uçlarda yarım tuğla, duvar dikdörtgen kalsın
                    for (let row = 0; row < 5; row++) {
                        const y = base - 12 - row * 24, mm = row === 4 ? 'wood' : m;
                        if (row % 2) {
                            b.block(x - 75, y, 19, 23, mm); b.block(x - 45, y, 39, 23, mm); b.block(x - 5, y, 39, 23, mm); b.block(x + 25, y, 19, 23, mm);
                        } else for (let cI = 0; cI < 3; cI++) b.block(x - 65 + cI * 40, y, 39, 23, mm);
                    }
                    b.pig(x + 62, base - 20, 19, pigType());
                    b.pig(x - 25, base - 137, 17, pigType());
                } };
            },
            kennel: () => {
                const m = pick(['ice', 'wood']);
                return { w: 76, h: 160, build: (x, base) => { cage(x, base, m); cage(x, base - 70, m); } };
            },
        };
    }
    const PART_KEYS = ['hut', 'tower', 'pyramid', 'bunker', 'bridge', 'stairs', 'crates', 'cage', 'tpost', 'mesa', 'needle', 'house', 'depot', 'fort', 'island'];
    // 51. bölümden sonra yeni parçalar da kullanılır (ilk 50 bölüm aynı kalsın diye ayrı liste)
    const PART_KEYS_ALL = PART_KEYS.concat(['arch', 'twins', 'jenga', 'domino', 'trench', 'skyhut', 'brickwall', 'kennel']);
    const usedSigs = new Set();
    const X0 = 540, X1 = 1070;

    function tryLevel(n, attempt) {
        const r = rng(n * 7919 + attempt * 104729 + 17);
        const d = Math.min(1, (n - 9) / 41); // 0..1 zorluk
        const pick = (a) => a[Math.floor(r() * a.length)];
        const ops = [];
        const b = {
            block: (...a) => ops.push(['block', ...a]), pig: (...a) => ops.push(['pig', ...a]),
            tnt: (...a) => ops.push(['tnt', ...a]), egg: (...a) => ops.push(['egg', ...a]), rock: (...a) => ops.push(['rock', ...a]),
        };
        const c = {
            b, r, pick, d, n,
            mat: () => { const x = r(); return x < 0.35 - d * 0.15 ? 'ice' : x < 0.8 - d * 0.25 ? 'wood' : 'stone'; },
            pigType: () => (r() < (n > 50 ? 0.4 : 0.2 + d * 0.4) ? 'helmet' : 'normal'),
        };
        const P = parts(c);
        const boss = n % 10 === 0;
        const want = n < 14 ? 2 : boss ? 2 : r() < 0.3 + d * 0.5 ? 3 : 2;
        const keys = [];
        const pool = n <= 50 ? PART_KEYS : PART_KEYS_ALL;
        while (keys.length < want) { const k = pick(pool); if (!keys.includes(k)) keys.push(k); }
        // kaya tepesi kırılmaz: arkasında domuz saklanmasın diye hep en sağa
        if (keys.includes('mesa')) { keys.splice(keys.indexOf('mesa'), 1); keys.push('mesa'); }
        const mods = keys.map((k) => ({ key: k, ...P[k]() }));
        // 51+ boss bölümlerinde taht sapana yakın tarafta: kral yere düşünce kenara kaçmasın
        if (boss) mods[n > 50 ? 'unshift' : 'push']({ key: 'throne', w: 80, h: 200, build: (x, base) => { b.block(x, base - 50, 24, 100, 'stone'); b.block(x, base - 111, 70, 22, 'stone'); b.pig(x, base - 153, 30, 'king'); } });
        const GAP = 34;
        let total = mods.reduce((s, m) => s + m.w, 0) + GAP * (mods.length - 1);
        if (total > X1 - X0) return null;
        // ön duvar ve yükselti (tepe) çeşitlemesi
        if (r() < 0.3 && total + 30 + GAP <= X1 - X0) {
            const wh = 110 + Math.floor(r() * 3) * 25;
            mods.unshift({ key: 'wall', w: 30, h: wh, build: (x, base) => b.block(x, base - wh / 2, 30, wh, 'stone') });
            total += 30 + GAP;
        }
        const raise = mods.map((m) => (m.key !== 'island' && m.key !== 'wall' && m.key !== 'mesa' && m.key !== 'skyhut' && m.h < 300 && r() < 0.3 ? 50 + Math.floor(r() * 3) * 25 : 0));
        let x = X0 + r() * (X1 - X0 - total) * 0.6;
        const extra = (X1 - X0 - total - (x - X0)) / Math.max(1, mods.length);
        mods.forEach((m, i) => {
            const cx = x + m.w / 2;
            let base = GY;
            if (raise[i]) { b.rock(cx, GY - raise[i] / 2, m.w + 24, raise[i]); base = GY - raise[i]; }
            m.build(cx, base);
            x += m.w + GAP + extra * r();
        });
        if (r() < 0.35) b.egg(X0 + 40 + r() * (X1 - X0 - 80), 120 + r() * 80);
        const pigs = ops.filter((o) => o[0] === 'pig').length;
        const maxPigs = (n < 14 ? 4 : n < 25 ? 5 : 6) + (boss ? 1 : 0);
        if (pigs < 2 || pigs > maxPigs) return null;
        const sig = keys.slice().sort().join('+');
        const names = keys.map((k) => PART_NAME[k]);
        const name = (boss ? 'BOSS: ' : '') + (names.length > 2 ? names.slice(0, -1).join(', ') + ' ve ' + names[names.length - 1] : names.join(' ve '));
        return { ops, pigs, sig, name, label: mods.map((m, i) => (raise[i] ? '^' : '') + m.key).join(' ') };
    }

    const HARD = [70, 78, 140, 148, 149];
    function genLevel(n) {
        let t = null;
        for (let attempt = 0; attempt < 400; attempt++) {
            t = tryLevel(n, attempt);
            if (t && !usedSigs.has(t.sig)) break;
        }
        usedSigs.add(t.sig);
        const r = rng(n * 31 + 5);
        const pick = (a) => a[Math.floor(r() * a.length)];
        const ops = t.ops;
        const blocks = ops.filter((o) => o[0] === 'block');
        const stone = blocks.filter((o) => o[5] === 'stone').length, ice = blocks.filter((o) => o[5] === 'ice').length;
        const pool = ['red', 'yellow', 'white'];
        if (stone >= 4) pool.push('black', 'big');
        if (ice >= 3) pool.push('blue', 'blue');
        const boss = n % 10 === 0;
        // 51. bölümden sonra yapılar karmaşıklaştığı için bir kuş fazla
        const nb = Math.min(boss ? 7 : 6, Math.max(n < 14 ? 3 : 4, t.pigs + 1 + (t.pigs >= 4 || boss ? 1 : 0))) + (n > 50 ? 1 : 0);
        const birds = [];
        for (let i = 0; i < nb; i++) birds.push(i === 0 && stone >= 4 ? 'black' : pick(pool));
        // kasklı domuzlar varsa son kuş mutlaka güçlü olsun
        const helmets = ops.filter((o) => o[0] === 'pig' && o[4] === 'helmet').length;
        if (helmets && !birds.includes('black')) birds[birds.length - 1] = 'black';
        // test botunun zorlandığı bölümlere iki güçlü kuş daha
        if (HARD.includes(n)) birds.push('black', 'big');
        return { name: t.name, theme: THEME_ORDER[(n - 9) % THEME_ORDER.length], birds, layout: t.label, build: (bb) => ops.forEach(([k, ...a]) => bb[k](...a)) };
    }
    const LEVELS = HAND.concat(Array.from({ length: 142 }, (_, i) => genLevel(i + 9)));
    // yıldız eşiği: domuzlar + blokların bir kısmı + 1 artan kuş
    LEVELS.forEach((L) => {
        let pigs = 0, kings = 0, blocks = 0;
        L.build({ block: () => blocks++, pig: (x, y, r, t) => (t === 'king' ? kings++ : pigs++), tnt: () => blocks++, egg: () => 0, rock: () => 0 });
        L.star3 = Math.round((pigs * 500 + kings * 1500 + blocks * 55 + 1000) / 100) * 100;
    });

    class AngryBirds extends BG.Game {
        constructor(host, meta) {
            super(host, meta);
            BG.setOrientation('landscape');
            this.titleEl.style.visibility = 'hidden';
            this.hudEl = this.hud(`<div class="g-pill"><small>Bölüm</small><b class="lv">1</b></div><div class="g-pill"><small>Skor</small><b class="sc">0</b></div><div class="g-pill"><small>Rekor</small><b class="bs">0</b></div>`, 'ab-hud');
            this.$lv = this.hudEl.querySelector('.lv');
            this.$sc = this.hudEl.querySelector('.sc');
            this.$bs = this.hudEl.querySelector('.bs');
            const bottom = BG.el('div', 'ab-bottom');
            bottom.innerHTML = `<div class="ab-queue"></div><div class="ab-hint"></div><button class="ab-skip">Sıradaki Kuş ⏭</button>`;
            this.ui.appendChild(bottom);
            this.$queue = bottom.querySelector('.ab-queue');
            this.$hint = bottom.querySelector('.ab-hint');
            this.$skip = bottom.querySelector('.ab-skip');
            this.$skip.style.display = 'none';
            BG.tap(this.$skip, () => this.endTurn(true));
            const lvBtn = BG.el('button', 'g-btn round ab-levels', BG.icon.map);
            lvBtn.setAttribute('aria-label', 'Bölümler');
            this.topbar.insertBefore(lvBtn, this.pauseBtn);
            BG.tap(lvBtn, () => this.showLevels());
            this.prog = BG.store.get('birds', { unlocked: 1, stars: {}, best: {} });
            this.engine = Engine.create();
            this.engine.gravity.y = 1;
            this.acc = 0;
            this.fx = [];
            this.state = 'menu';
            Events.on(this.engine, 'collisionStart', (e) => this.onCollide(e));
            this.after(0.4, () => this.showLevels());
        }
        onDestroy() {
            BG.setOrientation('portrait');
            Composite.clear(this.engine.world, false);
            Engine.clear(this.engine);
        }
        onResize() {
            // tam ekran: yüksekliğe sığdır, yanlarda sahne (gökyüzü/zemin) uzar; dar ekranda üstte gökyüzü uzar
            this.s = this.w / this.h >= W / H ? this.h / H : this.w / W;
            this.ox = (this.w - W * this.s) / 2;
            this.oy = this.h - H * this.s;
            this.vx0 = -this.ox / this.s;
            this.vx1 = (this.w - this.ox) / this.s;
            this.vy0 = -this.oy / this.s;
            this.placeWalls();
        }
        /** Görünmez yan duvarlar ekranın kenarında durur: hiçbir domuz görüntüden çıkıp vurulamaz hale gelmesin. */
        placeWalls() {
            if (!this.walls) return;
            Body.setPosition(this.walls[0], { x: Math.min(0, this.vx0) - 50, y: H / 2 - 400 });
            Body.setPosition(this.walls[1], { x: Math.min(this.vx1, W + 40) + 50, y: H / 2 - 400 });
        }
        toWorld(x, y) {
            return { x: (x - this.ox) / this.s, y: (y - this.oy) / this.s };
        }
        showLevels() {
            this.state = 'menu';
            this.levelSelect({
                title: 'Kızgın Kuşlar',
                subtitle: 'Kuşların özel güçleriyle tüm domuzları yok et!',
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
        save() {
            BG.store.set('birds', this.prog);
            let total = 0;
            for (const k in this.prog.stars) total += this.prog.stars[k];
            BG.store.set('best.birds', total);
        }

        // ------------------------------------------------------------ bölüm kurma
        loadLevel(i) {
            this.closePanel();
            this.idx = i;
            const L = LEVELS[i];
            this.L = L;
            const world = this.engine.world;
            Composite.clear(world, false);
            this.dropLayer('bg');
            this.score = 0;
            this.queue = L.birds.slice();
            this.bird = null;
            this.fired = false;
            this.ability = false;
            this.drag = null;
            this.trail = [];
            this.prevTrail = [];
            this.fx = [];
            this.particles.clear();
            this.texts.list.length = 0;
            this.grace = 0.8;
            this.state = 'play';
            this.endT = null;
            Composite.add(world, [
                Bodies.rectangle(W / 2, GY + 150, W + 1400, 300, { isStatic: true, friction: 1, label: 'ground' }),
            ]);
            this.walls = [0, 1].map(() => Bodies.rectangle(0, 0, 100, H * 4, { isStatic: true, friction: 0.3, label: 'wall' }));
            Composite.add(world, this.walls);
            this.placeWalls();
            L.build({
                block: (x, y, w, h, mat) => Composite.add(world, Bodies.rectangle(x, y, w, h, { friction: 0.85, restitution: 0.08, density: DENS[mat], kind: 'block', mat, hp: HP[mat], maxHp: HP[mat], w, h, seed: Math.random() })),
                pig: (x, y, r, type = 'normal') => Composite.add(world, Bodies.circle(x, y, r, { friction: 0.6, restitution: 0.25, density: 0.0025, kind: 'pig', pigType: type, hp: PIG_HP[type], maxHp: PIG_HP[type], r })),
                tnt: (x, y) => Composite.add(world, Bodies.rectangle(x, y, 38, 38, { friction: 0.8, restitution: 0.15, density: 0.0025, kind: 'tnt', hp: 8, maxHp: 8, w: 38, h: 38 })),
                egg: (x, y) => Composite.add(world, Bodies.circle(x, y, 14, { isStatic: true, isSensor: true, kind: 'gold', r: 14 })),
                rock: (x, y, w, h) => Composite.add(world, Bodies.rectangle(x, y, w, h, { isStatic: true, friction: 1, kind: 'rock', w, h })),
            });
            this.pigTotal = this.countPigs();
            this.$lv.textContent = `${i + 1}/${LEVELS.length}`;
            this.$bs.textContent = BG.fmt(this.prog.best[i + 1] || 0);
            this.updateHud();
            this.spawnBird();
            this.banner = { text: L.name, t: 0 };
        }
        countPigs() {
            return Composite.allBodies(this.engine.world).filter((b) => b.kind === 'pig').length;
        }
        spawnBird() {
            this.$skip.style.display = 'none';
            if (!this.queue.length) { this.bird = null; return; }
            const type = this.queue.shift();
            const def = BIRDS[type];
            this.bird = Bodies.circle(SX, SY, def.r, { restitution: 0.42, friction: 0.5, density: def.dens, kind: 'bird', birdType: type, r: def.r, isStatic: true });
            Composite.add(this.engine.world, this.bird);
            this.fired = false;
            this.ability = false;
            this.flyT = 0;
            this.$hint.textContent = `${def.name}: ${def.desc}`;
            this.updateHud();
        }
        updateHud() {
            this.$sc.textContent = BG.fmt(this.score);
            const q = this.queue.map((t) => `<i style="background:${BIRDS[t].fill};border-color:${t === 'black' ? '#9E9E9E' : BIRDS[t].dark}"></i>`).join('');
            this.$queue.innerHTML = q ? `<span>Sırada:</span>${q}` : '<span style="color:#FF8A80">Son kuş!</span>';
        }

        // ------------------------------------------------------------ giriş
        onDown(x, y) {
            if (this.state !== 'play') return;
            const p = this.toWorld(x, y);
            if (this.bird && !this.fired) {
                if (Vector.magnitude(Vector.sub(p, this.bird.position)) < 70) {
                    this.drag = true;
                    BG.sfx('tap');
                }
                return;
            }
            if (this.fired && !this.ability && this.bird) this.useAbility();
        }
        onMove(x, y) {
            if (!this.drag || !this.bird) return;
            const p = this.toWorld(x, y);
            let d = Vector.sub(p, { x: SX, y: SY });
            if (Vector.magnitude(d) > MAXPULL) d = Vector.mult(Vector.normalise(d), MAXPULL);
            Body.setPosition(this.bird, { x: SX + d.x, y: SY + d.y });
        }
        onUp() {
            if (!this.drag || !this.bird) return;
            this.drag = false;
            const pull = Vector.sub({ x: SX, y: SY }, this.bird.position);
            if (Vector.magnitude(pull) < 25) {
                Body.setPosition(this.bird, { x: SX, y: SY });
                return;
            }
            Body.setStatic(this.bird, false);
            Body.setVelocity(this.bird, Vector.mult(pull, LAUNCH));
            this.fired = true;
            this.flyT = 0;
            this.prevTrail = this.trail;
            this.trail = [];
            this.$skip.style.display = '';
            BG.sfx('whoosh');
            BG.haptic(25);
        }
        useAbility() {
            const b = this.bird, pos = b.position, vel = b.velocity, type = b.birdType, world = this.engine.world;
            if (type === 'big' || b.hitSomething) return;
            this.ability = true;
            const def = BIRDS[type];
            this.feathers(pos.x, pos.y, def.fill);
            BG.sfx('power');
            if (type === 'red') {
                this.word('ŞOK DALGASI!', pos, '#FF5252');
                this.explode(pos.x, pos.y, 130, 12, false);
            } else if (type === 'yellow') {
                Body.setVelocity(b, { x: vel.x * 2.3 + 9, y: vel.y * 0.5 });
                this.word('TURBO HIZ!', pos, '#FFEB3B');
            } else if (type === 'blue') {
                this.word('ÜÇLÜ BÖLÜNME!', pos, '#4FC3F7');
                for (const a of [-0.28, 0.28]) {
                    const c = Bodies.circle(pos.x, pos.y + a * 40, 13, { restitution: 0.45, friction: 0.4, density: 0.0045, kind: 'bird', birdType: 'blue', r: 13, clone: true });
                    Body.setVelocity(c, Vector.rotate(vel, a));
                    Composite.add(world, c);
                }
            } else if (type === 'black') {
                this.explode(pos.x, pos.y, 185, 48, true);
                Composite.remove(world, b);
            } else if (type === 'white') {
                const egg = Bodies.circle(pos.x, pos.y + 24, 14, { restitution: 0.2, density: 0.006, kind: 'eggBomb', r: 14 });
                Body.setVelocity(egg, { x: 0, y: 12 });
                Composite.add(world, egg);
                Body.setVelocity(b, { x: vel.x * 0.8 + 4, y: -11 });
                this.word('YUMURTA BOMBA!', pos, '#FFFFFF');
            }
        }

        // ------------------------------------------------------------ çarpışma ve hasar
        onCollide(e) {
            if (this.grace > 0 || this.state !== 'play') return;
            for (const pair of e.pairs) {
                const A = pair.bodyA, B = pair.bodyB;
                if (this.bird && (A === this.bird || B === this.bird)) this.bird.hitSomething = true;
                for (const [egg, other] of [[A, B], [B, A]]) {
                    if (egg.kind === 'eggBomb' && !egg.exploded) {
                        egg.exploded = true;
                        this.after(0, () => { this.explode(egg.position.x, egg.position.y, 155, 40, true); Composite.remove(this.engine.world, egg); });
                    }
                    if (egg.kind === 'gold' && other.kind === 'bird' && !egg.collected) {
                        egg.collected = true;
                        this.score += 1000;
                        this.particles.emit(egg.position.x, egg.position.y, { count: 24, colors: ['#FFD700', '#fff'], shape: 'star', speed: [80, 260], size: [3, 7], life: [0.5, 1], gravity: 200 });
                        this.word('+1000 BONUS!', egg.position, '#FFD700');
                        BG.sfx('coin');
                        this.after(0, () => Composite.remove(this.engine.world, egg));
                        this.updateHud();
                    }
                }
                const rel = Math.hypot(A.velocity.x - B.velocity.x, A.velocity.y - B.velocity.y);
                if (rel > 2.8) {
                    const mult = (src, dst) => (src.birdType === 'blue' && dst.mat === 'ice' ? 3 : src.birdType === 'big' ? 2.2 : 1);
                    this.damage(A, rel * mult(B, A));
                    this.damage(B, rel * mult(A, B));
                    for (const x of [A, B]) {
                        if (x.birdType === 'black' && !x.fuse && !this.ability) {
                            x.fuse = true;
                            this.after(1.1, () => {
                                if (Composite.get(this.engine.world, x.id, 'body') && !this.ability) {
                                    this.ability = true;
                                    this.explode(x.position.x, x.position.y, 185, 48, true);
                                    Composite.remove(this.engine.world, x);
                                }
                            });
                        }
                    }
                }
            }
        }
        damage(b, dmg) {
            if (!b.hp || b.dead) return;
            b.hp -= dmg;
            if (dmg > 5 && this.time - (this._lastHit || 0) > 0.05) { this._lastHit = this.time; BG.sfx('hit', 2); }
            if (b.hp > 0) return;
            b.dead = true;
            this.after(0, () => this.kill(b));
        }
        kill(b) {
            const world = this.engine.world;
            Composite.remove(world, b);
            if (b.kind === 'tnt') {
                this.score += 300;
                this.explode(b.position.x, b.position.y, 175, 45, true);
                this.updateHud();
                return;
            }
            const pig = b.kind === 'pig';
            const pts = pig ? (b.pigType === 'king' ? 1500 : 500) : 100;
            this.score += pts;
            const col = pig ? '#76FF03' : b.mat === 'ice' ? '#81D4FA' : b.mat === 'stone' ? '#9E9E9E' : '#D49A59';
            this.particles.emit(b.position.x, b.position.y, { count: pig ? 20 : 14, colors: [col, BG.shade(col, -0.3), '#fff'], shape: pig ? 'circle' : 'square', speed: [80, 320], size: [3, 7], life: [0.4, 0.9], gravity: 900 });
            this.texts.add(b.position.x, b.position.y - 10, '+' + pts, { color: pig ? '#B2FF59' : '#fff', size: pig ? 30 : 22 });
            BG.sfx(pig ? 'pop' : b.mat === 'ice' ? 'clank' : 'thud', pig ? 9 : 0);
            if (pig) BG.haptic(30);
            this.updateHud();
        }
        explode(x, y, radius, maxDmg, fiery) {
            BG.sfx(fiery ? 'boom' : 'smallboom');
            BG.haptic(fiery ? 90 : 40);
            this.shake(fiery ? 10 : 5, 0.35);
            if (fiery) {
                this.fx.push({ x, y, r: radius, t: 0 });
                this.particles.emit(x, y, { count: 40, colors: ['#FF5722', '#FFEB3B', '#FFF', '#5D4037'], speed: [120, 520], size: [3, 9], life: [0.4, 1.1], gravity: 500 });
                this.word('BUM!', { x, y: y - 20 }, '#FF7043');
            } else this.fx.push({ x, y, r: radius * 0.8, t: 0, ring: true });
            for (const b of Composite.allBodies(this.engine.world)) {
                if (b.isStatic || b.dead) continue;
                const dv = Vector.sub(b.position, { x, y }), dist = Vector.magnitude(dv);
                if (dist >= radius || dist < 1) continue;
                const f = 1 - dist / radius, dir = Vector.normalise(dv);
                Body.setVelocity(b, { x: b.velocity.x + dir.x * f * 22, y: b.velocity.y + dir.y * f * 22 - 4 });
                this.damage(b, maxDmg * f);
            }
        }
        feathers(x, y, color) {
            this.particles.emit(x, y, { count: 14, colors: [color, '#fff'], speed: [60, 240], size: [3, 5], life: [0.4, 0.8], gravity: 300 });
        }
        word(text, pos, color) {
            this.texts.add(pos.x, pos.y - 35, text, { color, size: 26, life: 1.1 });
        }

        // ------------------------------------------------------------ tur akışı
        endTurn(skip) {
            if (this.state !== 'play' || !this.fired) return;
            this.fired = false;
            this.$skip.style.display = 'none';
            // atılmış kuşları (ve mavi kopyaları) tüy patlamasıyla sahneden kaldır
            for (const b of Composite.allBodies(this.engine.world)) {
                if (b.kind !== 'bird') continue;
                if (b.position.x > 0 && b.position.x < W) this.feathers(b.position.x, b.position.y, BIRDS[b.birdType].fill);
                Composite.remove(this.engine.world, b);
            }
            this.bird = null;
            if (this.countPigs() === 0) return this.win();
            if (this.queue.length) return this.spawnBird();
            this.bird = null;
            // son kuştu: dünya dursun, sonra karar ver
            this.endT = skip ? 0.3 : 1.2;
        }
        win() {
            if (this.state !== 'play') return;
            this.state = 'won';
            const left = this.queue.length + (this.bird && !this.fired ? 1 : 0);
            if (left) {
                this.score += left * 1000;
                this.texts.add(SX, SY - 60, `+${left * 1000} KUŞ BONUSU!`, { color: '#FFD700', size: 26, life: 1.5 });
            }
            this.updateHud();
            const s3 = this.L.star3, stars = this.score >= s3 ? 3 : this.score >= s3 * 0.65 ? 2 : 1;
            const i = this.idx, n = i + 1;
            this.prog.stars[n] = Math.max(this.prog.stars[n] || 0, stars);
            this.prog.best[n] = Math.max(this.prog.best[n] || 0, this.score);
            this.prog.unlocked = Math.max(this.prog.unlocked, Math.min(LEVELS.length, i + 2));
            this.save();
            BG.sfx('win');
            this.after(1.3, () => this.panel({
                badge: 'TEBRİKLER',
                title: 'Bölüm Tamamlandı!',
                subtitle: this.L.name,
                stars,
                stats: [{ label: 'Skor', value: BG.fmt(this.score), hl: true }, { label: 'Rekor', value: BG.fmt(this.prog.best[n]) }],
                buttons: [
                    i + 1 < LEVELS.length ? { label: 'Sonraki Bölüm', icon: 'next', kind: 'primary', action: () => this.loadLevel(i + 1) } : { label: 'Bölümler', icon: 'map', kind: 'primary', action: () => this.showLevels() },
                    { label: 'Tekrar Oyna', icon: 'restart', kind: 'secondary', action: () => this.loadLevel(i) },
                    { label: 'Bölümler', icon: 'map', kind: 'ghost', action: () => this.showLevels() },
                ],
            }));
        }
        lose() {
            if (this.state !== 'play') return;
            this.state = 'lost';
            BG.sfx('lose');
            this.after(0.6, () => this.panel({
                title: 'Başarısız Oldun!',
                subtitle: `Kalan domuz: ${this.countPigs()}`,
                buttons: [
                    { label: 'Tekrar Dene', icon: 'restart', kind: 'primary', action: () => this.loadLevel(this.idx) },
                    { label: 'Bölümler', icon: 'map', kind: 'ghost', action: () => this.showLevels() },
                ],
            }));
        }

        // ------------------------------------------------------------ güncelleme
        update(dt) {
            if (this.state === 'menu') return;
            if (this.banner) { this.banner.t += dt; if (this.banner.t > 2) this.banner = null; }
            for (let i = this.fx.length - 1; i >= 0; i--) { this.fx[i].t += dt; if (this.fx[i].t > 0.45) this.fx.splice(i, 1); }
            if (this.grace > 0) this.grace -= dt;
            this.acc += dt * 1000;
            let n = 0;
            while (this.acc >= STEP && n < 4) { Engine.update(this.engine, STEP); this.acc -= STEP; n++; }
            if (n === 4) this.acc = 0;
            const world = this.engine.world;
            // dünya dışına düşenler (domuz da sayılır)
            for (const b of Composite.allBodies(world)) {
                if (b.isStatic) continue;
                if (b.position.y > H + 150 || b.position.x < Math.min(0, this.vx0) - 120 || b.position.x > Math.max(W, this.vx1) + 120) {
                    if ((b.kind === 'pig' || b.kind === 'tnt' || b.kind === 'block') && !b.dead) { b.dead = true; this.kill(b); }
                    else Composite.remove(world, b);
                }
            }
            if (this.state !== 'play') return;
            const b = this.bird;
            if (this.fired && b) {
                this.flyT += dt;
                if (!b.hitSomething && Composite.get(world, b.id, 'body')) {
                    const last = this.trail[this.trail.length - 1];
                    if (!last || Math.hypot(last.x - b.position.x, last.y - b.position.y) > 18) this.trail.push({ x: b.position.x, y: b.position.y });
                }
                const gone = !Composite.get(world, b.id, 'body') || b.position.x > Math.max(W, this.vx1) + 40 || b.position.x < Math.min(0, this.vx0) - 40;
                const settled = Composite.allBodies(world).every((x) => x.isStatic || x.speed < 0.35);
                if ((gone && this.flyT > 1.2 && settled) || (this.flyT > 2.5 && settled) || this.flyT > 8) this.endTurn();
            }
            if (this.countPigs() === 0) {
                this.winT = (this.winT || 0) + dt;
                if (this.winT > 0.9) { this.winT = 0; this.win(); }
            } else this.winT = 0;
            if (this.endT != null) {
                this.endT -= dt;
                const settled = Composite.allBodies(world).every((x) => x.isStatic || x.speed < 0.35);
                if (this.endT <= 0 && settled) {
                    this.endT = null;
                    if (this.countPigs() === 0) this.win(); else this.lose();
                }
            }
        }

        // ------------------------------------------------------------ çizim
        paintBg(c) {
            const T = THEMES[this.L.theme];
            c.save();
            c.translate(this.ox, this.oy);
            c.scale(this.s, this.s);
            const x0 = this.vx0 - 2, x1 = this.vx1 + 2, y0 = this.vy0 - 2, vw = x1 - x0;
            const g = c.createLinearGradient(0, y0, 0, H);
            g.addColorStop(0, T.sky[0]);
            g.addColorStop(1, T.sky[1]);
            c.fillStyle = g;
            c.fillRect(x0, y0, vw, H - y0);
            if (this.L.theme === 'night' || this.L.theme === 'snow') {
                c.fillStyle = 'rgba(255,255,255,0.8)';
                for (let i = 0; i < 80; i++) c.fillRect(x0 + ((i * 173) % vw), y0 + ((i * 97) % (300 - y0)), 2, 2);
            } else {
                c.fillStyle = 'rgba(255,255,255,0.7)';
                for (const [x, y, s] of [[-60, 130, 0.8], [160, 90, 1], [520, 60, 1.3], [880, 110, 0.9], [1180, 70, 1.1]]) {
                    for (const [dx, dy, r] of [[0, 0, 26], [28, -10, 32], [58, 0, 24]]) { c.beginPath(); c.arc(x + dx * s, y + dy * s, r * s, 0, Math.PI * 2); c.fill(); }
                }
            }
            c.fillStyle = T.hills[1];
            c.beginPath(); c.arc(-120, H, 240, Math.PI, 0); c.fill();
            c.beginPath(); c.arc(1300, H, 260, Math.PI, 0); c.fill();
            c.fillStyle = T.hills[0];
            c.beginPath(); c.arc(280, H, 280, Math.PI, 0); c.fill();
            c.fillStyle = T.hills[1];
            c.beginPath(); c.arc(820, H, 360, Math.PI, 0); c.fill();
            // zemin
            c.fillStyle = T.soil;
            c.fillRect(x0, GY, vw, H - GY + 2);
            c.fillStyle = T.grass;
            c.fillRect(x0, GY, vw, 14);
            // sapanın arka kolu
            c.strokeStyle = '#5D4037';
            c.lineWidth = 11;
            c.lineCap = 'round';
            c.beginPath(); c.moveTo(SX, GY); c.lineTo(SX, SY + 25); c.lineTo(SX + 15, SY - 12); c.stroke();
            c.restore();
        }
        render(ctx) {
            if (!this.L) {
                ctx.fillStyle = '#0B0F18';
                ctx.fillRect(0, 0, this.w, this.h);
                return;
            }
            this.drawLayer(ctx, 'bg', (c) => this.paintBg(c));
            ctx.save();
            ctx.translate(this.ox, this.oy);
            ctx.scale(this.s, this.s);
            // izler
            ctx.fillStyle = 'rgba(255,255,255,0.3)';
            for (const p of this.prevTrail) { ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill(); }
            ctx.fillStyle = 'rgba(255,255,255,0.75)';
            for (const p of this.trail) { ctx.beginPath(); ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2); ctx.fill(); }
            const onSling = this.bird && !this.fired;
            if (onSling) {
                ctx.strokeStyle = '#3E2723';
                ctx.lineWidth = 6;
                ctx.beginPath(); ctx.moveTo(SX + 12, SY - 10); ctx.lineTo(this.bird.position.x, this.bird.position.y); ctx.stroke();
                if (this.drag) this.drawTrajectory(ctx);
            }
            for (const b of Composite.allBodies(this.engine.world)) {
                if (b.label === 'ground' || b.label === 'wall') continue;
                ctx.save();
                ctx.translate(b.position.x, b.position.y);
                ctx.rotate(b.angle);
                if (b.kind === 'block') this.drawBlock(ctx, b);
                else if (b.kind === 'tnt') this.drawTnt(ctx);
                else if (b.kind === 'gold') this.drawGold(ctx);
                else if (b.kind === 'rock') this.drawRock(ctx, b);
                else if (b.kind === 'eggBomb') { ctx.fillStyle = '#fff'; ctx.strokeStyle = '#bbb'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, 0, 12, 15, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
                else if (b.kind === 'pig') this.drawPig(ctx, b);
                else if (b.kind === 'bird') this.drawBird(ctx, b);
                ctx.restore();
                if (b.kind === 'pig' && b.pigType === 'king') {
                    ctx.fillStyle = 'rgba(0,0,0,0.6)';
                    ctx.fillRect(b.position.x - 30, b.position.y - b.r - 26, 60, 8);
                    ctx.fillStyle = '#76FF03';
                    ctx.fillRect(b.position.x - 30, b.position.y - b.r - 26, Math.max(0, (b.hp / b.maxHp) * 60), 8);
                }
            }
            // sapanın ön kolu
            if (onSling) {
                ctx.strokeStyle = '#3E2723';
                ctx.lineWidth = 6;
                ctx.beginPath(); ctx.moveTo(SX - 12, SY - 10); ctx.lineTo(this.bird.position.x, this.bird.position.y); ctx.stroke();
            }
            ctx.strokeStyle = '#6D4C41';
            ctx.lineWidth = 11;
            ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(SX, SY + 25); ctx.lineTo(SX - 15, SY - 12); ctx.stroke();
            if (onSling && !this.drag) {
                ctx.font = '700 18px Fredoka, sans-serif';
                ctx.textAlign = 'center';
                ctx.fillStyle = `rgba(255,255,255,${0.6 + Math.sin(this.time * 4) * 0.3})`;
                ctx.fillText('Kuşu geri çek ve bırak', SX, SY - 60);
            }
            // patlama halkaları
            for (const f of this.fx) {
                const k = f.t / 0.45;
                ctx.globalAlpha = 1 - k;
                if (f.ring) {
                    ctx.strokeStyle = '#FFFFFF';
                    ctx.lineWidth = 6 * (1 - k);
                    ctx.beginPath(); ctx.arc(f.x, f.y, f.r * BG.ease.outCubic(k), 0, Math.PI * 2); ctx.stroke();
                } else {
                    const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r * (0.4 + k * 0.6));
                    g.addColorStop(0, 'rgba(255,255,220,0.95)');
                    g.addColorStop(0.4, 'rgba(255,140,40,0.75)');
                    g.addColorStop(1, 'rgba(255,60,20,0)');
                    ctx.fillStyle = g;
                    ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
                }
                ctx.globalAlpha = 1;
            }
            this.particles.draw(ctx);
            this.texts.draw(ctx);
            if (this.banner) {
                const k = this.banner.t;
                ctx.globalAlpha = k > 1.5 ? 1 - (k - 1.5) / 0.5 : 1;
                ctx.font = '700 40px Fredoka, sans-serif';
                ctx.textAlign = 'center';
                ctx.lineWidth = 8;
                ctx.lineJoin = 'round';
                ctx.strokeStyle = 'rgba(40,20,0,0.7)';
                ctx.strokeText(this.banner.text, W / 2, 170);
                ctx.fillStyle = '#FFCA28';
                ctx.fillText(this.banner.text, W / 2, 170);
                ctx.globalAlpha = 1;
            }
            ctx.restore();
        }
        drawTrajectory(ctx) {
            const pull = Vector.sub({ x: SX, y: SY }, this.bird.position);
            if (Vector.magnitude(pull) < 20) return;
            let x = this.bird.position.x, y = this.bird.position.y, vx = pull.x * LAUNCH, vy = pull.y * LAUNCH;
            ctx.fillStyle = 'rgba(255,255,255,0.85)';
            for (let i = 1; i <= 54; i++) {
                vx *= 0.99;
                vy = vy * 0.99 + G_STEP;
                x += vx;
                y += vy;
                if (y > GY) break;
                if (i % 4 === 0) { ctx.beginPath(); ctx.arc(x, y, Math.max(2, 6 - i * 0.07), 0, Math.PI * 2); ctx.fill(); }
            }
        }
        drawBlock(ctx, b) {
            const w = b.w, h = b.h, dmg = 1 - b.hp / b.maxHp;
            if (b.mat === 'ice') {
                ctx.fillStyle = 'rgba(160,220,255,0.78)';
                ctx.fillRect(-w / 2, -h / 2, w, h);
                ctx.fillStyle = 'rgba(255,255,255,0.55)';
                ctx.fillRect(-w / 2 + 3, -h / 2 + 3, Math.max(2, w * 0.2), h - 6);
                ctx.strokeStyle = '#29B6F6';
            } else if (b.mat === 'stone') {
                ctx.fillStyle = '#9E9E9E';
                ctx.fillRect(-w / 2, -h / 2, w, h);
                ctx.fillStyle = 'rgba(0,0,0,0.12)';
                for (let i = 0; i < 4; i++) ctx.fillRect(-w / 2 + ((b.seed * 97 + i * 31) % 1) * w * 0.7, -h / 2 + ((b.seed * 53 + i * 0.27) % 1) * h * 0.7, w * 0.22, h * 0.18);
                ctx.strokeStyle = '#616161';
            } else {
                ctx.fillStyle = '#D49A59';
                ctx.fillRect(-w / 2, -h / 2, w, h);
                ctx.strokeStyle = 'rgba(120,70,30,0.45)';
                ctx.lineWidth = 1;
                const vertical = h > w;
                for (let i = 1; i < 3; i++) {
                    ctx.beginPath();
                    if (vertical) { ctx.moveTo(-w / 2 + (w * i) / 3, -h / 2 + 3); ctx.lineTo(-w / 2 + (w * i) / 3, h / 2 - 3); }
                    else { ctx.moveTo(-w / 2 + 3, -h / 2 + (h * i) / 3); ctx.lineTo(w / 2 - 3, -h / 2 + (h * i) / 3); }
                    ctx.stroke();
                }
                ctx.strokeStyle = '#8D5524';
            }
            ctx.lineWidth = 2;
            ctx.strokeRect(-w / 2, -h / 2, w, h);
            if (dmg > 0.3) {
                ctx.strokeStyle = 'rgba(0,0,0,0.5)';
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.moveTo(-w / 4, -h / 3); ctx.lineTo(0, 0); ctx.lineTo(w / 5, -h / 5);
                if (dmg > 0.6) { ctx.moveTo(0, 0); ctx.lineTo(-w / 6, h / 3); ctx.lineTo(w / 4, h / 4); }
                ctx.stroke();
            }
        }
        drawRock(ctx, b) {
            const T = THEMES[this.L.theme], w = b.w, h = b.h;
            ctx.fillStyle = T.soil;
            ctx.fillRect(-w / 2, -h / 2, w, h);
            ctx.fillStyle = 'rgba(0,0,0,0.18)';
            for (let i = 0; i < Math.floor(w * h / 1400); i++) ctx.fillRect(-w / 2 + ((i * 37) % (w - 10)) + 2, -h / 2 + 10 + ((i * 23) % Math.max(1, h - 16)), 8, 5);
            ctx.fillStyle = T.grass;
            ctx.fillRect(-w / 2, -h / 2, w, Math.min(10, h));
            ctx.strokeStyle = 'rgba(0,0,0,0.3)';
            ctx.lineWidth = 2;
            ctx.strokeRect(-w / 2, -h / 2, w, h);
        }
        drawTnt(ctx) {
            ctx.fillStyle = '#D32F2F';
            ctx.fillRect(-19, -19, 38, 38);
            ctx.strokeStyle = '#7F0000';
            ctx.lineWidth = 2;
            ctx.strokeRect(-19, -19, 38, 38);
            ctx.fillStyle = '#FFE082';
            ctx.fillRect(-19, -5, 38, 10);
            ctx.fillStyle = '#B71C1C';
            ctx.font = '700 11px Fredoka, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('TNT', 0, 1);
        }
        drawGold(ctx) {
            const g = ctx.createRadialGradient(-4, -6, 2, 0, 0, 16);
            g.addColorStop(0, '#FFF59D');
            g.addColorStop(1, '#FFB300');
            ctx.fillStyle = g;
            ctx.strokeStyle = '#FF8F00';
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.ellipse(0, Math.sin(this.time * 3) * 3, 12, 16, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
        drawPig(ctx, b) {
            const r = b.r, hurt = b.hp < b.maxHp * 0.5;
            const g = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.2, 0, 0, r);
            g.addColorStop(0, '#B5E655');
            g.addColorStop(1, '#6BA32E');
            ctx.fillStyle = g;
            ctx.strokeStyle = '#33691E';
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            if (b.pigType === 'helmet') {
                ctx.fillStyle = '#90A4AE';
                ctx.strokeStyle = '#37474F';
                ctx.beginPath(); ctx.arc(0, -2, r * 1.05, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
            } else if (b.pigType === 'king') {
                ctx.fillStyle = '#FFD700';
                ctx.strokeStyle = '#FF8F00';
                ctx.beginPath();
                ctx.moveTo(-16, -r + 4); ctx.lineTo(-16, -r - 14); ctx.lineTo(-6, -r - 5); ctx.lineTo(0, -r - 16); ctx.lineTo(6, -r - 5); ctx.lineTo(16, -r - 14); ctx.lineTo(16, -r + 4);
                ctx.closePath(); ctx.fill(); ctx.stroke();
            }
            ctx.fillStyle = '#9CCC65';
            ctx.beginPath(); ctx.ellipse(0, r * 0.15, r * 0.42, r * 0.3, 0, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#1B5E20';
            ctx.beginPath(); ctx.arc(-r * 0.15, r * 0.15, r * 0.1, 0, Math.PI * 2); ctx.arc(r * 0.15, r * 0.15, r * 0.1, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#fff';
            ctx.beginPath(); ctx.arc(-r * 0.42, -r * 0.18, r * 0.2, 0, Math.PI * 2); ctx.arc(r * 0.42, -r * 0.18, r * 0.2, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = hurt ? '#5E35B1' : '#000';
            ctx.beginPath(); ctx.arc(-r * 0.42, -r * 0.18, r * 0.09, 0, Math.PI * 2); ctx.arc(r * 0.42, -r * 0.18, r * 0.09, 0, Math.PI * 2); ctx.fill();
            if (hurt) {
                ctx.strokeStyle = 'rgba(80,40,0,0.5)';
                ctx.lineWidth = 1.5;
                ctx.beginPath(); ctx.moveTo(r * 0.2, -r * 0.6); ctx.lineTo(r * 0.5, -r * 0.45); ctx.stroke();
            }
        }
        drawBird(ctx, b) {
            const def = BIRDS[b.birdType], r = b.r, t = b.birdType;
            ctx.fillStyle = def.fill;
            ctx.strokeStyle = def.dark;
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            if (t === 'yellow') { ctx.moveTo(-r, r * 0.8); ctx.lineTo(r * 1.05, r * 0.15); ctx.lineTo(-r * 0.55, -r); ctx.closePath(); }
            else if (t === 'white') ctx.ellipse(0, 0, r * 0.9, r * 1.08, 0, 0, Math.PI * 2);
            else ctx.arc(0, 0, r, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            if (t === 'red' || t === 'big') {
                ctx.fillStyle = '#F5DEB3';
                ctx.beginPath(); ctx.ellipse(0, r * 0.5, r * 0.55, r * 0.35, 0, 0, Math.PI); ctx.fill();
                ctx.fillStyle = def.fill;
                ctx.beginPath(); ctx.moveTo(-r * 0.2, -r * 0.9); ctx.lineTo(0, -r * 1.35); ctx.lineTo(r * 0.15, -r * 0.92); ctx.fill();
            }
            if (t === 'black') {
                ctx.strokeStyle = '#FF9800';
                ctx.lineWidth = 3;
                ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(4, -r - 8); ctx.stroke();
                ctx.fillStyle = '#FFEB3B';
                ctx.beginPath(); ctx.arc(4, -r - 9, 3 + Math.sin(this.time * 20), 0, Math.PI * 2); ctx.fill();
            }
            // gözler, kaşlar, gaga
            const ey = t === 'yellow' ? -r * 0.1 : -r * 0.18;
            ctx.fillStyle = '#fff';
            ctx.beginPath(); ctx.arc(r * 0.28, ey, r * 0.24, 0, Math.PI * 2); ctx.arc(-r * 0.14, ey, r * 0.24, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#000';
            ctx.beginPath(); ctx.arc(r * 0.33, ey, r * 0.11, 0, Math.PI * 2); ctx.arc(-r * 0.09, ey, r * 0.11, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#000';
            ctx.lineWidth = Math.max(2, r * 0.13);
            ctx.beginPath(); ctx.moveTo(-r * 0.5, ey - r * 0.3); ctx.lineTo(r * 0.05, ey - r * 0.12); ctx.moveTo(r * 0.6, ey - r * 0.3); ctx.lineTo(r * 0.05, ey - r * 0.12); ctx.stroke();
            ctx.fillStyle = '#FFB300';
            ctx.beginPath(); ctx.moveTo(r * 0.38, ey + r * 0.2); ctx.lineTo(r * 0.98, ey + r * 0.36); ctx.lineTo(r * 0.38, ey + r * 0.55); ctx.closePath(); ctx.fill();
        }
        canPause() {
            return this.state === 'play';
        }
    }

    BG.register('birds', AngryBirds);
    AngryBirds.LEVELS = LEVELS;
})();
