import * as T from '../vendor/three.module.min.js';
import { Kit } from './kit.js';
import { rnd, reseed } from './tex.js';

// 行事の日だけの空と光。書いた所だけ、いつもの時間の色に重ねる。orb は空の月や太陽 [色, 大きさ, 明るさ]
const MOODS = {
  halloween: { any: 1,
    asa: { sky: ['#26353a', '#6b5239', '#c98243'], sun: ['#ffb887', 1.7, [-.75, .4, .62]], amb: ['#7f8f84', '#5b4636', .85], lamp: .8, fog: '#7a5a3e', exp: 1 },
    hiru: { sky: ['#2b3d40', '#77603f', '#c58a4a'], sun: ['#ffc795', 1.9, [-.42, .8, .62]], amb: ['#879687', '#5b4a3a', .95], lamp: .75, fog: '#7f6446', exp: 1 },
    yugata: { sky: ['#1b2a30', '#7d3c22', '#e8702a'], sun: ['#ff8748', 2.6, [.85, .3, .55]], amb: ['#6c7a72', '#5a3a2a', .95], lamp: .92, fog: '#80452a', exp: 1.08 },
    yoru: { sky: ['#060e10', '#1b2a24', '#8a451b'], sun: ['#a9c6a2', 1.15, [.4, .7, -.35]], amb: ['#47685a', '#33271e', 1.6], lamp: 1, fog: '#3a2d1d', exp: 1.38, star: .35 },
    orb: ['#ffbe6b', .024, 1],
  },
  shogatsu: {
    asa: { sky: ['#6b93ba', '#f0bd84', '#ffdc97'], sun: ['#ffcf8a', 4, [-.7, .42, .62]], fog: '#efcf9f', exp: 1.04 },
    hiru: { sky: ['#2a70b4', '#68acd8', '#cfe6ea'], exp: 1.14 },
    orbs: { asa: ['#fff0bd', .024, 1.5] },
  },
  setsubun: { asa: { sky: ['#6b4a52', '#cf7f5c', '#ffc07a'], sun: ['#ffa868', 4.2, [.85, .4, .55]], amb: ['#b09aa0', '#7a5f58', 1.5], lamp: .6, fog: '#d09a78', exp: 1.12 }, hiru: { sky: ['#6b4a52', '#cf7f5c', '#ffc07a'], sun: ['#ffa868', 4.2, [.85, .4, .55]], amb: ['#b09aa0', '#7a5f58', 1.5], lamp: .6, fog: '#d09a78', exp: 1.12 }, yugata: { sky: ['#4a3444', '#b85a48', '#ff9a58'], sun: ['#ff9152', 4.4, [.85, .3, .55]], fog: '#b87458' }, yoru: { sky: ['#0a1420', '#2a2830', '#6a3a30'] } },
  valentine: {
    asa: { sky: ['#c88f9c', '#f0b4b4', '#fddcc8'], sun: ['#ffd0bc', 3.4, [-.75, .5, .62]], amb: ['#ecc4cc', '#94706c', 1.3], fog: '#f0c8c0', lamp: .45 }, hiru: { sky: ['#c4909e', '#eeb0b4', '#fbdcd0'], sun: ['#ffe2d4', 3.6, [-.42, .95, .62]], amb: ['#f0ccd2', '#9c7a74', 1.35], fog: '#efc8c4', lamp: .4 },
    yugata: { sky: ['#9a5a6c', '#e8868a', '#ffc0a0'], sun: ['#ffa890', 4.2, [.85, .34, .55]], amb: ['#cc98a4', '#7a5a5c', 1.5], fog: '#dc9c98' }, yoru: { sky: ['#141820', '#3d2c35', '#8c5a60'], amb: ['#a06c78', '#33262a', 1.3], fog: '#43303a' },
  },
  hina: { asa: { sky: ['#8fb4cc', '#e2ccd0', '#fbe2d4'], lamp: .5 }, hiru: { sky: ['#6fa9cf', '#b5cfdb', '#f5dcda'], lamp: .4, exp: 1.08 } },
  kodomo: { asa: { sky: ['#3f88c6', '#86c0e0', '#e6eee0'] }, hiru: { sky: ['#1f70bf', '#58a8de', '#cde8f0'], exp: 1.16 } },
  dontaku: { asa: { sky: ['#4a8fc6', '#92c4de', '#f0e8d2'], lamp: .35 }, hiru: { sky: ['#2c7ac0', '#66aede', '#d4e9ec'], lamp: .3, exp: 1.14 } },
  yamakasa: { asa: { sky: ['#4a84ac', '#e0a878', '#ffd694'], sun: ['#ffc888', 3.8, [-.75, .42, .62]], lamp: .45, fog: '#e2c49c' }, hiru: { sky: ['#2468ac', '#5fa4d2', '#cfe2e0'], lamp: .2 } },
  hanabi: { yoru: { sky: ['#050d18', '#0a1f30', '#1c3a48'], amb: ['#5a86a6', '#33302e', 1.35] } },
  hojoya: { yoru: { sky: ['#08121c', '#152a36', '#33463f'], amb: ['#6c8c98', '#3a322a', 1.35], exp: 1.35 } },
  tsukimi: { yoru: { sky: ['#0a1826', '#16344a', '#3d5a5e'], sun: ['#d8e0c0', 1.7, [.45, .8, .5]], amb: ['#6c93a8', '#33302e', 1.4], exp: 1.35 }, orbs: { yugata: ['#ffe2a0', .036, 1], yoru: ['#ffedb8', .04, 1.15] } },
  omisoka: { yugata: { sky: ['#1d3245', '#5c6670', '#c79a78'], lamp: .85 }, yoru: { sky: ['#05101b', '#0c2233', '#1f3a4a'], amb: ['#5a86a6', '#2a2a30', 1.4], exp: 1.35 }, any: 1 },
  tanabata: { yoru: { sky: ['#04101f', '#0a2740', '#1f4a5c'], amb: ['#527fa3', '#2a2a30', 1.3] }, yugata: { star: .5 }, river: { yoru: 1, yugata: .35 } },
};
export function mood(event, time, sky, base) {
  const m = MOODS[event]; if (!m || !m.any && sky !== 'hare') return { a: base };
  return { a: { ...base, ...m[time] }, orb: m.orb || m.orbs?.[time], river: m.river?.[time] || 0, dim: event === 'halloween' };
}

const at = (g, x, y, z) => { g.position.set(x, y, z); return g; };
// 地面をはう霧
function mist() {
  const g = new T.Group(), u = { t: { value: 0 }, c: { value: new T.Color('#a9a48c') }, a: { value: .95 } }, m = new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 u; varying vec3 w; void main(){ u=uv; w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }',
    fragmentShader: `uniform float t,a; uniform vec3 c; varying vec2 u; varying vec3 w; float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){ vec2 p=vec2(w.x*.55+t*.07+w.z*3.,w.y*1.5-t*.03); float k=n(p)*.55+n(p*2.3+4.)*.3+n(p*5.1)*.15; float e=smoothstep(0.,.12,u.y)*pow(1.-u.y,1.5); gl_FragColor=vec4(c,smoothstep(.28,.72,k)*e*a); }` });
  for (const [z, h] of [[4.4, 1.3], [2.9, 1.6], [1.35, 1.5], [-2.6, 2.6]]) { const o = at(new T.Mesh(new T.PlaneGeometry(46, h), m), 1, h / 2, z); o.layers.set(1); g.add(o); }
  g.userData.tick = t => { u.t.value = t; }; g.userData.light = v => { u.c.value.set('#a9a48c').multiplyScalar(.8 - v * .42); };
  return g;
}
// こうもり。羽だけを動かす
function bats() {
  const wing = new T.Shape(); wing.moveTo(0, .05); wing.lineTo(.12, .1); wing.quadraticCurveTo(.3, .2, .48, .06); wing.quadraticCurveTo(.4, .04, .37, -.07); wing.quadraticCurveTo(.3, 0, .23, -.09); wing.quadraticCurveTo(.15, -.01, .05, -.08); wing.lineTo(0, -.1);
  const s = new T.ShapeGeometry(wing, 5).rotateX(-Math.PI / 2), mat = new T.MeshBasicMaterial({ color: '#0d0c0e', side: T.DoubleSide }), body = new T.SphereGeometry(.05, 8, 6).scale(.8, .8, 1.7), g = new T.Group(), all = []; reseed(66);
  for (const [i, [px, py]] of [[-15.6, 7.7], [-17.4, 6.6], [-14.9, 5], [-10.4, 6.4], [-8.3, 6.9], [-7.6, 6.2], [-4.7, 3.3], [-5.4, 2.9], [-.2, 7.6], [2.4, 7.2], [3.7, 6.8], [6.6, 3.6], [8.9, 3.9], [11.5, 6.8], [13.9, 7.4], [14.6, 6.2]].entries()) { const b = new T.Group(), L = new T.Mesh(s, mat), R = new T.Mesh(s, mat); R.scale.x = -1; b.add(L, R, new T.Mesh(body, mat)); b.scale.setScalar(.8 + rnd() * .35); b.traverse(o => o.layers.set(1)); g.add(b); all.push([b, L, R, px, py, -.9 + rnd() * 1.6, .25 + rnd() * .35, .35 + rnd() * .35, rnd() * 6]); }
  g.userData.tick = t => { for (const [b, L, R, x, y, z, r, v, p] of all) { const a = t * v + p; b.position.set(x + Math.cos(a) * r * 1.5, y + Math.sin(a * 1.7) * .35, z + Math.sin(a) * r); b.rotation.set(.5, -a, Math.sin(a) * .3, 'YXZ'); const f = Math.sin(t * 13 + p * 5) * .75; L.rotation.z = f; R.rotation.z = -f; } };
  g.userData.tick(0); return g;
}
// 正月の空に揚がる凧
function kites() {
  const g = new T.Group(), all = []; for (const [i, [x, y, z, s]] of [[-12.3, 6.9, -3, 1], [-7.7, 6.5, -4, 1], [-1.7, 3.9, -4, .8], [4.4, 7.1, -3.4, 1.05], [10.4, 6.5, -4, 1], [15.2, 6.7, -3.5, .9]].entries()) {
    const c = document.createElement('canvas'); c.width = 192; c.height = 256; const q = c.getContext('2d'); q.fillStyle = '#f4ecda'; q.fillRect(0, 0, 192, 256); q.fillStyle = ['#b8322a', '#2a4c66', '#b8322a'][i % 3]; q.fillRect(0, 0, 192, 46); q.fillRect(0, 210, 192, 46); q.font = '130px "Zen Antique","Hiragino Mincho ProN","Yu Mincho",serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillStyle = '#231c1a'; q.fillText('寿福春'[i % 3], 96, 132); q.strokeStyle = '#8a6a42'; q.lineWidth = 6; q.strokeRect(3, 3, 186, 250);
    const m = new T.CanvasTexture(c); m.colorSpace = T.SRGBColorSpace; const k = at(new T.Group(), x, y, z), p = new T.Mesh(new T.PlaneGeometry(.78 * s, 1.04 * s), new T.MeshStandardMaterial({ map: m, roughness: .9, side: T.DoubleSide })); k.add(p); p.userData.deco = true;
    const tm = new T.MeshStandardMaterial({ color: '#f4ecda', roughness: .9, side: T.DoubleSide }); for (const d of [-1, 1]) { const o = new T.Mesh(new T.PlaneGeometry(.06, 1.1 * s).translate(0, -.55 * s, 0), tm); o.position.set(d * .24 * s, -.52 * s, 0); k.add(o); }
    const l = new T.Mesh(new T.CylinderGeometry(.006, .006, 7, 4).translate(0, -3.5, 0), new T.MeshBasicMaterial({ color: '#d8d0c0' })); l.rotation.x = .5; l.rotation.z = -.35; k.add(l); g.add(k); all.push([k, x, y, i]);
  }
  g.userData.tick = t => { for (const [k, x, y, i] of all) { k.position.x = x + Math.sin(t * .5 + i * 2) * .22; k.position.y = y + Math.sin(t * .8 + i) * .16; k.rotation.z = Math.sin(t * .9 + i * 1.3) * .12; k.rotation.x = -.2 + Math.sin(t * .6 + i) * .08; } }; g.userData.tick(0); return g;
}
// 七夕の吹き流し
function streamers() {
  const g = new T.Group(), all = [], C = [['#c8483a', '#f2dcc8'], ['#4f86a0', '#e6eee8'], ['#e0b04a', '#c8483a'], ['#5a8f62', '#f0e6c8']]; reseed(77);
  for (const [i, [x, y, z, s]] of [[-11.35, 3.9, .7, 1], [-6.9, 4.3, .55, 1], [-15.3, 5.5, -1.2, .8], [-1.05, 5.5, 1.15, 1], [4.05, 5.5, 1.15, 1], [6, 2.9, 1.5, .62], [9.25, 2.9, 1.5, .62], [10.95, 5.1, .4, 1], [14.65, 5.1, .4, 1]].entries()) {
    const k = new Kit(), c = C[i % 4]; k.cyl('smooth', .006, .006, .3 * s, 0, -.3 * s, 0, '#ddd', 4); k.geo('smooth', new T.IcosahedronGeometry(.23 * s, 1), 0, -.5 * s, 0, c[0]); for (let j = 0; j < 14; j++) { const a = j * 2.4, u = 1 - j / 7, r = Math.sqrt(Math.max(0, 1 - u * u)) * .22 * s; k.geo('smooth', new T.IcosahedronGeometry(.055 * s, 0), Math.cos(a) * r, -.5 * s + u * .22 * s, Math.sin(a) * r, c[1]); }
    k.geo('smooth', new T.CylinderGeometry(.17 * s, .17 * s, .1 * s, 16, 1, true), 0, -.76 * s, 0, c[1]); for (let j = 0; j < 10; j++) { const a = j * .6283; k.box('smooth', .075 * s, 1.15 * s, .008, Math.cos(a) * .165 * s, -1.95 * s, Math.sin(a) * .165 * s, c[j % 2], { b: 0, r: [0, Math.PI / 2 - a, 0] }); }
    const o = at(k.build(), x, y, z); o.traverse(m => { m.matrixAutoUpdate = true; }); g.add(o); all.push([o, i]);
  }
  g.userData.tick = t => { for (const [o, i] of all) { o.rotation.z = Math.sin(t * .9 + i * 1.7) * .05; o.rotation.x = Math.sin(t * .7 + i) * .04; o.rotation.y = Math.sin(t * .3 + i) * .4; } }; g.userData.tick(0); return g;
}
const LIVE = { halloween: [mist, bats], shogatsu: [kites], tanabata: [streamers] };
export const lively = name => (LIVE[name] || []).map(f => f());
