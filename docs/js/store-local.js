import { RULES, TAGS, KINDS } from './config.js';
import { SPOTS } from './spots.js';
import { prepared } from './themes.js';
import { week, nextMonday, today, jpDate } from './time.js';
import { seed } from './sample.js';

// 見本用のデータ置き場。この端末のブラウザの中だけに保存する。
// 本番では、同じ関数を持つサーバー版に差し替える（権限と上限は、必ずサーバー側でも判定する）。

export class Rule extends Error {}
const no = m => { throw new Rule(m); };
let S = null, db = null;
const id = () => crypto.randomUUID();
const box = () => new Promise(ok => { try { const r = indexedDB.open('shashinbako-mihon', 1); r.onupgradeneeded = () => r.result.createObjectStore('s'); r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => ok(null); } catch { ok(null); } });
const req = r => new Promise((ok, ng) => { r.onsuccess = () => ok(r.result); r.onerror = () => ng(r.error); });

export async function start() {
  db = await box();
  try { S = db && await req(db.transaction('s').objectStore('s').get('state')); } catch { S = null; }
  if (S?.v !== 2) { S = await seed(hash, id); await save(); }
  if (!S.weeks) { // 前の見本を開いたことのある端末に、新しいスポットとお題を足す
    const by = S.members[0].id, mine = S.spots.filter(s => s.by === S.me || !SPOTS.some(x => x[0] === s.name)); S.spots = [...mine, ...SPOTS.filter(x => !mine.some(s => s.name === x[0])).map(([name, kind, lat, lon, note]) => ({ id: id(), by, name, kind, lat, lon, note }))];
    const w = nextMonday().getTime() - 6048e5; S.weeks = [7, 14].map(d => ({ week: today(w - d * 864e5), words: prepared(today(w - d * 864e5)) })); S.themes = [{ id: id(), by: S.members[1].id, words: '湯気のあるもの', at: Date.now() }]; await save();
  }
}
async function save(entry) {
  if (entry) { S.log.unshift({ at: Date.now(), who: S.me, what: entry }); S.log.length = Math.min(S.log.length, 300); }
  try { if (db) { const t = db.transaction('s', 'readwrite'); t.objectStore('s').put(S, 'state'); await new Promise((ok, ng) => { t.oncomplete = ok; t.onerror = t.onabort = () => ng(t.error); }); } }
  catch { /* 保存できない端末では、開いている間だけ使える */ }
}
async function hash(pass, salt = crypto.getRandomValues(new Uint8Array(16))) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
  return { salt, bits: new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 200000 }, k, 256)) };
}
const same = async (pass, h) => { const b = (await hash(pass, h.salt)).bits; return b.every((v, i) => v === h.bits[i]); };

const member = i => S.members.find(m => m.id === i);
const nickOf = i => member(i)?.nick ?? '（退部した部員）';
const user = () => { const m = member(S.me); if (!m) no('管理棟でログインしてください。'); if (!m.active) no('この登録は、いま利用が止められています。'); return m; };
const staff = () => { const m = user(); if (!m.staff) no('これは係だけができます。'); return m; };
const owns = by => { const m = user(); if (by !== m.id && !m.staff) no('自分が載せたものだけ変えられます。'); return m; };
const text = (v, max, label, need = true) => { v = String(v ?? '').trim(); if (need && !v) no(`${label}を入れてください。`); if ([...v].length > max) no(`${label}は${max}文字までです。`); return v; };
const tagsOf = t => [...new Set(t || [])].filter(x => TAGS.includes(x));

/* ---- 入り口 ---- */
function gate() { const l = S.lock; if (l.until > Date.now()) no(`続けて間違えたので、あと${Math.ceil((l.until - Date.now()) / 6e4)}分お休みです。`); }
async function miss(m) { const l = S.lock; if (++l.n >= RULES.tries) { l.n = 0; l.until = Date.now() + RULES.lockMinutes * 6e4; } await save(); no(m); }
const nickOk = (nick, self) => { nick = text(nick, 12, 'ニックネーム').normalize('NFKC'); if (S.members.some(m => m.id !== self && m.nick.toLowerCase() === nick.toLowerCase())) no('そのニックネームは、ほかの部員が使っています。'); return nick; };
const passOk = p => { if ([...String(p)].length < RULES.passMin) no(`自分の合言葉は${RULES.passMin}文字以上にしてください。`); return p; };
const pub = m => m && { id: m.id, nick: m.nick, staff: m.staff, active: m.active, reset: m.reset };

export const me = async () => { const m = member(S.me); return m?.active ? pub(m) : null; };
export async function checkClub(club) { gate(); if (!await same(club, S.club)) await miss('部の合言葉が違います。'); S.lock.n = 0; await save(); }
export async function join({ club, nick, pass }) {
  await checkClub(club); nick = nickOk(nick); passOk(pass);
  const m = { id: id(), nick, pass: await hash(pass), staff: !S.members.some(x => x.staff && x.active), active: true, reset: false };
  S.members.push(m); S.me = m.id; await save('登録した'); return pub(m);
}
export async function login({ nick, pass }) {
  gate(); const m = S.members.find(x => x.nick.toLowerCase() === String(nick).trim().normalize('NFKC').toLowerCase());
  if (!m || !m.pass || m.reset || !await same(pass, m.pass)) await miss('ニックネームか合言葉が違います。');
  if (!m.active) no('この登録は、いま利用が止められています。係の人に聞いてください。');
  S.lock.n = 0; S.me = m.id; await save('ログインした'); return pub(m);
}
// 「再設定」の印が付いた人だけ、新しい合言葉を決められる。ニックネームは公開されるので、部の合言葉も確かめる
export async function renew({ club, nick, pass }) {
  await checkClub(club); const m = S.members.find(x => x.nick.toLowerCase() === String(nick).trim().normalize('NFKC').toLowerCase());
  if (!m || !m.reset || !m.active) await miss('この名前には「再設定」の印が付いていません。係の人に頼んでください。');
  m.pass = await hash(passOk(pass)); m.reset = false; S.me = m.id; await save('合言葉を再設定した'); return pub(m);
}
export async function leave(photos) {
  const m = user(); if (!['keep', 'delete'].includes(photos)) no('共有した写真を残すか消すかを選んでください。');
  if (m.staff && S.members.filter(x => x.staff && x.active).length === 1) no('最後の一人の係は、やめられません。先に、ほかの人を係にしてください。');
  m.active = false; S.pins = S.pins.filter(p => p.by !== m.id);
  if (photos === 'delete') { const gone = S.shared.filter(p => p.by === m.id).map(p => p.id); S.shared = S.shared.filter(p => p.by !== m.id); S.notes = S.notes.filter(n => !gone.includes(n.photo)); }
  await save('写真箱をやめた'); S.me = null; await save();
}
export async function logout() { S.me = null; await save(); }
export async function rename(nick) { const m = user(); m.nick = nickOk(nick, m.id); await save('ニックネームを変えた'); }
export async function repass(old, pass) { const m = user(); gate(); if (!await same(old, m.pass)) await miss('いまの合言葉が違います。'); m.pass = await hash(passOk(pass)); await save('自分の合言葉を変えた'); }

/* ---- 写真店 ---- */
const own = pid => { const m = user(), p = S.pins.find(x => x.id === pid && x.by === m.id); if (!p) no('写真が見つかりません。'); return p; };
export const pins = async () => { const m = user(); return S.pins.filter(p => p.by === m.id).sort((a, b) => b.at - a.at); };
export async function pin({ blob, thumb, tags, maybe }, replace) {
  const m = user(); if (blob.size > RULES.bytes) no('写真が大きすぎます。');
  if (replace) { own(replace); S.pins = S.pins.filter(p => p.id !== replace); }
  if (S.pins.filter(p => p.by === m.id).length >= RULES.pins) no(`留められるのは${RULES.pins}枚までです。`);
  const p = { id: id(), by: m.id, at: Date.now(), blob, thumb, tags: tagsOf(tags), maybe: !!maybe, edited: false };
  S.pins.push(p); await save('写真を留めた'); return p;
}
export async function label(pid, { tags, maybe }) { const p = own(pid); if (tags) p.tags = tagsOf(tags); if (maybe !== undefined) p.maybe = !!maybe; await save(); }
export async function edited(pid, { blob, thumb }) { const p = own(pid); if (blob.size > RULES.bytes) no('写真が大きすぎます。'); Object.assign(p, { blob, thumb, edited: true }); await save('写真を編集した'); }
export async function unpin(pid) { own(pid); S.pins = S.pins.filter(p => p.id !== pid); await save('写真を外した'); }

/* ---- アパート ---- */
export async function shared() {
  const m = member(S.me);
  return S.shared.map(p => ({ ...p, nick: nickOf(p.by), mine: p.by === m?.id, can: p.by === m?.id || !!m?.staff, notes: S.notes.filter(n => n.photo === p.id).map(n => ({ ...n, nick: nickOf(n.by), can: n.by === m?.id || !!m?.staff })) })).sort((a, b) => b.at - a.at);
}
/* ---- 毎週のお題。サーバーと同じ決まりで選ぶ ---- */
const monday = () => today(nextMonday().getTime() - 6048e5);
async function odai(again) {
  const w = monday(), old = S.weeks.find(x => x.week === w); if (old && !again) return old;
  const x = S.themes.filter(t => t.at < nextMonday().getTime() - 6048e5).sort((a, b) => a.at - b.at)[0]; if (x) S.themes = S.themes.filter(t => t !== x);
  let words = x?.words; for (let i = 0; !words || (!x && words === old?.words); i++) words = prepared(w, i);
  S.weeks = [{ week: w, words, by: x?.by }, ...S.weeks.filter(t => t.week !== w)]; await save(); return S.weeks[0];
}
export async function theme() { const m = member(S.me), w = await odai(); return { week: w.week, words: w.words, nick: w.by && nickOf(w.by), wait: m ? S.themes.map(t => ({ id: t.id, words: t.words, nick: nickOf(t.by), mine: t.by === m.id, can: t.by === m.id || m.staff })) : [], past: S.weeks.filter(t => t.week < w.week).slice(0, 12).map(({ week, words }) => ({ week, words })) }; }
export async function addTheme(words) { const m = user(); words = text(words, 24, 'お題'); if (S.themes.filter(t => t.by === m.id).length >= 3) no('順番を待てるお題は、一人3つまでです。'); if (S.themes.some(t => t.words === words)) no('同じお題が、もう順番を待っています。'); S.themes.push({ id: id(), by: m.id, words, at: Date.now() }); await save('お題を足した'); }
export async function delTheme(tid) { const t = S.themes.find(x => x.id === tid); if (!t) return; owns(t.by); S.themes = S.themes.filter(x => x.id !== tid); await save('お題を消した'); }
export async function nextTheme() { staff(); await odai(true); await save('今週のお題を変えた'); }

export const shareLeft = async () => { const m = user(); return { can: !S.shared.some(p => p.by === m.id && week(p.at) === week(Date.now())), next: nextMonday() }; };
export async function share(pid, checked, themed) {
  const p = own(pid);
  if (!checked) no('載せる前の確認をしてください。');
  if (p.maybe) no('「大会に出すかも」の写真は公開できません。');
  if (!(await shareLeft()).can) no(`共有は週に1枚です。次は${jpDate(nextMonday().getTime())}からです。`);
  const s = { id: id(), by: p.by, at: Date.now(), blob: p.blob, thumb: p.thumb, edited: p.edited, tags: p.tags, theme: themed ? (await odai()).words : '' };
  S.shared.push(s); await save('写真を共有した'); return s;
}
export async function unshare(sid) { const s = S.shared.find(x => x.id === sid); if (!s) no('写真が見つかりません。'); owns(s.by); S.shared = S.shared.filter(x => x.id !== sid); S.notes = S.notes.filter(n => n.photo !== sid); S.reports.forEach(r => { if (r.photo === sid) r.done = true; }); await save('共有した写真を消した'); }
export async function addNote(sid, words) { const m = user(); if (!S.shared.some(x => x.id === sid)) no('写真が見つかりません。'); S.notes.push({ id: id(), photo: sid, by: m.id, at: Date.now(), text: text(words, 60, 'ひとこと') }); await save('付箋を貼った'); }
export async function delNote(nid) { const n = S.notes.find(x => x.id === nid); if (!n) return; owns(n.by); S.notes = S.notes.filter(x => x.id !== nid); await save('付箋をはがした'); }
export async function report(sid, why) { if (!S.shared.some(x => x.id === sid)) no('写真が見つかりません。'); if (S.reports.filter(r => !r.done && r.photo === sid).length < 5) S.reports.push({ id: id(), photo: sid, at: Date.now(), why: text(why, 200, '理由'), done: false }); await save(); }

/* ---- 掲示板 ---- */
export async function contests() {
  const m = member(S.me), t = today();
  return S.contests.map(c => ({ ...c, can: c.by === m?.id || !!m?.staff, stamp: S.stamps.find(s => s.contest === c.id && s.by === m?.id)?.at, over: c.end < t }))
    .sort((a, b) => a.over - b.over || (a.over ? b.end.localeCompare(a.end) : a.end.localeCompare(b.end)));
}
export async function saveContest(c) {
  const m = user(); let url; try { url = new URL(String(c.url).trim()); } catch { no('公式ページのリンクを、https:// から入れてください。'); }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') no('公式ページのリンクを、https:// から入れてください。');
  if (!/^\d{4}-\d\d-\d\d$/.test(c.end) || isNaN(Date.parse(c.end))) no('締切の日を入れてください。');
  const v = { name: text(c.name, 60, '大会の名前'), end: c.end, theme: text(c.theme, 60, 'テーマ', false), url: url.href, tags: tagsOf(c.tags) };
  if (c.id) { const o = S.contests.find(x => x.id === c.id); if (!o) no('大会が見つかりません。'); owns(o.by); Object.assign(o, v); await save('大会を直した'); }
  else { S.contests.push({ id: id(), by: m.id, ...v }); await save('大会を登録した'); }
}
export async function delContest(cid) { const c = S.contests.find(x => x.id === cid); if (!c) return; owns(c.by); S.contests = S.contests.filter(x => x.id !== cid); S.stamps = S.stamps.filter(s => s.contest !== cid); await save('大会を消した'); }
export async function stamp(cid, on) { const m = user(); S.stamps = S.stamps.filter(s => !(s.contest === cid && s.by === m.id)); if (on) S.stamps.push({ contest: cid, by: m.id, at: Date.now() }); await save(); }

/* ---- 灯台 ---- */
export async function spots() { const m = member(S.me); return S.spots.map(s => ({ ...s, can: !!m && (s.by === m.id || m.staff), want: !!m && !!S.wants?.some(w => w.spot === s.id && w.by === m.id) })); }
export async function want(sid, on) { const m = user(); if (on && !S.spots.some(s => s.id === sid)) no('スポットが見つかりません。'); S.wants = (S.wants || []).filter(w => !(w.spot === sid && w.by === m.id)); if (on) S.wants.push({ spot: sid, by: m.id, at: Date.now() }); await save(); }
export async function saveSpot(s) {
  const m = user(); if (!(s.lat > 33.41 && s.lat < 33.74 && s.lon > 130.04 && s.lon < 130.53)) no('地図の中から、場所を選んでください。');
  const v = { name: text(s.name, 30, '名前'), note: text(s.note, 80, 'ひとこと', false), kind: KINDS.some(k => k[0] === s.kind) ? s.kind : '', lat: +s.lat.toFixed(5), lon: +s.lon.toFixed(5) };
  if (s.id) { const o = S.spots.find(x => x.id === s.id); if (!o) no('スポットが見つかりません。'); owns(o.by); Object.assign(o, v); await save('スポットを直した'); }
  else { S.spots.push({ id: id(), by: m.id, ...v }); await save('スポットを登録した'); }
}
export async function delSpot(sid) { const s = S.spots.find(x => x.id === sid); if (!s) return; owns(s.by); S.spots = S.spots.filter(x => x.id !== sid); S.wants = (S.wants || []).filter(w => w.spot !== sid); await save('スポットを消した'); }

/* ---- 係の画面 ---- */
export const members = async () => { staff(); return S.members.map(pub); };
export async function setMember(mid, ch) {
  staff(); const m = member(mid); if (!m) no('部員が見つかりません。');
  const last = m.staff && m.active && S.members.filter(x => x.staff && x.active).length === 1;
  if (last && (ch.staff === false || ch.active === false)) no('最後の一人の係は、外したり止めたりできません。');
  for (const k of ['staff', 'active', 'reset']) if (k in ch) m[k] = !!ch[k];
  await save(`${m.nick}：${'staff' in ch ? ch.staff ? '係にした' : '係から外した' : 'active' in ch ? ch.active ? '利用を再開した' : '利用を止めた' : '再設定の印を付けた'}`);
}
export async function setClub(p) { staff(); if ([...String(p)].length < RULES.passMin) no(`部の合言葉は${RULES.passMin}文字以上にしてください。`); S.club = await hash(p); await save('部の合言葉を変えた'); }
export async function reports() { staff(); const all = await shared(); return S.reports.filter(r => !r.done).map(r => ({ ...r, photo: all.find(p => p.id === r.photo) })).filter(r => r.photo); }
export async function closeReport(rid) { staff(); const r = S.reports.find(x => x.id === rid); if (r) r.done = true; await save('知らせに対応した'); }
export const log = async () => { staff(); return S.log.slice(0, 60).map(l => ({ ...l, nick: l.who ? nickOf(l.who) : '見本' })); };
// 控えに入れるのは、記録と共有写真だけ。留めた写真と合言葉のハッシュは入れない
export async function backup() { staff(); await save('控えをダウンロードした'); const { shared, notes, contests, stamps, spots, reports, log, themes, weeks, wants = [] } = S; return { at: Date.now(), members: S.members.map(pub), shared, notes, contests, stamps, spots, reports, log, themes, weeks, wants }; }
