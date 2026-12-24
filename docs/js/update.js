import { CONFIG } from './config.js';
// サイトの更新。sw.js が新しい版のファイルを全部そろえてから、次に開いた時にまとめて切り替える。
// 古いファイルと新しいファイルが混ざらず、2回目からは通信を待たずに開く
if (!CONFIG.preview && 'serviceWorker' in navigator && self === top) {
  const sw = navigator.serviceWorker, t0 = performance.now(); let reg, seen = Date.now();
  let turned = !sw.controller; // 初めての時は、切り替えではない
  sw.addEventListener('controllerchange', () => { if (!turned && performance.now() - t0 < 8000 && !document.querySelector('dialog[open]')) { turned = true; location.reload(); } });
  sw.getRegistration().then(r => { if (r?.waiting && sw.controller) r.waiting.postMessage('switch'); }).catch(() => {});
  const begin = () => setTimeout(() => sw.register('sw.js', { updateViaCache: 'none' }).then(r => { reg = r; }).catch(() => {}), sw.controller ? 1500 : 6000);
  document.readyState === 'complete' ? begin() : addEventListener('load', begin);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - seen > 18e5) { seen = Date.now(); reg?.update().catch(() => {}); } });
}
