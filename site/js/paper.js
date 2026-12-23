import { mix } from './season.js';

// 平らな紙を切って重ねる、という描き方だけをまとめたもの。
// 1枚ごとに「落ち影・紙・明るい切り口」の3回で描く。
export class Paper {
  constructor(ctx) {
    this.c = ctx;
    this.fog = 0;           // 0〜1。遠いほど空の色に近づける
    this.haze = '#ffffff';
    this.detail = true;     // 小さく見える物は影と切り口を省く
    this.cache = new Map();
  }
  clear() { this.cache.clear(); }
  col(hex) {
    const f = Math.round(this.fog * 10);
    if (!f) return hex;
    const k = hex + f;
    let v = this.cache.get(k);
    if (!v) this.cache.set(k, v = mix(hex, this.haze, f / 10));
    return v;
  }
  cut(path, color, lift = 4) {
    const c = this.c;
    if (this.detail && lift) {
      c.translate(lift * .7, lift);
      c.fillStyle = 'rgba(58,62,92,.17)';
      c.fill(path);
      c.translate(-lift * .7, -lift);
    }
    c.fillStyle = this.col(color);
    c.fill(path);
    if (this.detail) {
      c.strokeStyle = 'rgba(255,255,255,.42)';
      c.lineWidth = 1.4;
      c.stroke(path);
    }
  }
  flat(path, color) { this.c.fillStyle = this.col(color); this.c.fill(path); }
  line(path, color, w) {
    const c = this.c;
    c.strokeStyle = this.col(color); c.lineWidth = w; c.lineCap = c.lineJoin = 'round';
    c.stroke(path);
  }
  at(x, y, r, sx, sy, fn) {
    const c = this.c;
    c.save(); c.translate(x, y); if (r) c.rotate(r); c.scale(sx, sy); fn(); c.restore();
  }
  text(s, x, y, size, color) {
    const c = this.c;
    c.font = `${size}px "Yusei Magic","Zen Maru Gothic","Hiragino Maru Gothic ProN",sans-serif`;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = this.col(color); c.fillText(s, x, y);
  }
}

export const P = d => new Path2D(d);
export const circ = (x, y, r, ry = r) => { const p = new Path2D(); p.ellipse(x, y, r, ry, 0, 0, 7); return p; };
export const rr = (x, y, w, h, r) => { const p = new Path2D(); p.roundRect(x, y, w, h, r); return p; };
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
export const back = t => { t = clamp(t) - 1; return 1 + 2.2 * t * t * t + 1.2 * t * t; };
export function random(seed) {
  return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
