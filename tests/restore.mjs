// 控えから戻せるかの試験。tests/api.mjs と同じく、手元の一式と空のデータベースで動かす
import fs from 'node:fs/promises'; import { execFileSync } from 'node:child_process'; import { lock } from '../docs/js/backup.js';
const DB = process.env.DB_URL, BASE = 'http://localhost:8200', photo = n => fs.readFile(new URL(n, import.meta.url)).then(b => new Blob([b], { type: 'image/jpeg' }));
let token = ''; const ok = async (name, args = {}, files) => { let body = JSON.stringify({ ...args, token }); if (files) { const f = new FormData(); f.append('json', body); f.append('blob', files[0]); f.append('thumb', files[1]); body = f; } const r = await fetch(`http://127.0.0.1:8000/api/${name}`, { method: 'POST', body, headers: { origin: BASE } }), j = await r.json(); if (j.token !== undefined) token = j.token; if (j.error) throw new Error(name + ': ' + j.error); return j.ok; };
const first = { key: 'test-setup-key-0123', club: 'さんぽさんぽさんぽ', nick: 'かかり', pass: 'kakari-pass' }, files = [await photo('./photo.jpg'), await photo('./photo-s.jpg')];
await ok('setup', first); const { id } = await ok('pin', { tags: ['空'] }, files); await ok('share', { id, checked: 'ok' }); const [s] = await ok('shared');
await ok('addNote', { id: s.id, words: 'いいね' }); await ok('report', { id: s.id, why: 'ため' }); await ok('saveContest', { name: '大会', end: '2030-01-20', url: 'https://example.com/', tags: ['夜'] }); await ok('stamp', { id: (await ok('contests'))[0].id, on: true }); await ok('saveSpot', { name: 'ここ', lat: 33.59, lon: 130.4 });
const get = async u => (await fetch(u)).blob(), b = await ok('backup'); b.shared = await Promise.all(b.shared.map(async ({ url, thumbUrl, ...x }) => ({ ...x, blob: await get(url), thumb: await get(thumbUrl) })));
await fs.writeFile('/tmp/hikae.json', await (await lock(b, 'kagi-no-kotoba')).text());
const env = { ...process.env, SUPABASE_URL: 'http://127.0.0.1:9001', SECRET_KEY: 'test-storage-key' }, run = key => { try { return execFileSync('node', [new URL('../tools/restore.mjs', import.meta.url).pathname, '/tmp/hikae.json'], { env: { ...env, BACKUP_KEY: key }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }); } catch (e) { return 'ERR ' + e.stderr.trim().split('\n').find(l => /ません|違い/.test(l)); } };
console.log('空でない所には戻さない：', run('kagi-no-kotoba')); console.log('鍵が違う：', run('x'));
execFileSync('psql', [DB, '-qc', 'truncate hako.members, hako.settings cascade; delete from hako.trash; delete from hako.contests']);
console.log(run('kagi-no-kotoba')); token = ''; await ok('setup', first);
const [t] = await ok('shared'), left = await ok('shareLeft'), good = t.id === s.id && t.nick === 'かかり' && t.notes[0].text === 'いいね' && t.tags[0] === '空' && !left.can && (await get(t.url)).size === b.shared[0].blob.size && (await ok('contests'))[0].stamp && (await ok('contests'))[0].end === '2030-01-20' && (await ok('spots')).length === 1 && (await ok('reports')).length === 1 && (await ok('members')).length === 1;
console.log(good ? 'ok   控えから元どおり' : 'FAIL 控え'); process.exit(good ? 0 : 1);
