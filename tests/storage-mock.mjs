// Supabase Storage の代わり。必要な動きだけをまねる
import http from 'node:http'; import { randomUUID } from 'node:crypto';
const KEY = process.env.STORAGE_KEY, files = new Map(), signed = new Map();
http.createServer(async (q, r) => {
  const b = []; for await (const c of q) b.push(c); const body = Buffer.concat(b), u = new URL(q.url, 'http://x'), send = (s, v) => { r.writeHead(s, { 'content-type': 'application/json' }); r.end(JSON.stringify(v)); };
  const p = u.pathname.replace('/storage/v1', '');
  if (p === '/_list') return send(200, [...files.keys()]);
  if (q.method === 'GET') { const s = signed.get(u.searchParams.get('token')); if (!s || s.until < Date.now() || !files.has(s.path) || !p.endsWith(s.path)) return send(400, {}); r.writeHead(200, { 'content-type': 'image/jpeg', 'access-control-allow-origin': '*' }); return r.end(files.get(s.path)); }
  if (q.headers.authorization !== 'Bearer ' + KEY) return send(403, {});
  if (p === '/object/sign/photos') { const { paths, expiresIn } = JSON.parse(body); return send(200, paths.map(path => { if (!files.has(path)) return { path, error: 'none', signedURL: null }; const t = randomUUID(); signed.set(t, { path, until: Date.now() + expiresIn * 1000 }); return { path, error: null, signedURL: `/object/sign/photos/${path}?token=${t}` }; })); }
  if (p === '/object/copy') { const { sourceKey: a, destinationKey: d } = JSON.parse(body); if (!files.has(a)) return send(404, {}); files.set(d, files.get(a)); return send(200, {}); }
  if (q.method === 'DELETE') { for (const x of JSON.parse(body).prefixes) files.delete(x); return send(200, []); }
  if (q.method === 'POST' && p.startsWith('/object/photos/')) { files.set(p.slice(15), body); return send(200, {}); }
  send(404, {});
}).listen(+process.env.PORT || 9001, '127.0.0.1');
