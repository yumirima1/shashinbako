// 変えやすい決めごとは、すべてここに集める。

export const CONFIG = {
  // サーバーの住所。鍵ではないので、公開してよい
  api: 'https://vfkvzrssuveepnspszqi.supabase.co/functions/v1/api',
  // 季節は日付で変える（月 → 季節）
  seasonOfMonth: { 1: 'fuyu', 2: 'fuyu', 3: 'haru', 4: 'haru', 5: 'haru', 6: 'natsu', 7: 'natsu', 8: 'natsu', 9: 'aki', 10: 'aki', 11: 'aki', 12: 'fuyu' },
  // 見本版。データをこの端末の中だけに置き、見本の写真や大会を入れておく
  preview: false,
  // 見本のあいだだけ、季節を手で切り替えるボタンを出す
  showSeasonSwitch: false,
  // 画面の下の道しるべ
  showDock: true,
  // サイコロはいつも手元に置く
  showDice: true,
  // 「止まって振ってね」と出す
  diceSafetyNote: true,
  // 前回の場所から始める
  rememberPlace: true,
  // 建物と建物のあいだのスクロール量（px）
  scrollPerStop: 900,
};

// 散歩道の絵に映る、いまの様子。main.js がデータから書き換える。
export const LIVE = {
  spotDirection: 0.6,    // 近いスポットの方向（-1 西 〜 1 東）
  sharedPhotos: 0,       // 共有された写真の枚数 = 灯る窓の数
  contestDaysLeft: [],   // これからの大会の、締切までの日数（近い順に3つ）
  pins: [],              // 自分が留めた写真（軒先に干す絵）
};

export const RULES = { pins: 10, longSide: 1600, bytes: 300 * 1024, thumb: 480, thumbBytes: 60 * 1024, tries: 5, lockMinutes: 10, passMin: 8 };
export const TAGS = ['花', '風景', '空', '海', '街', '人', 'いきもの', '食べもの', '夜', '光', '季節', 'モノクロ'];

// 散歩道に出てくる順番。side: 1 は右、-1 は左。
export const BUILDINGS = [
  { id: 'spot', name: '背伸びする塔', role: 'スポット', side: 1, color: '#f3c65b',
    line: '首を伸ばして、近くの写真スポットの方を向いています。' },
  { id: 'care', name: 'しずくの家', role: '整理', side: -1, color: '#83c3cd',
    line: 'お気に入りの写真を、洗濯バサミで留めて干すところです。' },
  { id: 'share', name: '窓だらけの丘', role: '共有', side: 1, color: '#8fbf8b',
    line: '写真が1枚増えるごとに、窓が1つ灯ります。' },
  { id: 'contest', name: '風の発着場', role: '大会', side: -1, color: '#ef9a86',
    line: '締切が近い紙飛行機ほど、よく羽ばたきます。' },
  { id: 'office', name: '管理棟', role: '管理棟', side: 1, color: '#a99bc9',
    line: 'たんすの形の建物です。ログインが必要なことは、ここに集まっています。' },
];
