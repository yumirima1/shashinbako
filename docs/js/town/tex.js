import * as T from '../vendor/three.module.min.js';

// 質感の絵は、すべてこの端末の中で作る。画像を読み込まないので、通信は軽いまま。
// 高さの絵を1枚描き、色と凹凸（法線）の両方をそこから作る。
const S = 512, M = S - 1;
let seed = 7;
export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export const reseed = n => { seed = n; };

// 端がつながる雲もよう
const cloud = (() => {
  const out = new Float32Array(S * S);
  for (const [n, amp] of [[4, .5], [8, .26], [16, .14], [64, .1]]) {
    const g = Float32Array.from({ length: n * n }, rnd), s = S / n;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const fx = x / s, fy = y / s, ix = fx | 0, iy = fy | 0, u = fx - ix, v = fy - iy, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), jx = (ix + 1) % n, jy = (iy + 1) % n;
      out[y * S + x] += amp * ((g[iy * n + ix] * (1 - a) + g[iy * n + jx] * a) * (1 - b) + (g[jy * n + ix] * (1 - a) + g[jy * n + jx] * a) * b);
    }
  }
  return out;
})();
const N = (x, y) => cloud[(y & M) * S + (x & M)];
const clamp = v => v < 0 ? 0 : v > 1 ? 1 : v, step = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
const cell = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };

// f(x, y) → [高さ, 赤, 緑, 青]（どれも 0〜1）
function make(f, bump, repeat) {
  const c = new Uint8Array(S * S * 4), n = new Uint8Array(S * S * 4), h = new Float32Array(S * S);
  for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) { const v = f(x, y); h[i] = v[0]; c[i * 4] = clamp(v[1]) * 255; c[i * 4 + 1] = clamp(v[2]) * 255; c[i * 4 + 2] = clamp(v[3]) * 255; c[i * 4 + 3] = 255; }
  for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) {
    const dx = (h[y * S + ((x - 1) & M)] - h[y * S + ((x + 1) & M)]) * bump, dy = (h[((y - 1) & M) * S + x] - h[((y + 1) & M) * S + x]) * bump, l = 1 / Math.hypot(dx, dy, 1);
    n[i * 4] = (dx * l * .5 + .5) * 255; n[i * 4 + 1] = (dy * l * .5 + .5) * 255; n[i * 4 + 2] = (l * .5 + .5) * 255; n[i * 4 + 3] = 255;
  }
  const tex = (d, srgb) => { const t = new T.DataTexture(d, S, S); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; if (srgb) t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; return t; };
  return { map: tex(c, true), normal: tex(n), repeat };
}

// repeat は、1枚の絵が町の何マス分か
export const TEX = {
  brick: () => make((x, y) => {
    const row = y >> 5, bx = (x + (row & 1) * 32) & M, col = bx >> 6, u = bx & 63, v = y & 31, w = N(x * 3, y * 3) * 3;
    const e = Math.min(step(1 + w, 4 + w, u) * step(1 + w, 4 + w, 63 - u), step(1 + w, 4 + w, v) * step(1 + w, 4 + w, 31 - v));
    const t = .62 + cell(col, row) * .36 + (N(x, y) - .5) * .5, warm = cell(col + 9, row) * .12, soot = N(x >> 1, (y >> 1) + 90) * .3;
    const m = .66 + N(x * 2, y * 2) * .2;
    return [e * .8 + N(x * 4, y * 4) * .3, m + (t - soot - m) * e, m + (t * .95 - soot - warm - m) * e, m * .96 + (t * .92 - soot - warm - m * .96) * e];
  }, 2.4, 2.4),
  plaster: () => make((x, y) => {
    const a = N(x, y), run = step(.52, .8, N(x * 2, y >> 3)) * .16, crack = step(.012, 0, Math.abs(N(x, y + 200) - .5)) * step(.5, .7, N(x + 77, y)) * .3, t = .86 + (a - .5) * .24 - run - crack;
    return [N(x * 4, y * 4) * .5 + a * .5 - crack * 2, t, t * .985, t * .96];
  }, 1.6, 3.4),
  wood: () => make((x, y) => {
    const p = x >> 6, u = x & 63, gap = step(0, 3, u) * step(0, 3, 63 - u), g = N(x * 5 + p * 90, (y >> 2) + p * 130), ring = .5 + .5 * Math.sin((N(x * 2 + p * 61, (y >> 2) + p * 47) * 30 + u * .1)), t = (.6 + cell(p, 3) * .26 + (g - .5) * .5 + ring * .1) * (.35 + .65 * gap);
    return [gap * .8 + g * .3, t, t * .95, t * .88];
  }, 2.2, 1.8),
  roof: () => make((x, y) => {
    const u = (x & 63) / 64, v = (y & 63) / 64, wave = Math.sin(u * Math.PI), lip = step(0, .12, v), t = (.52 + wave * .3 + cell(x >> 6, y >> 6) * .16 + (N(x, y) - .5) * .4) * (.45 + .55 * lip);
    return [wave * 1.6 + (1 - v) * .9 * lip, t, t, t * 1.02];
  }, 3, 2.4),
  metal: () => make((x, y) => {
    const a = N(x, y), r = step(.5, .68, a * .7 + N(x * 3, y * 3) * .3), t = .8 + (N(x * 2, y >> 2) - .5) * .2;
    return [.5 - r * .4 + N(x * 4, y * 4) * r * .7, t + (.46 + N(x * 4, y) * .2 - t) * r, t + (.25 + N(x * 4, y) * .12 - t) * r, t + (.14 - t) * r];
  }, 1.4, 2.6),
  stone: () => make((x, y) => {
    const row = y >> 6, o = (cell(row, 5) * 64) | 0, bx = (x + o) & M, wide = 64, col = (bx / wide) | 0, u = bx % wide, v = y & 63, w = N(x * 2, y * 2) * 4;
    const e = step(w, 5 + w, u) * step(w, 5 + w, wide - 1 - u) * step(w, 5 + w, v) * step(w, 5 + w, 63 - v), t = .56 + cell(col, row) * .24 + (N(x * 3, y * 3) - .5) * .42;
    return [e + N(x * 3, y * 3) * .3, .36 + (t - .36) * e, .35 + (t * .985 - .35) * e, .35 + (t * .95 - .35) * e];
  }, 2.2, 3),
  road: () => make((x, y) => {
    const g = N(x * 7, y * 7), a = N(x, y), crack = step(.008, 0, Math.abs(N(x + 40, y + 10) - .47)) * step(.56, .7, N(x + 200, y + 90)) * .2, t = .5 + (g - .5) * .5 + (a - .5) * .3 - crack;
    return [g - crack * 3, t, t, t * 1.02];
  }, 1.4, 4),
};

export function wave() { return make((x, y) => { const a = N(x, y) * .6 + N(x * 2 + 50, y * 2) * .4; return [a, 1, 1, 1]; }, 9, 5).normal; }

// 窓の中。カーテン、棚、植物の影など6種類を1枚に並べる
export function rooms() {
  const c = document.createElement('canvas'); c.width = 768; c.height = 160; const x = c.getContext('2d');
  for (let i = 0; i < 6; i++) {
    x.save(); x.translate(i * 128, 0); x.beginPath(); x.rect(0, 0, 128, 160); x.clip();
    const g = x.createRadialGradient(64, 34, 4, 64, 60, 130); g.addColorStop(0, '#fff'); g.addColorStop(.4, '#d8cbb8'); g.addColorStop(1, '#6b5a4c'); x.fillStyle = g; x.fillRect(0, 0, 128, 160);
    x.fillStyle = 'rgba(40,26,20,.72)';
    if (i === 0 || i === 3) { for (let s = 0; s < 7; s++) { x.fillStyle = `rgba(120,86,64,${.3 + (s % 2) * .24})`; x.fillRect(s * 7, 0, 7, 160); x.fillRect(121 - s * 7, 0, 7, 160); } }
    if (i === 1) { x.fillRect(0, 92, 128, 6); x.fillRect(12, 60, 12, 32); x.fillRect(28, 66, 8, 26); x.fillRect(38, 56, 10, 36); x.fillRect(84, 70, 26, 22); }
    if (i === 2 || i === 3) { x.beginPath(); x.ellipse(88, 118, 13, 22, .5, 0, 7); x.ellipse(70, 112, 11, 24, -.4, 0, 7); x.ellipse(80, 98, 8, 22, 0, 0, 7); x.fill(); x.fillRect(66, 134, 28, 26); }
    if (i === 4) { for (let s = 0; s < 14; s++) { x.fillStyle = 'rgba(70,50,40,.5)'; x.fillRect(0, s * 12, 128, 5); } }
    if (i === 5) { x.fillRect(60, 0, 3, 40); x.beginPath(); x.moveTo(42, 58); x.lineTo(82, 58); x.lineTo(70, 38); x.lineTo(54, 38); x.fill(); x.fillRect(0, 128, 128, 5); }
    x.restore();
  }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}
// 灯りのにじみ（光の量）と、やわらかい丸い影（濃さ）
export function halo(shade) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (let i = 0; i <= 20; i++) { const r = i / 20, a = Math.pow(1 - r, 3.2) * 255 | 0; g.addColorStop(r, shade ? `rgba(0,0,0,${a / 255})` : `rgb(${a},${a},${a})`); } x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new T.CanvasTexture(c); return t;
}
