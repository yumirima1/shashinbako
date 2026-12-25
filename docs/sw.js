// tools/sw.mjs が作る。手で直さない
const VERSION = 'd27d3840c91a', MAPS = 'map-b99fa1ac4a45', FILES = {
 "css/font.css": "4ecdb9bb750475c4632c943296d4fb4d14ff412db697b7809c324aeedc818bfe",
 "css/style.css": "c0eb52c3e497b70e86dfad9b7a5c774999da38f58a257906284f1bfa3d81fd20",
 "font/antique-1.woff2": "3b46ada7d6f55f3f153b9a323ad8f75da5cb65a8b84e24e659eb781043a6c07b",
 "font/antique-2.woff2": "380786588b5d2cbabdb468df59dd2a023c8f55fe2e5fc1437bb4acfddccf9dfe",
 "font/kaku-500-1.woff2": "a50870f861324b4f50ad953b56b0dc051af56c966c50181def8500a90f46e6c3",
 "font/kaku-500-2.woff2": "d3e34a374a9da6b819f9c89251f638bafacfb5e1fc8268be6b7d60abacb9e2c1",
 "font/kaku-700-1.woff2": "5431fc44069fcbbf753f233dffd05359a9dfe31830dd340fac0f346aa8aca07f",
 "font/kaku-700-2.woff2": "c539349a635bd086ccd5ae2df1548302e79bbd33bb19437ea01b15c2ad8b3844",
 "img/care.webp": "def420f44356f9cf58820d107b2f95ae523196277694408bebba646b80f97440",
 "img/contest.webp": "b5bceb1864f9826a52449048fe9775dd163969acc99c3bdb6fc9176a9dbfa9d1",
 "img/dice.webp": "30382f9b59edd7c2e35b7bc23697b0f8e0acee95f96ff016f686004370ea1418",
 "img/icon-180.png": "7d9691b5f1ee39c30ad2203a465acba3861e8810bd487e824f546daa6b75a5ab",
 "img/icon-48.png": "e54fc243d48f4a97749852eda2eab580f0c81372ca7356991381b08938897db3",
 "img/icon.svg": "7360f49a2a9fa5b3c725fe842e5bcc2db78eb28eb887e696d87e10c9b6367bf2",
 "img/office.webp": "35d7c3ad25cb18bc7e452a83df1e571b742557f14be7df969920661deef8bca6",
 "img/share.webp": "df3ccde0a0037b7d2754bac9acce0a0e071aa00a41f36c4295257543a2172bf8",
 "img/spot.webp": "4509bc8d1c99936febb22de7ec0b85d19314494beabc3b62363fb11916a9989b",
 "index.html": "55b2741990f0cb3120e0688df60d8964fbee716f4cb966d980fcb8daa5f5d99c",
 "js/backup.js": "b6d8fb48eacedbf757caf6846b3da4eae15931d85850d0970a181093c4a37353",
 "js/calendar.js": "c83b5582afd41627195841b23aa68fa618679749a1148841f738962049a8746b",
 "js/config.js": "7ff11223e9ed0505b7b1ca0f85acdc5f72c2539554a2c3e741ed118dc08edda2",
 "js/dice.js": "ce9a41bd6c2c3ac8386ee6f544d0e14d9ff974c9b6f6e7f65646c9f43b68459f",
 "js/exhibition.js": "86f76d9ccb47ada64de6146f6c9f8b480299fee8c0f9e23882af03dde70738cb",
 "js/guide.js": "3532d29586639edf8f48c7598ad9939d4534f0fab8091470df5e2871f2452d26",
 "js/main.js": "df0ef72aa9f8931152ff22dc2417bc60b80e655c36a3b38a56ad1e68a7603a74",
 "js/map.js": "80644e90fc79f5adcae1f762fe0bd1618e41d7f15df9dfdfc3475405f56a7a5a",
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
 "js/town/view.js": "07a639a8dd8bdbf33f1c34ab2dc0b146e798b9595e3129054150e75e065167c3",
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
