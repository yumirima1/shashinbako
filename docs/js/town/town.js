import * as T from '../vendor/three.module.min.js';
import { Kit, MATS, U } from './kit.js';
import { rnd, reseed, halo } from './tex.js';
import { snowfall } from './snow.js';
import { lively } from './mood.js';
import { festival } from './fest.js';
import { umbrellas } from './rain.js';

// 街の並び。x は左右、z は手前と奥。建物の正面は z = 0
export const PLACES = {
  spot: { x: -16.4, y: 3.7, z: -2, h: 10.4, w: 4.6, yaw: .3, pitch: .1, hit: [3.6, 8.4, 3.6], label: 7.9 },
  care: { x: -4.5, y: 2.75, z: -.2, h: 7.4, w: 5.5, yaw: .26, pitch: .15, hit: [5, 5.6, 3.4], label: 5.4 },
  dice: { x: -9.7, y: 1.35, z: 1.2, h: 4.4, w: 2.9, yaw: -.12, pitch: .2, near: [-.45, .1], hit: [2.4, 3.4, 1.4], label: 1.4 },
  share: { x: 1.5, y: 3.3, z: -.2, h: 8.6, w: 5.9, yaw: -.25, pitch: .14, hit: [5.4, 7, 3.6], label: 6.8 },
  contest: { x: 7.6, y: 1.55, z: .9, h: 4.8, w: 3.7, yaw: .16, pitch: .12, hit: [3.2, 3, .8], label: 2.8 },
  office: { x: 12.8, y: 3.2, z: -.2, h: 8.4, w: 5, yaw: -.3, pitch: .14, hit: [4, 7, 3.4], label: 6.6 },
};
export const LAMPS = [ // 街の灯り。x, y, z, 色, 強さ, 届く距離
  [-8.65, 3.3, 1.5, '#ffc985', 15, 8], [-5, 2.15, .1, '#ffbf7a', 9, 7], [1.5, 1.35, 1.7, '#ffcf96', 8, 6.5], [7.6, 3, 1.75, '#ffe0b0', 6, 6], [12.8, 2.95, 1.1, '#ffb56b', 8, 6.5],
];
const SERIF = '"Zen Antique","Hiragino Mincho ProN","Yu Mincho",serif', SANS = '"Zen Kaku Gothic New","Hiragino Sans","Yu Gothic",sans-serif';

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  t.userData.redraw = () => { const x = c.getContext('2d'); x.clearRect(0, 0, w, h); draw(x, w, h); t.needsUpdate = true; }; t.userData.redraw(); return t;
}
// さびと日焼けのある看板
function signTex(w, h, bg, fg, lines, { vertical, rust = 1, edge = fg } = {}) {
  return canvasTex(w, h, x => {
    x.fillStyle = bg; x.fillRect(0, 0, w, h);
    reseed(w * 3 + lines[0][0].charCodeAt(0));
    for (let i = 0; i < 260 * rust; i++) { const e = rnd(), px = rnd() < .5 ? rnd() * w : (e < .5 ? e * 30 : w - e * 30 + 15), py = rnd() * h; x.fillStyle = `rgba(${120 + rnd() * 40},${56 + rnd() * 26},24,${rnd() * .3})`; x.beginPath(); x.ellipse(px, py, 1 + rnd() * 5, 1 + rnd() * 11, 0, 0, 7); x.fill(); }
    x.strokeStyle = edge; x.globalAlpha = .6; x.lineWidth = 4; x.strokeRect(11, 11, w - 22, h - 22); x.globalAlpha = 1;
    x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
    for (const [t, size, px, py, font] of lines) { x.font = `${font === 'sans' ? '700 ' : ''}${size}px ${font === 'sans' ? SANS : SERIF}`; if (vertical && !font) [...t].forEach((ch, i) => x.fillText(ch, px * w, py * h + i * size * 1.06)); else { x.letterSpacing = size * .1 + 'px'; x.fillText(t, px * w + size * .05, py * h, w - 30); x.letterSpacing = '0px'; } }
    for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${rnd() < .5 ? '0,0,0' : '255,255,255'},${rnd() * .07})`; x.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 3, 1); }
  });
}
const signs = [];
function sign(g, tex, w, h, x, y, z, { ry = 0, glow = 0, double } = {}) {
  const m = new T.MeshStandardMaterial({ map: tex, roughness: .55, emissive: '#fff', emissiveMap: tex, emissiveIntensity: 0, side: double ? T.DoubleSide : T.FrontSide, transparent: false });
  const o = new T.Mesh(new T.PlaneGeometry(w, h), m); o.position.set(x, y, z); o.rotation.y = ry; o.receiveShadow = true; o.userData.glow = glow; signs.push(o); g.add(o); return o;
}

export class Town {
  constructor() {
    this.root = new T.Group(); this.tex = []; this.lampSprites = []; this.floor = []; this.halo = halo();
    this.key = {}; this.live = { pins: [], shared: 0, days: [] };
    signs.length = 0; reseed(11);
    this.ground(); this.lighthouse(); this.shop(); this.bench(); this.apartment(); this.board(); this.office(); this.back(); this.street();
    this.trees(); this.signs = signs.slice();
  }
  put(k, x = 0, y = 0, z = 0, ry = 0, shadow) { const g = k.build(shadow); g.position.set(x, y, z); g.rotation.y = ry; this.root.add(g); return g; }
  glow(x, y, z, size, c, parent = this.root, power = 1) { const s = new T.Sprite(new T.SpriteMaterial({ map: this.halo, color: c, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcColorFactor, premultipliedAlpha: true, depthWrite: false, transparent: true })); s.position.set(x, y, z); s.scale.setScalar(size); s.userData.power = power; s.userData.tint = new T.Color(c); s.layers.set(1); parent.add(s); this.lampSprites.push(s); return s; }

  ground() {
    // 足もとの影を、建物の形に合わせて焼き付ける
    const K = 16, W = 46, D = 22, c = document.createElement('canvas'); c.width = W * K; c.height = D * K; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    const pad = (cx, cz, w, d, blur, a) => { x.filter = `blur(${blur}px)`; x.fillStyle = `rgba(18,14,24,${a})`; x.fillRect((cx - w / 2 + 24) * K, (cz - d / 2 + 12) * K, w * K, d * K); };
    for (const [cx, cz, w, d] of [[-4.5, -1.7, 4.9, 3.5], [1.5, -1.8, 5.5, 3.7], [12.8, -1.6, 3.8, 3.3], [7.6, -4, 4, 2.6]]) { pad(cx, cz, w + .7, d + .7, 13, .5); pad(cx, cz, w + .1, d + .1, 4, .6); }
    for (const [cx, cz, w, d] of [[-10.1, 1.3, 1.9, .7], [7.6, .8, 3, .25], [-11.8, .4, .8, .7], [4.9, 1, .5, .5], [-8.6, 1.3, .4, .4], [9.9, 1.4, .5, .5], [-7.5, -1.5, 1, 1], [5.4, -1.2, 1, 1], [10, -1.2, 1, 1]]) pad(cx, cz, w, d, 4, .55);
    const ao = new T.CanvasTexture(c); ao.flipY = false; this.ao = ao;
    const flat = (mat, x0, x1, z0, z1, y, col) => { const k = new Kit(); k.box(mat, x1 - x0, .5, z1 - z0, (x0 + x1) / 2, y - .5, (z0 + z1) / 2, col, { b: .03 }); const g = this.put(k, 0, 0, 0, 0, false); this.floor.push(g); g.children.forEach(m => { const p = m.geometry.attributes.position, u = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { u[i * 2] = (p.getX(i) + 24) / W; u[i * 2 + 1] = (p.getZ(i) + 12) / D; } m.geometry.setAttribute('uv1', new T.BufferAttribute(u, 2)); ao.channel = 1; m.material.aoMap = ao; m.material.aoMapIntensity = 1; }); return g; };
    flat('stoneG', -13.2, 21, -10, 2.75, .1, '#c4bcb2'); flat('roadG', -13.2, 21, 2.75, 7.6, 0, '#a09ea6'); flat('stoneG', -13.2, 21, 7.6, 10, .1, '#b3aca4');
    const k = new Kit();
    for (let i = 0; i < 28; i++) k.box('stone', 1.18, .2, .2, -12.6 + i * 1.2, -.08, 2.72, '#b9b2a6');
    for (let i = 0; i < 9; i++) if (i !== 5) k.box('smooth', .9, .012, .12, -11 + i * 3.6, .002, 5.2, '#d8d2c0', { b: 0 });
    for (let i = 0; i < 7; i++) k.box('smooth', .34, .012, 3.6, 4 + i * .62, .003, 5.1, '#cfc9ba', { b: 0 });
    // 岸壁と、模型の台のふち
    k.box('stone', .6, 3, 20, -13.4, -2.85, 0, '#8a8580'); k.box('wood', 46, .9, .5, 1, -1.6, 10.4, '#6a4a34'); k.box('wood', 46, 1.6, .3, 1, -1.7, 10.2, '#4c3426');
    for (const [x, z] of [[-13.1, 5], [-13.1, 1.6], [-13.1, 8.2]]) { k.cyl('metal', .13, .17, .34, x, .1, z, '#4a4a52', 12); k.cyl('metal', .2, .2, .08, x, .44, z, '#4a4a52', 12); }
    k.cyl('metal', .42, .42, .012, -7.2, .002, 4.2, '#6f6a68', 24); k.cyl('metal', .42, .42, .012, 10.6, .002, 4.4, '#6f6a68', 24);
    this.put(k);
    const sea = this.sea = new T.Mesh(new T.PlaneGeometry(60, 60), MATS.sea); sea.rotation.x = -Math.PI / 2; sea.position.set(-43, -.75, -4); sea.receiveShadow = true; this.root.add(sea);
  }

  lighthouse() {
    const p = PLACES.spot, k = new Kit(); reseed(5);
    for (let i = 0; i < 46; i++) { const a = i * 2.399, r = 1.1 + (i / 46) * 1.7, s = .5 + rnd() * .7; k.box('stone', s * 1.2, s, s, Math.cos(a) * r, -1.15 + (1 - i / 46) * .5 + rnd() * .15, Math.sin(a) * r, ['#77716c', '#8b847d', '#67625f'][i % 3], { r: [rnd() * .5, rnd() * 3, rnd() * .5], b: .07 }); }
    k.cyl('stone', 1.7, 1.95, .55, 0, -.3, 0, '#a29a90', 28);
    k.box('stone', 2.6, .3, 1.1, 2.3, -.2, .9, '#97908a'); for (let i = 0; i < 5; i++) k.cyl('metal', .025, .025, .6, 1.3 + i * .5, .1, 1.4, '#3a3a40', 6); k.box('metal', 2.2, .04, .04, 2.3, .66, 1.4, '#3a3a40');
    const prof = [[1.12, 0], [1.08, .3], [.98, 1.4], [.86, 2.8], [.76, 4.2], [.72, 5.1], [.78, 5.2]].map(a => new T.Vector2(...a));
    k.geo('plaster', new T.LatheGeometry(prof, 36), 0, .25, 0, '#efe9dd');
    k.cyl('plaster', .835, .905, .8, 0, 2.75, 0, '#a8402f', 36); k.cyl('stone', 1.18, 1.24, .22, 0, .22, 0, '#8d867d', 32);
    k.cyl('stone', 1.12, .8, .24, 0, 5.4, 0, '#d9d2c4', 32); k.cyl('stone', 1.16, 1.16, .07, 0, 5.62, 0, '#c9c1b2', 32);
    for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283; k.cyl('smooth', .016, .016, .46, Math.cos(a) * 1.08, 5.68, Math.sin(a) * 1.08, '#33302f', 5); }
    for (const y of [5.9, 6.14]) k.geo('smooth', new T.TorusGeometry(1.08, .018, 5, 40).rotateX(Math.PI / 2), 0, y, 0, '#33302f');
    k.cyl('metal', .62, .62, .26, 0, 5.68, 0, '#4d4a4a', 20);
    for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; k.cyl('smooth', .022, .022, .95, Math.cos(a) * .58, 5.9, Math.sin(a) * .58, '#2f2d2e', 5); }
    k.geo('metal', new T.SphereGeometry(.72, 24, 10, 0, 6.3, 0, 1.45), 0, 6.8, 0, '#8d3a2c'); k.cyl('metal', .74, .74, .08, 0, 6.8, 0, '#6f2e24', 24); k.ball('brass', .09, 0, 7.58, 0, '#b08a4a'); k.cyl('brass', .012, .02, .6, 0, 7.6, 0, '#b08a4a', 5);
    k.box('wood', .66, 1.25, .12, .12, .28, 1.06, '#4e6b68'); k.box('stone', .86, .1, .3, .12, 1.52, 1.04, '#8d867d'); k.box('stone', .9, .14, .5, .12, .1, 1.2, '#8d867d');
    for (const [y, a] of [[2.05, .35], [4.2, -.25]]) k.in(Math.sin(a) * (y > 3 ? .8 : .95), y, Math.cos(a) * (y > 3 ? .8 : .95), a, q => q.window(.26, .44, 0, 0, -.02, { lamp: '#ffc27a', kind: 5, bars: 0, frame: '#7f786e', sill: null }));
    k.box('wood', .1, 1.5, .1, 1.62, .2, 1.02, '#54402f'); k.box('wood', 1.34, .52, .07, 1.62, 1.28, 1.08, '#54402f');
    // 見張り台に立てた、海を撮る三脚とカメラ（10倍で見える）
    k.in(.9, 5.69, .28, .3, q => { const y = .16; // 手すりより上に出す高さ
      for (let i = 0; i < 3; i++) { const a = i * 2.094 + .5; q.tube('smooth', [[0, .3 + y, 0], [Math.sin(a) * .12, 0, Math.cos(a) * .12]], .01, '#3a3a40', 2, 6); } q.cyl('smooth', .016, .016, .1, 0, .28 + y, 0, '#5a5a62', 8); q.box('smooth', .07, .016, .06, 0, .375 + y, 0, '#6a6a72', { b: 0 });
      q.box('smooth', .2, .12, .075, 0, .39 + y, 0, '#3a3a40', { b: .012 }); q.box('smooth', .204, .03, .078, 0, .472 + y, 0, '#cfcabd', { b: .008 }); q.box('smooth', .07, .04, .06, 0, .5 + y, 0, '#cfcabd', { b: .01 }); q.cyl('smooth', .018, .018, .016, .072, .5 + y, 0, '#e0dbce', 14); q.cyl('smooth', .014, .014, .02, -.07, .5 + y, 0, '#a8a49a', 12);
      q.cyl('smooth', .046, .046, .05, 0, .445 + y, .06, '#1b1b1e', 24, [Math.PI / 2, 0, 0]); q.geo('smooth', new T.TorusGeometry(.042, .006, 8, 24), 0, .445 + y, .088, '#d2ccbe'); q.geo('smooth', new T.SphereGeometry(.034, 18, 8, 0, 6.3, 0, 1.2).rotateX(Math.PI / 2).scale(1, 1, .5), 0, .445 + y, .072, '#3f6a84');
      q.tube('smooth', [[-.1, .46 + y, 0], [-.15, .3 + y, .03], [-.09, .2 + y, .05], [.05, .22 + y, .06], [.13, .32 + y, .03], [.1, .46 + y, 0]], .006, '#a8623c', 20, 5);
    });
    const g = this.put(k, p.x, 0, p.z);
    sign(g, signTex(512, 192, '#22424a', '#f2e8d2', [['灯台', 82, .5, .4], ['スポット', 38, .5, .78, 'sans']]), 1.24, .46, 1.62, 1.54, 1.12, { glow: .25 });
    this.lens = new T.Group(); this.lens.position.set(0, 6.36, 0); g.add(this.lens);
    const core = new Kit(); core.geo('bulb', new T.SphereGeometry(.25, 24, 16).scale(1, 1.12, 1), 0, 0, 0, '#ffe2a6'); for (const [y, r] of [[-.16, .213], [0, .256], [.16, .213]]) core.geo('brass', new T.TorusGeometry(r, .011, 6, 28).rotateX(Math.PI / 2), 0, y, 0, '#c9a050'); core.cyl('brass', .1, .16, .08, 0, .26, 0, '#a88446', 14); core.cyl('brass', .24, .3, .1, 0, -.42, 0, '#a88446', 14); this.lens.add(core.build(false));
    this.beamMat = new T.ShaderMaterial({ uniforms: { p: { value: 0 } }, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
      vertexShader: 'varying float r,side; varying vec3 n,v; void main(){ r=uv.y; n=normalize(normalMatrix*normal); vec4 q=modelViewMatrix*vec4(position,1.); v=normalize(-q.xyz); vec3 ax=normalize((modelViewMatrix*vec4(1.,0.,0.,0.)).xyz); side=1.-smoothstep(.55,.85,abs(ax.z)); gl_Position=projectionMatrix*q; }',
      fragmentShader: 'uniform float p; varying float r,side; varying vec3 n,v; void main(){ float e=pow(min(1.,abs(dot(normalize(n+1e-5),normalize(v)))+1e-4),1.6), k=clamp((r-.12)/.88,0.,1.); float a=e*k*k*p*clamp(side,0.,1.); gl_FragColor=vec4(vec3(1.,.9,.58)*a,a); }' });
    // 光の筋は先へ行くほど消え、こちらを向く間は出さない（筋の先の丸い口が輪に見えるため）
    for (const s of [1, -1]) { const c = new T.Mesh(new T.CylinderGeometry(.12, 1.5, 15, 28, 1, true).rotateZ(s * Math.PI / 2).translate(s * 7.6, 0, 0), this.beamMat); c.layers.set(1); this.lens.add(c); }
    this.lensGlow = this.glow(0, 6.36, 0, 2.9, '#fff2b4', g, 1);
    const b = new Kit(); // 小舟
    b.geo('wood', new T.SphereGeometry(1, 20, 8, 0, 6.3, 1.57, 1.57).scale(1.15, .42, .42), 0, .3, 0, '#5e7f86'); b.box('wood', 1.9, .05, .56, 0, .24, 0, '#8d6a4a'); b.box('wood', .5, .42, .42, -.3, .28, 0, '#e8dfcd'); b.box('wood', .62, .05, .52, -.3, .7, 0, '#8d3a2c'); b.cyl('wood', .02, .03, 1.1, .3, .28, 0, '#4a382c', 6);
    this.boat = this.put(b, p.x + 1.9, -.92, 3.4, .5);
  }

  shop() {
    const p = PLACES.care, k = new Kit(), br = '#b0634d', wd = '#3f2f27', gr = '#28463f', cream = '#e8dcc2';
    k.box('brick', 4.7, 5.15, 2.4, 0, .1, -2.2, br); // 奥の本体
    k.box('brick', .34, 2.5, 1, -2.18, .1, -.5, br); k.box('brick', .5, 2.5, 1, .74, .1, -.5, br); k.box('brick', .36, 2.5, 1, 2.17, .1, -.5, br);
    k.box('brick', 4.7, 2.75, 1, 0, 2.5, -.5, br); k.box('wood', 2.5, .52, .5, -.76, .1, -.27, gr); for (let i = 0; i < 4; i++) k.box('wood', .5, .34, .03, -1.69 + i * .62, .19, -.01, '#335a50');
    // ショーウィンドウの中：奥の壁、棚、古いカメラ
    k.box('smooth', 2.5, 1.9, .06, -.76, .6, -.96, '#c9a678', { b: 0 }); k.box('wood', 2.5, .05, .8, -.76, .62, -.55, '#7a5638');
    for (const [x, s, c] of [[-1.72, 1, '#2b2a2d'], [-1.2, .8, '#6b4a34'], [-.66, 1.1, '#5a564f'], [-.1, .85, '#47545a'], [.28, .7, '#2b2a2d']]) { k.box('smooth', .3 * s, .2 * s, .14 * s, x, .67, -.42, c); k.box('smooth', .12 * s, .06 * s, .1 * s, x, .67 + .2 * s, -.42, '#8f8a82'); k.cyl('brass', .07 * s, .08 * s, .14 * s, x, .67 + .03 * s, -.3, '#9a958c', 14, [Math.PI / 2, 0, 0]); }
    // まん中の1台は、10倍で寄っても見られるように細かく作る
    k.in(-.66, .67, -.42, 0, q => {
      q.box('smooth', .334, .115, .158, 0, .035, 0, '#b06a42', { b: 0 }); q.box('smooth', .338, .02, .16, 0, .152, 0, '#e8e2d4', { b: 0 }); for (const y of [.03, .22]) q.box('smooth', .334, .012, .158, 0, y, 0, '#e8e2d4', { b: 0 });
      q.cyl('smooth', .092, .098, .03, 0, .118, .085, '#e8e2d4', 32, [Math.PI / 2, 0, 0]); q.cyl('smooth', .076, .08, .1, 0, .118, .14, '#1e1e21', 32, [Math.PI / 2, 0, 0]); for (const z of [.12, .15, .18]) q.geo('smooth', new T.TorusGeometry(.079, .005, 8, 36), 0, .118, z, '#8f8a80'); q.geo('smooth', new T.TorusGeometry(.066, .009, 10, 36), 0, .118, .192, '#f4eee0'); q.geo('smooth', new T.SphereGeometry(.058, 24, 10, 0, 6.3, 0, 1.3).rotateX(Math.PI / 2).scale(1, 1, .45), 0, .118, .186, '#4a7a9c');
      q.box('smooth', .1, .055, .012, 0, .226, .058, '#16202a', { b: 0 }); q.box('smooth', .05, .03, .012, -.115, .18, .08, '#16202a', { b: 0 }); q.box('smooth', .035, .024, .012, .12, .18, .08, '#c8a860', { b: 0 });
      q.cyl('smooth', .03, .03, .03, .115, .222, 0, '#f0eadc', 18); q.cyl('smooth', .012, .012, .02, .115, .25, 0, '#e4dfd2', 12); q.cyl('smooth', .034, .034, .022, -.115, .222, 0, '#cfc9bb', 18); q.cyl('smooth', .02, .02, .018, -.115, .244, 0, '#8f8a80', 14); q.ball('smooth', .008, .06, .19, .083, '#c2402f');
    });
    for (const [y, sag] of [[1.88, .03], [1.42, .03]]) k.wire([-1.98, y, -.2], [.46, y, -.2], sag, .008, '#e8dcc2');
    k.box('smooth', .07, 1.9, .1, -2, .6, -.02, wd); k.box('smooth', .07, 1.9, .1, .48, .6, -.02, wd); k.box('smooth', 2.55, .08, .12, -.76, .6, -.02, wd);
    // 扉
    k.box('wood', 1, 2.12, .08, 1.49, .12, -.32, gr); k.window(.66, 1.2, 1.49, .82, -.28, { lamp: '#ffbe78', kind: 1, frame: '#1f3630', sill: null }); k.ball('brass', .04, 1.12, 1.05, -.22, '#c6a05a'); k.box('stone', 1.2, .12, .7, 1.49, .1, 0, '#a59d92');
    sign(k.g = new T.Group(), signTex(256, 128, '#efe6d2', '#8a2f22', [['営業中', 62, .5, .5]], { rust: .1 }), .34, .17, 1.49, 1.22, -.22);
    // 店の看板と日よけ
    k.box('wood', 4.7, .62, .16, 0, 2.72, .06, '#1f3630'); k.box('stone', 4.95, .1, .32, 0, 3.36, .08, '#b8ad9b'); k.box('stone', 4.95, .08, .24, 0, 2.62, .06, '#b8ad9b');
    for (let i = 0; i < 15; i++) { const c = i % 2 ? cream : '#93392c', x = -2.24 + i * .32; k.box('smooth', .322, .03, 1.02, x, 2.4, .5, c, { r: [.3, 0, 0], b: 0 }); k.box('smooth', .322, .17, .025, x, 2.1, .985, c, { b: 0 }); k.cyl('smooth', .16, .16, .025, x, 2.09, .985, c, 14, [Math.PI / 2, 0, 0]); }
    // 2階
    for (const [x, kd] of [[-1.5, 0], [0, 2], [1.5, 4]]) { k.window(.86, 1.12, x, 3.74, 0, { lamp: kd === 4 ? null : ['#ffb86c', '', '#ffd9a0'][kd], kind: kd, frame: cream, bars: 1 }); k.box('stone', 1.16, .16, .12, x, 4.94, .05, '#b8ad9b'); }
    k.box('stone', 4.98, .16, 3.66, 0, 5.22, -1.65, '#b8ad9b'); k.box('brick', 4.7, .34, .2, 0, 5.36, .02, br); for (const s of [-1, 1]) k.box('brick', .2, .34, 3.4, s * 2.24, 5.36, -1.7, br); k.box('stone', 4.86, .07, .3, 0, 5.7, .02, '#b8ad9b');
    k.box('brick', .5, 1.1, .5, -1.5, 5.36, -2.2, br); k.cyl('metal', .12, .14, .4, -1.5, 6.46, -2.2, '#6b6460', 12);
    // 袖看板
    k.box('metal', .06, .06, .56, 2.12, 4.86, .26, '#2d2c30'); k.box('metal', .06, .06, .56, 2.12, 3.64, .26, '#2d2c30'); k.box('metal', .16, 1.7, .5, 2.12, 3.4, .5, '#2d2c30', { b: .03 });
    k.tube('metal', [[-2.24, 5.2, .07], [-2.24, 3, .07], [-2.24, .3, .07], [-2.24, .14, .2]], .045, '#57524f', 16, 6);
    k.box('metal', .7, .5, .34, 3 - .4, 3.3, -1.6, '#cfc9bb');
    const g = this.put(k, p.x, 0, 0); g.add(k.g);
    sign(g, signTex(1024, 152, '#1f3630', '#f0dfb6', [['写真店', 98, .35, .54], ['整理と編集', 46, .74, .56, 'sans']], { rust: .5 }), 4.5, .6, 0, 3.03, .15, { glow: .3 });
    for (const s of [-1, 1]) sign(g, signTex(144, 512, '#e8dcc2', '#8a2f22', [['写真', 104, .5, .3]], { vertical: true }), .46, 1.62, 2.12 + s * .085, 4.25, .5, { ry: s * Math.PI / 2, glow: .95 });
    // 留めた写真
    this.pinTex = canvasTex(1280, 512, (x, w, h) => this.live.pins.slice(0, 10).forEach((im, i) => { const X = (i % 5) * 256, Y = (i / 5 | 0) * 256; x.save(); x.translate(X + 128, Y + 128); x.rotate(((i * 37 % 9) - 4) * .012); x.fillStyle = '#f7f2e6'; x.fillRect(-92, -104, 184, 214); x.drawImage(im, -80, -92, 160, 164); x.fillStyle = '#c58a56'; x.fillRect(-9, -124, 18, 42); x.fillStyle = '#7d5230'; x.fillRect(-9, -106, 18, 5); x.restore(); }));
    const pm = new T.Mesh(new T.PlaneGeometry(2.3, .92), new T.MeshStandardMaterial({ map: this.pinTex, alphaTest: .5, roughness: .5, emissive: '#fff', emissiveMap: this.pinTex, emissiveIntensity: .1 })); pm.position.set(-.76, 1.42, -.18); g.add(pm); this.pinMesh = pm;
    const gl = new T.Mesh(new T.PlaneGeometry(2.44, 1.8), new T.MeshStandardMaterial({ color: '#0c1216', transparent: true, opacity: .1, roughness: .03, envMapIntensity: 2.2, depthWrite: false })); gl.position.set(-.76, 1.56, -.05); g.add(gl);
  }

  bench() {
    const p = PLACES.dice, k = new Kit(), ir = '#26272c', wd = '#8a5c3c';
    k.in(-.4, .1, .05, 0, q => {
      for (let i = 0; i < 4; i++) q.box('wood', 1.9, .06, .13, 0, .5, .24 - i * .155, wd, { b: .015 });
      for (let i = 0; i < 3; i++) q.box('wood', 1.9, .13, .05, 0, .68 + i * .18, -.33 - i * .035, wd, { b: .015, r: [-.18, 0, 0] });
      for (const s of [-1, 1]) { q.tube('metal', [[s * .8, 0, .28], [s * .8, .3, .22], [s * .8, .48, .3], [s * .8, .48, -.3], [s * .8, 1.2, -.44]], .035, ir, 24, 6); q.tube('metal', [[s * .8, 0, -.42], [s * .8, .26, -.28], [s * .8, .48, -.26]], .035, ir, 10, 6); q.tube('metal', [[s * .8, .48, .28], [s * .8, .78, .26], [s * .8, .82, .05], [s * .8, .8, -.34]], .03, ir, 14, 6); }
    });
    // 街灯
    k.in(1.05, .1, .1, 0, q => { q.cyl('metal', .13, .2, .3, 0, 0, 0, ir, 12); q.cyl('metal', .055, .075, 2.6, 0, .3, 0, ir, 12); q.cyl('metal', .1, .1, .06, 0, 1, 0, ir, 12); q.box('metal', .6, .035, .035, 0, 2.5, 0, ir); q.cyl('metal', .15, .1, .12, 0, 2.86, 0, ir, 12); q.cyl('bulb', .16, .11, .36, 0, 2.98, 0, '#ffcf92', 8); for (let i = 0; i < 4; i++) { const a = i * 1.571 + .785; q.box('metal', .025, .4, .025, Math.cos(a) * .15, 2.96, Math.sin(a) * .15, ir); } q.cyl('metal', .02, .25, .2, 0, 3.34, 0, ir, 8); q.ball('metal', .045, 0, 3.58, 0, ir); });
    // 自動販売機とポスト
    k.in(-2.1, .1, -.8, 0, q => { q.box('metal', .84, 1.75, .66, 0, 0, 0, '#a8b9b6', { b: .04 }); q.box('bulb', .68, .72, .02, 0, .9, .335, '#4d5a5c', { b: 0 }); for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) q.cyl('smooth', .035, .035, .15, -.27 + i * .108, .94 + r * .235, .37, ['#b9402f', '#e0c060', '#3f6f7a', '#e8e2d2', '#5b4030'][(i * 2 + r * 3) % 5], 8); q.box('smooth', .5, .16, .02, -.05, .25, .336, '#23262b'); q.box('smooth', .1, .3, .02, .3, .5, .336, '#d8d2c4'); });
    this.put(k, p.x, 0, p.z); this.glow(p.x + 1.05, 3.26, p.z + .1, 2.4, '#ffdf9c', undefined, .9); this.glow(p.x - 2.1, 1.4, p.z - .4, 2, '#cfeaf0', undefined, .35);
    // サイコロ。目は左、右、まっすぐが2つずつ
    const face = w => canvasTex(256, 256, x => { x.fillStyle = '#efe4cb'; x.fillRect(0, 0, 256, 256); reseed(40 + w); for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(120,80,40,${rnd() * .07})`; x.fillRect(0, rnd() * 256, 256, 1 + rnd() * 4); } x.fillStyle = ['#2f6470', '#a63d2c', '#2b2a2e'][w]; x.save(); x.translate(128, 128); x.rotate([-Math.PI / 2, Math.PI / 2, 0][w]); x.beginPath(); x.moveTo(0, -84); x.lineTo(74, 2); x.lineTo(30, 2); x.lineTo(30, 82); x.lineTo(-30, 82); x.lineTo(-30, 2); x.lineTo(-74, 2); x.fill(); x.restore(); });
    const f = [0, 1, 2].map(w => new T.MeshStandardMaterial({ map: face(w), roughness: .42 }));
    const dg = roundBox(.56, .07); this.die = new T.Mesh(dg, [f[1], f[0], f[2], f[2], f[0], f[1]]); this.die.castShadow = false; this.die.receiveShadow = true;
    this.dieAt = new T.Vector3(p.x - .45, .94, p.z + .02); this.die.position.copy(this.dieAt); this.die.rotation.set(0, .5, 0); this.root.add(this.die);
    // 動くサイコロの影は、やわらかい丸で代える
    this.dieShadow = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: halo(true), transparent: true, opacity: .8, depthWrite: false })); this.dieShadow.position.set(p.x - .45, .665, p.z + .02); this.root.add(this.dieShadow);
  }

  apartment() {
    const p = PLACES.share, k = new Kit(), wall = '#cbbfa8', trim = '#9a8f7e', H = 1.42, wins = []; reseed(21);
    k.box('plaster', 5.2, H * 4 + .5, 3.4, 0, .1, -1.7, wall); k.box('stone', 5.3, .5, 3.5, 0, .1, -1.7, '#8d857a');
    for (let f = 1; f < 4; f++) {
      const y = .3 + f * H; k.box('stone', 5.4, .12, .92, 0, y - .06, .36, trim);
      k.box('metal', 5.3, .05, .05, 0, y + .62, .78, '#4a4f52'); k.box('metal', 5.3, .035, .035, 0, y + .1, .78, '#4a4f52'); for (let i = 0; i <= 44; i++) k.box('metal', .022, .55, .022, -2.62 + i * .119, y + .1, .78, '#4a4f52', { b: 0 });
      for (const x of [-1.76, 0, 1.76].slice(0, 2)) k.box('plaster', .06, 1.1, .74, x + .88, y + .06, .36, '#b9ad97');
      for (let i = 0; i < 6; i++) { const x = -2.2 + i * .88; wins.push([x, y + .5, .62, .74, (i * 5 + f * 3) % 6]); }
      const ax = [-1.3, .45, 2.2][f - 1]; k.box('metal', .5, .4, .26, ax, y + .06, .25, '#d6d1c5'); k.cyl('smooth', .14, .14, .02, ax - .06, y + .27, .385, '#77746e', 16, [Math.PI / 2, 0, 0]);
      if (f < 3) { const c = ['#c9d6d6', '#a9563f', '#d9cba6', '#5f7f86', '#e6e0d2']; k.box('metal', 1.4, .025, .025, 1 - f * 1.4, y + 1.12, .6, '#888'); for (let i = 0; i < 4; i++) k.box('smooth', .24, .42 + (i % 2) * .14, .025, .5 - f * 1.4 + i * .33, y + .68 - (i % 2) * .14, .6, c[(i + f) % 5], { b: 0 }); }
      else for (let i = 0; i < 3; i++) { k.cyl('smooth', .1, .08, .15, -2.3 + i * .32, y + .06, .55, '#9c5c40', 10); k.ball('smooth', .13, -2.3 + i * .32, y + .3, .55, '#4d6b4a', [1, 1.1, 1]); }
    }
    // 玄関
    k.box('stone', 1.5, 1.42, .3, 0, .1, .08, '#7d756b'); k.box('wood', 1.08, 1.24, .1, 0, .12, .22, '#5b3f30'); for (const s of [-1, 1]) k.window(.38, .8, s * .26, .4, .28, { lamp: '#ffca88', kind: 5, frame: '#3f2c22', bars: 0, sill: null });
    k.box('stone', 2, .12, .9, 0, 1.55, .36, trim); k.box('stone', 1.7, .1, .6, 0, .1, .5, '#a59d92');
    // 玄関先の猫（10倍で見える）
    k.in(-.52, .2, .66, -.12, q => { const c = '#c98442', w = '#f1e6d2', d = '#8a5226';
      q.ball('smooth', .1, 0, .1, -.02, c, [.92, 1.12, 1.02]); q.ball('smooth', .074, 0, .15, .035, w, [.82, 1.15, .72]); q.ball('smooth', .082, 0, .285, .035, c, [1.06, .92, .95]); q.ball('smooth', .036, 0, .262, .1, w, [1.25, .8, .8]); q.ball('smooth', .009, 0, .275, .131, '#b0605a', [1.2, .8, .8]);
      for (const s of [-1, 1]) { q.geo('smooth', new T.ConeGeometry(.03, .06, 4).rotateY(Math.PI / 4), s * .05, .365, .03, c, [0, 0, -s * .22]); q.geo('smooth', new T.ConeGeometry(.017, .04, 4).rotateY(Math.PI / 4), s * .05, .361, .044, '#d99a86', [0, 0, -s * .22]); q.ball('smooth', .013, s * .034, .297, .106, '#2a3a22', [.9, 1.15, .6]); q.ball('smooth', .004, s * .034 + .004, .302, .114, '#ffffff'); q.cyl('smooth', .024, .026, .14, s * .036, 0, .075, w, 10); q.ball('smooth', .025, s * .036, .14, .075, w); q.ball('smooth', .03, s * .036, .018, .088, w, [1, .7, 1.25]); q.ball('smooth', .058, s * .07, .055, -.01, c, [.8, 1, 1.15]); }
      for (let i = 0; i < 3; i++) q.box('smooth', .011, .009, .034, (i - 1) * .022, .35 - Math.abs(i - 1) * .004, .045, d, { b: 0 }); q.tube('smooth', [[.02, .04, -.1], [.12, .03, -.08], [.155, .035, .02], [.12, .035, .1]], .021, c, 16, 8); q.ball('smooth', .023, .118, .035, .104, w); q.geo('smooth', new T.TorusGeometry(.058, .008, 6, 24).rotateX(1.45), 0, .222, .03, '#a8352a'); q.ball('brass', .013, 0, .208, .09, '#e0b24a'); });
    for (const x of [-2.1, -1.25, 1.25, 2.1]) wins.push([x, .74, .56, .66, (x * 4 + 12) % 6 | 0]);
    k.box('metal', .25, .56, .1, 1.675, .82, .05, '#8a9a9a'); for (let i = 0; i < 4; i++) { k.box('smooth', .2, .012, .012, 1.675, .92 + i * .13, .1, '#2c3233', { b: 0 }); k.box('smooth', .06, .025, .012, 1.675, .87 + i * .13, .1, '#e8e0cc', { b: 0 }); } // 郵便受け
    for (const s of [-1, 1]) { k.ball('brass', .026, s * .035, .74, .35, '#d1a856'); k.box('brass', .03, .13, .012, s * .035, .68, .33, '#b08a4a', { b: 0 }); } 
    // 屋上：水のタンク、手すり、アンテナ
    const top = .1 + H * 4 + .5; k.box('stone', 5.4, .16, 3.6, 0, top, -1.7, trim); for (const [x, z, w, d] of [[0, .02, 5.3, .12], [0, -3.42, 5.3, .12], [2.6, -1.7, .12, 3.4], [-2.6, -1.7, .12, 3.4]]) k.box('plaster', w, .3, d, x, top + .16, z, wall);
    for (const [x, z] of [[-1.9, -1.4], [-1.1, -1.4], [-1.9, -2.2], [-1.1, -2.2]]) k.cyl('metal', .03, .03, .55, x, top + .16, z, '#5b5a5a', 6); k.cyl('metal', .62, .62, .85, -1.5, top + .7, -1.8, '#93a5a5', 22); k.cyl('metal', .05, .66, .2, -1.5, top + 1.55, -1.8, '#93a5a5', 22);
    k.box('plaster', 1.3, .95, 1.2, 1.4, top + .16, -2.3, '#bdb19a'); k.cyl('metal', .018, .02, 1.4, 1.9, top + 1.1, -2.2, '#55555a', 5); for (let i = 0; i < 5; i++) k.box('metal', .6 - i * .08, .015, .015, 1.9, top + 1.7 + i * .16, -2.2, '#55555a', { b: 0 });
    k.tube('metal', [[2.5, top, .06], [2.5, 3, .06], [2.5, .3, .06], [2.5, .14, .2]], .05, '#8c8376', 16, 6); k.box('wood', 2.2, .36, .08, 0, 1.72, .84 - .04, '#2f3a40');
    for (const w of wins) k.window(w[2], w[3], w[0], w[1], .02, { frame: '#5f574c', bars: 1, sill: null });
    const g = this.put(k, p.x, 0, 0);
    // 共有された写真の枚数だけ灯る窓
    const geo = new T.PlaneGeometry(1, 1), uv = geo.attributes.uv, off = new T.InstancedBufferAttribute(new Float32Array(wins.length), 1); this.wins = new T.InstancedMesh(geo, MATS.lit.clone(), wins.length); this.wins.material.onBeforeCompile = s => { MATS.lit.onBeforeCompile(s); s.vertexShader = 'attribute float room;\n' + s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv.x = vMapUv.x / 6. * .95 + (room + .025) / 6.;'); }; this.wins.material.customProgramCacheKey = () => 'wins'; this.wins.material.vertexColors = false; void uv;
    wins.forEach((w, i) => { this.wins.setMatrixAt(i, new T.Matrix4().makeScale(w[2], w[3], 1).setPosition(w[0], w[1] + w[3] / 2, .036)); off.setX(i, w[4]); this.wins.setColorAt(i, new T.Color(0, 0, 0)); }); geo.setAttribute('room', off); g.add(this.wins);
    // 目の高さの真ん中から順に灯す
    this.winOrder = wins.map((w, i) => [Math.abs(w[0]) * .6 + Math.abs(w[1] - 2.6) + ((i * 7) % 5) * .5, i]).sort((a, b) => a[0] - b[0]).map(a => a[1]);
    sign(g, signTex(1024, 168, '#2f3a40', '#f0e6d0', [['アパート', 96, .36, .54], ['共有', 60, .78, .56, 'sans']], { rust: .4 }), 2.12, .35, 0, 1.9, .85, { glow: .3 });
  }

  board() {
    const p = PLACES.contest, k = new Kit(), wd = '#6b4a34';
    for (const s of [-1, 1]) { k.box('wood', .16, 2.55, .16, s * 1.42, .1, 0, wd); k.box('stone', .32, .22, .32, s * 1.42, .1, 0, '#8d857a'); }
    k.box('wood', 2.72, 1.46, .1, 0, .78, 0, '#93714e'); k.box('wood', 2.9, .1, .18, 0, .7, .01, wd); k.box('wood', 2.9, .42, .18, 0, 2.22, .01, '#33281f');
    k.gable(3.1, .74, .3, 0, 2.66, 0, '#4a5258', wd, 'wood', .1);
    for (const s of [-1, 1]) { k.tube('metal', [[s * .75, 2.5, .1], [s * .75, 2.9, .4], [s * .75, 2.88, .74], [s * .75, 2.76, .8]], .02, '#26272c', 14, 5); k.cyl('metal', .03, .15, .13, s * .75, 2.64, .8, '#26272c', 14); k.ball('bulb', .055, s * .75, 2.63, .8, '#ffe2b0'); this.glow(p.x + s * .75, 2.62, p.z + .82, 1.1, '#ffecb4', undefined, .7); }
    const g = this.put(k, p.x, 0, p.z);
    sign(g, signTex(1024, 144, '#33281f', '#f0dfb6', [['掲示板', 92, .36, .54], ['大会', 58, .78, .56, 'sans']], { rust: .2 }), 2.66, .37, 0, 2.44, .105, { glow: .25 });
    this.postTex = canvasTex(1536, 822, x => { x.save(); x.scale(1.5, 1.5);
      const C = [['#e9dfc8', '#a63d2c'], ['#26444a', '#efe2c0'], ['#d9a441', '#2b2420']];
      [0, 1, 2].forEach(i => { const d = this.live.days[i], [bg, fg] = C[i]; x.save(); x.translate(190 + i * 322, 280 + (i % 2) * 12); x.rotate([-.02, .015, -.012][i]); x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = 14; x.shadowOffsetY = 7; x.fillStyle = bg; x.fillRect(-136, -210, 272, 420); x.shadowColor = 'transparent';
        x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 3; x.strokeStyle = fg; x.strokeRect(-122, -196, 244, 392);
        if (d === undefined) { x.font = `44px ${SERIF}`; x.fillText('募集中', 0, 0); } else { x.font = `40px ${SERIF}`; x.fillText(d ? '締切まで' : '締切は', 0, -140); x.font = `${d > 99 ? 110 : 150}px ${SERIF}`; x.fillText(d || '今日', 0, 0, 220); if (d) { x.font = `52px ${SERIF}`; x.fillText('日', 0, 128); } }
        x.fillStyle = '#a8302a'; x.beginPath(); x.arc(0, -196, 11, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,.6)'; x.beginPath(); x.arc(-3, -200, 3, 0, 7); x.fill(); x.restore(); }); x.restore();
    });
    const m = new T.Mesh(new T.PlaneGeometry(2.66, 1.42), new T.MeshStandardMaterial({ map: this.postTex, alphaTest: .4, roughness: .85 })); m.position.set(0, 1.51, .062); m.receiveShadow = true; g.add(m);
    // 後ろの家と石の塀
    const b = new Kit(); b.box('plaster', 3.8, 2.5, 2.4, 0, .1, -3.9, '#b9a88c'); b.box('wood', 3.86, .9, 2.46, 0, .1, -3.9, '#4f3a2d'); b.gable(3.8, 2.4, 1.15, 0, 2.6, -3.9, '#4b5560', '#b9a88c'); b.window(.8, .8, -1, 1.35, -2.69, { lamp: '#ffb566', kind: 3, frame: '#4f3a2d' }); b.window(.8, .8, .7, 1.35, -2.69, { kind: 1, frame: '#4f3a2d' });
    for (const s of [-1, 1]) b.box('stone', 2.3, .85, .28, s * 1.5, .1, -1.4, '#99918a'); b.box('stone', 5.3, .1, .4, 0, .95, -1.4, '#7d766f'); this.put(b, p.x, 0, 0);
  }

  office() {
    const p = PLACES.office, k = new Kit(), wall = '#5f7a76', st = '#b3a894';
    k.box('stone', 3.8, .9, 3.2, 0, .1, -1.6, '#8d857a'); k.box('brick', 3.6, 4.3, 3, 0, 1, -1.6, '#8e5a4a'); k.box('stone', 3.84, .18, 3.26, 0, .98, -1.6, st); k.box('stone', 3.9, .18, 3.3, 0, 3.02, -1.6, st);
    for (const s of [-1, 1]) for (let i = 0; i < 10; i++) k.box('stone', i % 2 ? .3 : .44, .4, .1, s * (1.82 - (i % 2 ? .15 : .22)), 1.14 + i * .42, -.09, st);
    for (const x of [-1.02, 0, 1.02]) { k.window(.56, 1.2, x, 3.5, -.1, { lamp: x ? '#ffc684' : null, kind: x > 0 ? 1 : 4, frame: '#e2d8c4' }); k.geo('stone', new T.CylinderGeometry(.36, .36, .1, 20, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2), x, 4.74, -.05, st); } // 窓の上の半円
    k.window(.6, 1.1, .99, 1.45, -.1, { lamp: '#ffb866', kind: 2, frame: '#e2d8c4' }); k.window(.6, 1.1, -.99, 1.45, -.1, { lamp: '#ffb866', kind: 0, frame: '#e2d8c4' });
    // 重なる面は少しずらす（同じ面にあると、動いた時にちらつく）
    k.box('stone', 1.24, 2.1, .24, 0, .1, .02, st); k.cyl('stone', .62, .62, .22, 0, 2.09, .02, st, 28, [Math.PI / 2, 0, 0]); k.box('wood', .86, 1.86, .1, 0, .22, .14, '#2e3f45'); k.cyl('wood', .43, .43, .08, 0, 1.94 + .1, .14, '#2e3f45', 24, [Math.PI / 2, 0, 0]);
    for (const s of [-1, 1]) for (const y of [.42, 1.1]) k.box('wood', .28, .5, .03, s * .2, y, .19, '#3f555c'); k.ball('brass', .04, .06, 1.02, .22, '#d1a856'); k.box('stone', 1.6, .13, .7, 0, .1, .42, '#a59d92'); k.box('stone', 1.4, .11, .36, 0, .23, .26, '#a59d92');
    k.box('stone', 4, .2, 3.4, 0, 5.3, -1.6, st); k.box('stone', 3.84, .12, 3.2, 0, 5.18, -1.6, st);
    k.geo('roof', new T.CylinderGeometry(.9, 2.72, 1.15, 4).rotateY(Math.PI / 4).scale(1, 1, .84), 0, 6.07, -1.6, '#5b8a80'); k.box('metal', 1.36, .1, 1.14, 0, 6.62, -1.6, '#4b756c'); 
    k.box('stone', 1.1, 1.05, .3, 0, 5.46, -.2, st); k.cyl('stone', .54, .54, .28, 0, 6.5 - .13, -.2, st, 26, [Math.PI / 2, 0, 0]); k.cyl('smooth', .4, .4, .06, 0, 6.12, -.03, '#f2ead6', 28, [Math.PI / 2, 0, 0]); k.geo('brass', new T.TorusGeometry(.41, .035, 8, 32), 0, 6.15, 0, '#a88446');
    for (let i = 0; i < 12; i++) { const a = i * .5236; k.box('smooth', .02, .07, .01, Math.sin(a) * .33, 6.115 + Math.cos(a) * .33, .005, '#2b2a2e', { b: 0, r: [0, 0, -a] }); }
    k.cyl('metal', .02, .02, 1.3, 0, 6.7, -1.6, '#3a3a40', 6); k.ball('brass', .07, 0, 8.02, -1.6, '#c6a05a');
    k.box('wood', 1.7, .42, .1, 0, 2.54, .1, '#2a2c33');
    k.tube('metal', [[0, 3.1, .1], [0, 3.36, .36], [0, 3.28, .6]], .02, '#26272c', 10, 5); k.cyl('metal', .03, .15, .12, 0, 3.14, .6, '#26272c', 14); k.ball('bulb', .05, 0, 3.13, .6, '#ffcf92');
    // 鍵の看板
    k.box('metal', .06, .06, 1.15, -1.62, 4.62, .5, '#26272c'); k.tube('metal', [[-1.62, 4.1, 0], [-1.62, 4.2, .4], [-1.62, 4.62, .74]], .025, '#26272c', 12, 5);
    const g = this.put(k, p.x, 0, 0), q = new Kit();
    q.geo('brass', new T.TorusGeometry(.24, .055, 10, 28), 0, -.42, 0, '#d9ab55'); q.cyl('brass', .055, .055, .95, 0, -1.6, 0, '#d9ab55', 12); q.cyl('brass', .09, .09, .07, 0, -.74, 0, '#d9ab55', 14); q.box('brass', .26, .1, .07, .14, -1.55, 0, '#d9ab55'); q.box('brass', .2, .1, .07, .12, -1.34, 0, '#d9ab55'); q.cyl('metal', .012, .012, .2, 0, -.2, 0, '#26272c', 5);
    q.cyl('smooth', .005, .005, .2, -.12, -.86, .06, '#d8c8a4', 5, [0, 0, -.35]);
    this.keySign = this.put(q, 0, 0, 0); sign(this.keySign, signTex(192, 288, '#eadfc6', '#8a2f22', [['写真箱', 62, .5, .3]], { vertical: true, rust: .1 }), .17, .255, -.16, -.98, .075, { glow: .12 }); // 札は10倍で読める
    this.keySign.position.set(p.x - 1.62, 4.62, 1); this.keySign.rotation.y = .5; this.keySign.children.forEach(m => { m.castShadow = false; m.matrixAutoUpdate = true; });
    sign(g, signTex(1024, 232, '#2a2c33', '#ecd9a8', [['管理棟', 132, .5, .54]], { rust: .3 }), 1.62, .36, 0, 2.75, .155, { glow: .3 });
    this.hands = [[.2, .035], [.3, .022]].map(([l, w]) => { const m = new T.Mesh(new T.BoxGeometry(w, l, .012).translate(0, l / 2 - .03, 0), new T.MeshStandardMaterial({ color: '#23222a', roughness: .5 })); m.position.set(p.x, 6.15, .03); this.root.add(m); return m; });
    this.glow(p.x, 3.12, .62, 1.1, '#ffe0a0', undefined, .8);
  }

  back() {
    this.roofs = [];
    reseed(77); const k = new Kit(), walls = ['#a9977c', '#7f8a88', '#9a6a55', '#b8ab95', '#74706e', '#8f7a63'], roofs = ['#4b5560', '#6b3d33', '#3f4a4a', '#5a4a44'];
    for (let r = 0; r < 2; r++) for (let i = 0; i < 9; i++) {
      const w = 2.6 + rnd() * 1.6, h = 2.4 + rnd() * 2.2 + r * 1.5, d = 2.6, x = -11 + i * 3.7 + rnd() * .8 + r * 1.6, z = -7 - r * 4.4 - rnd(), y = r * .7, c = walls[rnd() * 6 | 0];
      k.box(rnd() < .3 ? 'brick' : 'plaster', w, h + y, d, x, 0, z, c); if (rnd() < .7) { const rise = .9 + rnd() * .5; this.roofs.push({ w, d, h: rise, x, y: h + y, z }); k.gable(w, d, rise, x, h + y, z, roofs[rnd() * 4 | 0], c); } else { this.roofs.push({ flat: true, w: w + .2, d: d + .2, x, y: h + y + .16, z }); k.box('stone', w + .2, .16, d + .2, x, h + y, z, '#8d857a'); k.box('plaster', .9, .6, .9, x, h + y + .16, z, c); }
      for (let f = 0; f < 2 + r; f++) for (let j = 0; j < 2; j++) k.window(.56, .72, x - w / 4 + j * w / 2, y + 1 + f * 1.35, z + d / 2, { lamp: rnd() < .55 ? ['#ffb866', '#ffd9a0', '#ff9f5a', '#dfe8e0'][rnd() * 4 | 0] : null, kind: rnd() * 6 | 0, frame: '#4a4038', sill: null });
    }
    this.put(k);
    // 遠くの丘
    const hill = (z, y, amp, c, sd) => { const s = new T.Shape(); s.moveTo(-90, -8); for (let i = 0; i <= 60; i++) { const x = -90 + i * 3; s.lineTo(x, y + Math.sin(x * .07 + sd) * amp + Math.sin(x * .19 + sd * 2) * amp * .4); } s.lineTo(90, -8); const m = new T.Mesh(new T.ShapeGeometry(s), new T.MeshBasicMaterial({ color: c, fog: false })); m.position.z = z; this.root.add(m); return m; };
    this.hills = [hill(-30, 1.6, .9, '#56666a', 1), hill(-44, 3, 1.3, '#6d7c82', 3)];
  }

  street() {
    const k = new Kit(), ir = '#3b393c'; reseed(31);
    // 電柱と電線
    const poles = [[-7.2, 2.2], [4.85, 2.2], [15.6, 2.2]];
    for (const [x, z] of poles) { k.cyl('wood', .075, .12, 7.4, x, .1, z, '#5c4c40', 10); k.box('wood', 1.3, .1, .1, x, 6.6, z, '#4c3f36'); k.box('wood', .95, .1, .1, x, 6.1, z, '#4c3f36'); for (const o of [-.55, -.25, .25, .55]) k.cyl('smooth', .035, .045, .12, x + o, 6.7, z, '#d8d4c8', 8); k.cyl('metal', .19, .19, .56, x + .3, 5.1, z, '#7c8485', 14); k.box('smooth', .02, .9, .26, x - .125, 1.5, z, '#d9b23c', { b: 0 }); }
    for (let i = -1; i < 3; i++) for (const o of [-.55, .25, .55]) { const a = poles[i] || [-13.6, 2.2], b = poles[i + 1] || [24, 2.2]; if (i < 0) continue; k.wire([a[0] + o, 6.82, a[1]], [b[0] + o, 6.82, b[1]], .5 + Math.abs(o) * .3); }
    k.wire([4.85, 6.2, 2.2], [2.4, 5.9, 0], .3); k.wire([-7.2, 6.2, 2.2], [-6.3, 5.4, 0], .2); k.wire([15.6, 6.2, 2.2], [13.6, 5.3, 0], .2);
    // 丸いポスト、鉢植え、立て看板、自転車
    k.in(3.9, .1, 1.6, 0, q => { q.cyl('metal', .22, .24, .16, 0, 0, 0, '#5a2620', 20); q.cyl('smooth', .19, .19, .86, 0, .16, 0, '#a8352a', 22); q.cyl('smooth', .23, .23, .07, 0, 1.02, 0, '#a8352a', 22); q.geo('smooth', new T.SphereGeometry(.21, 20, 8, 0, 6.3, 0, 1.57).scale(1, .55, 1), 0, 1.09, 0, '#a8352a'); q.box('smooth', .2, .035, .03, 0, .86, .185, '#1c1a1c', { b: 0 }); });
    const pot = (x, z, s = 1) => { k.cyl('smooth', .19 * s, .14 * s, .28 * s, x, .1, z, '#8f5238', 14); this.pots.push([x, .1 + .28 * s, z, s]); }; this.pots = [];
    for (const a of [[-6.5, .5, 1.1], [-6.2, .78, .8], [-2.25, .6, 1], [-7.05, 1.05, .9], [4.15, .5, 1.1], [3.7, .62, .8], [11.4, .75, 1], [14.2, .75, 1]]) pot(...a);
    k.in(-2.4, .1, 1.55, -.25, q => { for (const s of [-1, 1]) q.box('wood', .62, .92, .04, 0, 0, s * .15, '#4a3527', { r: [s * -.17, 0, 0] }); });
    k.in(10.3, .1, 1.7, .25, q => { for (const x of [-.44, .44]) { q.geo('smooth', new T.TorusGeometry(.31, .022, 6, 28), x, .33, 0, '#232327'); for (let i = 0; i < 5; i++) q.box('brass', .6, .008, .008, x, .33, 0, '#a9a69e', { b: 0, r: [0, 0, i * .628] }); } const c = '#4e7470'; q.tube('smooth', [[-.44, .33, 0], [-.2, .78, 0]], .02, c, 2, 6); q.tube('smooth', [[-.2, .74, 0], [.32, .78, 0]], .02, c, 2, 6); q.tube('smooth', [[-.05, .32, 0], [.32, .76, 0]], .022, c, 2, 6); q.tube('smooth', [[-.05, .32, 0], [-.22, .84, 0]], .02, c, 2, 6); q.tube('smooth', [[-.44, .33, 0], [-.05, .32, 0]], .018, c, 2, 6); q.tube('smooth', [[.44, .33, 0], [.32, .78, 0], [.3, .98, 0]], .02, c, 6, 6); q.tube('smooth', [[.24, 1, -.22], [.32, .98, 0], [.24, 1, .22]], .016, '#a9a69e', 8, 5); q.box('smooth', .22, .05, .12, -.23, .85, 0, '#3a2a22'); q.box('wood', .26, .2, .3, .55, .74, 0, '#9a7a52'); });
    k.box('stone', 1.4, .05, .4, -9.1, .1, -2.2, '#888');
    const g = this.put(k);
    sign(g, signTex(256, 384, '#2c2420', '#efe2c4', [['現像', 72, .5, .24], ['焼増し', 56, .5, .5], ['いたします', 34, .5, .74, 'sans']], { rust: 0 }), .54, .8, -2.355, .56, 1.735, { ry: -.25 }).rotation.set(-.17, -.25, 0, 'YXZ');
    // 流し込みの街路樹。葉は季節ごとに付け替える
    this.treeAt = [[-7.5, -1.5, 1], [5.55, -1.3, 1.15], [10, -1.6, 1.05], [-12.1, -1.4, 1.1], [-10.7, -3.2, 1.2], [16.8, -.6, 1.2]];
  }

  trees() {
    const k = new Kit(); this.tips = []; reseed(9);
    const grow = (a, dir, len, r, n) => { const b = a.clone().addScaledVector(dir, len); k.geo('wood', new T.TubeGeometry(new T.CatmullRomCurve3([a, a.clone().lerp(b, .5).add(new T.Vector3((rnd() - .5) * len * .16, 0, (rnd() - .5) * len * .16)), b]), 4, r, 6), 0, 0, 0, '#5d4a3f'); if (n === 0) { this.tips.push(b); return; } if (n < 3) this.tips.push(b); const c = n > 2 ? 4 : 3; for (let i = 0; i < c; i++) { const q = i / c * 6.283 + rnd() * 1.2, sp = .5 + rnd() * .35; grow(b, dir.clone().add(new T.Vector3(Math.cos(q) * sp, .12, Math.sin(q) * sp)).normalize(), len * (.6 + rnd() * .2), r * .6, n - 1); } };
    this.treeAt.forEach(([x, z, s]) => { k.box('stone', 1, .06, 1, x, .1, z, '#6b645d'); grow(new T.Vector3(x, .1, z), new T.Vector3(.04, 1, .02).normalize(), 1.35 * s, .1 * s, 3); });
    this.put(k); const g = new T.IcosahedronGeometry(1, 0), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const h = Math.sin(P.getX(i) * 9 + P.getY(i) * 7 + P.getZ(i) * 5) * .16 + 1; P.setXYZ(i, P.getX(i) * h, P.getY(i) * h, P.getZ(i) * h); } g.computeVertexNormals();
    this.leafMat = MATS.smooth.clone(); this.leafMat.vertexColors = false; this.leafMat.roughness = .95; this.leafMat.onBeforeCompile = MATS.smooth.onBeforeCompile; this.leafMat.customProgramCacheKey = () => 'leaf';
    // 葉は木ごとに分け、画面の外の木は描かない
    this.leaves = this.treeAt.map(() => { const l = new T.InstancedMesh(g, this.leafMat, 2400); l.castShadow = l.receiveShadow = true; this.root.add(l); return l; });
    this.litter = new T.InstancedMesh(new T.CircleGeometry(.05, 5).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ roughness: .8, side: T.DoubleSide }), 1500); this.litter.receiveShadow = true; this.litter.frustumCulled = false; this.root.add(this.litter);
  }
  season(name, sky) {
    // 雪の日は、厚みのある雪を載せる
    const snow = sky === 'yuki'; if (snow && !this.snow) this.root.add(this.snow = snowfall(this, PLACES)); if (this.snow) this.snow.visible = snow; this.dieShadow.position.y = snow ? .75 : .665;
    reseed(13); const C = { haru: ['#f0bcc6', '#f7d3d8', '#e59fb0', '#fae6e6'], natsu: ['#3f6b45', '#567f4c', '#2f5a41', '#6f9455'], aki: ['#d08a2c', '#b9552c', '#dcab45', '#8d3d28'], fuyu: ['#6d6a58'], momo: ['#ee8fa8', '#f6b3c2', '#e2708f', '#fad5dc'], mankai: ['#f6ccd4', '#fbe2e6', '#f0b4c0', '#fdf0f0'], momiji: ['#c23a22', '#e0702a', '#e8b23a', '#a82a24', '#d8902c'] }[name], m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), c = new T.Color(); let n = 0; for (const l of this.leaves) l.count = 0;
    const per = { haru: 17, natsu: 19, aki: 14, fuyu: 0, momo: 12, mankai: 24, momiji: 21 }[name], put = (x, y, z, s, col) => { if (n >= 5200) return; m.compose(new T.Vector3(x, y, z), q.setFromEuler(e.set(rnd() * 6, rnd() * 6, rnd() * 6)), new T.Vector3(s, s * (.6 + rnd() * .3), s)); let l = 0; this.treeAt.forEach(([tx], i) => { if (Math.abs(tx - x) < Math.abs(this.treeAt[l][0] - x)) l = i; }); l = this.leaves[l]; if (l.count >= 2400) return; n++; l.setMatrixAt(l.count, m); l.setColorAt(l.count++, c.set(col).offsetHSL(0, 0, (rnd() - .5) * .07)); };
    for (const t of this.tips) for (let i = 0; i < per; i++) put(t.x + (rnd() - .5) * .95, t.y + (rnd() - .45) * .7, t.z + (rnd() - .5) * .95, .05 + rnd() * .075, C[rnd() * C.length | 0]);
    if (snow && !per) for (const t of this.tips) for (let i = 0; i < 2; i++) put(t.x + (rnd() - .5) * .16, t.y + .02 + rnd() * .04, t.z + (rnd() - .5) * .16, .05 + rnd() * .05, '#eef2fb'); // 枝先の雪
    const F = { haru: ['#e8c23f', '#e07a8c', '#f4efe4'], natsu: ['#d8582f', '#e8b03c', '#f4efe4'], aki: ['#8d4a86', '#c9702e', '#e2c8d8'], fuyu: ['#b0304a', '#f0e8dc', '#d86a86'], momo: ['#e8c23f', '#e07a8c', '#f4efe4'], mankai: ['#e8c23f', '#e07a8c', '#f4efe4'], momiji: ['#8d4a86', '#c9702e', '#e2c8d8'] }[name];
    for (const [x, y, z, s] of this.pots) { for (let i = 0; i < 16; i++) { const a = rnd() * 6.28, r = rnd() * .17 * s; put(x + Math.cos(a) * r, y + rnd() * .17 * s, z + Math.sin(a) * r, .06 * s, i % 3 ? '#4a6846' : '#3c583f'); } for (let i = 0; i < 9; i++) { const a = rnd() * 6.28, r = rnd() * .18 * s; put(x + Math.cos(a) * r, y + (.13 + rnd() * .1) * s, z + Math.sin(a) * r, .04 * s, F[rnd() * 3 | 0]); } }
    for (let i = 0; i < 120; i++) put(5 + (i % 60) * .09, 1.05 + rnd() * .16, -1.55 + rnd() * .1, .09, name === 'aki' ? '#7a6a3c' : name === 'fuyu' ? '#4c5a48' : '#4a6f48'); // 塀の上の生け垣
    for (const l of this.leaves) { l.visible = !!l.count; if (l.count) { l.computeBoundingSphere(); l.instanceMatrix.needsUpdate = l.instanceColor.needsUpdate = true; } }
    // 地面に積もった花びらと落ち葉。雪の日は出さない
    let l = 0; if (sky !== 'yuki' && ['haru', 'aki', 'mankai', 'momiji'].includes(name)) for (; l < (name === 'mankai' || name === 'momiji' ? 1500 : 420); l++) { const t = this.treeAt[l % 4], a = rnd() * 6.28, r = Math.pow(rnd(), .7) * (l > 420 ? 6 : 3.4), x = Math.max(-12.8, t[0] + Math.cos(a) * r), z = Math.max(t[1] - .4, t[1] + Math.sin(a) * r + 1), s = .7 + rnd() * .9; m.compose(new T.Vector3(x, z > 2.72 ? .008 : .108, z), q.setFromEuler(e.set(0, rnd() * 6, 0)), new T.Vector3(s, 1, s * .7)); this.litter.setMatrixAt(l, m); this.litter.setColorAt(l, c.set(C[rnd() * C.length | 0])); }
    this.litter.count = l; this.litter.visible = !!l; if (l) { this.litter.instanceMatrix.needsUpdate = true; this.litter.instanceColor.needsUpdate = true; }
  }

  // 行事の飾り。建物と足もとだけに付ける
  event(name) {
    if (this.deco) { this.root.remove(this.deco); this.deco.traverse(o => { o.geometry?.dispose(); if (o.isSprite) this.lampSprites.splice(this.lampSprites.indexOf(o), 1); if (o.userData.deco) { o.material.map?.dispose(); o.material.dispose(); } }); this.deco = null; } this.live2 = [];
    if (!name) return; const k = new Kit(), g = this.deco = new T.Group(), LX = [-4.5, 1.5, 12.8]; reseed(61); this.root.add(g);
    const string = (a, b, sag, colors, step = .3, r = .036) => { const n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / step); k.wire(a, b, sag, .009, '#22301f'); for (let i = 1; i < n; i++) { const t = i / n, y = a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t); k.ball('bulb', r, a[0] + (b[0] - a[0]) * t, y - .05, a[2] + (b[2] - a[2]) * t, colors[i % colors.length], [1, 1.3, 1]); } };
    if (name === 'xmas') {
      const C = ['#ffb347', '#e0452f', '#ffcf7a', '#5f9a5a', '#ffe0a0'];
      string([-6.9, 5.2, .22], [-2.1, 5.2, .22], .28, C); string([-1.2, 5.75, .3], [4.2, 5.75, .3], .35, C); string([10.9, 5.15, .2], [14.7, 5.15, .2], .26, C); string([6.2, .8, 1.02], [9, .8, 1.02], .06, C, .2, .026);
      for (const [x, y, z] of [[-3.01, 1.95, -.2], [1.5, 1.2, .4], [12.8, 1.72, .26]]) { k.geo('smooth', new T.TorusGeometry(.17, .055, 8, 22), x, y, z, '#2f5537'); for (let i = 0; i < 7; i++) k.ball('smooth', .025, x + Math.cos(i * .9) * .17, y + Math.sin(i * .9) * .17, z + .05, '#b0302a'); k.box('smooth', .14, .08, .03, x, y - .21, z + .05, '#b0302a'); }
      k.in(-9.35, .1, -.55, 0, q => { q.cyl('wood', .09, .1, .4, 0, 0, 0, '#5d4a3f', 8); q.box('wood', .46, .24, .46, 0, 0, 0, '#8a5c3c'); for (let i = 0; i < 5; i++) q.geo('smooth', new T.ConeGeometry(.68 - i * .125, .62, 14), 0, .62 + i * .33, 0, i % 2 ? '#35603f' : '#2d5538'); for (let i = 0; i < 46; i++) { const t = i / 46, r = .66 * (1 - t) + .03, a = i * 2.4; q.ball(i % 4 ? 'bulb' : 'smooth', i % 4 ? .026 : .05, Math.cos(a) * r, .4 + t * 1.75, Math.sin(a) * r, i % 4 ? C[i % 5] : ['#b0302a', '#c9a04a'][i % 8 ? 1 : 0]); } for (let i = 0; i < 5; i++) q.box('bulb', .05, .24, .04, 0, 2.24, 0, '#ffd27a', { b: 0, r: [0, 0, i * 1.257] }); });
      this.glow(-9.35, 1.5, -.2, 2.4, '#ffdc94', g, .4);
      const dot = (x, y, z, c, r = .034) => k.geo('bulb', new T.IcosahedronGeometry(r, 0), x, y, z, c), W = ['#ffd890', '#ffc266', '#ffe9bd'];
      // 街路樹の枝先、灯台に巻いた灯り、アパートと掲示板のふち
      this.tips.forEach((t, i) => { dot(t.x, t.y - .05, t.z + .03, W[i % 3]); if (i % 2) dot(t.x + (rnd() - .5) * .3, t.y - .14, t.z + (rnd() - .5) * .3, W[(i + 1) % 3], .026); });
      { const p = PLACES.spot, at = t => { const y = 5.15 - t * 4.5, r = .73 + (5.15 - y) * .088, a = t * 6.283 * 4.5; return [p.x + Math.cos(a) * r, y, p.z + Math.sin(a) * r]; }; k.tube('smooth', Array.from({ length: 60 }, (_, i) => at(i / 59)), .012, '#22301f', 180, 4); for (let i = 0; i < 84; i++) { const q = at(i / 83); dot(...q, C[i % 5], .042); } }
      for (const f of [1, 2]) string([-1.1, 1 + f * 1.42, .84], [4.1, 1 + f * 1.42, .84], .1, W, .3, .026); string([6, 2.66, 1.4], [9.2, 2.66, 1.4], .05, C, .2, .026); string([11.1, 3.2, .1], [14.5, 3.2, .1], .07, W, .24, .026);
      // 赤いリボンを、街灯と電柱と掲示板に
      for (const [x, y, z, s] of [[-8.65, 2.2, 1.4, 1], [4.85, 2.7, 2.32, 1.3], [-7.2, 2.7, 2.32, 1.3], [7.6, .74, 1.05, 1]]) { for (const d of [-1, 1]) { k.ball('smooth', .1 * s, x + d * .1 * s, y, z, '#b0302a', [1, .62, .4]); k.box('smooth', .06 * s, .3 * s, .012, x + d * .06 * s, y - .3 * s, z, '#a02a25', { b: 0, r: [0, 0, d * .2] }); } k.ball('smooth', .045 * s, x, y, z + .03, '#c8453c'); }
      for (const [x, z, s, c] of [[-9, 1.75, .3, '#8a2f26'], [-9.3, 2, .22, '#caa254'], [-8.15, 1.7, .26, '#2f5a50']]) { k.box('smooth', s, s * .8, s, x, .1, z, c); k.box('smooth', s + .01, s * .8 + .01, s * .18, x, .1, z, '#efe2c4', { b: 0 }); k.box('smooth', s * .18, s * .8 + .01, s + .01, x, .1, z, '#efe2c4', { b: 0 }); }
    } else if (name === 'halloween') {
      const C = ['#ff8a2a', '#ffb347', '#a56ad0']; string([-6.9, 5.2, .22], [-2.1, 5.2, .22], .28, C); string([-1.2, 5.75, .3], [4.2, 5.75, .3], .35, C); string([10.9, 5.15, .2], [14.7, 5.15, .2], .26, C);
      for (const [x, z, s] of [[-2.3, .8, 1], [-1.9, 1.1, .7], [-9.1, 1.9, .8], [.3, .9, 1], [2.8, .95, .8], [6.4, 1.3, .9], [9, 1.35, 1.1], [11.7, 1, 1], [14, 1.1, .8]]) { for (let i = 0; i < 8; i++) { const a = i * .785; k.geo('smooth', new T.SphereGeometry(.2 * s, 12, 8).scale(.62, .82, .62), x + Math.cos(a) * .1 * s, .1 + .16 * s, z + Math.sin(a) * .1 * s, i % 2 ? '#d0641e' : '#db7526'); } k.cyl('wood', .02 * s, .035 * s, .12 * s, x, .1 + .3 * s, z, '#4d5a35', 6, [.2, 0, .2]);
        for (const e of [-1, 1]) k.geo('bulb', new T.CircleGeometry(.04 * s, 3, Math.PI / 2), x + e * .07 * s, .1 + .2 * s, z + .225 * s, '#ffc04a'); k.box('bulb', .16 * s, .03 * s, .01, x, .1 + .1 * s, z + .22 * s, '#ffc04a', { b: 0 }); this.glow(x, .3 * s, z + .3 * s, .9 * s, '#ffb84a', g, .6); }
    } else if (name === 'shogatsu' || name === 'omisoka') {
      for (const [x, z, w] of [[-10.1, .3, 1.05], [-3.01, .75, .72], [1.5, 1, 1.05], [12.8, 1, .95]]) for (const s of [-1, 1]) k.in(x + s * w, .1, z, 0, q => { q.cyl('wood', .19, .19, .34, 0, 0, 0, '#c9a86a', 16); for (const y of [.08, .24]) q.geo('smooth', new T.TorusGeometry(.193, .018, 6, 20).rotateX(1.571), 0, y, 0, '#8a6a3c'); [[-.075, .72, .04], [.075, .6, .04], [0, .86, -.05]].forEach(([a, h, b]) => q.geo('smooth', new T.CylinderGeometry(.055, .055, h, 12).translate(0, 0, 0), a, .3 + h / 2, b, '#7f9a52').cyl('smooth', .054, .054, .012, a, .3 + h, b + .004, '#e6ddb0', 12, [.6, 0, 0])); for (let i = 0; i < 12; i++) { const a = i * .55; q.geo('smooth', new T.ConeGeometry(.05, .3, 5), Math.cos(a) * .15, .42, Math.sin(a) * .15, '#2f5537', [Math.sin(a) * .5, 0, -Math.cos(a) * .5]); } q.ball('smooth', .03, .1, .46, .16, '#b0302a'); q.ball('smooth', .03, -.06, .42, .19, '#b0302a'); });
      for (const [x, y, z] of [[-3.01, 1.98, .12], [1.5, 1.5, .5], [12.8, 2.36, .3]]) { k.geo('smooth', new T.TorusGeometry(.13, .035, 8, 20), x, y, z, '#d8bd7c'); for (const s of [-1, 0, 1]) k.box('smooth', .05, .2, .012, x + s * .08, y - .32, z + .01, '#f4efe2', { b: 0, r: [0, 0, s * .15] }); k.ball('smooth', .055, x, y - .06, z + .05, '#e08a2c'); }
      if (name === 'shogatsu') for (const x of LX) { for (let i = 0; i < 3; i++) { const y = x === 1.5 ? 2.55 : x < 0 ? 2.05 : 2.5, X = x + (i - 1) * 1.3; if (Math.abs(X - 12.8) < .5 || x === 1.5) continue; k.geo('bulb', new T.SphereGeometry(.13, 14, 10).scale(1, 1.25, 1), X, y - .1, x < 0 ? 1.1 : .35, '#c7402c'); k.cyl('smooth', .06, .06, .03, X, y + .05, x < 0 ? 1.1 : .35, '#1f1c1e', 10); } }
    } else if (name === 'tanabata') {
      const P = ['#c8483a', '#e0b04a', '#4f86a0', '#f2ead8', '#7a5a96', '#5a8f62'];
      for (const [x, z] of [[-2.25, .95], [-10.9, .1], [-8.9, -.2], [-7.45, 1.75], [4.3, .9], [9.35, .9], [14.4, .6]]) for (let j = 0; j < 3; j++) { const lean = (j - 1) * .5, h = 3.1 + rnd() * .7, pts = [[x + j * .06, .1, z], [x + lean * .3, h * .5, z + .1], [x + lean, h * .9, z + .35], [x + lean * 1.7, h * .92, z + .6]]; k.tube('smooth', pts, .022, '#7f9a52', 14, 5); const cv = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))); for (let i = 0; i < 26; i++) { const p = cv.getPoint(.35 + rnd() * .65), a = rnd() * 6.28; k.geo('smooth', new T.ConeGeometry(.028, .34, 3), p.x + Math.cos(a) * .14, p.y - .04, p.z + Math.sin(a) * .14, i % 2 ? '#5f8a4a' : '#7ea35c', [Math.PI / 2 + .5, a, 0]); if (i % 3 === 0) { k.box('smooth', .09, .3, .006, p.x + Math.cos(a) * .12, p.y - .42, p.z + Math.sin(a) * .12, P[(i / 3 + j * 2) % 6 | 0], { b: 0, r: [0, a, .06] }); k.cyl('smooth', .003, .003, .1, p.x + Math.cos(a) * .12, p.y - .12, p.z + Math.sin(a) * .12, '#eee', 3); } } }
    }
    if (name === 'halloween') for (const [x, y, z] of [[-15.6, .3, -.6], [-11.1, .66, 1.3], [6.2, .1, 1.5]]) { k.ball('smooth', .17, x, y + .14, z, '#d0641e', [1, .85, 1]); k.cyl('wood', .015, .03, .1, x, y + .27, z, '#4d5a35', 6); for (const e of [-1, 1]) k.geo('bulb', new T.CircleGeometry(.036, 3, Math.PI / 2), x + e * .06, y + .17, z + .168, '#ffc04a'); this.glow(x, y + .15, z + .25, .8, '#ffb84a', g, .6); }
    if (name === 'shogatsu') { k.box('wood', .3, .16, .3, -9.48, .66, 1.24, '#e2c696'); k.box('wood', .42, .03, .42, -9.48, .82, 1.24, '#e8cfa2', { b: 0 }); k.ball('smooth', .16, -9.48, .93, 1.24, '#fbf6ea', [1, .6, 1]); k.ball('smooth', .115, -9.48, 1.07, 1.24, '#fbf6ea', [1, .62, 1]); k.ball('smooth', .055, -9.48, 1.18, 1.24, '#e08a2c'); } // ベンチの上に鏡餅
    if (name === 'shogatsu') for (let i = 0; i < 22; i++) k.box('smooth', .24, .5, .02, -1.02 + i * .24, 3.26, .83, i % 2 ? '#f4efe2' : '#b52e28', { b: 0 }); // 紅白幕
    const more = festival(name, k, g, this, string); g.add(k.build(true)); this.live2 = [...lively(name), ...more]; for (const o of this.live2) { o.traverse(m => { if (m.isMesh || m.isPoints) { m.userData.deco = !Object.values(MATS).includes(m.material); m.castShadow = false; } }); g.add(o); o.userData.light?.(this.lampV ?? .5); }
  }

  setLive({ pins = [], shared = 0, days = [] }) {
    this.live = { pins, shared, days }; this.pinTex.userData.redraw(); this.pinMesh.visible = pins.length > 0; for (const o of this.live2 || []) o.userData.redraw?.(); this.postTex.userData.redraw();
    const c = new T.Color(), L = ['#ffb866', '#ffd9a0', '#ffa65c', '#ffe6bf', '#ffc37e']; this.winOrder.forEach((w, i) => { i < shared ? c.set(L[w % 5]) : c.setRGB(0, 0, 0); this.wins.setColorAt(w, c); }); this.wins.instanceColor.needsUpdate = true;
  }
  retype() { for (const s of this.signs) s.material.map.userData.redraw(); this.postTex.userData.redraw(); }
  // 灯りの強さ：0 昼 〜 1 夜
  lamps(v) { this.lampV = v; for (const o of this.live2 || []) o.userData.light?.(v); U.lit.value = .3 + v * 1.15; for (const s of this.lampSprites) s.material.color.copy(s.userData.tint).multiplyScalar(Math.min(1, v * .75 * s.userData.power)); this.beamMat.uniforms.p.value = .05 + v * .5; for (const s of this.signs) s.material.emissiveIntensity = v * s.userData.glow; this.pinMesh.material.emissiveIntensity = .06 + v * .32; }
  // 灯台に寄るほど、灯りのにじみを弱める。大きなにじみの板が、柱の間で切れて見えるため
  dim(k) { this.lensGlow.material.color.copy(this.lensGlow.userData.tint).multiplyScalar(Math.min(1, this.lampV * .75) * (1 - k * .85)); this.beamMat.uniforms.p.value = (.05 + this.lampV * .5) * (1 - k * .7); }
  view(cam, t, gap) { for (const o of this.live2 || []) o.userData.view?.(cam, t, gap); }
  rain(on, event) {
    const key = on ? 'on' + event : ''; if (key === this.wetKey) return; this.wetKey = key; if (this.kasa) { this.root.remove(this.kasa); this.kasa.traverse(o => o.geometry?.dispose()); this.kasa = null; }
    if (on) this.root.add(this.kasa = umbrellas(event));
  }
  tick(t, now) {
    for (const o of this.live2 || []) o.userData.tick(t);
    this.lens.rotation.y = t * .42; this.boat.position.y = -.92 + Math.sin(t * .8) * .035; this.boat.rotation.z = Math.sin(t * .63) * .03; this.keySign.rotation.x = Math.sin(t * .9) * .05; MATS.sea.normalMap.offset.set(t * .006, t * .01);
    const h = now.getHours() % 12 + now.getMinutes() / 60; this.hands[0].rotation.z = -h * Math.PI / 6; this.hands[1].rotation.z = -now.getMinutes() * Math.PI / 30;
  }
}

function roundBox(s, r) { // 角を丸めた立方体。面ごとに材料を分ける
  const g = new T.BoxGeometry(s, s, s, 7, 7, 7), P = g.attributes.position, N = g.attributes.normal, v = new T.Vector3(), c = new T.Vector3(), h = s / 2 - r;
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); c.set(Math.max(-h, Math.min(h, v.x)), Math.max(-h, Math.min(h, v.y)), Math.max(-h, Math.min(h, v.z))); v.sub(c).normalize(); N.setXYZ(i, v.x, v.y, v.z); v.multiplyScalar(r).add(c); P.setXYZ(i, v.x, v.y, v.z); }
  return g;
}
