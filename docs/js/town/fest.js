import * as T from '../vendor/three.module.min.js';
import { Kit, U } from './kit.js';
import { rnd } from './tex.js';

// 後から足した行事の飾り。k は止まった飾り、返すのは動く物（userData.tick を持つ）
const add = (g, o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
const live = o => { o.traverse(m => { m.matrixAutoUpdate = true; }); return o; };
const chochin = (k, x, y, z, s = 1, c = '#c7402c') => { k.geo('bulb', new T.SphereGeometry(.13 * s, 12, 8).scale(1, 1.25, 1), x, y, z, c); for (const d of [-1, 1]) k.cyl('smooth', .06 * s, .06 * s, .03 * s, x, y + d * .155 * s - .015 * s, z, '#1f1c1e', 10); };

const SERIF = '"Zen Antique","Hiragino Mincho ProN","Yu Mincho",serif';
let mats = []; // 文字の入った布や看板。暗くなると灯る
function cloth(g, w, h, x, y, z, bg, fg, text, { ry = 0, down } = {}) {
  const c = document.createElement('canvas'), W = down ? 128 : 512, H = Math.round(W * h / w), q = c.getContext('2d'), n = [...text]; c.width = W; c.height = H; q.fillStyle = bg; q.fillRect(0, 0, W, H); q.fillStyle = fg; q.textAlign = 'center'; q.textBaseline = 'middle';
  if (down) { const s = Math.min(W * .74, H / (n.length + .3)); q.font = `${s}px ${SERIF}`; n.forEach((t, i) => q.fillText(t, W / 2, H / 2 + (i - (n.length - 1) / 2) * s * 1.02)); } else { q.font = `${Math.min(H * .72, W / (n.length + .6))}px ${SERIF}`; q.fillText(text, W / 2, H * .54); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; const m = new T.MeshStandardMaterial({ map: t, emissive: '#fff', emissiveMap: t, emissiveIntensity: .1, roughness: .8, side: T.DoubleSide }), o = add(g, new T.Mesh(new T.PlaneGeometry(w, h), m), x, y, z); o.rotation.y = ry; mats.push(m); return o;
}
const bloom = (k, x, y, z, r, c) => k.geo('smooth', new T.IcosahedronGeometry(r, 0), x, y, z, c, [rnd() * 3, rnd() * 3, 0]);
const lanterns = (k, a, b, sag, n, cs, s = .8) => { k.wire(a, b, sag, .01, '#2a2422'); for (let i = 0; i < n; i++) { const t = (i + .5) / n; chochin(k, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t) - .17 * s, a[2] + (b[2] - a[2]) * t, s, cs[i % cs.length]); } };
const rows = (k, cs) => { lanterns(k, [-11.6, 5.2, .3], [-6.8, 5.2, .3], .1, 9, cs); lanterns(k, [-1.2, 4.95, .95], [4.2, 4.95, .95], .1, 10, cs); chochin(k, 5.95, 2.3, 1.25, .95, cs[0]); chochin(k, 9.25, 2.3, 1.25, .95, cs[0]); lanterns(k, [10.9, 5.1, .25], [14.7, 5.1, .25], .08, 7, cs); };
const heart = (s, d = .3) => { const h = new T.Shape(); h.moveTo(0, -.5); h.bezierCurveTo(-.95, .1, -.55, .72, 0, .3); h.bezierCurveTo(.55, .72, .95, .1, 0, -.5); return new T.ExtrudeGeometry(h, { depth: d, bevelEnabled: true, bevelSize: .06, bevelThickness: .06, bevelSegments: 1, curveSegments: 6 }).translate(0, 0, -d / 2).scale(s, s, s); };
// 屋台。通りのすき間に並べる
const SPOTS = [[-12.35, .35, .15], [4.95, .35, -.1], [10.25, .1, 0], [15.75, .5, -.15]];
function stall(k, g, [x, z, ry], [text, c1, c2], goods) {
  const o = new T.Group(); add(g, o, x, 0, z); o.rotation.y = ry; cloth(o, 1.5, .34, 0, 2.02, .56, c1, '#fff4dc', text);
  k.in(x, .1, z, ry, q => {
    for (const a of [-.72, .72]) for (const b of [-.42, .5]) q.box('wood', .05, 2, .05, a, 0, b, '#8a6a48'); q.box('wood', 1.5, .72, .1, 0, 0, .5, '#9a7650'); q.box('wood', 1.56, .06, .62, 0, .72, .26, '#b08a5c'); q.box('smooth', 1.48, 1.2, .03, 0, .74, -.42, '#d9c9a6');
    for (let i = 0; i < 6; i++) q.box('smooth', .27, .035, 1.24, -.675 + i * .27, 2.2, .12, i % 2 ? c2 : c1, { r: [.22, 0, 0], b: 0 }); q.ball('bulb', .06, -.4, 1.7, .2, '#ffe2a6'); q.ball('bulb', .06, .4, 1.7, .2, '#ffe2a6'); for (const a of [-.86, .86]) chochin(q, a, 1.72, .56, .8);
    for (let i = 0; i < 10; i++) { const a = -.6 + (i % 5) * .3, b = .16 + (i / 5 | 0) * .24, c = ['#c8372c', '#f2b8c6', '#f0c860', '#8fc4d0', '#f4efe2'][(i + goods) % 5]; if (goods % 3 === 0) { q.ball('smooth', .075, a, .93, b, '#c23a2a'); q.cyl('smooth', .008, .008, .16, a, .78, b, '#e8dcc0', 4); } else if (goods % 3 === 1) q.ball('smooth', .12, a, .92, b, ['#f6d5dd', '#f7f2ea', '#cfe6ee'][i % 3], [1, 1.15, 1]); else { q.box('smooth', .2, .05, .16, a, .78, b, '#e9ddc2'); q.ball('smooth', .07, a, .85, b, c, [1.2, .6, 1]); } }
  });
}
const STALLS = [['りんごあめ', '#b0322a', '#f4ead2'], ['わたあめ', '#d0708a', '#fbf2ea'], ['やきそば', '#c9641f', '#f6e6c4'], ['金魚すくい', '#2d6a86', '#eef2ea']];
// 花火。いま見ている所の空に打ち上げる
function fireworks(town) {
  const N = 110, g = new T.Group(), all = [], C = [['#ffd27a', '#ff8a5a'], ['#9fd8ff', '#ffffff'], ['#ffb0c0', '#ffe6b0'], ['#b8f0b0', '#ffe9a0'], ['#ffe2a0', '#fff6dc']], X = [-.5, .42, -.05, .62, -.28];
  for (let i = 0; i < 5; i++) { const p = new Float32Array(N * 3), c = new Float32Array(N * 3), d = []; for (let j = 0; j < N; j++) { const u = 1 - 2 * (j + .5) / N, a = j * 2.39996, r = Math.sqrt(1 - u * u), s = j % 3 ? 1 : .55; d.push([Math.cos(a) * r * s, u * s, Math.sin(a) * r * s, j % 3 ? 0 : 1]); } const q = new T.BufferGeometry(); q.setAttribute('position', new T.BufferAttribute(p, 3)); q.setAttribute('color', new T.BufferAttribute(c, 3)); const o = new T.Points(q, new T.PointsMaterial({ size: .5, vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false })); o.frustumCulled = false; o.layers.set(1); o.userData.own = true; g.add(o); all.push({ o, p, c, d, i }); }
  const v = new T.Vector3(), col = new T.Color(); let light = 1; g.userData.light = x => { light = x; };
  g.userData.view = (cam, t) => { for (const { o, p, c, d, i } of all) {
    const T0 = 5.2, s = t / T0 + i * .37, n = Math.floor(s), u = (s - n) * T0, b = u - .9; o.visible = light > .5; if (!o.visible) continue;
    v.set(X[(i + n * 2) % 5], .62 + ((i * 7 + n * 3) % 5) * .07, .5).unproject(cam).sub(cam.position).normalize().multiplyScalar(74).add(cam.position); o.position.copy(v);
    const R = 4.6 * (1 - Math.exp(-Math.max(0, b) * 2.1)), fade = b < 0 ? 0 : Math.max(0, 1 - b / 3.1) ** 1.4 * 5; for (let j = 0; j < N; j++) { const q = d[j]; if (b < 0) { p[j * 3] = 0; p[j * 3 + 1] = -9 * (1 - Math.max(0, u - j * .0025) / .9) ** 1.6; p[j * 3 + 2] = 0; col.set('#ffcf8a').multiplyScalar(j < 40 ? 1.1 * (1 - j / 40) : 0); } else { p[j * 3] = q[0] * R; p[j * 3 + 1] = q[1] * R - b * b * .28; p[j * 3 + 2] = q[2] * R; col.set(C[(i + n) % 5][q[3]]).multiplyScalar(fade * (b > 1.6 ? .5 + .5 * Math.sin(t * 8 + j * 7) : 1)); } c[j * 3] = col.r; c[j * 3 + 1] = col.g; c[j * 3 + 2] = col.b; }
    o.geometry.attributes.position.needsUpdate = o.geometry.attributes.color.needsUpdate = true; } };
  return g;
}
// 通りをゆっくり進む物
const parade = (o, secs, z, hop = 0) => t => { const u = (t / secs + .2) % 1; o.position.set(-15 + u * 38, Math.abs(Math.sin(t * 5)) * hop, z); };
// 山笠
function yama(k, s = 1) {
  for (let i = 0; i < 6; i++) k.box('wood', 3.4 * s, .07 * s, .07 * s, 0, .62 * s, (-.5 + i * .2) * s, '#c79a62'); for (const x of [-.6, .6]) for (const z of [-.42, .42]) k.box('wood', .12 * s, .62 * s, .12 * s, x * s, 0, z * s, '#a87a4a');
  k.box('wood', 1.7 * s, .2 * s, 1.24 * s, 0, .7 * s, 0, '#8d2a22'); k.box('brass', 1.74 * s, .05 * s, 1.28 * s, 0, .9 * s, 0, '#d2a44e');
  for (let i = 0; i < 26; i++) { const t = i / 26, r = (.72 - t * .3) * s, a = i * 2.4; k.ball('smooth', (.2 - t * .05) * s, Math.cos(a) * r, (1 + t * 1.7) * s, Math.sin(a) * r * .72, ['#3f5a4a', '#5a6a5a', '#38505a'][i % 3], [1.2, .8, 1]); }
  for (let i = 0; i < 34; i++) { const t = i / 34, r = (.86 - t * .36) * s, a = i * 2.05; bloom(k, Math.cos(a) * r, (1.05 + t * 1.75) * s, Math.abs(Math.sin(a)) * r * .75 + .05, (.07 + rnd() * .05) * s, ['#e8b8c6', '#f4e6d8', '#e0584a', '#f2c65a'][i % 4]); }
  for (let i = 0; i < 9; i++) k.geo('smooth', new T.TorusGeometry(.16 * s, .035 * s, 6, 12, 4.2), (-.7 + i * .175) * s, 1.02 * s, .62 * s, i % 2 ? '#6fb0c8' : '#f2f4f0', [0, 0, i]);
  for (const [x, y, z, c, h] of [[-.34, 1.32, .52, '#b8322a', '#e8c25a'], [.36, 1.7, .48, '#2f5a86', '#d8d2c4'], [-.12, 2.2, .4, '#4a7a4a', '#e8c25a']]) { k.geo('smooth', new T.ConeGeometry(.24 * s, .5 * s, 10), x * s, y * s, z * s, c); k.ball('smooth', .1 * s, x * s, (y + .3) * s, z * s, '#f0dcc4'); k.ball('brass', .115 * s, x * s, (y + .35) * s, (z - .03) * s, h, [1, .7, 1]); for (const d of [-1, 1]) k.geo('brass', new T.ConeGeometry(.022 * s, .2 * s, 5), (x + d * .08) * s, (y + .47) * s, z * s, '#e8c25a', [0, 0, -d * .5]); k.box('brass', .02 * s, .5 * s, .02 * s, (x + .24) * s, y * s, (z + .06) * s, '#d8dde0', { b: 0, r: [0, 0, -.5] }); }
  k.box('smooth', .7 * s, .34 * s, .5 * s, 0, 2.72 * s, 0, '#f4efe2'); for (const [w, y] of [[.95, 3.02], [.7, 3.3]]) { k.geo('smooth', new T.ConeGeometry(w * .72 * s, .24 * s, 4).rotateY(.785), 0, (y + .1) * s, 0, '#3b5560'); k.box('smooth', w * .55 * s, .2 * s, w * .5 * s, 0, (y + .16) * s, 0, '#f4efe2'); } k.geo('smooth', new T.ConeGeometry(.4 * s, .3 * s, 4).rotateY(.785), 0, 3.66 * s, 0, '#3b5560'); for (const d of [-1, 1]) k.geo('brass', new T.ConeGeometry(.04 * s, .18 * s, 5), d * .14 * s, 3.8 * s, 0, '#e8c25a', [0, 0, -d * .4]);
  for (const x of [-.8, .8]) { k.cyl('wood', .015 * s, .015 * s, 2.3 * s, x * s, .9 * s, -.3 * s, '#c79a62', 5); k.box('smooth', .02, 1.1 * s, .26 * s, x * s, 2 * s, -.16 * s, x < 0 ? '#b8322a' : '#2f5a86', { b: 0 }); }
}
function koi(len, c) { // こいのぼり。口は輪、尾は二つに分かれる
  const S = 14, R = 12, p = [], uv = [], ix = [], prof = t => t < .12 ? .8 + t * 1.7 : t < .78 ? 1 - (t - .12) * .75 : .5 + (t - .78) * 1.9;
  for (let i = 0; i <= S; i++) for (let j = 0; j <= R; j++) { const t = i / S, a = j / R * 6.2832, r = len * .125 * prof(t), flat = t > .78 ? .12 : 1; p.push(t * len, Math.sin(a) * r, Math.cos(a) * r * flat); uv.push(t, j / R); } for (let i = 0; i < S; i++) for (let j = 0; j < R; j++) { const a = i * (R + 1) + j; ix.push(a, a + 1, a + R + 1, a + 1, a + R + 2, a + R + 1); }
  const q = document.createElement('canvas'); q.width = 512; q.height = 256; const x = q.getContext('2d'); x.fillStyle = c; x.fillRect(0, 0, 512, 256); x.fillStyle = '#f7f1e2'; x.fillRect(0, 0, 118, 256); for (let i = 0; i < 9; i++) for (let j = 0; j < 7; j++) { x.beginPath(); x.arc(150 + i * 30, j * 43 + (i % 2) * 21, 19, 1.7, 4.6); x.strokeStyle = '#f7f1e2'; x.lineWidth = 5; x.stroke(); } x.fillStyle = '#f7f1e2'; x.fillRect(424, 0, 12, 256); for (const y of [40, 88]) { x.fillStyle = '#fff'; x.beginPath(); x.arc(62, y, 23, 0, 7); x.fill(); x.fillStyle = '#17151a'; x.beginPath(); x.arc(62, y, 14, 0, 7); x.fill(); } x.fillStyle = '#c8372c'; x.fillRect(0, 0, 14, 256);
  const t = new T.CanvasTexture(q); t.colorSpace = T.SRGBColorSpace; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); const o = new T.Mesh(g, new T.MeshStandardMaterial({ map: t, roughness: .7, side: T.DoubleSide })), P = Float32Array.from(p);
  o.userData.wave = (time, ph) => { const A = g.attributes.position; for (let i = 0; i < A.count; i++) { const u = P[i * 3] / len; A.setY(i, P[i * 3 + 1] + Math.sin(time * 3.4 - u * 4.6 + ph) * .16 * len * u - u * u * len * .16); A.setZ(i, P[i * 3 + 2] + Math.sin(time * 2.3 - u * 3.8 + ph * 2) * .12 * len * u); } A.needsUpdate = true; }; return o;
}
const grass = (k, x, z, n, h) => { for (let i = 0; i < n; i++) { const a = rnd() * 6.28, l = .15 + rnd() * .42, H = h * (.75 + rnd() * .4), X = x + Math.cos(a) * .12, Z = z + Math.sin(a) * .1, e = [X + Math.cos(a) * l * 1.3, H + .06, Z + Math.sin(a) * l]; k.tube('smooth', [[X, .1, Z], [X + Math.cos(a) * l * .35, H * .7, Z + Math.sin(a) * l * .3], e], .009, '#9a9a5c', 6, 3); if (i % 3) k.geo('smooth', new T.ConeGeometry(.034, .42, 5), e[0] + Math.cos(a) * .1, e[1] - .02, e[2] + Math.sin(a) * .06, '#e9dcbc', [Math.sin(a) * 1.9, 0, -Math.cos(a) * 1.9]); } };

const FEST = {
  // 節分：鬼のお面と豆
  setsubun(k, g) {
    const oni = (x, y, z, s, c) => { k.ball('smooth', .3 * s, x, y, z, c, [.92, 1.06, .42]); for (const d of [-1, 1]) { k.geo('smooth', new T.ConeGeometry(.06 * s, .24 * s, 8), x + d * .13 * s, y + .36 * s, z, '#ecd39a', [0, 0, -d * .28]); k.ball('bulb', .055 * s, x + d * .11 * s, y + .06 * s, z + .1 * s, '#ffcf5a', [1.1, .8, .5]); k.ball('smooth', .024 * s, x + d * .1 * s, y + .06 * s, z + .135 * s, '#17151a'); k.box('smooth', .15 * s, .04 * s, .04 * s, x + d * .11 * s, y + .11 * s, z + .11 * s, '#1f1a1a', { b: 0, r: [0, 0, d * .4] }); k.geo('smooth', new T.ConeGeometry(.02 * s, .09 * s, 5), x + d * .075 * s, y - .13 * s, z + .125 * s, '#fbf5e4'); } k.ball('smooth', .055 * s, x, y - .02 * s, z + .13 * s, c, [1.3, .9, .8]); k.box('smooth', .22 * s, .05 * s, .03 * s, x, y - .17 * s, z + .1 * s, '#2a1412', { b: 0 }); for (let i = 0; i < 9; i++) k.ball('smooth', .075 * s, x + (-.2 + i * .05) * s, y + (.24 + Math.sin(i / 8 * 3.14) * .07) * s, z + .03 * s, '#1f1a1a'); };
    oni(-7.71, 1.6, -.12, .8, '#b8322a'); oni(-8.48, 1.6, .1, .7, '#2f6286'); oni(1.12, 1.32, .5, .62, '#b8322a'); oni(1.88, 1.32, .5, .62, '#2f6286'); oni(12.8, 1.95, .26, .95, '#b8322a'); oni(-16.28, 1.35, -.84, .7, '#2f6286'); oni(6.05, 1.55, 1.08, .8, '#2f6286'); oni(9.14, 1.55, 1.08, .8, '#b8322a'); oni(-3.75, 1.35, 1.0, .5, '#b8322a');
    k.box('wood', .34, .2, .34, -3.98, .66, 1.26, '#d8b27c', { b: .02 }); k.box('smooth', .28, .02, .28, -3.98, .85, 1.26, '#e2c48c', { b: 0 }); const bean = (x, y, z) => k.geo('smooth', new T.IcosahedronGeometry(.032, 0), x, y, z, rnd() < .5 ? '#e6cb94' : '#d4b276'); for (let i = 0; i < 22; i++) bean(-3.98 + (rnd() - .5) * .26, .885, 1.26 + (rnd() - .5) * .26); for (let i = 0; i < 240; i++) bean([-7.7, -4, 1.5, 7.6, 12.8][i % 5] + (rnd() - .5) * 3, .125, .5 + rnd() * 2);
    lanterns(k, [-11.6, 5.2, .3], [-6.8, 5.2, .3], .08, 6, ['#e0ae6c', '#c7402c']); lanterns(k, [-1.2, 4.95, .95], [4.2, 4.95, .95], .08, 7, ['#e0ae6c', '#c7402c']); lanterns(k, [10.9, 5.1, .25], [14.7, 5.1, .25], .08, 5, ['#e0ae6c', '#c7402c']);
    cloth(g, .3, 1.2, -6.95, 3.1, .5, '#b0322a', '#fff4dc', '鬼は外', { down: 1 }); cloth(g, .3, 1.2, 4.1, 3.4, .95, '#f4ead2', '#b0322a', '福は内', { down: 1 }); cloth(g, .3, 1.2, 14.72, 3.2, .1, '#b0322a', '#fff4dc', '福は内', { down: 1 });
  },
  // バレンタイン：ハートの灯り
  valentine(k, g, town, string) {
    const C = ['#c4183a', '#dc4a66', '#e4808c'], H = heart(.17), hearts = (a, b, sag, n) => { k.wire(a, b, sag, .009, '#3a2428'); for (let i = 0; i < n; i++) { const t = (i + .5) / n; k.geo('bulb', H, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t) - .08, a[2] + (b[2] - a[2]) * t, C[i % 3]); } };
    hearts([-11.6, 5.2, .24], [-6.8, 5.2, .24], .2, 13); hearts([-1.2, 4.9, .92], [4.2, 4.9, .92], .16, 14); hearts([10.9, 5.1, .22], [14.7, 5.1, .22], .18, 11); hearts([6, 2.64, 1.45], [9.2, 2.64, 1.45], .05, 10);
    const ring = (x, y, z, s, n) => { for (let i = 0; i < n; i++) { const a = i / n * 6.2832; k.geo('bulb', new T.IcosahedronGeometry(.045, 0), x + 16 * Math.sin(a) ** 3 * s, y + (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * s, z, C[i % 3]); } }; ring(1.5, 7.75, -.3, .055, 46); ring(-16.4, 4.5, -1.1, .028, 26); ring(12.8, 4.1, .06, .02, 1); town.tips.forEach((t, i) => { if (i % 2) k.geo('bulb', heart(.1), t.x, t.y - .08, t.z + .04, C[i % 3]); });
    k.box('smooth', .42, .24, .32, -3.98, .66, 1.24, '#7a2f38', { b: .02 }); k.box('smooth', .07, .25, .33, -3.98, .66, 1.24, '#f0c8c0', { b: 0 }); k.box('smooth', .43, .25, .06, -3.98, .66, 1.24, '#f0c8c0', { b: 0 }); for (const d of [-1, 1]) k.ball('smooth', .07, -3.98 + d * .07, .95, 1.24, '#f0c8c0', [1, .6, .5]);
    const B = []; for (const [x, y, z, c] of [[-5.5, 2.35, 1.0, '#d8455c'], [-5.2, 2.7, .9, '#f2a0a8'], [-5.75, 2.75, .8, '#f6d8d0'], [-10.9, 2.7, 1.2, '#d8455c'], [-10.6, 3.05, 1.1, '#f6d8d0'], [3.75, 2.75, 1.4, '#d8455c'], [4.05, 3.1, 1.3, '#f2a0a8'], [14.35, 2.7, .8, '#d8455c'], [14.6, 3.05, .7, '#f6d8d0']]) { const q = new Kit(); q.geo('smooth', heart(.42, .42), 0, 0, 0, c); q.cyl('smooth', .005, .005, y - .7, 0, -(y - .7) - .2, 0, '#e8dcd4', 4); const o = add(g, live(q.build()), x, y, z); B.push([o, x, y]); }
    return [t => { for (const [i, [o, x, y]] of B.entries()) { o.position.x = x + Math.sin(t * .7 + i * 2) * .06; o.position.y = y + Math.sin(t * .9 + i) * .05; o.rotation.y = Math.sin(t * .4 + i) * .5; } }];
  },
  // ひな祭り：ぼんぼりとひな壇。桃の花は town.js の季節で咲かせる
  hina(k, g, town) {
    const bon = (x, z, s = 1) => { k.cyl('wood', .15 * s, .18 * s, .08, x, .1, z, '#1f1a1c', 6); k.cyl('wood', .022, .022, .95 * s, x, .16, z, '#1f1a1c', 6); k.cyl('bulb', .17 * s, .12 * s, .36 * s, x, .1 + 1.02 * s, z, '#ffd9c0', 6); for (const y of [1, 1.38]) k.cyl('wood', (y > 1.2 ? .185 : .135) * s, (y > 1.2 ? .185 : .135) * s, .03, x, .1 + y * s, z, '#8d2a22', 6); town.glow(x, .1 + 1.2 * s, z + .1, 1.3 * s, '#ffcf9c', g, .5); };
    for (const [x, z] of [[-11.5, 1.2], [-6.85, 1.3], [-.9, 1.5], [3.35, 1.5], [6.05, 1.75], [9.2, 1.75], [11.5, 1.1], [14.2, 1.3]]) bon(x, z); bon(-14.4, -.4, .8);
    const X = -4, Z = -1.9; k.in(X, .1, Z, .12, q => { for (let i = 0; i < 4; i++) q.box('smooth', 2.4, .55 + i * .42, .5, 0, 0, .75 - i * .46, '#b52e2a', { b: .015 }); q.box('brass', 1.5, .8, .04, 0, 1.82, -.84, '#e2b95a'); q.box('brass', .4, .8, .04, -.9, 1.82, -.74, '#e2b95a', { r: [0, .5, 0] }); q.box('brass', .4, .8, .04, .9, 1.82, -.74, '#e2b95a', { r: [0, -.5, 0] });
      const doll = (x, y, z, s, a, b) => { q.geo('smooth', new T.ConeGeometry(.24 * s, .4 * s, 8), x, y + .2 * s, z, a); q.geo('smooth', new T.ConeGeometry(.17 * s, .3 * s, 8), x, y + .29 * s, z + .05 * s, b); q.ball('smooth', .09 * s, x, y + .46 * s, z, '#f6e6d6'); q.ball('smooth', .1 * s, x, y + .49 * s, z - .03 * s, '#1d1819'); }; doll(-.36, 1.82, -.6, 1.05, '#2c2c38', '#6a3f6a'); doll(.36, 1.82, -.6, 1.05, '#c8372c', '#f0b8a8'); for (const a of [-.95, .95]) { q.cyl('wood', .015, .015, .4, a, 1.82, -.55, '#1f1a1c', 5); q.cyl('bulb', .09, .06, .18, a, 2.2, -.55, '#ffe3c4', 6); } for (let i = 0; i < 3; i++) doll(-.6 + i * .6, 1.4, -.16, .8, '#f4efe6', '#c8372c'); for (let i = 0; i < 5; i++) doll(-.8 + i * .4, .98, .3, .66, ['#3f6a5a', '#3a5078', '#a8623a', '#3f6a5a', '#3a5078'][i], '#efe2c4'); for (const a of [-.95, .95]) { q.cyl('smooth', .08, .06, .1, a, .98, .3, '#1f1a1c', 8); for (let i = 0; i < 12; i++) bloom(q, a + (rnd() - .5) * .24, 1.14 + rnd() * .2, .3 + (rnd() - .5) * .2, .05, ['#f0a8bc', '#f8d2da'][i % 2]); } });
    lanterns(k, [-11.6, 5.2, .3], [-6.8, 5.2, .3], .08, 7, ['#e88a88', '#e6b888', '#9cc070']); lanterns(k, [-1.2, 4.95, .95], [4.2, 4.95, .95], .08, 8, ['#e88a88', '#e6b888', '#9cc070']); lanterns(k, [10.9, 5.1, .25], [14.7, 5.1, .25], .08, 6, ['#e88a88', '#e6b888', '#9cc070']);
    k.box('wood', .3, .08, .3, -3.98, .66, 1.24, '#e2c696'); for (const [i, c] of ['#7fa85e', '#fbf6ec', '#f0a8bc'].entries()) k.geo('smooth', new T.CylinderGeometry(.14, .14, .055, 4), -3.98, .77 + i * .058, 1.24, c);
  },
  // こどもの日：こいのぼり
  kodomo(k, g) {
    const all = [], C = ['#26262c', '#c23a30', '#2f6fa8', '#3f8a5c'], pole = (x, z, h, s, n) => { k.cyl('wood', .035, .05, h, x, .1, z, '#cfc4ae', 8); k.ball('brass', .09, x, h + .16, z, '#e0b650'); for (let i = 0; i < 6; i++) k.box('brass', .02, .34, .02, x, h - .06, z + .02, '#e0b650', { b: 0, r: [0, 0, i * 1.047] }); for (let i = 0; i < n; i++) { const o = add(g, koi((1.75 - i * .2) * s, C[i]), x + .06, h - .5 - i * .62 * s, z); all.push([o, i + x]); } };
    pole(-11.75, .45, 7.5, .95, 3); pole(-1.3, .95, 8, .95, 3); pole(4.75, .5, 5, .7, 3); pole(10.25, .3, 7.4, .8, 4); pole(-5.9, -1.9, 3.9, .8, 3); pole(-15.1, -.9, 4.6, .6, 3);
    k.wire([5.9, 3.65, .6], [9.4, 3.65, .6], .1, .008, '#e8dcc0'); for (let i = 0; i < 4; i++) { const o = add(g, koi(.62, C[(i + 1) % 4]), 6.15 + i * .82, 3.5, .6); all.push([o, i * 1.7]); }
    // ベンチの上に、かぶと
    k.ball('brass', .17, -3.98, .78, 1.24, '#3a4a5c', [1, .85, 1]); k.cyl('brass', .19, .24, .06, -3.98, .7, 1.24, '#b8322a', 16); for (const d of [-1, 1]) k.tube('brass', [[-3.98 + d * .05, .84, 1.38], [-3.98 + d * .15, .98, 1.4], [-3.98 + d * .13, 1.16, 1.38]], .018, '#e8c25a', 8, 5);
    return [t => { for (const [o, p] of all) o.userData.wave(t, p); }];
  },
  // 博多どんたく：花で飾った車が通りを進む
  dontaku(k, g) {
    const q = new Kit(), car = new T.Group(), P = ['#e8506a', '#f7d3d8', '#f2c14e', '#fbf6ec', '#e8874a', '#d86a86']; q.box('smooth', 3.6, .5, 1.5, 0, .22, 0, '#f0e6d4', { b: .1 }); q.box('smooth', 2, .62, 1.2, -.4, .7, 0, '#d8455c', { b: .06 }); q.box('smooth', 1.1, .5, 1, -.7, 1.3, 0, '#f6e2b8', { b: .06 }); q.geo('smooth', new T.ConeGeometry(.8, .42, 4).rotateY(.785), -.7, 2.0, 0, '#3f7a78'); for (const x of [-1.15, 1.15]) for (const z of [-.72, .72]) q.cyl('smooth', .26, .26, .14, x, .16, z, '#26262a', 16, [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 230; i++) { const s = i % 4, x = (rnd() - .5) * 3.6; if (s < 2) bloom(q, x, .66 + rnd() * .14, (s ? 1 : -1) * (.62 + rnd() * .12), .1 + rnd() * .05, P[i % 6]); else if (s === 2) bloom(q, -.4 + (rnd() - .5) * 2, 1.32 + rnd() * .08, (rnd() - .5) * 1.2, .09 + rnd() * .04, P[(i / 4 | 0) % 6]); else bloom(q, 1.2 + rnd() * .5, .74 + rnd() * .3, (rnd() - .5) * 1.3, .1 + rnd() * .05, P[(i / 4 | 0) % 6]); } for (let i = 0; i < 22; i++) q.ball('bulb', .045, -1.75 + i * .167, .5, .78, i % 2 ? '#ffd27a' : '#ff9a8a'); for (const x of [-1.2, .5]) chochin(q, x, 1.5, .62, .9); car.add(live(q.build())); cloth(car, 1.8, .34, -.4, 1.02, .625, '#a82c28', '#fff4dc', '博多どんたく'); car.scale.setScalar(.62); g.add(car);
    rows(k, ['#c7402c', '#e6b878', '#e8b03c', '#e6b878']); for (const [x, y, z] of [[-11.45, 1.8, .9], [-6.95, 1.8, .9], [-1.2, 1.9, 1], [4.2, 1.9, 1], [10.95, 2, .5], [14.65, 2, .5]]) { k.ball('smooth', .24, x, y, z, '#e8506a'); for (let i = 0; i < 26; i++) { const u = 1 - i / 13, r = Math.sqrt(Math.max(0, 1 - u * u)) * .25, a = i * 2.4; bloom(k, x + Math.cos(a) * r, y + u * .25, z + Math.sin(a) * r, .07, P[i % 6]); } for (const [i, c] of ['#c8372c', '#fbf6ec', '#e8b03c'].entries()) k.box('smooth', .05, .9, .01, x + (i - 1) * .07, y - 1.15, z, c, { b: 0 }); }
    for (const d of [-1, 1]) { k.box('wood', .05, .42, .02, -3.95 + d * .1, .68, 1.12, '#e0bf8a', { b: 0, r: [-.25, 0, d * .35] }); k.ball('wood', .1, -3.95 - d * .04, 1.1, 1.0, '#e0bf8a', [1, 1.25, .14]); } // しゃもじ
    const run = parade(car, 46, 4.5); return [run];
  },
  // 博多祇園山笠：飾り山と、通りを進む舁き山
  yamakasa(k, g) {
    k.in(-3.95, .1, -2.35, .1, q => yama(q, 1)); const q = new Kit(), o = new T.Group(); yama(q, .72); for (let i = 0; i < 26; i++) { const x = -1.5 + (i % 13) * .25, z = i < 13 ? .62 : -.62; if (Math.abs(x) < .1) continue; q.cyl('smooth', .06, .075, .3, x, .16, z, '#f4efe2', 8); q.cyl('smooth', .045, .05, .18, x, 0, z, '#e2b48e', 6); q.ball('smooth', .065, x, .53, z, '#e2b48e'); q.cyl('smooth', .068, .068, .03, x, .54, z, i % 3 ? '#b8322a' : '#2f5a86', 8); } o.add(live(q.build())); g.add(o);
    rows(k, ['#e6b878', '#e6b878', '#c7402c']); for (const [x, y, z] of [[-6.95, 3.1, .5], [4.1, 3.4, .95], [14.72, 3.2, .1]]) cloth(g, .32, 1.3, x, y, z, '#24405c', '#fff4dc', '博多祇園山笠', { down: 1 }); cloth(g, 1.5, .3, -3.95, .98, -1.66, '#24405c', '#fff4dc', '祇園山笠');
    for (const x of [-5.3, -2.6]) { k.cyl('wood', .03, .03, 2.7, x, .1, -1.5, '#8a6a48', 6); for (let i = 0; i < 3; i++) chochin(k, x, 2.6 - i * .42, -1.42, 1, '#e6b878'); }
    return [parade(o, 30, 4.4, .05)];
  },
  // 花火大会：夜空の花火と屋台
  hanabi(k, g, town) { SPOTS.forEach((s, i) => stall(k, g, s, STALLS[i], i)); stall(k, g, [-3.95, -1.5, .06], ['かき氷', '#2d6a86', '#eef2ea'], 1); rows(k, ['#c7402c', '#e6b878']); const f = fireworks(town); g.add(f); g.userData.view = f.userData.view; g.userData.more = f.userData.light; },
  // 放生会：参道の鳥居と屋台
  hojoya(k, g) {
    const X = -3.95, Z = -1.7, r = '#b03a28'; for (const d of [-1, 1]) { k.cyl('smooth', .11, .14, 2.9, X + d * 1.05, .1, Z, r, 14); k.cyl('stone', .2, .23, .22, X + d * 1.05, .1, Z, '#3a3638', 14); } k.box('smooth', 2.9, .15, .2, X, 2.86, Z, r); k.box('smooth', 3.2, .12, .3, X, 3.02, Z, '#2b282b'); k.box('smooth', 2.4, .14, .14, X, 2.4, Z, r); cloth(g, .3, .36, X, 2.7, Z + .12, '#2a4a46', '#f0dca4', '放生会', { down: 1 });
    for (const d of [-1, 1]) for (let i = 0; i < 3; i++) { const x = X + d * (1.75 + i * .05), z = -1.2 - i * 1.1; k.cyl('stone', .1, .16, .5, x, .1, z, '#8d857a', 8); k.box('stone', .32, .07, .32, x, .6, z, '#8d857a'); k.box('bulb', .2, .2, .2, x, .67, z, '#ffd9a0'); k.geo('stone', new T.ConeGeometry(.28, .2, 4).rotateY(.785), x, .98, z, '#7d766c'); }
    lanterns(k, [X - 1.05, 2.3, Z + .15], [X + 1.05, 2.3, Z + .15], .05, 6, ['#c7402c', '#e6b878'], .7); rows(k, ['#e6b878', '#c7402c']); [['新しょうが', '#5d7f3a', '#f3ecd2'], ['わたあめ', '#d0708a', '#fbf2ea'], ['りんごあめ', '#b0322a', '#f4ead2'], ['おはじき', '#2d6a86', '#eef2ea']].forEach((a, i) => stall(k, g, SPOTS[i], a, [2, 1, 0, 2][i]));
  },
  // お月見：すすきと団子
  tsukimi(k, g) {
    for (const [x, z, n, h] of [[-15.1, -.8, 16, 1.3], [-11.8, .9, 18, 1.5], [-6.75, .7, 14, 1.4], [-5.75, .3, 16, 1.7], [-2.2, 1.2, 14, 1.4], [4.5, .8, 18, 1.6], [6.0, 1.3, 14, 1.3], [9.3, 1.3, 16, 1.5], [10.9, 1, 14, 1.3], [14.6, .9, 18, 1.6]]) grass(k, x, z, n, h);
    const dango = (x, y, z, s) => { k.box('wood', .34 * s, .16 * s, .34 * s, x, y, z, '#e2c696'); k.box('wood', .46 * s, .04 * s, .46 * s, x, y + .16 * s, z, '#e8cfa2', { b: 0 }); const r = .06 * s; for (const [n, l] of [[3, 0], [2, 1], [1, 2]]) for (let i = 0; i < n * n; i++) k.ball('smooth', r, x + ((i % n) - (n - 1) / 2) * r * 2, y + .2 * s + r + l * r * 1.6, z + ((i / n | 0) - (n - 1) / 2) * r * 2, '#fbf6ea'); }; dango(-3.98, .66, 1.24, .95); dango(1.5, .2, .62, 1); dango(-9.95, .1, .9, 1.1); dango(12.1, .1, .8, 1);
    const usagi = (x, y, z, s, a) => k.in(x, y, z, a, q => { q.ball('smooth', .15 * s, 0, .13 * s, 0, '#f6f0e4', [.9, .85, 1.25]); q.ball('smooth', .1 * s, 0, .27 * s, .14 * s, '#f6f0e4'); for (const d of [-1, 1]) { q.ball('smooth', .032 * s, d * .045 * s, .42 * s, .1 * s, '#f6f0e4', [1, 3.4, .7]); q.ball('smooth', .012 * s, d * .05 * s, .29 * s, .23 * s, '#a8302a'); } q.ball('smooth', .045 * s, 0, .16 * s, -.18 * s, '#fffaf0'); }); usagi(-3.4, .1, 2, 1, -.5); usagi(-10.4, .1, 1.7, 1, .4); usagi(3.1, .1, 1.5, 1, -.4); usagi(8.7, .1, 1.9, 1, -.3); usagi(13.9, .1, 1.6, 1, -.4);
  },
  // 大みそか：雪の中の鐘つき堂と、白い提灯
  omisoka(k, g) {
    const X = -3.9, Z = -2.7, w = new Kit(); k.in(X, .1, Z, .22, q => {
      q.box('stone', 2.3, .34, 2, 0, 0, 0, '#8d857a'); for (const x of [-.95, .95]) for (const z of [-.7, .7]) q.box('wood', .15, 2.65, .15, x, .34, z, '#5a3f2e'); for (const z of [-.7, .7]) q.box('wood', 2.1, .14, .12, 0, 2.8, z, '#5a3f2e'); for (const x of [-.95, .95]) q.box('wood', .12, .14, 1.6, x, 2.8, 0, '#5a3f2e'); q.box('wood', .16, .16, 1.6, 0, 2.86, 0, '#4a3325');
      q.gable(2, 1.7, .5, 0, 2.98, 0, '#46505a', '#6b4a34', 'wood', .26);
    });
    w.in(X, .1, Z, .22, q => { for (const s of [1, -1]) { const a = Math.atan2(.5, .85), l = Math.hypot(.5, .85) + .28; q.box('smooth', 2.56, .13, l, 0, 3.5 - Math.sin(a) * l / 2, s * Math.cos(a) * l / 2, '#eef2fb', { r: [s * a, 0, 0], b: .05 }); } }); const cap = w.build(false); g.add(cap);
    const b = new Kit(); b.geo('smooth', new T.LatheGeometry([[.31, -.84], [.36, -.84], [.33, -.78], [.29, -.5], [.25, -.1], [.16, 0], [.001, .02]].map(p => new T.Vector2(...p)), 24), 0, 0, 0, '#76866c'); b.geo('smooth', new T.TorusGeometry(.07, .025, 6, 14), 0, .06, 0, '#76866c'); for (const y of [-.16, -.47, -.7]) b.cyl('smooth', .3 + (y < -.6 ? .035 : y < -.3 ? 0 : -.03), .3 + (y < -.6 ? .035 : y < -.3 ? 0 : -.03), .03, 0, y, 0, '#8c9b7c', 24); const bell = live(b.build()); bell.scale.setScalar(1.15); bell.position.set(X, 2.86, Z);
    const l = new Kit(); l.cyl('wood', .055, .055, 1.05, 0, -.5, 0, '#8a6a48', 10, [0, 0, Math.PI / 2]); const log = live(l.build()); g.add(bell, log);
    for (const [x, y, z] of [[-10.6, 2, 1.1], [-9.3, 2, 1.1], [-.2, 1.45, 1], [3.1, 1.45, 1], [6.1, 2.35, 1.3], [9.1, 2.35, 1.3], [11.7, 2.35, .3], [13.9, 2.35, .3]]) chochin(k, x, y, z, 1, '#ffe3b4');
    // 9秒に一度、ゆっくり鐘をつく
    const tick = t => { cap.visible = U.snow.value > .5; const u = t % 9, hit = u < 1.2 ? 1 - Math.cos(u / 1.2 * Math.PI) : 0, sw = u > 1 ? Math.sin((u - 1) * 3) * Math.exp(-(u - 1) * .55) * .07 : 0; bell.rotation.z = sw; log.position.set(X + 1.05 + (u < 1.2 ? Math.sin(u / 1.2 * Math.PI) * .3 : Math.sin((u - 1.2) * 2.2) * .06 * Math.exp(-(u - 1.2) * .5)) - (hit > 1.95 ? .05 : 0), 2.2, Z + .1); };
    return [tick];
  },
};
export function festival(name, k, g, town, string) {
  const f = FEST[name]; if (!f) return []; mats = []; const o = new T.Group(), ticks = f(k, o, town, string) || [], own = mats; g.add(o);
  o.userData.tick = t => { for (const q of ticks) q(t); }; o.userData.light = v => { for (const m of own) m.emissiveIntensity = .05 + v * .5; o.userData.more?.(v); }; o.userData.tick(0); return [o];
}
