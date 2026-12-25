import { KINDS } from './config.js';

// 地図。線と面のデータ（docs/map/、tools/map.py で作る）を自分のサイトから読み、画面で描く。
// よその配信元に取りに行かないので、どこを見ているかは誰にも伝わらない。
// 近づくほど細かいデータに替える：a＝全体で1枚、b＝町、c＝細い道と名前、h＝建物
const T = 4096, Z0 = 14, rad = Math.PI / 180, WORLD = T * 2 ** Z0;
const toX = lon => (lon + 180) / 360 * WORLD, toY = lat => (1 - Math.asinh(Math.tan(lat * rad)) / Math.PI) / 2 * WORLD;
const toLat = y => Math.atan(Math.sinh(Math.PI * (1 - 2 * y / WORLD))) / rad, toLon = x => x / WORLD * 360 - 180;
const EDGE = [toX(130.04), toY(33.74), toX(130.53), toY(33.41)], MAX = 18.5;
const scale = z => 2 ** (z - Z0) / 16; // 地図の1目盛り（約0.5m）が、画面で何点になるか

/* ---- データを読む ---- */
const ABC = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_', CODE = new Uint8Array(128); [...ABC].forEach((c, i) => { CODE[c.charCodeAt(0)] = i; });
const LINES = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor', 'service', 'path', 'rail', 'subway', 'stream', 'river']);
function read(s, close) { // tools/map.py の Pen と対になる
  const p = new Path2D(); let i = 0, x = 0, y = 0;
  const num = () => { let v = 0, m = 1, c; while ((c = CODE[s.charCodeAt(i++)]) > 31) { v += (c & 31) * m; m *= 32; } return v + c * m; }, step = () => { const v = num(); return v & 1 ? -(v + 1) / 2 : v / 2; };
  while (i < s.length) { const n = num(); x += step(); y += step(); const x0 = x, y0 = y; p.moveTo(x, y); for (let k = 1; k < n; k++) { x += step(); y += step(); p.lineTo(x, y); } if (close) p.closePath(); x = x0; y = y0; }
  return p;
}
const base = new URL('../map/', import.meta.url), got = new Map(); let index;
const fetchJson = async n => { const r = await fetch(new URL(n + '.json', base)); if (!r.ok) throw new Error('地図を読み込めませんでした。'); return r.json(); };
function piece(name, done) { // 一度読んだ所は、しばらく持っておく
  let e = got.get(name); if (e) { got.delete(name); got.set(name, e); if (!e.s && !e.busy && Date.now() > e.again) e.load(); return e; }
  e = { s: null, t: [] }; got.set(name, e); if (got.size > 90) got.delete(got.keys().next().value);
  e.load = () => { e.busy = true; return fetchJson(name).then(j => { e.s = Object.fromEntries(Object.entries(j.s).map(([k, v]) => [k, read(v, !LINES.has(k))])); e.t = j.t; done(); }, () => { e.again = Date.now() + 5000; setTimeout(done, 5200); }).finally(() => { e.busy = false; }); };
  e.load(); return e;
}
export const warmMap = () => { index ||= fetchJson('index').then(j => ({ o: j.o, b: new Set(j.b.map(String)), c: new Set(j.c.map(String)), h: new Set(j.h.map(String)) })).catch(e => { index = null; throw e; }); return index.then(() => piece('a', () => {})).catch(() => {}); };

/* ---- 色と太さ ---- */
const LAND = '#2b2a2c', FILL = { wood: '#253127', park: '#2b3a2c', farm: '#302f29', site: '#33302f', pitch: '#31402f', sand: '#4a4334', sea: '#152b36', water: '#1a3440', pier: '#37353a', house: '#3d3a3f' };
const mix = (z, ...p) => { let i = 0; while (i < p.length - 2 && z > p[i + 1][0]) i++; const [a, b] = [p[i], p[i + 1]], t = Math.max(0, Math.min(1, (z - a[0]) / (b[0] - a[0]))); return a[1] + (b[1] - a[1]) * t; };
const ROAD = [ // 名前, 色, 太さ（縮尺ごと）, 点線
  ['stream', '#1f4250', z => mix(z, [13, .8], [16, 2.5], [18, 6])], ['river', '#1f4250', z => mix(z, [10, .8], [14, 2.5])],
  ['path', '#6d6455', z => mix(z, [14, .5], [16, 1.2], [18, 3]), [4, 3]], ['subway', '#6f8f97', z => mix(z, [12, 1], [18, 2.5]), [6, 5]],
  ['service', '#45424a', z => mix(z, [14, .5], [16, 2], [18, 7])], ['minor', '#514d56', z => mix(z, [13, .5], [15, 1.8], [16, 3.6], [18, 13])],
  ['tertiary', '#66616b', z => mix(z, [12, .6], [14, 2], [16, 6], [18, 18])], ['secondary', '#7d7057', z => mix(z, [10, .7], [13, 1.8], [16, 8], [18, 22])],
  ['primary', '#94794c', z => mix(z, [10, 1], [13, 2.4], [16, 9], [18, 25])], ['trunk', '#a5824a', z => mix(z, [10, 1.2], [13, 2.8], [16, 10], [18, 27])],
  ['rail', '#a29da8', z => mix(z, [10, .8], [14, 1.4], [18, 3])], ['motorway', '#b8744d', z => mix(z, [10, 1.4], [13, 3], [16, 9], [18, 22])]];
const LABEL = { // 名前の大きさ、色、出し始める縮尺、優先の順
  city: [15, '#f4eddf', 9, 0, 13.4], ward: [14, '#d9cfbf', 11, 1, 14], station: [12.5, '#a9d3da', 11.6, 2], isle: [12, '#d9cfbf', 11, 3], ferry: [12, '#a9d3da', 14, 4], bigpark: [12, '#a9cba0', 12.6, 5], peak: [12, '#cdb98f', 12.4, 6],
  town: [12, '#b5aca2', 14.4, 7], park: [11.5, '#a9cba0', 15, 8], site: [11.5, '#c9b7a5', 15, 9], road: [11, '#d8c9a8', 15.3, 10] };
const FONT = '"Zen Kaku Gothic New","Hiragino Sans","Yu Gothic",sans-serif', color = k => (KINDS.find(x => x[0] === k) || KINDS.at(-1))[1];

let kept = null; // 前に見ていた所。部屋を移っても、続きから見られる
/* onpick：地図をさわった所、onspot：スポットをさわった時、onlocate：現在地のボタン */
// 「行きたい」の印。ピンの右上に小さな星を付ける
function star(P) { P.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 2.9 : 6.6; P.lineTo(7 + Math.cos(a) * r, -21 + Math.sin(a) * r); } P.closePath(); P.fillStyle = '#ffd766'; P.fill(); P.strokeStyle = '#141318'; P.lineWidth = 1.2; P.stroke(); }
export function drawMap(host, spots, { onpick, onspot, onlocate, at } = {}) {
  host.className = 'map';
  host.innerHTML = `<div class="view" tabindex="0" role="application" aria-label="写真スポットの地図。矢印キーで動かし、プラスとマイナスで大きさを変えます"><canvas class="ground"></canvas><canvas class="top"></canvas></div>
    <div class="zoom"><button type="button" data-in aria-label="近づく">+</button><button type="button" data-out aria-label="遠ざかる">−</button></div>${onlocate ? '<button type="button" class="locate" aria-label="いまいる所へ"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="6"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/></svg></button>' : ''}
    <p class="src">© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors</p>`;
  const box = host.querySelector('.view'), [g, top] = box.children, G = g.getContext('2d'), P = top.getContext('2d');
  let w = 0, h = 0, dpr = 1, cam, drawn = null, tiles = null, me = null, mark = null, on = null, groups = [], late = 0, asked = 0, flying = 0;
  const fit = () => Math.log2(Math.max(w / (EDGE[2] - EDGE[0]), h / (EDGE[3] - EDGE[1])) * 16) + Z0;
  const hold = () => { cam.z = Math.max(fit(), Math.min(MAX, cam.z)); const k = scale(cam.z), a = w / 2 / k, b = h / 2 / k; cam.x = Math.max(EDGE[0] + a, Math.min(EDGE[2] - a, cam.x)); cam.y = Math.max(EDGE[1] + b, Math.min(EDGE[3] - b, cam.y)); if (!at) kept = { ...cam }; };
  const M = 1.5; // 見える所より広く描いておき、動かす間は絵をずらすだけにする
  warmMap(); index?.then(i => { tiles = i; ground(); }).catch(() => {});

  function ground() { // 地面を描く
    if (!w || !tiles) return; const k = scale(cam.z), W = w * M, H = h * M, x0 = cam.x - W / 2 / k, y0 = cam.y - H / 2 / k, s = k * dpr, z = cam.z, again = () => { clearTimeout(late); late = setTimeout(ground, 40); };
    const level = z >= 14.1 ? 'c' : z >= 12.2 ? 'b' : 'a', list = (l, step) => { const o = []; for (let x = Math.floor(x0 / T / step) * step; x * T < x0 + W / k; x += step) for (let y = Math.floor(y0 / T / step) * step; y * T < y0 + H / k; y += step) if (tiles[l].has(x + ',' + y)) o.push({ x: x * T, y: y * T, size: step * T, u: step, e: piece(l + x + '-' + y, again) }); return o; };
    const all = { x: tiles.o[0], y: tiles.o[1], size: 0, u: 32, e: piece('a', again) }, near = level === 'a' ? [] : list(level, level === 'c' ? 1 : 4), miss = near.some(t => !t.e.s);
    const mid = level === 'c' && miss ? list('b', 4) : [], houses = z >= 14.9 ? list('h', 1) : [], pads = !near.length || miss ? [[all], mid.filter(t => t.e.s), near.filter(t => t.e.s)] : [near];
    G.setTransform(1, 0, 0, 1, 0, 0); G.fillStyle = LAND; G.fillRect(0, 0, g.width, g.height); G.lineCap = G.lineJoin = 'round';
    const at2 = t => G.setTransform(s * t.u, 0, 0, s * t.u, (t.x - x0) * s, (t.y - y0) * s);
    for (const set of pads) {
      const L = set.filter(t => t.e.s); if (set !== pads[0]) for (const t of L) { at2(t); G.fillStyle = LAND; G.fillRect(0, 0, t.size / t.u, t.size / t.u); }
      const area = k => { G.fillStyle = FILL[k]; for (const t of L) if (t.e.s[k]) { at2(t); G.fill(t.e.s[k]); } };
      ['wood', 'farm', 'park', 'site', 'pitch', 'sand', 'sea', 'water', 'pier'].forEach(area);
      if (set === pads.at(-1)) { G.globalAlpha = mix(z, [14.9, 0], [15.4, 1]); G.fillStyle = FILL.house; for (const t of houses) if (t.e.s?.house) { at2(t); G.fill(t.e.s.house); } G.globalAlpha = 1; }
      for (const [k, c, wide, dash] of ROAD) { if (k === 'river' && level === 'c') continue; const px = wide(z); G.strokeStyle = c; for (const t of L) if (t.e.s[k]) { at2(t); const q = 1 / (t.u * scale(z)); G.lineWidth = px * q; G.setLineDash(dash && z > 14 ? dash.map(d => d * q) : []); G.lineCap = dash ? 'butt' : 'round'; G.stroke(t.e.s[k]); } G.setLineDash([]); }
    }
    // 名前。大事な順に置き、重なるものは出さない
    const texts = [], put = [], seen = new Set(); for (const t of near.some(t => t.e.s) ? near : [...mid, all]) for (const [k, x, y, n, r] of t.e.t || []) { const L = LABEL[k]; if (z >= L[2] && (!L[4] || z < L[4])) texts.push([L[3], (t.x + x * t.u - x0) * k0(), (t.y + y * t.u - y0) * k0(), n, L, r, k]); }
    function k0() { return k; }
    texts.sort((a, b) => a[0] - b[0]); G.setTransform(dpr, 0, 0, dpr, 0, 0); G.textAlign = 'center'; G.textBaseline = 'middle'; G.lineJoin = 'round';
    for (const [, x, y, n, L, r, kind] of texts) {
      if (x < 0 || y < 0 || x > W || y > H || (kind === 'station' || kind === 'road' || kind === 'ferry') && seen.has(kind + n + Math.round(x / 160) + Math.round(y / 160))) continue;
      const big = z > 16 ? 1.1 : 1, tw = n.length * L[0] * big, a = r ? r * rad : 0, bw = Math.abs(Math.cos(a)) * tw + Math.abs(Math.sin(a)) * L[0] + 8, bh = Math.abs(Math.sin(a)) * tw + Math.abs(Math.cos(a)) * L[0] + 8, dy = kind === 'station' || kind === 'peak' || kind === 'ferry' ? -11 : 0, b = [x - bw / 2, y + dy - bh / 2, x + bw / 2, y + dy + bh / 2];
      if (put.some(o => o[0] < b[2] && o[2] > b[0] && o[1] < b[3] && o[3] > b[1])) continue; put.push(b); seen.add(kind + n + Math.round(x / 160) + Math.round(y / 160));
      G.save(); G.translate(x, y); if (dy) { G.fillStyle = L[1]; G.beginPath(); kind === 'peak' ? (G.moveTo(0, -4), G.lineTo(4, 3), G.lineTo(-4, 3)) : G.rect(-3, -3, 6, 6); G.fill(); G.translate(0, dy); }
      if (a) G.rotate(a); G.font = `700 ${L[0] * big}px ${FONT}`; G.lineWidth = 3; G.strokeStyle = 'rgba(20,19,24,.85)'; G.strokeText(n, 0, 0); G.fillStyle = L[1]; G.fillText(n, 0, 0); G.restore();
    }
    drawn = { ...cam }; g.style.transform = ''; pins();
  }
  function group() { // 近すぎるスポットは、数字の丸にまとめる。さわると、分かれる所まで近づく
    const z = Math.round(cam.z * 2) / 2, cell = 38 / scale(z), l = [], box = new Map(); // box: 升目ごとの丸。となりの升だけを見るので、数が増えても軽い
    for (const s of spots) {
      const x = toX(s.lon), y = toY(s.lat), cx = Math.floor(x / cell), cy = Math.floor(y / cell); let e = null;
      if (z < 16 && s !== on) for (let i = cx - 1; i <= cx + 1; i++) for (let j = cy - 1; j <= cy + 1; j++) for (const o of box.get(i + ',' + j) || []) if ((!e || o.n < e.n) && Math.hypot(o.x - x, o.y - y) < cell) e = o;
      if (e) { e.l.push(s); continue; } e = { x, y, l: [s], n: l.length }; l.push(e); if (s === on) continue;
      const k = cx + ',' + cy; box.has(k) ? box.get(k).push(e) : box.set(k, [e]);
    }
    groups = l; groups.z = z;
  }
  function pins() { // スポットと現在地。動かす間も、毎回描き直す
    if (groups.z !== Math.round(cam.z * 2) / 2) group();
    const k = scale(cam.z), X = x => (x - cam.x) * k + w / 2, Y = y => (y - cam.y) * k + h / 2; P.setTransform(dpr, 0, 0, dpr, 0, 0); P.clearRect(0, 0, w, h); P.textAlign = 'center'; P.textBaseline = 'middle'; const put = [];
    for (const e of [...groups].sort((a, b) => a.y - b.y || 0).sort((a, b) => (a.l[0] === on) - (b.l[0] === on))) {
      const x = e.px = X(e.x), y = e.py = Y(e.y); if (x < -30 || y < -30 || x > w + 30 || y > h + 40) continue; const s = e.l[0], n = e.l.length;
      if (n > 1) { const r = 12 + Math.min(8, n / 3); P.beginPath(); P.arc(x, y, r, 0, 7); P.fillStyle = 'rgba(20,19,24,.9)'; P.fill(); P.lineWidth = 2; let a = -Math.PI / 2; for (const [kd, c] of KINDS) { const q = e.l.filter(o => (o.kind || '') === kd).length / n; if (!q) continue; P.strokeStyle = c; P.beginPath(); P.arc(x, y, r, a, a += q * 2 * Math.PI); P.stroke(); } P.fillStyle = '#f4eddf'; P.font = `700 13px ${FONT}`; P.fillText(n, x, y + .5); continue; }
      const q = s === on ? 1.45 : 1; P.save(); P.translate(x, y); P.scale(q, q); P.beginPath(); P.moveTo(0, 0); P.bezierCurveTo(-3, -6, -8, -8, -8, -14); P.arc(0, -14, 8, Math.PI, 0); P.bezierCurveTo(8, -8, 3, -6, 0, 0); P.fillStyle = color(s.kind); P.fill(); P.strokeStyle = '#141318'; P.lineWidth = 1.5; P.stroke(); P.beginPath(); P.arc(0, -14, 3, 0, 7); P.fillStyle = '#141318'; P.fill(); if (s.want) star(P); P.restore();
      const tw = s.name.length * 6.2 + 4, t = [x - tw, y + 2, x + tw, y + 18], over = put.some(o => o[0] < t[2] && o[2] > t[0] && o[1] < t[3] && o[3] > t[1]);
      if (s === on || cam.z >= 15 && !over) { put.push(t); P.font = `700 12px ${FONT}`; P.lineWidth = 3.5; P.lineJoin = 'round'; P.strokeStyle = '#141318'; P.strokeText(s.name, x, y + 10); P.fillStyle = color(s.kind); P.fillText(s.name, x, y + 10); }
    }
    if (mark) { const x = X(mark[0]), y = Y(mark[1]); P.lineWidth = 3; P.strokeStyle = '#fff'; P.beginPath(); P.arc(x, y, 9, 0, 7); P.stroke(); P.fillStyle = '#d2553a'; P.beginPath(); P.arc(x, y, 7, 0, 7); P.fill(); }
    if (me) { const x = X(me[0]), y = Y(me[1]), r = Math.min(400, me[2] * k); if (r > 12) { P.fillStyle = 'rgba(120,190,230,.14)'; P.beginPath(); P.arc(x, y, r, 0, 7); P.fill(); } P.fillStyle = '#4aa3df'; P.strokeStyle = '#fff'; P.lineWidth = 3; P.beginPath(); P.arc(x, y, 7.5, 0, 7); P.fill(); P.stroke(); }
  }
  function move() { // 指に付いてくる間は、描いてある絵をずらすだけ
    hold(); if (!asked) asked = requestAnimationFrame(() => {
      asked = 0; if (!drawn) return; const q = 2 ** (cam.z - drawn.z), k = scale(cam.z), dx = (drawn.x - cam.x) * k, dy = (drawn.y - cam.y) * k; g.style.transform = `translate(${dx}px,${dy}px) scale(${q})`; pins();
      clearTimeout(late); if (Math.abs(dx) + (1 - q) * w * M / 2 > w * (M - 1) / 2 - 8 || Math.abs(dy) + (1 - q) * h * M / 2 > h * (M - 1) / 2 - 8 || q > 1.9) ground(); else late = setTimeout(ground, 110);
    });
  }
  function fly(x, y, z) {
    cancelAnimationFrame(flying); if (!w) { cam = { x, y, z }; return; } const a = { ...cam }, t0 = performance.now(), far = Math.hypot(x - a.x, y - a.y) * scale(Math.max(z, a.z)) > w * 6, ms = matchMedia('(prefers-reduced-motion:reduce)').matches || far ? 0 : 320;
    const go = t => { const p = ms ? Math.min(1, (t - t0) / ms) : 1, e = 1 - (1 - p) ** 3; cam = { x: a.x + (x - a.x) * e, y: a.y + (y - a.y) * e, z: a.z + (z - a.z) * e }; if (p < 1) { move(); flying = requestAnimationFrame(go); } else { hold(); ground(); } }; go(t0);
  }
  const zoomAt = (px, py, z) => { const k = scale(cam.z), x = cam.x + (px - w / 2) / k, y = cam.y + (py - h / 2) / k; z = Math.max(fit(), Math.min(MAX, z)); const n = scale(z); return [x - (px - w / 2) / n, y - (py - h / 2) / n, z]; };
  const jump = (px, py, d) => fly(...zoomAt(px, py, cam.z + d));

  /* ---- 指 ---- */
  const fingers = new Map(); let far = 0, tap = 0, tapT, v = [0, 0], t1 = 0; const spot = e => { const r = box.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  box.addEventListener('pointerdown', e => { if (e.button) return; cancelAnimationFrame(flying); fingers.set(e.pointerId, spot(e)); box.setPointerCapture(e.pointerId); if (fingers.size === 1) { far = 0; v = [0, 0]; t1 = e.timeStamp; } else far = 99; });
  box.addEventListener('pointermove', e => {
    const p = fingers.get(e.pointerId); if (!p) return; const n = spot(e), k = scale(cam.z), two = [...fingers.values()], span = l => Math.hypot(l[0][0] - l[1][0], l[0][1] - l[1][1]);
    if (two.length === 1) { const dx = n[0] - p[0], dy = n[1] - p[1], dt = Math.max(4, e.timeStamp - t1); far += Math.hypot(dx, dy); t1 = e.timeStamp; v = [v[0] * .6 + dx / dt * .4, v[1] * .6 + dy / dt * .4]; fingers.set(e.pointerId, n); if (far > 6) { cam.x -= dx / k; cam.y -= dy / k; move(); } return; }
    if (two.length > 2) return; const was = span(two), c = [(two[0][0] + two[1][0]) / 2, (two[0][1] + two[1][1]) / 2]; fingers.set(e.pointerId, n); const l = [...fingers.values()], d = [(l[0][0] + l[1][0]) / 2, (l[0][1] + l[1][1]) / 2]; cam.x -= (d[0] - c[0]) / k; cam.y -= (d[1] - c[1]) / k; const q = zoomAt(...d, cam.z + Math.log2(Math.max(20, span(l)) / Math.max(20, was))); [cam.x, cam.y, cam.z] = q; move();
  });
  const up = e => {
    if (!fingers.delete(e.pointerId) || fingers.size) return; const p = spot(e);
    if (e.type === 'pointerup' && far <= 6) { if (tap && e.timeStamp - tap < 300) { clearTimeout(tapT); tap = 0; return jump(...p, 1.4); } tap = e.timeStamp; tapT = setTimeout(() => { tap = 0; hit(p); }, onpick ? 290 : 0); return; }
    if (far < 90 && e.timeStamp - t1 > 80 || Math.hypot(...v) < .25 || far >= 99 && e.type !== 'pointerup') return;
    let last = performance.now(); const slide = t => { const dt = Math.min(40, t - last); last = t; const k = scale(cam.z); cam.x -= v[0] * dt / k; cam.y -= v[1] * dt / k; const f = .994 ** dt; v = [v[0] * f, v[1] * f]; move(); if (Math.hypot(...v) > .03) flying = requestAnimationFrame(slide); }; flying = requestAnimationFrame(slide);
  };
  box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
  function hit([x, y]) {
    let best = null, d = 30; for (const e of groups) { const c = Math.hypot(e.px - x, (e.l.length > 1 ? e.py : e.py - 14) - y); if (c < d) { d = c; best = e; } }
    if (best?.l.length > 1) { const xs = best.l.map(s => toX(s.lon)), ys = best.l.map(s => toY(s.lat)), a = Math.min(...xs), b = Math.max(...xs), c = Math.min(...ys), f = Math.max(...ys); return fly((a + b) / 2, (c + f) / 2, Math.max(cam.z + 1, Math.min(16.5, Math.log2(Math.min((w - 90) / (b - a + 1), (h - 110) / (f - c + 1)) * 16) + Z0))); }
    if (best && onspot) { choose(best.l[0]); return onspot(best.l[0]); }
    const k = scale(cam.z); onpick?.(toLat(cam.y + (y - h / 2) / k), toLon(cam.x + (x - w / 2) / k));
  }
  function choose(s) { on = s; group(); pins(); }
  box.addEventListener('wheel', e => { e.preventDefault(); cancelAnimationFrame(flying); [cam.x, cam.y, cam.z] = zoomAt(...spot(e), cam.z - e.deltaY * (e.ctrlKey ? .012 : e.deltaMode ? .05 : .0025)); move(); }, { passive: false });
  box.addEventListener('gesturestart', e => e.preventDefault());
  box.addEventListener('keydown', e => { const d = { ArrowLeft: [-80, 0], ArrowRight: [80, 0], ArrowUp: [0, -80], ArrowDown: [0, 80] }[e.key], k = scale(cam.z); if (d) { e.preventDefault(); fly(cam.x + d[0] / k, cam.y + d[1] / k, cam.z); } else if (e.key === '+' || e.key === ';' || e.key === '-') { e.preventDefault(); jump(w / 2, h / 2, e.key === '-' ? -1 : 1); } });
  host.querySelector('[data-in]').onclick = () => jump(w / 2, h / 2, 1); host.querySelector('[data-out]').onclick = () => jump(w / 2, h / 2, -1); if (onlocate) host.querySelector('.locate').onclick = e => onlocate(e.currentTarget);

  cam = at ? { x: toX(at[1]), y: toY(at[0]), z: 15.5 } : kept ? { ...kept } : { x: toX(130.36), y: toY(33.59), z: 11.4 };
  new ResizeObserver(() => { if (!box.clientWidth || box.clientWidth === w && box.clientHeight === h) return; w = box.clientWidth; h = box.clientHeight; dpr = Math.min(2, devicePixelRatio || 1); g.width = Math.round(w * M * dpr); g.height = Math.round(h * M * dpr); g.style.width = w * M + 'px'; g.style.height = h * M + 'px'; g.style.left = -w * (M - 1) / 2 + 'px'; g.style.top = -h * (M - 1) / 2 + 'px'; top.width = Math.round(w * dpr); top.height = Math.round(h * dpr); hold(); ground(); pins(); }).observe(box);
  document.fonts?.ready.then(() => { if (drawn) ground(); });
  return {
    mark(lat, lon, show) { mark = [toX(lon), toY(lat)]; if (show) fly(...mark, Math.max(cam.z, 15.5)); else pins(); },
    me(lat, lon, wide = 0, show) { me = [toX(lon), toY(lat), wide * 2 ** Z0 * T / 40075017 / Math.cos(lat * rad)]; mark = null; if (show) fly(me[0], me[1], Math.max(cam.z, 15)); else pins(); },
    unmark() { mark = null; pins(); },
    show(s) { choose(s); fly(toX(s.lon), toY(s.lat), Math.max(cam.z, 15.5)); },
    list(l) { spots = l; if (!l.includes(on)) on = null; group(); pins(); },
  };
}
