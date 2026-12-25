import * as T from '../vendor/three.module.min.js';
import { TEX, rooms, wave } from './tex.js';

// 模型の部品。箱や筒を材料ごとに1つの形にまとめて、描く回数を減らす。
export const U = { snow: { value: 0 }, wet: { value: 0 }, lit: { value: 1 }, time: { value: 0 }, refl: { value: null }, reflM: { value: new T.Matrix4() }, reflOn: { value: 0 } };

// どの材料にも、雪が積もる、雨で濡れる、足もとほど暗くなる、を足す
const HEAD = 'varying vec3 vW; varying vec3 vWN; uniform float uSnow, uWet, uLit, uTime; float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}\n';
function patch(m, extra = {}) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uSnow: U.snow, uWet: U.wet, uLit: U.lit, uTime: U.time, uRefl: U.refl, uReflM: U.reflM, uReflOn: U.reflOn }, extra.uniforms);
    s.vertexShader = 'varying vec3 vW; varying vec3 vWN;\n' + s.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      vec3 oN = objectNormal;
      #ifdef USE_INSTANCING
      oN = mat3(instanceMatrix) * oN;
      #endif
      vWN = normalize(mat3(modelMatrix) * oN);`).replace('#include <begin_vertex>', `#include <begin_vertex>
      vec4 oP = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
      oP = instanceMatrix * oP;
      #endif
      vW = (modelMatrix * oP).xyz;`);
    s.fragmentShader = HEAD + (extra.head || '') + '\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec3 gN = normalize(vWN); float upF = smoothstep(.35, .8, gN.y);
      ${extra.flat ? '' : 'diffuseColor.rgb *= mix(mix(.5, 1., smoothstep(-.05, 1.1, vW.y)), 1., upF);'}
      ${extra.color || ''}
      diffuseColor.rgb *= mix(1., .58, uWet * (.35 + .65 * upF));
      float sn = uSnow * smoothstep(.25, .5, upF + (n2(vW.xz * 5.) - .5) * .5) * ${extra.nosnow ? '0.' : '1.'};
      if (all(lessThan(abs(vW - vec3(-5.26, 1.55, -.55)), vec3(1.3, .97, .52))) || all(lessThan(abs(vW - vec3(1.5, .86, .4)), vec3(.98, .7, .44)))) sn = 0.; // 写真店の窓の中と、アパートの玄関のひさしの下には積もらない
      ${extra.snow || ''}
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86, .9, .97) * (.93 + .07 * n2(vW.xz * 1.7)), sn);`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n#ifdef USE_NORMALMAP_TANGENTSPACE\nnormal = normalize(mix(normal, nonPerturbedNormal, sn * .8));\n#endif')
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = mix(roughnessFactor, .28, uWet * (.25 + .6 * upF)); roughnessFactor = mix(roughnessFactor, .9, sn);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${extra.glow || ''}`)
      .replace('#include <opaque_fragment>', `${extra.out || ''}\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => extra.key || 'base';
  return m;
}
export const MATS = {};
export function makeMaterials() {
  const tex = (name, rough, metal = 0, bump = 1) => { const t = TEX[name](); const m = patch(new T.MeshStandardMaterial({ map: t.map, normalMap: t.normal, normalScale: new T.Vector2(bump, bump), roughness: rough, metalness: metal, vertexColors: true })); m.userData.s = 1 / t.repeat; MATS[name] = m; };
  tex('brick', .92); tex('plaster', .95, 0, .8); tex('wood', .8); tex('roof', .62, 0, 1.1); tex('metal', .6, .35); tex('stone', .9);
  MATS.smooth = patch(new T.MeshStandardMaterial({ roughness: .62, vertexColors: true }));
  MATS.brass = patch(new T.MeshStandardMaterial({ roughness: .34, metalness: .85, vertexColors: true }));
  MATS.glass = patch(new T.MeshStandardMaterial({ roughness: .06, metalness: .25, vertexColors: true, envMapIntensity: 1.5 }), { nosnow: true, key: 'glass' });
  // 灯りの付いた窓。頂点の色が灯りの色になる
  MATS.lit = patch(new T.MeshStandardMaterial({ roughness: .12, vertexColors: true, map: rooms(), envMapIntensity: .8 }), { nosnow: true, flat: true, key: 'lit', color: 'vec3 lamp = diffuseColor.rgb; diffuseColor.rgb = vec3(.03, .04, .055) + lamp * .12;', glow: 'totalEmissiveRadiance += lamp * uLit;' });
  // 電球など、いつも光って見える物
  MATS.bulb = patch(new T.MeshStandardMaterial({ roughness: .5, vertexColors: true }), { nosnow: true, flat: true, key: 'bulb', glow: 'totalEmissiveRadiance += vColor.rgb * uLit * 3.;' });
  const g = name => { const t = TEX[name]() , m = new T.MeshStandardMaterial({ map: t.map, normalMap: t.normal, roughness: .93, vertexColors: true }); m.userData.s = 1 / t.repeat;
    return MATS[name + 'G'] = patch(m, { key: 'ground', snow: 'float rut = min(min(abs(vW.z - 3.75), abs(vW.z - 4.75)), min(abs(vW.z - 5.75), abs(vW.z - 6.75))) + (n2(vW.xz * vec2(.6, 3.)) - .5) * .16; sn *= 1. - .5 * smoothstep(.2, .1, rut) * step(vW.y, .05);', head: 'uniform sampler2D uRefl; uniform mat4 uReflM; uniform float uReflOn;', out: `
      if (uReflOn > .5) {
        float pud = smoothstep(.42, .62, n2(vW.xz * .55 + 3.) * .7 + n2(vW.xz * 2.1) * .3);
        vec3 nn = (normal - normalize(vNormal)) * (1. - pud * .8);
        vec4 q = uReflM * vec4(vW, 1.); vec2 ruv = q.xy / q.w + nn.xy * .035;
        { vec2 rp = vW.xz * 2.4, rc0 = floor(rp), rf = fract(rp) - .5 + (vec2(h2(rc0 + 7.), h2(rc0 + 19.)) - .5) * .5; float ph = fract(uTime * .8 + h2(rc0)), rl = length(rf); ruv += rf / max(rl, .02) * sin((rl - ph * .45) * 60.) * smoothstep(.09, 0., abs(rl - ph * .45)) * (1. - ph) * .012 * pud; }
        float dv = mix(.022, .004, pud); vec3 rc = vec3(0.);
        for (int i = -2; i <= 2; i++) rc += texture2D(uRefl, ruv + vec2(float(i) * dv * .25, float(i) * dv)).rgb;
        float fr = pow(1. - clamp(dot(normalize(vViewPosition), normalize(vNormal)), 0., 1.), 2.);
        outgoingLight = mix(outgoingLight, rc * .3, uWet * mix(.22, .62, pud) * (.45 + .55 * fr) * (1. - sn) * upF);
      }` }); };
  g('road'); g('stone');
  MATS.sea = patch(new T.MeshStandardMaterial({ color: '#2f5a66', roughness: .16, metalness: .1, normalMap: wave(), normalScale: new T.Vector2(.5, .5), vertexColors: false }), { flat: true, nosnow: true, key: 'sea' });
  return MATS;
}

const col = new T.Color(), m4 = new T.Matrix4(), v3 = new T.Vector3(), nm = new T.Matrix3();
// 角を少し落とした箱。面取りの線に光が当たり、模型らしく見える
function chamfer(w, h, d, b) {
  const p = [], n = [], X = w / 2, Y = h / 2, Z = d / 2, sgn = [-1, 1];
  const tri = (a, b2, c) => { const u = [b2[0] - a[0], b2[1] - a[1], b2[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; let q = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...q); q = q.map(e => e / l); const out = q[0] * a[0] / w + q[1] * a[1] / h + q[2] * a[2] / d; if (out < 0) { [b2, c] = [c, b2]; q = q.map(e => -e); } p.push(...a, ...b2, ...c); n.push(...q, ...q, ...q); };
  const quad = (a, b2, c, e) => { tri(a, b2, c); tri(a, c, e); };
  for (const s of sgn) {
    quad([s * X, -Y + b, -Z + b], [s * X, Y - b, -Z + b], [s * X, Y - b, Z - b], [s * X, -Y + b, Z - b]);
    quad([-X + b, s * Y, -Z + b], [X - b, s * Y, -Z + b], [X - b, s * Y, Z - b], [-X + b, s * Y, Z - b]);
    quad([-X + b, -Y + b, s * Z], [X - b, -Y + b, s * Z], [X - b, Y - b, s * Z], [-X + b, Y - b, s * Z]);
    for (const t of sgn) {
      quad([s * X, t * (Y - b), -Z + b], [s * X, t * (Y - b), Z - b], [s * (X - b), t * Y, Z - b], [s * (X - b), t * Y, -Z + b]);
      quad([s * X, -Y + b, t * (Z - b)], [s * X, Y - b, t * (Z - b)], [s * (X - b), Y - b, t * Z], [s * (X - b), -Y + b, t * Z]);
      quad([-X + b, s * Y, t * (Z - b)], [X - b, s * Y, t * (Z - b)], [X - b, s * (Y - b), t * Z], [-X + b, s * (Y - b), t * Z]);
      for (const r of sgn) tri([s * X, t * (Y - b), r * (Z - b)], [s * (X - b), t * Y, r * (Z - b)], [s * (X - b), t * (Y - b), r * Z]);
    }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); return g;
}

export class Kit {
  constructor() { this.b = {}; this.m = new T.Matrix4(); }
  in(x, y, z, ry, fn) { const old = this.m; this.m = old.clone().multiply(m4.makeRotationY(ry).setPosition(x, y, z)); fn(this); this.m = old; return this; }
  // uv: 省くと、町の大きさに合わせて絵を貼る
  geo(mat, g, x, y, z, c = '#fff', r, uv) {
    if (g.index) g = g.toNonIndexed();
    const b = this.b[mat] ||= { p: [], n: [], u: [], c: [] }, P = g.attributes.position, Q = g.attributes.normal, V = g.attributes.uv, s = MATS[mat]?.userData.s || 1;
    const L = new T.Matrix4().makeRotationFromEuler(new T.Euler(...(r || [0, 0, 0]), 'YXZ')).setPosition(x, y, z), W = this.m.clone().multiply(L); nm.getNormalMatrix(W); col.set(c);
    const ox = x * .37 + y * .13, oy = z * .29;
    for (let i = 0; i < P.count; i++) {
      const px = P.getX(i), py = P.getY(i), pz = P.getZ(i), nx = Math.abs(Q.getX(i)), ny = Math.abs(Q.getY(i)), nz = Math.abs(Q.getZ(i));
      if (uv) b.u.push(uv[0] + V.getX(i) * uv[2], uv[1] + V.getY(i) * uv[3]);
      else if (nx > ny && nx > nz) b.u.push((pz + ox) * s, (py + y) * s); else if (ny > nz) b.u.push((px + ox) * s, (pz + oy) * s); else b.u.push((px + ox) * s, (py + y) * s);
      v3.set(px, py, pz).applyMatrix4(W); b.p.push(v3.x, v3.y, v3.z);
      v3.fromBufferAttribute(Q, i).applyMatrix3(nm).normalize(); b.n.push(v3.x, v3.y, v3.z);
      b.c.push(col.r, col.g, col.b);
    }
    return this;
  }
  // y は底の高さ
  box(mat, w, h, d, x, y, z, c, { b = Math.min(w, h, d) > .14 ? .025 : 0, r } = {}) { return this.geo(mat, b ? chamfer(w, h, d, b) : new T.BoxGeometry(w, h, d), x, y + h / 2, z, c, r); }
  cyl(mat, top, bot, h, x, y, z, c, seg = 14, r) { return this.geo(mat, new T.CylinderGeometry(top, bot, h, seg), x, y + h / 2, z, c, r); }
  ball(mat, r, x, y, z, c, s = [1, 1, 1]) { return this.geo(mat, new T.SphereGeometry(r, 14, 10).scale(...s), x, y, z, c); }
  tube(mat, pts, r, c, n = 20, seg = 5) { return this.geo(mat, new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), n, r, seg), 0, 0, 0, c); }
  wire(a, b, sag, r = .012, c = '#1d1b20') { return this.tube('smooth', [a, [(a[0] * 3 + b[0]) / 4, (a[1] * 3 + b[1]) / 4 - sag * .75, (a[2] * 3 + b[2]) / 4], [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - sag, (a[2] + b[2]) / 2], [(a[0] + b[0] * 3) / 4, (a[1] + b[1] * 3) / 4 - sag * .75, (a[2] + b[2] * 3) / 4], b], r, c, 18, 4); }
  // 切妻屋根。棟は左右の向き
  gable(w, d, h, x, y, z, c, wall, wallMat = 'plaster', over = .28) {
    const a = Math.atan2(h, d / 2), l = Math.hypot(h, d / 2) + over;
    for (const s of [1, -1]) this.box('roof', w + over * 2, .1, l, x, y + h - Math.sin(a) * l / 2 - .02, z + s * Math.cos(a) * l / 2, c, { r: [s * a, 0, 0], b: .02 });
    this.box('roof', w + over * 2 + .06, .14, .22, x, y + h - .02, z, c);
    const t = new T.Shape([new T.Vector2(-d / 2, 0), new T.Vector2(d / 2, 0), new T.Vector2(0, h - .06)]), g = new T.ExtrudeGeometry(t, { depth: w, bevelEnabled: false }); g.translate(0, 0, -w / 2);
    return this.geo(wallMat, g, x, y, z, wall, [0, Math.PI / 2, 0]);
  }
  // 窓。kind は部屋の様子、lamp を付けると灯る
  window(w, h, x, y, z, { frame = '#3a2f2a', lamp, kind = 0, bars = 1, sill = '#8d8478' } = {}) {
    const t = .07;
    lamp ? this.geo('lit', new T.PlaneGeometry(w, h), x, y + h / 2, z + .012, lamp, null, [(kind % 6) / 6 + .004, 0, 1 / 6 - .008, 1]) : this.geo('glass', new T.PlaneGeometry(w, h), x, y + h / 2, z + .012, '#26323c');
    this.box('smooth', w + t * 2, t, .1, x, y + h, z + .04, frame); this.box('smooth', w + t * 2, t, .1, x, y - t, z + .04, frame);
    for (const s of [-1, 1]) this.box('smooth', t, h, .1, x + s * (w + t) / 2, y, z + .04, frame);
    for (let i = 1; i <= bars; i++) this.box('smooth', .035, h, .05, x - w / 2 + w * i / (bars + 1), y, z + .035, frame);
    this.box('smooth', w, .035, .05, x, y + h * .62, z + .035, frame);
    if (sill) this.box('stone', w + .3, .08, .2, x, y - t - .08, z + .08, sill);
    return this;
  }
  build(shadow = true) {
    const g = new T.Group();
    for (const [name, b] of Object.entries(this.b)) {
      const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(b.p, 3)); q.setAttribute('normal', new T.Float32BufferAttribute(b.n, 3)); q.setAttribute('uv', new T.Float32BufferAttribute(b.u, 2)); q.setAttribute('color', new T.Float32BufferAttribute(b.c, 3));
      const m = new T.Mesh(q, MATS[name]); m.castShadow = shadow && name !== 'bulb'; m.receiveShadow = true; m.matrixAutoUpdate = false; g.add(m);
    }
    return g;
  }
}
