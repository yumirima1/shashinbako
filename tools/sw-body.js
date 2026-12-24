const NAME = 'site-' + VERSION, url = f => new URL(f === 'index.html' ? './' : f, self.registration.scope).href, BY = new Map(Object.keys(FILES).map(f => [url(f), f]));
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''), hash = async r => hex(await crypto.subtle.digest('SHA-256', await r.arrayBuffer()));

// 全部のファイルが、この版のものだと確かめられた時だけ成功にする。1つでも違えば今までの版のまま使い、次に開いた時にやり直す
self.addEventListener('install', e => e.waitUntil((async () => {
  const to = await caches.open(NAME), olds = (await caches.keys()).filter(k => k.startsWith('site-') && k !== NAME), todo = Object.entries(FILES);
  const one = async ([f, h]) => {
    const u = url(f); if (await to.match(u)) return;
    for (const k of olds) { const r = await (await caches.open(k)).match(u); if (r && await hash(r.clone()) === h) return to.put(u, r); }
    const r = await fetch(u, { cache: 'no-cache', credentials: 'omit' }); if (!r.ok || await hash(r.clone()) !== h) throw new Error('まだそろっていません：' + f);
    await to.put(u, r);
  };
  await Promise.all(Array.from({ length: 6 }, async () => { while (todo.length) await one(todo.shift()); }));
})()));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => (k.startsWith('site-') && k !== NAME) || (k.startsWith('map-') && k !== MAPS)).map(k => caches.delete(k))))));
self.addEventListener('message', e => { if (e.data === 'switch') e.waitUntil(self.skipWaiting()); });
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url), scope = self.registration.scope; if (q.method !== 'GET' || !u.href.startsWith(scope)) return; // サーバーへの頼みや写真には触らない
  u.search = u.hash = ''; const key = u.href === scope + 'index.html' ? scope : u.href;
  if (BY.has(key)) return e.respondWith(caches.open(NAME).then(c => c.match(key)).then(r => r || fetch(q)));
  if (key.startsWith(scope + 'map/')) e.respondWith(caches.open(MAPS).then(async c => { const had = await c.match(key); if (had) return had; const r = await fetch(q); if (r.ok) c.put(key, r.clone()).catch(() => {}); return r; }));
});
