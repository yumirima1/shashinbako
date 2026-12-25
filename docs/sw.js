// tools/sw.mjs が作る。手で直さない
const VERSION = '8016ed7e2ca4', MAPS = 'map-b99fa1ac4a45', FILES = {
 "css/font.css": "d485e209a93115374eb6d399db1babebae3cd8bbd0d467107255cba3832072e6",
 "css/style.css": "8e3d98b849dda6c676593fcfdd60ae4d2d7f81ed0670c8ef415ebab56f49915b",
 "font/antique-1.woff2": "3fba84f235dcd63fdfb8d5906a72c7c78c7159bed964c30f5ab9bcd4f40785d0",
 "font/antique-2.woff2": "37fa51f3bc88bccdb577d32b65d006c7c6c83d684713c5bdc974ab1e5d611903",
 "font/kaku-500-1.woff2": "c53746ce280377593472cc765d7adb57d4239f09a94746d5909a374fa0ae617e",
 "font/kaku-500-2.woff2": "48d5dfa67fa49ef1e039c271a584b4dfb4f84b0caba2f1beba8d9559fdbc9c5e",
 "font/kaku-700-1.woff2": "db95733319461123498b0b21e1ca9ce88cbe427cf945e6092689b0f1cda39e3d",
 "font/kaku-700-2.woff2": "706b1c691759e0f6e2424006913184571ec5633404bc92cec5e2d7de0bac10b8",
 "img/care.webp": "def420f44356f9cf58820d107b2f95ae523196277694408bebba646b80f97440",
 "img/contest.webp": "b5bceb1864f9826a52449048fe9775dd163969acc99c3bdb6fc9176a9dbfa9d1",
 "img/dice.webp": "30382f9b59edd7c2e35b7bc23697b0f8e0acee95f96ff016f686004370ea1418",
 "img/icon-180.png": "7d9691b5f1ee39c30ad2203a465acba3861e8810bd487e824f546daa6b75a5ab",
 "img/icon-48.png": "e54fc243d48f4a97749852eda2eab580f0c81372ca7356991381b08938897db3",
 "img/icon.svg": "7360f49a2a9fa5b3c725fe842e5bcc2db78eb28eb887e696d87e10c9b6367bf2",
 "img/office.webp": "35d7c3ad25cb18bc7e452a83df1e571b742557f14be7df969920661deef8bca6",
 "img/share.webp": "df3ccde0a0037b7d2754bac9acce0a0e071aa00a41f36c4295257543a2172bf8",
 "img/spot.webp": "4509bc8d1c99936febb22de7ec0b85d19314494beabc3b62363fb11916a9989b",
 "index.html": "e978ede8cce2f818409dabcf1c1d5e3b31fc142db546d73a7745294967624a45",
 "js/backup.js": "b6d8fb48eacedbf757caf6846b3da4eae15931d85850d0970a181093c4a37353",
 "js/calendar.js": "c83b5582afd41627195841b23aa68fa618679749a1148841f738962049a8746b",
 "js/config.js": "7ff11223e9ed0505b7b1ca0f85acdc5f72c2539554a2c3e741ed118dc08edda2",
 "js/dice.js": "ce9a41bd6c2c3ac8386ee6f544d0e14d9ff974c9b6f6e7f65646c9f43b68459f",
 "js/exhibition.js": "86f76d9ccb47ada64de6146f6c9f8b480299fee8c0f9e23882af03dde70738cb",
 "js/guide.js": "9290f7639bc22d54b6f41b1cf5e8ca975ab081f39c7bd1a0f3bc8fe5703afc8a",
 "js/main.js": "eed036a9e8dd2cb248e06eac96fc257d32558c04c78a6929c2d82293ffdf7da6",
 "js/map.js": "6700136f78615ef81c0866c020aa51b29dc506904f50703be48ef672f786a8bc",
 "js/moment.js": "679a86d83fcb9473cc40465a8edcfc55a49c737c405f607be112e6b3822e3c5d",
 "js/photo.js": "2e98273356b7c785310d054ec28e37e7930caa7a569f2794dafdbd55a27c652d",
 "js/recent.js": "d2d398b3ab3f332d432b83cf742a8874158bd8c93e668a5d4fdcd6bbc841ef4f",
 "js/rooms.js": "e1bda06e045723a2183ae41889937c755df6505d48fb2a7486280c76e86f46ad",
 "js/store-remote.js": "0417fc4a9baa3cf17e34bf794c4b05a64b6d2ba23dcfb0868bb03fc467b767ee",
 "js/store.js": "a6cc856737acc31084823a91d7a3868b7b94ebdaadff80634652e41192499355",
 "js/themes.js": "1a934c84ab1d5bafe758f175ff8369f0e03040e93a38237b5773dcb3b604beff",
 "js/tilt.js": "f184ee02f58a168f8fd7fa1e3924c60baa11e428ab7b2c343be31056cdd2cfd5",
 "js/time.js": "543f768d3bb363753cd25a067d1a35239d5d7a06932ee3ad24d221479a44845e",
 "js/town/fest.js": "e80d696166b8698064f9b2c933c6d01c9bb2232f8e8edddccea1c2462c8cb4e8",
 "js/town/kit.js": "ae2064bb994919e24cb19b7e1586edeb3205002ffbad59c4b0b58641ccb78a59",
 "js/town/look.js": "f7e207e8d0029595769f90163b50ca88c34ec5df47af846ead2f068aaf7c838f",
 "js/town/mood.js": "8632a94563935bd9d80a718f4ff50d1671fe607b7ebfd13cba13e7dc81bba065",
 "js/town/rain.js": "229b90a415b454972ec69568c5a71b3287fedb4cec433a3650b18d6633837547",
 "js/town/snow.js": "af6711bedd95dbb1ad5c1582c7f184e39b31397180c75dd2614f84d95a5574c1",
 "js/town/tex.js": "12a8c0885c60d02612c29623d21d6662106312ef0971d2a7f352d4dfe006030d",
 "js/town/town.js": "b18af412909dc05a0a2855fa5d710858e67764ff8dd1a512864ba4106e6dde21",
 "js/town/view.js": "c3bff337d747855a318eaa6389d36ab2a4bf62ff5b95e6bbd0444e01f4364ba2",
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
