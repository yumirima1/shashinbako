import { CONFIG, BUILDINGS, RECENT } from './config.js';
import { ROOMS, setupRooms, addRecent } from './rooms.js';
import { guide, howto, isNew } from './guide.js';
import { warmMap } from './map.js';
import { store } from './store.js';
import * as recent from './recent.js';
import * as tilt from './tilt.js';
import * as moment from './moment.js';
import { cast, WAY, sunLine } from './dice.js';
import { load } from './photo.js';
import { run, src, toast } from './ui.js';
import { daysLeft } from './time.js';

// ほかのサイトの中に埋め込まれた時は動かさない（だまして押させる手口を防ぐ）
if (!CONFIG.preview && self !== top) { document.body.replaceChildren(); throw new Error('埋め込みでは開けません'); }

const $ = id => document.getElementById(id), all = q => [...document.querySelectorAll(q)], wait = ms => new Promise(r => setTimeout(r, ms));
const memo = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* 保存できない端末では覚えないだけ */ } } };
// いつも街を出す。管理棟の設定でタイルを選んだ端末と、立体を描けない端末だけ、一覧にする
let tiles = memo.get('shashinbako.view') === 'tiles', view = null, aim = -1;
let spot0 = (w => CONFIG.rememberPlace && w !== null && w >= 0 && w <= 5 ? +w : 1)(memo.get('shashinbako.place'));
// 看板の書体。間に合わない時は端末の書体で街を出し、後から書き直す
let inked = false; const lettered = Promise.all(['40px "Zen Antique"', '700 40px "Zen Kaku Gothic New"'].map(f => document.fonts.load(f, '灯台'))).catch(() => {}).then(() => { inked = true; });
const quick = matchMedia('(prefers-reduced-motion:reduce)');

/* ---- 名前の並びと一覧 ---- */
$('modes').innerHTML = BUILDINGS.map((b, i) => `<button data-i="${i}">${b.role}</button>`).join('');
$('list').innerHTML = BUILDINGS.map((b, i) => `<button data-open="${i}" style="--c:${b.color}"><img loading="lazy" src="img/${b.id}.webp" alt=""><b>${b.role}</b><span>${b.line}</span></button>`).join('');

/* ---- 部屋 ---- */
let opener, seq = 0;
const info = id => BUILDINGS.find(b => b.id === id) || RECENT;
async function go(id, page, data) {
  const b = info(id), d = $('room'), n = ++seq, box = document.createElement('div'), y = d.dataset.at === id + (page || '') ? d.scrollTop : 0;
  await run(null, () => ROOMS[id](box, page, data));
  if (n !== seq) return; // 途中で別の部屋へ移った
  if (d.dataset.id !== id) hero(id);
  d.style.setProperty('--c', b.color); d.dataset.id = id; const t = box.dataset.title; $('room-role').textContent = t || b.role; $('room-name').textContent = b.name; $('room-name').hidden = !t && b.name === b.role; $('room').classList.toggle('sub-page', !!t);
  $('room-body').replaceChildren(box); d.scrollTop = y; d.dataset.at = id + (page || '');
}
// 部屋の頭に置く写真。いま撮った1枚か、用意した絵
function hero(id, shot) { const h = $('hero'); h.replaceChildren(); $('room').classList.toggle('nohero', id === 'recent'); if (id === 'recent') return; if (!shot) { shot = new Image(); shot.src = `img/${id}.webp`; shot.alt = ''; } h.append(shot); }
async function enter(id, shot) {
  const d = $('room'); if (d.open) return;
  opener = document.activeElement; $('room-body').replaceChildren(); d.dataset.id = ''; d.dataset.at = '';
  const b = info(id); d.style.setProperty('--c', b.color); $('room-role').textContent = b.role; $('room-name').textContent = b.name; $('room-name').hidden = b.name === b.role;
  hero(id, shot); d.dataset.id = id; d.classList.toggle('whole', !!shot); d.classList.remove('leave'); d.showModal(); d.scrollTop = 0;
  const filled = ready.then(() => go(id));
  if (shot) { await wait(quick.matches ? 60 : 620); d.classList.remove('whole'); }
  await filled;
}
async function leave() {
  const d = $('room'); if (d.classList.contains('leave')) return;
  d.classList.add('leave'); if (view) { view.zoomTo = 0; wake(); }
  await wait(quick.matches ? 0 : 320); document.body.append($('toast')); d.close(); d.classList.remove('leave'); $('hero').replaceChildren(); opener?.focus?.({ preventScroll: true });
}
$('room').addEventListener('cancel', e => { if (e.target === $('room')) { e.preventDefault(); leave(); } });
$('room-back').onclick = leave;
$('help').onclick = () => run(null, async () => { if (await howto() === 'guide') await showGuide(); });

/* ---- データの変化を、街に映す ---- */
let live = {}, got = null;
async function changed() {
  const [shared, contests, me, mine, odai] = await Promise.all([store.shared(), store.contests(), store.me(), recent.all(), store.theme()]);
  got = { shared, contests, mine, odai, pins: me ? await store.pins() : [] }; await paint();
}
// 取ってあるデータで街を描き直す。街が後からできた時も、もう一度は聞きに行かない
async function paint() {
  if (!got) return; const { shared, contests, mine, odai, pins } = got, cut = async p => { const b = await createImageBitmap(await load(p.thumb)), s = Math.min(b.width, b.height); return createImageBitmap(b, (b.width - s) / 2, (b.height - s) / 2, s, s, { resizeWidth: 192, resizeHeight: 192 }); };
  live = { shared: shared.length, days: contests.filter(c => !c.over).slice(0, 3).map(c => daysLeft(c.end)), pins: view ? await Promise.all(pins.slice(0, 10).map(cut)) : [] };
  $('recent-face').innerHTML = mine[0] ? `<img src="${src(mine[0].thumb)}" alt="">` : '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 16l5-5 4 4 3-3 6 5"/></svg>';
  BUILDINGS.find(b => b.id === 'share').line = `今週のお題「${odai.words}」`; aim = -1; mark(); view?.look.town.setLive(live); wake();
}
function setView(v) { tiles = v; memo.set('shashinbako.view', v ? 'tiles' : 'town'); setMode(); if (!v && !view) boot().then(() => ready).then(paint); }
setupRooms({ go, changed, setView, isTiles: () => tiles, took: () => took, help: at => run(null, async () => { if (await howto(at) === 'guide') await showGuide(); }), motion: { on: tilt.moves, set: tilt.set } });
const ready = store.start().then(changed).catch(e => console.error(e));
async function showGuide() {
  const v = await guide(!CONFIG.preview && !!await store.me());
  if (v === 'join' || v === 'back') { if (CONFIG.preview) await store.logout(); if (!$('room').open) await enter('office'); await go('office', 'login', { mode: v }); }
}
if (isNew() && location.hash !== '#junbi') ready.then(async () => { if (CONFIG.preview || !await store.me()) { for (let n = 0; n < 40 && !up && !tiles; n++) await wait(250); if (!document.querySelector('dialog[open]')) await showGuide(); } }).catch(() => {});
ready.then(() => setTimeout(warmMap, 4000)); // 灯台を開く前に、地図の全体を取っておく

/* ---- ファインダー ---- */
const reach = () => { const f = $('finder').getBoundingClientRect(), wide = innerHeight < 521; return wide ? [44, 30, innerWidth - f.right] : [f.top + 38, innerHeight - f.bottom + 44, 0]; }; // 写る範囲から、上の説明と下の倍率の分を引く
function magnify(z, now) { if (!view) return; view.magTo = Math.max(.5, Math.min(10, z)); if (now || quick.matches) { view.mag = view.magTo; view.magV = 0; } const n = [.5, 1, 2, 5, 10].findLast(v => view.magTo >= v * .72) || .5; all('#zoom button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.z === n)); caption(); wake(); }
function caption() { const b = BUILDINGS[aim]; if (!b) return; const z = view ? view.magTo : 1; $('cap-name').textContent = b.name; $('cap-line').textContent = z >= 7.2 ? b.close[1] : z >= 3.6 ? b.close[0] : b.line; }
$('zoom').onclick = e => { const b = e.target.closest('[data-z]'); if (b) magnify(+b.dataset.z); };
function look(i, now) { // その物の方を向く
  if (!view) { spot0 = Math.max(0, Math.min(5, i)); cover(); mark(); return; }
  view.to = Math.max(0, Math.min(5, i)); if (now || quick.matches) { view.at = view.to; view.vel = 0; } mark(); memo.set('shashinbako.place', view.to); wake();
}
function mark() {
  const i = view ? Math.round(view.to) : tiles ? -1 : spot0; if (i === aim) return; aim = i; const b = BUILDINGS[i]; if (!b) return;
  all('#modes button').forEach((x, n) => n === i ? x.setAttribute('aria-current', 'true') : x.removeAttribute('aria-current'));
  $('modes').style.setProperty('--i', i); caption(); $('shutter').setAttribute('aria-label', `${b.name}を撮って、${b.role}を開く`);
  const s = $('modes').children[i]; $('modes').scrollTo({ left: s.offsetLeft - ($('modes').clientWidth - s.offsetWidth) / 2, behavior: quick.matches ? 'auto' : 'smooth' });
}
let busy = false;
async function shoot(i = view ? view.to : spot0) {
  if (busy || document.querySelector('dialog[open]')) return;
  if (!view || !up) { const id = BUILDINGS[i].id; return id === 'dice' ? roll(true) : enter(id); } // 街の用意ができる前でも、機能は使える
  busy = true;
  try {
    const ask = tilt.askOnce(); // 許可を聞く窓は、指で押した直後でないと開けない
    if (i !== view.to) { look(i); for (let n = 0; n < 60 && Math.abs(view.at - i) > .04; n++) await wait(33); }
    await ask;
    $('blades').classList.add('shut'); await wait(110); const isDice = BUILDINGS[i].id === 'dice'; if (isDice) magnify(1, true);
    if (isDice || view.magTo === 1) view.zoom = view.zoomTo = 1; // 倍率を変えている時は、見えているままを撮る
    view.at = i; view.vel = 0; view.sway = [0, 0]; view.lift = BUILDINGS[i].id === 'dice' && innerHeight < 701 && innerHeight > 520 ? innerHeight * .19 : 0; // 低い画面では、サイコロを紙の上に出す
    const id = BUILDINGS[i].id;
    if (id === 'dice') { document.body.classList.add('rolling'); view.draw(); await wait(60); $('blades').classList.remove('shut'); wake(); await roll(true); return; }
    const pic = view.shot(1400); if (view.magTo > 2) pic.style.objectPosition = '50% 33%'; await enterSoon(id, pic);
  } finally { busy = false; }
}
async function enterSoon(id, pic) { const p = enter(id, pic); await wait(50); $('blades').classList.remove('shut'); await p; }
async function roll(first) {
  const d = $('dice'), r = cast(); $('dice-out').textContent = first ? '' : 'ころころ…'; $('dice-theme').textContent = ''; $('dice-sun').textContent = sunLine(); d.classList.remove('done');
  if (first) { opener = document.activeElement; d.showModal(); }
  $('dice-roll').disabled = true; wake(); await (view ? view.roll(r.way, quick.matches) : wait(0));
  $('dice-out').textContent = WAY[r.way]; $('dice-theme').textContent = `お題：${r.theme}`; d.classList.add('done'); $('dice-roll').disabled = false;
}
function endDice() { $('dice').close(); document.body.classList.remove('rolling'); if (view) view.zoomTo = 0; wake(); opener?.focus?.({ preventScroll: true }); }
$('dice-roll').onclick = () => roll(); $('dice-close').onclick = endDice; $('dice').addEventListener('cancel', e => { e.preventDefault(); endDice(); }); $('dice').onclick = e => { if (e.target === $('dice') && $('dice').classList.contains('done')) endDice(); };
$('shutter').onclick = () => shoot();
$('modes').onclick = e => { const b = e.target.closest('[data-i]'); if (b) look(+b.dataset.i); };
$('list').onclick = e => { const b = e.target.closest('[data-open]'); if (!b) return; const id = BUILDINGS[b.dataset.open].id; id === 'dice' ? roll(true) : enter(id); };
$('recent').onclick = () => enter('recent');
$('camera').onchange = e => { const i = e.target, f = [...i.files]; if (f.length) run(null, async () => { try { await addRecent(f); } finally { i.value = ''; } await changed(); await enter('recent'); }); };

// 指で左右に見わたす。物をさわると、それを撮る
let drag = null, pinch = null;
const stage = $('stage');
stage.addEventListener('pointerdown', e => { if (!view || busy) return; if (drag) { if (e.pointerType === 'touch' && !pinch) { pinch = { id: e.pointerId, x: e.clientX, y: e.clientY, mag: view.mag }; pinch.from = Math.hypot(drag.lx - pinch.x, drag.y - pinch.y) || 1; drag.far = 99; drag.v = 0; drag.py = drag.y; } return; } drag = { id: e.pointerId, x: e.clientX, y: e.clientY, at: view.at, t: performance.now(), far: 0, lx: e.clientX, v: 0 }; stage.setPointerCapture(e.pointerId); wake(); });
stage.addEventListener('pointermove', e => {
  if (!view) return;
  if (!drag) { if (e.pointerType === 'mouse' && tilt.moves()) { view.swayTo = [e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1]; wake(); } return; }
  if (pinch) { // 2本の指で広げると、近づく
    if (e.pointerId === pinch.id) { pinch.x = e.clientX; pinch.y = e.clientY; } else if (e.pointerId === drag.id) { drag.lx = e.clientX; drag.py = e.clientY; } else return;
    magnify(pinch.mag * Math.hypot(drag.lx - pinch.x, drag.py - pinch.y) / pinch.from, true); return;
  }
  if (e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.far = Math.max(drag.far, Math.hypot(dx, dy)); drag.v = drag.v * .6 + (e.clientX - drag.lx) * .4; drag.lx = e.clientX;
  if (drag.far > 8) { const n = drag.at - dx / Math.min(innerWidth, 620) * 1.05; view.at = n < 0 ? n * .3 : n > 5 ? 5 + (n - 5) * .3 : n; view.to = Math.max(0, Math.min(5, Math.round(view.at))); mark(); if (tilt.moves() && !tilt.usesTilt()) view.swayTo = [Math.max(-1, Math.min(1, -dx / 260)), Math.max(-1, Math.min(1, dy / 260))]; }
});
const lift = e => {
  if (pinch && drag && (e.pointerId === pinch.id || e.pointerId === drag.id)) { pinch = null; drag = null; look(view.to); return; }
  if (!drag || e.pointerId !== drag.id) return; const g = drag; drag = null; if (!tilt.usesTilt() && e.pointerType !== 'mouse') view.swayTo = [0, 0];
  if (g.far <= 8 && e.type === 'pointerup') { const r = stage.getBoundingClientRect(), i = view.hit(e.clientX - r.x, e.clientY - r.y); if (i >= 0) shoot(i); return; }
  const flick = Math.abs(g.v) > 5 ? -Math.sign(g.v) : 0, base = Math.round(g.at); view.vel = -g.v / innerWidth * 30;
  look(flick ? (Math.abs(view.at - base) > .5 ? Math.round(view.at) : base + flick) : Math.round(view.at)); if (quick.matches) view.at = view.to;
};
stage.addEventListener('pointerup', lift); stage.addEventListener('pointercancel', lift);
addEventListener('keydown', e => { if (!view || tiles || document.querySelector('dialog[open]')) return; const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); look(view.to + d); } });

/* ---- 街の様子 ---- */
let pickNow = null; // 見本で選んだ様子
function dress() {
  const m = { ...moment.now(), ...pickNow }; $('now').textContent = `${moment.NAMES.time[m.time]}・${moment.NAMES.sky[m.sky]}`;
  if (view && JSON.stringify(m) !== JSON.stringify(view.look.now)) view.look.set(m); wake(); return m;
}
if (CONFIG.preview) {
  const box = $('try'), draw = () => { const m = { ...moment.now(), ...pickNow }; box.querySelector('div').innerHTML = [['time', '時間'], ['sky', '天気'], ['season', '季節'], ['event', '行事']].map(([k, n]) => `<fieldset><legend>${n}</legend>${Object.entries(moment.NAMES[k]).map(([v, t]) => `<button data-k="${k}" data-v="${v}" aria-pressed="${m[k] === v}">${t}</button>`).join('')}</fieldset>`).join(''); };
  $('now').onclick = () => { draw(); box.hidden = !box.hidden; $('now').setAttribute('aria-expanded', !box.hidden); };
  box.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.k) { pickNow = { ...moment.now(), ...pickNow, [b.dataset.k]: b.dataset.v }; if (b.dataset.k === 'event' && b.dataset.v) Object.assign(pickNow, moment.EVENT_LOOK[b.dataset.v]); dress(); draw(); } else if (b.dataset.reset !== undefined) { pickNow = null; dress(); draw(); } else { box.hidden = true; $('now').setAttribute('aria-expanded', 'false'); } };
} else { $('now').disabled = true; $('try').hidden = true; }

/* ---- 動かす。見えている時だけ、止まっている時はコマ数を減らす ---- */
let took = '', up = false, last = 0, touched = 0;
for (const n of ['pointerdown', 'keydown']) addEventListener(n, () => { touched = performance.now(); }, { passive: true, capture: true });
// 止まっている時の、次のコマまでの間（ミリ秒）。雨や花びら、行事の動きがある時は1秒30コマ、静かな街は20コマ、1分さわらない時と紙が上に出ている時は12コマ
const rest = now => now - touched > 6e4 || document.querySelector('dialog.sheet[open]') ? 82 : view.look.kind >= 0 || view.look.now?.event ? 31 : 48;
let seen = 0, slow = [], dirty = true;
let dpr = Math.min(devicePixelRatio || 1, +memo.get('shashinbako.sharp') || 2);
function wake() { dirty = true; }
function frame(now) {
  requestAnimationFrame(frame);
  if (!view || !up || document.hidden || tiles || $('room').open && !$('room').classList.contains('leave')) { last = now; return; }
  const frozen = quick.matches || !tilt.moves(), moving = view.moving || drag || view.rolling; if (!moving && !dirty && (frozen || now - last < rest(now))) return;
  const gap = now - last, dt = Math.min(.05, gap / 1000); last = now; dirty = false; view.step(frozen && !moving ? 0 : dt, !!drag && drag.far > 8); view.draw(); if (view.moving) dirty = true; place(moving);
  // 重い端末では、少しずつ絵を粗くして軽さを守る。看板の字が読める1.4倍より下げない。
  // 省電力の時は1秒30コマ（約33ミリ秒）に抑えられるだけなので、重いとは見なさない
  if (moving && gap < 400 && ++seen > 6) { slow.push(gap); if (slow.length >= 24) { slow.sort((a, b) => a - b); const mid = slow[12]; slow = []; if (mid > 40 && dpr > 1.4) { dpr = Math.max(1.4, dpr * .8); memo.set('shashinbako.sharp', dpr.toFixed(2)); if (dpr <= 1.4) memo.set('shashinbako.effects', 1); size(); } } }
}
function place(moving) { // ピントの枠
  const f = $('focus'), i = view.to, on = Math.abs(view.at - i) < .06 && view.zoomTo === 0 && view.zoom < .1 && !busy; f.classList.toggle('on', on); if (!on) return;
  const [cx, cy, wide] = view.spot(i), s = Math.max(72, Math.min(132, wide * .5)), x = cx - s / 2, y = cy - s / 2; f.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; f.style.width = f.style.height = s + 'px'; void moving;
}
function size() { if (!view || !stage.clientWidth) return; const w = stage.clientWidth, h = stage.clientHeight, most = Math.sqrt(2.1e6 / (w * h)); view.size(w, h, Math.min(dpr, most), reach()); wake(); }
new ResizeObserver(size).observe(stage);

async function boot() {
  if (view) return;
  try {
    const { View } = await import('./town/view.js'); if (tiles) return;
    const level = memo.get('shashinbako.effects') !== null ? +memo.get('shashinbako.effects') : (navigator.deviceMemory || 8) <= 3 ? 1 : 2; const t1 = performance.now(); await Promise.race([lettered, wait(500)]); await wait(30); const early = inked, made = new View(stage, level); const t2 = performance.now(); await wait(0); view = made;
    view.at = view.to = spot0; size(); mark(); dress(); await view.look.warm(); const t3 = performance.now(); view.draw(); view.draw(); up = true; const s = (a, b) => ((b - a) / 1000).toFixed(1), t4 = performance.now(); took = `${s(0, t4)}秒（読み込み${s(0, t1)}、街を組む${s(t1, t2)}、描く用意${s(t2, t3)}、最初の1枚${s(t3, t4)}）`; document.body.classList.add('ready');
    let late; stage.addEventListener('webglcontextlost', e => { e.preventDefault(); up = false; late = setInterval(() => { if (!document.hidden) location.reload(); }, 5000); });
    stage.addEventListener('webglcontextrestored', () => { clearInterval(late); view.look.again(); up = true; wake(); });
    if (tiles) return;
    if (!early) lettered.then(() => { view.look.town.retype(); wake(); });
  } catch (e) { console.error(e); view = null; document.body.classList.add('flat'); tiles = true; setMode(); toast('この端末では立体の街を描けないため、一覧で表示しています。'); }
}
// 街ができるまでの間、行き先の写真をぼかして出しておく
function cover() { if (!tiles) $('cover').style.backgroundImage = `url("img/${BUILDINGS[spot0].id}.webp")`; }
function setMode() { document.body.classList.toggle('listing', tiles); $('list').inert = !tiles; aim = -1; if (view) { mark(); size(); } }
cover(); setMode(); tilt.start((x, y) => { if (view && !drag) { view.swayTo = [x, y]; } });
setTimeout(() => { $('lean').hidden = !tilt.wantsTap(); }, 1500);
$('lean').onclick = () => { $('lean').hidden = true; tilt.askOnce(true); };
if (!tiles) boot().then(() => ready).then(paint); else $('cap-name').textContent = '';
moment.weather().then(dress); setInterval(() => { if (!document.hidden) moment.weather().then(dress); }, 60e3);
requestAnimationFrame(frame);
if (!CONFIG.preview && location.hash === '#junbi') ready.then(() => enter('office'));
