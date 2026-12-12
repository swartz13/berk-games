/**
 * Candy Saga — şeker, engel ve süs çizimleri (önbellekli sprite üretimi).
 */
(function () {
    'use strict';
    const K = window.CandyModel.K;

    const COLORS = ['#FF2D55', '#FF8A1C', '#FFCF1A', '#34C94A', '#2D96FF', '#A64DFF'];
    const NAMES = ['Kırmızı', 'Turuncu', 'Sarı', 'Yeşil', 'Mavi', 'Mor'];

    function shapePath(ctx, color, R) {
        ctx.beginPath();
        switch (color) {
            case 0: { // jelibon (eğik kapsül)
                ctx.save();
                ctx.rotate(-0.42);
                const w = R * 1.0, h = R * 0.62;
                ctx.moveTo(-w + h, -h);
                ctx.bezierCurveTo(-w * 0.2, -h * 1.15, w * 0.2, -h * 0.75, w - h, -h);
                ctx.arc(w - h, 0, h, -Math.PI / 2, Math.PI / 2);
                ctx.bezierCurveTo(w * 0.2, h * 1.05, -w * 0.2, h * 0.95, -w + h, h);
                ctx.arc(-w + h, 0, h, Math.PI / 2, Math.PI * 1.5);
                ctx.restore();
                break;
            }
            case 1: { // pastil (yuvarlatılmış eşkenar dörtgen)
                const s = R * 0.98, r = R * 0.32;
                ctx.moveTo(0, -s + r);
                ctx.quadraticCurveTo(0, -s, r * 0.8, -s + r * 0.8);
                ctx.lineTo(s - r * 0.8, -r * 0.8);
                ctx.quadraticCurveTo(s, 0, s - r * 0.8, r * 0.8);
                ctx.lineTo(r * 0.8, s - r * 0.8);
                ctx.quadraticCurveTo(0, s, -r * 0.8, s - r * 0.8);
                ctx.lineTo(-s + r * 0.8, r * 0.8);
                ctx.quadraticCurveTo(-s, 0, -s + r * 0.8, -r * 0.8);
                ctx.lineTo(-r * 0.8, -s + r * 0.8);
                ctx.quadraticCurveTo(0, -s, 0, -s + r);
                break;
            }
            case 2: // damla
                ctx.moveTo(0, -R * 1.0);
                ctx.bezierCurveTo(R * 0.35, -R * 0.55, R * 0.88, -R * 0.05, R * 0.8, R * 0.38);
                ctx.bezierCurveTo(R * 0.72, R * 0.85, R * 0.3, R * 0.98, 0, R * 0.98);
                ctx.bezierCurveTo(-R * 0.3, R * 0.98, -R * 0.72, R * 0.85, -R * 0.8, R * 0.38);
                ctx.bezierCurveTo(-R * 0.88, -R * 0.05, -R * 0.35, -R * 0.55, 0, -R * 1.0);
                break;
            case 3: { // yuvarlatılmış kare
                const s = R * 0.84, r = R * 0.3;
                ctx.moveTo(-s + r, -s);
                ctx.arcTo(s, -s, s, s, r);
                ctx.arcTo(s, s, -s, s, r);
                ctx.arcTo(-s, s, -s, -s, r);
                ctx.arcTo(-s, -s, s, -s, r);
                break;
            }
            case 4: // küre
                ctx.arc(0, 0, R * 0.9, 0, Math.PI * 2);
                break;
            case 5: { // altıgen
                const pts = [];
                for (let i = 0; i < 6; i++) {
                    const a = (Math.PI / 3) * i - Math.PI / 2;
                    pts.push([Math.cos(a) * R * 0.98, Math.sin(a) * R * 0.98]);
                }
                for (let i = 0; i < 6; i++) {
                    const p = pts[i], n = pts[(i + 1) % 6], prev = pts[(i + 5) % 6];
                    const m1 = [p[0] + (prev[0] - p[0]) * 0.22, p[1] + (prev[1] - p[1]) * 0.22];
                    if (i === 0) ctx.moveTo(m1[0], m1[1]);
                    else ctx.lineTo(m1[0], m1[1]);
                    ctx.quadraticCurveTo(p[0], p[1], p[0] + (n[0] - p[0]) * 0.22, p[1] + (n[1] - p[1]) * 0.22);
                }
                break;
            }
            default:
                ctx.arc(0, 0, R, 0, Math.PI * 2);
        }
        ctx.closePath();
    }

    function glossFill(ctx, base, R) {
        const g = ctx.createRadialGradient(-R * 0.35, -R * 0.45, R * 0.05, 0, 0, R * 1.25);
        g.addColorStop(0, BG.shade(base, 0.6));
        g.addColorStop(0.35, BG.shade(base, 0.12));
        g.addColorStop(0.8, base);
        g.addColorStop(1, BG.shade(base, -0.4));
        return g;
    }

    function highlight(ctx, R, rot = -0.6) {
        ctx.save();
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = '#fff';
        ctx.translate(-R * 0.3, -R * 0.42);
        ctx.rotate(rot);
        ctx.beginPath();
        ctx.ellipse(0, 0, R * 0.34, R * 0.14, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        ctx.save();
        ctx.globalAlpha = 0.7;
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(R * 0.32, R * 0.4, R * 0.07, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    function drawCandyBody(ctx, color, R, kind) {
        const base = COLORS[color];
        // gölge
        ctx.save();
        ctx.translate(0, R * 0.1);
        shapePath(ctx, color, R);
        ctx.fillStyle = 'rgba(40,0,40,0.28)';
        ctx.fill();
        ctx.restore();
        shapePath(ctx, color, R);
        ctx.fillStyle = glossFill(ctx, base, R);
        ctx.fill();
        if (kind === K.SH || kind === K.SV) {
            ctx.save();
            shapePath(ctx, color, R);
            ctx.clip();
            ctx.fillStyle = 'rgba(255,255,255,0.92)';
            const bw = R * 0.2;
            for (let i = -2; i <= 2; i++) {
                const o = i * R * 0.5;
                if (kind === K.SH) ctx.fillRect(-R * 1.2, o - bw / 2, R * 2.4, bw);
                else ctx.fillRect(o - bw / 2, -R * 1.2, bw, R * 2.4);
            }
            // şeritlere hafif renk gölgesi
            ctx.fillStyle = BG.rgba(BG.shade(base, -0.3), 0.25);
            for (let i = -2; i <= 2; i++) {
                const o = i * R * 0.5 + bw * 0.35;
                if (kind === K.SH) ctx.fillRect(-R * 1.2, o, R * 2.4, bw * 0.3);
                else ctx.fillRect(o, -R * 1.2, bw * 0.3, R * 2.4);
            }
            ctx.restore();
        }
        shapePath(ctx, color, R);
        ctx.lineWidth = R * 0.07;
        ctx.strokeStyle = BG.shade(base, -0.45);
        ctx.stroke();
        // iç kenar parlaklığı
        if (color === 3) {
            ctx.save();
            const s = R * 0.5;
            ctx.strokeStyle = 'rgba(255,255,255,0.35)';
            ctx.lineWidth = R * 0.06;
            BG.roundRect(ctx, -s, -s, s * 2, s * 2, R * 0.14);
            ctx.stroke();
            ctx.restore();
        } else if (color === 4) {
            ctx.save();
            ctx.strokeStyle = 'rgba(255,255,255,0.3)';
            ctx.lineWidth = R * 0.08;
            ctx.beginPath();
            ctx.arc(0, 0, R * 0.55, 0.3, Math.PI * 1.25);
            ctx.stroke();
            ctx.restore();
        } else if (color === 5) {
            ctx.save();
            ctx.fillStyle = 'rgba(255,255,255,0.18)';
            ctx.beginPath();
            for (let i = 0; i < 6; i++) {
                const a = (Math.PI / 3) * i - Math.PI / 2;
                const x = Math.cos(a) * R * 0.5, y = Math.sin(a) * R * 0.5;
                if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
            }
            ctx.closePath();
            ctx.fill();
            ctx.restore();
        }
        highlight(ctx, R);
    }

    function drawWrapped(ctx, color, R) {
        const base = COLORS[color];
        const light = BG.shade(base, 0.35), dark = BG.shade(base, -0.4);
        // ambalaj uçları
        for (const sx of [-1, 1]) {
            ctx.save();
            ctx.scale(sx, 1);
            ctx.beginPath();
            ctx.moveTo(R * 0.45, -R * 0.18);
            ctx.lineTo(R * 1.02, -R * 0.62);
            ctx.quadraticCurveTo(R * 0.9, 0, R * 1.02, R * 0.62);
            ctx.lineTo(R * 0.45, R * 0.18);
            ctx.closePath();
            const g = ctx.createLinearGradient(R * 0.45, 0, R * 1.02, 0);
            g.addColorStop(0, dark);
            g.addColorStop(0.4, light);
            g.addColorStop(1, base);
            ctx.fillStyle = g;
            ctx.fill();
            ctx.strokeStyle = dark;
            ctx.lineWidth = R * 0.05;
            ctx.stroke();
            ctx.strokeStyle = 'rgba(255,255,255,0.5)';
            ctx.lineWidth = R * 0.04;
            ctx.beginPath();
            ctx.moveTo(R * 0.6, -R * 0.2);
            ctx.lineTo(R * 0.9, -R * 0.45);
            ctx.moveTo(R * 0.6, R * 0.2);
            ctx.lineTo(R * 0.9, R * 0.45);
            ctx.stroke();
            ctx.restore();
        }
        // gövde
        const s = R * 0.62;
        ctx.save();
        ctx.translate(0, R * 0.06);
        BG.roundRect(ctx, -s, -s, s * 2, s * 2, R * 0.22);
        ctx.fillStyle = 'rgba(40,0,40,0.25)';
        ctx.fill();
        ctx.restore();
        BG.roundRect(ctx, -s, -s, s * 2, s * 2, R * 0.22);
        ctx.fillStyle = glossFill(ctx, base, R * 0.8);
        ctx.fill();
        ctx.lineWidth = R * 0.07;
        ctx.strokeStyle = dark;
        ctx.stroke();
        // ambalaj deseni
        ctx.save();
        BG.roundRect(ctx, -s, -s, s * 2, s * 2, R * 0.22);
        ctx.clip();
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        for (let i = 0; i < 5; i++) {
            const a = i * 1.26 + 0.4, d = R * (0.18 + (i % 2) * 0.22);
            ctx.beginPath();
            ctx.arc(Math.cos(a) * d, Math.sin(a) * d, R * 0.07, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
        highlight(ctx, R * 0.85, -0.5);
    }

    function drawBomb(ctx, R) {
        ctx.save();
        ctx.translate(0, R * 0.08);
        ctx.beginPath();
        ctx.arc(0, 0, R * 0.92, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.fill();
        ctx.restore();
        ctx.beginPath();
        ctx.arc(0, 0, R * 0.92, 0, Math.PI * 2);
        const g = ctx.createRadialGradient(-R * 0.3, -R * 0.4, R * 0.05, 0, 0, R);
        g.addColorStop(0, '#9A5B32');
        g.addColorStop(0.5, '#5A2D10');
        g.addColorStop(1, '#2A1204');
        ctx.fillStyle = g;
        ctx.fill();
        ctx.lineWidth = R * 0.06;
        ctx.strokeStyle = '#1E0C02';
        ctx.stroke();
        // serpme şekerler
        const sprinkle = ['#FF4D7A', '#FFD93B', '#4DE38A', '#4DB6FF', '#FFFFFF', '#C77DFF', '#FF9A3C'];
        let seed = 7;
        const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
        for (let i = 0; i < 22; i++) {
            const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * R * 0.74;
            ctx.save();
            ctx.translate(Math.cos(a) * d, Math.sin(a) * d);
            ctx.rotate(rnd() * Math.PI);
            ctx.fillStyle = sprinkle[i % sprinkle.length];
            BG.roundRect(ctx, -R * 0.11, -R * 0.04, R * 0.22, R * 0.08, R * 0.04);
            ctx.fill();
            ctx.restore();
        }
        highlight(ctx, R * 0.9, -0.6);
    }

    function drawIngredient(ctx, R, type) {
        if (type === 0) {
            // kiraz
            ctx.strokeStyle = '#3F8F2A';
            ctx.lineWidth = R * 0.1;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(-R * 0.4, R * 0.15);
            ctx.quadraticCurveTo(-R * 0.2, -R * 0.5, R * 0.15, -R * 0.85);
            ctx.moveTo(R * 0.42, R * 0.25);
            ctx.quadraticCurveTo(R * 0.35, -R * 0.4, R * 0.15, -R * 0.85);
            ctx.stroke();
            ctx.fillStyle = '#5CC23A';
            ctx.beginPath();
            ctx.ellipse(R * 0.42, -R * 0.78, R * 0.3, R * 0.13, -0.4, 0, Math.PI * 2);
            ctx.fill();
            for (const [x, y] of [[-R * 0.4, R * 0.38], [R * 0.42, R * 0.48]]) {
                ctx.beginPath();
                ctx.arc(x, y, R * 0.42, 0, Math.PI * 2);
                const g = ctx.createRadialGradient(x - R * 0.15, y - R * 0.15, R * 0.04, x, y, R * 0.45);
                g.addColorStop(0, '#FF8A9A');
                g.addColorStop(0.5, '#E0102F');
                g.addColorStop(1, '#7A0010');
                ctx.fillStyle = g;
                ctx.fill();
                ctx.fillStyle = 'rgba(255,255,255,0.8)';
                ctx.beginPath();
                ctx.ellipse(x - R * 0.14, y - R * 0.16, R * 0.11, R * 0.06, -0.6, 0, Math.PI * 2);
                ctx.fill();
            }
        } else {
            // fındık
            ctx.beginPath();
            ctx.ellipse(0, R * 0.18, R * 0.62, R * 0.7, 0, 0, Math.PI * 2);
            const g = ctx.createRadialGradient(-R * 0.2, 0, R * 0.05, 0, R * 0.2, R * 0.8);
            g.addColorStop(0, '#E8A867');
            g.addColorStop(0.6, '#A8622A');
            g.addColorStop(1, '#5E300C');
            ctx.fillStyle = g;
            ctx.fill();
            ctx.beginPath();
            ctx.ellipse(0, -R * 0.38, R * 0.72, R * 0.34, 0, Math.PI, 0);
            ctx.quadraticCurveTo(R * 0.6, -R * 0.2, 0, -R * 0.22);
            ctx.quadraticCurveTo(-R * 0.6, -R * 0.2, -R * 0.72, -R * 0.38);
            ctx.fillStyle = '#6B3B12';
            ctx.fill();
            ctx.strokeStyle = 'rgba(255,220,170,0.35)';
            ctx.lineWidth = R * 0.04;
            for (let i = -2; i <= 2; i++) {
                ctx.beginPath();
                ctx.moveTo(i * R * 0.22 - R * 0.1, -R * 0.62);
                ctx.lineTo(i * R * 0.22 + R * 0.1, -R * 0.25);
                ctx.stroke();
            }
            ctx.fillStyle = 'rgba(255,255,255,0.6)';
            ctx.beginPath();
            ctx.ellipse(-R * 0.25, R * 0.05, R * 0.12, R * 0.22, 0.3, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    /** Sprite önbelleği: tile boyutuna göre canvas üretir. */
    class CandyArt {
        constructor(tile, dpr) {
            this.tile = tile;
            this.dpr = dpr;
            this.cache = new Map();
        }
        get(color, kind, ingr = 0) {
            const key = kind === K.BOMB ? 'b' : kind === K.ING ? 'i' + ingr : color + ':' + kind;
            let c = this.cache.get(key);
            if (c) return c;
            const px = Math.ceil(this.tile * this.dpr * 1.1);
            c = document.createElement('canvas');
            c.width = c.height = px;
            const ctx = c.getContext('2d');
            ctx.translate(px / 2, px / 2);
            ctx.scale(this.dpr, this.dpr);
            const R = this.tile * 0.42;
            CandyArt.draw(ctx, color, kind, R, ingr);
            this.cache.set(key, c);
            return c;
        }
        static draw(ctx, color, kind, R, ingr = 0) {
            if (kind === K.BOMB) drawBomb(ctx, R);
            else if (kind === K.ING) drawIngredient(ctx, R, ingr);
            else if (kind === K.WR) drawWrapped(ctx, color, R);
            else drawCandyBody(ctx, color, R, kind);
        }
        /** HUD/menü için küçük resim (dataURL) */
        static icon(color, kind, size = 64, ingr = 0) {
            const key = `${color}:${kind}:${size}:${ingr}`;
            CandyArt._icons = CandyArt._icons || {};
            if (CandyArt._icons[key]) return CandyArt._icons[key];
            const c = document.createElement('canvas');
            c.width = c.height = size;
            const ctx = c.getContext('2d');
            ctx.translate(size / 2, size / 2);
            CandyArt.draw(ctx, color, kind, size * 0.4, ingr);
            return (CandyArt._icons[key] = c.toDataURL());
        }
        static blockerIcon(type, size = 64) {
            const key = 'blk:' + type + size;
            CandyArt._icons = CandyArt._icons || {};
            if (CandyArt._icons[key]) return CandyArt._icons[key];
            const c = document.createElement('canvas');
            c.width = c.height = size;
            const ctx = c.getContext('2d');
            const t = size * 0.92, o = (size - t) / 2;
            ctx.translate(o, o);
            if (type === 'jelly') drawJelly(ctx, 0, 0, t, 1);
            else if (type === 'frost') drawFrost(ctx, 0, 0, t, 1);
            else if (type === 'choc') drawChoc(ctx, 0, 0, t);
            else if (type === 'lock') {
                ctx.translate(t / 2, t / 2);
                drawCandyBody(ctx, 4, 0, K.N);
                drawCandyBody(ctx, 4, t * 0.38, K.N);
                ctx.translate(-t / 2, -t / 2);
                drawLock(ctx, 0, 0, t);
            }
            return (CandyArt._icons[key] = c.toDataURL());
        }
    }

    // ------------------------------------------------------------------ engeller
    function drawJelly(ctx, x, y, t, layers) {
        const p = t * 0.04;
        BG.roundRect(ctx, x + p, y + p, t - p * 2, t - p * 2, t * 0.2);
        const g = ctx.createLinearGradient(x, y, x, y + t);
        if (layers >= 2) {
            g.addColorStop(0, 'rgba(255,90,190,0.95)');
            g.addColorStop(1, 'rgba(200,30,140,0.95)');
        } else {
            g.addColorStop(0, 'rgba(255,150,215,0.85)');
            g.addColorStop(1, 'rgba(255,95,180,0.85)');
        }
        ctx.fillStyle = g;
        ctx.fill();
        ctx.lineWidth = Math.max(1.5, t * 0.05);
        ctx.strokeStyle = layers >= 2 ? 'rgba(255,220,245,0.9)' : 'rgba(255,230,248,0.75)';
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        BG.roundRect(ctx, x + t * 0.16, y + t * 0.12, t * 0.36, t * 0.1, t * 0.05);
        ctx.fill();
    }
    const FROST_TINT = ['#FFFFFF', '#E3F2FF', '#CDE6FF', '#E6D9FF', '#FFD9EC'];
    function drawFrost(ctx, x, y, t, hp) {
        const p = t * 0.03;
        const tint = FROST_TINT[Math.min(4, hp - 1)];
        // katman yığını
        for (let i = Math.min(hp, 3) - 1; i >= 1; i--) {
            BG.roundRect(ctx, x + p + i * 2, y + p + i * 2.2, t - p * 2 - i * 2, t - p * 2 - i * 1, t * 0.18);
            ctx.fillStyle = BG.shade(tint, -0.12 * i);
            ctx.fill();
        }
        BG.roundRect(ctx, x + p, y + p, t - p * 2, t - p * 2, t * 0.18);
        const g = ctx.createLinearGradient(x, y, x, y + t);
        g.addColorStop(0, '#FFFFFF');
        g.addColorStop(1, tint);
        ctx.fillStyle = g;
        ctx.fill();
        ctx.lineWidth = Math.max(1, t * 0.04);
        ctx.strokeStyle = 'rgba(120,150,200,0.55)';
        ctx.stroke();
        // damla süslemesi
        ctx.fillStyle = 'rgba(255,140,190,0.9)';
        const dots = [[0.3, 0.32], [0.68, 0.28], [0.5, 0.58], [0.25, 0.72], [0.74, 0.7]];
        dots.forEach(([dx, dy], i) => {
            ctx.fillStyle = ['#FF7FB0', '#7FC8FF', '#FFD166', '#9BE38A', '#C49BFF'][i];
            ctx.beginPath();
            ctx.ellipse(x + dx * t, y + dy * t, t * 0.06, t * 0.03, i, 0, Math.PI * 2);
            ctx.fill();
        });
        if (hp > 1) {
            ctx.font = `700 ${Math.round(t * 0.32)}px Fredoka, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.lineWidth = 3;
            ctx.strokeStyle = 'rgba(60,80,140,0.7)';
            ctx.strokeText(hp, x + t * 0.78, y + t * 0.78);
            ctx.fillStyle = '#fff';
            ctx.fillText(hp, x + t * 0.78, y + t * 0.78);
        }
    }
    function drawChoc(ctx, x, y, t) {
        const p = t * 0.03;
        BG.roundRect(ctx, x + p, y + p, t - p * 2, t - p * 2, t * 0.14);
        const g = ctx.createLinearGradient(x, y, x + t, y + t);
        g.addColorStop(0, '#8A4A1C');
        g.addColorStop(1, '#4A220A');
        ctx.fillStyle = g;
        ctx.fill();
        const q = (t - p * 2) / 2;
        for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
            const xx = x + p + i * q + q * 0.12, yy = y + p + j * q + q * 0.12, s = q * 0.76;
            BG.roundRect(ctx, xx, yy, s, s, q * 0.12);
            ctx.fillStyle = '#7A3E15';
            ctx.fill();
            ctx.fillStyle = 'rgba(255,200,150,0.25)';
            ctx.fillRect(xx + s * 0.1, yy + s * 0.1, s * 0.8, s * 0.12);
        }
    }
    function drawLock(ctx, x, y, t) {
        ctx.save();
        ctx.translate(x + t / 2, y + t / 2);
        ctx.lineCap = 'round';
        for (const a of [Math.PI / 4, -Math.PI / 4]) {
            ctx.save();
            ctx.rotate(a);
            ctx.strokeStyle = '#1C0F22';
            ctx.lineWidth = t * 0.17;
            ctx.beginPath();
            ctx.moveTo(-t * 0.5, 0);
            ctx.lineTo(t * 0.5, 0);
            ctx.stroke();
            ctx.strokeStyle = '#4A2B57';
            ctx.lineWidth = t * 0.1;
            ctx.stroke();
            ctx.strokeStyle = 'rgba(255,255,255,0.25)';
            ctx.lineWidth = t * 0.03;
            ctx.beginPath();
            ctx.moveTo(-t * 0.45, -t * 0.03);
            ctx.lineTo(t * 0.45, -t * 0.03);
            ctx.stroke();
            ctx.restore();
        }
        ctx.beginPath();
        ctx.arc(0, 0, t * 0.13, 0, Math.PI * 2);
        ctx.fillStyle = '#2A1533';
        ctx.fill();
        ctx.strokeStyle = '#7A4C8C';
        ctx.lineWidth = t * 0.04;
        ctx.stroke();
        ctx.restore();
    }

    window.CandyArt = CandyArt;
    window.CandyArt.COLORS = COLORS;
    window.CandyArt.NAMES = NAMES;
    window.CandyArt.drawJelly = drawJelly;
    window.CandyArt.drawFrost = drawFrost;
    window.CandyArt.drawChoc = drawChoc;
    window.CandyArt.drawLock = drawLock;
})();
