import * as T from '../vendor/three.module.min.js';
import { Kit } from './kit.js';
import { rnd, reseed } from './tex.js';

// 雪の日だけ足す、厚みのある雪。屋根、日よけ、手すり、灯りの上などに載せる。初めて雪になった時に一度だけ作る
const WHITE = '#eef2fb', ICE = '#c9dcec';
const lump = (x, z) => Math.sin(x * 2.3 + z * 1.7) * .5 + Math.sin(x * 5.1 - z * 3.3 + 1) * .3 + Math.sin(x * 11 + z * 9) * .2;

export function snowfall(town, PLACES) {
  reseed(88); const k = new Kit();
  // ふちの丸い、板のような雪。y は載せる面の高さ、tilt は前への傾き
  const pile = (w, d, h, x, y, z, tilt = 0) => {
    const e = Math.min(.16, w * .5, d * .5), cut = (l, step) => { const p = [0, .08, .3, .62, 1].map(t => t * e), n = Math.max(1, Math.min(26, Math.round((l - 2 * e) / step))), mid = Array.from({ length: n - 1 }, (_, i) => e + (l - 2 * e) * (i + 1) / n); return [...p, ...mid, ...(l - 2 * e > .002 ? [l - e] : []), ...p.slice(0, 4).reverse().map(v => l - v)]; };
    const X = cut(w, .3), Z = cut(d, .3), P = [], I = [], side = (v, l) => { const t = Math.min(1, Math.min(v, l - v) / e); return Math.sqrt(1 - (1 - t) ** 2); };
    for (const b of Z) for (const a of X) { const s = side(a, w) * side(b, d); P.push(a - w / 2, s * h * (1 + lump(a + x, b + z) * .3) - .012, b - d / 2); }
    const n = X.length; for (let j = 0; j < Z.length - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; I.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); k.geo('smooth', g, x, y, z, WHITE, tilt ? [tilt, 0, 0] : undefined);
  };
  const dome = (r, h, x, y, z, inner = 0) => { const p = []; for (let i = 0; i <= 8; i++) { const t = i / 8; p.push(inner ? new T.Vector2(r - (r - inner) * t, Math.sin(t * Math.PI) * h) : new T.Vector2(Math.max(.001, r * Math.cos(t * 1.5708)), Math.sin(t * 1.5708) * h)); } k.geo('smooth', new T.LatheGeometry(p, 28), x, y - .01, z, WHITE); };
  const gable = (w, d, h, x, y, z, over = .28, t = .15) => { const a = Math.atan2(h, d / 2), l = Math.hypot(h, d / 2) + over; for (const s of [1, -1]) pile(w + over * 2 + .05, l + .08, t, x, y + h - Math.sin(a) * l / 2 + Math.cos(a) * .04, z + s * (Math.cos(a) * l / 2 + Math.sin(a) * .04), s * a); };
  const ice = (x0, x1, y, z, n, max = .22) => { for (let i = 0; i < n; i++) { const l = max * (.25 + rnd() * .75); k.geo('glass', new T.ConeGeometry(.012 + l * .06, l, 6).rotateX(Math.PI), x0 + (x1 - x0) * (i + rnd() * .8) / n, y - l / 2, z, ICE); } };

  { const x = PLACES.care.x; // 写真店
    pile(4.95, .4, .16, x, 5.77, .02); for (const s of [-1, 1]) pile(.3, 3.3, .13, x + s * 2.24, 5.7, -1.7); pile(4.2, 3, .2, x, 5.38, -1.85); pile(.56, .56, .12, x - 1.5, 6.46, -2.2);
    pile(4.86, 1.06, .12, x, 2.425, .5, .3); pile(4.95, .3, .08, x, 3.46, .1); for (const s of [-1.5, 0, 1.5]) pile(1.12, .2, .07, x + s, 3.67, .09); pile(.2, .52, .1, x + 2.12, 5.1, .5); pile(.5, .62, .06, x + 1.05, .22, .02); ice(x - 2.3, x + 2.3, 3.37, .22, 15, .2); }
  { const { x, z } = PLACES.spot; // 灯台
    dome(.76, .74, x, 6.86, z); dome(1.15, .08, x, 5.69, z, .6); dome(1.25, .09, x, .44, z, .95); pile(1.4, .13, .08, x + 1.62, 1.8, z + 1.08); pile(2.5, .9, .07, x + 2.4, .1, z + .85); }
  { const { x, z } = PLACES.dice; // ベンチ、街灯、自動販売機
    pile(1.94, .62, .075, x - .4, .655, z + .06); pile(1.92, .1, .09, x - .4, 1.265, z - .36); dome(.27, .24, x + 1.05, 3.43, z + .1); pile(.9, .72, .14, x - 2.1, 1.85, z - .8); }
  { const x = PLACES.share.x, top = 6.28; // アパート
    pile(5.4, .24, .13, x, top + .46, .02); for (const s of [-1, 1]) pile(.24, 3.4, .13, x + s * 2.6, top + .46, -1.7); pile(5, 3.1, .15, x, top + .16, -1.75); dome(.68, .28, x - 1.5, top + 1.57, -1.8); pile(1.36, 1.26, .14, x + 1.4, top + 1.11, -2.3);
    for (let f = 1; f < 4; f++) pile(5.32, .09, .06, x, .3 + f * 1.42 + .67, .78); pile(2.06, .94, .11, x, 1.67, .36); ice(x - .95, x + .95, 1.56, .79, 8, .13); }
  { const { x, z } = PLACES.contest; // 掲示板と、後ろの家
    gable(3.1, .74, .3, x, 2.665, z, .02, .1); ice(x - 1.6, x + 1.6, 2.59, z + .46, 13, .1); for (const s of [-1, 1]) pile(.36, .36, .05, x + s * 1.42, .32, z); gable(3.8, 2.4, 1.15, x, 2.6, -3.9); }
  { const x = PLACES.office.x; // 管理棟
    k.geo('smooth', new T.CylinderGeometry(.95, 2.8, 1.17, 4).rotateY(Math.PI / 4).scale(1, 1, .84), x, 6.16, -1.6, WHITE); pile(4.02, .34, .11, x, 5.5, -.03); pile(1.4, 1.18, .12, x, 6.76, -1.6);
    k.geo('smooth', new T.TorusGeometry(.54, .07, 8, 26, Math.PI * .84).rotateZ(Math.PI * .08).scale(1, 1, 2.4), x, 6.37, -.2, WHITE); pile(3.9, .13, .06, x, 3.2, .03); for (const s of [-1.02, 0, 1.02]) pile(.88, .18, .06, x + s, 3.43, -.01); for (const s of [-.99, .99]) pile(.92, .18, .06, x + s, 1.38, -.01); pile(1.74, .15, .08, x, 2.96, .11); ice(x - 1.9, x + 1.9, 5.3, .09, 14, .2); }
  for (const r of town.roofs) r.flat ? pile(r.w, r.d, .17, r.x, r.y, r.z) : gable(r.w, r.d, r.h, r.x, r.y, r.z);
  dome(.25, .19, 3.9, 1.17, 1.6); for (const z of [5, 1.6, 8.2]) dome(.21, .12, -13.1, .52, z); for (const x of [-6.05, 5.15, 15.9]) dome(.2, .1, x, 5.66, 2.2); pile(.56, .3, .07, -7.1, .98, 1.55);
  // 歩道の端に寄せた雪と、建物の足もとの吹きだまり
  const bank = (a, b, z, d, h) => { for (let x = a; x < b; x += 1.7) pile(Math.min(2.6, b - x + .5), d * (.85 + rnd() * .3), h * (.75 + rnd() * .5), x + .85, .09, z + rnd() * .05); };
  bank(-12.6, 4, 2.5, .34, .11); bank(8, 20, 2.5, .34, .11); // 横断歩道の前は、あけておく
  bank(-11.5, -8.6, .14, .32, .1); bank(-1.05, .6, .2, .32, .1); bank(2.45, 4.1, .2, .32, .1); bank(10.95, 11.9, .15, .3, .1); bank(13.75, 14.7, .15, .3, .1);
  return k.build();
}
