/**
 * Berk Games — ortak oyun motoru.
 * Tüm oyunlar BG.Game sınıfını genişletir: yüksek DPI canvas, döngü, dokunma girişi,
 * ses sentezi, titreşim, parçacıklar, yüzen yazılar, paneller ve kayıt.
 */
(function () {
    'use strict';

    const BG = (window.BG = window.BG || {});

    // ------------------------------------------------------------------ yardımcılar
    BG.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
    BG.lerp = (a, b, t) => a + (b - a) * t;
    BG.rand = (a, b) => a + Math.random() * (b - a);
    BG.randInt = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
    BG.pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
    BG.dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);
    BG.shuffle = (arr) => {
        for (let i = arr.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [arr[i], arr[j]] = [arr[j], arr[i]];
        }
        return arr;
    };
    BG.fmt = (n) => Math.floor(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');

    BG.ease = {
        linear: (t) => t,
        inQuad: (t) => t * t,
        outQuad: (t) => 1 - (1 - t) * (1 - t),
        inOutQuad: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
        outCubic: (t) => 1 - Math.pow(1 - t, 3),
        inCubic: (t) => t * t * t,
        inOutSine: (t) => -(Math.cos(Math.PI * t) - 1) / 2,
        outBack: (t) => {
            const c1 = 1.70158, c3 = c1 + 1;
            return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
        },
        outElastic: (t) => {
            if (t === 0 || t === 1) return t;
            return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1;
        },
        outBounce: (t) => {
            const n1 = 7.5625, d1 = 2.75;
            if (t < 1 / d1) return n1 * t * t;
            if (t < 2 / d1) return n1 * (t -= 1.5 / d1) * t + 0.75;
            if (t < 2.5 / d1) return n1 * (t -= 2.25 / d1) * t + 0.9375;
            return n1 * (t -= 2.625 / d1) * t + 0.984375;
        },
    };

    BG.el = (tag, cls, html) => {
        const e = document.createElement(tag);
        if (cls) e.className = cls;
        if (html != null) e.innerHTML = html;
        return e;
    };

    /** Kısa dokunuş: hem pointer hem click için tek tetikleme. */
    BG.tap = (el, fn) => {
        el.addEventListener('click', (e) => {
            e.stopPropagation();
            fn(e);
        });
    };

    // ------------------------------------------------------------------ kayıt
    const PREFIX = 'bg2.';
    BG.store = {
        get(k, d) {
            try {
                const v = localStorage.getItem(PREFIX + k);
                return v == null ? d : JSON.parse(v);
            } catch (e) {
                return d;
            }
        },
        set(k, v) {
            try {
                localStorage.setItem(PREFIX + k, JSON.stringify(v));
            } catch (e) { /* depolama yoksa sessiz geç */ }
        },
        clearAll() {
            try {
                Object.keys(localStorage).filter((k) => k.startsWith(PREFIX)).forEach((k) => localStorage.removeItem(k));
            } catch (e) { /* yok say */ }
        },
    };
    BG.settings = Object.assign({ sound: true, haptics: true }, BG.store.get('settings', {}));
    BG.saveSettings = () => BG.store.set('settings', BG.settings);
    BG.best = (id) => BG.store.get('best.' + id, 0);
    BG.submitBest = (id, score) => {
        BG.store.set('played.' + id, BG.store.get('played.' + id, 0) + 1);
        if (score > BG.best(id)) {
            BG.store.set('best.' + id, Math.floor(score));
            return true;
        }
        return false;
    };

    // ------------------------------------------------------------------ güvenli alan
    BG.insets = { top: 0, bottom: 0, left: 0, right: 0 };
    /** Ekran yönü (sadece Android kabuğunda etkili) */
    BG.setOrientation = (mode) => {
        try { if (window.AndroidBridge && AndroidBridge.setOrientation) AndroidBridge.setOrientation(mode); } catch (e) { /* yok say */ }
        // Tarayıcıda (iPhone) yön kilitlenemez: yatay oyunlarda "telefonu çevir" uyarısı göster
        if (!window.AndroidBridge) document.body.classList.toggle('want-landscape', mode === 'landscape');
    };
    // iPhone vb.: CSS env(safe-area-inset-*) değerlerini ölç
    const envInsets = () => {
        const d = document.createElement('div');
        d.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
        document.body.appendChild(d);
        const cs = getComputedStyle(d);
        const v = { top: parseFloat(cs.paddingTop) || 0, right: parseFloat(cs.paddingRight) || 0, bottom: parseFloat(cs.paddingBottom) || 0, left: parseFloat(cs.paddingLeft) || 0 };
        d.remove();
        return v;
    };
    if (!window.AndroidBridge) {
        const re = () => setTimeout(() => BG.refreshInsets(), 250);
        window.addEventListener('orientationchange', re);
        window.addEventListener('resize', () => { const v = envInsets(); if (v.top !== BG.insets.top || v.left !== BG.insets.left || v.right !== BG.insets.right || v.bottom !== BG.insets.bottom) re(); });
    }
    BG.refreshInsets = () => {
        try {
            if (window.AndroidBridge && AndroidBridge.getInsets) {
                const v = JSON.parse(AndroidBridge.getInsets());
                BG.insets.top = v.top || 0;
                BG.insets.bottom = v.bottom || 0;
                BG.insets.left = v.left || 0;
                BG.insets.right = v.right || 0;
            } else if (document.body) {
                Object.assign(BG.insets, envInsets());
            }
        } catch (e) { /* yok say */ }
        document.documentElement.style.setProperty('--safe-top', BG.insets.top + 'px');
        document.documentElement.style.setProperty('--safe-bottom', BG.insets.bottom + 'px');
        document.documentElement.style.setProperty('--safe-left', (BG.insets.left || 0) + 'px');
        document.documentElement.style.setProperty('--safe-right', (BG.insets.right || 0) + 'px');
        window.dispatchEvent(new Event('resize'));
    };

    // ------------------------------------------------------------------ titreşim
    BG.haptic = (ms = 15) => {
        if (!BG.settings.haptics) return;
        try {
            if (window.AndroidBridge && AndroidBridge.vibrate) AndroidBridge.vibrate(ms | 0);
            else if (navigator.vibrate) navigator.vibrate(ms);
        } catch (e) { /* yok say */ }
    };

    // ------------------------------------------------------------------ ses sentezi
    class Sound {
        constructor() {
            this.ctx = null;
        }
        ensure() {
            if (!this.ctx) {
                const AC = window.AudioContext || window.webkitAudioContext;
                if (!AC) return null;
                try {
                    this.ctx = new AC();
                } catch (e) {
                    return null;
                }
                const comp = this.ctx.createDynamicsCompressor();
                comp.threshold.value = -14;
                comp.ratio.value = 6;
                this.master = this.ctx.createGain();
                this.master.gain.value = 0.55;
                this.master.connect(comp);
                comp.connect(this.ctx.destination);
                const len = this.ctx.sampleRate;
                this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
                const d = this.noiseBuf.getChannelData(0);
                for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
            }
            if (this.ctx.state === 'suspended') this.ctx.resume();
            return this.ctx;
        }
        tone({ f = 440, f2 = null, type = 'sine', dur = 0.15, vol = 0.25, delay = 0, attack = 0.006 }) {
            if (!BG.settings.sound) return;
            const ctx = this.ensure();
            if (!ctx) return;
            const t = ctx.currentTime + delay;
            const o = ctx.createOscillator();
            const g = ctx.createGain();
            o.type = type;
            o.frequency.setValueAtTime(f, t);
            if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
            g.gain.setValueAtTime(0.0001, t);
            g.gain.exponentialRampToValueAtTime(vol, t + attack);
            g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
            o.connect(g);
            g.connect(this.master);
            o.start(t);
            o.stop(t + dur + 0.03);
        }
        noise({ dur = 0.2, vol = 0.25, delay = 0, freq = 1200, f2 = null, q = 0.8, filter = 'lowpass' }) {
            if (!BG.settings.sound) return;
            const ctx = this.ensure();
            if (!ctx) return;
            const t = ctx.currentTime + delay;
            const src = ctx.createBufferSource();
            src.buffer = this.noiseBuf;
            const bf = ctx.createBiquadFilter();
            bf.type = filter;
            bf.frequency.setValueAtTime(freq, t);
            if (f2) bf.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
            bf.Q.value = q;
            const g = ctx.createGain();
            g.gain.setValueAtTime(vol, t);
            g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
            src.connect(bf);
            bf.connect(g);
            g.connect(this.master);
            src.start(t, Math.random() * 0.5);
            src.stop(t + dur + 0.03);
        }
        notes(freqs, { step = 0.09, type = 'triangle', dur = 0.18, vol = 0.22 } = {}) {
            freqs.forEach((f, i) => this.tone({ f, type, dur, vol, delay: i * step }));
        }
        /** Hazır efektler. p: perde/çeşitleme parametresi. */
        play(name, p = 0) {
            const S = BG.SCALE;
            switch (name) {
                case 'tap': return this.tone({ f: 660, f2: 880, type: 'sine', dur: 0.06, vol: 0.12 });
                case 'click': return this.tone({ f: 1200, type: 'square', dur: 0.03, vol: 0.06 });
                case 'swap': return this.tone({ f: 380, f2: 620, type: 'sine', dur: 0.1, vol: 0.16 });
                case 'bad': this.tone({ f: 240, f2: 180, type: 'triangle', dur: 0.12, vol: 0.18 }); return this.tone({ f: 200, f2: 150, type: 'triangle', dur: 0.12, vol: 0.18, delay: 0.1 });
                case 'pop': {
                    const f = S[Math.min(S.length - 1, p)];
                    this.tone({ f, type: 'sine', dur: 0.16, vol: 0.22 });
                    return this.tone({ f: f * 2, type: 'triangle', dur: 0.08, vol: 0.07 });
                }
                case 'drop': return this.tone({ f: 520 + p * 40, f2: 300, type: 'sine', dur: 0.06, vol: 0.06 });
                case 'whoosh': return this.noise({ dur: 0.28, vol: 0.22, freq: 600, f2: 4000, filter: 'bandpass', q: 1.2 });
                case 'zap':
                    this.noise({ dur: 0.35, vol: 0.18, freq: 3000, f2: 800, filter: 'bandpass', q: 2 });
                    return this.tone({ f: 1400, f2: 300, type: 'sawtooth', dur: 0.3, vol: 0.08 });
                case 'boom':
                    this.noise({ dur: 0.55, vol: 0.5, freq: 900, f2: 60, filter: 'lowpass' });
                    return this.tone({ f: 140, f2: 40, type: 'sine', dur: 0.45, vol: 0.4 });
                case 'smallboom':
                    this.noise({ dur: 0.25, vol: 0.3, freq: 1500, f2: 120, filter: 'lowpass' });
                    return this.tone({ f: 200, f2: 60, type: 'sine', dur: 0.2, vol: 0.25 });
                case 'magic':
                    return this.notes([S[4], S[6], S[8], S[11], S[13]], { step: 0.05, type: 'sine', dur: 0.25, vol: 0.14 });
                case 'coin':
                    this.tone({ f: 988, type: 'square', dur: 0.06, vol: 0.07 });
                    return this.tone({ f: 1319, type: 'square', dur: 0.18, vol: 0.07, delay: 0.06 });
                case 'power': return this.notes([523, 659, 784, 1047], { step: 0.06, type: 'square', dur: 0.12, vol: 0.07 });
                case 'hit': return this.tone({ f: 300 + p * 60, f2: 120, type: 'triangle', dur: 0.08, vol: 0.2 });
                case 'thud':
                    this.noise({ dur: 0.12, vol: 0.3, freq: 500, filter: 'lowpass' });
                    return this.tone({ f: 160, f2: 70, type: 'sine', dur: 0.12, vol: 0.3 });
                case 'clank':
                    this.tone({ f: 1800, f2: 1200, type: 'square', dur: 0.08, vol: 0.08 });
                    return this.noise({ dur: 0.1, vol: 0.2, freq: 5000, filter: 'highpass' });
                case 'slice': return this.noise({ dur: 0.18, vol: 0.28, freq: 2500, f2: 7000, filter: 'bandpass', q: 2.5 });
                case 'splat':
                    this.noise({ dur: 0.18, vol: 0.3, freq: 700, f2: 200, filter: 'lowpass' });
                    return this.tone({ f: 260, f2: 120, type: 'sine', dur: 0.12, vol: 0.15 });
                case 'star': return this.tone({ f: [784, 988, 1175][p % 3], f2: [1175, 1480, 1760][p % 3], type: 'triangle', dur: 0.35, vol: 0.2 });
                case 'win': return this.notes([523, 659, 784, 1047, 1319], { step: 0.11, type: 'triangle', dur: 0.3, vol: 0.2 });
                case 'lose': return this.notes([392, 330, 262, 196], { step: 0.16, type: 'triangle', dur: 0.32, vol: 0.2 });
                case 'level': return this.notes([659, 784, 988, 1319], { step: 0.08, type: 'square', dur: 0.14, vol: 0.08 });
                case 'flap': return this.noise({ dur: 0.09, vol: 0.18, freq: 900, f2: 2400, filter: 'bandpass', q: 1.5 });
                case 'eat': return this.tone({ f: 440 + p * 30, f2: 880 + p * 30, type: 'square', dur: 0.07, vol: 0.06 });
                case 'laser': return this.tone({ f: 1600, f2: 500, type: 'square', dur: 0.08, vol: 0.035 });
                case 'move': return this.tone({ f: 300, type: 'triangle', dur: 0.03, vol: 0.06 });
                case 'rotate': return this.tone({ f: 500, f2: 700, type: 'triangle', dur: 0.05, vol: 0.08 });
                case 'lock': return this.tone({ f: 180, f2: 110, type: 'triangle', dur: 0.08, vol: 0.18 });
                default: return undefined;
            }
        }
    }
    // Pentatonik, artan perdeler (zincirlemelerde yükselen nota)
    BG.SCALE = [392, 440, 523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760, 2093, 2349, 2637];
    BG.sound = new Sound();
    BG.sfx = (n, p) => BG.sound.play(n, p);
    document.addEventListener('pointerdown', () => BG.sound.ensure(), { capture: true, passive: true });

    // ------------------------------------------------------------------ parçacıklar
    class Particles {
        constructor() {
            this.list = [];
        }
        emit(x, y, o = {}) {
            const count = o.count || 12;
            for (let i = 0; i < count; i++) {
                const ang = (o.angle != null ? o.angle : 0) + (o.spread != null ? (Math.random() - 0.5) * o.spread : Math.random() * Math.PI * 2);
                const sp = BG.rand(...(o.speed || [60, 220]));
                const life = BG.rand(...(o.life || [0.4, 0.9]));
                this.list.push({
                    x: x + (o.jitter ? BG.rand(-o.jitter, o.jitter) : 0),
                    y: y + (o.jitter ? BG.rand(-o.jitter, o.jitter) : 0),
                    vx: Math.cos(ang) * sp + (o.vx || 0),
                    vy: Math.sin(ang) * sp + (o.vy || 0),
                    life, max: life,
                    size: BG.rand(...(o.size || [2, 5])),
                    color: o.colors ? BG.pick(o.colors) : o.color || '#fff',
                    g: o.gravity != null ? o.gravity : 400,
                    drag: o.drag != null ? o.drag : 0.985,
                    shape: o.shape || 'circle',
                    rot: Math.random() * 6.28,
                    vr: BG.rand(-8, 8),
                    glow: !!o.glow,
                    grow: o.grow || 0,
                });
            }
        }
        ring(x, y, color = '#fff', radius = 60, life = 0.45, width = 6) {
            this.list.push({ x, y, vx: 0, vy: 0, life, max: life, size: radius, color, shape: 'ring', g: 0, drag: 1, width, glow: true, rot: 0, vr: 0, grow: 0 });
        }
        update(dt) {
            const L = this.list;
            for (let i = L.length - 1; i >= 0; i--) {
                const p = L[i];
                p.life -= dt;
                if (p.life <= 0) {
                    L[i] = L[L.length - 1];
                    L.pop();
                    continue;
                }
                p.vy += p.g * dt;
                const k = Math.pow(p.drag, dt * 60);
                p.vx *= k;
                p.vy *= k;
                p.x += p.vx * dt;
                p.y += p.vy * dt;
                p.rot += p.vr * dt;
                if (p.grow) p.size += p.grow * dt;
            }
        }
        draw(ctx) {
            for (const p of this.list) {
                const t = p.life / p.max;
                ctx.globalAlpha = Math.min(1, t * 1.6);
                ctx.globalCompositeOperation = p.glow ? 'lighter' : 'source-over';
                ctx.fillStyle = p.color;
                ctx.strokeStyle = p.color;
                switch (p.shape) {
                    case 'ring':
                        ctx.lineWidth = p.width * t;
                        ctx.beginPath();
                        ctx.arc(p.x, p.y, Math.max(1, p.size * BG.ease.outCubic(1 - t) + 4), 0, Math.PI * 2);
                        ctx.stroke();
                        break;
                    case 'square':
                        ctx.save();
                        ctx.translate(p.x, p.y);
                        ctx.rotate(p.rot);
                        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
                        ctx.restore();
                        break;
                    case 'star':
                        ctx.save();
                        ctx.translate(p.x, p.y);
                        ctx.rotate(p.rot);
                        BG.starPath(ctx, 0, 0, p.size, p.size * 0.45, 5);
                        ctx.fill();
                        ctx.restore();
                        break;
                    case 'spark': {
                        const len = Math.min(18, Math.hypot(p.vx, p.vy) * 0.04 + 2);
                        const a = Math.atan2(p.vy, p.vx);
                        ctx.lineWidth = p.size * t;
                        ctx.lineCap = 'round';
                        ctx.beginPath();
                        ctx.moveTo(p.x, p.y);
                        ctx.lineTo(p.x - Math.cos(a) * len, p.y - Math.sin(a) * len);
                        ctx.stroke();
                        break;
                    }
                    default:
                        ctx.beginPath();
                        ctx.arc(p.x, p.y, Math.max(0.3, p.size * (0.4 + 0.6 * t)), 0, Math.PI * 2);
                        ctx.fill();
                }
            }
            ctx.globalAlpha = 1;
            ctx.globalCompositeOperation = 'source-over';
        }
        clear() {
            this.list.length = 0;
        }
    }
    BG.Particles = Particles;

    BG.starPath = (ctx, x, y, R, r, n = 5, rot = -Math.PI / 2) => {
        ctx.beginPath();
        for (let i = 0; i < n * 2; i++) {
            const rad = i % 2 === 0 ? R : r;
            const a = rot + (i * Math.PI) / n;
            if (i === 0) ctx.moveTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
            else ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
        }
        ctx.closePath();
    };

    BG.roundRect = (ctx, x, y, w, h, r) => {
        r = Math.min(r, w / 2, h / 2);
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
    };

    BG.shade = (hex, amt) => {
        // amt: -1..1, renkleri koyulaştır / aç
        let c = hex.replace('#', '');
        if (c.length === 3) c = c.split('').map((x) => x + x).join('');
        const n = parseInt(c, 16);
        let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
        if (amt >= 0) {
            r += (255 - r) * amt; g += (255 - g) * amt; b += (255 - b) * amt;
        } else {
            r *= 1 + amt; g *= 1 + amt; b *= 1 + amt;
        }
        return '#' + ((1 << 24) + (Math.round(r) << 16) + (Math.round(g) << 8) + Math.round(b)).toString(16).slice(1);
    };
    BG.rgba = (hex, a) => {
        let c = hex.replace('#', '');
        if (c.length === 3) c = c.split('').map((x) => x + x).join('');
        const n = parseInt(c, 16);
        return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
    };

    // ------------------------------------------------------------------ yüzen yazılar
    class FloatTexts {
        constructor() {
            this.list = [];
        }
        add(x, y, text, o = {}) {
            this.list.push({
                x, y, text,
                life: o.life || 0.9, max: o.life || 0.9,
                color: o.color || '#fff',
                size: o.size || 20,
                vy: o.vy != null ? o.vy : -50,
                stroke: o.stroke || 'rgba(0,0,0,0.55)',
                pop: o.pop !== false,
            });
        }
        update(dt) {
            for (let i = this.list.length - 1; i >= 0; i--) {
                const t = this.list[i];
                t.life -= dt;
                t.y += t.vy * dt;
                if (t.life <= 0) this.list.splice(i, 1);
            }
        }
        draw(ctx) {
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            for (const t of this.list) {
                const k = 1 - t.life / t.max;
                const s = t.pop ? (k < 0.15 ? BG.ease.outBack(k / 0.15) : 1) : 1;
                ctx.globalAlpha = t.life < 0.3 ? t.life / 0.3 : 1;
                ctx.font = `700 ${Math.round(t.size * s)}px Fredoka, sans-serif`;
                ctx.lineJoin = 'round';
                ctx.lineWidth = Math.max(3, t.size * 0.2);
                ctx.strokeStyle = t.stroke;
                ctx.strokeText(t.text, t.x, t.y);
                ctx.fillStyle = t.color;
                ctx.fillText(t.text, t.x, t.y);
            }
            ctx.globalAlpha = 1;
        }
    }
    BG.FloatTexts = FloatTexts;

    // ------------------------------------------------------------------ SVG ikonlar (UI)
    BG.icon = {
        back: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
        pause: '<svg viewBox="0 0 24 24"><rect x="6" y="5" width="4.2" height="14" rx="1.6" fill="currentColor"/><rect x="13.8" y="5" width="4.2" height="14" rx="1.6" fill="currentColor"/></svg>',
        play: '<svg viewBox="0 0 24 24"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.4-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" fill="currentColor"/></svg>',
        restart: '<svg viewBox="0 0 24 24"><path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/><path d="M4 4v4.5h4.5" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
        home: '<svg viewBox="0 0 24 24"><path d="M4 11l8-7 8 7v8a1.5 1.5 0 0 1-1.5 1.5H15v-6H9v6H5.5A1.5 1.5 0 0 1 4 19z" fill="currentColor"/></svg>',
        map: '<svg viewBox="0 0 24 24"><path d="M9 4L3.5 6v14L9 18l6 2 5.5-2V4L15 6z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/><path d="M9 4v14M15 6v14" stroke="currentColor" stroke-width="2.4"/></svg>',
        next: '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
        star: '<svg viewBox="0 0 24 24"><path d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5-4.7-4.6 6.5-.9z" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/></svg>',
        trophy: '<svg viewBox="0 0 24 24"><path d="M7 4h10v4a5 5 0 0 1-10 0z" fill="currentColor"/><path d="M7 6H4v1.5A3.5 3.5 0 0 0 7.5 11M17 6h3v1.5A3.5 3.5 0 0 1 16.5 11" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10.5 13h3v3.5h-3zM8 20a4 4 0 0 1 8 0z" fill="currentColor"/></svg>',
        gear: '<svg viewBox="0 0 24 24"><path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M19.4 13.5a7.6 7.6 0 0 0 0-3l2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-2.6-1.5L14 2.5h-4l-.4 2.5A7.6 7.6 0 0 0 7 6.5l-2.4-1-2 3.4 2 1.6a7.6 7.6 0 0 0 0 3l-2 1.6 2 3.4 2.4-1a7.6 7.6 0 0 0 2.6 1.5l.4 2.5h4l.4-2.5a7.6 7.6 0 0 0 2.6-1.5l2.4 1 2-3.4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
        sound: '<svg viewBox="0 0 24 24"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
        vibrate: '<svg viewBox="0 0 24 24"><rect x="7.5" y="3.5" width="9" height="17" rx="2.2" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M4 8v8M20 8v8" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
        heart: '<svg viewBox="0 0 24 24"><path d="M12 20.5s-8-4.9-8-10.6A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.9c0 5.7-8 10.6-8 10.6z" fill="currentColor"/></svg>',
        undo: '<svg viewBox="0 0 24 24"><path d="M9 7H15a5 5 0 0 1 0 10h-5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M12 3.5L8 7l4 3.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
        lock: '<svg viewBox="0 0 24 24"><rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="currentColor"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" fill="none" stroke="currentColor" stroke-width="2.6"/></svg>',
    };

    // ------------------------------------------------------------------ Temel oyun sınıfı
    class Game {
        /**
         * @param {HTMLElement} host  oyunun yerleşeceği kapsayıcı
         * @param {{id:string,title:string,onExit:Function}} meta
         */
        constructor(host, meta) {
            this.host = host;
            this.meta = meta;
            this.id = meta.id;
            this.root = BG.el('div', 'game-root');
            this.canvas = BG.el('canvas', 'game-canvas');
            this.ctx = this.canvas.getContext('2d');
            this.ui = BG.el('div', 'game-ui');
            this.root.append(this.canvas, this.ui);
            host.appendChild(this.root);

            this.particles = new Particles();
            this.texts = new FloatTexts();
            this.time = 0;
            this.paused = false;
            this.running = true;
            this.shakeT = 0;
            this.shakeMag = 0;
            this.timeScale = 1;
            this.panelEl = null;
            this._timers = [];

            this.buildTopBar();

            this._onResize = () => this.resize();
            window.addEventListener('resize', this._onResize);
            this._bindPointer();
            this.resize();

            this._last = performance.now();
            this._loop = this._loop.bind(this);
            this._raf = requestAnimationFrame(this._loop);
        }

        // ---- üst çubuk
        buildTopBar(opts = {}) {
            const bar = BG.el('div', 'g-topbar');
            const back = BG.el('button', 'g-btn round', BG.icon.back);
            back.setAttribute('aria-label', 'Geri');
            BG.tap(back, () => this.onBack());
            const title = BG.el('div', 'g-title', this.meta.title);
            const pause = BG.el('button', 'g-btn round', BG.icon.pause);
            pause.setAttribute('aria-label', 'Duraklat');
            BG.tap(pause, () => this.pause());
            bar.append(back, title, pause);
            this.ui.appendChild(bar);
            this.topbar = bar;
            this.titleEl = title;
            this.pauseBtn = pause;
            if (opts.hidePause) pause.style.visibility = 'hidden';
        }

        /** Geri tuşu: önce panel, sonra duraklatma, sonra çıkış */
        onBack() {
            if (this.panelEl && this.panelEl.dataset.dismiss === 'resume') {
                this.resume();
                return;
            }
            if (this.canPause() && !this.paused) {
                this.pause();
                return;
            }
            this.exit();
        }
        canPause() {
            return true;
        }

        get top() {
            // canvas içinde HUD'un başlayacağı y (üst çubuğun altı)
            return BG.insets.top + 58;
        }

        resize() {
            const r = this.root.getBoundingClientRect();
            this.w = Math.max(1, r.width || window.innerWidth);
            this.h = Math.max(1, r.height || window.innerHeight);
            this.dpr = Math.min(window.devicePixelRatio || 1, BG.renderScale());
            this._layers = {};
            this.canvas.width = Math.round(this.w * this.dpr);
            this.canvas.height = Math.round(this.h * this.dpr);
            this.canvas.style.width = this.w + 'px';
            this.canvas.style.height = this.h + 'px';
            if (this.onResize) this.onResize();
        }

        _loop(now) {
            if (!this.running) return;
            let dt = (now - this._last) / 1000;
            this._last = now;
            this._perf(dt);
            if (dt > 0.05) dt = 0.05;
            if (dt < 0) dt = 0;
            if (!this.paused) {
                dt *= this.timeScale;
                this.time += dt;
                for (let i = this._timers.length - 1; i >= 0; i--) {
                    const t = this._timers[i];
                    t.t -= dt;
                    if (t.t <= 0) {
                        this._timers.splice(i, 1);
                        t.fn();
                    }
                }
                this.update(dt);
                this.particles.update(dt);
                this.texts.update(dt);
                if (this.shakeT > 0) this.shakeT -= dt;
            }
            if (this.paused && this._pausedDrawn) {
                this._raf = requestAnimationFrame(this._loop);
                return;
            }
            this._pausedDrawn = this.paused;
            const ctx = this.ctx;
            ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
            if (this.shakeT > 0) {
                const m = this.shakeMag * (this.shakeT / this.shakeDur);
                ctx.translate(BG.rand(-m, m), BG.rand(-m, m));
            }
            this.render(ctx, dt);
            this._raf = requestAnimationFrame(this._loop);
        }

        /** Yavaş cihazda çözünürlüğü kademeli düşür (karar kalıcı saklanır). */
        _perf(dt) {
            if (this.paused || dt <= 0 || dt > 0.25) return;
            const p = this._pf || (this._pf = { t: 0, n: 0, sum: 0, skip: 1.0 });
            if (p.skip > 0) { p.skip -= dt; return; }
            p.t += dt; p.n++; p.sum += dt;
            if (p.t < 2.5) return;
            const fps = p.n / p.sum;
            this._pf = { t: 0, n: 0, sum: 0, skip: 1.0 };
            const cur = BG.renderScale();
            if (fps < 38 && cur > 1.3 && this.dpr > 1.3 && !this._scaledOnce) {
                this._scaledOnce = true;
                BG.store.set('perf.scale2', cur > 1.6 ? 1.5 : 1.25);
                this.resize();
            }
        }
        /** Tam ekran statik katman önbelleği (yeniden boyutlandırmada temizlenir). */
        layer(key, draw) {
            let c = this._layers[key];
            if (!c) {
                c = document.createElement('canvas');
                c.width = Math.round(this.w * this.dpr);
                c.height = Math.round(this.h * this.dpr);
                const x = c.getContext('2d');
                x.scale(this.dpr, this.dpr);
                draw(x);
                this._layers[key] = c;
            }
            return c;
        }
        dropLayer(key) {
            delete this._layers[key];
        }
        drawLayer(ctx, key, draw) {
            ctx.drawImage(this.layer(key, draw), 0, 0, this.w, this.h);
        }

        /** Oyun zamanına bağlı gecikme (duraklatınca durur). */
        after(sec, fn) {
            this._timers.push({ t: sec, fn });
        }
        wait(sec) {
            return new Promise((res) => this.after(sec, res));
        }

        shake(mag = 6, dur = 0.3) {
            this.shakeMag = mag;
            this.shakeT = dur;
            this.shakeDur = dur;
        }

        update() { }
        render() { }

        // ---- giriş
        _bindPointer() {
            const c = this.canvas;
            this._ptr = null;
            const pos = (e) => {
                const r = c.getBoundingClientRect();
                return { x: e.clientX - r.left, y: e.clientY - r.top };
            };
            this._pd = (e) => {
                if (this.paused) return;
                e.preventDefault();
                try { c.setPointerCapture(e.pointerId); } catch (err) { /* yok say */ }
                const p = pos(e);
                if (!this._ptr) this._ptr = { id: e.pointerId, sx: p.x, sy: p.y, t: performance.now(), swiped: false };
                this.onDown && this.onDown(p.x, p.y, e);
            };
            this._pm = (e) => {
                if (this.paused) return;
                const p = pos(e);
                this.onMove && this.onMove(p.x, p.y, e);
                const s = this._ptr;
                if (s && s.id === e.pointerId && !s.swiped && this.onSwipe) {
                    const dx = p.x - s.sx, dy = p.y - s.sy;
                    const th = this.swipeThreshold || 28;
                    if (Math.abs(dx) > th || Math.abs(dy) > th) {
                        s.swiped = true;
                        const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
                        this.onSwipe(dir, { dx, dy, x: s.sx, y: s.sy, dt: performance.now() - s.t });
                    }
                }
            };
            this._pu = (e) => {
                const p = pos(e);
                const s = this._ptr;
                if (s && s.id === e.pointerId) {
                    const moved = Math.hypot(p.x - s.sx, p.y - s.sy);
                    const dur = performance.now() - s.t;
                    this._ptr = null;
                    if (!this.paused) {
                        this.onUp && this.onUp(p.x, p.y, e);
                        if (!s.swiped && moved < 14 && dur < 350 && this.onTap) this.onTap(p.x, p.y);
                    }
                } else if (!this.paused) {
                    this.onUp && this.onUp(p.x, p.y, e);
                }
            };
            c.addEventListener('pointerdown', this._pd);
            c.addEventListener('pointermove', this._pm);
            c.addEventListener('pointerup', this._pu);
            c.addEventListener('pointercancel', this._pu);
        }

        // ---- paneller
        /**
         * Ortalanmış bir modal kart gösterir.
         * o: {title, subtitle, html, stars(0-3|null), stats:[{label,value,hl}], buttons:[{label, icon, kind, action}], dismiss:'resume'}
         */
        panel(o) {
            this.closePanel();
            const wrap = BG.el('div', 'g-panel-wrap');
            const card = BG.el('div', 'g-panel' + (o.cls ? ' ' + o.cls : ''));
            if (o.badge) card.appendChild(BG.el('div', 'g-panel-badge', o.badge));
            if (o.title) card.appendChild(BG.el('h2', 'g-panel-title', o.title));
            if (o.stars != null) {
                const st = BG.el('div', 'g-stars');
                for (let i = 0; i < 3; i++) {
                    const s = BG.el('span', 'g-star' + (i === 1 ? ' mid' : ''), BG.icon.star);
                    st.appendChild(s);
                    if (i < o.stars) {
                        setTimeout(() => {
                            s.classList.add('on');
                            BG.sfx('star', i);
                            BG.haptic(25);
                        }, 450 + i * 380);
                    }
                }
                card.appendChild(st);
            }
            if (o.subtitle) card.appendChild(BG.el('p', 'g-panel-sub', o.subtitle));
            if (o.html) card.appendChild(BG.el('div', 'g-panel-body', o.html));
            if (o.stats) {
                const s = BG.el('div', 'g-stats');
                o.stats.forEach((x) => {
                    const it = BG.el('div', 'g-stat' + (x.hl ? ' hl' : ''));
                    it.innerHTML = `<span>${x.label}</span><b>${x.value}</b>`;
                    s.appendChild(it);
                });
                card.appendChild(s);
            }
            if (o.buttons) {
                const b = BG.el('div', 'g-panel-btns');
                o.buttons.forEach((x) => {
                    const btn = BG.el('button', 'g-pbtn ' + (x.kind || 'primary'), (x.icon ? BG.icon[x.icon] : '') + `<span>${x.label}</span>`);
                    BG.tap(btn, () => {
                        BG.sfx('tap');
                        BG.haptic(12);
                        x.action();
                    });
                    b.appendChild(btn);
                });
                card.appendChild(b);
            }
            wrap.appendChild(card);
            if (o.dismiss) wrap.dataset.dismiss = o.dismiss;
            this.ui.appendChild(wrap);
            this.panelEl = wrap;
            requestAnimationFrame(() => wrap.classList.add('show'));
            return card;
        }
        closePanel() {
            if (this.panelEl) {
                const p = this.panelEl;
                this.panelEl = null;
                p.classList.remove('show');
                p.classList.add('hide');
                setTimeout(() => p.remove(), 220);
            }
        }

        pause() {
            if (this.paused || !this.canPause()) return;
            this.paused = true;
            this.onPause && this.onPause();
            this.panel({
                title: 'Duraklatıldı',
                dismiss: 'resume',
                buttons: [
                    { label: 'Devam Et', icon: 'play', kind: 'primary', action: () => this.resume() },
                    { label: 'Yeniden Başlat', icon: 'restart', kind: 'secondary', action: () => { this.closePanel(); this.paused = false; this.restart(); } },
                    { label: 'Ana Menü', icon: 'home', kind: 'ghost', action: () => this.exit() },
                ],
            });
        }
        resume() {
            this.closePanel();
            this.paused = false;
            this._last = performance.now();
            this.onResume && this.onResume();
        }
        restart() { }

        /**
         * Bölüm seçme paneli. o: {title, subtitle, count, unlocked, stars:{n:0-3}, onPick(n), extra:[buttons]}
         */
        levelSelect(o) {
            const grid = ['<div class="lv-grid">'];
            for (let n = 1; n <= o.count; n++) {
                const st = (o.stars && o.stars[n]) || 0;
                const locked = n > o.unlocked;
                const cur = n === o.unlocked;
                grid.push(`<button class="lv-btn${locked ? ' locked' : ''}${cur ? ' cur' : ''}" data-n="${n}">${locked ? BG.icon.lock : n}` +
                    (st ? `<i>${'★'.repeat(st)}${'☆'.repeat(3 - st)}</i>` : '') + '</button>');
            }
            grid.push('</div>');
            const card = this.panel({ title: o.title, subtitle: o.subtitle, html: grid.join(''), cls: 'lv-panel', buttons: o.buttons || [{ label: 'Ana Menü', icon: 'home', kind: 'ghost', action: () => this.exit() }] });
            card.querySelectorAll('.lv-btn').forEach((b) => BG.tap(b, () => {
                const n = +b.dataset.n;
                if (n > o.unlocked) { BG.sfx('bad'); return; }
                BG.sfx('tap');
                this.closePanel();
                o.onPick(n);
            }));
            const cur = card.querySelector('.lv-btn.cur');
            if (cur) setTimeout(() => cur.scrollIntoView({ block: 'center' }), 30);
            return card;
        }

        /** Standart oyun bitti paneli */
        gameOver({ title = 'Oyun Bitti', score, extraStats = [], subtitle } = {}) {
            const isBest = BG.submitBest(this.id, score);
            const best = BG.best(this.id);
            BG.sfx(isBest ? 'win' : 'lose');
            this.panel({
                badge: isBest ? 'YENİ REKOR!' : null,
                title,
                subtitle,
                stats: [{ label: 'Skor', value: BG.fmt(score), hl: true }, { label: 'En İyi', value: BG.fmt(best) }, ...extraStats],
                buttons: [
                    { label: 'Tekrar Oyna', icon: 'restart', kind: 'primary', action: () => { this.closePanel(); this.restart(); } },
                    { label: 'Ana Menü', icon: 'home', kind: 'ghost', action: () => this.exit() },
                ],
            });
        }

        exit() {
            this.meta.onExit && this.meta.onExit();
        }

        destroy() {
            this.running = false;
            cancelAnimationFrame(this._raf);
            window.removeEventListener('resize', this._onResize);
            if (this.onDestroy) this.onDestroy();
            this.root.remove();
        }

        // ---- HUD yardımcıları (DOM)
        hud(html, cls = '') {
            const h = BG.el('div', 'g-hud ' + cls, html);
            this.ui.appendChild(h);
            return h;
        }

        /** Arka plan için hazır gradyan çizimi */
        fillBg(ctx, c1, c2, c3) {
            const g = ctx.createLinearGradient(0, 0, 0, this.h);
            g.addColorStop(0, c1);
            if (c3) {
                g.addColorStop(0.55, c2);
                g.addColorStop(1, c3);
            } else g.addColorStop(1, c2);
            ctx.fillStyle = g;
            ctx.fillRect(-20, -20, this.w + 40, this.h + 40);
        }
    }
    BG.Game = Game;

    // Uygulama arka plana alınınca aktif oyunu duraklat
    BG.onAppPause = () => {
        const g = BG.activeGame;
        if (g && !g.paused && g.canPause()) g.pause();
    };
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) BG.onAppPause();
    });

    /** Çizim çözünürlüğü üst sınırı (yavaş cihazlarda otomatik düşer). */
    BG.renderScale = () => BG.store.get('perf.scale2', 2);

    /** Küçük, tekrar kullanılan sprite üretici */
    BG.sprite = (w, h, dpr, draw) => {
        const c = document.createElement('canvas');
        c.width = Math.ceil(w * dpr);
        c.height = Math.ceil(h * dpr);
        const x = c.getContext('2d');
        x.scale(dpr, dpr);
        draw(x);
        return c;
    };

    BG.games = {}; // id -> sınıf; oyun dosyaları kendini buraya kaydeder
    BG.register = (id, cls) => {
        BG.games[id] = cls;
    };
})();
