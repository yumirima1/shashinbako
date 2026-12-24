import { pack, open } from './photo.js';
import { CONFIG } from './config.js';

// 最近撮ったもの。この端末のブラウザの中だけに置き、サーバーへは送らない。
// 「留める」を押した写真だけが、store を通ってサーバーへ行く。
const name = CONFIG.preview ? 'shashinbako-mihon-recent' : 'shashinbako-recent';
let list = null, db = null;
const req = r => new Promise((ok, ng) => { r.onsuccess = () => ok(r.result); r.onerror = () => ng(r.error); });
const base = () => new Promise(ok => { try { const r = indexedDB.open(name, 1); r.onupgradeneeded = () => r.result.createObjectStore('p', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => ok(null); } catch { ok(null); } });
async function ready() {
  if (list) return;
  db = await base();
  try { list = db ? await req(db.transaction('p').objectStore('p').getAll()) : []; } catch { list = []; }
}
export async function all() { await ready(); return [...list].sort((a, b) => b.at - a.at); }
export async function put(blob, thumb, edited = false, at = Date.now()) {
  await ready(); const p = { id: crypto.randomUUID(), at, blob, thumb, edited }; list.push(p);
  try { if (db) await req(db.transaction('p', 'readwrite').objectStore('p').put(p)); }
  catch { throw new Error('この端末の空きが足りないため、開いている間だけ並びます。早めに保存してください。'); }
  return p;
}
// 元の大きさのまま置く。一覧には小さい絵を使う
export async function add(file) { const b = await open(file), { thumb } = await pack(b); b.close(); return put(file, thumb); }
export async function drop(id) { await ready(); list = list.filter(p => p.id !== id); if (db) await req(db.transaction('p', 'readwrite').objectStore('p').delete(id)); }
