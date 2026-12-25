import { sheet } from './ui.js';
import { CONFIG, RULES } from './config.js';

// 使い方。初めての人への案内と、いつでも開ける「使い方」は、ここの同じ中身を使う。
// 画面には押す前に要る短い言葉だけを置き、くわしい説明はここに書く
const KEY = 'shashinbako.guide';
const memo = { get() { try { return localStorage.getItem(KEY); } catch { return 'x'; } }, set(v) { try { localStorage.setItem(KEY, v); } catch { /* 覚えられない端末では、毎回出さない */ } } };
export const isNew = () => memo.get() === null;
const standalone = () => navigator.standalone === true || matchMedia('(display-mode:standalone)').matches;
const iphone = /iPhone|iPad/.test(navigator.userAgent) || navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent);

// 行き先の名前、絵、見出し、[言葉, 説明]
const PAGES = [
  ['town', 'dice', '街の歩き方', [['見わたす', '左右になぞると、次の建物へ動きます'], ['開く', '赤いシャッターを押すと、見ている建物の機能が開きます'], ['カメラ', '右下を押すと、その場で撮れます'], ['空と街', '福岡市の天気、時刻、季節、行事に合わせて変わります'], ['一覧で見る', '管理棟の「タイルで表示」で、動かない一覧にできます']]],
  ['trip', 'spot', '撮りに行く', [['灯台', '撮影スポットを、いまいる所から近い順に探せます。いる場所は、この端末の中だけで使います'], ['行きたい', '星を押すと印が付きます。自分だけに見えます'], ['サイコロ', '次に曲がる方向とお題を決めます。止まってから振ってください'], ['掲示板', '大会の締切を見て、カレンダーに入れられます']]],
  ['photo', 'care', '写真を入れる・編集する', [['最近撮ったもの', `スマホの写真を一度に${RULES.atOnce}枚まで入れて、編集できます。この端末の中だけに置きます。たくさん選ぶと、少し待つことがあります`], ['保存', '写真箱のカメラで撮った写真は、開いて「保存」を押すとスマホにも残ります'], ['留める', `お気に入りは${RULES.pins}枚まで写真店に留められます。自分だけに見え、ログインすればどの端末でも開けます`], ['元の写真', '留めるのは小さくした写真です。元の写真は、スマホから消さないでください'], ['タグ', '付けておくと、同じタグの大会が写真に出ます']]],
  ['share', 'share', 'みんなに見せる', [['週に1枚', '留めた写真から選びます。月曜に、また1枚載せられます'], ['見える人', '登録していない人も見られます。ニックネームが一緒に出ます'], ['写さない', '顔、名札、制服、家の近くが分かるものは載せません。人が写る時は、本人の了解を取ってください'], ['お題', '毎週月曜に替わります。部員は、アパートからお題を足せます'], ['大会かも', 'この印を付けた写真は、間違って公開できないようになります'], ['気になる写真', '写真を開いて知らせると、係だけに届きます。名前は伝わりません']]],
  ['join', 'office', '登録と合言葉', [['部の合言葉', '部で配られる言葉です。使うのは、登録と再設定の時だけです'], ['ニックネーム', 'LINEと同じ名前にしてね。12文字までで、共有した写真に出ます。後から変えられます'], ['自分の合言葉', `${RULES.passMin}文字以上で、自分で決めます。機種変更をした時に使います`], ['ひらがな', '自分の合言葉をひらがなで打つ時は、「見せる」を押してください'], ['忘れた時', '係に「再設定」を頼み、管理棟の「再設定」で新しく決めます'], ['ログイン', 'この端末が覚えるので、次からは何も聞かれません']]],
  ['phone', '', 'iPhoneで使う時', [['ホーム画面', '共有ボタンの「ホーム画面に追加」で入れると、画面が広くなり、ログインも消えにくくなります。追加したアイコンから開いて登録してください'], ['ログイン', 'Safariは、しばらく開かないサイトのログインを消すことがあります'], ['傾き', '許可すると、スマホの傾きで街が少し動きます。傾きの値は、保存も送信もしません']]],
];
const list = l => `<dl>${l.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>`;

// いつでも開ける「使い方」。at を渡すと、その項目を開いておく
export const howto = at => sheet(`<h3>使い方</h3>${PAGES.map(([id, , title, l]) => `<details name="howto"${id === at ? ' open' : ''}><summary>${title}</summary>${list(l)}</details>`).join('')}<button class="sub wide">最初の案内を見る</button>`, (d, close) => {
  d.querySelector('.wide').onclick = () => close('guide');
  const o = d.querySelector('details[open]'); if (o) setTimeout(() => o.scrollIntoView({ block: 'nearest' }), 50);
}, 'howto');

// 初めての人への案内。1枚ずつめくり、いつでもとばせる。最後に、登録するか、そのまま見るかを選ぶ。選んだことはこの端末が覚える
export async function guide(loggedIn) {
  const pages = PAGES.filter(p => p[0] !== 'phone' || iphone && !standalone() && !CONFIG.preview);
  const v = await sheet('<div class="page" aria-live="polite"></div><p class="dots" aria-hidden="true"></p>', (d, close) => {
    const page = d.querySelector('.page'), last = pages.length; let i = 0;
    const show = n => {
      i = n; d.querySelector('.dots').innerHTML = Array.from({ length: last + 1 }, (_, k) => `<i${k === i ? ' class="on"' : ''}></i>`).join('');
      if (i < last) {
        const [, img, title, l] = pages[i];
        page.innerHTML = `<div class="top"><span>${i + 1} / ${last}</span><button class="plain" data-skip>説明をスキップ</button></div>${img ? `<img src="img/${img}.webp" alt="">` : ''}${i ? '' : '<p class="hello">ようこそ、写真箱へ</p>'}<h3>${title}</h3>${list(l)}<div class="row">${i ? '<button class="sub" data-back>戻る</button>' : ''}<button class="main" data-next>次へ</button></div>`;
      } else if (loggedIn) page.innerHTML = '<h3>案内はここまでです</h3><p>右上の「?」から、いつでも見直せます。</p><button class="main wide" data-v="look">街へ</button>';
      else page.innerHTML = `<h3>どちらで始めますか</h3>
        <button class="choice" data-v="join"><b>自分のアカウントを作る</b><span>部員の人。部の合言葉が必要です</span></button>
        <button class="choice" data-v="look"><b>そのまま見る</b><span>登録なし。後からでも登録できます</span></button>
        <button class="plain" data-v="back">前に登録したことがある</button><p class="hint">説明は「?」から、いつでも見直せます。</p>`;
      page.querySelector('.main,.choice')?.focus({ preventScroll: true }); d.scrollTop = 0;
    };
    d.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if ('next' in b.dataset) show(i + 1); else if ('back' in b.dataset) show(i - 1); else if ('skip' in b.dataset) show(last); else if (b.dataset.v) close(b.dataset.v); });
    show(0);
  }, 'guide');
  memo.set(v === 'join' || v === 'back' ? 'join' : 'look'); return v;
}
