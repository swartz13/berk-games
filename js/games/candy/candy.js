/**
 * Candy Saga — harita + bölüm oynanışı (görüntü katmanı).
 * Mantık: CandyModel (model.js), çizimler: CandyArt (art.js), bölümler: CANDY_LEVELS (levels.js)
 */
(function () {
    'use strict';
    const K = window.CandyModel.K;
    const Art = window.CandyArt;
    const COLORS = Art.COLORS;
    const PER = 15;

    const EPISODES = [
        { name: 'Şeker Kasabası', sky: ['#FF9CCB', '#FFE0EE'], node: ['#FF5FA2', '#E0287A'], deco: ['lollipop', 'gumdrop', 'cane', 'cupcake'] },
        { name: 'Lolipop Ormanı', sky: ['#7FDDB0', '#DDFBEA'], node: ['#2EC27E', '#168A57'], deco: ['tree', 'lollipop', 'mushroom', 'gumdrop'] },
        { name: 'Çikolata Dağları', sky: ['#C28E6A', '#F6DFC9'], node: ['#A0522D', '#6B3313'], deco: ['mountain', 'cane', 'gumdrop', 'cupcake'] },
        { name: 'Jöle Gölü', sky: ['#69C7FF', '#D6F1FF'], node: ['#1E90FF', '#0B5CC0'], deco: ['bubble', 'cloud', 'gumdrop', 'lollipop'] },
        { name: 'Karamel Çölü', sky: ['#FFB547', '#FFEBC2'], node: ['#F08A00', '#B35F00'], deco: ['dune', 'cane', 'cactus', 'gumdrop'] },
        { name: 'Buz Şekeri Diyarı', sky: ['#A9C8FF', '#F0F6FF'], node: ['#5B8DEF', '#3559B5'], deco: ['crystal', 'cloud', 'tree', 'gumdrop'] },
        { name: 'Bulut Pastanesi', sky: ['#DDA6FF', '#FFE3F6'], node: ['#C04BE8', '#8722AE'], deco: ['cloud', 'cupcake', 'lollipop', 'mushroom'] },
        { name: 'Gökkuşağı Sarayı', sky: ['#8B6CFF', '#FFC0E6'], node: ['#7A4DFF', '#4B22C9'], deco: ['castle', 'rainbow', 'cloud', 'crystal'] },
    ];
    const COMBO_WORDS = ['', '', 'Sweet!', 'Tasty!', 'Delicious!', 'Divine!'];
    const BOOSTERS = {
        hammer: { name: 'Lolipop Çekici', tip: 'Kırmak istediğin şekere dokun' },
        swap: { name: 'Serbest Değişim', tip: 'Yer değiştirmek için iki komşu şekeri kaydır' },
        shuffle: { name: 'Karıştır', tip: '' },
        extra: { name: '+5 Hamle', tip: '' },
    };
    const BOOSTER_SVG = {
        hammer: '<svg viewBox="0 0 48 48"><rect x="21" y="20" width="6" height="24" rx="3" fill="#F5E6C8" stroke="#B08850" stroke-width="1.5"/><circle cx="24" cy="15" r="11" fill="#FF4F8B" stroke="#B0124D" stroke-width="2"/><path d="M15 12a9 9 0 0 1 14-5M18 19a7 7 0 0 0 11-3" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/></svg>',
        swap: '<svg viewBox="0 0 48 48"><path d="M8 17h26l-6-6M40 31H14l6 6" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
        shuffle: '<svg viewBox="0 0 48 48"><path d="M7 15h7c9 0 11 18 20 18h7M7 33h7c4 0 6-3 8-7M30 15h11M37 10l5 5-5 5M37 28l5 5-5 5" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
        extra: '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="17" fill="#3DDC84" stroke="#14894A" stroke-width="2.5"/><path d="M24 15v18M15 24h18" stroke="#fff" stroke-width="5" stroke-linecap="round"/></svg>',
    };

    // ------------------------------------------------------------------ ilerleme
    function loadProgress() {
        const p = BG.store.get('candy', null) || {};
        return {
            unlocked: p.unlocked || 1,
            stars: p.stars || {},
            best: p.best || {},
            boosters: Object.assign({ hammer: 3, swap: 3, shuffle: 3, extra: 3 }, p.boosters || {}),
        };
    }

    // ------------------------------------------------------------------ harita süsleri
    function seeded(seed) {
        let s = seed >>> 0;
        return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
    }
    const DECOR = {
        lollipop(ctx, s, rnd) {
            ctx.fillStyle = '#FFF6E5';
            ctx.fillRect(-s * 0.04, -s * 0.1, s * 0.08, s * 0.9);
            const cols = ['#FF4F8B', '#FFD23F', '#4FC3F7', '#7C4DFF', '#3DDC84'];
            const c1 = cols[Math.floor(rnd() * cols.length)];
            ctx.beginPath();
            ctx.arc(0, -s * 0.32, s * 0.34, 0, Math.PI * 2);
            ctx.fillStyle = c1;
            ctx.fill();
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = s * 0.06;
            ctx.beginPath();
            for (let a = 0; a < Math.PI * 5; a += 0.2) {
                const r = (a / (Math.PI * 5)) * s * 0.3;
                const x = Math.cos(a) * r, y = -s * 0.32 + Math.sin(a) * r;
                if (a === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
            }
            ctx.stroke();
        },
        gumdrop(ctx, s, rnd) {
            const cols = ['#FF6FA5', '#7FD957', '#FFB13D', '#58B7FF', '#B67CFF'];
            ctx.fillStyle = cols[Math.floor(rnd() * cols.length)];
            ctx.beginPath();
            ctx.moveTo(-s * 0.4, s * 0.2);
            ctx.quadraticCurveTo(-s * 0.42, -s * 0.38, 0, -s * 0.4);
            ctx.quadraticCurveTo(s * 0.42, -s * 0.38, s * 0.4, s * 0.2);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,0.7)';
            for (let i = 0; i < 7; i++) {
                ctx.beginPath();
                ctx.arc((rnd() - 0.5) * s * 0.6, -rnd() * s * 0.4 + s * 0.05, s * 0.025, 0, Math.PI * 2);
                ctx.fill();
            }
        },
        cane(ctx, s) {
            ctx.lineCap = 'round';
            ctx.lineWidth = s * 0.14;
            ctx.strokeStyle = '#fff';
            ctx.beginPath();
            ctx.moveTo(0, s * 0.45);
            ctx.lineTo(0, -s * 0.2);
            ctx.arc(s * 0.16, -s * 0.2, s * 0.16, Math.PI, 0);
            ctx.stroke();
            ctx.strokeStyle = '#FF3355';
            ctx.lineWidth = s * 0.14;
            ctx.setLineDash([s * 0.08, s * 0.1]);
            ctx.stroke();
            ctx.setLineDash([]);
        },
        cupcake(ctx, s) {
            ctx.fillStyle = '#F2A65A';
            ctx.beginPath();
            ctx.moveTo(-s * 0.3, 0);
            ctx.lineTo(s * 0.3, 0);
            ctx.lineTo(s * 0.22, s * 0.38);
            ctx.lineTo(-s * 0.22, s * 0.38);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#FFB3D1';
            for (const [x, y, r] of [[-0.2, -0.05, 0.16], [0.2, -0.05, 0.16], [0, -0.15, 0.2], [0, -0.32, 0.12]]) {
                ctx.beginPath();
                ctx.arc(x * s, y * s, r * s, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.fillStyle = '#E8003D';
            ctx.beginPath();
            ctx.arc(0, -s * 0.46, s * 0.07, 0, Math.PI * 2);
            ctx.fill();
        },
        tree(ctx, s, rnd) {
            ctx.fillStyle = '#8B5A2B';
            ctx.fillRect(-s * 0.05, 0, s * 0.1, s * 0.45);
            const c = rnd() < 0.5 ? '#3DCB7A' : '#2FB36A';
            for (const [y, w] of [[-0.1, 0.42], [-0.32, 0.34], [-0.52, 0.24]]) {
                ctx.fillStyle = c;
                ctx.beginPath();
                ctx.moveTo(-w * s, (y + 0.18) * s);
                ctx.lineTo(0, (y - 0.2) * s);
                ctx.lineTo(w * s, (y + 0.18) * s);
                ctx.closePath();
                ctx.fill();
            }
            ctx.fillStyle = '#FF4F8B';
            for (let i = 0; i < 4; i++) {
                ctx.beginPath();
                ctx.arc((rnd() - 0.5) * s * 0.5, -rnd() * s * 0.5, s * 0.035, 0, Math.PI * 2);
                ctx.fill();
            }
        },
        mushroom(ctx, s) {
            ctx.fillStyle = '#FFF2DC';
            BG.roundRect(ctx, -s * 0.1, -s * 0.05, s * 0.2, s * 0.45, s * 0.08);
            ctx.fill();
            ctx.fillStyle = '#FF4F6E';
            ctx.beginPath();
            ctx.ellipse(0, -s * 0.05, s * 0.36, s * 0.26, 0, Math.PI, 0);
            ctx.fill();
            ctx.fillStyle = '#fff';
            for (const [x, y] of [[-0.18, -0.15], [0.12, -0.2], [0.02, -0.08], [0.24, -0.08]]) {
                ctx.beginPath();
                ctx.arc(x * s, y * s, s * 0.045, 0, Math.PI * 2);
                ctx.fill();
            }
        },
        mountain(ctx, s) {
            ctx.fillStyle = '#7A4520';
            ctx.beginPath();
            ctx.moveTo(-s * 0.6, s * 0.4);
            ctx.lineTo(0, -s * 0.5);
            ctx.lineTo(s * 0.6, s * 0.4);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#FFF4E6';
            ctx.beginPath();
            ctx.moveTo(-s * 0.2, -s * 0.2);
            ctx.lineTo(0, -s * 0.5);
            ctx.lineTo(s * 0.2, -s * 0.2);
            ctx.quadraticCurveTo(s * 0.1, -s * 0.1, 0, -s * 0.2);
            ctx.quadraticCurveTo(-s * 0.1, -s * 0.1, -s * 0.2, -s * 0.2);
            ctx.fill();
        },
        bubble(ctx, s) {
            ctx.strokeStyle = 'rgba(255,255,255,0.8)';
            ctx.lineWidth = s * 0.04;
            ctx.fillStyle = 'rgba(255,255,255,0.18)';
            ctx.beginPath();
            ctx.arc(0, 0, s * 0.3, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = 'rgba(255,255,255,0.8)';
            ctx.beginPath();
            ctx.ellipse(-s * 0.1, -s * 0.12, s * 0.08, s * 0.04, -0.6, 0, Math.PI * 2);
            ctx.fill();
        },
        cloud(ctx, s) {
            ctx.fillStyle = 'rgba(255,255,255,0.85)';
            for (const [x, y, r] of [[-0.3, 0, 0.2], [0, -0.1, 0.28], [0.3, 0, 0.2], [0.12, 0.08, 0.2], [-0.12, 0.08, 0.2]]) {
                ctx.beginPath();
                ctx.arc(x * s, y * s, r * s, 0, Math.PI * 2);
                ctx.fill();
            }
        },
        dune(ctx, s) {
            ctx.fillStyle = 'rgba(214,140,40,0.55)';
            ctx.beginPath();
            ctx.ellipse(0, s * 0.3, s * 0.8, s * 0.32, 0, Math.PI, 0);
            ctx.fill();
        },
        cactus(ctx, s) {
            ctx.strokeStyle = '#3DBB6A';
            ctx.lineCap = 'round';
            ctx.lineWidth = s * 0.16;
            ctx.beginPath();
            ctx.moveTo(0, s * 0.4);
            ctx.lineTo(0, -s * 0.35);
            ctx.moveTo(0, 0);
            ctx.lineTo(-s * 0.2, 0);
            ctx.lineTo(-s * 0.2, -s * 0.18);
            ctx.moveTo(0, s * 0.1);
            ctx.lineTo(s * 0.2, s * 0.1);
            ctx.lineTo(s * 0.2, -s * 0.1);
            ctx.stroke();
            ctx.fillStyle = '#FF6FA5';
            ctx.beginPath();
            ctx.arc(0, -s * 0.42, s * 0.07, 0, Math.PI * 2);
            ctx.fill();
        },
        crystal(ctx, s, rnd) {
            const c = rnd() < 0.5 ? 'rgba(160,210,255,0.85)' : 'rgba(220,190,255,0.85)';
            ctx.fillStyle = c;
            ctx.strokeStyle = 'rgba(255,255,255,0.9)';
            ctx.lineWidth = s * 0.03;
            for (const [x, h, w] of [[-0.18, 0.5, 0.12], [0.05, 0.75, 0.15], [0.25, 0.42, 0.1]]) {
                ctx.beginPath();
                ctx.moveTo(x * s - w * s, s * 0.35);
                ctx.lineTo(x * s - w * s, (0.35 - h + 0.15) * s);
                ctx.lineTo(x * s, (0.35 - h) * s);
                ctx.lineTo(x * s + w * s, (0.35 - h + 0.15) * s);
                ctx.lineTo(x * s + w * s, s * 0.35);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
            }
        },
        castle(ctx, s) {
            ctx.fillStyle = '#FFD6F0';
            ctx.fillRect(-s * 0.35, -s * 0.1, s * 0.7, s * 0.5);
            ctx.fillRect(-s * 0.45, -s * 0.35, s * 0.2, s * 0.75);
            ctx.fillRect(s * 0.25, -s * 0.35, s * 0.2, s * 0.75);
            ctx.fillStyle = '#B06BFF';
            for (const x of [-0.35, 0.35]) {
                ctx.beginPath();
                ctx.moveTo((x - 0.13) * s, -s * 0.35);
                ctx.lineTo(x * s, -s * 0.6);
                ctx.lineTo((x + 0.13) * s, -s * 0.35);
                ctx.fill();
            }
            ctx.fillStyle = '#8A3FD1';
            BG.roundRect(ctx, -s * 0.09, s * 0.12, s * 0.18, s * 0.28, s * 0.09);
            ctx.fill();
        },
        rainbow(ctx, s) {
            const cols = ['#FF5A5A', '#FFAE3D', '#FFE14D', '#5EDB6E', '#4DB6FF', '#9B6BFF'];
            ctx.lineWidth = s * 0.06;
            cols.forEach((c, i) => {
                ctx.strokeStyle = c;
                ctx.beginPath();
                ctx.arc(0, s * 0.3, s * (0.55 - i * 0.06), Math.PI, 0);
                ctx.stroke();
            });
        },
    };

    // ------------------------------------------------------------------ oyun
    class CandySaga extends BG.Game {
        constructor(host, meta) {
            super(host, meta);
            this.prog = loadProgress();
            this.levels = window.CANDY_LEVELS || [];
            this.tweens = [];
            this.waiters = [];
            this.fx = [];
            this.mode = 'map';
            this.token = 0;
            this.buildMapUI();
            this.buildPlayUI();
            this.showMap(true);
        }

        // ============================================================ HARİTA
        buildMapUI() {
            this.starPill = BG.el('div', 'cc-starpill', BG.icon.star + '<b>0</b>');
            this.topbar.appendChild(this.starPill);
            this.mapDecor = EPISODES.map((ep, e) => {
                const rnd = seeded(1000 + e * 77);
                const items = [];
                for (let i = 0; i < 18; i++) {
                    items.push({
                        type: ep.deco[Math.floor(rnd() * ep.deco.length)],
                        side: i % 2 ? 1 : -1,
                        fy: rnd(),
                        size: 34 + rnd() * 40,
                        seed: Math.floor(rnd() * 1e6),
                        off: rnd(),
                    });
                }
                return items;
            });
        }

        get mapSP() { return 92; }
        worldY(i) { return 150 + i * this.mapSP + Math.floor(i / PER) * 130; }
        nodeX(i) { return this.w / 2 + Math.sin(i * 0.8 + 0.5) * this.w * 0.26 + Math.sin(i * 0.23) * this.w * 0.04; }
        get mapHeight() { return this.worldY(this.levels.length - 1) + 260; }
        sy(wy) { return this.h - (wy - this.scroll); }

        showMap(initial) {
            this.mode = 'map';
            this.token++;
            this.timeScale = 1;
            this.closePanel();
            this.paused = false;
            this.playUI.style.display = 'none';
            this.topbar.style.display = '';
            this.pauseBtn.style.display = 'none';
            this.starPill.style.display = '';
            this.titleEl.textContent = 'Candy Saga';
            this.particles.clear();
            this.texts.list.length = 0;
            this.fx.length = 0;
            this.tweens.length = 0;
            this.waiters.length = 0;
            this.updateStarPill();
            this.clearChunks();
            this._layers = {};
            const cur = Math.min(this.prog.unlocked, this.levels.length) - 1;
            const target = BG.clamp(this.worldY(cur) - this.h * 0.42, 0, Math.max(0, this.mapHeight - this.h));
            if (initial || this.scroll == null) this.scroll = target;
            else this.scrollTo = target;
            this.vel = 0;
            this.drag = null;
            if (this.pendingUnlockAnim) {
                const n = this.pendingUnlockAnim;
                this.pendingUnlockAnim = null;
                this.after(0.6, () => {
                    this.unlockFx = { n, t: 0 };
                    BG.sfx('level');
                });
            }
        }
        updateStarPill() {
            let total = 0;
            for (const k in this.prog.stars) total += this.prog.stars[k];
            this.starPill.querySelector('b').textContent = total + ' / ' + this.levels.length * 3;
        }

        updateMap(dt) {
            if (!this.drag) {
                if (this.scrollTo != null) {
                    this.scroll += (this.scrollTo - this.scroll) * Math.min(1, dt * 6);
                    if (Math.abs(this.scrollTo - this.scroll) < 1) this.scrollTo = null;
                } else if (Math.abs(this.vel) > 5) {
                    this.scroll += this.vel * dt;
                    this.vel *= Math.pow(0.05, dt);
                }
            }
            this.scroll = BG.clamp(this.scroll, 0, Math.max(0, this.mapHeight - this.h));
            if (this.unlockFx) {
                this.unlockFx.t += dt;
                if (this.unlockFx.t > 1.2) this.unlockFx = null;
            }
        }

        episodeRange(e) {
            const first = e * PER, last = Math.min(this.levels.length - 1, first + PER - 1);
            const start = e === 0 ? -400 : (this.worldY(first - 1) + this.worldY(first)) / 2;
            const end = e === EPISODES.length - 1 || last >= this.levels.length - 1 ? this.mapHeight + 400 : (this.worldY(last) + this.worldY(last + 1)) / 2;
            return [start, end];
        }

        renderMap(ctx) {
            const h = this.h;
            if (!this.chunks) this.chunks = new Map();
            const k0 = Math.floor(this.scroll / h), k1 = Math.floor((this.scroll + h) / h);
            for (let k = k0; k <= k1; k++) {
                let c = this.chunks.get(k);
                if (!c) {
                    c = document.createElement('canvas');
                    c.width = Math.round(this.w * this.dpr);
                    c.height = Math.round(h * this.dpr);
                    const x = c.getContext('2d');
                    x.scale(this.dpr, this.dpr);
                    const keep = this.scroll;
                    this.scroll = k * h;
                    this.renderMapStatic(x);
                    this.scroll = keep;
                    this.chunks.set(k, c);
                    if (this.chunks.size > 4) this.chunks.delete(this.chunks.keys().next().value);
                }
                ctx.drawImage(c, 0, this.scroll - k * h, this.w, h);
            }
            this.renderMapDynamic(ctx);
        }
        clearChunks() {
            if (this.chunks) this.chunks.clear();
        }
        renderMapStatic(ctx) {
            const w = this.w, h = this.h;
            const eps = Math.ceil(this.levels.length / PER);
            // arka plan bantları
            for (let e = 0; e < eps; e++) {
                const [ws, we] = this.episodeRange(e);
                const y0 = this.sy(we), y1 = this.sy(ws);
                if (y1 < 0 || y0 > h) continue;
                const ep = EPISODES[e % EPISODES.length];
                const g = ctx.createLinearGradient(0, y0, 0, y1);
                g.addColorStop(0, ep.sky[0]);
                g.addColorStop(1, ep.sky[1]);
                ctx.fillStyle = g;
                ctx.fillRect(0, y0, w, y1 - y0 + 1);
                // yumuşak tepeler
                const rnd = seeded(e * 31 + 5);
                ctx.fillStyle = 'rgba(255,255,255,0.22)';
                for (let i = 0; i < 6; i++) {
                    const yy = y0 + (y1 - y0) * rnd();
                    const side = i % 2 ? w + 20 : -20;
                    ctx.beginPath();
                    ctx.arc(side, yy, 90 + rnd() * 70, 0, Math.PI * 2);
                    ctx.fill();
                }
                // süsler
                for (const d of this.mapDecor[e % this.mapDecor.length]) {
                    const yy = y0 + (y1 - y0) * (0.04 + d.fy * 0.92);
                    if (yy < -80 || yy > h + 80) continue;
                    const x = d.side < 0 ? 16 + d.off * w * 0.14 : w - 16 - d.off * w * 0.14;
                    ctx.save();
                    ctx.translate(x, yy);
                    if (d.side > 0) ctx.scale(-1, 1);
                    ctx.globalAlpha = 0.95;
                    (DECOR[d.type] || DECOR.gumdrop)(ctx, d.size, seeded(d.seed));
                    ctx.restore();
                }
                // krema dalgası sınırı
                if (e > 0 && y1 > -20 && y1 < h + 20) {
                    ctx.fillStyle = 'rgba(255,255,255,0.9)';
                    for (let x = -10; x < w + 20; x += 26) {
                        ctx.beginPath();
                        ctx.arc(x, y1, 15 + Math.sin(x * 0.3) * 3, 0, Math.PI * 2);
                        ctx.fill();
                    }
                }
            }
            // yol
            const n = this.levels.length;
            let i0 = n, i1 = 0;
            for (let i = 0; i < n; i++) {
                const y = this.sy(this.worldY(i));
                if (y > -120 && y < h + 120) { i0 = Math.min(i0, i); i1 = Math.max(i1, i); }
            }
            i0 = Math.max(0, i0 - 1);
            i1 = Math.min(n - 1, i1 + 1);
            if (i0 <= i1) {
                const pts = [];
                for (let i = i0; i <= i1; i++) pts.push([this.nodeX(i), this.sy(this.worldY(i))]);
                const stroke = (width, color, dash) => {
                    ctx.beginPath();
                    ctx.moveTo(pts[0][0], pts[0][1]);
                    for (let k = 1; k < pts.length; k++) {
                        const mx = (pts[k - 1][0] + pts[k][0]) / 2, my = (pts[k - 1][1] + pts[k][1]) / 2;
                        ctx.quadraticCurveTo(pts[k - 1][0], pts[k - 1][1], mx, my);
                    }
                    ctx.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
                    ctx.lineWidth = width;
                    ctx.strokeStyle = color;
                    ctx.lineCap = 'round';
                    ctx.lineJoin = 'round';
                    if (dash) ctx.setLineDash(dash);
                    ctx.stroke();
                    ctx.setLineDash([]);
                };
                stroke(30, 'rgba(90,30,90,0.18)');
                stroke(24, '#FFF8F0');
                stroke(6, 'rgba(255,120,170,0.55)', [2, 14]);
            }
            // bölüm afişleri
            for (let e = 0; e < eps; e++) {
                const i = e * PER;
                if (i >= n) break;
                const y = this.sy(this.worldY(i) - 78);
                if (y < -40 || y > h + 40) continue;
                this.drawBanner(ctx, w / 2, y, `${e + 1}. Dünya · ${EPISODES[e % EPISODES.length].name}`, EPISODES[e % EPISODES.length].node[0]);
            }
            // düğümler (güncel olan dinamik çizilir)
            const curIdx = Math.min(this.prog.unlocked, n) - 1;
            for (let i = i0; i <= i1; i++) if (i !== curIdx) this.drawNode(ctx, i);
        }
        renderMapDynamic(ctx) {
            const h = this.h, n = this.levels.length;
            const cur = Math.min(this.prog.unlocked, n) - 1;
            if (cur >= 0) this.drawNode(ctx, cur);
            const cy = this.sy(this.worldY(cur));
            if (cy > -60 && cy < h + 60) {
                const bob = Math.sin(this.time * 4) * 4;
                const x = this.nodeX(cur), y = cy - 54 + bob;
                ctx.save();
                ctx.fillStyle = 'rgba(80,0,60,0.25)';
                ctx.beginPath();
                ctx.arc(x, y + 3, 20, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#fff';
                ctx.beginPath();
                ctx.arc(x, y, 19, 0, Math.PI * 2);
                ctx.fill();
                ctx.beginPath();
                ctx.moveTo(x - 8, y + 15);
                ctx.lineTo(x, y + 26);
                ctx.lineTo(x + 8, y + 15);
                ctx.fill();
                ctx.restore();
                const g = ctx.createLinearGradient(x, y - 16, x, y + 16);
                g.addColorStop(0, '#FF6FB5');
                g.addColorStop(1, '#8B3DFF');
                ctx.fillStyle = g;
                ctx.beginPath();
                ctx.arc(x, y, 15, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#fff';
                ctx.font = '700 17px Fredoka, sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText('B', x, y + 1);
            }
        }
        drawBanner(ctx, x, y, text, color) {
            ctx.font = '700 15px Fredoka, sans-serif';
            const tw = ctx.measureText(text).width + 40;
            ctx.save();
            ctx.shadowColor = 'rgba(0,0,0,0.25)';
            ctx.shadowBlur = 10;
            ctx.shadowOffsetY = 4;
            ctx.fillStyle = BG.shade(color, -0.25);
            ctx.beginPath();
            ctx.moveTo(x - tw / 2 - 18, y - 10);
            ctx.lineTo(x - tw / 2 + 4, y - 10);
            ctx.lineTo(x - tw / 2 + 4, y + 18);
            ctx.lineTo(x - tw / 2 - 18, y + 18);
            ctx.lineTo(x - tw / 2 - 8, y + 4);
            ctx.closePath();
            ctx.moveTo(x + tw / 2 + 18, y - 10);
            ctx.lineTo(x + tw / 2 - 4, y - 10);
            ctx.lineTo(x + tw / 2 - 4, y + 18);
            ctx.lineTo(x + tw / 2 + 18, y + 18);
            ctx.lineTo(x + tw / 2 + 8, y + 4);
            ctx.closePath();
            ctx.fill();
            BG.roundRect(ctx, x - tw / 2, y - 16, tw, 30, 10);
            const g = ctx.createLinearGradient(0, y - 16, 0, y + 14);
            g.addColorStop(0, BG.shade(color, 0.15));
            g.addColorStop(1, color);
            ctx.fillStyle = g;
            ctx.fill();
            ctx.restore();
            ctx.fillStyle = '#fff';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(text, x, y);
        }
        drawNode(ctx, i) {
            const n = i + 1;
            const x = this.nodeX(i), y = this.sy(this.worldY(i));
            const ep = EPISODES[Math.floor(i / PER) % EPISODES.length];
            const stars = this.prog.stars[n] || 0;
            const unlocked = n <= this.prog.unlocked;
            const current = n === Math.min(this.prog.unlocked, this.levels.length) && !stars;
            let r = current ? 25 : unlocked ? 22 : 19;
            if (this.unlockFx && this.unlockFx.n === n) r *= 1 + Math.sin(Math.min(1, this.unlockFx.t / 0.6) * Math.PI) * 0.35;
            ctx.save();
            if (current) {
                const pulse = 0.5 + Math.sin(this.time * 4) * 0.5;
                ctx.fillStyle = `rgba(255,230,120,${0.25 + pulse * 0.3})`;
                ctx.beginPath();
                ctx.arc(x, y, r + 8 + pulse * 4, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.shadowColor = 'rgba(60,0,60,0.35)';
            ctx.shadowBlur = 6;
            ctx.shadowOffsetY = 4;
            ctx.beginPath();
            ctx.arc(x, y, r + 3, 0, Math.PI * 2);
            ctx.fillStyle = '#fff';
            ctx.fill();
            ctx.restore();
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            const g = ctx.createLinearGradient(x, y - r, x, y + r);
            if (!unlocked) { g.addColorStop(0, '#C9C3D9'); g.addColorStop(1, '#8F88A6'); }
            else if (current) { g.addColorStop(0, '#FFD54A'); g.addColorStop(1, '#FF8A00'); }
            else { g.addColorStop(0, ep.node[0]); g.addColorStop(1, ep.node[1]); }
            ctx.fillStyle = g;
            ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,0.35)';
            ctx.beginPath();
            ctx.ellipse(x - r * 0.25, y - r * 0.45, r * 0.45, r * 0.22, -0.3, 0, Math.PI * 2);
            ctx.fill();
            ctx.font = `700 ${current ? 18 : 16}px Fredoka, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.lineWidth = 3;
            ctx.strokeStyle = 'rgba(0,0,0,0.25)';
            ctx.strokeText(n, x, y + 1);
            ctx.fillStyle = unlocked ? '#fff' : 'rgba(255,255,255,0.75)';
            ctx.fillText(n, x, y + 1);
            if (stars > 0) {
                for (let s = 0; s < 3; s++) {
                    const a = -Math.PI / 2 + (s - 1) * 0.55;
                    const sx = x + Math.cos(a) * (r + 10), syy = y + Math.sin(a) * (r + 10) + 2;
                    BG.starPath(ctx, sx, syy, 8, 3.6, 5);
                    ctx.fillStyle = s < stars ? '#FFD23F' : 'rgba(80,40,80,0.35)';
                    ctx.fill();
                    ctx.lineWidth = 1.5;
                    ctx.strokeStyle = s < stars ? '#C77700' : 'rgba(255,255,255,0.6)';
                    ctx.stroke();
                }
            }
        }

        mapDown(x, y) {
            this.drag = { y, sy: y, s0: this.scroll, t: performance.now(), lastY: y, lastT: performance.now() };
            this.vel = 0;
            this.scrollTo = null;
        }
        mapMove(x, y) {
            const d = this.drag;
            if (!d) return;
            this.scroll = d.s0 + (y - d.sy);
            const now = performance.now();
            const dt = (now - d.lastT) / 1000;
            if (dt > 0.008) {
                this.vel = (y - d.lastY) / dt;
                d.lastY = y;
                d.lastT = now;
            }
        }
        mapUp() {
            if (this.drag && performance.now() - this.drag.lastT > 90) this.vel = 0;
            this.drag = null;
        }
        mapTap(x, y) {
            for (let i = 0; i < this.levels.length; i++) {
                const nx = this.nodeX(i), ny = this.sy(this.worldY(i));
                if (Math.hypot(x - nx, y - ny) < 32) {
                    if (i + 1 <= this.prog.unlocked) {
                        BG.sfx('tap');
                        BG.haptic(12);
                        this.openLevelPanel(i + 1);
                    } else {
                        BG.sfx('bad');
                        this.texts.add(nx, ny - 30, 'Kilitli', { color: '#fff', size: 16 });
                    }
                    return;
                }
            }
        }

        goalHTML(L, big) {
            const g = L.goal;
            const sz = big ? 44 : 30;
            const item = (src, n) => `<div class="cc-gi"><img src="${src}" width="${sz}" height="${sz}"><b>${n}</b></div>`;
            switch (g.type) {
                case 'score': return { icons: `<div class="cc-gi"><span class="cc-gstar">${BG.icon.star}</span><b>${BG.fmt(L.stars[0])}</b></div>`, text: `${L.moves} hamlede en az ${BG.fmt(L.stars[0])} puan topla!` };
                case 'jelly': {
                    let n = 0;
                    L.layout.forEach((row) => { for (const ch of row) n += ch === 'J' ? 2 : 'jkac'.includes(ch) || (ch >= 'a' && ch <= 'e') ? 1 : 0; });
                    return { icons: item(Art.blockerIcon('jelly'), n), text: 'Tüm jöleleri temizle!' };
                }
                case 'ingredients': {
                    const need = this.ingrNeed(g);
                    const icons = [0, 1].filter((t) => need[t] > 0).map((t) => item(Art.icon(-1, K.ING, 64, t), need[t])).join('');
                    return { icons, text: need[1] > 0 ? 'Kirazları ve fındıkları en alta indir!' : 'Kirazı en alta indir!' };
                }
                case 'order': {
                    let icons = '';
                    for (const k in g.items) icons += item(this.orderIcon(k), g.items[k]);
                    return { icons, text: 'Siparişleri topla!' };
                }
                default: return { icons: '', text: '' };
            }
        }
        /** Malzemeler sırayla kiraz, fındık, kiraz... gelir */
        ingrNeed(g) {
            return [Math.ceil(g.count / 2), Math.floor(g.count / 2)];
        }
        orderIcon(k) {
            if (k[0] === 'c' && k.length === 2) return Art.icon(+k[1], K.N);
            if (k === 'striped') return Art.icon(2, K.SH);
            if (k === 'wrapped') return Art.icon(5, K.WR);
            if (k === 'bomb') return Art.icon(-1, K.BOMB);
            return Art.blockerIcon(k);
        }

        openLevelPanel(n) {
            const L = this.levels[n - 1];
            const best = this.prog.stars[n] || 0;
            const gh = this.goalHTML(L, true);
            const stars = [0, 1, 2].map((i) => `<span class="cc-pstar${i < best ? ' on' : ''}">${BG.icon.star}</span>`).join('');
            this.panel({
                cls: 'cc-lvlpanel',
                badge: `${Math.floor((n - 1) / PER) + 1}. Dünya`,
                title: `Seviye ${n}`,
                html: `<div class="cc-pstars">${stars}</div><div class="cc-goalbox">${gh.icons}</div><p class="cc-goaltext">${gh.text}</p>` +
                    `<div class="cc-meta"><span>${L.moves} hamle</span><span>${L.colors} renk</span>${this.prog.best[n] ? `<span>En iyi ${BG.fmt(this.prog.best[n])}</span>` : ''}</div>`,
                dismiss: 'close',
                buttons: [
                    { label: 'Oyna', icon: 'play', kind: 'primary', action: () => this.startLevel(n) },
                    { label: 'Kapat', kind: 'ghost', action: () => this.closePanel() },
                ],
            });
        }

        // ============================================================ OYUN ARAYÜZÜ
        buildPlayUI() {
            const ui = BG.el('div', 'cc-play');
            ui.innerHTML = `
                <div class="cc-top">
                    <button class="g-btn round cc-pausebtn" aria-label="Duraklat">${BG.icon.pause}</button>
                    <div class="cc-lvl">Seviye 1</div>
                    <div class="cc-spacer"></div>
                </div>
                <div class="cc-hud">
                    <div class="cc-box cc-moves"><small>Hamle</small><b>0</b></div>
                    <div class="cc-box cc-goals"></div>
                    <div class="cc-box cc-score"><small>Skor</small><b>0</b>
                        <div class="cc-prog"><i></i><span class="ps">${BG.icon.star}</span><span class="ps">${BG.icon.star}</span><span class="ps">${BG.icon.star}</span></div>
                    </div>
                </div>
                <div class="cc-tip"><span></span><button class="cc-tip-x">Vazgeç</button></div>
                <div class="cc-boosters"></div>
                <div class="cc-intro"><div class="cc-intro-card"></div></div>`;
            this.ui.appendChild(ui);
            this.playUI = ui;
            BG.tap(ui.querySelector('.cc-pausebtn'), () => this.pause());
            this.$moves = ui.querySelector('.cc-moves b');
            this.$movesBox = ui.querySelector('.cc-moves');
            this.$goals = ui.querySelector('.cc-goals');
            this.$score = ui.querySelector('.cc-score b');
            this.$bar = ui.querySelector('.cc-prog i');
            this.$hstars = [...ui.querySelectorAll('.cc-prog .ps')];
            this.$lvl = ui.querySelector('.cc-lvl');
            this.$tip = ui.querySelector('.cc-tip');
            this.$intro = ui.querySelector('.cc-intro');
            BG.tap(ui.querySelector('.cc-tip-x'), () => this.setBoosterMode(null));
            const bb = ui.querySelector('.cc-boosters');
            this.$boost = {};
            for (const key of ['hammer', 'swap', 'shuffle']) {
                const b = BG.el('button', 'cc-boost', `<div class="cc-bicon">${BOOSTER_SVG[key]}</div><span class="cc-bcount"></span><small>${BOOSTERS[key].name}</small>`);
                BG.tap(b, () => this.useBooster(key));
                bb.appendChild(b);
                this.$boost[key] = b;
            }
        }
        refreshBoosters() {
            for (const key in this.$boost) {
                const n = this.prog.boosters[key] || 0;
                const b = this.$boost[key];
                b.querySelector('.cc-bcount').textContent = n > 0 ? n : '+';
                b.classList.toggle('empty', n <= 0);
                b.classList.toggle('active', this.boostMode === key);
            }
        }

        // ============================================================ BÖLÜM BAŞLAT
        startLevel(n) {
            this.closePanel();
            this.token++;
            this.timeScale = 1;
            this.mode = 'play';
            this.paused = false;
            this.levelN = n;
            this.L = this.levels[n - 1];
            this.ep = EPISODES[Math.floor((n - 1) / PER) % EPISODES.length];
            this.model = new window.CandyModel(this.L);
            this.topbar.style.display = 'none';
            this.playUI.style.display = '';
            this.$lvl.textContent = `Seviye ${n}`;
            this.fx.length = 0;
            this.tweens.length = 0;
            this.waiters.length = 0;
            this.particles.clear();
            this.texts.list.length = 0;
            this._timers.length = 0;
            this.busy = true;
            this.selected = null;
            this.dragStart = null;
            this.boostMode = null;
            this.hint = null;
            this.idleT = 0;
            this.ended = false;
            this.dispScore = 0;
            this.targetScore = 0;
            this.$score.textContent = '0';
            this.$bar.style.width = '0%';
            this.$hstars.forEach((e) => e.classList.remove('on'));
            this.layoutBoard();
            this.buildSprites(true);
            this.buildGoalsHUD();
            this.applySnap({ score: 0, jelly: this.model.jellyLeft, ingr: 0, ingrGot: [0, 0], order: { ...this.model.order }, moves: this.model.movesLeft });
            this.refreshBoosters();
            this.setBoosterMode(null);
            this.bokeh = Array.from({ length: 10 }, () => ({ x: Math.random(), y: Math.random(), r: 30 + Math.random() * 70 }));
            for (const k in this._layers) if (k !== 'bg' + n) delete this._layers[k];
            // giriş kartı
            const gh = this.goalHTML(this.L, true);
            this.$intro.querySelector('.cc-intro-card').innerHTML = `<h3>Seviye ${n}</h3><div class="cc-goalbox">${gh.icons}</div><p>${gh.text}</p>`;
            this.$intro.classList.remove('show');
            void this.$intro.offsetWidth;
            this.$intro.classList.add('show');
            const tok = this.token;
            BG.sfx('whoosh');
            this.waitUntil(() => !this.anyMoving()).then(() => {
                if (tok !== this.token) return;
                this.after(0.9, () => {
                    if (tok !== this.token) return;
                    this.$intro.classList.remove('show');
                    this.busy = false;
                });
            });
        }

        layoutBoard() {
            if (!this.model) return;
            const m = this.model;
            // kullanılan sınırlar
            let r0 = m.rows, r1 = -1, c0 = m.cols, c1 = -1;
            for (let r = 0; r < m.rows; r++) for (let c = 0; c < m.cols; c++) if (m.cells[r][c].on) {
                r0 = Math.min(r0, r); r1 = Math.max(r1, r); c0 = Math.min(c0, c); c1 = Math.max(c1, c);
            }
            this.bounds = { r0, r1, c0, c1 };
            const top = BG.insets.top + 132;
            const bottom = this.h - 96 - BG.insets.bottom;
            const nr = r1 - r0 + 1, nc = c1 - c0 + 1;
            const T = Math.floor(Math.min((this.w - 14) / nc, (bottom - top - 10) / nr, 58));
            this.T = T;
            this.bx = Math.round((this.w - nc * T) / 2 - c0 * T);
            this.by = Math.round(top + (bottom - top - nr * T) / 2 - r0 * T);
            this.art = new Art(T, this.dpr);
            this.boardDirty = true;
            this._lock = null;
            this.topRows = [];
            for (let c = 0; c < m.cols; c++) this.topRows.push(m.topRow(c));
        }
        onResize() {
            this.clearChunks();
            if (this.mode === 'play' && this.model) this.layoutBoard();
        }

        buildSprites(dropIn) {
            const m = this.model;
            this.sprites = new Map();
            this.vgrid = [];
            this.vcells = [];
            for (let r = 0; r < m.rows; r++) {
                this.vgrid.push([]);
                this.vcells.push([]);
                for (let c = 0; c < m.cols; c++) {
                    const cell = m.cells[r][c];
                    this.vcells[r].push({ ...cell });
                    const k = m.grid[r][c];
                    if (k) {
                        const s = this.newSprite(k, r, c);
                        if (dropIn) {
                            s.y = r - m.rows - 1 - (m.rows - r) * 0.15;
                            s.path = [{ x: c, y: r }];
                            s.v = -2 - c * 0.35;
                        }
                        this.vgrid[r].push(k.id);
                    } else this.vgrid[r].push(null);
                }
            }
            this.boardDirty = true;
        }
        newSprite(k, r, c) {
            const s = { id: k.id, color: k.color, kind: k.kind, ingr: k.ingr || 0, x: c, y: r, scale: 1, alpha: 1, path: null, v: 0, squash: 0, dying: null, born: null, armed: !!k.armed, flash: 0 };
            this.sprites.set(k.id, s);
            return s;
        }

        buildGoalsHUD() {
            const g = this.L.goal;
            this.$goals.innerHTML = '';
            this.goalEls = {};
            const add = (key, src) => {
                const el = BG.el('div', 'cc-gitem', (src ? `<img src="${src}">` : '') + '<b>0</b><i class="cc-check"></i>');
                this.$goals.appendChild(el);
                this.goalEls[key] = el;
            };
            if (g.type === 'score') add('score', null);
            else if (g.type === 'jelly') add('jelly', Art.blockerIcon('jelly'));
            else if (g.type === 'ingredients') {
                const need = this.ingrNeed(g);
                for (const t of [0, 1]) if (need[t] > 0) add('ingr' + t, Art.icon(-1, K.ING, 64, t));
            }
            else for (const k in g.items) add(k, this.orderIcon(k));
            if (g.type === 'score') {
                this.goalEls.score.innerHTML = `<span class="cc-gstar">${BG.icon.star}</span><b>0</b><i class="cc-check"></i>`;
            }
            const s = this.L.stars;
            this.$hstars.forEach((e, i) => (e.style.left = Math.min(100, (s[i] / s[2]) * 100) + '%'));
        }

        applySnap(snap) {
            if (!snap) return;
            this.targetScore = snap.score;
            this.$moves.textContent = Math.max(0, snap.moves);
            this.$movesBox.classList.toggle('low', snap.moves <= 5);
            const g = this.L.goal;
            const set = (key, left) => {
                const el = this.goalEls[key];
                if (!el) return;
                const b = el.querySelector('b');
                const done = left <= 0;
                const txt = done ? '' : BG.fmt(left);
                if (b.textContent !== txt) {
                    b.textContent = txt;
                    el.classList.remove('bump');
                    void el.offsetWidth;
                    el.classList.add('bump');
                }
                el.classList.toggle('done', done);
            };
            if (g.type === 'score') set('score', Math.max(0, this.L.stars[0] - snap.score));
            else if (g.type === 'jelly') set('jelly', snap.jelly);
            else if (g.type === 'ingredients') {
                const need = this.ingrNeed(g), got = snap.ingrGot || [0, 0];
                set('ingr0', need[0] - got[0]);
                set('ingr1', need[1] - got[1]);
            }
            else for (const k in g.items) set(k, Math.max(0, g.items[k] - (snap.order[k] || 0)));
        }

        // ============================================================ GÜNCELLEME
        update(dt) {
            for (let i = this.tweens.length - 1; i >= 0; i--) {
                const tw = this.tweens[i];
                tw.t += dt;
                const k = Math.min(1, tw.t / tw.dur);
                tw.fn(k);
                if (k >= 1) {
                    this.tweens.splice(i, 1);
                    tw.res();
                }
            }
            if (this.mode === 'map') {
                this.updateMap(dt);
                this.checkWaiters();
                return;
            }
            if (!this.sprites) return;
            let landed = 0;
            for (const s of this.sprites.values()) {
                if (s.path) {
                    s.v = Math.min(s.v + 62 * dt, 17);
                    let step = Math.max(0, s.v) * dt;
                    while (step > 0 && s.path) {
                        const tg = s.path[0];
                        const dx = tg.x - s.x, dy = tg.y - s.y, d = Math.hypot(dx, dy);
                        if (d <= step) {
                            s.x = tg.x; s.y = tg.y; step -= d;
                            s.path.shift();
                            if (!s.path.length) { s.path = null; s.squash = 1; s.v = 0; landed++; }
                        } else {
                            s.x += (dx / d) * step; s.y += (dy / d) * step; step = 0;
                        }
                    }
                }
                if (s.squash > 0) s.squash = Math.max(0, s.squash - dt * 5);
                if (s.flash > 0) s.flash = Math.max(0, s.flash - dt * 3);
                if (s.dying) {
                    s.dying.t += dt;
                    const D = s.dying.how === 'merge' ? 0.18 : 0.26;
                    if (s.dying.to) {
                        const k = Math.min(1, s.dying.t / D);
                        s.x += (s.dying.to[1] - s.x) * Math.min(1, dt * 18);
                        s.y += (s.dying.to[0] - s.y) * Math.min(1, dt * 18);
                        s.scale = 1 - k * 0.6;
                        s.alpha = 1 - k * k;
                    } else {
                        const k = Math.min(1, s.dying.t / D);
                        s.scale = k < 0.3 ? 1 + k * 0.8 : (1.24) * (1 - (k - 0.3) / 0.7);
                        s.alpha = 1 - Math.max(0, k - 0.5) * 2;
                    }
                    if (s.dying.t >= D) this.sprites.delete(s.id);
                }
                if (s.born != null) {
                    s.born += dt;
                    s.scale = BG.ease.outBack(Math.min(1, s.born / 0.3));
                    if (s.born >= 0.3) { s.born = null; s.scale = 1; }
                }
            }
            if (landed && this.time - (this._lastDrop || 0) > 0.07) {
                this._lastDrop = this.time;
                BG.sfx('drop', Math.min(6, landed));
            }
            for (let i = this.fx.length - 1; i >= 0; i--) {
                const f = this.fx[i];
                f.t += dt;
                if (f.t >= f.dur) this.fx.splice(i, 1);
            }
            // skor sayacı
            if (this.dispScore < this.targetScore) {
                this.dispScore = Math.min(this.targetScore, this.dispScore + Math.max(40, (this.targetScore - this.dispScore) * dt * 6));
                this.$score.textContent = BG.fmt(this.dispScore);
                const s = this.L.stars;
                this.$bar.style.width = Math.min(100, (this.dispScore / s[2]) * 100) + '%';
                const st = this.dispScore >= s[2] ? 3 : this.dispScore >= s[1] ? 2 : this.dispScore >= s[0] ? 1 : 0;
                this.$hstars.forEach((e, i) => {
                    const on = i < st;
                    if (on && !e.classList.contains('on')) { BG.sfx('star', i); }
                    e.classList.toggle('on', on);
                });
            }
            // ipucu
            if (!this.busy && !this.ended && !this.boostMode) {
                this.idleT += dt;
                if (this.idleT > 5 && !this.hint) {
                    const mv = this.model.findMoves();
                    if (mv.length) this.hint = mv[Math.floor(Math.random() * mv.length)];
                }
            }
            this.checkWaiters();
        }
        checkWaiters() {
            for (let i = this.waiters.length - 1; i >= 0; i--) {
                if (this.waiters[i].cond()) {
                    const w = this.waiters[i];
                    this.waiters.splice(i, 1);
                    w.res();
                }
            }
        }
        waitUntil(cond) {
            return new Promise((res) => this.waiters.push({ cond, res }));
        }
        tween(dur, fn) {
            return new Promise((res) => this.tweens.push({ t: 0, dur, fn, res }));
        }
        anyMoving() {
            for (const s of this.sprites.values()) if (s.path) return true;
            return false;
        }

        // ============================================================ ÇİZİM
        render(ctx) {
            if (this.mode === 'map') {
                this.renderMap(ctx);
                this.particles.draw(ctx);
                this.texts.draw(ctx);
                return;
            }
            const w = this.w, T = this.T, m = this.model;
            // arka plan + tahta (önbellekli katmanlar)
            this.drawLayer(ctx, 'bg' + this.levelN, (c) => this.paintBg(c));
            if (this.boardDirty) {
                this.dropLayer('board');
                this.boardDirty = false;
            }
            this.drawLayer(ctx, 'board', (c) => this.paintBoard(c));
            // çıkış okları (malzeme bölümleri)
            if (this.L.goal.type === 'ingredients') {
                ctx.fillStyle = 'rgba(255,255,255,0.85)';
                for (let c = 0; c < m.cols; c++) {
                    for (let r = m.rows - 1; r >= 0; r--) {
                        if (!this.vcells[r][c].on) continue;
                        const x = this.bx + (c + 0.5) * T, y = this.by + (r + 1) * T + 6 + Math.sin(this.time * 5) * 2;
                        ctx.beginPath();
                        ctx.moveTo(x - 6, y);
                        ctx.lineTo(x + 6, y);
                        ctx.lineTo(x, y + 7);
                        ctx.closePath();
                        ctx.fill();
                        break;
                    }
                }
            }
            // şekerler
            ctx.save();
            ctx.beginPath();
            const b = this.bounds;
            ctx.rect(this.bx + b.c0 * T - 8, this.by + b.r0 * T - 4, (b.c1 - b.c0 + 1) * T + 16, (b.r1 - b.r0 + 1) * T + 12 + T);
            ctx.clip();
            const hintA = this.hint && this.hint[0], hintB = this.hint && this.hint[1];
            for (const s of this.sprites.values()) {
                if (s.dying && s.dying.to) continue;
                this.drawSprite(ctx, s, hintA, hintB);
            }
            for (const s of this.sprites.values()) if (s.dying && s.dying.to) this.drawSprite(ctx, s);
            ctx.restore();
            // kilitler (şekerin üstünde)
            for (let r = 0; r < m.rows; r++) for (let c = 0; c < m.cols; c++) {
                if (this.vcells[r][c].lock) ctx.drawImage(this.lockSprite(), this.bx + c * T - T * 0.1, this.by + r * T - T * 0.1, T * 1.2, T * 1.2);
            }
            // seçim
            if (this.selected) {
                const [r, c] = this.selected;
                const x = this.bx + c * T, y = this.by + r * T;
                ctx.lineWidth = 3;
                ctx.strokeStyle = `rgba(255,255,255,${0.6 + Math.sin(this.time * 10) * 0.3})`;
                BG.roundRect(ctx, x + 2, y + 2, T - 4, T - 4, T * 0.2);
                ctx.stroke();
            }
            this.renderFx(ctx);
            this.particles.draw(ctx);
            this.texts.draw(ctx);
        }

        paintBg(ctx) {
            const w = this.w, h = this.h;
            const g = ctx.createLinearGradient(0, 0, 0, h);
            g.addColorStop(0, this.ep.sky[0]);
            g.addColorStop(1, this.ep.sky[1]);
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, w, h);
            ctx.fillStyle = 'rgba(255,255,255,0.16)';
            for (const b of this.bokeh) {
                ctx.beginPath();
                ctx.arc(b.x * w, b.y * h, b.r, 0, Math.PI * 2);
                ctx.fill();
            }
        }
        paintBoard(ctx) {
            const T = this.T, m = this.model, pad = 4;
            ctx.fillStyle = 'rgba(40,10,70,0.5)';
            for (let r = 0; r < m.rows; r++) for (let c = 0; c < m.cols; c++) {
                if (!this.vcells[r][c].on) continue;
                BG.roundRect(ctx, this.bx + c * T - pad, this.by + r * T - pad, T + pad * 2, T + pad * 2, T * 0.25);
                ctx.fill();
            }
            for (let r = 0; r < m.rows; r++) for (let c = 0; c < m.cols; c++) {
                const vc = this.vcells[r][c];
                if (!vc.on) continue;
                const x = this.bx + c * T, y = this.by + r * T;
                ctx.fillStyle = (r + c) % 2 ? 'rgba(255,255,255,0.13)' : 'rgba(255,255,255,0.2)';
                BG.roundRect(ctx, x + 1, y + 1, T - 2, T - 2, T * 0.16);
                ctx.fill();
                if (vc.jelly > 0) Art.drawJelly(ctx, x, y, T, vc.jelly);
                if (vc.frost > 0) Art.drawFrost(ctx, x, y, T, vc.frost);
                else if (vc.choc) Art.drawChoc(ctx, x, y, T);
            }
        }
        lockSprite() {
            if (!this._lock || this._lockT !== this.T) {
                const T = this.T;
                this._lockT = T;
                this._lock = BG.sprite(T * 1.2, T * 1.2, this.dpr, (x) => Art.drawLock(x, T * 0.1, T * 0.1, T));
            }
            return this._lock;
        }

        drawSprite(ctx, s, hintA, hintB) {
            const T = this.T;
            let ox = 0, oy = 0;
            if (hintA && !this.busy) {
                const [ar, ac] = hintA, [br, bc] = hintB;
                const ph = Math.max(0, Math.sin(this.time * 9)) * 0.12;
                if (Math.round(s.y) === ar && Math.round(s.x) === ac && !s.path) { ox = (bc - ac) * ph; oy = (br - ar) * ph; }
                else if (Math.round(s.y) === br && Math.round(s.x) === bc && !s.path) { ox = (ac - bc) * ph; oy = (ar - br) * ph; }
            }
            const cx = this.bx + (s.x + 0.5 + ox) * T, cy = this.by + (s.y + 0.5 + oy) * T;
            let alpha = s.alpha;
            const top = this.topRows[Math.round(s.x)] || 0;
            if (s.y < top) alpha *= BG.clamp(1 - (top - s.y) * 1.4, 0, 1);
            if (alpha <= 0.01) return;
            const img = this.art.get(s.color, s.kind, s.ingr);
            const size = (img.width / this.dpr) * s.scale;
            let sx = 1, sy = 1;
            if (s.squash > 0) { sx = 1 + s.squash * 0.12; sy = 1 - s.squash * 0.14; }
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.translate(cx, cy + (1 - sy) * T * 0.3);
            if (s.armed) {
                const p = 1 + Math.sin(this.time * 18) * 0.08;
                sx *= p; sy *= p;
                ctx.shadowColor = '#fff';
                ctx.shadowBlur = 16;
            }
            if (this.selected && Math.round(s.y) === this.selected[0] && Math.round(s.x) === this.selected[1] && !s.path) {
                const p = 1.08 + Math.sin(this.time * 10) * 0.04;
                sx *= p; sy *= p;
            }
            if (s.kind === K.BOMB) ctx.rotate(this.time * 1.2);
            ctx.scale(sx, sy);
            ctx.drawImage(img, -size / 2, -size / 2, size, size);
            if (s.flash > 0) {
                ctx.globalCompositeOperation = 'lighter';
                ctx.globalAlpha = s.flash * 0.8;
                ctx.drawImage(img, -size / 2, -size / 2, size, size);
            }
            ctx.restore();
        }

        cellCenter(r, c) {
            return [this.bx + (c + 0.5) * this.T, this.by + (r + 0.5) * this.T];
        }

        renderFx(ctx) {
            const T = this.T, b = this.bounds;
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            for (const f of this.fx) {
                const k = f.t / f.dur;
                if (f.type === 'beam') {
                    const grow = BG.ease.outCubic(Math.min(1, f.t / 0.22));
                    const fade = k < 0.5 ? 1 : 1 - (k - 0.5) / 0.5;
                    const [cx, cy] = this.cellCenter(f.r, f.c);
                    const th = T * (f.wide ? 0.95 : 0.62) * (0.6 + 0.4 * fade);
                    const col = COLORS[f.color] || '#ffffff';
                    if (f.dir === 'row') {
                        const x0 = this.bx + b.c0 * T - T * 0.5, x1 = this.bx + (b.c1 + 1) * T + T * 0.5;
                        const half = (x1 - x0) * grow;
                        const g = ctx.createLinearGradient(0, cy - th / 2, 0, cy + th / 2);
                        g.addColorStop(0, BG.rgba(col, 0));
                        g.addColorStop(0.5, `rgba(255,255,255,${fade})`);
                        g.addColorStop(1, BG.rgba(col, 0));
                        ctx.fillStyle = g;
                        ctx.fillRect(Math.max(x0, cx - half), cy - th / 2, Math.min(x1, cx + half) - Math.max(x0, cx - half), th);
                    } else {
                        const y0 = this.by + b.r0 * T - T * 0.5, y1 = this.by + (b.r1 + 1) * T + T * 0.5;
                        const half = (y1 - y0) * grow;
                        const g = ctx.createLinearGradient(cx - th / 2, 0, cx + th / 2, 0);
                        g.addColorStop(0, BG.rgba(col, 0));
                        g.addColorStop(0.5, `rgba(255,255,255,${fade})`);
                        g.addColorStop(1, BG.rgba(col, 0));
                        ctx.fillStyle = g;
                        ctx.fillRect(cx - th / 2, Math.max(y0, cy - half), th, Math.min(y1, cy + half) - Math.max(y0, cy - half));
                    }
                } else if (f.type === 'bolt') {
                    const [x0, y0] = f.from, [x1, y1] = f.to;
                    const a = 1 - k;
                    ctx.strokeStyle = BG.rgba(f.col || '#ffffff', a);
                    ctx.lineWidth = 5 * a + 1;
                    ctx.lineCap = 'round';
                    ctx.beginPath();
                    ctx.moveTo(x0, y0);
                    const segs = 6;
                    for (let i = 1; i < segs; i++) {
                        const t = i / segs;
                        ctx.lineTo(x0 + (x1 - x0) * t + (Math.random() - 0.5) * T * 0.4, y0 + (y1 - y0) * t + (Math.random() - 0.5) * T * 0.4);
                    }
                    ctx.lineTo(x1, y1);
                    ctx.stroke();
                    ctx.strokeStyle = `rgba(255,255,255,${a})`;
                    ctx.lineWidth = 1.6;
                    ctx.stroke();
                } else if (f.type === 'flash') {
                    ctx.fillStyle = `rgba(255,255,255,${(1 - k) * (f.a || 0.6)})`;
                    ctx.fillRect(0, 0, this.w, this.h);
                } else if (f.type === 'glow') {
                    const r = f.r0 + (f.r1 - f.r0) * BG.ease.outCubic(k);
                    const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, r);
                    g.addColorStop(0, `rgba(255,255,255,${(1 - k) * 0.9})`);
                    g.addColorStop(0.5, BG.rgba(f.col || '#ffd0f0', (1 - k) * 0.5));
                    g.addColorStop(1, 'rgba(255,255,255,0)');
                    ctx.fillStyle = g;
                    ctx.beginPath();
                    ctx.arc(f.x, f.y, r, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
            ctx.restore();
            // yazılar (normal karışım)
            for (const f of this.fx) {
                if (f.type !== 'word') continue;
                const k = f.t / f.dur;
                const s = k < 0.18 ? BG.ease.outBack(k / 0.18) : 1;
                const a = k > 0.75 ? 1 - (k - 0.75) / 0.25 : 1;
                const y = this.by + ((this.bounds.r0 + this.bounds.r1 + 1) / 2) * this.T - k * 30;
                ctx.save();
                ctx.globalAlpha = a;
                ctx.translate(this.w / 2, y);
                ctx.scale(s, s);
                ctx.rotate(-0.06);
                const size = f.big ? 54 : 46;
                ctx.font = `700 ${size}px Fredoka, sans-serif`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.lineJoin = 'round';
                ctx.lineWidth = 12;
                ctx.strokeStyle = '#5A1580';
                ctx.strokeText(f.text, 0, 0);
                ctx.lineWidth = 5;
                ctx.strokeStyle = '#fff';
                ctx.strokeText(f.text, 0, 0);
                const g = ctx.createLinearGradient(0, -size / 2, 0, size / 2);
                g.addColorStop(0, f.big ? '#FFF27A' : '#FFE0F4');
                g.addColorStop(1, f.big ? '#FF7A1A' : '#FF4FAE');
                ctx.fillStyle = g;
                ctx.fillText(f.text, 0, 0);
                ctx.restore();
            }
        }

        // ============================================================ GİRİŞ
        onDown(x, y) {
            if (this.mode === 'map') return this.mapDown(x, y);
            if (this.busy || this.ended) return;
            this.idleT = 0;
            this.hint = null;
            const cell = this.cellAt(x, y);
            if (!cell) { this.selected = null; return; }
            if (this.boostMode === 'hammer') { this.doHammer(cell); return; }
            if (this.selected && Math.abs(this.selected[0] - cell[0]) + Math.abs(this.selected[1] - cell[1]) === 1) {
                const a = this.selected;
                this.selected = null;
                this.doSwap(a, cell);
                return;
            }
            const m = this.model;
            if (m.movable(cell[0], cell[1])) {
                this.selected = cell;
                this.dragStart = { x, y, cell };
                BG.haptic(8);
            } else {
                this.selected = null;
                if (m.cells[cell[0]][cell[1]].lock) { BG.sfx('bad'); this.wiggle(cell); }
            }
        }
        onMove(x, y) {
            if (this.mode === 'map') return this.mapMove(x, y);
            const d = this.dragStart;
            if (!d || this.busy) return;
            const dx = x - d.x, dy = y - d.y;
            if (Math.max(Math.abs(dx), Math.abs(dy)) > this.T * 0.38) {
                const [r, c] = d.cell;
                const t = Math.abs(dx) > Math.abs(dy) ? [r, c + Math.sign(dx)] : [r + Math.sign(dy), c];
                this.dragStart = null;
                this.selected = null;
                this.doSwap(d.cell, t);
            }
        }
        onUp() {
            if (this.mode === 'map') return this.mapUp();
            this.dragStart = null;
        }
        onTap(x, y) {
            if (this.mode === 'map') this.mapTap(x, y);
        }
        cellAt(x, y) {
            const c = Math.floor((x - this.bx) / this.T), r = Math.floor((y - this.by) / this.T);
            if (r < 0 || c < 0 || r >= this.model.rows || c >= this.model.cols) return null;
            if (!this.model.cells[r][c].on) return null;
            return [r, c];
        }
        wiggle([r, c]) {
            const id = this.vgrid[r][c];
            const s = id && this.sprites.get(id);
            if (!s) return;
            const x0 = s.x;
            this.tween(0.3, (k) => { s.x = x0 + Math.sin(k * Math.PI * 4) * 0.08 * (1 - k); });
        }

        // ============================================================ HAMLELER
        async doSwap(a, b) {
            const m = this.model;
            if (!m.inb(b[0], b[1]) || !m.cells[b[0]][b[1]].on) return;
            if (!m.movable(a[0], a[1]) || !m.movable(b[0], b[1])) {
                BG.sfx('bad');
                this.wiggle(a);
                return;
            }
            const free = this.boostMode === 'swap';
            this.busy = true;
            const tok = this.token;
            const res = m.trySwap(a, b, free);
            if (!res.ok) {
                BG.sfx('swap');
                await this.animSwap(a, b);
                BG.sfx('bad');
                BG.haptic(30);
                await this.animSwap(a, b);
                if (tok === this.token) this.busy = false;
                return;
            }
            if (free) {
                this.prog.boosters.swap--;
                this.saveProg();
                this.setBoosterMode(null);
            }
            BG.haptic(12);
            await this.playPhases(res.phases, tok);
            if (tok === this.token) this.afterMove();
        }
        async doHammer(cell) {
            const tok = this.token;
            const [cx, cy] = this.cellCenter(cell[0], cell[1]);
            const phases = this.model.boosterHammer(cell[0], cell[1]);
            if (!phases) { BG.sfx('bad'); return; }
            this.busy = true;
            this.prog.boosters.hammer--;
            this.saveProg();
            this.setBoosterMode(null);
            this.fx.push({ type: 'glow', x: cx, y: cy, r0: 4, r1: this.T * 1.6, t: 0, dur: 0.4, col: '#FF4F8B' });
            this.shake(5, 0.2);
            BG.sfx('thud');
            BG.haptic(40);
            await this.playPhases(phases, tok);
            if (tok === this.token) this.afterMove();
        }
        async useBooster(key) {
            if (this.busy || this.ended) return;
            BG.sfx('tap');
            if ((this.prog.boosters[key] || 0) <= 0) {
                this.toastHint('Bu güçlendirici bitti. Bölüm kazanarak yenisini kazan!');
                return;
            }
            if (key === 'shuffle') {
                const tok = this.token;
                this.busy = true;
                this.prog.boosters.shuffle--;
                this.saveProg();
                this.refreshBoosters();
                const phases = this.model.boosterShuffle();
                await this.playPhases(phases, tok);
                if (tok === this.token) this.afterMove();
                return;
            }
            this.setBoosterMode(this.boostMode === key ? null : key);
        }
        setBoosterMode(key) {
            this.boostMode = key;
            this.selected = null;
            this.hint = null;
            this.idleT = 0;
            if (key) {
                this.$tip.querySelector('span').textContent = BOOSTERS[key].tip;
                this.$tip.classList.add('show');
            } else this.$tip.classList.remove('show');
            this.refreshBoosters();
        }
        toastHint(msg) {
            this.$tip.querySelector('span').textContent = msg;
            this.$tip.classList.add('show', 'info');
            clearTimeout(this._tipT);
            this._tipT = setTimeout(() => this.$tip.classList.remove('show', 'info'), 1800);
        }

        async afterMove() {
            const m = this.model;
            const st = m.status();
            if (st === 'won') {
                this.ended = true;
                const tok = this.token;
                await this.wait(0.35);
                if (tok !== this.token) return;
                let hasSpecial = false;
                for (const s of this.sprites.values()) if (s.kind !== K.N && s.kind !== K.ING) hasSpecial = true;
                if (m.movesLeft > 0 || hasSpecial) {
                    const ph = m.sugarCrush();
                    this.timeScale = 1.7;
                    await this.playPhases(ph, tok);
                    this.timeScale = 1;
                    if (tok !== this.token) return;
                }
                this.applySnap({ score: m.score, jelly: m.jellyLeft, ingr: m.ingrCollected, ingrGot: m.ingrGot, order: m.order, moves: 0 });
                await this.wait(0.6);
                if (tok !== this.token) return;
                this.levelWon();
            } else if (st === 'lost') {
                this.ended = true;
                const tok = this.token;
                await this.wait(0.5);
                if (tok !== this.token) return;
                this.levelLost();
            } else {
                this.busy = false;
                this.idleT = 0;
            }
        }

        saveProg() {
            BG.store.set('candy', this.prog);
        }

        levelWon() {
            const n = this.levelN, m = this.model;
            const stars = m.starsFor();
            const prev = this.prog.stars[n] || 0;
            this.prog.stars[n] = Math.max(prev, stars);
            this.prog.best[n] = Math.max(this.prog.best[n] || 0, m.score);
            let reward = null;
            if (!prev) {
                const keys = ['hammer', 'swap', 'shuffle', 'extra'];
                const key = keys[Math.floor(Math.random() * keys.length)];
                this.prog.boosters[key] = (this.prog.boosters[key] || 0) + 1;
                reward = key;
            }
            if (n >= this.prog.unlocked && n < this.levels.length) {
                this.prog.unlocked = n + 1;
                this.pendingUnlockAnim = n + 1;
            }
            this.saveProg();
            let total = 0;
            for (const k in this.prog.stars) total += this.prog.stars[k];
            BG.store.set('best.candy', total);
            BG.sfx('win');
            BG.haptic(60);
            for (let i = 0; i < 4; i++) {
                this.after(i * 0.25, () => this.particles.emit(BG.rand(40, this.w - 40), BG.rand(this.h * 0.2, this.h * 0.5), { count: 40, colors: ['#FF4F8B', '#FFD23F', '#4FC3F7', '#7CFF8A', '#C77DFF', '#fff'], speed: [100, 380], shape: 'square', size: [4, 8], gravity: 500, life: [0.9, 1.6] }));
            }
            const hasNext = n < this.levels.length;
            this.panel({
                cls: 'cc-winpanel',
                badge: 'Tebrikler!',
                title: `Seviye ${n} Tamamlandı`,
                stars,
                stats: [{ label: 'Skor', value: BG.fmt(m.score), hl: true }, { label: 'En İyi', value: BG.fmt(this.prog.best[n]) }],
                html: reward ? `<div class="cc-reward"><div class="cc-bicon">${BOOSTER_SVG[reward]}</div><span>Ödül: <b>${BOOSTERS[reward].name} +1</b></span></div>` : '',
                buttons: [
                    hasNext ? { label: 'Sonraki Seviye', icon: 'next', kind: 'primary', action: () => this.startLevel(n + 1) } : { label: 'Haritaya Dön', icon: 'map', kind: 'primary', action: () => this.showMap() },
                    { label: 'Harita', icon: 'map', kind: 'secondary', action: () => this.showMap() },
                    { label: 'Tekrar Oyna', icon: 'restart', kind: 'ghost', action: () => this.startLevel(n) },
                ],
            });
        }

        levelLost() {
            const n = this.levelN, m = this.model;
            BG.sfx('lose');
            BG.haptic(80);
            const extra = this.prog.boosters.extra || 0;
            const gh = this.goalHTML(this.L, false);
            const btns = [];
            if (extra > 0) {
                btns.push({
                    label: `+5 Hamle (${extra} adet)`, icon: 'play', kind: 'primary', action: () => {
                        this.prog.boosters.extra--;
                        this.saveProg();
                        this.closePanel();
                        m.movesLeft += 5;
                        this.applySnap({ score: m.score, jelly: m.jellyLeft, ingr: m.ingrCollected, ingrGot: m.ingrGot, order: m.order, moves: m.movesLeft });
                        this.ended = false;
                        this.busy = false;
                        BG.sfx('power');
                    },
                });
            }
            btns.push({ label: 'Tekrar Dene', icon: 'restart', kind: extra > 0 ? 'secondary' : 'primary', action: () => this.startLevel(n) });
            btns.push({ label: 'Harita', icon: 'map', kind: 'ghost', action: () => this.showMap() });
            this.panel({
                cls: 'cc-losepanel',
                title: 'Hamlen Bitti!',
                subtitle: this.L.goal.type === 'score' ? `Hedef: ${BG.fmt(this.L.stars[0])} puan — Skorun: ${BG.fmt(m.score)}` : 'Hedefi tamamlamana çok az kaldı:',
                html: this.L.goal.type === 'score' ? '' : `<div class="cc-goalbox small">${this.remainingIcons()}</div><p class="cc-goaltext">${gh.text}</p>`,
                buttons: btns,
            });
        }
        remainingIcons() {
            const m = this.model, g = this.L.goal;
            const item = (src, n) => `<div class="cc-gi"><img src="${src}" width="34" height="34"><b>${n}</b></div>`;
            if (g.type === 'jelly') return item(Art.blockerIcon('jelly'), m.jellyLeft);
            if (g.type === 'ingredients') {
                const need = this.ingrNeed(g);
                return [0, 1].filter((t) => need[t] - m.ingrGot[t] > 0).map((t) => item(Art.icon(-1, K.ING, 64, t), need[t] - m.ingrGot[t])).join('');
            }
            let s = '';
            for (const k in g.items) {
                const left = Math.max(0, g.items[k] - m.order[k]);
                if (left > 0) s += item(this.orderIcon(k), left);
            }
            return s;
        }

        // ============================================================ FAZ OYNATICI
        later(sec, fn) {
            const tok = this.token;
            this.after(sec, () => { if (tok === this.token) fn(); });
        }
        async playPhases(phases, tok) {
            for (const ph of phases) {
                if (tok !== this.token) return;
                switch (ph.t) {
                    case 'swap': {
                        BG.sfx('swap');
                        await this.animSwap(ph.a, ph.b);
                        break;
                    }
                    case 'clear': await this.animClear(ph); break;
                    case 'fall': await this.animFall(ph); break;
                    case 'collect': await this.animCollect(ph); break;
                    case 'transform': await this.animTransform(ph); break;
                    case 'shuffle': await this.animShuffle(ph); break;
                    case 'choc': await this.animChoc(ph); break;
                    case 'combo': this.comboWord(ph.n); break;
                    case 'text':
                        this.fx.push({ type: 'word', text: ph.text, big: ph.big, t: 0, dur: 1.6 });
                        BG.sfx('magic');
                        BG.haptic(50);
                        await this.wait(1.0);
                        break;
                    default:
                }
                if (tok !== this.token) return;
                if (ph.snap) this.applySnap(ph.snap);
            }
        }
        comboWord(n) {
            const w = COMBO_WORDS[Math.min(n, COMBO_WORDS.length - 1)];
            if (!w || this._lastWord === this.time) return;
            this._lastWord = this.time;
            for (let i = this.fx.length - 1; i >= 0; i--) if (this.fx[i].type === 'word' && !this.fx[i].big) this.fx.splice(i, 1);
            this.fx.push({ type: 'word', text: w, t: 0, dur: 1.1 });
            BG.sfx('magic');
        }
        async animSwap(a, b) {
            const ia = this.vgrid[a[0]][a[1]], ib = this.vgrid[b[0]][b[1]];
            const sa = this.sprites.get(ia), sb = this.sprites.get(ib);
            if (!sa || !sb) return;
            await this.tween(0.16, (k) => {
                const e = BG.ease.inOutQuad(k);
                sa.x = a[1] + (b[1] - a[1]) * e; sa.y = a[0] + (b[0] - a[0]) * e;
                sb.x = b[1] + (a[1] - b[1]) * e; sb.y = b[0] + (a[0] - b[0]) * e;
            });
            this.vgrid[a[0]][a[1]] = ib;
            this.vgrid[b[0]][b[1]] = ia;
        }
        burst(r, c, color, kind, how) {
            const [x, y] = this.cellCenter(r, c);
            const col = COLORS[color] || '#FFE9A8';
            this.particles.emit(x, y, { count: how === 'zap' ? 7 : 10, colors: [col, BG.shade(col, 0.5), '#fff'], speed: [60, 220], size: [2, 4.5], life: [0.35, 0.7], gravity: 380 });
            if (Math.random() < 0.5) this.particles.emit(x, y, { count: 2, color: '#fff', shape: 'star', size: [3, 6], speed: [30, 120], life: [0.4, 0.8], gravity: 100 });
            if (kind !== K.N) this.fx.push({ type: 'glow', x, y, r0: 4, r1: this.T * 1.3, t: 0, dur: 0.35, col });
        }
        async animClear(ph) {
            let maxD = 0;
            const pitch = Math.min(10, ph.cascade * 2);
            let popN = 0;
            for (const it of ph.removed) {
                maxD = Math.max(maxD, it.delay);
                this.later(it.delay, () => {
                    const s = this.sprites.get(it.id);
                    if (this.vgrid[it.r][it.c] === it.id) this.vgrid[it.r][it.c] = null;
                    if (!s) return;
                    s.dying = { t: 0, how: it.how, to: it.to };
                    if (it.how !== 'merge' || !it.to) this.burst(it.r, it.c, it.color, it.kind, it.how);
                    if (this.time - (this._lastPop || 0) > 0.045) {
                        this._lastPop = this.time;
                        BG.sfx('pop', pitch + (popN++ % 3));
                    }
                });
            }
            for (const f of ph.fx) {
                maxD = Math.max(maxD, f.delay);
                this.later(f.delay, () => this.startFx(f));
            }
            for (const c of ph.cells) {
                maxD = Math.max(maxD, c.delay);
                this.later(c.delay, () => this.applyCell(c));
            }
            this.later(0.1, () => {
                for (const sc of ph.scores) {
                    if (sc.pts < 50) continue;
                    const [x, y] = this.cellCenter(sc.r, sc.c);
                    this.texts.add(x, y, BG.fmt(sc.pts), { color: sc.color != null && sc.color >= 0 ? BG.shade(COLORS[sc.color], 0.35) : '#fff', size: sc.pts >= 1000 ? 20 : 16, vy: -40, life: 0.8, stroke: 'rgba(60,0,60,0.6)' });
                }
            });
            await this.wait(Math.min(maxD, 2.8) + 0.24);
            if (ph.created.length) {
                for (const cr of ph.created) {
                    const s = this.newSprite(cr, cr.r, cr.c);
                    s.born = 0;
                    s.scale = 0;
                    this.vgrid[cr.r][cr.c] = cr.id;
                    const [x, y] = this.cellCenter(cr.r, cr.c);
                    this.particles.ring(x, y, '#fff', this.T * 0.9, 0.4, 4);
                }
                BG.sfx(ph.created.some((c) => c.kind === K.BOMB) ? 'magic' : 'power');
                await this.wait(0.2);
            }
        }
        startFx(f) {
            const T = this.T;
            const [x, y] = this.cellCenter(f.r, f.c);
            switch (f.k) {
                case 'row':
                case 'col':
                    this.fx.push({ type: 'beam', dir: f.k, r: f.r, c: f.c, color: f.color, wide: f.wide, t: 0, dur: 0.45 });
                    BG.sfx('zap');
                    BG.haptic(25);
                    break;
                case 'boom':
                    this.fx.push({ type: 'glow', x, y, r0: T * 0.3, r1: T * (1.6 + f.radius), t: 0, dur: 0.45, col: COLORS[f.color] });
                    this.particles.ring(x, y, '#fff', T * (1.5 + f.radius), 0.4, 6);
                    this.particles.emit(x, y, { count: 18, colors: [COLORS[f.color] || '#fff', '#fff'], speed: [120, 320], size: [2, 5], life: [0.4, 0.8], shape: 'spark', glow: true, gravity: 0 });
                    this.shake(4 + f.radius * 3, 0.25);
                    BG.sfx(f.radius > 1 ? 'boom' : 'smallboom');
                    BG.haptic(45);
                    break;
                case 'bomb': {
                    this.fx.push({ type: 'glow', x, y, r0: T * 0.3, r1: T * 2, t: 0, dur: 0.6, col: '#ffffff' });
                    for (const [r, c] of f.targets) {
                        const [tx, ty] = this.cellCenter(r, c);
                        this.fx.push({ type: 'bolt', from: [x, y], to: [tx, ty], col: COLORS[f.color] || '#fff', t: 0, dur: 0.5 });
                    }
                    BG.sfx('zap');
                    BG.sfx('magic');
                    BG.haptic(60);
                    break;
                }
                case 'bigbomb':
                    this.fx.push({ type: 'flash', t: 0, dur: 0.6, a: 0.85 });
                    this.fx.push({ type: 'glow', x, y, r0: T, r1: this.w, t: 0, dur: 0.8, col: '#ffe0ff' });
                    this.shake(12, 0.6);
                    BG.sfx('boom');
                    BG.haptic(120);
                    break;
                case 'arm': {
                    const s = this.sprites.get(f.id);
                    if (s) s.armed = true;
                    break;
                }
                default:
            }
        }
        applyCell(c) {
            const vc = this.vcells[c.r][c.c];
            const [x, y] = this.cellCenter(c.r, c.c);
            if (c.frost < vc.frost) {
                this.particles.emit(x, y, { count: 12, colors: ['#fff', '#DDEFFF', '#FFC6E0'], shape: 'square', size: [3, 6], speed: [60, 200], life: [0.4, 0.8], gravity: 500 });
                BG.sfx('clank');
            }
            if (!c.choc && vc.choc) {
                this.particles.emit(x, y, { count: 12, colors: ['#7A3E15', '#4A220A', '#A0602D'], shape: 'square', size: [3, 6], speed: [60, 200], life: [0.4, 0.8], gravity: 500 });
                BG.sfx('thud');
            }
            if (!c.lock && vc.lock) {
                this.particles.emit(x, y, { count: 10, colors: ['#2A1533', '#4A2B57'], shape: 'spark', size: [3, 5], speed: [80, 220], life: [0.3, 0.6], gravity: 300 });
                BG.sfx('clank');
            }
            if (c.jelly < vc.jelly) {
                this.particles.emit(x, y, { count: 10, colors: ['#FF8AD0', '#FF4FAE', '#fff'], speed: [50, 160], size: [2, 5], life: [0.4, 0.7], gravity: 300 });
            }
            Object.assign(vc, { jelly: c.jelly, frost: c.frost, choc: c.choc, lock: c.lock });
            this.boardDirty = true;
        }
        async animFall(ph) {
            for (const mv of ph.moves) {
                const [r0, c0] = mv.path[0];
                if (this.vgrid[r0][c0] === mv.id) this.vgrid[r0][c0] = null;
            }
            for (const mv of ph.moves) {
                const s = this.sprites.get(mv.id);
                const end = mv.path[mv.path.length - 1];
                this.vgrid[end[0]][end[1]] = mv.id;
                if (!s) continue;
                s.path = mv.path.slice(1).map(([r, c]) => ({ x: c, y: r }));
                s.v = 0;
            }
            for (const sp of ph.spawns) {
                const s = this.newSprite(sp, sp.from[0], sp.from[1]);
                s.path = sp.path.slice(1).map(([r, c]) => ({ x: c, y: r }));
                s.v = 0;
                const end = sp.path[sp.path.length - 1];
                this.vgrid[end[0]][end[1]] = sp.id;
            }
            await this.waitUntil(() => !this.anyMoving());
        }
        async animCollect(ph) {
            for (const it of ph.items) {
                const s = this.sprites.get(it.id);
                if (this.vgrid[it.r][it.c] === it.id) this.vgrid[it.r][it.c] = null;
                const [x, y] = this.cellCenter(it.r, it.c);
                this.particles.emit(x, y, { count: 24, colors: ['#FFD23F', '#fff', '#FF8AD0'], shape: 'star', size: [3, 7], speed: [80, 260], life: [0.5, 1], gravity: 200 });
                this.texts.add(x, y - 10, '+10.000', { color: '#FFE27A', size: 20 });
                if (s) {
                    const y0 = s.y;
                    this.tween(0.45, (k) => { s.y = y0 + k * 1.2; s.alpha = 1 - k; s.scale = 1 + k * 0.3; }).then(() => this.sprites.delete(s.id));
                }
            }
            BG.sfx('coin');
            BG.sfx('power');
            BG.haptic(40);
            await this.wait(0.45);
        }
        async animTransform(ph) {
            let maxD = 0;
            ph.items.forEach((it, i) => {
                const d = it.delay != null ? it.delay : i * 0.06;
                maxD = Math.max(maxD, d);
                this.later(d, () => {
                    const s = this.sprites.get(it.id);
                    if (!s) return;
                    s.kind = it.kind;
                    s.flash = 1;
                    const [x, y] = this.cellCenter(it.r, it.c);
                    this.particles.ring(x, y, '#fff', this.T * 0.8, 0.35, 3);
                    if (ph.from) {
                        const [fx, fy] = this.cellCenter(ph.from[0], ph.from[1]);
                        this.fx.push({ type: 'bolt', from: [fx, fy], to: [x, y], col: COLORS[ph.color] || '#fff', t: 0, dur: 0.5 });
                    }
                    if (ph.sugar) BG.sfx('pop', 6 + (i % 6));
                });
            });
            if (!ph.sugar) BG.sfx('magic');
            await this.wait(maxD + 0.35);
        }
        async animShuffle(ph) {
            this.fx.push({ type: 'word', text: 'Karıştır!', t: 0, dur: 1.0 });
            BG.sfx('whoosh');
            const starts = new Map();
            for (const it of ph.items) {
                const s = this.sprites.get(it.id);
                if (s) starts.set(it.id, { s, x0: s.x, y0: s.y, x1: it.c, y1: it.r });
            }
            for (const it of ph.items) this.vgrid[it.r][it.c] = it.id;
            const cx = (this.bounds.c0 + this.bounds.c1) / 2, cy = (this.bounds.r0 + this.bounds.r1) / 2;
            await this.tween(0.7, (k) => {
                for (const v of starts.values()) {
                    const e = BG.ease.inOutQuad(k);
                    const pull = Math.sin(k * Math.PI) * 0.6;
                    v.s.x = BG.lerp(v.x0, v.x1, e) * (1 - pull) + cx * pull;
                    v.s.y = BG.lerp(v.y0, v.y1, e) * (1 - pull) + cy * pull;
                }
            });
            for (const it of ph.items) {
                const s = this.sprites.get(it.id);
                if (s) { s.color = it.color; s.kind = it.kind; }
            }
        }
        async animChoc(ph) {
            const [r, c] = ph.to;
            const s = this.sprites.get(ph.id);
            if (this.vgrid[r][c] === ph.id) this.vgrid[r][c] = null;
            if (s) s.dying = { t: 0, how: 'pop' };
            this.vcells[r][c].choc = true;
            this.boardDirty = true;
            const [x, y] = this.cellCenter(r, c);
            this.particles.emit(x, y, { count: 12, colors: ['#7A3E15', '#A0602D'], speed: [40, 140], size: [2, 5] });
            BG.sfx('splat');
            await this.wait(0.3);
        }

        // ============================================================ DURAKLATMA / ÇIKIŞ
        canPause() {
            return this.mode === 'play' && !this.ended;
        }
        onBack() {
            if (this.panelEl && this.panelEl.dataset.dismiss === 'close') { this.closePanel(); return; }
            if (this.mode === 'map') { this.exit(); return; }
            if (this.boostMode) { this.setBoosterMode(null); return; }
            if (this.panelEl && this.panelEl.dataset.dismiss === 'resume') { this.resume(); return; }
            if (this.ended) { this.showMap(); return; }
            this.pause();
        }
        pause() {
            if (this.paused || !this.canPause()) return;
            this.paused = true;
            this.panel({
                title: 'Duraklatıldı',
                subtitle: `Seviye ${this.levelN}`,
                dismiss: 'resume',
                buttons: [
                    { label: 'Devam Et', icon: 'play', kind: 'primary', action: () => this.resume() },
                    { label: 'Yeniden Başlat', icon: 'restart', kind: 'secondary', action: () => { this.paused = false; this.startLevel(this.levelN); } },
                    { label: 'Haritaya Dön', icon: 'map', kind: 'ghost', action: () => { this.paused = false; this.showMap(); } },
                ],
            });
        }
        restart() {
            if (this.mode === 'play') this.startLevel(this.levelN);
        }
    }

    BG.register('candy', CandySaga);
    window.CandySaga = CandySaga;
})();
