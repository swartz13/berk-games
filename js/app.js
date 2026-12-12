/**
 * Berk Games — ana ekran, oyun başlatıcı ve ayarlar.
 */
(function () {
    'use strict';

    // ---------------------------------------------------------------- oyun kartı çizimleri (SVG)
    const blk = (x, y, s, c) => `<rect x="${x}" y="${y}" width="${s}" height="${s}" rx="${s * 0.22}" fill="${c}"/><rect x="${x + s * 0.15}" y="${y + s * 0.12}" width="${s * 0.7}" height="${s * 0.22}" rx="${s * 0.1}" fill="#fff" opacity=".45"/><rect x="${x}" y="${y + s * 0.78}" width="${s}" height="${s * 0.22}" rx="${s * 0.1}" fill="#000" opacity=".15"/>`;
    const okt = (x, y, n, c, r = 0) => `<g transform="rotate(${r} ${x + 12} ${y + 17})"><rect x="${x}" y="${y + 3}" width="24" height="34" rx="5" fill="#000" opacity=".25"/><rect x="${x}" y="${y}" width="24" height="34" rx="5" fill="#FFFDF6"/><text x="${x + 12}" y="${y + 22}" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="17" fill="${c}">${n}</text><circle cx="${x + 12}" cy="${y + 28}" r="2.2" fill="${c}"/></g>`;
    const ball = (x, y, c, r = 7) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/><circle cx="${x - r * 0.3}" cy="${y - r * 0.35}" r="${r * 0.3}" fill="#fff" opacity=".7"/>`;
    const ART2 = {
        okey: `<svg viewBox="0 0 100 100">${okt(10, 30, 7, '#E53935', -12)}${okt(32, 22, 8, '#E53935', -4)}${okt(54, 22, 9, '#E53935', 4)}${okt(74, 30, '★', '#F2A100', 12)}</svg>`,
        chess: `<svg viewBox="0 0 100 100"><rect x="14" y="58" width="72" height="30" rx="4" fill="#F0D9B5"/><rect x="14" y="58" width="18" height="15" fill="#B58863"/><rect x="50" y="58" width="18" height="15" fill="#B58863"/><rect x="32" y="73" width="18" height="15" fill="#B58863"/><rect x="68" y="73" width="18" height="15" fill="#B58863"/><path d="M34 70 l2-16 c-8-2-10-12-2-18 l10-12 2-6 4 6 c10 4 12 16 10 30 l-2 16z" fill="#FBF7EE" stroke="#3A3A44" stroke-width="2.5"/><circle cx="46" cy="32" r="2" fill="#3A3A44"/><path d="M62 70 c-4-10 0-16 6-20 c-6-4-4-12 2-12 c6 0 8 8 2 12 c6 4 10 10 6 20z" fill="#2A2A33" stroke="#E8E3D6" stroke-width="2"/></svg>`,
        dama: `<svg viewBox="0 0 100 100"><rect x="10" y="40" width="80" height="48" rx="6" fill="#E9C38E"/><g fill="#B97A45"><rect x="10" y="40" width="20" height="16"/><rect x="50" y="40" width="20" height="16"/><rect x="30" y="56" width="20" height="16"/><rect x="70" y="56" width="20" height="16"/><rect x="10" y="72" width="20" height="16"/><rect x="50" y="72" width="20" height="16"/></g>${ball(40, 50, '#222', 9)}${ball(60, 34, '#FFFDF6', 11)}${ball(60, 30, '#FFFDF6', 11)}<path d="M53 24 l3 5 4-6 4 6 3-5 v8 h-14z" fill="#FFC21A"/></svg>`,
        word: `<svg viewBox="0 0 100 100"><circle cx="54" cy="58" r="34" fill="#fff" opacity=".92"/><path d="M40 40 L68 46 L50 76" fill="none" stroke="#FF8A3D" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>${['K:40:40', 'E:68:46', 'L:50:76', 'İ:30:66', 'M:76:72'].map((x) => { const [l, a, b] = x.split(':'); return `<circle cx="${a}" cy="${b}" r="11" fill="${l === 'İ' || l === 'M' ? 'none' : '#FF8A3D'}"/><text x="${a}" y="${+b + 6}" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="16" fill="${l === 'İ' || l === 'M' ? '#E2563A' : '#fff'}">${l}</text>`; }).join('')}</svg>`,
        ballsort: `<svg viewBox="0 0 100 100">${[22, 50, 78].map((x, i) => `<rect x="${x - 11}" y="20" width="22" height="70" rx="11" fill="#fff" opacity=".2" stroke="#fff" stroke-opacity=".6" stroke-width="2"/>` + [0, 1, 2].map((k) => ball(x, 78 - k * 18, ['#FF3B5C', '#FFD23F', '#34C94A', '#2D96FF'][(i + k * 2) % 4], 8)).join('')).join('')}</svg>`,
        mahjong: `<svg viewBox="0 0 100 100"><g transform="rotate(-8 40 55)"><rect x="18" y="30" width="34" height="46" rx="6" fill="#1F8A70"/><rect x="15" y="27" width="34" height="46" rx="6" fill="#FFFDF5"/><text x="32" y="50" text-anchor="middle" font-size="16" font-weight="700" fill="#1A237E">五</text><text x="32" y="67" text-anchor="middle" font-size="15" font-weight="700" fill="#C62828">萬</text></g><g transform="rotate(8 66 50)"><rect x="52" y="24" width="34" height="46" rx="6" fill="#1F8A70"/><rect x="49" y="21" width="34" height="46" rx="6" fill="#FFFDF5"/>${ball(66, 36, '#1E88E5', 5)}${ball(66, 55, '#D32F2F', 5)}</g></svg>`,
        sudoku: `<svg viewBox="0 0 100 100"><rect x="18" y="18" width="66" height="66" rx="8" fill="#F7F8FF"/><path d="M40 18v66M62 18v66M18 40h66M18 62h66" stroke="#2B356E" stroke-width="3"/>${[['5', 29, 35], ['3', 51, 57], ['9', 73, 35], ['1', 29, 79], ['7', 73, 79]].map(([n, x, y]) => `<text x="${x}" y="${y}" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="16" fill="${n === '3' ? '#3A5BFF' : '#1C2559'}">${n}</text>`).join('')}</svg>`,
        mines: `<svg viewBox="0 0 100 100"><rect x="14" y="30" width="72" height="56" rx="6" fill="#A9D751"/><rect x="14" y="58" width="36" height="28" fill="#E5C29F"/><text x="32" y="78" text-anchor="middle" font-family="Fredoka" font-weight="700" font-size="16" fill="#1976D2">1</text><circle cx="67" cy="62" r="11" fill="#222"/><path d="M67 46v32M51 62h32M56 51l22 22M78 51l-22 22" stroke="#222" stroke-width="3"/><circle cx="63" cy="58" r="3" fill="#fff" opacity=".7"/><rect x="33" y="14" width="3" height="28" fill="#5A3A1A"/><path d="M36 14l18 7-18 7z" fill="#F2392B"/></svg>`,
        bubble: `<svg viewBox="0 0 100 100">${ball(26, 24, '#FF3B5C', 11)}${ball(50, 24, '#2D96FF', 11)}${ball(74, 24, '#FFD23F', 11)}${ball(38, 44, '#34C94A', 11)}${ball(62, 44, '#FF3B5C', 11)}<path d="M50 88 L44 58" stroke="#fff" stroke-width="2.5" stroke-dasharray="3 4"/>${ball(50, 86, '#2D96FF', 10)}</svg>`,
        helix: `<svg viewBox="0 0 100 100"><rect x="44" y="6" width="12" height="90" fill="#fff"/>${[30, 58, 86].map((y, i) => `<path d="M14 ${y} a36 11 0 0 0 72 0 a36 11 0 0 0 -${i === 1 ? 30 : 72} 0" fill="#fff" opacity=".2"/><path d="M14 ${y} a36 11 0 0 0 ${i === 1 ? 50 : 72} ${i === 1 ? 10 : 0}" fill="none" stroke="${i === 2 ? '#FFD23F' : '#2E86DE'}" stroke-width="7" stroke-linecap="round"/>`).join('')}${ball(50, 44, '#FF4757', 8)}</svg>`,
        stack: `<svg viewBox="0 0 100 100">${[0, 1, 2, 3].map((i) => { const y = 78 - i * 14, h = 200 + i * 25; return `<path d="M50 ${y - 14} l30 12 -30 12 -30 -12z" fill="hsl(${h},70%,64%)"/><path d="M20 ${y - 2} l30 12 v10 l-30 -12z" fill="hsl(${h},62%,48%)"/><path d="M80 ${y - 2} l-30 12 v10 l30 -12z" fill="hsl(${h},62%,38%)"/>`; }).join('')}</svg>`,
    };
    const ART = {
        block: `<svg viewBox="0 0 100 100">${blk(14, 16, 22, '#FFD23F')}${blk(38, 16, 22, '#FFD23F')}${blk(38, 40, 22, '#FF4F8B')}${blk(62, 40, 22, '#7CFF8A')}${blk(62, 64, 22, '#7CFF8A')}${blk(38, 64, 22, '#fff')}</svg>`,
        tetris: `<svg viewBox="0 0 100 100">${blk(30, 8, 20, '#FFB648')}${blk(30, 29, 20, '#FFB648')}${blk(51, 29, 20, '#FFB648')}${blk(9, 55, 20, '#3DE3FF')}${blk(30, 55, 20, '#3DE3FF')}${blk(51, 55, 20, '#FF4F8B')}${blk(72, 55, 20, '#FF4F8B')}${blk(51, 76, 20, '#9BFF6B')}${blk(72, 76, 20, '#FF4F8B')}</svg>`,
        snake: `<svg viewBox="0 0 100 100"><path d="M14 80 C14 55 40 62 46 46 S70 20 84 30" fill="none" stroke="#0B6B4A" stroke-width="17" stroke-linecap="round" opacity=".35" transform="translate(2 4)"/><path d="M14 80 C14 55 40 62 46 46 S70 20 84 30" fill="none" stroke="#B8FFDA" stroke-width="15" stroke-linecap="round"/><path d="M14 80 C14 55 40 62 46 46 S70 20 84 30" fill="none" stroke="#3BE09A" stroke-width="8" stroke-linecap="round" stroke-dasharray="2 9"/><circle cx="84" cy="30" r="11" fill="#B8FFDA"/><circle cx="88" cy="26" r="3" fill="#0B3B2A"/><circle cx="80" cy="25" r="3" fill="#0B3B2A"/><circle cx="30" cy="22" r="9" fill="#FF3B5C"/><path d="M30 13c2-4 6-5 8-4" stroke="#2E8B3A" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="27" cy="19" r="2.5" fill="#fff" opacity=".7"/></svg>`,
        shooter: `<svg viewBox="0 0 100 100"><circle cx="16" cy="20" r="2" fill="#fff"/><circle cx="84" cy="14" r="1.6" fill="#fff"/><circle cx="76" cy="60" r="2" fill="#fff" opacity=".8"/><circle cx="12" cy="66" r="1.4" fill="#fff"/><path d="M50 84 l-8 14 h16z" fill="#FFB648"/><path d="M50 88 l-4 9 h8z" fill="#FFF3B0"/><path d="M50 10 C62 24 64 50 62 72 H38 C36 50 38 24 50 10z" fill="#EAF2FF"/><path d="M38 52 L18 76 L38 72z M62 52 L82 76 L62 72z" fill="#FF4F8B"/><circle cx="50" cy="40" r="9" fill="#3DE3FF" stroke="#1B4F9C" stroke-width="3"/><rect x="44" y="72" width="12" height="10" rx="3" fill="#8DA4C8"/></svg>`,
        fruit: `<svg viewBox="0 0 100 100"><path d="M12 62 A40 40 0 0 0 88 62 Z" fill="#2E9E45"/><path d="M17 62 A35 35 0 0 0 83 62 Z" fill="#EFFFD8"/><path d="M21 62 A31 31 0 0 0 79 62 Z" fill="#FF3B5C"/><g fill="#2A0A10"><ellipse cx="38" cy="72" rx="2" ry="3.4"/><ellipse cx="50" cy="78" rx="2" ry="3.4"/><ellipse cx="62" cy="72" rx="2" ry="3.4"/><ellipse cx="45" cy="68" rx="1.8" ry="3"/><ellipse cx="56" cy="68" rx="1.8" ry="3"/></g><path d="M8 40 L92 18" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="M8 40 L92 18" stroke="#BFF6FF" stroke-width="11" stroke-linecap="round" opacity=".35"/></svg>`,
        birds: `<svg viewBox="0 0 100 100"><path d="M0 84h100v16H0z" fill="#5D8F2E"/><rect x="62" y="40" width="7" height="44" fill="#D49A59" stroke="#8D5524" stroke-width="1.5"/><rect x="86" y="40" width="7" height="44" fill="#D49A59" stroke="#8D5524" stroke-width="1.5"/><rect x="58" y="33" width="38" height="8" fill="#9E9E9E" stroke="#616161" stroke-width="1.5"/><circle cx="77" cy="74" r="10" fill="#8BC34A" stroke="#33691E" stroke-width="2"/><circle cx="73" cy="71" r="2.4" fill="#fff"/><circle cx="81" cy="71" r="2.4" fill="#fff"/><ellipse cx="77" cy="77" rx="4" ry="3" fill="#AED581"/><circle cx="36" cy="46" r="22" fill="#E53935" stroke="#9F1B1B" stroke-width="3"/><path d="M30 25l5-8 4 9z" fill="#E53935"/><ellipse cx="36" cy="58" rx="12" ry="6" fill="#F5DEB3"/><circle cx="41" cy="42" r="6" fill="#fff"/><circle cx="31" cy="42" r="6" fill="#fff"/><circle cx="43" cy="42" r="2.6"/><circle cx="33" cy="42" r="2.6"/><path d="M24 33l12 5M50 33l-12 5" stroke="#000" stroke-width="3.5" stroke-linecap="round"/><path d="M42 48l13 3-13 5z" fill="#FFB300"/></svg>`,
        rubik: (() => {
            const P = (o, u, v, i, j, k) => { const a = (t, s) => [o[0] + u[0] * t + v[0] * s, o[1] + u[1] * t + v[1] * s]; const c = (i + 0.5) / 3, d = (j + 0.5) / 3, e = k / 6; return [a(c - e, d - e), a(c + e, d - e), a(c + e, d + e), a(c - e, d + e)].map((p) => p.join(',')).join(' '); };
            const face = (o, u, v, cols) => cols.map((col, n) => `<polygon points="${P(o, u, v, n % 3, Math.floor(n / 3), 0.86)}" fill="${col}"/>`).join('');
            const W = '#F4F4F4', Y = '#FFD21F', R = '#E8262E', O = '#FF8A1C', G = '#1DB954', B = '#1E6FE8';
            return `<svg viewBox="0 0 100 100"><polygon points="50,8 88,28 88,72 50,94 12,72 12,28" fill="#16161C"/>` +
                face([50, 10], [36, 18], [-36, 18], [W, R, W, G, W, W, Y, W, B]) +
                face([14, 29], [36, 18], [0, 43], [G, G, O, G, R, G, Y, G, G]) +
                face([50, 47], [36, -18], [0, 43], [R, B, R, R, R, W, O, R, R]) + '</svg>';
        })(),
        bees: `<svg viewBox="0 0 100 100"><path d="M0 62h30c0 0 2 30 20 30s20-30 20-30h30v38H0z" fill="#B97A3E"/><path d="M0 62h30M70 62h30" stroke="#5DBB3F" stroke-width="6"/><path d="M22 52c6-26 50-26 56 0" fill="none" stroke="#26221F" stroke-width="5" stroke-linecap="round"/><circle cx="50" cy="76" r="13" fill="#F2C38B" stroke="#7A4A1E" stroke-width="2"/><ellipse cx="39" cy="74" rx="4" ry="8" fill="#8B5A2B"/><ellipse cx="61" cy="74" rx="4" ry="8" fill="#8B5A2B"/><circle cx="46" cy="74" r="1.8"/><circle cx="54" cy="74" r="1.8"/><ellipse cx="50" cy="80" rx="2.4" ry="1.7"/><g transform="translate(26 22)"><ellipse rx="8" ry="6" fill="#FFC928"/><rect x="-3" y="-6" width="2.4" height="12" fill="#2A2118"/><rect x="1.5" y="-6" width="2.4" height="12" fill="#2A2118"/><ellipse cx="-1" cy="-8" rx="4" ry="3" fill="#fff" opacity=".9"/></g><g transform="translate(74 30) scale(-1 1)"><ellipse rx="8" ry="6" fill="#FFC928"/><rect x="-3" y="-6" width="2.4" height="12" fill="#2A2118"/><rect x="1.5" y="-6" width="2.4" height="12" fill="#2A2118"/><ellipse cx="-1" cy="-8" rx="4" ry="3" fill="#fff" opacity=".9"/></g><g transform="translate(52 12)"><ellipse rx="7" ry="5" fill="#FFC928"/><rect x="-2.5" y="-5" width="2.2" height="10" fill="#2A2118"/><rect x="1.4" y="-5" width="2.2" height="10" fill="#2A2118"/></g></svg>`,
        knife: `<svg viewBox="0 0 100 100"><circle cx="50" cy="42" r="30" fill="#8A4B22"/><circle cx="50" cy="42" r="24" fill="#B5703A"/><circle cx="50" cy="42" r="15" fill="none" stroke="#8A4B22" stroke-width="2.5"/><circle cx="50" cy="42" r="6" fill="#8A4B22"/><g transform="rotate(25 50 42)"><rect x="47" y="70" width="6" height="16" rx="2" fill="#E8EEF6"/><rect x="46" y="86" width="8" height="12" rx="3" fill="#2B2B3A"/></g><g transform="rotate(-140 50 42)"><rect x="47" y="70" width="6" height="16" rx="2" fill="#E8EEF6"/><rect x="46" y="86" width="8" height="12" rx="3" fill="#2B2B3A"/></g><circle cx="74" cy="20" r="7" fill="#FF3B5C"/><path d="M74 13c1-3 4-4 6-3" stroke="#2E8B3A" stroke-width="2.5" fill="none"/></svg>`,
        bricks: `<svg viewBox="0 0 100 100">${[0, 1, 2].map((r) => [0, 1, 2, 3].map((c) => `<rect x="${8 + c * 22 + (r % 2) * 6}" y="${12 + r * 14}" width="19" height="11" rx="3" fill="${['#FF4F8B', '#FFD23F', '#3DE3FF'][r]}"/>`).join('')).join('')}<circle cx="58" cy="66" r="6" fill="#fff"/><path d="M58 66 L40 54" stroke="#fff" stroke-width="2" opacity=".4" stroke-dasharray="3 4"/><rect x="34" y="84" width="40" height="8" rx="4" fill="#fff"/></svg>`,
        flappy: `<svg viewBox="0 0 100 100"><rect x="66" y="-2" width="24" height="38" fill="#5EDB6E"/><rect x="62" y="30" width="32" height="10" rx="2" fill="#4CC45C"/><rect x="66" y="70" width="24" height="34" fill="#5EDB6E"/><rect x="62" y="64" width="32" height="10" rx="2" fill="#4CC45C"/><ellipse cx="36" cy="52" rx="20" ry="16" fill="#FFD23F"/><ellipse cx="28" cy="58" rx="10" ry="6" fill="#FFF2B3"/><circle cx="44" cy="45" r="7" fill="#fff"/><circle cx="46" cy="45" r="3" fill="#222"/><path d="M50 54 h12 a4 4 0 0 1 0 8 h-12z" fill="#FF7A1A"/><ellipse cx="22" cy="48" rx="9" ry="5" fill="#FFB800" transform="rotate(-20 22 48)"/></svg>`,
        hockey: `<svg viewBox="0 0 100 100"><ellipse cx="62" cy="72" rx="20" ry="8" fill="#000" opacity=".25"/><circle cx="62" cy="64" r="20" fill="#FF2D55"/><circle cx="62" cy="64" r="13" fill="#FF6F8E"/><circle cx="62" cy="58" r="8" fill="#FFD0DB"/><ellipse cx="28" cy="36" rx="14" ry="6" fill="#000" opacity=".25"/><ellipse cx="28" cy="30" rx="14" ry="6" fill="#1A1A2E"/><rect x="14" y="26" width="28" height="4" fill="#1A1A2E"/><ellipse cx="28" cy="26" rx="14" ry="6" fill="#2F2F4A"/><path d="M40 34 L52 48" stroke="#fff" stroke-width="2.5" stroke-dasharray="3 4" opacity=".6"/></svg>`,
    };

    const GAMES = [
        // masa oyunları
        { id: 'okey', cat: 'masa', title: 'Okey', sub: '3 rakibe karşı', g: 'linear-gradient(140deg,#2FB36A,#0E6B3E)', sh: 'rgba(30,150,90,.7)' },
        { id: 'chess', cat: 'masa', title: 'Satranç', sub: '3 zorlukta yapay zekâ', g: 'linear-gradient(140deg,#8A6A4A,#3E2A1A)', sh: 'rgba(120,80,40,.7)' },
        { id: 'dama', cat: 'masa', title: 'Dama', sub: 'Türk daması', g: 'linear-gradient(140deg,#E05A4A,#8A1E2A)', sh: 'rgba(200,60,60,.7)' },
        // bulmaca
        { id: 'word', cat: 'bulmaca', title: 'Kelime Avı', sub: 'Harflerden kelime bul', g: 'linear-gradient(140deg,#FFB547,#E0661A)', sh: 'rgba(240,130,40,.7)' },
        { id: 'ballsort', cat: 'bulmaca', title: 'Top Sıralama', sub: 'Renkleri tüplere diz', g: 'linear-gradient(140deg,#5EE0FF,#3A6BFF)', sh: 'rgba(60,140,255,.7)' },
        { id: 'mahjong', cat: 'bulmaca', title: 'Mahjong', sub: 'Eş taşları bul', g: 'linear-gradient(140deg,#2EC2A0,#0F6E6A)', sh: 'rgba(30,160,140,.7)' },
        { id: 'sudoku', cat: 'bulmaca', title: 'Sudoku', sub: 'Kolaydan zora', g: 'linear-gradient(140deg,#7C9CFF,#3A4BC9)', sh: 'rgba(80,100,230,.7)' },
        { id: 'rubik', cat: 'bulmaca', title: 'Rubik Küp', sub: '3D · 2x2, 3x3, 4x4', g: 'linear-gradient(140deg,#5B6CFF,#1C1E5E)', sh: 'rgba(70,80,230,.7)' },
        { id: 'block', cat: 'bulmaca', title: 'Blok Bulmaca', sub: 'Blokları yerleştir', g: 'linear-gradient(140deg,#28C3FF,#3D5BFF)', sh: 'rgba(40,120,255,.7)' },
        { id: 'tetris', cat: 'bulmaca', title: 'Tetris', sub: 'Tut, döndür, patlat', g: 'linear-gradient(140deg,#8B5CFF,#4B2BD6)', sh: 'rgba(100,60,240,.7)' },
        { id: 'mines', cat: 'bulmaca', title: 'Mayın Tarlası', sub: 'Mayınlara basma', g: 'linear-gradient(140deg,#8BCB4A,#3E7A22)', sh: 'rgba(100,170,60,.7)' },
        // arcade
        { id: 'birds', cat: 'arcade', title: 'Kızgın Kuşlar', sub: '150 bölüm, özel güçler', g: 'linear-gradient(140deg,#FF5A3C,#B3121F)', sh: 'rgba(220,50,40,.7)' },
        { id: 'bees', cat: 'bulmaca', title: 'Arı Kalkanı', sub: '130 bölüm · çiz, köpeği koru', g: 'linear-gradient(140deg,#FFCF4A,#F08A1C)', sh: 'rgba(240,160,30,.7)' },
        { id: 'bubble', cat: 'arcade', title: 'Balon Patlat', sub: 'Nişan al, eşleştir', g: 'linear-gradient(140deg,#FF6FB5,#8B3DFF)', sh: 'rgba(200,70,220,.7)' },
        { id: 'helix', cat: 'arcade', title: 'Helix Zıpla', sub: 'Kuleden aşağı in', g: 'linear-gradient(140deg,#FF8A3D,#E0245E)', sh: 'rgba(240,80,80,.7)' },
        { id: 'stack', cat: 'arcade', title: 'Kule Yap', sub: 'Blokları üst üste diz', g: 'linear-gradient(140deg,#4DD0E1,#7E57C2)', sh: 'rgba(100,140,220,.7)' },
        { id: 'fruit', cat: 'arcade', title: 'Meyve Ninja', sub: 'Kılıcınla dilimle', g: 'linear-gradient(140deg,#FF5E7E,#D6246E)', sh: 'rgba(230,40,110,.7)' },
        { id: 'snake', cat: 'arcade', title: 'Yılan', sub: 'Büyü, çarpma', g: 'linear-gradient(140deg,#1EDB95,#0B8F86)', sh: 'rgba(20,180,140,.7)' },
        { id: 'shooter', cat: 'arcade', title: 'Galaksi Savaşı', sub: 'Dalgalar ve boss\'lar', g: 'linear-gradient(140deg,#3A3FD8,#1A1550)', sh: 'rgba(60,60,220,.7)' },
        { id: 'knife', cat: 'arcade', title: 'Bıçak Atma', sub: 'Kütüğü parçala', g: 'linear-gradient(140deg,#FFA45C,#D9472B)', sh: 'rgba(230,90,40,.7)' },
        { id: 'bricks', cat: 'arcade', title: 'Tuğla Kırıcı', sub: '40 bölüm, güçler', g: 'linear-gradient(140deg,#14C9B8,#1C6FD1)', sh: 'rgba(20,150,200,.7)' },
        { id: 'flappy', cat: 'arcade', title: 'Flappy Kuş', sub: 'Borulardan geç', g: 'linear-gradient(140deg,#52C8FF,#2A7BE0)', sh: 'rgba(40,140,230,.7)' },
        { id: 'hockey', cat: 'arcade', title: 'Hava Hokeyi', sub: 'Yapay zekayı yen', g: 'linear-gradient(140deg,#FF4F8B,#8E2DE2)', sh: 'rgba(200,50,180,.7)' },
    ];
    const CATS = [['masa', 'Masa Oyunları'], ['bulmaca', 'Bulmaca'], ['arcade', 'Arcade']];
    const ALL = [{ id: 'candy', title: 'Candy Saga' }, ...GAMES];

    // ---------------------------------------------------------------- durum
    let active = null;
    const $ = (s) => document.querySelector(s);
    const home = $('#home'), play = $('#play'), stage = $('#stage');

    function toast(msg) {
        const t = $('#toast');
        t.textContent = msg;
        t.classList.add('show');
        clearTimeout(toast._t);
        toast._t = setTimeout(() => t.classList.remove('show'), 1800);
    }

    function candyStats() {
        const p = BG.store.get('candy', {}) || {};
        let stars = 0;
        for (const k in p.stars || {}) stars += p.stars[k];
        const total = (window.CANDY_LEVELS || []).length;
        return { stars, level: Math.min(p.unlocked || 1, total || 1), total };
    }

    function renderHome() {
        const cs = candyStats();
        let records = 0;
        GAMES.forEach((g) => { if (BG.best(g.id) > 0) records++; });
        const CA = window.CandyArt, K = window.CandyModel.K;
        const art = [
            [CA.icon(0, K.N, 120), 4, 0, 68, '-12deg', '0s'],
            [CA.icon(5, K.WR, 120), 78, 8, 64, '10deg', '.4s'],
            [CA.icon(-1, K.BOMB, 120), 34, 66, 72, '0deg', '.8s'],
            [CA.icon(4, K.SV, 120), 96, 92, 52, '-8deg', '1.2s'],
            [CA.icon(2, K.N, 120), -4, 106, 46, '14deg', '1.6s'],
        ].map(([src, x, y, s, r, d]) => `<img src="${src}" style="left:${x}px;top:${y}px;width:${s}px;height:${s}px;--r:${r};animation-delay:${d}">`).join('');
        home.innerHTML = `
            <header class="h-head h-anim">
                <div class="h-logo"><img src="img/icon.png" alt=""></div>
                <div class="h-brand"><h1><span>Berk Games</span></h1><p>${ALL.length} oyun · çevrimdışı</p></div>
                <button class="h-iconbtn" id="btn-settings" aria-label="Ayarlar">${BG.icon.gear}</button>
            </header>
            <div class="h-stats h-anim" style="animation-delay:.05s">
                <div class="h-stat">${BG.icon.star}<div><b>${cs.stars}</b><small>Yıldız</small></div></div>
                <div class="h-stat v">${BG.icon.trophy}<div><b>${records}</b><small>Rekor</small></div></div>
                <div class="h-stat">${BG.icon.map}<div><b>${cs.level}</b><small>Seviye</small></div></div>
            </div>
            <div class="hero h-anim" id="hero" style="animation-delay:.1s">
                <div class="hero-art">${art}</div>
                <span class="hero-tag">ÖNE ÇIKAN</span>
                <h2>Candy<br>Saga</h2>
                <p>${cs.total} bölüm, 8 dünya, özel şekerler ve Sugar Crush!</p>
                <div class="hero-row">
                    <span class="hero-play">${BG.icon.play}Oyna</span>
                    <span class="hero-meta">Seviye ${cs.level} · ${BG.icon.star} ${cs.stars}</span>
                </div>
            </div>
            ${CATS.map(([k, name]) => `<div class="h-section h-anim" style="animation-delay:.15s"><h3>${name}</h3><span>${GAMES.filter((g) => g.cat === k).length} oyun</span></div><div class="grid" id="grid-${k}"></div>`).join('')}
            <p class="h-foot">Berk Games 2.8 · İyi eğlenceler!</p>`;
        GAMES.forEach((g, i) => {
            const grid = $('#grid-' + g.cat);
            const best = BG.best(g.id);
            const t = BG.el('button', 'tile h-anim');
            t.style.setProperty('--g', g.g);
            t.style.setProperty('--sh', g.sh);
            t.style.animationDelay = 0.18 + i * 0.035 + 's';
            t.innerHTML = `<div class="tile-art">${ART[g.id] || ART2[g.id] || ''}</div><b>${g.title}</b><small>${g.sub}</small>` +
                (best > 0 ? `<span class="tile-best">${BG.icon.trophy}${BG.fmt(best)}</span>` : `<span class="tile-best">Yeni</span>`);
            BG.tap(t, () => openGame(g.id));
            grid.appendChild(t);
        });
        BG.tap($('#hero'), () => openGame('candy'));
        BG.tap($('#btn-settings'), openSettings);
        home.classList.remove('enter');
        void home.offsetWidth;
        home.classList.add('enter');
    }

    function openGame(id) {
        const Cls = BG.games[id];
        if (!Cls) {
            toast('Bu oyun yakında!');
            return;
        }
        BG.sfx('tap');
        BG.haptic(15);
        closeGame(true);
        home.classList.remove('active');
        play.classList.add('active');
        const meta = ALL.find((g) => g.id === id);
        try {
            active = new Cls(stage, { id, title: meta.title, onExit: () => closeGame() });
            BG.activeGame = active;
        } catch (e) {
            console.error(e);
            toast('Oyun başlatılamadı');
            closeGame();
        }
    }

    function closeGame(silent) {
        if (active) {
            try { active.destroy(); } catch (e) { console.error(e); }
            active = null;
            BG.activeGame = null;
        }
        stage.innerHTML = '';
        if (!silent) {
            play.classList.remove('active');
            home.classList.add('active');
            renderHome();
        }
    }

    // ---------------------------------------------------------------- ayarlar
    function openSettings() {
        BG.sfx('tap');
        const w = $('#sheet');
        const sw = (key) => `<button class="switch${BG.settings[key] ? ' on' : ''}" data-k="${key}"></button>`;
        w.innerHTML = `<div class="sheet"><div class="grab"></div><h3>Ayarlar</h3>
            <div class="row">${BG.icon.sound}<span>Ses efektleri</span>${sw('sound')}</div>
            <div class="row">${BG.icon.vibrate}<span>Titreşim</span>${sw('haptics')}</div>
            <button class="danger" id="btn-reset">Tüm ilerlemeyi sıfırla</button></div>`;
        w.querySelectorAll('.switch').forEach((b) => BG.tap(b, () => {
            const k = b.dataset.k;
            BG.settings[k] = !BG.settings[k];
            BG.saveSettings();
            b.classList.toggle('on', BG.settings[k]);
            BG.sfx('tap');
            BG.haptic(15);
        }));
        let armed = false;
        BG.tap($('#btn-reset'), () => {
            const b = $('#btn-reset');
            if (!armed) {
                armed = true;
                b.textContent = 'Emin misin? Tekrar dokun';
                return;
            }
            const s = BG.settings;
            BG.store.clearAll();
            BG.settings = s;
            BG.saveSettings();
            closeSettings();
            renderHome();
            toast('İlerleme sıfırlandı');
        });
        w.onclick = (e) => { if (e.target === w) closeSettings(); };
        requestAnimationFrame(() => w.classList.add('show'));
    }
    function closeSettings() {
        $('#sheet').classList.remove('show');
    }

    // ---------------------------------------------------------------- Android geri tuşu
    window.onAndroidBack = () => {
        if ($('#sheet').classList.contains('show')) {
            closeSettings();
            return true;
        }
        if (active) {
            active.onBack();
            return true;
        }
        return false;
    };

    // ---------------------------------------------------------------- başlat
    function boot() {
        BG.refreshInsets();
        const go = () => {
            renderHome();
            home.classList.add('active');
            document.body.classList.add('ready');
        };
        if (document.fonts && document.fonts.load) {
            Promise.race([
                Promise.all([document.fonts.load('700 20px Fredoka'), document.fonts.load('600 20px Fredoka'), document.fonts.load('500 20px Fredoka')]),
                new Promise((r) => setTimeout(r, 1500)),
            ]).then(go, go);
        } else go();
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();

    window.BerkApp = { openGame, closeGame, renderHome };
})();
