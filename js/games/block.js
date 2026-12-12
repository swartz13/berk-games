/**
 * Blok Bulmaca — 8x8 tahta, 3 parçalık tepsi, sürükle-bırak, satır/sütun patlatma, kombo serisi.
 */
(function () {
    'use strict';
    const N = 8;
    const COLORS = ['#FF4F8B', '#FFB020', '#FFE14D', '#3DDC84', '#26C6FF', '#7C5CFF', '#FF6A3D'];

    // parça şekilleri (hücre koordinatları)
    const SHAPES = [
        { c: [[0, 0]], w: 3 },
        { c: [[0, 0], [0, 1]], w: 5 }, { c: [[0, 0], [1, 0]], w: 5 },
        { c: [[0, 0], [0, 1], [0, 2]], w: 6 }, { c: [[0, 0], [1, 0], [2, 0]], w: 6 },
        { c: [[0, 0], [0, 1], [0, 2], [0, 3]], w: 4 }, { c: [[0, 0], [1, 0], [2, 0], [3, 0]], w: 4 },
        { c: [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]], w: 2 }, { c: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]], w: 2 },
        { c: [[0, 0], [0, 1], [1, 0], [1, 1]], w: 6 },
        { c: [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2], [2, 0], [2, 1], [2, 2]], w: 2 },
        { c: [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2]], w: 2 }, { c: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]], w: 2 },
        // küçük L (2x2 eksik)
        { c: [[0, 0], [1, 0], [1, 1]], w: 4 }, { c: [[0, 1], [1, 0], [1, 1]], w: 4 }, { c: [[0, 0], [0, 1], [1, 0]], w: 4 }, { c: [[0, 0], [0, 1], [1, 1]], w: 4 },
        // büyük L (3x3 köşe)
        { c: [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]], w: 2 }, { c: [[0, 2], [1, 2], [2, 0], [2, 1], [2, 2]], w: 2 },
        { c: [[0, 0], [0, 1], [0, 2], [1, 0], [2, 0]], w: 2 }, { c: [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]], w: 2 },
        // L (3+1)
        { c: [[0, 0], [1, 0], [2, 0], [2, 1]], w: 3 }, { c: [[0, 1], [1, 1], [2, 1], [2, 0]], w: 3 },
        { c: [[0, 0], [0, 1], [0, 2], [1, 0]], w: 3 }, { c: [[0, 0], [0, 1], [0, 2], [1, 2]], w: 3 },
        // T
        { c: [[0, 0], [0, 1], [0, 2], [1, 1]], w: 3 }, { c: [[1, 0], [1, 1], [1, 2], [0, 1]], w: 3 },
        { c: [[0, 0], [1, 0], [2, 0], [1, 1]], w: 3 }, { c: [[0, 1], [1, 1], [2, 1], [1, 0]], w: 3 },
        // S / Z
        { c: [[0, 1], [0, 2], [1, 0], [1, 1]], w: 2 }, { c: [[0, 0], [0, 1], [1, 1], [1, 2]], w: 2 },
        { c: [[0, 0], [1, 0], [1, 1], [2, 1]], w: 2 }, { c: [[0, 1], [1, 1], [1, 0], [2, 0]], w: 2 },
    ];
    SHAPES.forEach((s) => {
        s.rows = Math.max(...s.c.map((p) => p[0])) + 1;
        s.cols = Math.max(...s.c.map((p) => p[1])) + 1;
    });
    const TOTAL_W = SHAPES.reduce((a, s) => a + s.w, 0);
    const PRAISE = ['', '', 'Harika!', 'Mükemmel!', 'İnanılmaz!', 'Efsane!'];

    class BlockPuzzle extends BG.Game {
        constructor(host, meta) {
            super(host, meta);
            this.hudEl = this.hud(`<div class="g-pill"><small>Skor</small><b class="sc">0</b></div><div class="g-pill"><small>En İyi</small><b class="bs">0</b></div>`);
            this.$score = this.hudEl.querySelector('.sc');
            this.$best = this.hudEl.querySelector('.bs');
            this.sprites = {};
            this.restart();
        }

        restart() {
            this.grid = Array.from({ length: N }, () => new Array(N).fill(-1));
            this.anim = Array.from({ length: N }, () => new Array(N).fill(0));
            this.score = 0;
            this.disp = 0;
            this.streak = 0;
            this.over = false;
            this.drag = null;
            this.clearing = [];
            this.words = [];
            this.particles.clear();
            this.$best.textContent = BG.fmt(BG.best(this.id));
            this.newTray();
        }

        onResize() {
            const top = BG.insets.top + 122;
            const size = Math.min(this.w - 24, (this.h - top - 150) * 0.98, 460);
            this.cell = Math.floor(size / N);
            this.bw = this.cell * N;
            this.bx = Math.round((this.w - this.bw) / 2);
            this.by = Math.round(top);
            this.trayY = this.by + this.bw + 30;
            this.trayH = Math.min(150, this.h - this.trayY - 20);
            this.sprites = {};
        }

        blockSprite(color, size) {
            const key = color + ':' + size;
            if (this.sprites[key]) return this.sprites[key];
            const px = Math.ceil(size * this.dpr);
            const c = document.createElement('canvas');
            c.width = c.height = px;
            const x = c.getContext('2d');
            x.scale(this.dpr, this.dpr);
            const p = size * 0.05, s = size - p * 2, r = size * 0.18;
            BG.roundRect(x, p, p, s, s, r);
            const g = x.createLinearGradient(0, p, 0, p + s);
            g.addColorStop(0, BG.shade(color, 0.35));
            g.addColorStop(0.5, color);
            g.addColorStop(1, BG.shade(color, -0.3));
            x.fillStyle = g;
            x.fill();
            // iç kabartma
            x.lineWidth = size * 0.06;
            x.strokeStyle = BG.rgba('#ffffff', 0.35);
            BG.roundRect(x, p + size * 0.08, p + size * 0.08, s - size * 0.16, s - size * 0.16, r * 0.7);
            x.stroke();
            x.fillStyle = 'rgba(255,255,255,0.4)';
            BG.roundRect(x, p + s * 0.18, p + s * 0.12, s * 0.5, s * 0.14, s * 0.07);
            x.fill();
            x.fillStyle = 'rgba(0,0,0,0.18)';
            BG.roundRect(x, p + s * 0.12, p + s * 0.82, s * 0.76, s * 0.08, s * 0.04);
            x.fill();
            this.sprites[key] = c;
            return c;
        }

        randomShape() {
            let r = Math.random() * TOTAL_W;
            for (const s of SHAPES) {
                r -= s.w;
                if (r <= 0) return s;
            }
            return SHAPES[0];
        }
        fitsAnywhere(shape) {
            for (let r = 0; r <= N - shape.rows; r++) for (let c = 0; c <= N - shape.cols; c++) if (this.canPlace(shape, r, c)) return true;
            return false;
        }
        canPlace(shape, r, c) {
            for (const [dr, dc] of shape.c) {
                const rr = r + dr, cc = c + dc;
                if (rr < 0 || cc < 0 || rr >= N || cc >= N || this.grid[rr][cc] >= 0) return false;
            }
            return true;
        }
        newTray() {
            let tray;
            for (let attempt = 0; attempt < 40; attempt++) {
                tray = [0, 1, 2].map(() => ({ shape: this.randomShape(), color: BG.randInt(0, COLORS.length - 1), appear: 0 }));
                const fit = tray.filter((p) => this.fitsAnywhere(p.shape)).length;
                if (fit >= 2 || (fit >= 1 && attempt > 20)) break;
            }
            tray.forEach((p, i) => (p.appear = -i * 0.08));
            this.tray = tray;
            BG.sfx('whoosh');
        }

        slotCenter(i) {
            return [this.w * (i + 0.5) / 3, this.trayY + this.trayH / 2];
        }

        onDown(x, y) {
            if (this.over || this.drag) return;
            for (let i = 0; i < 3; i++) {
                const p = this.tray[i];
                if (!p) continue;
                const [cx, cy] = this.slotCenter(i);
                if (Math.abs(x - cx) < this.w / 6 && Math.abs(y - cy) < this.trayH / 2 + 10) {
                    this.drag = { i, p, x, y, lift: 0 };
                    BG.sfx('tap');
                    BG.haptic(10);
                    return;
                }
            }
        }
        onMove(x, y) {
            if (!this.drag) return;
            this.drag.x = x;
            this.drag.y = y;
            const tgt = this.dropTarget();
            const key = tgt ? tgt.r + ',' + tgt.c : '';
            if (key !== this.drag.key) {
                this.drag.key = key;
                if (tgt && tgt.ok) BG.haptic(4);
            }
        }
        onUp() {
            const d = this.drag;
            if (!d) return;
            this.drag = null;
            const tgt = this.dropTarget(d);
            if (tgt && tgt.ok) this.place(d.p, tgt.r, tgt.c, d.i);
            else {
                d.p.back = { x: d.x, y: d.y - this.cell * 1.8, t: 0 };
                BG.sfx('bad');
            }
        }
        /** Sürüklenen parçanın tahtadaki hedef hücresi */
        dropTarget(d = this.drag) {
            if (!d) return null;
            const s = d.p.shape, C = this.cell;
            const px = d.x - (s.cols * C) / 2, py = d.y - C * 1.8 - (s.rows * C) / 2;
            const c = Math.round((px - this.bx) / C), r = Math.round((py - this.by) / C);
            if (r < -1 || c < -1 || r > N || c > N) return null;
            return { r, c, ok: this.canPlace(s, r, c) };
        }
        /** Yerleştirince tamamlanacak satır/sütunlar */
        linesIf(shape, r, c) {
            const g = this.grid.map((row) => row.slice());
            for (const [dr, dc] of shape.c) g[r + dr][c + dc] = 0;
            const rows = [], cols = [];
            for (let i = 0; i < N; i++) {
                if (g[i].every((v) => v >= 0)) rows.push(i);
                if (g.every((row) => row[i] >= 0)) cols.push(i);
            }
            return { rows, cols };
        }

        place(p, r, c, slot) {
            for (const [dr, dc] of p.shape.c) {
                this.grid[r + dr][c + dc] = p.color;
                this.anim[r + dr][c + dc] = 1;
            }
            this.tray[slot] = null;
            this.score += p.shape.c.length;
            BG.sfx('lock');
            BG.haptic(15);
            const { rows, cols } = this.linesIf({ c: [] }, 0, 0);
            const lines = rows.length + cols.length;
            if (lines > 0) {
                this.streak++;
                const cells = new Map();
                rows.forEach((rr) => { for (let i = 0; i < N; i++) cells.set(rr * N + i, [rr, i]); });
                cols.forEach((cc) => { for (let i = 0; i < N; i++) cells.set(i * N + cc, [i, cc]); });
                const cr = r + p.shape.rows / 2, cc0 = c + p.shape.cols / 2;
                for (const [rr, ci] of cells.values()) {
                    const d = Math.hypot(rr - cr, ci - cc0);
                    this.clearing.push({ r: rr, c: ci, color: this.grid[rr][ci], t: -d * 0.035 });
                    this.grid[rr][ci] = -1;
                }
                const gained = 10 * lines * lines + cells.size * 2 + (this.streak > 1 ? 10 * (this.streak - 1) * lines : 0);
                this.score += gained;
                const cx = this.bx + cc0 * this.cell, cy = this.by + cr * this.cell;
                this.texts.add(cx, cy, '+' + gained, { color: '#FFE27A', size: 24 });
                if (lines >= 2) this.words.push({ text: PRAISE[Math.min(lines, PRAISE.length - 1)], t: 0 });
                if (this.streak >= 2) this.words.push({ text: `Kombo x${this.streak}`, t: -0.35, small: true });
                BG.sfx('pop', Math.min(12, 3 + lines * 2 + this.streak));
                if (lines >= 2) BG.sfx('magic');
                BG.haptic(30 + lines * 10);
                this.shake(2 + lines * 1.5, 0.25);
            } else {
                this.streak = 0;
            }
            if (this.tray.every((t) => !t)) this.newTray();
            this.checkOver();
        }

        checkOver() {
            const left = this.tray.filter((t) => t);
            if (left.some((t) => this.fitsAnywhere(t.shape))) return;
            this.over = true;
            BG.haptic(80);
            this.after(1.1, () => {
                this.gameOver({ title: 'Yer Kalmadı!', score: this.score });
            });
        }

        update(dt) {
            if (this.disp < this.score) {
                this.disp = Math.min(this.score, this.disp + Math.max(1, (this.score - this.disp) * dt * 8));
                this.$score.textContent = BG.fmt(this.disp);
            }
            for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (this.anim[r][c] > 0) this.anim[r][c] = Math.max(0, this.anim[r][c] - dt * 5);
            for (const p of this.tray) {
                if (!p) continue;
                if (p.appear < 1) p.appear = Math.min(1, p.appear + dt * 3.5);
                if (p.back) {
                    p.back.t += dt * 5;
                    if (p.back.t >= 1) p.back = null;
                }
            }
            if (this.drag) this.drag.lift = Math.min(1, this.drag.lift + dt * 8);
            for (let i = this.clearing.length - 1; i >= 0; i--) {
                const c = this.clearing[i];
                const before = c.t;
                c.t += dt;
                if (before < 0 && c.t >= 0) {
                    const x = this.bx + (c.c + 0.5) * this.cell, y = this.by + (c.r + 0.5) * this.cell;
                    this.particles.emit(x, y, { count: 7, colors: [COLORS[c.color], '#fff'], shape: 'square', size: [3, 7], speed: [80, 260], life: [0.4, 0.8], gravity: 600 });
                }
                if (c.t > 0.35) this.clearing.splice(i, 1);
            }
            for (let i = this.words.length - 1; i >= 0; i--) {
                this.words[i].t += dt;
                if (this.words[i].t > 1.2) this.words.splice(i, 1);
            }
        }

        render(ctx) {
            const w = this.w, C = this.cell;
            this.drawLayer(ctx, 'bg', (c) => this.paintBg(c));
            // önizleme
            let preview = null, lines = null;
            if (this.drag) {
                const t = this.dropTarget();
                if (t && t.ok) {
                    preview = t;
                    lines = this.linesIf(this.drag.p.shape, t.r, t.c);
                }
            }
            const hlRow = new Set(lines ? lines.rows : []), hlCol = new Set(lines ? lines.cols : []);
            for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
                const x = this.bx + c * C, y = this.by + r * C;
                const v = this.grid[r][c];
                if (v >= 0) {
                    const hl = hlRow.has(r) || hlCol.has(c);
                    const color = hl && this.drag ? COLORS[this.drag.p.color] : COLORS[v];
                    const a = this.anim[r][c];
                    const s = 1 + a * 0.15;
                    const img = this.blockSprite(color, C);
                    ctx.drawImage(img, x + C / 2 - (C * s) / 2, y + C / 2 - (C * s) / 2, C * s, C * s);
                    if (hl) {
                        ctx.fillStyle = `rgba(255,255,255,${0.15 + Math.sin(this.time * 10) * 0.1})`;
                        BG.roundRect(ctx, x + 2, y + 2, C - 4, C - 4, C * 0.16);
                        ctx.fill();
                    }
                }
            }
            if (preview) {
                ctx.globalAlpha = 0.38;
                const img = this.blockSprite(COLORS[this.drag.p.color], C);
                for (const [dr, dc] of this.drag.p.shape.c) ctx.drawImage(img, this.bx + (preview.c + dc) * C, this.by + (preview.r + dr) * C, C, C);
                ctx.globalAlpha = 1;
            }
            // temizlenen hücreler
            for (const c of this.clearing) {
                if (c.t < 0) {
                    ctx.drawImage(this.blockSprite(COLORS[c.color], C), this.bx + c.c * C, this.by + c.r * C, C, C);
                    continue;
                }
                const k = c.t / 0.35;
                const s = 1 - k;
                ctx.globalAlpha = 1 - k;
                const x = this.bx + (c.c + 0.5) * C, y = this.by + (c.r + 0.5) * C;
                ctx.drawImage(this.blockSprite('#ffffff', C), x - (C * s) / 2, y - (C * s) / 2, C * s, C * s);
                ctx.globalAlpha = 1;
            }
            // tepsi
            const tc = C * 0.56;
            for (let i = 0; i < 3; i++) {
                const p = this.tray[i];
                if (!p || (this.drag && this.drag.i === i)) continue;
                let [cx, cy] = this.slotCenter(i);
                const fits = this.fitsAnywhere(p.shape);
                let size = tc;
                if (p.back) {
                    const k = BG.ease.outCubic(p.back.t);
                    cx = BG.lerp(p.back.x, cx, k);
                    cy = BG.lerp(p.back.y, cy, k);
                    size = BG.lerp(C, tc, k);
                }
                const ap = BG.clamp(p.appear, 0, 1);
                const sc = BG.ease.outBack(ap);
                ctx.globalAlpha = (fits ? 1 : 0.35) * ap;
                this.drawPiece(ctx, p, cx, cy, size * sc);
                ctx.globalAlpha = 1;
            }
            // sürüklenen parça
            if (this.drag) {
                const d = this.drag;
                const size = BG.lerp(tc, C, BG.ease.outCubic(d.lift));
                this.drawPiece(ctx, d.p, d.x, d.y - C * 1.8 * d.lift, size, true);
            }
            this.particles.draw(ctx);
            this.texts.draw(ctx);
            // övgü yazıları
            for (const wd of this.words) {
                if (wd.t < 0) continue;
                const k = wd.t / 1.2;
                const s = k < 0.2 ? BG.ease.outBack(k / 0.2) : 1;
                ctx.save();
                ctx.globalAlpha = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1;
                ctx.translate(w / 2, this.by + this.bw / 2 + (wd.small ? 46 : 0) - k * 30);
                ctx.scale(s, s);
                ctx.font = `700 ${wd.small ? 26 : 44}px Fredoka, sans-serif`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.lineJoin = 'round';
                ctx.lineWidth = 8;
                ctx.strokeStyle = '#1A1060';
                ctx.strokeText(wd.text, 0, 0);
                const g = ctx.createLinearGradient(0, -22, 0, 22);
                g.addColorStop(0, '#FFF6A8');
                g.addColorStop(1, wd.small ? '#5EE0FF' : '#FF8A3D');
                ctx.fillStyle = g;
                ctx.fillText(wd.text, 0, 0);
                ctx.restore();
            }
            if (this.over) {
                ctx.fillStyle = 'rgba(10,10,30,0.35)';
                ctx.fillRect(this.bx - 8, this.by - 8, this.bw + 16, this.bw + 16);
            }
        }
        paintBg(ctx) {
            const w = this.w, h = this.h, C = this.cell;
            this.fillBg(ctx, '#1B2A6B', '#122050', '#0A1233');
            ctx.fillStyle = 'rgba(80,140,255,0.12)';
            ctx.beginPath();
            ctx.arc(w * 0.9, h * 0.15, 160, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(255,80,160,0.08)';
            ctx.beginPath();
            ctx.arc(w * 0.1, h * 0.8, 180, 0, Math.PI * 2);
            ctx.fill();
            ctx.save();
            ctx.shadowColor = 'rgba(0,0,0,0.5)';
            ctx.shadowBlur = 24;
            ctx.shadowOffsetY = 8;
            BG.roundRect(ctx, this.bx - 8, this.by - 8, this.bw + 16, this.bw + 16, 20);
            ctx.fillStyle = '#0D1740';
            ctx.fill();
            ctx.restore();
            BG.roundRect(ctx, this.bx - 8, this.by - 8, this.bw + 16, this.bw + 16, 20);
            ctx.strokeStyle = 'rgba(120,170,255,0.25)';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.fillStyle = 'rgba(255,255,255,0.05)';
            for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
                BG.roundRect(ctx, this.bx + c * C + 2, this.by + r * C + 2, C - 4, C - 4, C * 0.16);
                ctx.fill();
            }
        }
        drawPiece(ctx, p, cx, cy, size, shadow) {
            const s = p.shape;
            const x0 = cx - (s.cols * size) / 2, y0 = cy - (s.rows * size) / 2;
            const img = this.blockSprite(COLORS[p.color], Math.max(8, Math.round(size)));
            if (shadow) {
                ctx.globalAlpha = 0.25;
                ctx.fillStyle = '#000';
                for (const [dr, dc] of s.c) ctx.fillRect(x0 + dc * size + 4, y0 + dr * size + 10, size - 2, size - 2);
                ctx.globalAlpha = 1;
            }
            for (const [dr, dc] of s.c) ctx.drawImage(img, x0 + dc * size, y0 + dr * size, size, size);
        }
        canPause() {
            return !this.over;
        }
    }

    BG.register('block', BlockPuzzle);
})();
