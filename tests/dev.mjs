// 手元で本番と同じ形を動かす。site/ を配り、/api/ は Cloudflare の中継ぎをそのまま使う
import http from 'node:http'; import fs from 'node:fs/promises'; import path from 'node:path';
import { onRequestPost } from '../functions/api/[name].js';
const PORT = +process.env.PORT || 8200, STORE = process.env.STORAGE || 'http://127.0.0.1:9001', root = path.resolve(import.meta.dirname, '../site');
const env = { PROXY_KEY: process.env.PROXY_KEY, API_URL: process.env.API_URL };
const type = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.txt': 'text/plain' };
const headers = Object.fromEntries((await fs.readFile(root + '/_headers', 'utf8')).split('\n').filter(l => /^\s+\S+:/.test(l)).map(l => { const i = l.indexOf(':'); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replaceAll('https://*.supabase.co', STORE)]; }));
http.createServer(async (q, r) => {
  const u = new URL(q.url, `http://${q.headers.host}`);
  try {
    if (u.pathname.startsWith('/api/')) {
      if (q.method !== 'POST') return r.writeHead(405).end();
      const b = []; for await (const c of q) b.push(c);
      const h = new Headers(q.headers); h.delete('content-length'); h.set('cf-connecting-ip', q.headers['x-test-ip'] || '10.0.0.1');
      const o = await onRequestPost({ request: new Request(u, { method: 'POST', headers: h, body: Buffer.concat(b) }), env, params: { name: u.pathname.slice(5) } });
      r.writeHead(o.status, Object.fromEntries(o.headers)); return r.end(Buffer.from(await o.arrayBuffer()));
    }
    const f = path.join(root, u.pathname === '/' ? 'index.html' : path.normalize(u.pathname)); let body = await fs.readFile(f);
    if (f.endsWith('js/config.js')) body = String(body).replace('preview: true', 'preview: false').replace('showSeasonSwitch: true', 'showSeasonSwitch: false');
    r.writeHead(200, { ...headers, 'content-type': type[path.extname(f)] || 'application/octet-stream' }); r.end(body);
  } catch (e) { if (e.code !== 'ENOENT') console.error(e); r.writeHead(e.code === 'ENOENT' ? 404 : 500).end(); }
}).listen(PORT, 'localhost');
