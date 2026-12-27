/**
 * 新版播放器特殊弹幕（彩蛋/特效）在经典播放器中的原生实现。
 * 覆盖新版 DmParser 能解析的全部 animation.id：
 * 20008/20022 烟花、20010 烟花爆炸、20009 PK、20011 沙尘、20014 春日、20025 黑洞、
 * 20028 颜文字、20029 哈利波特、20032 打僵尸、20033 火星文、50001 UP主卡片、100001 直播回放
 * （20004/20005/20006 图片类与 20017 染色已由常规渲染管线处理）。
 */

export const SPECIAL_EFFECT_IDS = [
    20008, 20009, 20010, 20011, 20014, 20022, 20025, 20028, 20029, 20032, 20033, 50001, 100001,
];

export function isSpecialEffectId(id: any): boolean {
    return SPECIAL_EFFECT_IDS.indexOf(Number(id)) > -1;
}

interface PendingEffect {
    start: number;
    id: number;
    text: string;
    info: any;
    done: boolean;
}

interface ActiveEffect {
    id: number;
    start: number;
    dur: number;
    text: string;
    info: any;
    seed: number;
    rand: () => number;
    x: number;
    y: number;
    parts: any[];
    palette: string[];
}

const FIREWORK_PALETTES: { [key: number]: string[] } = {
    20008: ['#ff5fa2', '#ffd166', '#5ad1ff', '#ffffff', '#b388ff'],
    20010: ['#7cffcb', '#4dd0ff', '#fff4a3', '#ffffff'],
    20022: ['#ffd166', '#ff7b54', '#ff4d6d', '#5ad1ff', '#ffffff'],
};

function randFactory(seed: number) {
    let s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return () => {
        s = (s * 16807) % 2147483647;
        return (s - 1) / 2147483646;
    };
}

export default class EffectsLayer {
    private host: HTMLElement;
    private canvas: HTMLCanvasElement;
    private ctx: CanvasRenderingContext2D;
    private getTime: () => number;
    private pending: PendingEffect[] = [];
    private active: ActiveEffect[] = [];
    private raf = 0;
    private w = 0;
    private h = 0;
    private dpr = 1;
    private lastNow = -1;
    private destroyed = false;

    constructor(host: HTMLElement, getTime: () => number) {
        this.host = host;
        this.getTime = getTime;
        if (host.style.position === '' || host.style.position === 'static') {
            try {
                if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
            } catch (e) { }
        }
        const canvas = document.createElement('canvas');
        canvas.className = 'b-danmaku-effects-layer';
        canvas.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:50;';
        host.appendChild(canvas);
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
        this.resize();
        this.loop();
    }

    add(danmaku: any) {
        const start = Number(danmaku.stime) || 0;
        const item: PendingEffect = {
            start,
            id: Number(danmaku.effectId),
            text: String(danmaku.text == null ? '' : danmaku.text),
            info: danmaku.effectInfo || {},
            done: this.lastNow >= 0 && this.lastNow - start > 1.2,
        };
        this.pending.push(item);
        this.pending.sort((a, b) => a.start - b.start);
    }

    reset(now: number) {
        this.active = [];
        for (const p of this.pending) {
            p.done = p.start < now - 1.2;
        }
    }

    clear() {
        this.active = [];
    }

    destroy() {
        this.destroyed = true;
        if (this.raf) cancelAnimationFrame(this.raf);
        this.active = [];
        this.pending = [];
        try {
            this.canvas.parentNode && this.canvas.parentNode.removeChild(this.canvas);
        } catch (e) { }
    }

    private resize() {
        const w = this.host.clientWidth || 640;
        const h = this.host.clientHeight || 360;
        const dpr = Math.min((window.devicePixelRatio || 1), 2);
        if (w !== this.w || h !== this.h || dpr !== this.dpr) {
            this.w = w;
            this.h = h;
            this.dpr = dpr;
            this.canvas.width = Math.round(w * dpr);
            this.canvas.height = Math.round(h * dpr);
            this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
    }

    private loop = () => {
        if (this.destroyed) return;
        this.raf = requestAnimationFrame(this.loop);
        try {
            this.tick();
        } catch (e) { }
    };

    private tick() {
        this.resize();
        const now = this.getTime();
        if (!isFinite(now)) return;
        // 时间回退（小范围 seek）：重置状态
        if (this.lastNow >= 0 && now < this.lastNow - 0.5) {
            this.reset(now);
        }
        this.lastNow = now;
        for (const p of this.pending) {
            if (p.done) continue;
            if (now >= p.start) {
                if (now - p.start <= 1.2) this.spawn(p, now);
                p.done = true;
            } else {
                break;
            }
        }
        const ctx = this.ctx;
        ctx.clearRect(0, 0, this.w, this.h);
        for (let i = this.active.length - 1; i >= 0; i--) {
            const e = this.active[i];
            const age = now - e.start;
            if (age < 0) continue;
            if (age > e.dur) {
                this.active.splice(i, 1);
                continue;
            }
            ctx.save();
            try {
                this.draw(e, age);
            } catch (err) { }
            ctx.restore();
        }
    }

    private spawn(p: PendingEffect, now: number) {
        const id = p.id;
        const rand = randFactory((p.start * 1000 + id) | 0 || 1234567);
        const w = this.w, h = this.h;
        let dur = 3.2;
        let palette: string[] = ['#ff5fa2', '#ffd166', '#5ad1ff', '#ffffff'];
        let x = w * (0.25 + rand() * 0.5);
        let y = h * (0.2 + rand() * 0.35);
        const parts: any[] = [];
        if (id === 20008 || id === 20010 || id === 20022) {
            dur = id === 20022 ? 3.8 : 3.2;
            palette = FIREWORK_PALETTES[id] || FIREWORK_PALETTES[20008];
            const count = id === 20022 ? 120 : 80;
            for (let i = 0; i < count; i++) {
                const angle = (Math.PI * 2 * i) / count + rand() * 0.15;
                const speed = (id === 20022 ? 160 : 115) * (0.25 + rand() * 0.85);
                parts.push({
                    a: angle,
                    v: speed,
                    c: palette[Math.floor(rand() * palette.length)],
                    r: 1.2 + rand() * 2.6,
                    delay: rand() * 0.12,
                });
            }
        } else if (id === 20025) {
            dur = 4.6;
            x = w * 0.5;
            y = h * 0.5;
            palette = ['#a855f7', '#6366f1', '#22d3ee', '#ffffff'];
            for (let i = 0; i < 110; i++) {
                parts.push({ a: rand() * Math.PI * 2, d: 0.25 + rand() * 0.75, v: 0.25 + rand() * 0.5, r: 1 + rand() * 2.2, c: palette[Math.floor(rand() * 3)] });
            }
        } else if (id === 20011) {
            dur = 3.8;
            palette = ['#f5d08a', '#e3b66b', '#d6a04f', '#fff1cf'];
            for (let i = 0; i < 150; i++) {
                parts.push({ x: rand() * w, y: rand() * h, v: 40 + rand() * 90, r: 0.8 + rand() * 2.2, p: rand() * Math.PI * 2, c: palette[Math.floor(rand() * palette.length)] });
            }
        } else if (id === 20014) {
            dur = 4.2;
            palette = ['#ffb7c5', '#ffd6e0', '#ffffff', '#ff8fab', '#c8f7c5'];
            for (let i = 0; i < 60; i++) {
                parts.push({ x: rand() * w, y: rand() * h, s: 5 + rand() * 9, vy: 20 + rand() * 45, vx: -15 + rand() * 30, rot: rand() * 6, vr: -1 + rand() * 2, p: rand() * 6, c: palette[Math.floor(rand() * palette.length)] });
            }
        } else if (id === 20029) {
            dur = 3.2;
            palette = ['#ffe8a3', '#ffd166', '#fff6d5'];
            for (let i = 0; i < 90; i++) {
                parts.push({ a: rand() * Math.PI * 2, d: rand(), r: 1 + rand() * 2.6, c: palette[Math.floor(rand() * palette.length)], p: rand() * 6 });
            }
        } else if (id === 20032) {
            dur = 3.0;
            palette = ['#ffe08a', '#ff6b6b', '#52d1ff', '#b6ff7a'];
            for (let i = 0; i < 14; i++) {
                parts.push({ t: i * 0.14, x: w * 0.08, y: h * (0.55 + (rand() - 0.5) * 0.3), tx: w * (0.5 + rand() * 0.4), ty: h * (0.22 + rand() * 0.5), c: palette[i % palette.length] });
            }
        } else if (id === 20009) {
            dur = 3.6;
            palette = ['#4da3ff', '#ff5d73', '#ffffff'];
        } else if (id === 20028) {
            dur = 3.4;
            palette = ['#ff5fa2', '#ffd166', '#5ad1ff', '#b388ff', '#7cffcb', '#ff8a5c'];
        } else if (id === 20033) {
            dur = 3.2;
            palette = ['#ff5d3a', '#ff9f1c', '#ffd166', '#fff1e6'];
        } else if (id === 50001 || id === 100001) {
            dur = 3.8;
            palette = id === 50001 ? ['#fb7299', '#ff9eb5', '#ffd1dd'] : ['#00aeec', '#4dc9f6', '#d9f6ff'];
            x = w * 0.5;
            y = h * 0.5;
        }
        this.active.push({ id, start: now, dur, text: p.text, info: p.info, seed: (rand() * 1e9) | 0, rand, x, y, parts, palette });
    }

    private glowText(text: string, x: number, y: number, font: string, fill: string, stroke?: string, shadow?: string, align: CanvasTextAlign = 'center') {
        const ctx = this.ctx;
        ctx.font = font;
        ctx.textAlign = align;
        ctx.textBaseline = 'middle';
        if (shadow) {
            ctx.shadowColor = shadow;
            ctx.shadowBlur = 18;
        }
        if (stroke) {
            ctx.lineWidth = 4;
            ctx.strokeStyle = stroke;
            ctx.strokeText(text, x, y);
        }
        ctx.fillStyle = fill;
        ctx.fillText(text, x, y);
        ctx.shadowBlur = 0;
    }

    private label(text: string, fallback: string) {
        const t = (text || '').replace(/\s+/g, ' ').trim();
        return (t || fallback).slice(0, 26);
    }

    private draw(e: ActiveEffect, age: number) {
        const ctx = this.ctx, w = this.w, h = this.h;
        const t = Math.min(1, age / e.dur);
        const alpha = Math.min(1, age * 6) * Math.min(1, (1 - t) * 4);
        const id = e.id;
        if (id === 20008 || id === 20010 || id === 20022) {
            // 烟花：升空 + 绽放
            const launch = Math.min(1, age / 0.35);
            const cx = e.x, cy = e.y;
            const startY = h * 0.92;
            const px = cx, py = startY + (cy - startY) * launch;
            ctx.globalAlpha = alpha;
            if (launch < 1) {
                ctx.strokeStyle = e.palette[0];
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.moveTo(px, py + 26);
                ctx.lineTo(px, py);
                ctx.stroke();
            } else {
                const tau = age - 0.35;
                ctx.globalCompositeOperation = 'lighter';
                for (const p of e.parts) {
                    const tt = tau - p.delay;
                    if (tt < 0) continue;
                    const dist = p.v * tt * (1 - 0.28 * Math.min(1, tt / 2));
                    const dx = Math.cos(p.a) * dist;
                    const dy = Math.sin(p.a) * dist + 60 * tt * tt;
                    const life = Math.max(0, 1 - tt / (e.dur - 0.4));
                    ctx.globalAlpha = alpha * life;
                    ctx.fillStyle = p.c;
                    ctx.beginPath();
                    ctx.arc(px + dx, py + dy, p.r * (0.4 + life * 0.8), 0, Math.PI * 2);
                    ctx.fill();
                    ctx.strokeStyle = p.c;
                    ctx.lineWidth = 1.2;
                    ctx.beginPath();
                    ctx.moveTo(px + dx, py + dy);
                    ctx.lineTo(px + dx - Math.cos(p.a) * 10 * life, py + dy - Math.sin(p.a) * 10 * life);
                    ctx.stroke();
                }
                ctx.globalCompositeOperation = 'source-over';
                const text = this.label(e.text, '');
                if (text) this.glowText(text, cx, cy + h * 0.16, 'bold 26px "Microsoft YaHei", "PingFang SC", sans-serif', '#fff7d6', 'rgba(120,60,10,.75)', 'rgba(255,200,80,.95)');
            }
        } else if (id === 20025) {
            // 黑洞：暗核 + 旋转吸积盘 + 被吸入的粒子
            const cx = e.x, cy = e.y, R = Math.min(w, h) * 0.17 * (0.6 + 0.4 * Math.min(1, age / 0.6));
            ctx.globalAlpha = alpha;
            const g = ctx.createRadialGradient(cx, cy, R * 0.15, cx, cy, R * 2.6);
            g.addColorStop(0, 'rgba(0,0,0,.98)');
            g.addColorStop(0.32, 'rgba(30,8,60,.92)');
            g.addColorStop(0.55, 'rgba(110,60,230,.45)');
            g.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(cx, cy, R * 2.6, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalCompositeOperation = 'lighter';
            for (let k = 0; k < 3; k++) {
                ctx.strokeStyle = e.palette[k];
                ctx.lineWidth = 2.2;
                ctx.globalAlpha = alpha * 0.65;
                ctx.beginPath();
                ctx.ellipse(cx, cy, R * (1.5 + k * 0.32), R * (0.42 + k * 0.1), age * 0.9 + k * 1.05, 0, Math.PI * 2);
                ctx.stroke();
            }
            for (const p of e.parts) {
                const prog = ((age * p.v + p.d) % 1);
                const d = R * 2.9 * (1 - prog) + R * 0.3;
                const a = p.a + age * (1.8 + (1 - prog) * 1.5);
                ctx.globalAlpha = alpha * (0.25 + prog * 0.75);
                ctx.fillStyle = p.c;
                ctx.beginPath();
                ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.72, p.r * (0.4 + prog), 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.globalCompositeOperation = 'source-over';
            const text = this.label(e.text, '');
            if (text) this.glowText(text, cx, cy + Math.max(h * 0.28, R * 2.9 + 14), 'bold 22px "Microsoft YaHei", sans-serif', '#e9d5ff', 'rgba(40,10,70,.9)', 'rgba(150,90,255,.9)');
        } else if (id === 20011) {
            // 沙尘：斜向流动的金色沙粒
            ctx.globalCompositeOperation = 'source-over';
            for (const p of e.parts) {
                const x = ((p.x + age * p.v * 1.3) % (w + 60)) - 30;
                const y = ((p.y + age * p.v * 0.6 + Math.sin(age * 2 + p.p) * 12) % (h + 30)) - 15;
                ctx.globalAlpha = alpha * (0.35 + 0.5 * (1 - t));
                ctx.fillStyle = p.c;
                ctx.beginPath();
                ctx.ellipse(x, y, p.r * 2.2, p.r, 0.5, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.globalAlpha = alpha * 0.25;
            const grd = ctx.createLinearGradient(0, 0, w, h);
            grd.addColorStop(0, 'rgba(245,208,138,0)');
            grd.addColorStop(0.5, 'rgba(245,208,138,.5)');
            grd.addColorStop(1, 'rgba(214,160,79,0)');
            ctx.fillStyle = grd;
            ctx.fillRect(0, 0, w, h);
            const text = this.label(e.text, '');
            if (text) this.glowText(text, w / 2, h / 2, 'bold 26px "Microsoft YaHei", sans-serif', '#fff1cf', 'rgba(80,50,10,.8)', 'rgba(245,208,138,.8)');
        } else if (id === 20014) {
            // 春日：飘落的花瓣
            for (const p of e.parts) {
                const x = ((p.x + age * p.vx * 2 + Math.sin(age * 1.6 + p.p) * 30) % (w + 40)) - 20;
                const y = ((p.y + age * p.vy * 2) % (h + 40)) - 20;
                ctx.save();
                ctx.translate(x, y);
                ctx.rotate(p.rot + age * p.vr * 2);
                ctx.globalAlpha = alpha * 0.85;
                ctx.fillStyle = p.c;
                ctx.beginPath();
                ctx.ellipse(0, 0, p.s, p.s * 0.45, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            }
            const text = this.label(e.text, '');
            if (text) this.glowText(text, w / 2, h / 2, 'bold 26px "Microsoft YaHei", sans-serif', '#ff8fab', 'rgba(255,255,255,.95)', 'rgba(255,183,197,.9)');
        } else if (id === 20029) {
            // 哈利波特：金色魔法阵与闪电
            const cx = w / 2, cy = h / 2;
            ctx.globalCompositeOperation = 'lighter';
            for (let k = 0; k < 2; k++) {
                ctx.strokeStyle = e.palette[k];
                ctx.globalAlpha = alpha * (0.6 - k * 0.2);
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(cx, cy, Math.min(w, h) * (0.2 + k * 0.09) * (0.6 + 0.4 * Math.min(1, age / 0.6)), age * 1.2 * (k ? -1 : 1), age * 1.2 * (k ? -1 : 1) + Math.PI * 1.5);
                ctx.stroke();
            }
            for (const p of e.parts) {
                const d = Math.min(w, h) * 0.34 * p.d * (0.7 + 0.3 * Math.min(1, age / 0.7));
                const a = p.a + age * 0.7 + Math.sin(age * 4 + p.p) * 0.15;
                ctx.globalAlpha = alpha * (0.55 + 0.45 * Math.sin(age * 6 + p.p));
                ctx.fillStyle = p.c;
                ctx.beginPath();
                ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.75, p.r, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.strokeStyle = '#fff3b0';
            ctx.lineWidth = 2.4;
            ctx.globalAlpha = alpha * (0.5 + 0.5 * Math.sin(age * 14));
            ctx.beginPath();
            let ly = 0, lx = cx + (e.rand() - 0.5) * w * 0.3;
            ctx.moveTo(lx, 0);
            for (let i = 1; i <= 5; i++) {
                ly = (h * 0.45 * i) / 5;
                lx += (e.rand() - 0.5) * 50;
                ctx.lineTo(lx, ly);
            }
            ctx.stroke();
            ctx.globalCompositeOperation = 'source-over';
            const text = this.label(e.text, '');
            if (text) this.glowText(text, cx, cy, 'bold 30px "Microsoft YaHei", serif', '#ffe8a3', 'rgba(90,55,5,.85)', 'rgba(255,220,120,.95)');
        } else if (id === 20032) {
            // 打僵尸：底部炮台连续射击并命中
            const turretX = w * 0.1, turretY = h * 0.82;
            ctx.globalAlpha = alpha;
            ctx.fillStyle = '#6b7d8d';
            ctx.beginPath();
            ctx.arc(turretX, turretY, 16, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#cfd8e0';
            ctx.fillRect(turretX - 5, turretY - 26, 10, 18);
            for (const p of e.parts) {
                const tt = age - p.t;
                if (tt < 0) continue;
                const prog = Math.min(1, tt / 0.55);
                const bx = p.x + (p.tx - p.x) * prog;
                const by = p.y + (p.ty - p.y) * prog - Math.sin(prog * Math.PI) * 24;
                ctx.fillStyle = p.c;
                ctx.globalAlpha = alpha * (prog < 1 ? 1 : Math.max(0, 1 - (tt - 0.55) * 3));
                ctx.beginPath();
                ctx.arc(bx, by, 4, 0, Math.PI * 2);
                ctx.fill();
                if (prog >= 1) {
                    ctx.strokeStyle = p.c;
                    ctx.lineWidth = 2;
                    const r2 = 8 + Math.min(20, (tt - 0.55) * 60);
                    ctx.beginPath();
                    ctx.arc(p.tx, p.ty, r2, 0, Math.PI * 2);
                    ctx.stroke();
                    ctx.fillStyle = '#9adf6b';
                    ctx.fillRect(p.tx - 12, p.ty - 22, 24, 28);
                }
            }
            const text = this.label(e.text, '');
            if (text) this.glowText(text, w * 0.62, h * 0.14, 'bold 24px "Microsoft YaHei", sans-serif', '#ffe08a', 'rgba(20,40,50,.9)', 'rgba(255,224,138,.8)');
        } else if (id === 20009) {
            // PK：双方进度条与火花
            const bw = Math.min(w * 0.56, 420), bx = (w - bw) / 2, by = h * 0.16, bh = 22;
            const p = Math.min(1, age / (e.dur - 0.5));
            ctx.globalAlpha = alpha;
            ctx.fillStyle = 'rgba(0,0,0,.55)';
            ctx.fillRect(bx - 4, by - 4, bw + 8, bh + 8);
            ctx.fillStyle = e.palette[0];
            ctx.fillRect(bx, by, bw * 0.5 * (0.55 + 0.45 * Math.sin(p * 20) * 0.15 + 0.3 * p), bh);
            ctx.fillStyle = e.palette[1];
            ctx.fillRect(bx + bw - bw * 0.5 * (0.55 + 0.45 * Math.sin(p * 20 + 1) * 0.15 + 0.3 * (1 - p)), by, bw * 0.5 * (0.55 + 0.45 * Math.sin(p * 20 + 1) * 0.15 + 0.3 * (1 - p)), bh);
            this.glowText('PK', w / 2, by + bh / 2, 'bold 26px "Microsoft YaHei", sans-serif', '#ffffff', 'rgba(0,0,0,.8)', 'rgba(255,255,255,.6)');
            ctx.globalCompositeOperation = 'lighter';
            for (let i = 0; i < 16; i++) {
                const pa = age * 5 + i;
                ctx.globalAlpha = alpha * 0.8;
                ctx.fillStyle = i % 2 ? e.palette[0] : e.palette[1];
                ctx.beginPath();
                ctx.arc(w / 2 + Math.cos(pa) * (20 + i * 6), by + bh / 2 + Math.sin(pa * 1.3) * (12 + i * 2), 2.4, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.globalCompositeOperation = 'source-over';
            const text = this.label(e.text, '');
            if (text) this.glowText(text, w / 2, by + 62, 'bold 22px "Microsoft YaHei", sans-serif', '#ffffff', 'rgba(0,0,0,.8)');
        } else if (id === 20028) {
            // 颜文字：彩色弹跳的大字
            const text = this.label(e.text, '(≧▽≦)');
            const bounce = Math.abs(Math.sin(age * 6)) * Math.min(h * 0.1, 36);
            ctx.font = 'bold 34px "Microsoft YaHei", "PingFang SC", sans-serif';
            const tw = ctx.measureText(text).width;
            let cx = (w - Math.min(tw, w - 20)) / 2;
            const scale = Math.min(1, (w - 20) / Math.max(tw, 1));
            ctx.translate(w / 2, h / 2 - bounce);
            ctx.scale(scale, scale);
            ctx.translate(-w / 2, -h / 2);
            const chars = text.split('');
            const step = tw / Math.max(chars.length, 1);
            let x = cx;
            for (let i = 0; i < chars.length; i++) {
                const hue = (age * 160 + i * 38) % 360;
                const yy = h / 2 + Math.sin(age * 9 + i * 0.8) * 10;
                ctx.fillStyle = `hsl(${hue}, 95%, 68%)`;
                ctx.strokeStyle = 'rgba(40,10,50,.9)';
                ctx.lineWidth = 5;
                ctx.textAlign = 'left';
                ctx.textBaseline = 'middle';
                ctx.strokeText(chars[i], x, yy);
                ctx.fillText(chars[i], x, yy);
                x += step;
            }
        } else if (id === 20033) {
            // 火星文：红橙发光抖动
            const text = this.label(e.text, '火星弹幕');
            const jx = (e.rand() - 0.5) * 4, jy = (e.rand() - 0.5) * 3;
            ctx.globalAlpha = alpha;
            this.glowText(text, w / 2 + jx, h / 2 + jy, 'bold 32px "Microsoft YaHei", sans-serif', e.palette[Math.floor(age * 10) % e.palette.length], 'rgba(60,10,0,.9)', 'rgba(255,120,40,.95)');
            ctx.globalCompositeOperation = 'lighter';
            for (let i = 0; i < 24; i++) {
                const a = e.rand() * Math.PI * 2;
                const d = 40 + ((age * 80 + e.rand() * 120) % 160);
                ctx.globalAlpha = alpha * (1 - d / 220);
                ctx.fillStyle = e.palette[i % 2];
                ctx.beginPath();
                ctx.arc(w / 2 + Math.cos(a) * d, h / 2 + Math.sin(a) * d * 0.6, 2, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.globalCompositeOperation = 'source-over';
        } else if (id === 50001 || id === 100001) {
            // UP主卡片 / 直播回放
            const text = this.label(e.text, id === 50001 ? 'UP主推荐' : '直播回放');
            const cx = e.x, cy = e.y - 40 * Math.min(1, age / 0.5);
            ctx.globalAlpha = alpha;
            ctx.font = 'bold 20px "Microsoft YaHei", sans-serif';
            const tw = Math.min(w - 60, Math.max(140, ctx.measureText(text).width + (id === 50001 ? 86 : 116)));
            const bh = 52;
            const x0 = cx - tw / 2, y0 = cy - bh / 2;
            const grd = ctx.createLinearGradient(x0, 0, x0 + tw, 0);
            grd.addColorStop(0, id === 50001 ? '#fb7299' : '#00aeec');
            grd.addColorStop(1, id === 50001 ? '#ffb3c8' : '#59d2ff');
            ctx.fillStyle = grd;
            ctx.shadowColor = 'rgba(0,0,0,.35)';
            ctx.shadowBlur = 14;
            this.roundRect(x0, y0, tw, bh, 26);
            ctx.fill();
            ctx.shadowBlur = 0;
            if (id === 50001) {
                ctx.fillStyle = '#fff';
                ctx.beginPath();
                ctx.arc(x0 + 30, cy, 17, 0, Math.PI * 2);
                ctx.fill();
                this.glowText('UP', x0 + 30, cy + 1, 'bold 14px Arial, sans-serif', '#fb7299');
            } else {
                ctx.fillStyle = 'rgba(255,255,255,.92)';
                this.roundRect(x0 + 14, cy - 11, 68, 22, 11);
                ctx.fill();
                this.glowText('直播回放', x0 + 48, cy + 1, 'bold 13px "Microsoft YaHei", sans-serif', '#0077a8');
            }
            const tx = id === 50001 ? x0 + 58 : x0 + 92;
            this.glowText(text, tx, cy + 1, 'bold 20px "Microsoft YaHei", sans-serif', '#ffffff', undefined, undefined, 'left');
        }
    }

    private roundRect(x: number, y: number, w: number, h: number, r: number) {
        const ctx = this.ctx;
        const rr = Math.min(r, w / 2, h / 2);
        ctx.beginPath();
        ctx.moveTo(x + rr, y);
        ctx.arcTo(x + w, y, x + w, y + h, rr);
        ctx.arcTo(x + w, y + h, x, y + h, rr);
        ctx.arcTo(x, y + h, x, y, rr);
        ctx.arcTo(x, y, x + w, y, rr);
        ctx.closePath();
    }
}