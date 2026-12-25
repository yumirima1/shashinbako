import * as T from '../vendor/three.module.min.js';
import { Look, PLACES } from './look.js';

// ファインダー。どこを向いて、どこにピントを合わせるか。
export const ORDER = ['spot', 'dice', 'care', 'share', 'contest', 'office'];
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), soft = t => t * t * (3 - 2 * t);
export class View {
  constructor(canvas, level) { this.look = new Look(canvas, level); this.at = 1; this.to = 1; this.sway = [0, 0]; this.swayTo = [0, 0]; this.zoom = 0; this.zoomTo = 0; this.mag = 1; this.magTo = 1; /* 倍率 */ this.pad = [70, 230]; this.vel = 0; this.t = 0; this.ray = new T.Raycaster();
    this.hits = ORDER.map((id, i) => { const p = PLACES[id], m = new T.Mesh(new T.BoxGeometry(...p.hit)); m.position.set(p.x, p.hit[1] / 2, p.z - (id === 'dice' || id === 'contest' ? 0 : p.hit[2] / 2 - .4)); m.updateMatrixWorld(); m.userData.i = i; return m; }); }
  size(w, h, dpr, pad) { this.w = w; this.h = h; if (pad) this.pad = pad; this.look.size(w, h, dpr); }
  pose(i) { // その物が、操作の部分に隠れずに収まる位置
    const p = PLACES[ORDER[i]], f = Math.tan(this.look.cam.fov * Math.PI / 360) * 2, free = clamp((this.h - this.pad[0] - this.pad[1]) / this.h, .3, 1), side = clamp((this.w - (this.pad[2] || 0)) / this.w, .4, 1), d = Math.max(p.h * .92 / (f * free), p.w * 1.04 / (f * (this.w / this.h) * side)); return { x: p.x, y: p.y, z: p.z, d, yaw: p.yaw, pitch: p.pitch };
  }
  aim() {
    const a = clamp(this.at, 0, 5), i = Math.min(4, Math.floor(a)), u = soft(a - i), A = this.pose(i), B = this.pose(i + 1), k = {}; for (const n in A) k[n] = lerp(A[n], B[n], n === 'd' ? u : u); k.d += Math.sin(u * Math.PI) * 1.2; k.x += (this.at - a) * 3;
    const near = PLACES[ORDER[Math.round(a)]].near; if (near) { k.x += near[0] * this.zoom; k.y += near[1] * this.zoom; }
    const z = 1 - this.zoom * .3, yaw = k.yaw + this.sway[0] * .085, pitch = clamp(k.pitch + this.sway[1] * .05, .03, .6), c = this.look.cam, d = k.d * z;
    c.position.set(k.x + Math.sin(yaw) * Math.cos(pitch) * d, k.y + Math.sin(pitch) * d, k.z + Math.cos(yaw) * Math.cos(pitch) * d); c.lookAt(k.x, k.y, k.z);
    const s = (this.pad[1] - this.pad[0]) / 2 * (1 - this.zoom) + (this.lift || 0) * this.zoom, sx = (this.pad[2] || 0) / 2 * (1 - this.zoom); c.setViewOffset(this.w, this.h, sx, s, this.w, this.h); c.zoom = this.mag; c.near = Math.max(1.5, d - 14); c.far = d + 125; c.updateProjectionMatrix(); this.look.cu.uN.value = c.near; this.look.cu.uF.value = c.far; this.look.cu.rng.value = 1.7 + (k.d / 20) * .9; return d;
  }
  get moving() { return Math.abs(this.magTo - this.mag) > .002 || Math.abs(this.to - this.at) > .002 || Math.abs(this.zoomTo - this.zoom) > .002 || Math.abs(this.swayTo[0] - this.sway[0]) + Math.abs(this.swayTo[1] - this.sway[1]) > .004; }
  step(dt, drag) {
    this.t += dt; this.rolling?.(dt); if (!drag) { const w = 5.2, x = this.at - this.to; this.vel += (-w * w * x - 2 * w * this.vel) * dt; this.at += this.vel * dt; if (Math.abs(x) < .0005 && Math.abs(this.vel) < .002) { this.at = this.to; this.vel = 0; } }
    const e = 1 - Math.exp(-dt * 5); for (const n of [0, 1]) this.sway[n] += (this.swayTo[n] - this.sway[n]) * e; this.zoom += (this.zoomTo - this.zoom) * (1 - Math.exp(-dt * 7)); this.mag += (this.magTo - this.mag) * (1 - Math.exp(-dt * 9)); if (Math.abs(this.magTo - this.mag) < .002) this.mag = this.magTo;
  }
  draw() {
    const i = clamp(Math.round(this.at), 0, 5), r = this.frame(i), d = this.aim(), off = Math.abs(this.at - Math.round(this.at)), edge = clamp(1 - off * 2.5, 0, 1) * (1 - this.zoom);
    this.look.cu.box.value.set((r[0] + r[2]) / 2 / this.w, 1 - (r[1] + r[3]) / 2 / this.h, (r[2] - r[0]) / 2 / this.w, (r[3] - r[1]) / 2 / this.h);
    this.focus = this.focus === undefined ? d : this.focus + (d - this.focus) * .14; if (!this.moving) this.focus = d; this.look.render(this.t, this.focus + off * 1.5, { edge });
  }
  hit(x, y) { this.aim(); this.look.cam.updateMatrixWorld(); this.ray.setFromCamera(new T.Vector2(x / this.w * 2 - 1, 1 - y / this.h * 2), this.look.cam); return this.ray.intersectObjects(this.hits)[0]?.object.userData.i ?? -1; }
  frame(i) { // ピント枠を置く場所
    const c = this.look.cam, m = this.hits[i], b = new T.Box3().setFromObject(m), v = new T.Vector3(), r = [1e9, 1e9, -1e9, -1e9]; this.aim(); c.updateMatrixWorld();
    for (let n = 0; n < 8; n++) { v.set(n & 1 ? b.max.x : b.min.x, n & 2 ? b.max.y : b.min.y, n & 4 ? b.max.z : b.min.z).project(c); const X = (v.x + 1) / 2 * this.w, Y = (1 - v.y) / 2 * this.h; r[0] = Math.min(r[0], X); r[1] = Math.min(r[1], Y); r[2] = Math.max(r[2], X); r[3] = Math.max(r[3], Y); } return r;
  }
  // ピントを合わせる点。ベンチは、上のサイコロに合わせる
  spot(i) { if (ORDER[i] !== 'dice') { const r = this.frame(i); return [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2, r[2] - r[0]]; } const r = this.frame(i), v = this.look.town.dieAt.clone().project(this.look.cam); return [(v.x + 1) / 2 * this.w, (1 - v.y) / 2 * this.h, r[2] - r[0]]; }
  // いま見えている絵を1枚の写真にする
  shot(long = 1200) { this.draw(); const s = this.look.canvas, k = Math.min(1, long / Math.max(s.width, s.height)), c = document.createElement('canvas'); c.width = s.width * k; c.height = s.height * k; c.getContext('2d').drawImage(s, 0, 0, c.width, c.height); return c; }
  // 好きな場所から撮る（タイルの絵、見本の写真）
  pose2({ pos, look, fov = 22, w = 900, h = 675, focus }) { const L = this.look, old = [this.w, this.h, L.dpr]; L.size(w, h, 1); const c = L.cam, f = c.fov; c.clearViewOffset(); c.zoom = 1; c.fov = fov; c.position.set(...pos); c.lookAt(...look); const d = focus || c.position.distanceTo(new T.Vector3(...look)); c.near = Math.max(.5, d - 14); c.far = d + 125; c.updateProjectionMatrix(); L.cu.uN.value = c.near; L.cu.uF.value = c.far; L.render(this.t || 3, d); const o = document.createElement('canvas'); o.width = w; o.height = h; o.getContext('2d').drawImage(L.canvas, 0, 0); c.fov = f; if (old[0]) L.size(...old); return o; }
}

// サイコロを振る。先に出た目を決め、その面が正面を向くように転がす
const FRONT = [new T.Quaternion(), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), -Math.PI / 2), new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), Math.PI / 2)];
View.prototype.roll = function (way, quick) {
  const { die, dieAt, dieShadow } = this.look.town, end = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), -.1).multiply(FRONT[way]), axis = new T.Vector3(.8, .35, -.5).normalize(), q = new T.Quaternion();
  if (quick) { die.quaternion.copy(end); return Promise.resolve(); }
  return new Promise(done => {
    let t = 0; const T1 = 1.45;
    this.rolling = dt => {
      t = Math.min(T1, t + dt); const u = t / T1, left = (1 - u) ** 2.2, hop = [[0, .5, .95], [.5, .8, .32], [.8, .95, .09]].find(h => u >= h[0] && u < h[1]), y = hop ? hop[2] * 4 * ((u - hop[0]) / (hop[1] - hop[0])) * (1 - (u - hop[0]) / (hop[1] - hop[0])) : 0;
      die.quaternion.copy(q.setFromAxisAngle(axis, left * Math.PI * 6)).multiply(end); die.position.set(dieAt.x + Math.sin(u * Math.PI) * .22, dieAt.y + y, dieAt.z + Math.sin(u * Math.PI) * .1); dieShadow.position.x = die.position.x; dieShadow.position.z = die.position.z; dieShadow.material.opacity = .8 / (1 + y * 2.2); dieShadow.scale.setScalar(1 + y * .8);
      if (t >= T1) { this.rolling = null; done(); }
    };
  });
};
