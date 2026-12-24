// 手元で本番と同じ形を動かす。docs/ を配り、つなぎ先だけ手元のサーバーに替える
import http from 'node:http'; import fs from 'node:fs/promises'; import path from 'node:path'; import { createHash } from 'node:crypto';
const root = path.resolve(import.meta.dirname, '../docs'), REAL = 'https://vfkvzrssuveepnspszqi.supabase.co';
const type = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.txt': 'text/plain' };
http.createServer(async (q, r) => {
  try {
    const p = path.normalize(new URL(q.url, 'http://x').pathname), f = path.join(root, p === '/' ? 'index.html' : p); let body = await fs.readFile(f);
    const local = (n, b) => n.endsWith('js/config.js') ? String(b).replace(REAL + '/functions/v1/api', 'http://127.0.0.1:8000/api') : n.endsWith('index.html') ? String(b).replaceAll(REAL, 'http://127.0.0.1:9001 http://127.0.0.1:8000') : b;
    body = local(f, body);
    // sw.js の中の確かめ用の値も、書き替えた中身に合わせる
    if (f.endsWith('/sw.js')) for (const n of ['index.html', 'js/config.js']) { const sum = b => createHash('sha256').update(b).digest('hex'), raw = await fs.readFile(path.join(root, n)); body = String(body).replace(sum(raw), sum(local(n, raw))); }
    r.writeHead(200, { 'content-type': type[path.extname(f)] || 'application/octet-stream' }); r.end(body);
  } catch (e) { r.writeHead(e.code === 'ENOENT' ? 404 : 500).end(); }
}).listen(+process.env.PORT || 8200, 'localhost');
