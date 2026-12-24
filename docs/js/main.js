import { CONFIG, BUILDINGS, LIVE } from './config.js';
import { Season, SEASONS, SEASON_NAME, seasonByDate } from './season.js';
import { Scene, portrait, scrollToZ, maxScroll } from './scene.js';
import { setupDice } from './dice.js';
import { ROOMS, setupRooms, nearest } from './rooms.js';
import { store } from './store.js';
import { load } from './photo.js';
import { run } from './ui.js';
import { daysLeft } from './time.js';

// ほかのサイトの中に埋め込まれた時は動かさない（だまして押させる手口を防ぐ）
if (!CONFIG.preview && self !== top) { document.body.replaceChildren(); throw new Error('埋め込みでは開けません'); }

const $ = id => document.getElementById(id);
const memo = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* 保存できない端末では覚えないだけ */ } } };
// いつも街を表示する。管理棟の「見え方」でタイルを選んだ端末だけ、動きのない一覧にする（この端末に覚えておく）
let tiles = memo.get('shashinbako.view') === 'tiles';
const calm = () => tiles, listMode = calm;

const fromHash = SEASONS.find(s => location.hash === '#' + s);
const season = new Season(CONFIG.showSeasonSwitch && fromHash || seasonByDate());
const scene = new Scene($('stage'), season);

/* ---- 道しるべ・看板・一覧 ---- */
$('dock').hidden = !CONFIG.showDock;
$('dock-list').innerHTML = BUILDINGS.map((b, i) => `<button class="stop" data-i="${i}" style="--c:${b.color}"><canvas></canvas><span>${b.role}</span></button>`).join('');
$('list').innerHTML = BUILDINGS.map((b, i) => `<article style="--c:${b.color}"><canvas></canvas><div><h2>${b.role}</h2><p class="name">${b.name}</p><p>${b.line}</p><button class="main" data-open="${i}">中に入る</button></div></article>`).join('');
$('dice-open').hidden = !CONFIG.showDice;
$('dice-open').onclick = setupDice(calm);

function drawIcons() {
  document.querySelectorAll('.stop canvas').forEach((c, i) => portrait(c, BUILDINGS[i].id, season));
  if (listMode()) document.querySelectorAll('#list canvas').forEach((c, i) => portrait(c, BUILDINGS[i].id, season));
}

/* ---- 歩く ---- */
const per = CONFIG.scrollPerStop;
let ride = 0, here = null;
function walkTo(stop) { // 0 は入口、1〜5 が建物
  const from = scrollY, to = stop * per, ms = calm() ? 0 : Math.min(3200, 1100 + Math.abs(to - from) * .55), t0 = performance.now(), id = ++ride;
  const go = now => {
    if (id !== ride) return;
    const u = ms ? Math.min(1, (now - t0) / ms) : 1, e = u < .5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2;
    scrollTo(0, from + (to - from) * e);
    if (u < 1) requestAnimationFrame(go);
  };
  go(t0);
}
for (const ev of ['wheel', 'touchstart', 'pointerdown']) addEventListener(ev, () => { ride++; }, { passive: true });

function place() {
  const u = scrollY / per, n = Math.round(u), at = Math.abs(u - n) < .3 ? n : -1;
  if (at === here) return;
  here = at;
  const b = BUILDINGS[at - 1];
  $('card').classList.toggle('on', !!b);
  $('card').inert = !b;
  $('hello').classList.toggle('on', at === 0);
  if (b) {
    $('card').style.setProperty('--c', b.color);
    $('card').dataset.side = b.side;
    $('card-role').textContent = b.role; $('card-name').textContent = b.name; $('card-line').textContent = b.line;
    $('card-open').dataset.open = at - 1;
    $('card-name').hidden = b.name === b.role;
  }
  document.querySelectorAll('.stop').forEach((s, i) => i === at - 1 ? s.setAttribute('aria-current', 'location') : s.removeAttribute('aria-current'));
}
let saveTimer;
addEventListener('scroll', () => { place(); clearTimeout(saveTimer); saveTimer = setTimeout(() => memo.set('shashinbako.place', Math.round(scrollY / per)), 300); }, { passive: true });

/* ---- 建物の中 ---- */
let opener, seq = 0;
async function go(id, view, data) {
  const i = BUILDINGS.findIndex(b => b.id === id), b = BUILDINGS[i], d = $('room'), main = $('room-body'), n = ++seq;
  const box = document.createElement('div'), y = d.dataset.at === id + (view || '') ? d.scrollTop : 0;
  await run(null, () => ROOMS[id](box, view, data));
  if (n !== seq) return; // 途中で別の部屋へ移った
  d.style.setProperty('--c', b.color); $('room-role').textContent = b.role;
  $('room-name').textContent = b.name; $('room-name').hidden = b.name === b.role;
  main.replaceChildren(box); d.scrollTop = y; d.dataset.at = id + (view || '');
  portrait($('room-art'), id, season);
}
async function enter(i, x = innerWidth / 2, y = innerHeight / 2) {
  const d = $('room'); if (d.open) return;
  opener = document.activeElement;
  await ready; await go(BUILDINGS[i].id); if (d.open) return;
  d.style.setProperty('--x', x + 'px'); d.style.setProperty('--y', y + 'px');
  d.classList.remove('leave'); d.showModal(); d.scrollTop = 0;
  portrait($('room-art'), BUILDINGS[i].id, season);
}
function leave() {
  const d = $('room'); if (d.classList.contains('leave')) return;
  d.classList.add('leave');
  setTimeout(() => { document.body.append($('toast')); d.close(); d.classList.remove('leave'); opener?.focus?.({ preventScroll: true }); }, calm() ? 0 : 520);
}
$('room').addEventListener('cancel', e => { if (e.target === $('room')) { e.preventDefault(); leave(); } });
$('room-back').onclick = leave;

// データの変化を、散歩道の絵に映す
async function changed() {
  const [shared, contests, me, near] = [await store.shared(), await store.contests(), await store.me(), await nearest()];
  LIVE.sharedPhotos = shared.length;
  LIVE.contestDaysLeft = contests.filter(c => !c.over).slice(0, 3).map(c => daysLeft(c.end));
  if (near?.[0]) LIVE.spotDirection = Math.sin(near[0].m[1] * Math.PI / 180);
  const pins = me ? (await store.pins()).slice(0, 4) : [];
  LIVE.pins = await Promise.all(pins.map(async p => { const b = await createImageBitmap(await load(p.thumb)), s = Math.min(b.width, b.height); return createImageBitmap(b, (b.width - s) / 2, (b.height - s) / 2, s, s, { resizeWidth: 224, resizeHeight: 224 }); }));
}
// 見え方を替える。街に戻した時は、管理棟の前に立つ
function setView(v) {
  tiles = v; memo.set('shashinbako.view', v ? 'tiles' : 'walk'); setMode();
  const y = v ? 0 : BUILDINGS.length * per; scrollTo(0, y); if (!v) scene.z = scrollToZ(y);
}
setupRooms({ go, changed, setView, isTiles: () => tiles });
const ready = store.start().then(changed).catch(e => console.error(e));

document.addEventListener('click', e => {
  const s = e.target.closest('.stop'), o = e.target.closest('[data-open]');
  if (s) walkTo(+s.dataset.i + 1);
  else if (o) { const r = o.getBoundingClientRect(); enter(+o.dataset.open, r.x + r.width / 2, r.y + r.height / 2); }
});
$('start').onclick = () => walkTo(1);
$('home').onclick = () => walkTo(0);
// 絵をさわると、ぷるんと揺れる。目の前の建物なら中へ、遠くの建物ならそこまで歩く
$('stage').addEventListener('click', e => {
  const r = $('stage').getBoundingClientRect(), h = scene.hit(e.clientX - r.x, e.clientY - r.y); if (!h) return;
  scene.poke.set(h.o, 0);
  if (typeof h.o !== 'number') return;
  if (here === h.o + 1) setTimeout(() => enter(h.o, e.clientX, e.clientY), calm() ? 0 : 420); else walkTo(h.o + 1);
});
$('stage').addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { const h = scene.hit(e.clientX, e.clientY); $('stage').style.cursor = h ? 'pointer' : ''; } });
addEventListener('keydown', e => {
  if (document.querySelector('dialog[open]') || listMode()) return;
  const n = scrollY / per, d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (d) { e.preventDefault(); walkTo(Math.max(0, Math.min(BUILDINGS.length, d > 0 ? Math.floor(n + .05) + 1 : Math.ceil(n - .05) - 1))); }
});

/* ---- 季節（見本用の切り替え） ---- */
const sw = $('season'); sw.hidden = !CONFIG.showSeasonSwitch;
const label = () => { $('season-now').textContent = SEASON_NAME[season.name]; sw.setAttribute('aria-label', `季節の見本: いまは${SEASON_NAME[season.name]}。押すと次の季節`); };
sw.onclick = () => {
  season.set(SEASONS[(SEASONS.indexOf(season.name) + 1) % 4]); label();
  if (listMode()) { season.tick(9); }
  setTimeout(drawIcons, calm() ? 0 : 1700);
};
label();

/* ---- 動かす。歩いていない時は1秒30コマに落として、電池を守る ---- */
let last = 0, active = 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (document.hidden || listMode() || $('room').open && !$('room').classList.contains('leave') && now - active > 900) return;
  if (!$('room').open) active = now;
  const target = scrollToZ(scrollY), moving = Math.abs(target - scene.z) > .002 || season.from;
  if (!moving && now - last < 31) return;
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  scene.tick(dt, target); scene.draw();
}

function setMode() {
  document.body.classList.toggle('calm', calm());
  document.body.classList.toggle('listing', listMode());
  $('walk').style.height = listMode() ? '' : `calc(${maxScroll()}px + 100vh)`;
  scene.resize(); drawIcons(); here = null; place();
}
new ResizeObserver(() => { scene.resize(); drawIcons(); }).observe($('stage'));
setMode();
const saved = +memo.get('shashinbako.place');
if (CONFIG.rememberPlace && !listMode() && saved > 0 && saved <= BUILDINGS.length) { history.scrollRestoration = 'manual'; scrollTo(0, saved * per); scene.z = scrollToZ(saved * per); place(); }
document.fonts?.load('30px "Yusei Magic"', '写真箱スポット整理共有大会管理棟').catch(() => {});
requestAnimationFrame(frame);
