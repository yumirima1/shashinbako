import { sheet } from './ui.js';
import { CONFIG, RULES } from './config.js';

// 使い方。初めての人への案内と、いつでも開ける「使い方」は、ここの同じ中身を使う。
// 画面には押す前に要る短い言葉だけを置き、くわしい説明はここに書く
const KEY = 'shashinbako.guide';
const memo = { get() { try { return localStorage.getItem(KEY); } catch { return 'x'; } }, set(v) { try { localStorage.setItem(KEY, v); } catch { /* 覚えられない端末では、毎回出さない */ } } };
export const isNew = () => memo.get() === null;
const standalone = () => navigator.standalone === true || matchMedia('(display-mode:standalone)').matches;
const iphone = /iPhone|iPad/.test(navigator.userAgent) || navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent);

// 行き先の名前、絵、見出し、[言葉, 説明, 使い方だけに出すなら 1]。最初の案内には、始める前に要ることだけを出す
const PAGES = [
  ['town', 'dice', '街の歩き方', [
    ['見わたす', '左右になぞると、次の建物へ動きます。下に並ぶ名前を押しても動きます'],
    ['開く', '白い丸のシャッターを押すと、見ている建物が開きます。建物を直接押しても開きます'],
    ['倍率', '「.5」から「10」までを押すか、2本の指で広げると、近づいたり離れたりします。5倍と10倍では、建物ごとの見どころへ寄ります', 1],
    ['建物', '灯台は撮影スポット、写真店は写真の整理、アパートはみんなの写真、掲示板は大会、管理棟は登録とログインです'],
    ['空と街', '福岡市の天気、時刻、季節、行事に合わせて変わります。冬の雨は、街では雪になります。クリスマスと大みそかは、いつも雪です', 1],
    ['一覧で見る', '管理棟の「タイルで表示」を押すと、街の代わりに、動かない一覧が出ます', 1]]],
  ['trip', 'spot', '撮りに行く', [
    ['灯台', '撮影スポットを探せます。「いまいる所を表示する」を押すと、近い順に並びます。いる場所は、この端末の中だけで使います'],
    ['地図の範囲', '糸島から福岡空港のあたりまでです', 1],
    ['行きたい', '星を押すと印が付きます。自分だけに見えます。ログインが必要です', 1],
    ['サイコロ', '次に曲がる方向と、撮るものを1つ決めます。スマホを振る必要はありません。立ち止まって使ってください'],
    ['掲示板', '大会の締切を見て、カレンダーに入れられます。応募は、公式ページからします'],
    ['応募した', '押すと、はんこが付きます。自分だけに見えます。ログインが必要です', 1],
    ['足す', 'スポットと大会は、ログインした部員が登録できます。直したり消したりできるのは、登録した人と係です', 1]]],
  ['photo', 'care', '写真を入れる・編集する', [
    ['カメラ', '街の右下の丸いボタンです。撮った写真は、まず「最近撮ったもの」に入ります'],
    ['保存', '「最近撮ったもの」の写真は、この端末の写真箱の中だけにあります。開いて「保存」、次に「画像を保存」を押すと、写真アプリに入ります'],
    ['入れる', `街の左下の丸を押すと「最近撮ったもの」が開きます。スマホの写真を一度に${RULES.atOnce}枚まで入れられます`],
    ['留める', `お気に入りを${RULES.pins}枚まで、写真店に置けます。自分だけに見え、ログインすればどの端末でも開けます`],
    ['元の写真', '留めるのは、小さくした写真です。元の写真は、スマホから消さないでください', 1],
    ['編集', '明るさ、色、切り抜き、傾きを変えられます。切り抜く所は、写真を指でなぞってずらします。写真店で編集すると、留めた写真が編集したものに替わります。「最近撮ったもの」では、別の1枚が増えます', 1],
    ['タグ', '写真店の写真に付けられます。その写真を開くと、同じタグの大会が下に出ます', 1],
    ['大会に出すかも', 'この印を付けた写真は、間違って共有できないようになります', 1]]],
  ['share', 'share', 'みんなに見せる', [
    ['共有する', '写真店に留めた写真から、週に1枚選びます。月曜に、また1枚載せられます'],
    ['見える人', '登録していない人も見られます。ニックネームが一緒に出ます'],
    ['写さない', '顔、名札、制服、家の近くが分かるものは載せません。人が写る時は、本人の了解を取ってください'],
    ['今週のお題', '毎週月曜に替わります。サイコロで出るものとは別です。お題と関係ない写真も共有できます'],
    ['お題を足す', 'アパートの「お題を足す・見る」から、一人3つまで足せます。次の週から、足した順に使われます', 1],
    ['付箋', '写真を開くと、ひとことを貼れます。1枚に一人5つまでです', 1],
    ['写真展', '季節ごとの写真を、額に入れて1枚ずつ見られます', 1],
    ['消す', '自分が共有した写真は、開いて「この写真を消す」で消せます。その週なら、もう一度1枚載せられます', 1],
    ['気になる写真', '写真を開いて「この写真が気になる」を押すと、係だけに届きます。だれが知らせたかは伝わりません', 1]]],
  ['join', 'office', '登録と合言葉', [
    ['部の合言葉', '部で配られる言葉です。使うのは、登録と再設定の時だけです'],
    ['ニックネーム', 'LINEと同じ名前にしてね。12文字までで、共有した写真に出ます。後から変えられます'],
    ['自分の合言葉', `${RULES.passMin}文字以上で、自分で決めます。ログインする時に使います。ひらがなで打つ時は、「見せる」を押してください`],
    ['ログイン', 'ふだんは、この端末が覚えています。聞かれた時は、管理棟の「前に登録した」から入ってください'],
    ['聞かれる時', '機種変更をした時、別のアプリで開いた時、半年使わなかった時などです', 1],
    ['係', '写真箱を管理する部員です。合言葉の再設定や、気になる写真の対応をします', 1],
    ['合言葉を忘れた時', '係に「再設定」を頼みます。その後、管理棟の「再設定」で、新しい合言葉を決めてください', 1],
    ['やめる時', '管理棟の「自分の登録」にあります。留めた写真は消えます。共有した写真は、残すか消すかを選べます', 1]]],
  ['phone', '', 'iPhoneで使う時', [
    ['LINEから開く時', 'LINEの中の画面ではなく、Safariで開き直してください。LINEの中とSafariでは、ログインが別々になります'],
    ['ホーム画面', '共有ボタンの「ホーム画面に追加」で入れると、画面が広くなり、ログインも消えにくくなります。Safariとはログインも「最近撮ったもの」も別なので、追加したアイコンから開いて登録してください'],
    ['消えることがある', 'Safariは、しばらく開かないサイトのログインと「最近撮ったもの」を消すことがあります。留めた写真は消えません'],
    ['傾き', '許可すると、スマホの傾きで街が少し動きます。開き直した時は、街の上の「傾きで動かす」を押してください。管理棟の「街の動き」で止められます。傾きの値は、保存も送信もしません', 1]]],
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
        page.innerHTML = `<div class="top"><span>${i + 1} / ${last}</span><button class="plain" data-skip>説明をスキップ</button></div>${img ? `<img src="img/${img}.webp" alt="">` : ''}${i ? '' : '<p class="hello">ようこそ、写真箱へ</p>'}<h3>${title}</h3>${list(l.filter(x => !x[2]))}<div class="row">${i ? '<button class="sub" data-back>戻る</button>' : ''}<button class="main" data-next>次へ</button></div>`;
      } else if (loggedIn) page.innerHTML = '<h3>案内はここまでです</h3><p>街の左上の「?」から、いつでも見直せます。</p><button class="main wide" data-v="look">街へ</button>';
      else page.innerHTML = `<h3>どちらで始めますか</h3>
        <button class="choice" data-v="join"><b>自分のアカウントを作る</b><span>部員の人。部の合言葉が必要です</span></button>
        <button class="choice" data-v="look"><b>そのまま見る</b><span>登録なし。後からでも登録できます</span></button>
        <button class="plain" data-v="back">前に登録したことがある</button><p class="hint">くわしい説明は、街の左上の「?」にあります。</p>`;
      page.querySelector('.main,.choice')?.focus({ preventScroll: true }); d.scrollTop = 0;
    };
    d.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if ('next' in b.dataset) show(i + 1); else if ('back' in b.dataset) show(i - 1); else if ('skip' in b.dataset) show(last); else if (b.dataset.v) close(b.dataset.v); });
    show(0);
  }, 'guide');
  memo.set(v === 'join' || v === 'back' ? 'join' : 'look'); return v;
}
