import { Paper, clamp, smooth, back, random, circ } from './paper.js';
import { DRAW, gate, sign } from './buildings.js';
import { PROPS, LOW, TALL, bird } from './props.js';
import { BUILDINGS, CONFIG } from './config.js';

const { sin, abs, min, max, round, floor, PI } = Math;
export const VIEW = 5;                 // 建物を眺める時の距離（歩）
const GAP = 11, FIRST = 17, GATE = 5, FAR = 27;
const Z = BUILDINGS.map((_, i) => FIRST + i * GAP);
export const STOPS = [0, ...Z.map(z => z - VIEW)];

// スクロール量 ⇄ 道の上の位置。建物の前ではゆっくりになる。
export const maxScroll = () => (STOPS.length - 1) * CONFIG.scrollPerStop;
export function scrollToZ(y) {
  const u = clamp(y / CONFIG.scrollPerStop, 0, STOPS.length - 1), i = min(floor(u), STOPS.length - 2), f = u - i;
  return STOPS[i] + (STOPS[i + 1] - STOPS[i]) * (f * .3 + smooth(f) * .7);
}

// 散歩道の世界。scene.z が今いる場所。
export class Scene {
  constructor(canvas, season) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.k = new Paper(this.ctx);
    this.season = season;
    this.z = 0; this.speed = 0; this.t = 0;
    this.arrive = BUILDINGS.map(() => -1);   // 着いてからの秒数（まだなら -1）
    this.poke = new Map();                   // さわった物の揺れ
    this.hits = [];
    this.fallers = Array.from({ length: 34 }, (_, i) => { const r = random(i * 91 + 5); return { x: r(), y: r(), v: .5 + r() * .7, s: .5 + r(), p: r() * 7 }; });
    this.makeProps();
    this.resize();
  }

  makeProps() {
    const r = random(20), out = [];
    for (let z = 2.5; z < STOPS.at(-1) + FAR; z += .62) for (const side of [-1, 1]) {
      const near = BUILDINGS.findIndex((_, i) => z > Z[i] - 4.8 && z < Z[i] + .9), pick = r(), off = r(), v = r();
      if (abs(z - GATE) < 1) continue;
      if (r() < .16) continue;
      let list = TALL, base = 1.75, spread = 3.6;
      if (near >= 0) { list = LOW; base = 1.3; if (z > Z[near] - 2.2) { if (side === BUILDINGS[near].side) continue; list = z > Z[near] - .6 ? TALL : LOW; } spread = 3; }
      let kind = list[floor(pick * list.length)];
      if (kind === 'cat' && STOPS.some(s => z > s && z < s + 2.8)) kind = 'grass'; // 眺める場所のすぐ手前には大きく写り込ませない
      out.push({ kind, z: z + v * .3, side, off: base + off * spread, v, size: .85 + v * .4 });
    }
    this.props = out.sort((a, b) => b.z - a.z);
  }

  resize() {
    const cv = this.cv, W = cv.clientWidth, H = cv.clientHeight;
    if (!W || !H) return;
    this.W = W; this.H = H;
    this.dpr = min(devicePixelRatio || 1, 2);
    cv.width = round(W * this.dpr); cv.height = round(H * this.dpr);
    const wide = clamp((W / H - .75) / .55), short = clamp((520 - H) / 130);
    this.wide = wide;
    this.hor = H * (.40 + .04 * wide + .04 * short);
    this.base = H * (.665 + .085 * wide + .09 * short);
    this.S = min((this.base - H * .1) / 3.5, W * .76 / 2.75);
    this.off = (W / this.S) * (.09 + .11 * wide);
    this.gateSize = clamp(min(W * .93 / 3.7, (this.base - H * .07) / 3.55) / this.S, .7, 1.4);
    this.grainReady = false;
    this.draw();
  }

  // 道の曲がり。建物のすぐ手前で、建物をよけて脇を通る。
  path(z) {
    const wave = q => .55 * sin(q * .42) * smooth((q - 3) / 5);
    let x = wave(z);
    const i = clamp(round((z - FIRST) / GAP), 0, Z.length - 1), d = z - Z[i];
    const b = smooth((d + 2.9) / 2) * (1 - smooth((d - .4) / 3.5));
    if (b > 0) x += (this.bx(i) - BUILDINGS[i].side * 1.75 - x) * b;
    return x;
  }
  bx(i) { return .55 * sin((Z[i] - VIEW) * .42) + BUILDINGS[i].side * this.off; }
  y(d) { return this.hor + (this.base - this.hor) * VIEW / d; }

  tick(dt, target) {
    this.t += dt; this.season.tick(dt);
    const before = this.z;
    this.z += (target - this.z) * (1 - Math.exp(-dt * 5.5));
    if (abs(target - this.z) < .0005) this.z = target;
    this.speed = (this.z - before) / max(dt, .001);
    this.arrive.forEach((a, i) => {
      const d = Z[i] - this.z;
      if (a < 0 ? d < VIEW + 1.6 : d > VIEW + 7) this.arrive[i] = a < 0 ? 0 : -1;
      else if (a >= 0) this.arrive[i] += dt;
    });
    for (const [k, v] of this.poke) if (v + dt > 1.4) this.poke.delete(k); else this.poke.set(k, v + dt);
  }

  draw() {
    const { ctx: c, k, W, H, dpr, t, z } = this, p = this.season.pal;
    if (this.version !== this.season.version) { k.clear(); this.version = this.season.version; }
    const camX = this.path(z), S = this.S, bob = sin(z * 2.4) * S * .018;
    const cx = W / 2;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    k.haze = p.skyB; k.fog = 0; k.detail = true;

    /* 空 */
    const g = c.createLinearGradient(0, 0, 0, this.hor); g.addColorStop(0, p.skyT); g.addColorStop(1, p.skyB);
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    this.sky(camX);

    c.setTransform(dpr, 0, 0, dpr, 0, bob * dpr);
    /* 遠くの丘 */
    this.ridge(p.hill1, this.hor - H * .035, H * .05, .006, camX * 5 + 40, t * .05);
    this.ridge(p.hill2, this.hor - H * .012, H * .034, .009, camX * 10 + 300, 0);
    this.ridge(p.hill3, this.hor + H * .012, H * .02, .014, camX * 18 + 90, 0);

    /* 地面：波形に切った紙を手前へ重ねる */
    const step = 1.5, last = floor((z + FAR) / step), bottom = H + 30;
    for (let i = last; i * step - z > 1; i--) {
      const d = i * step - z, s = S * VIEW / d, y = this.y(d);
      if (y > bottom) break;
      k.fog = clamp((d - 12) / 22, 0, .5);
      c.fillStyle = k.col(i % 2 ? p.g1 : p.g2);
      c.beginPath(); c.moveTo(0, bottom); c.lineTo(0, y);
      const n = max(8, round(W / 70));
      for (let j = 0; j <= n; j++) { const x = W * j / n, w = camX + (x - cx) / s; c.lineTo(x, y + s * (.055 * sin(w * 1.7 + i * 2.3) + .03 * sin(w * 3.9 + i))); }
      c.lineTo(W, bottom); c.fill();
    }
    this.road(camX, p, bottom);

    /* 立っている物：遠い順に */
    const list = [];
    for (const o of this.props) { const d = o.z - z; if (d > .5 && d < FAR) list.push([d, o]); }
    BUILDINGS.forEach((b, i) => { const d = Z[i] - z; if (d > .45 && d < FAR) list.push([d, i]); });
    if (GATE - z > .25) list.push([GATE - z, 'gate']);
    const bd = 4.35 + .25 * sin(t * .5); list.push([bd, 'bird']);
    list.sort((a, b) => b[0] - a[0]);
    this.hits.length = 0;
    for (const [d, o] of list) this.stand(d, o, camX, bob);

    k.fog = 0; k.detail = false;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.fall(p);
  }

  stand(d, o, camX, bob) {
    const { k, S, t, z, W, H, dpr, ctx: c } = this, s = S * VIEW / d;
    let x, size = 1, half, tall;
    if (o === 'gate') { x = 0; size = this.gateSize; half = 1.9; tall = 3.5; }
    else if (o === 'bird') { x = this.path(z + d) - .1; size = .85; half = .5; tall = .8; }
    else if (typeof o === 'number') { x = this.bx(o); half = 1.55; tall = 3.7; }
    else { x = this.path(o.z) + o.side * o.off; size = o.size; half = .8; tall = 2.4; }
    let X = W / 2 + (x - camX) * s;
    if (o === 'bird') X = clamp(X, .5 * s, W - .5 * s);
    const Y = this.y(d) + bob, u = s * size;
    if (X + half * u < 0 || X - half * u > W || Y - tall * u > H) return;
    // 飛び出す絵本のように、遠くで起き上がる
    const pop = o === 'gate' || o === 'bird' ? 1 : back((FAR - d) / 3.2);
    if (pop <= .02) return;
    let sx = 1, sy = pop;
    const q = this.poke.get(o);
    if (q !== undefined) { const e = sin(q * 15) * Math.exp(-q * 3.6) * .17; sx += e; sy *= 1 - e; }
    k.fog = clamp((d - 9) / 24, 0, .6); k.detail = s > 26;
    c.globalAlpha = 1;
    const m = dpr * u / 100;
    c.setTransform(m * sx, 0, 0, m * sy, X * dpr, Y * dpr);
    if (typeof o === 'number') {
      const b = BUILDINGS[o];
      // 目の前まで来たら、すっと薄くなって視界をふさがない
      if (d < 2.6) { this.ghost(d, () => this.building(o)); }
      else this.building(o);
      this.hits.push({ o, x: X - half * u, y: Y - tall * u * .92, w: half * 2 * u, h: tall * u * .92, id: b.id });
    } else {
      c.save();
      if (o === 'gate') gate(k, t, this.season);
      else if (o === 'bird') bird(k, t, abs(this.speed) > .25, this.speed < -.25 ? -1 : 1);
      else PROPS[o.kind](k, t, this.season, o.v);
      c.restore();
      if (o !== 'gate') this.hits.push({ o, x: X - .45 * u, y: Y - (LOW.includes(o.kind) || o === 'bird' ? .6 : 1.9) * u, w: .9 * u, h: (LOW.includes(o.kind) || o === 'bird' ? .6 : 1.9) * u });
    }
  }

  building(i) {
    const b = BUILDINGS[i], { k, t, ctx: c } = this;
    c.save();
    k.flat(circ(0, 2, 128, 11), this.season.w.fuyu > .5 ? '#cddbe5' : this.season.pal.hill3);
    c.save(); DRAW[b.id](k, t + i * 3, this.season, max(0, this.arrive[i])); c.restore();
    sign(k, -b.side * 134, t + i, b.role);
    c.restore();
  }

  // 半透明にする時は、いちど別の紙に描いてから重ねる（重なりが透けないように）
  ghost(d, fn) {
    const a = clamp((d - 1) / 1.6), c = this.ctx;
    if (a <= .01) return;
    if (!this.off2) { this.off2 = document.createElement('canvas'); this.offc = this.off2.getContext('2d'); }
    const o = this.off2, w = this.cv.width >> 1, h = this.cv.height >> 1, m = c.getTransform();
    if (o.width !== w || o.height !== h) { o.width = w; o.height = h; }
    const x = this.offc; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, h);
    x.setTransform(m.a / 2, 0, 0, m.d / 2, m.e / 2, m.f / 2);
    this.ctx = this.k.c = x; fn(); this.ctx = this.k.c = c;
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = a; c.drawImage(o, 0, 0, w * 2, h * 2); c.globalAlpha = 1;
  }

  ridge(color, y, amp, f, shift, wob) {
    const { ctx: c, W, H, k } = this, n = 26;
    const top = () => { for (let i = 0; i <= n; i++) { const x = W * i / n; c.lineTo(x, y - amp * (.5 + .5 * sin((x + shift) * f + wob)) - amp * .5 * sin((x + shift) * f * 2.3)); } };
    c.fillStyle = k.col(color); c.beginPath(); c.moveTo(0, H); top(); c.lineTo(W, H); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 1.2; c.beginPath(); top(); c.stroke();
  }

  road(camX, p, bottom) {
    const { ctx: c, S, W, z, k } = this, L = [], R = [];
    for (let i = 0; i < 64; i++) {
      const d = 1.6 * Math.pow(FAR / 1.6, i / 63), s = S * VIEW / d, y = this.y(d);
      if (y > bottom + 120) continue;
      const q = z + d, x = W / 2 + (this.path(q) - camX) * s, w = (.46 + .03 * sin(q * 5.1)) * s;
      L.push([x - w, y]); R.push([x + w * (1 + .05 * sin(q * 3.7)), y]);
    }
    const shape = (dx, dy, grow) => { c.beginPath(); L.forEach(([x, y]) => c.lineTo(x - grow * (y - this.hor) * .06 + dx, y + dy)); [...R].reverse().forEach(([x, y]) => c.lineTo(x + grow * (y - this.hor) * .06 + dx, y + dy)); c.closePath(); };
    k.fog = 0;
    shape(0, 2, 1); c.fillStyle = p.pathE; c.fill();
    shape(0, 0, 0); c.fillStyle = p.path; c.fill();
    // 飛び石
    for (let i = floor((z + 14) / .9); i * .9 - z > 1.8; i--) {
      const q = i * .9, d = q - z, s = S * VIEW / d, y = this.y(d); if (y > bottom) break;
      c.fillStyle = p.pathE; c.beginPath();
      c.ellipse(W / 2 + (this.path(q) + .16 * (i % 2 ? 1 : -1) - camX) * s, y, .13 * s, .13 * s * (this.base - this.hor) / (S * d) * 1.15, 0, 0, 7); c.fill();
    }
  }

  sky(camX) {
    const { ctx: c, k, W, H, t, dpr, season } = this, u = min(W, H * 1.2) / 700 + .25;
    const set = (x, y, s, r = 0) => { c.setTransform(dpr, 0, 0, dpr, 0, 0); c.translate(x, y); c.rotate(r); c.scale(s, s); };
    // 糸で吊った太陽と雲。紙芝居のように、かすかに揺れる
    const sx = W * (.2 + .02 * this.wide), sy = H * .15 + 26 * (1 - this.wide), a = sin(t * .7) * .03;
    c.strokeStyle = 'rgba(90,100,130,.28)'; c.lineWidth = 1; c.beginPath(); c.moveTo(sx, 0); c.lineTo(sx, sy); c.stroke();
    set(sx, sy, u * .8, a + t * .05);
    const ray = this.rays ||= (() => { const q = new Path2D(); for (let i = 0; i < 24; i++) { const r = i % 2 ? 46 : 60, A = i * PI / 12; q.lineTo(r * Math.cos(A), r * sin(A)); } q.closePath(); return q; })();
    k.cut(ray, season.pal.sun, 4);
    set(sx, sy, u * .8, a); k.cut(circ(0, 0, 38), '#fff3cf', 2);
    k.line(new Path2D('M-17-2Q-12 4-7-2M7-2Q12 4 17-2M-5 10Q0 15 5 10'), '#8a7a6a', 2.6);
    k.flat(circ(-20, 8, 5, 3), '#f7b99a'); k.flat(circ(20, 8, 5, 3), '#f7b99a');
    const cloud = this.cloud ||= new Path2D('M-70 20C-94 18-90-12-64-12C-62-42-18-50-6-26C10-48 52-36 48-8C80-12 88 20 62 20Z');
    [[.52, .09, .8, 6], [.86, .2, 1.1, 4], [.08, .27, .65, 8], [.66, .3, .5, 10]].forEach(([x, y, s, v], i) => {
      const span = W + 240, X = ((x * span + t * v - camX * 14 * s) % span + span) % span - 120, Y = y * H + sin(t * .6 + i * 2) * 5;
      c.setTransform(dpr, 0, 0, dpr, 0, 0); c.strokeStyle = 'rgba(90,100,130,.22)'; c.lineWidth = 1; c.beginPath(); c.moveTo(X, 0); c.lineTo(X, Y - 14 * s * u); c.stroke();
      set(X, Y, s * u, sin(t * .8 + i) * .03); k.cut(cloud, '#ffffff', 5);
    });
  }

  // 春は花びら、夏はしゃぼん玉、秋は落ち葉、冬は雪
  fall(p) {
    const { ctx: c, W, H, t, season: { w } } = this, n = min(34, round(W * H / 16000) + 8);
    const speed = w.haru * .045 + w.natsu * -.03 + w.aki * .05 + w.fuyu * .06;
    for (let i = 0; i < n; i++) {
      const f = this.fallers[i];
      const yy = (((f.y + t * speed * f.v) % 1) + 1) % 1, x = (((f.x + sin(t * .5 + f.p) * .035 - this.path(this.z) * .06) % 1) + 1) % 1 * W, y = yy * (H + 40) - 20, r = 3 + f.s * 3.4;
      const spin = t * (.8 + f.v) + f.p;
      c.save(); c.translate(x, y);
      if (w.natsu > .5) {
        c.globalAlpha = .75; c.strokeStyle = '#ffffff'; c.lineWidth = 1.6; c.beginPath(); c.arc(0, 0, r * 1.6, 0, 7); c.stroke();
        c.globalAlpha = .28; c.fillStyle = '#ffffff'; c.fill(); c.globalAlpha = .9; c.beginPath(); c.arc(-r * .5, -r * .5, r * .35, 0, 7); c.fill();
      } else if (w.fuyu > .5) { c.globalAlpha = .95; c.fillStyle = '#ffffff'; c.beginPath(); c.arc(0, 0, r * .85, 0, 7); c.fill(); }
      else {
        c.rotate(spin); c.scale(1, .35 + .65 * abs(sin(spin * 1.3)));
        c.fillStyle = i % 3 ? p.fall : p.leafB; c.beginPath(); c.moveTo(0, -r * 1.5); c.quadraticCurveTo(r * 1.5, 0, 0, r * 1.5); c.quadraticCurveTo(-r * 1.5, 0, 0, -r * 1.5); c.fill();
      }
      c.restore();
    }
  }

  hit(x, y) { for (let i = this.hits.length - 1; i >= 0; i--) { const h = this.hits[i]; if (x > h.x && x < h.x + h.w && y > h.y && y < h.y + h.h) return h; } return null; }
}

// 建物ひとつだけを小さなキャンバスに描く（道しるべ、一覧、建物の中の挿絵）
export function portrait(canvas, id, season, t = 1.2, pad = 1) {
  const w = canvas.clientWidth || canvas.width, h = canvas.clientHeight || canvas.height, dpr = min(devicePixelRatio || 1, 2);
  if (canvas.width !== round(w * dpr)) { canvas.width = round(w * dpr); canvas.height = round(h * dpr); }
  const c = canvas.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, canvas.width, canvas.height);
  const s = min(w / 290, h / 372) * pad * dpr;
  c.setTransform(s, 0, 0, s, w * dpr / 2, h * dpr - 8 * s);
  const k = new Paper(c); k.detail = s > .3 * dpr;
  DRAW[id](k, t, season, 99);
}
