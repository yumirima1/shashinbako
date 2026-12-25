// tools/sw.mjs が作る。手で直さない
const VERSION = '67ba40093f32', MAPS = 'map-b99fa1ac4a45', FILES = {
 "css/font.css": "a0f8c84acb8791f39b1f69e342c7d46022ffa2ff9705e8c549233e990d0ff785",
 "css/style.css": "7876c34dbbc5bee8a90bce694f0a793c920e4bd2e771e0c0b6c2ce7997ac09bf",
 "font/antique-1.woff2": "d1d5609380ad2037926cb3cd3c860d06d621fc444288b1598a1e55df596ef17b",
 "font/antique-2.woff2": "0bf780e37401eeb9b9cedf9c60e3e9faf4793f8520119619be0c2c9af3bbd130",
 "font/kaku-500-1.woff2": "d35990318a208878e930d1e8c963765a268dfbb421736530d90abac06ff568e6",
 "font/kaku-500-2.woff2": "b5dd7a24165a1a51173e061d5dc674382a8df58007ad4dde9869070fa7e8ef4a",
 "font/kaku-700-1.woff2": "359d9ffb7f77f3c50c6ae5ac0d03c2dd2a0fba36a8278232bb8b24dd1e9c50e6",
 "font/kaku-700-2.woff2": "6a6c3582022a1fa2fb680e7fb716688e8a29d47ce1f792399a90a830ff73e7cd",
 "img/care.webp": "def420f44356f9cf58820d107b2f95ae523196277694408bebba646b80f97440",
 "img/contest.webp": "b5bceb1864f9826a52449048fe9775dd163969acc99c3bdb6fc9176a9dbfa9d1",
 "img/dice.webp": "30382f9b59edd7c2e35b7bc23697b0f8e0acee95f96ff016f686004370ea1418",
 "img/icon-180.png": "7d9691b5f1ee39c30ad2203a465acba3861e8810bd487e824f546daa6b75a5ab",
 "img/icon-48.png": "e54fc243d48f4a97749852eda2eab580f0c81372ca7356991381b08938897db3",
 "img/icon.svg": "7360f49a2a9fa5b3c725fe842e5bcc2db78eb28eb887e696d87e10c9b6367bf2",
 "img/office.webp": "35d7c3ad25cb18bc7e452a83df1e571b742557f14be7df969920661deef8bca6",
 "img/share.webp": "df3ccde0a0037b7d2754bac9acce0a0e071aa00a41f36c4295257543a2172bf8",
 "img/spot.webp": "4509bc8d1c99936febb22de7ec0b85d19314494beabc3b62363fb11916a9989b",
 "index.html": "3b34d5c400482836f8fe73c66c5728cf4b28de2ae945c7acbdcd35849a50cff6",
 "js/backup.js": "b6d8fb48eacedbf757caf6846b3da4eae15931d85850d0970a181093c4a37353",
 "js/calendar.js": "c83b5582afd41627195841b23aa68fa618679749a1148841f738962049a8746b",
 "js/config.js": "b80be00d446fa5f2ee26fa709693a4456d20f6af3509c3e02cb0ec6bff9e9980",
 "js/dice.js": "ce9a41bd6c2c3ac8386ee6f544d0e14d9ff974c9b6f6e7f65646c9f43b68459f",
 "js/exhibition.js": "86f76d9ccb47ada64de6146f6c9f8b480299fee8c0f9e23882af03dde70738cb",
 "js/guide.js": "43770c134f5a9d1996c9393744e71de1782ed6e5a3060f0e945944b346008d3f",
 "js/main.js": "8aead5ff832c1997dc61eaa5e71a8e69d47e2265dc34a67eb878137269213c02",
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
 "js/town/kit.js": "e1de17860f20370d3cc509b1dea7012b7fb0c95a33730752dee6823d1d06db29",
 "js/town/look.js": "85f8da11e79a12f0202a2e87aeca43fa499c24b9e6e4b2c9e034773af96c6f1c",
 "js/town/mood.js": "8632a94563935bd9d80a718f4ff50d1671fe607b7ebfd13cba13e7dc81bba065",
 "js/town/rain.js": "229b90a415b454972ec69568c5a71b3287fedb4cec433a3650b18d6633837547",
 "js/town/snow.js": "af6711bedd95dbb1ad5c1582c7f184e39b31397180c75dd2614f84d95a5574c1",
 "js/town/tex.js": "12a8c0885c60d02612c29623d21d6662106312ef0971d2a7f352d4dfe006030d",
 "js/town/town.js": "a71ab9e8c4b44e6e44c4ac0085494d4499f8ad945c632b126ec53b8dae143151",
 "js/town/view.js": "1d34330fbf7597ecb8e26b0f7bd55b640c707bc43b267688772652c78c437bb0",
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
