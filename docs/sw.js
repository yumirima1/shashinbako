// tools/sw.mjs が作る。手で直さない
const VERSION = '2e22f895652d', MAPS = 'map-b99fa1ac4a45', FILES = {
 "css/style.css": "b0c2e5c9880b3a4af7108f1344410c6e58e548ee4501f0a0f8ef03f0e326e5b5",
 "img/care.jpg": "b68f2dd5acee2d888ee61b2a254b6ad03fe37c53abe50bd6c99fc62a69311d99",
 "img/contest.jpg": "d8244f859f0160fa930ed5f8acc9bc35f358dd8e3051f770e6d216e5a5730b0f",
 "img/dice.jpg": "692ddd23190fe6b80ed45ae005432ad467aadb18c992f6c8b184c390d87f529b",
 "img/icon-180.png": "7d9691b5f1ee39c30ad2203a465acba3861e8810bd487e824f546daa6b75a5ab",
 "img/icon-48.png": "e54fc243d48f4a97749852eda2eab580f0c81372ca7356991381b08938897db3",
 "img/icon.svg": "7360f49a2a9fa5b3c725fe842e5bcc2db78eb28eb887e696d87e10c9b6367bf2",
 "img/office.jpg": "2e9b121b25b54ac97f1503c9774b88f6f18f93878f41ed22909437f3c238f9d8",
 "img/share.jpg": "3fc8367393dd39312bc5357cac1feb1c9ab465dabc71c493ff8a0ac993220b8d",
 "img/spot.jpg": "fe53258c197b25a1d72b0395660d473a1aec8e7e80e5b156c97c62ec141c8844",
 "index.html": "4d3a0b688d4b1f0f3ef7959c52e1c1d7e478ab121836a684c24449fdec1862ed",
 "js/backup.js": "b6d8fb48eacedbf757caf6846b3da4eae15931d85850d0970a181093c4a37353",
 "js/calendar.js": "cd5c754298276d36697f1fb795121c7c1eaf157353aa306d3d32c9174594c8e4",
 "js/config.js": "6736a75408a1cc978e1430435f10eb3c6ca339db0c949ca3520e41ef7fba6a4c",
 "js/dice.js": "ce9a41bd6c2c3ac8386ee6f544d0e14d9ff974c9b6f6e7f65646c9f43b68459f",
 "js/exhibition.js": "86f76d9ccb47ada64de6146f6c9f8b480299fee8c0f9e23882af03dde70738cb",
 "js/guide.js": "b1f0b65caee548f217a0f36c61aad3bdf4e110633a25aadc677548deab44df81",
 "js/main.js": "4a7206515ebba98d59c360e2466183586732b67ce85ca84d5eebac6eca3228f0",
 "js/map.js": "6700136f78615ef81c0866c020aa51b29dc506904f50703be48ef672f786a8bc",
 "js/moment.js": "679a86d83fcb9473cc40465a8edcfc55a49c737c405f607be112e6b3822e3c5d",
 "js/photo.js": "2e98273356b7c785310d054ec28e37e7930caa7a569f2794dafdbd55a27c652d",
 "js/recent.js": "d2d398b3ab3f332d432b83cf742a8874158bd8c93e668a5d4fdcd6bbc841ef4f",
 "js/rooms.js": "acef17d8e4f2778c902b1f9ba0610577f11808dc8a88a56845223ed5a536c464",
 "js/store-remote.js": "0417fc4a9baa3cf17e34bf794c4b05a64b6d2ba23dcfb0868bb03fc467b767ee",
 "js/store.js": "a6cc856737acc31084823a91d7a3868b7b94ebdaadff80634652e41192499355",
 "js/themes.js": "1a934c84ab1d5bafe758f175ff8369f0e03040e93a38237b5773dcb3b604beff",
 "js/tilt.js": "f184ee02f58a168f8fd7fa1e3924c60baa11e428ab7b2c343be31056cdd2cfd5",
 "js/time.js": "543f768d3bb363753cd25a067d1a35239d5d7a06932ee3ad24d221479a44845e",
 "js/town/fest.js": "d76df0656c157a8217bc05b139aedde53e62c0a225e7543eb586c9852447e212",
 "js/town/kit.js": "ae2064bb994919e24cb19b7e1586edeb3205002ffbad59c4b0b58641ccb78a59",
 "js/town/look.js": "d01ef9c32d76ce4f3cc405ef3e8123cc4d0e82a325dfd5a57a29724d106dd967",
 "js/town/mood.js": "2ec94abab2148e8a63ec604f40b85be642b751c773bd2e2f08137797498ea5a1",
 "js/town/rain.js": "88c0b966f0c139afbec03697eac120af7a03edc0d4d83e2b4875916294010dee",
 "js/town/snow.js": "28315068878df7d89569a44945f3bb18956f887d28be111a5e01c136760e58e4",
 "js/town/tex.js": "12a8c0885c60d02612c29623d21d6662106312ef0971d2a7f352d4dfe006030d",
 "js/town/town.js": "671a798b654faef2100b6747dc750e1b42d7bd4d8927e48e75b3a3c0dfd6259f",
 "js/town/view.js": "1b2edfec61478c2aa63321ebd7c1ce63c80dfcf9603ca339271107775b6ccb1b",
 "js/ui.js": "c614096f7a0f6032a07757ff9a6202c46283e4fd762908568a50793b1459f6fa",
 "js/update.js": "6a5876b8108866f0df6cc132ca09dbbc58391ab2b0fbbe3fc6e022076d8c3fe9",
 "js/vendor/three.core.min.js": "61ba0df005b05991361d040d8ff670e1aadfd0ce7aeebd1fdb0725957a8957de",
 "js/vendor/three.module.min.js": "e2b5ee6bccd38fd6d8a2428546b83c5f2426d84b152ef82be8055556e3b40eb6"
};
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
