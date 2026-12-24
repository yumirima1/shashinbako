import { CONFIG, RULES, TAGS, KINDS } from './config.js';
import { store } from './store.js';
import { esc, src, toast, run, sheet, ask, steps, chips, picked } from './ui.js';
import * as photo from './photo.js';
import { lock } from './backup.js';
import { drawMap } from './map.js';
import * as recent from './recent.js';
import { ics, google } from './calendar.js';
import { exhibition } from './exhibition.js';
import { nextSun, clock, jpDate, daysLeft, seasonBox, today } from './time.js';

// 建物の中。どの部屋も (部屋の要素, 行き先, 受け取った値) で組み立てる。
// go(部屋, 画面, 値) で移動、changed() で街の絵に反映する。
let go, changed, setView, isTiles, motion, took, guide;
export function setupRooms(o) { ({ go, changed, setView, isTiles, motion, took, guide } = o); }
const $$ = (el, q) => [...el.querySelectorAll(q)];
const icon = {
  show: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 4h14v10H3zM6 11l3-3 2 2 2-2 2 3M10 14v3"/></svg>', star: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2.5l2.3 4.8 5.2.7-3.8 3.7.9 5.2-4.6-2.5-4.6 2.5.9-5.2L2.5 8l5.2-.7z"/></svg>', cal: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 5h14v12H3zM3 9h14M7 3v4M13 3v4"/></svg>',
  edit: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 6h7M15 6h1M4 14h1M9 14h7"/><circle cx="13" cy="6" r="2"/><circle cx="7" cy="14" r="2"/></svg>',
  pin: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7 2h2v7l-2 8H6V4zM13 2h-2v7l2 8h1V4z"/></svg>',
  save: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3v9M6 9l4 4 4-4M4 17h12"/></svg>',
  bin: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 6h12M8 6V3h4v3M6 6l1 11h6l1-11"/></svg>',
  plus: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 4v12M4 10h12"/></svg>', out: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M8 5H5v10h10v-3M11 4h5v5M16 4l-7 7"/></svg>' };
const link = (url, t) => /^https?:\/\//.test(url) ? `<a class="sub" href="${esc(url)}" target="_blank" rel="noopener noreferrer nofollow">${t}${icon.out}</a>` : '';
const needLogin = (el, room, view, what) => { el.innerHTML = `<div class="empty"><p>${what}</p><button class="main">管理棟でログインする</button></div>`; el.querySelector('button').onclick = () => go('office', 'login', { room, view }); };

/* ==== 写真店：整理と編集 ==== */
async function care(el) {
  if (!await store.me()) return needLogin(el, 'care', '', 'お気に入りの写真を10枚まで、洗濯バサミで留めておけます。留めた写真は、自分だけが見られます。');
  const list = await store.pins();
  el.innerHTML = `<div class="bar"><p class="count"><b>${list.length}</b> / ${RULES.pins}枚</p><label class="main file">${icon.plus}写真を留める<input type="file" accept="image/*" multiple></label></div><p class="hint">お気に入りを${RULES.pins}枚まで留めて、編集や共有をする所です。ログインすれば、どの端末でも見られます。</p>
    <ul class="rope">${Array.from({ length: RULES.pins }, (_, i) => { const p = list[i]; return p ? `<li><button data-id="${p.id}" style="--r:${(i * 37 % 9) - 4}deg"><img src="${src(p.thumb)}" alt="留めた写真 ${i + 1}枚目${p.tags.length ? '（' + esc(p.tags.join('、')) + '）' : ''}">${p.edited ? '<em>編集済み</em>' : ''}${p.maybe ? '<em class="m">大会かも</em>' : ''}</button></li>` : '<li class="none"><i></i></li>'; }).join('')}</ul>
    <p class="hint">ここに留まるのは、小さくした写真です。元の写真は、スマホから消さないでね。</p>`;
  el.querySelector('input').onchange = e => { const i = e.target, f = [...i.files]; if (f.length) run(null, () => addPins(f.map(blob => ({ blob })), list).finally(() => { i.value = ''; })); };
  $$(el, '[data-id]').forEach(b => { b.onclick = () => showPin(list.find(p => p.id === b.dataset.id)); });
}
// 写真を留める。一度に10枚まで。空きが足りない分は「何を外す？」と聞いて入れ替える
async function addPins(items, list) {
  const most = RULES.pins, over = items.length > most, outs = []; let bad = 0; if (over) items = items.slice(0, most);
  const shrink = async p => { outs.push({ ...await photo.packFile(p.blob), was: p.edited }); };
  if (items.length > 1) { const r = await steps('写真を小さくしています', items, shrink); if (r.stop) return; bad = r.bad; }
  else { toast('写真を小さくしています…'); await shrink(items[0]); }
  if (!outs.length) throw new Error('選んだ写真は、この端末では開けませんでした。');
  const many = outs.length > 1, room = most - list.length, note = [over && `一度に留められるのは${most}枚までなので、はじめの${most}枚を選びました。`, bad && `${bad}枚は開けませんでした。`, many && '写真を押すと、留めるかどうかを選べます。'].filter(Boolean).join('');
  const v = await sheet(`<h3>${many ? '<b id="many"></b>枚を留める' : 'この写真を留める'}</h3>${note ? `<p>${note}</p>` : ''}${many ? `<div class="grid pick">${outs.map((o, i) => `<label><input type="checkbox" name="in" value="${i}" checked><img src="${src(o.thumb)}" alt="${i + 1}枚目"></label>`).join('')}</div>` : `<img class="big" src="${src(outs[0].blob)}" alt="選んだ写真">`}
    <h4>タグ${many ? '（全部に付く。後で1枚ずつ変えられます）' : ''}</h4>${chips(TAGS, [], 'タグ')}<label class="check"><input type="checkbox" id="maybe"><span>大会に出すかも（公開できないようにする）</span></label><button class="main wide"></button>`,
  (d, close) => {
    const ok = d.querySelector('.wide'), chosen = () => many ? $$(d, '[name=in]:checked').map(i => outs[i.value]) : outs;
    const count = () => { const n = chosen().length; if (many) d.querySelector('#many').textContent = n; ok.disabled = !n; ok.textContent = n > room ? '次へ' : '留める'; };
    $$(d, '[name=in]').forEach(i => { i.onchange = count; }); count();
    ok.onclick = () => close({ go: chosen(), tags: picked(d), maybe: d.querySelector('#maybe').checked });
  });
  if (!v) return;
  const need = v.go.length - room, away = need > 0 ? await whichOut(list, need) : []; if (!away) return;
  let n = 0;
  try { for (const { was, ...o } of v.go) { if (v.go.length > 1) toast(`${n + 1} / ${v.go.length}枚目を留めています…`); const p = await store.pin({ ...o, tags: v.tags, maybe: v.maybe }, n < room ? undefined : away[n - room]); n++; if (was) await store.edited(p.id, o); } }
  catch (e) { throw n ? new Error(`${n}枚を留めた所で止まりました。${e.message}`) : e; }
  finally { if (n) { await changed(); go('care'); } }
  toast(`${n > 1 ? n + '枚を' : ''}留めました。元の写真は、スマホから消さないでね。`);
}
// 10枚を超える時：「何を外す？」と聞き、編集していたらスマホに保存するかも同時に聞く
const whichOut = (list, need) => sheet(`<h3>何を外す？${need > 1 ? `（${need}枚）` : ''}</h3><p>留められるのは${RULES.pins}枚までです。外した写真は、ここから消えます。スマホの元の写真はそのまま残ります。</p>
  <div class="grid pick">${list.map((p, i) => `<label><input type="${need > 1 ? 'checkbox' : 'radio'}" name="out" value="${p.id}"><img src="${src(p.thumb)}" alt="${i + 1}枚目">${p.edited ? '<em>編集済み</em>' : ''}</label>`).join('')}</div>
  <label class="check keep" hidden><input type="checkbox" checked><span>編集した写真を、スマホに保存してから外す</span></label><button class="main wide" disabled>外して留める</button>`,
(d, close) => {
  const keep = d.querySelector('.keep'), ok = d.querySelector('.wide'), all = $$(d, '[name=out]'); let out = [];
  all.forEach(r => { r.onchange = () => {
    out = all.filter(x => x.checked).map(x => list.find(p => p.id === x.value)); ok.disabled = out.length !== need; keep.hidden = !out.some(p => p.edited);
    if (need > 1) all.forEach(x => { x.disabled = !x.checked && out.length === need; });
  }; });
  ok.onclick = () => run(ok, async () => { const e = out.filter(p => p.edited); if (e.length && keep.querySelector('input').checked) await photo.saveToDevice(e.map(p => p.blob), e.map(fileName)); close(out.map(p => p.id)); });
});
const fileName = p => `shashinbako-${today(p.at)}${p.edited ? '-edited' : ''}.jpg`;
async function showPin(p) {
  const match = (await store.contests()).filter(c => !c.over && c.tags.some(t => p.tags.includes(t)));
  const act = await sheet(`<img class="big" src="${src(p.blob)}" alt="留めた写真"><p class="meta">${jpDate(p.at)}に留めた${p.edited ? '・<b>編集済み</b>' : ''}</p>
    <div class="row wrap"><button class="main" data-a="edit">編集する</button><button class="sub" data-a="share"${p.maybe ? ' disabled' : ''}>共有する</button><button class="sub" data-a="out">外す</button></div>
    <h4>タグ</h4>${chips(TAGS, p.tags, 'タグ')}<label class="check"><input type="checkbox" id="maybe"${p.maybe ? ' checked' : ''}><span>大会に出すかも（公開できないようにする）</span></label>
    ${match.length ? `<h4>同じタグの大会</h4><ul class="lines">${match.map(c => `<li><b>${esc(c.name)}</b><span>あと${daysLeft(c.end)}日</span></li>`).join('')}</ul>` : ''}`,
  (d, close) => {
    $$(d, '[data-a]').forEach(b => { b.onclick = () => close(b.dataset.a); });
    $$(d, '.chips input').forEach(i => { i.onchange = () => run(null, () => store.label(p.id, { tags: picked(d) })); });
    d.querySelector('#maybe').onchange = e => run(null, async () => { await store.label(p.id, { maybe: e.target.checked }); d.querySelector('[data-a=share]').disabled = e.target.checked; });
  });
  if (act === 'edit') return editor(p);
  if (act === 'share') return go('office', 'share', { id: p.id });
  if (act === 'out') await run(null, async () => {
    const v = await ask('この写真を外す？', p.edited ? '編集した写真は、外すとここから消えます。先にスマホへ保存しますか？' : 'ここから消えます。スマホの元の写真はそのまま残ります。', p.edited ? [['save', 'スマホに保存して外す', 'main'], ['out', '保存せずに外す'], ['', 'やめる']] : [['out', '外す', 'main'], ['', 'やめる']]);
    if (!v) return; if (v === 'save') await photo.saveToDevice(p.blob, fileName(p));
    await store.unpin(p.id); await changed();
  });
  go('care');
}

/* ---- 編集 ---- */
// keep を渡すと、留めた写真の代わりにそこへ保存する（最近撮ったもの）
async function editor(p, keep) {
  const bmp = await run(null, () => photo.open(p.blob)); if (!bmp) return;
  const e = { ...photo.PLAIN }, small = photo.develop(bmp, photo.PLAIN, 900);
  const S = [['bri', '明るさ', -.6, .6], ['con', 'コントラスト', -.5, .5], ['warm', '色の温かさ', -.6, .6]], G = [['tilt', '傾き', -15, 15], ['zoom', '大きさ', 1, 3]];
  const slide = ([k, n, a, b]) => `<label class="slide"><span>${n}</span><input type="range" data-k="${k}" min="${a}" max="${b}" step="any" value="${photo.PLAIN[k]}"></label>`;
  const saved = await sheet(`<div class="stagebox"><canvas aria-label="編集中の写真。指でずらせます"></canvas></div><div class="scrollx">${Object.entries(photo.FILTERS).map(([k, f]) => `<button class="fl" data-f="${k}"><canvas></canvas>${f.name}</button>`).join('')}</div>
    ${S.map(slide).join('')}<h4>切り抜きと傾き</h4><div class="tabs">${[[0, 'そのまま'], [1, '正方形'], [4 / 3, '4:3'], [3 / 2, '3:2'], [16 / 9, '16:9']].map(([v, n]) => `<button data-as="${v}">${n}</button>`).join('')}<button data-turn>90°回す</button></div>${G.map(slide).join('')}
    <label class="check"><input type="checkbox" id="phone" checked><span>編集した写真を、別の1枚としてスマホにも保存する</span></label><div class="row"><button class="sub" data-reset>元に戻す</button><button class="main" data-ok>保存する</button></div>`,
  (d, close) => {
    const cv = d.querySelector('.stagebox canvas'), box = cv.parentElement; let q = 0;
    const show = () => { q ||= requestAnimationFrame(() => { q = 0; photo.develop(small, e, 760, cv); }); };
    const marks = () => { $$(d, '[data-f]').forEach(b => b.setAttribute('aria-pressed', b.dataset.f === e.filter)); $$(d, '[data-as]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.as === e.aspect)); $$(d, '[data-k]').forEach(i => { i.value = e[i.dataset.k]; }); show(); };
    $$(d, '[data-f]').forEach(b => { photo.develop(small, { ...photo.PLAIN, aspect: 1, filter: b.dataset.f }, 120, b.querySelector('canvas')); b.onclick = () => { e.filter = b.dataset.f; marks(); }; });
    $$(d, '[data-as]').forEach(b => { b.onclick = () => { e.aspect = +b.dataset.as; e.x = e.y = 0; marks(); }; });
    $$(d, '[data-k]').forEach(i => { i.oninput = () => { e[i.dataset.k] = +i.value; show(); }; });
    d.querySelector('[data-turn]').onclick = () => { e.turn = (e.turn + 1) % 4; e.x = e.y = 0; marks(); };
    d.querySelector('[data-reset]').onclick = () => { Object.assign(e, photo.PLAIN); marks(); };
    let at = null;
    box.onpointerdown = v => { at = [v.clientX, v.clientY, e.x, e.y]; box.setPointerCapture(v.pointerId); };
    box.onpointermove = v => { if (!at) return; const lim = n => Math.max(-1, Math.min(1, n)), w = cv.clientWidth * .5 * Math.max(.4, e.zoom - 1 + .4); e.x = lim(at[2] + (v.clientX - at[0]) / w); e.y = lim(at[3] + (v.clientY - at[1]) / w); show(); };
    box.onpointerup = box.onpointercancel = () => { at = null; };
    const ok = d.querySelector('[data-ok]');
    ok.onclick = () => run(ok, async () => {
      if (Object.keys(photo.PLAIN).every(k => e[k] === photo.PLAIN[k])) throw new Error('まだ何も変えていません。');
      const full = photo.develop(bmp, e, RULES.longSide), out = await photo.pack(full);
      await (keep ? keep(out) : store.edited(p.id, out));
      if (d.querySelector('#phone').checked) { try { await photo.saveToDevice(out.blob, fileName({ ...p, edited: true })); } catch (x) { if (x?.name !== 'AbortError' && x?.code !== 'declined') toast('写真箱には保存できましたが、スマホには保存できませんでした。'); } }
      close(true);
    });
    marks();
  }, 'edit');
  bmp.close(); if (keep) return saved; if (saved) await changed(); go('care');
}

/* ==== アパート：共有 ==== */
async function hill(el) {
  const [all, t, me] = await Promise.all([store.shared(), store.theme(), store.me()]), boxes = new Map(), ours = all.filter(p => p.theme === t.words && today(p.at) >= t.week);
  for (const p of all) { const b = seasonBox(p.at); boxes.has(b.key) || boxes.set(b.key, { ...b, list: [] }); boxes.get(b.key).list.push(p); }
  // 季節が替わってから1か月は、終わった季節の写真展を上に出す
  const past = seasonBox(Date.now() - 30 * 864e5), last = past.key !== seasonBox(Date.now()).key && boxes.get(past.key);
  const pics = l => `<div class="grid">${l.map(p => `<button data-id="${p.id}"><img loading="lazy" src="${src(p.thumb)}" alt="${esc(p.nick)}さんの写真${p.theme ? '、お題「' + esc(p.theme) + '」' : ''}"><span>${esc(p.nick)}</span></button>`).join('')}</div>`;
  el.innerHTML = `<section class="odai"><p>今週のお題<span>${jpDate(t.week).slice(5)}から1週間${t.nick ? `・${esc(t.nick)}さんが足したお題` : ''}</span></p><h3>${esc(t.words)}</h3>${ours.length ? pics(ours) : '<p class="hint">このお題の写真は、まだありません。最初の1枚を待っています。</p>'}<div class="row wrap"><button class="main" data-share>${icon.plus}写真を共有する</button><button class="sub" data-odai>お題を足す・見る</button></div></section>
    ${last ? `<section class="box ${last.season} opening"><p>季節の写真展</p><h3>${last.title}</h3><p>${last.list.length}枚の写真を、額に入れて大きく見られます。</p><button class="main" data-show="${last.key}">${icon.show}見に行く</button></section>` : ''}<div class="bar"><p class="count">みんなの写真 <b>${all.length}</b>枚</p></div>` +
    ([...boxes.values()].map(b => `<section class="box ${b.season}"><h3>${b.name}<small>${b.list.length}枚</small></h3>${pics(b.list)}<button class="sub wide" data-show="${b.key}">${icon.show}写真展を見る</button></section>`).join('') || '<div class="empty"><p>まだ写真がありません。最初の1枚を載せてみませんか。</p></div>');
  $$(el, '[data-show]').forEach(b => { b.onclick = () => exhibition(boxes.get(b.dataset.show)); });
  el.querySelector('[data-share]').onclick = () => go('office', 'share');
  el.querySelector('[data-odai]').onclick = () => run(null, () => odai(all, me));
  $$(el, '[data-id]').forEach(b => { b.onclick = () => showShared(b.dataset.id); });
}
// お題を足す。足したものは、次の週から古い順に使われる
async function odai(all, me) {
  const t = await store.theme(), n = w => all.filter(p => p.theme === w).length;
  const v = await sheet(`<h3>みんなのお題</h3><p>毎週月曜に、新しいお題に替わります。部員が足したお題を古い順に使い、ない週はこちらで用意したお題が出ます。</p>
    ${me ? '<form class="note"><label for="odai">お題を足す</label><div class="row"><input id="odai" maxlength="24" required autocomplete="off" placeholder="例：水たまり"><button class="main">足す</button></div></form><p class="hint">一人3つまで、順番を待てます。人をからかうお題や、危ない所へ行くお題は足さないでください。</p>' : '<p class="hint">お題は、ログインした部員が足せます。</p><button class="sub" data-login>管理棟でログインする</button>'}
    ${t.wait.length ? `<h4>順番を待っているお題</h4><ul class="lines">${t.wait.map(w => `<li><b>${esc(w.words)}</b><span>${esc(w.nick)}</span>${w.can ? `<button class="sub" data-del="${w.id}">消す</button>` : ''}</li>`).join('')}</ul>` : ''}
    ${me?.staff ? `<button class="plain" data-next>今週のお題「${esc(t.words)}」を別のものに替える（係だけ）</button>` : ''}
    ${t.past.length ? `<h4>これまでのお題</h4><ul class="lines">${t.past.map(w => `<li><b>${esc(w.words)}</b><span>${jpDate(w.week)}${n(w.words) ? `・写真${n(w.words)}枚` : ''}</span></li>`).join('')}</ul>` : ''}`, (d, close) => {
    d.querySelector('form')?.addEventListener('submit', e => { e.preventDefault(); run(e.submitter, async () => { await store.addTheme(d.querySelector('#odai').value); close('again'); toast('お題を足しました。'); }); });
    $$(d, '[data-del]').forEach(b => { b.onclick = () => run(b, async () => { await store.delTheme(b.dataset.del); close('again'); }); });
    const l = d.querySelector('[data-login]'), x = d.querySelector('[data-next]'); if (l) l.onclick = () => close('login'); if (x) x.onclick = () => close('next');
  });
  if (v === 'again') return odai(all, me); if (v === 'login') return go('office', 'login', { room: 'share' });
  if (v === 'next' && await ask('今週のお題を替える？', `「${t.words}」をやめて、次のお題にします。`, [['y', '替える', 'main'], ['', 'やめる']])) { await store.nextTheme(); await changed(); await go('share'); toast('お題を替えました。'); }
}
async function showShared(id) {
  const p = (await store.shared()).find(x => x.id === id), me = await store.me(); if (!p) return go('share');
  const again = await sheet(`<img class="big" src="${src(p.blob)}" alt="${esc(p.nick)}さんの写真"><p class="meta"><b>${esc(p.nick)}</b>　${jpDate(p.at)}${p.edited ? '・編集済み' : ''}${p.theme ? `<br>お題「${esc(p.theme)}」` : ''}</p>
    <ul class="notes">${p.notes.map((n, i) => `<li class="n${i % 4}"><p>${esc(n.text)}</p><span>${esc(n.nick)}</span>${n.can ? `<button data-del="${n.id}">はがす</button>` : ''}</li>`).join('')}</ul>
    ${me ? '<form class="note"><label for="word">付箋でひとこと</label><div class="row"><input id="word" maxlength="60" required autocomplete="off"><button class="main">貼る</button></div></form>' : '<p class="hint">付箋は、ログインした部員が貼れます。</p>'}
    <div class="row wrap"><button class="sub" data-care>この写真が気になる</button>${p.can ? '<button class="sub" data-rm>この写真を消す</button>' : ''}</div>`,
  (d, close) => {
    d.querySelector('form')?.addEventListener('submit', e => { e.preventDefault(); run(e.submitter, async () => { await store.addNote(id, d.querySelector('#word').value); close('again'); }); });
    $$(d, '[data-del]').forEach(b => { b.onclick = () => run(b, async () => { await store.delNote(b.dataset.del); close('again'); }); });
    d.querySelector('[data-care]').onclick = () => close('care');
    const rm = d.querySelector('[data-rm]'); if (rm) rm.onclick = () => close('rm');
  });
  if (again === 'again') return showShared(id);
  if (again === 'care') {
    const why = await sheet('<h3>この写真が気になる</h3><p>係の人にだけ届きます。名前は伝わりません。</p><form><div class="col radios">' + ['人の顔や名札が写っている', '制服や学校、家の近くが分かる', '写っている人が了解していない', 'そのほか'].map((t, i) => `<label class="check"><input type="radio" name="why" value="${t}"${i ? '' : ' checked'}><span>${t}</span></label>`).join('') + '</div><label class="field">くわしく（なくてもよい）<input id="more" maxlength="100" autocomplete="off"></label><button class="main wide">係に知らせる</button></form>',
      (d, close) => { d.querySelector('form').onsubmit = e => { e.preventDefault(); const m = d.querySelector('#more').value.trim(); close(d.querySelector('[name=why]:checked').value + (m ? '：' + m : '')); }; });
    if (why) await run(null, async () => { await store.report(id, why); toast('係に知らせました。'); });
  }
  if (again === 'rm' && await ask('この写真を消す？', 'みんなの画面から消えます。付箋も一緒に消えます。', [['y', '消す', 'main'], ['', 'やめる']])) { await run(null, async () => { await store.unshare(id); await changed(); toast('消しました。'); }); go('share'); }
}

/* ==== 掲示板：大会 ==== */
async function port(el) {
  const list = await store.contests(), me = await store.me();
  const card = c => { const n = daysLeft(c.end); return `<li class="contest${c.over ? ' over' : ''}${n <= 7 && !c.over ? ' soon' : ''}"><div class="days">${c.over ? '終了' : n === 0 ? '今日<br>まで' : `あと<b>${n}</b>日`}</div><div><h3>${esc(c.name)}</h3><p>${jpDate(c.end)}締切${c.can ? `<button class="plain" data-edit="${c.id}">直す</button>` : ''}</p>${c.theme || c.tags.length ? `<p class="tags">${c.theme ? `<b>「${esc(c.theme)}」</b>` : ''}${c.tags.map(t => `<span>${esc(t)}</span>`).join('')}</p>` : ''}</div>
    <div class="acts">${link(c.url, '公式ページ')}${c.over ? '' : `<button class="sub" data-cal="${c.id}">${icon.cal}カレンダー</button>`}${me ? `<button class="sub" data-stamp="${c.id}" aria-pressed="${!!c.stamp}">${c.stamp ? '応募済み' : '応募した'}</button>` : ''}</div>${c.stamp ? `<div class="stamp" aria-hidden="true">応募<br>した！</div>` : ''}</li>`; };
  const now = list.filter(c => !c.over), over = list.filter(c => c.over);
  el.innerHTML = `<div class="bar"><p class="count">これからの大会 <b>${now.length}</b></p><button class="main" data-add>${icon.plus}大会を登録する</button></div><ul class="cards">${now.map(card).join('') || '<li class="empty">いま登録されている大会はありません。</li>'}</ul>${over.length ? `<h3 class="sep">終わった大会</h3><ul class="cards">${over.map(card).join('')}</ul>` : ''}<p class="hint">応募のしかたや決まりは、必ず公式ページで確かめてください。</p>`;
  el.querySelector('[data-add]').onclick = () => go('office', 'addcontest');
  $$(el, '[data-edit]').forEach(b => { b.onclick = () => go('office', 'addcontest', list.find(c => c.id === b.dataset.edit)); });
  $$(el, '[data-cal]').forEach(b => { b.onclick = () => toCalendar(list.find(c => c.id === b.dataset.cal)); });
  $$(el, '[data-stamp]').forEach(b => { b.onclick = () => run(b, async () => { const on = b.getAttribute('aria-pressed') !== 'true'; await store.stamp(b.dataset.stamp, on); await go('contest'); if (on) toast('応募おつかれさま。結果に関係なく、はんこを押しました。'); }); });
}

// 締切をカレンダーに入れる。iPhoneは、サーバーが返す予定のファイルを開くと、そのまま追加の画面になる
const toCalendar = c => sheet(`<h3>締切をカレンダーに入れる</h3><p>${esc(c.name)}<br>${jpDate(c.end)}締切</p><div class="col">${CONFIG.preview ? '<button class="main" data-file>予定のファイルを保存する</button>' : `<a class="main" href="${CONFIG.api}/calendar?id=${c.id}">スマホのカレンダーに入れる</a>`}<a class="sub" href="${esc(google(c))}" target="_blank" rel="noopener noreferrer">Googleカレンダーに入れる${icon.out}</a></div><p class="hint">スマホのカレンダーでは、1週間前と前の日の夕方6時に知らせます。締切が後で変わっても、カレンダーの方は変わりません。</p>`,
  d => { const f = d.querySelector('[data-file]'); if (f) f.onclick = () => run(f, () => photo.saveToDevice(new Blob([ics(c)], { type: 'text/calendar' }), 'shimekiri.ics')); });

/* ==== 灯台：スポット ==== */
let here = null; // 現在位置。この変数の中だけに置き、保存も送信もしない
export const place = () => here;
const metres = (a, b, c, d) => { const r = Math.PI / 180, x = (d - b) * r * Math.cos((a + c) / 2 * r), y = (c - a) * r; return [Math.hypot(x, y) * 6371e3, (Math.atan2(x, y) / r + 360) % 360]; };
export async function nearest() { return here && (await store.spots()).map(s => ({ ...s, m: metres(...here, s.lat, s.lon) })).sort((a, b) => a.m[0] - b.m[0]); }
const inArea = (a, o) => a > 33.41 && a < 33.74 && o > 130.04 && o < 130.53, far = m => m < 1000 ? Math.round(m / 10) * 10 + 'm' : (m / 1000).toFixed(m < 1e4 ? 1 : 0) + 'km';
const DIR = ['北', '北東', '東', '南東', '南', '南西', '西', '北西'], tone = k => (KINDS.find(x => x[0] === k) || KINDS.at(-1))[1];
let kind = null, exact = false; // 選んでいる種類と、here が現在位置かどうか（地図でさわった所なら false）
const HERE = 'shashinbako.here', used = () => { try { return localStorage.getItem(HERE) === 'yes'; } catch { return false; } }; // 覚えるのは「前に出したことがある」だけ。場所は覚えない
const remember = () => { try { localStorage.setItem(HERE, 'yes'); } catch { /* 覚えないだけ */ } }, forget = () => { try { localStorage.removeItem(HERE); } catch { /* 同じ */ } };
const howto = () => sheet(CONFIG.preview ? '<h3>見本では使えません</h3><p>現在位置は、公開サイトの方で出せます。ここでは地図をさわって、場所を選んでください。</p>' : `<h3>現在位置を出すには</h3><h4>iPhoneのSafari</h4><ol><li>アドレスの欄のすぐ横のボタン（「ぁあ」など）を押し、「Webサイトの設定」を開く。見当たらない時は「…」の中にあります</li><li>「位置情報」を「許可」にする。次からは聞かれません</li><li>この画面に戻って、ページを読み込み直す</li></ol><p class="hint">それでも出ない時は、iPhoneの「設定」→「プライバシーとセキュリティ」→「位置情報サービス」を入にし、その中の「SafariのWebサイト」を「使用中のみ」にしてください。</p><h4>Android・パソコン</h4><p>アドレスの左の印を押し、「位置情報」を許可してから読み込み直してください。</p>`);
// 名前を探す時は、全角と半角、ひらがなとカタカナの違いを気にしない
const plainText = t => String(t ?? '').normalize('NFKC').toLowerCase().replace(/[\u30a1-\u30f6]/g, c => String.fromCharCode(c.charCodeAt(0) - 96)).replace(/\s/g, '');
// よく使う言葉は、ひらがなのままでも見つかる
const READ = { じんじゃ: '神社', てら: '寺', おてら: '寺', うみ: '海', はま: '浜', こうえん: '公園', はし: '橋', えき: '駅', しま: '島', やま: '山', かわ: '川', みなと: '港', たき: '滝', いけ: '池', まち: '街', とりい: '鳥居', さくら: '桜', やけい: '夜景', とうだい: '灯台', いとしま: '糸島', はかた: '博多', てんじん: '天神', くうこう: '空港' };
const words = t => { const w = plainText(t); return READ[w] ? [w, READ[w]] : [w]; };
async function tower(el) {
  const [spots, me] = await Promise.all([store.spots(), store.me()]), kinds = KINDS.filter(([k]) => k && spots.some(s => s.kind === k));
  el.innerHTML = `<p class="sun"></p>
    <div class="two"><div><label class="find"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5"/><path d="M12.3 12.3L17 17"/></svg><input type="search" id="find" placeholder="名前で探す" aria-label="スポットを名前で探す" autocomplete="off" enterkeyhint="search"></label><div class="kinds" role="group" aria-label="種類"><button data-k="">すべて</button><button data-k="行きたい" style="--k:#ffd766"><i></i>行きたい</button>${kinds.map(([k, c]) => `<button data-k="${k}" style="--k:${c}"><i></i>${k}</button>`).join('')}</div><div id="map"></div><div id="picked" aria-live="polite"></div><p class="hint">現在位置は、この端末の中だけで使います。保存も送信もしません。</p></div>
    <div><div class="bar"><h3 id="near"></h3><button class="sub" data-add>${icon.plus}登録する</button></div><ul class="cards"></ul><button class="sub wide" data-more>もっと見る</button>${OSM}</div></div>`;
  const q = s => el.querySelector(s); let most = 12, map, watch = null, word = [''];
  for (const s of spots) s.key = plainText(s.name + '\n' + s.note + '\n' + s.kind);
  const list = () => spots.filter(s => (!kind || (kind === '行きたい' ? s.want : s.kind === kind)) && word.some(w => s.key.includes(w))), sorted = () => here ? list().map(s => ({ ...s, m: metres(...here, s.lat, s.lon) })).sort((a, b) => a.m[0] - b.m[0]) : list();
  const way = s => s.m ? `<div class="way"><svg viewBox="0 0 40 40" style="transform:rotate(${s.m[1]}deg)" aria-hidden="true"><path d="M20 5L31 33L20 27L9 33Z"/></svg><b>${far(s.m[0])}</b><small>${DIR[Math.round(s.m[1] / 45) % 8]}</small></div>` : '';
  const act = s => `<button class="sub want" data-want="${s.id}" aria-pressed="${!!s.want}">${icon.star}行きたい</button>${link(`https://www.google.com/maps/search/?api=1&query=${s.lat},${s.lon}`, '行き方を見る')}${s.can ? `<button class="plain" data-edit="${s.id}">直す</button>` : ''}`, tag = s => s.kind ? `<span class="kind" style="--k:${tone(s.kind)}"><i></i>${esc(s.kind)}</span>` : '';
  const fill = () => {
    const l = sorted(), sun = nextSun(...(here || [33.59, 130.38]));
    q('.sun').innerHTML = `${sun.label} <b>${sun.left}</b><span>${sun.up ? '日の出' : '日の入り'} ${clock(sun.at)}</span>`; q('.sun').classList.toggle('night', sun.up);
    q('#near').textContent = word[0] ? `見つかったスポット ${l.length}か所` : here ? exact ? '近いスポット' : '選んだ所から近いスポット' : `スポット ${l.length}か所`;
    q('.cards').innerHTML = l.slice(0, most).map(s => `<li class="spot">${way(s)}<div><button class="name" data-spot="${s.id}">${esc(s.name)}</button>${tag(s)}${s.note ? `<p>${esc(s.note)}</p>` : ''}</div><button class="heart" data-want="${s.id}" aria-pressed="${!!s.want}" aria-label="${esc(s.name)}に行きたい">${icon.star}</button></li>`).join('') || `<li class="empty">${word[0] ? '見つかりませんでした。短い言葉で探してみてください。' : kind === '行きたい' ? '星を押したスポットが、ここに並びます。' : 'この種類のスポットは、まだありません。'}</li>`;
    q('[data-more]').hidden = l.length <= most; $$(el, '[data-k]').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === (kind || '')));
  };
  const card = s => { q('#picked').innerHTML = s ? `<div class="spot">${way(s)}<div><h3>${esc(s.name)}</h3>${tag(s)}${s.note ? `<p>${esc(s.note)}</p>` : ''}<div class="row wrap">${act(s)}</div></div></div>` : ''; };
  const pick = id => sorted().find(s => s.id === id);
  const near = () => { fill(); changed(); };
  // 「行きたい」の印。自分だけに見える
  async function want(id) {
    if (!me) { if (await ask('「行きたい」の印を付ける', '印は、ログインした部員が付けられます。自分だけに見えます。', [['y', '管理棟でログインする', 'main'], ['', 'やめる']])) go('office', 'login', { room: 'spot' }); return; }
    const s = spots.find(x => x.id === id), on = !s.want; await store.want(id, on); s.want = on; map.list(list()); fill(); const open = q('#picked [data-want]'); if (open?.dataset.want === id) open.setAttribute('aria-pressed', on); toast(on ? '「行きたい」に入れました。自分だけに見えます。' : '「行きたい」から外しました。');
  }
  map = drawMap(q('#map'), list(), {
    onspot: s => card(pick(s.id)),
    onpick: (a, o) => { if (exact && inArea(...here) || !inArea(a, o)) return card(); if (watch !== null) { navigator.geolocation.clearWatch(watch); watch = null; } exact = false; start(); here = [a, o]; map.mark(a, o); card(); near(); },
    onlocate: b => run(b, () => locate(true)),
  });
  if (here) exact ? map.me(...here, here.wide) : map.mark(...here);
  // 地図の下の帯。現在位置をまだ出していない時は大きなボタンに、出せない時は理由と直し方にする
  const say = document.createElement('div'); say.className = 'say'; say.setAttribute('role', 'status'); q('#map').append(say);
  const tell = (text, btn, fn) => { say.hidden = !text && !btn; say.innerHTML = `${text ? `<span>${text}</span>` : ''}${btn ? `<button type="button" class="${text ? '' : 'big'}">${btn}</button>` : ''}`; if (btn) say.querySelector('button').onclick = fn; };
  const start = () => tell('', 'いまいる所を表示する', () => locate(true));
  const trouble = code => code === 1 ? tell('位置情報が許可されていません', '直し方', howto) : tell('いまいる所を調べられませんでした', 'もう一度', () => locate(true));
  // 許可をもらうと、歩いている間も点が付いてくる。この部屋を出たら止める
  function locate(show) {
    const geo = navigator.geolocation; if (!geo) return tell('この端末では位置情報を使えません');
    if (exact && here && show) { map.me(...here, here.wide, inArea(...here)); show = false; } else tell('いまいる所を調べています…');
    if (watch !== null) geo.clearWatch(watch);
    return new Promise(done => {
      let first = true, at = null, fails = 0; const stop = () => { geo.clearWatch(watch); watch = null; };
      const got = p => {
        done(); if (!first && (!el.isConnected || !el.closest('dialog')?.open)) return stop(); if (!first && document.hidden) return;
        const { latitude: a, longitude: o, accuracy: w } = p.coords, inside = inArea(a, o); if (!first && here?.wide && w > here.wide * 3 && w > 200) return; // 急に粗くなった値は使わない
        here = [a, o]; here.wide = w; exact = true; remember(); map.me(a, o, w, first && show && inside);
        if (inside) tell(''); else tell(`いまいる所は地図の外です。近い順の一覧は使えます`);
        if (first || metres(...at, a, o)[0] > 40) { at = [a, o]; near(); } first = false;
      };
      const miss = e => { if (e.code === 1) { stop(); done(); forget(); return trouble(1); } if (first && ++fails >= 2) { done(); trouble(e.code); } };
      // 建物の中でも早く出るよう、おおまかな位置と細かい位置を同時に頼み、先に来た方から使う
      geo.getCurrentPosition(p => { if (first) got(p); }, miss, { enableHighAccuracy: false, timeout: 12000, maximumAge: 120000 });
      watch = geo.watchPosition(got, miss, { enableHighAccuracy: true, timeout: 20000, maximumAge: 10000 });
    });
  }
  // 前に出したことのある端末と、許可が残っている端末では、押さなくても出す
  start(); if (used()) locate(!here); else navigator.permissions?.query({ name: 'geolocation' }).then(p => { if (p.state === 'granted') locate(!here); }).catch(() => {});
  const again = () => { most = 12; map.list(list()); card(); fill(); };
  $$(el, '[data-k]').forEach(b => { b.onclick = () => { kind = b.dataset.k || null; again(); }; });
  const find = q('#find'); let typing = 0;
  find.oninput = e => { if (e.isComposing && !find.value) return; clearTimeout(typing); typing = setTimeout(() => { word = words(find.value); if (word[0]) kind = null; again(); }, 120); };
  // 決定を押したら、いちばん名前の近いものへ地図を動かす
  find.onkeydown = e => { if (e.key !== 'Enter' || e.isComposing) return; e.preventDefault(); clearTimeout(typing); word = words(find.value); if (word[0]) kind = null; again(); find.blur(); const l = sorted(), s = word[0] && (l.find(x => word.includes(plainText(x.name))) || l.find(x => word.some(w => plainText(x.name).includes(w))) || l[0]); if (s) { map.show(spots.find(x => x.id === s.id)); card(s); } };
  q('[data-more]').onclick = () => { most += 20; fill(); };
  el.addEventListener('click', e => { const n = e.target.closest('[data-spot]'), d = e.target.closest('[data-edit]'), w = e.target.closest('[data-want]'); if (w) return run(w, () => want(w.dataset.want)); if (d) return go('office', 'addspot', spots.find(s => s.id === d.dataset.edit)); if (n) { const s = pick(n.dataset.spot); map.show(spots.find(x => x.id === s.id)); card(s); q('#map').scrollIntoView({ block: 'start', behavior: 'smooth' }); } });
  q('[data-add]').onclick = () => go('office', 'addspot');
  fill();
}

/* ==== 最近撮ったもの ==== */
// この端末の中だけに置く。並ぶのは、写真箱から撮った写真と、自分で選んで入れた写真だけ
export async function addRecent(files) {
  if (files.length < 2) { if (files[0]) await recent.add(files[0]); return; }
  const most = RULES.atOnce, all = files.length, { n, bad, full } = await steps('写真を入れています', files.slice(0, most), recent.add);
  const note = [bad && `${bad}枚は開けませんでした。`, full?.message].filter(Boolean).join('');
  if (all > most) return void sheet(`<h3>${n}枚を入れました</h3><p>一度に入れられるのは${most}枚までです。選んだ${all}枚のうち、はじめの${most}枚だけを扱いました。残りは、もう一度選んでください。${note}</p>`);
  toast(`${n}枚を入れました。${note}`);
}
async function recentView(el) {
  const list = await recent.all();
  el.innerHTML = `<p class="hint lead">この端末の中だけの置き場所です。とっておきたい写真は「留める」を押すと、写真店に入ります。</p><div class="bar"><p class="count"><b>${list.length}</b>枚</p><div class="row">${list.length > 1 ? '<button class="sub" data-many>まとめて留める</button>' : ''}<label class="sub file">カメラ<input type="file" accept="image/*" capture="environment"></label></div></div><label class="main wide file pickall">${icon.plus}スマホの写真から選ぶ<input type="file" accept="image/*" multiple></label><p class="hint">一度に${RULES.atOnce}枚まで。たくさん選ぶと、iPhoneが写真を用意するまで少し待つことがあります。</p>
    ${list.length ? `<div class="three">${list.map((p, i) => `<button data-id="${p.id}"><img loading="lazy" src="${src(p.thumb)}" alt="${jpDate(p.at)}の写真 ${i + 1}枚目">${p.edited ? '<em>編集済み</em>' : ''}</button>`).join('')}</div>` : '<div class="empty"><p>まだ写真がありません。スマホの写真から選ぶか、「カメラ」で撮ると、ここに並びます。</p></div>'}
    <p class="hint">写真箱のカメラで撮った写真は、開いて「保存」を押すと、スマホの写真にも残ります。</p>`;
  $$(el, 'input').forEach(i => { i.onchange = () => run(null, async () => { const f = [...i.files]; if (!f.length) return; try { await addRecent(f); } finally { i.value = ''; } await changed(); await go('recent'); }); });
  // まとめて留める：押した順に選び、下のボタンで留める
  let pick = null; const cells = $$(el, '[data-id]'), bar = document.createElement('div'); bar.className = 'picking'; bar.hidden = true; bar.innerHTML = '<button class="sub">やめる</button><button class="main"></button>'; el.append(bar);
  const [stop, ok] = bar.children, show = () => {
    cells.forEach(b => { const n = pick ? pick.indexOf(b.dataset.id) : -1; if (pick) b.setAttribute('aria-pressed', n >= 0); else b.removeAttribute('aria-pressed'); b.dataset.n = n < 0 ? '' : n + 1; });
    bar.hidden = !pick; ok.disabled = !pick?.length; ok.textContent = pick?.length ? `${pick.length}枚を留める` : '留める写真を押す';
  };
  const many = el.querySelector('[data-many]'); if (many) many.onclick = () => run(null, async () => { if (!await store.me()) return go('office', 'login', { room: 'recent' }); pick = pick ? null : []; show(); });
  stop.onclick = () => { pick = null; show(); };
  ok.onclick = () => run(null, async () => addPins(pick.map(id => list.find(p => p.id === id)), await store.pins()));
  cells.forEach(b => { b.onclick = () => {
    if (!pick) return showRecent(list.find(p => p.id === b.dataset.id));
    const n = pick.indexOf(b.dataset.id); if (n >= 0) pick.splice(n, 1); else if (pick.length < RULES.pins) pick.push(b.dataset.id); else toast(`一度に選べるのは${RULES.pins}枚までです。`); show();
  }; });
}
async function showRecent(p) {
  const act = await sheet(`<img class="big full" src="${src(p.blob)}" alt="最近撮った写真"><p class="meta">${jpDate(p.at)} ${clock(p.at)}${p.edited ? '・<b>編集済み</b>' : ''}</p><div class="four"><button data-a="edit">${icon.edit}編集</button><button data-a="pin">${icon.pin}留める</button><button data-a="save">${icon.save}保存</button><button data-a="out">${icon.bin}消す</button></div>`,
    (d, close) => $$(d, '[data-a]').forEach(b => { b.onclick = () => close(b.dataset.a); }), 'photo');
  if (act === 'edit' && await editor(p, out => recent.put(out.blob, out.thumb, true))) { await changed(); await go('recent'); toast('編集した写真を、別の1枚として入れました。'); }
  if (act === 'save') await run(null, () => photo.saveToDevice(p.blob, fileName(p)));
  if (act === 'pin') {
    if (!await store.me()) return go('office', 'login', { room: 'recent' });
    await run(null, async () => { await addPins([p], await store.pins()); });
  }
  if (act === 'out' && await ask('この写真を消す？', 'ここから消えます。スマホに保存した写真は、そのまま残ります。', [['y', '消す', 'main'], ['', 'やめる']])) { await run(null, () => recent.drop(p.id)); await changed(); go('recent'); }
}

/* ==== 管理棟 ==== */
// 合言葉の欄には「見せる」を付ける。スマホは、伏せ字の欄だとひらがなを打てないため
const peek = '<button type="button" class="peek" aria-pressed="false">見せる</button>';
const field = (id, label, attr = '', hint = '') => `<div class="field"><label for="${id}">${label}</label><span><input id="${id}" ${attr}>${attr.includes('type="password"') ? peek : ''}</span>${hint ? `<small>${hint}</small>` : ''}</div>`;
document.addEventListener('click', e => { const b = e.target.closest('.peek'); if (!b) return; const i = b.previousElementSibling, on = i.type === 'password'; i.type = on ? 'text' : 'password'; b.textContent = on ? '隠す' : '見せる'; b.setAttribute('aria-pressed', on); i.focus(); });
// 部の合言葉は、はじめから見える欄にする（ひらがなでも打てる）
const clubField = 'type="text" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" required';
const newClub = clubField + ` minlength="${RULES.passMin}"`;
const newPass = `autocomplete="new-password" type="password" minlength="${RULES.passMin}" required`;
const val = (el, id) => el.querySelector('#' + id).value;
const form = (el, fn) => { const f = el.querySelector('form'); f.onsubmit = e => { e.preventDefault(); run(f.querySelector('.main:not([type=button])'), fn); }; };

// この端末の見え方。ログインしていなくても変えられる
function viewSetting(el) {
  const s = document.createElement('section'); s.className = 'narrow';
  s.innerHTML = '<h4>この端末の見え方</h4><div class="tabs"><button type="button" data-t="">街を撮る</button><button type="button" data-t="1">タイルで表示</button></div><p class="hint">タイルで表示にすると、動きのない一覧になります。</p>';
  const mark = () => $$(s, '[data-t]').forEach(b => b.setAttribute('aria-pressed', !!b.dataset.t === isTiles()));
  $$(s, '[data-t]').forEach(b => { b.onclick = () => { setView(!!b.dataset.t); mark(); toast(b.dataset.t ? 'タイルで表示にしました。' : '街を撮る表示にしました。'); }; });
  mark();
  const m = document.createElement('div');
  m.innerHTML = '<h4>街の動き</h4><div class="tabs"><button type="button" data-g="1">動かす</button><button type="button" data-g="">止める</button></div><p class="hint">スマホの傾きや指の動きに合わせて、街がほんの少しだけ動きます。傾きの値は、保存も送信もしません。</p>' + (took() ? `<p class="hint">今回の起動：${took()}</p>` : '') + '<p class="src">街の天気：<a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Weather data by Open-Meteo.com</a>（CC BY 4.0）。福岡市の天気だけを聞き、現在位置は送りません。</p>';
  const mk = () => $$(m, '[data-g]').forEach(b => b.setAttribute('aria-pressed', !!b.dataset.g === motion.on()));
  $$(m, '[data-g]').forEach(b => { b.onclick = async () => { await motion.set(!!b.dataset.g); mk(); toast(motion.on() ? '街が少し動くようにしました。' : '街の動きを止めました。'); }; });
  mk(); s.append(m); const h = document.createElement('button'); h.type = 'button'; h.className = 'sub'; h.textContent = '最初の案内をもう一度見る'; h.onclick = guide; s.append(h); el.append(s);
}
async function office(el, view, data) { await officeView(el, view, data); if (!view || view === 'login') viewSetting(el); }
async function officeView(el, view = '', data) {
  const me = await store.me();
  if (!me) return login(el, view === 'login' ? data : view ? { room: 'office', view, data } : null, data?.mode);
  if (view === 'login') return data?.room ? go(data.room, data.view, data.data) : drawers(el, me);
  return ({ share: shareView, addspot: spotForm, addcontest: contestForm, me: myself, staff: staffRoom }[view] || drawers)(el, me, data);
}
const inner = (el, title, html) => { el.innerHTML = `<button class="plain up">管理棟のメニューへ戻る</button>${html}`; el.dataset.title = title; el.querySelector('.up').onclick = () => go('office'); };

function login(el, next, mode = 'join') {
  const demo = CONFIG.preview ? '<p class="demo">これは見本です。部の合言葉は「さんぽ」です。本当に使う合言葉は入れないでください。</p>' : '';
  const T = { join: 'はじめて', back: '前に登録した', renew: '再設定' };
  if (!CONFIG.preview && location.hash === '#junbi') T.setup = '準備';
  el.dataset.title = { join: '登録する', back: 'ログイン', renew: '合言葉の再設定', setup: '準備' }[mode];
  el.innerHTML = `<div class="narrow"><div class="tabs">${Object.entries(T).map(([k, n]) => `<button data-m="${k}" aria-pressed="${k === mode}">${n}</button>`).join('')}</div>${demo}<form>
    ${{ join: '<p>最初の一回だけ、部の合言葉で入ります。次からこの端末では、何も聞かれません。</p>' + field('club', '部の合言葉', clubField, 'ひらがなでも入れられます。') + field('nick', 'ニックネーム', 'maxlength="12" autocomplete="username" required', '共有した写真に出ます。本名は使わないでください。') + field('pass', '自分の合言葉', newPass, `${RULES.passMin}文字以上。機種変更の時に使います。ひらがなは「見せる」を押すと打てます。`),
    back: '<p>機種変更をした時は、ここから戻れます。</p>' + field('nick', 'ニックネーム', 'maxlength="12" autocomplete="username" required') + field('pass', '自分の合言葉', 'type="password" autocomplete="current-password" required', 'ひらがなは「見せる」を押すと打てます。') + '<p class="hint">自分の合言葉を忘れた時は、係の人に「再設定」を頼んでください。</p>',
    renew: '<p>係の人が「再設定」の印を付けたら、ここで新しい合言葉を決められます。</p>' + field('club', '部の合言葉', clubField, 'ひらがなでも入れられます。') + field('nick', 'ニックネーム', 'maxlength="12" autocomplete="username" required') + field('pass', '新しい自分の合言葉', newPass, `${RULES.passMin}文字以上`),
    setup: '<p>写真箱を最初に開く時だけ使います。ここで登録した人が、最初の係になります。</p>' + field('key', '準備の鍵', 'type="password" autocomplete="off" required') + field('club', 'これから使う部の合言葉', newClub, `${RULES.passMin}文字以上`) + field('nick', 'ニックネーム', 'maxlength="12" autocomplete="username" required') + field('pass', '自分の合言葉', newPass, `${RULES.passMin}文字以上`) }[mode]}
    <button class="main wide">${{ join: '登録して入る', back: '入る', renew: '決めて入る', setup: '写真箱を始める' }[mode]}</button></form></div>`;
  $$(el, '[data-m]').forEach(b => { b.onclick = () => { login(el, next, b.dataset.m); viewSetting(el); document.getElementById('room-role').textContent = el.dataset.title; }; });
  form(el, async () => {
    const v = { key: el.querySelector('#key')?.value, club: el.querySelector('#club')?.value.trim(), nick: val(el, 'nick'), pass: val(el, 'pass') };
    const m = await store[{ join: 'join', back: 'login', renew: 'renew', setup: 'setup' }[mode]](v);
    await changed(); await go(next?.room || 'office', next?.view, next?.data); toast(`${m.nick}さん、ようこそ。`);
  });
}
async function drawers(el, me) {
  const n = me.staff ? (await store.reports()).length : 0;
  const D = [['share', '写真を共有する', '留めた10枚から、週に1枚'], ['addspot', 'スポットを登録する', '良かった場所を残す'], ['addcontest', '大会を登録する', '締切とリンクを残す'], ['me', '自分の登録', 'ニックネームと合言葉']];
  if (me.staff) D.push(['staff', '係の画面', n ? `気になる写真の知らせが${n}件` : '部員、合言葉、控え']);
  el.innerHTML = `<p class="hello">${esc(me.nick)}さんのメニュー</p><div class="tansu">${D.map(([v, t, s]) => `<button data-v="${v}"${v === 'staff' ? ` class="wide${n ? ' new' : ''}"` : ''}><b>${t}</b><span>${s}</span><i></i></button>`).join('')}</div>`;
  $$(el, '[data-v]').forEach(b => { b.onclick = () => go('office', b.dataset.v); });
}
async function shareView(el, me, data) {
  const [list, w, t] = await Promise.all([store.pins(), store.shareLeft(), store.theme()]);
  inner(el, '写真を共有する', `<p>${w.can ? '今週は、あと1枚共有できます。' : `今週の1枚は、もう共有しました。次は${jpDate(w.next.getTime())}（月）からです。`}共有した写真は、ログインしていない人も見られます。</p>${list.length ? `<div class="grid pick">${list.map((p, i) => `<label${p.maybe ? ' class="off"' : ''}><input type="radio" name="p" value="${p.id}"${p.maybe || !w.can ? ' disabled' : ''}${data?.id === p.id && w.can && !p.maybe ? ' checked' : ''}><img src="${src(p.thumb)}" alt="${i + 1}枚目">${p.maybe ? '<em class="m">大会かも</em>' : ''}</label>`).join('')}</div><label class="check"><input type="checkbox" id="odai-in"${w.can ? '' : ' disabled'}><span>今週のお題「${esc(t.words)}」で撮った写真</span></label><button class="main wide"${w.can ? '' : ' disabled'}>この写真を共有する</button>` : '<div class="empty"><p>先に、写真店で写真を留めてください。</p><button class="main" data-care>写真店へ</button></div>'}`);
  const c = el.querySelector('[data-care]'); if (c) { c.onclick = () => go('care'); return; }
  const b = el.querySelector('.main.wide');
  b.onclick = () => run(b, async () => {
    const id = el.querySelector('[name=p]:checked')?.value; if (!id) throw new Error('共有する写真を選んでください。');
    const p = list.find(x => x.id === id), themed = el.querySelector('#odai-in').checked;
    const a = await sheet(`<h3>載せる前に、よく見てください</h3><img class="big" src="${src(p.blob)}" alt="共有する写真"><p>人の顔、名札、制服、家の近くが分かるものは、写っていませんか？</p><div class="col"><button class="main" data-v="ok">どれも写っていない</button><button class="sub" data-v="agree">人が写っているが、本人の了解を取った</button><button class="sub" data-v="stop">写っている・自信がない</button></div>`, (d, close) => $$(d, '[data-v]').forEach(x => { x.onclick = () => close(x.dataset.v); }));
    if (a === 'stop') return toast('共有をやめました。編集の切り抜きで、写っている所を外すこともできます。');
    if (!a) return;
    if (a === 'agree' && !await ask('名札、制服、家の近くは？', '人のほかに、名札、制服、家の近くが分かるものは写っていませんか？', [['y', '写っていない', 'main'], ['', '写っている・自信がない']])) return toast('共有をやめました。');
    await store.share(id, a, themed); await changed(); await go('share'); toast('共有しました。みんなの写真に並びました。');
  });
}
const OSM = '<p class="src">場所のデータ：© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a>（ODbL）、Overture Maps Foundation</p>';
async function spotForm(el, me, s) {
  let at = s?.lat ? [s.lat, s.lon] : null;
  inner(el, s ? 'スポットを直す' : 'スポットを登録する', `<form class="two"><div><p class="hint">地図をさわって、場所を選んでください。</p><div id="map"></div>${OSM}</div><div>${field('name', '名前', `maxlength="30" required value="${esc(s?.name)}"`)}${field('note', 'ひとこと', `maxlength="80" value="${esc(s?.note)}"`, 'おすすめの時間や、撮れるもの')}<h4>種類</h4><div class="chips" role="group" aria-label="種類">${KINDS.filter(k => k[0]).map(([k]) => `<label><input type="radio" name="kind" value="${k}"${s?.kind === k ? ' checked' : ''}><span>${k}</span></label>`).join('')}</div><p class="hint">人の家や、入ってはいけない場所は登録しないでください。</p><button class="main wide">${s ? '直す' : '登録する'}</button>${s ? '<button type="button" class="plain" data-rm>このスポットを消す</button>' : ''}</div></form>`);
  const m = drawMap(el.querySelector('#map'), [], { at, onpick: (a, o) => { if (!inArea(a, o)) return; at = [a, o]; m.mark(a, o); }, onlocate: b => run(b, () => new Promise((ok, ng) => navigator.geolocation ? navigator.geolocation.getCurrentPosition(p => { const { latitude: a, longitude: o } = p.coords; if (!inArea(a, o)) return ng(new Error('いまいる所は、地図の範囲の外です。')); at = [a, o]; m.mark(a, o, true); ok(); }, () => ng(new Error('位置情報を使えませんでした。')), { enableHighAccuracy: true, timeout: 15000 }) : ng(new Error('この端末では位置情報を使えません。')))) }); if (at) m.mark(...at);
  form(el, async () => { if (!at) throw new Error('地図から場所を選んでください。'); await store.saveSpot({ id: s?.id, name: val(el, 'name'), note: val(el, 'note'), kind: el.querySelector('[name=kind]:checked')?.value || '', lat: at[0], lon: at[1] }); await changed(); await go('spot'); toast(s ? '直しました。' : '登録しました。'); });
  if (s) el.querySelector('[data-rm]').onclick = () => run(null, async () => { if (await ask('このスポットを消す？', s.name, [['y', '消す', 'main'], ['', 'やめる']])) { await store.delSpot(s.id); await changed(); go('spot'); } });
}
async function contestForm(el, me, c) {
  inner(el, c ? '大会を直す' : '大会を登録する', `<form class="narrow"><p>大会の公式ページを見て、書き写してください。説明文や画像は、コピーしないでください。</p>${field('name', '大会の名前', `maxlength="60" required value="${esc(c?.name)}"`)}${field('end', '締切', `type="date" required value="${esc(c?.end)}"`)}${field('theme', 'テーマ', `maxlength="60" value="${esc(c?.theme)}"`)}${field('url', '公式ページのリンク', `type="url" inputmode="url" placeholder="https://" required value="${esc(c?.url)}"`)}<h4>タグ</h4>${chips(TAGS, c?.tags || [], 'タグ')}<button class="main wide">${c ? '直す' : '登録する'}</button>${c ? '<button type="button" class="plain" data-rm>この大会を消す</button>' : ''}</form>`);
  form(el, async () => { await store.saveContest({ id: c?.id, name: val(el, 'name'), end: val(el, 'end'), theme: val(el, 'theme'), url: val(el, 'url'), tags: picked(el) }); await changed(); await go('contest'); toast(c ? '直しました。' : '登録しました。'); });
  if (c) el.querySelector('[data-rm]').onclick = () => run(null, async () => { if (await ask('この大会を消す？', c.name, [['y', '消す', 'main'], ['', 'やめる']])) { await store.delContest(c.id); await changed(); go('contest'); } });
}
async function myself(el, me) {
  inner(el, '自分の登録', `<div class="narrow"><form id="f1">${field('nick', 'ニックネーム', `maxlength="12" required value="${esc(me.nick)}"`, '変えても、写真とのつながりは切れません。')}<button class="main">変える</button></form><form id="f2"><h4>自分の合言葉を変える</h4>${field('old', 'いまの合言葉', 'type="password" autocomplete="current-password" required')}${field('pass', '新しい合言葉', newPass, `${RULES.passMin}文字以上`)}<button class="main">変える</button></form><button class="sub" data-out>この端末からログアウトする</button><section><h4>写真箱をやめる</h4><p>卒業や退部の時に使います。留めた写真は消えます。共有した写真は、残すか消すかを選べます。</p><button class="sub" data-leave>やめる手続きへ</button></section></div>`);
  el.querySelector('[data-leave]').onclick = () => run(null, async () => {
    const v = await ask('写真箱をやめる？', 'やめると、この登録では入れなくなります。戻る時は、係の人に頼んでください。', [['keep', '共有した写真は残してやめる'], ['delete', '共有した写真も消してやめる'], ['', 'やめない', 'main']]);
    if (v) { await store.leave(v); await changed(); go('office'); toast('ありがとうございました。'); }
  });
  const on = (id, fn) => { const f = el.querySelector(id); f.onsubmit = e => { e.preventDefault(); run(f.querySelector('.main'), fn); }; };
  on('#f1', async () => { await store.rename(val(el, 'nick')); await go('office', 'me'); toast('ニックネームを変えました。'); });
  on('#f2', async () => { await store.repass(val(el, 'old'), val(el, 'pass')); await go('office', 'me'); toast('合言葉を変えました。'); });
  el.querySelector('[data-out]').onclick = () => run(null, async () => { if (await ask('ログアウトする？', '次に入る時は、ニックネームと自分の合言葉が必要です。', [['y', 'ログアウトする', 'main'], ['', 'やめる']])) { await store.logout(); await changed(); go('office'); } });
}
async function staffRoom(el, me) {
  const [ms, rs, lg] = [await store.members(), await store.reports(), await store.log()];
  inner(el, '係の画面', `<section><h4>気になる写真の知らせ</h4>${rs.length ? `<ul class="cards">${rs.map(r => `<li class="rep"><img src="${src(r.photo.thumb)}" alt="知らせのあった写真"><div><p><b>${esc(r.why)}</b></p><p>${esc(r.photo.nick)}さんの写真　${jpDate(r.at)}</p><div class="row wrap"><button class="main" data-kill="${r.photo.id}">写真を消す</button><button class="sub" data-done="${r.id}">問題なし</button></div></div></li>`).join('')}</ul>` : '<p class="hint">いまは知らせがありません。</p>'}</section>
    <section><h4>部員</h4><ul class="lines mem">${ms.map(m => `<li><b>${esc(m.nick)}</b><span>${[m.staff && '係', !m.active && '利用停止中', m.reset && '再設定待ち'].filter(Boolean).join('・')}</span><button class="sub" data-mem="${m.id}">変える</button></li>`).join('')}</ul></section>
    <section class="narrow"><h4>部の合言葉を変える</h4><form id="fc">${field('club', '新しい部の合言葉', newClub, '年度替わりや、外に漏れた時に変えます。もう登録した部員には影響しません。')}<button class="main">変える</button></form></section>
    <section class="narrow"><h4>控えをダウンロード</h4><p>記録と共有写真を、暗号化した1つのファイルにします。留めた写真は入りません。</p><form id="fb">${field('key', '控えの鍵', 'type="password" autocomplete="off" minlength="12" required', '12文字以上。忘れると、誰にも開けません。控えとは別の場所に書いておいてください。')}<button class="main">控えをダウンロード</button></form></section>
    <section><h4>操作の記録</h4><ul class="log">${lg.map(l => `<li><span>${jpDate(l.at).slice(5)} ${clock(l.at)}</span>${esc(l.nick)}　${esc(l.what)}</li>`).join('')}</ul></section>`);
  const re = () => go('office', 'staff');
  $$(el, '[data-kill]').forEach(b => { b.onclick = () => run(b, async () => { if (await ask('この写真を消す？', 'みんなの画面から消えます。', [['y', '消す', 'main'], ['', 'やめる']])) { await store.unshare(b.dataset.kill); await changed(); await re(); toast('消しました。'); } }); });
  $$(el, '[data-done]').forEach(b => { b.onclick = () => run(b, async () => { await store.closeReport(b.dataset.done); re(); }); });
  $$(el, '[data-mem]').forEach(b => { b.onclick = () => run(b, async () => {
    const m = ms.find(x => x.id === b.dataset.mem);
    const v = await ask(`${m.nick}さん`, '合言葉の再設定は、本人から頼まれた時だけ付けてください。', [['reset', '合言葉の「再設定」の印を付ける'], ['staff', m.staff ? '係から外す' : '係にする'], ['active', m.active ? '利用を止める' : '利用を再開する'], ['', 'やめる']]);
    if (!v) return; await store.setMember(m.id, { [v]: v === 'reset' ? true : !m[v] }); await changed(); await (await store.me())?.staff ? re() : go('office');
  }); });
  el.querySelector('#fc').onsubmit = e => { e.preventDefault(); run(e.submitter, async () => { await store.setClub(val(el, 'club').trim()); await re(); toast('部の合言葉を変えました。'); }); };
  el.querySelector('#fb').onsubmit = e => { e.preventDefault(); run(e.submitter, async () => { const f = await lock(await store.backup(), val(el, 'key')); await photo.saveToDevice(f, `shashinbako-hikae-${today()}.json`); toast('控えを保存しました。'); }); };
}

export const ROOMS = { spot: tower, care, share: hill, contest: port, office, recent: recentView };
