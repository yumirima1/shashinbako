import { sheet } from './ui.js';
import { CONFIG } from './config.js';

// 初めての人への案内。3枚めくって、登録するか、そのまま見るかを選ぶ。選んだことはこの端末が覚え、次からは出さない
const KEY = 'shashinbako.guide';
const memo = { get() { try { return localStorage.getItem(KEY); } catch { return 'x'; } }, set(v) { try { localStorage.setItem(KEY, v); } catch { /* 覚えられない端末では、毎回出さない */ } } };
export const isNew = () => memo.get() === null;
const standalone = () => navigator.standalone === true || matchMedia('(display-mode:standalone)').matches;
const iphone = /iPhone|iPad/.test(navigator.userAgent) || navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent);

const PAGES = [
  ['share', 'ようこそ、写真箱へ', '写真部のための、小さな街です。左右になぞって見わたし、赤いシャッターを押すと、見ている建物の機能が開きます。', []],
  ['spot', '撮りに行く時に', '', [['灯台', 'いまいる所から近い撮影スポットを、地図で探せます'], ['サイコロ', '次に曲がる方向と、撮るもののお題を決めます'], ['掲示板', '大会の締切を見られます']]],
  ['care', '撮ってきたら', '', [['写真店', 'お気に入りを10枚まで留めて、編集できます'], ['アパート', '毎週のお題で撮った写真を、週に1枚共有できます'], ['最近撮ったもの', 'スマホの写真を選んで、すぐ編集できます']]],
];
export async function guide(loggedIn) {
  const v = await sheet('<div class="page" aria-live="polite"></div><p class="dots" aria-hidden="true"></p>', (d, close) => {
    const page = d.querySelector('.page'), last = PAGES.length; let i = 0;
    const show = n => {
      i = n; d.querySelector('.dots').innerHTML = Array.from({ length: last + 1 }, (_, k) => `<i${k === i ? ' class="on"' : ''}></i>`).join('');
      if (i < last) {
        const [img, title, text, list] = PAGES[i];
        page.innerHTML = `<img src="img/${img}.jpg" alt=""><h3>${title}</h3>${text ? `<p>${text}</p>` : ''}${list.length ? `<dl>${list.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>` : ''}<div class="row">${i ? '<button class="sub" data-back>戻る</button>' : '<button class="sub" data-skip>とばす</button>'}<button class="main" data-next>次へ</button></div>`;
      } else if (loggedIn) page.innerHTML = '<h3>案内はここまでです</h3><p>この端末は、もうログインしています。次に開いた時も、そのまま使えます。</p><button class="main wide" data-v="look">街へ</button>';
      else page.innerHTML = `<h3>どちらで始めますか</h3>
        <button class="choice" data-v="join"><b>自分のアカウントを作る</b><span>部員の人はこちら。写真を留める、共有する、お題やスポットを足す、ができます。部の合言葉が必要です。</span></button>
        <button class="choice" data-v="look"><b>そのまま見る</b><span>登録なしで、地図、大会、みんなの写真、サイコロ、写真の編集が使えます。後からいつでも登録できます。</span></button>
        <button class="plain" data-v="back">前に登録したことがある</button>
        <p class="hint">選んだことと、ログインは、この端末が覚えます。次からは何も聞きません。</p>${iphone && !standalone() && !CONFIG.preview ? '<p class="hint">iPhoneのSafariは、しばらく開かないサイトのログインを消すことがあります。共有ボタンから「ホーム画面に追加」し、そのアイコンから開いて登録すると、消えにくくなり、画面も広く使えます。</p>' : ''}`;
      page.querySelector('.main,.choice')?.focus({ preventScroll: true }); d.scrollTop = 0;
    };
    d.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if ('next' in b.dataset) show(i + 1); else if ('back' in b.dataset) show(i - 1); else if ('skip' in b.dataset) show(last); else if (b.dataset.v) close(b.dataset.v); });
    show(0);
  }, 'guide');
  memo.set(v === 'join' || v === 'back' ? 'join' : 'look'); return v;
}
