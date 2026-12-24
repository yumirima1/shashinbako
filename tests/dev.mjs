// 手元で本番と同じ形を動かす。docs/ を配り、つなぎ先だけ手元のサーバーに替える
import http from 'node:http'; import fs from 'node:fs/promises'; import path from 'node:path';
const root = path.resolve(import.meta.dirname, '../docs'), REAL = 'https://vfkvzrssuveepnspszqi.supabase.co';
const type = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.txt': 'text/plain' };
http.createServer(async (q, r) => {
  try {
    const p = path.normalize(new URL(q.url, 'http://x').pathname), f = path.join(root, p === '/' ? 'index.html' : p); let body = await fs.readFile(f);
    if (f.endsWith('js/config.js')) body = String(body).replace(REAL + '/functions/v1/api', 'http://127.0.0.1:8000/api');
    if (f.endsWith('index.html')) body = String(body).replaceAll(REAL, 'http://127.0.0.1:9001 http://127.0.0.1:8000');
    r.writeHead(200, { 'content-type': type[path.extname(f)] || 'application/octet-stream' }); r.end(body);
  } catch (e) { r.writeHead(e.code === 'ENOENT' ? 404 : 500).end(); }
}).listen(+process.env.PORT || 8200, 'localhost');
