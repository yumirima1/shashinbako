import { CONFIG } from './config.js';
// 本番のデータ置き場。判定はすべてサーバーが行い、ここは頼むだけ。
// ログインの印は、この端末の中（localStorage）に置く。
const KEY = 'shashinbako.token', kept = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
let token = kept();
const keep = t => { token = t || null; try { t ? localStorage.setItem(KEY, t) : localStorage.removeItem(KEY); } catch { /* 保存できない端末では、閉じるまで有効 */ } };
export class Rule extends Error {}
async function call(name, args = {}, files) {
  let body = JSON.stringify({ ...args, token });
  if (files) { const f = new FormData(); f.append('json', body); f.append('blob', files.blob, 'p.jpg'); f.append('thumb', files.thumb, 's.jpg'); body = f; }
  let r, j; try { r = await fetch(CONFIG.api + '/' + name, { method: 'POST', body, credentials: 'omit' }); j = await r.json(); } catch { throw new Rule('つながりませんでした。電波のよい所で、もう一度ためしてください。'); }
  if (!r.ok) throw new Rule(j.error || 'うまくいきませんでした。');
  if (j.token !== undefined) keep(j.token); return j.ok;
}
const pic = ({ url, thumbUrl, ...p }) => ({ ...p, blob: url, thumb: thumbUrl });
const get = async u => { const r = await fetch(u); if (!r.ok) throw new Rule('写真を取り出せませんでした。'); return r.blob(); };

export const start = async () => {};
export const me = () => call('me');
export const setup = v => call('setup', v);
export const join = v => call('join', v), login = v => call('login', v), renew = v => call('renew', v), logout = () => call('logout');
export const rename = nick => call('rename', { nick }), repass = (old, pass) => call('repass', { old, pass }), leave = photos => call('leave', { photos });

export const pins = async () => (await call('pins')).map(pic);
export const pin = ({ blob, thumb, tags, maybe }, replace) => call('pin', { tags, maybe, replace }, { blob, thumb });
export const label = (id, v) => call('label', { id, ...v });
export const edited = (id, files) => call('edited', { id }, files);
export const unpin = id => call('unpin', { id });

export const shared = async () => (await call('shared')).map(pic);
export const shareLeft = async () => { const r = await call('shareLeft'); return { can: r.can, next: new Date(r.next) }; };
export const share = (id, checked, theme) => call('share', { id, checked, theme });
export const theme = () => call('theme'), addTheme = words => call('addTheme', { words }), delTheme = id => call('delTheme', { id }), nextTheme = () => call('nextTheme');
export const unshare = id => call('unshare', { id });
export const addNote = (id, words) => call('addNote', { id, words }), delNote = id => call('delNote', { id });
export const report = (id, why) => call('report', { id, why });

export const contests = () => call('contests'), saveContest = c => call('saveContest', c), delContest = id => call('delContest', { id }), stamp = (id, on) => call('stamp', { id, on });
export const spots = () => call('spots'), saveSpot = s => call('saveSpot', s), delSpot = id => call('delSpot', { id }), want = (id, on) => call('want', { id, on });

export const members = () => call('members'), setMember = (id, ch) => call('setMember', { id, ...ch }), setClub = club => call('setClub', { club });
export const reports = async () => (await call('reports')).map(r => ({ ...r, photo: pic(r.photo) })), closeReport = id => call('closeReport', { id });
export const log = () => call('log');
export async function backup() {
  const b = await call('backup'), out = [];
  for (const { url, thumbUrl, ...s } of b.shared) out.push({ ...s, blob: await get(url), thumb: await get(thumbUrl) });
  return { ...b, shared: out };
}
