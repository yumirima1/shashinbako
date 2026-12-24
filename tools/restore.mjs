// 控えを、空の Supabase に戻す。係のパソコンで動かす。
//   npm install postgres@3.4.7
//   DB_URL=... SUPABASE_URL=... SECRET_KEY=... BACKUP_KEY=控えの鍵 node tools/restore.mjs 控え.json
// 合言葉は控えに入っていないので、戻した後は全員に「再設定」の印が付く。
import fs from 'node:fs/promises'; import { randomUUID } from 'node:crypto';
import postgres from 'postgres'; import { unlock } from '../docs/js/backup.js';
const { DB_URL, SUPABASE_URL, SECRET_KEY, BACKUP_KEY } = process.env, file = process.argv[2];
if (!DB_URL || !SUPABASE_URL || !SECRET_KEY || !BACKUP_KEY || !file) { console.error('DB_URL、SUPABASE_URL、SECRET_KEY、BACKUP_KEY と、控えのファイルが要ります。'); process.exit(1); }
const b = await unlock(await fs.readFile(file, 'utf8'), BACKUP_KEY); if (b.v !== 2) throw new Error('本番の写真箱の控えではありません。');
const sql = postgres(DB_URL, { prepare: false, max: 1 });
const call = (path, init) => fetch(`${SUPABASE_URL}/storage/v1${path}`, { ...init, headers: { apikey: SECRET_KEY, authorization: `Bearer ${SECRET_KEY}`, ...init.headers } });
const put = async (path, blob) => { const r = await call(`/object/photos/${path}`, { method: 'POST', body: blob, headers: { 'content-type': 'image/jpeg' } }); if (!r.ok) throw new Error(`写真を入れられません（${r.status}）`); };
const sent = [];
try {
  const [{ n }] = await sql`select (select count(*) from hako.members) + (select count(*) from hako.settings) as n`; if (+n) throw new Error('空ではないので、戻しません。');
  const photos = [];
  for (const { blob, thumb, ...s } of b.shared) {
    const name = `shared/${randomUUID()}`, path = `${name}.jpg`, thumb_path = `${name}-s.jpg`; sent.push(path, thumb_path);
    await put(path, blob); await put(thumb_path, thumb); photos.push({ ...s, path, thumb_path });
  }
  await sql.begin(async t => {
    const all = async (table, rows) => { for (const r of rows) await t`insert into ${t('hako.' + table)} ${t(r)}`; };
    await all('members', b.members.map(m => ({ ...m, reset: true })));
    for (const p of photos) await t`insert into hako.shared (id, member, path, thumb_path, tags, edited, theme, shared_at, week) values (${p.id}, ${p.member}, ${p.path}, ${p.thumb_path}, ${p.tags}, ${p.edited}, ${p.theme ?? ''}, ${p.shared_at}, date_trunc('week', ${p.shared_at}::timestamptz at time zone 'Asia/Tokyo')::date)`;
    await all('contests', b.contests); await all('spots', b.spots); await all('notes', b.notes); await all('stamps', b.stamps); await all('reports', b.reports); await all('log', b.log); await all('themes', b.themes ?? []); await all('weeks', b.weeks ?? []); await all('wants', b.wants ?? []);
  });
  console.log(`戻しました：部員${b.members.length}人、共有写真${photos.length}枚。次に、#junbi の画面で、係が前と同じニックネームで準備をしてください。`);
} catch (e) {
  if (sent.length) await call('/object/photos', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prefixes: sent }) }).catch(() => {}); // 途中で止まったら、入れた写真を片付ける
  console.error('戻せませんでした。', e.message); process.exitCode = 1;
} finally { await sql.end(); }
