// 変えやすい決めごとは、すべてここに集める。

export const CONFIG = {
  // サーバーの住所。鍵ではないので、公開してよい
  api: 'https://vfkvzrssuveepnspszqi.supabase.co/functions/v1/api',
  // 季節は日付で変える（月 → 季節）
  seasonOfMonth: { 1: 'fuyu', 2: 'fuyu', 3: 'haru', 4: 'haru', 5: 'haru', 6: 'natsu', 7: 'natsu', 8: 'natsu', 9: 'aki', 10: 'aki', 11: 'aki', 12: 'fuyu' },
  // 見本版。データをこの端末の中だけに置き、見本の写真や大会を入れておく
  preview: false,
  // 「立ち止まって使ってね」と出す
  diceSafetyNote: true,
  // 前回の場所から始める
  rememberPlace: true,
  // 福岡市の天気（Open-Meteo）。決まった地点だけを聞き、現在位置は送らない
  weather: 'https://api.open-meteo.com/v1/forecast?latitude=33.59&longitude=130.40&current=weather_code',
};

export const RULES = { pins: 10, atOnce: 20, longSide: 1600, bytes: 300 * 1024, thumb: 480, thumbBytes: 60 * 1024, tries: 5, lockMinutes: 10, passMin: 8 };
// スポットの種類と、地図での色。サーバー（core.js の KINDS）とそろえる
export const KINDS = [['海', '#6fc0dc'], ['見晴らし', '#f0a868'], ['花と緑', '#93cc7e'], ['水辺', '#8fa8ea'], ['橋', '#d9c3a0'], ['神社とお寺', '#ec7f6a'], ['歴史', '#d8b84e'], ['街とアート', '#d99ac9'], ['', '#efe6d6']];
export const TAGS = ['花', '風景', '空', '海', '街', '人', 'いきもの', '食べもの', '夜', '光', '季節', 'モノクロ'];

// 街の並び。左から順に、撮る物と、開く機能。close は5倍と10倍で見える物
export const BUILDINGS = [
  { id: 'spot', name: '灯台', role: 'スポット', color: '#8fc0c8', line: '近くの写真スポットを探す', close: ['海を照らす灯り', '海を撮る三脚'] },
  { id: 'dice', name: 'サイコロ', role: 'サイコロ', color: '#e9dcc0', line: '次に曲がる方向と、お題を決める', close: ['ベンチのサイコロ', '矢印の面'] },
  { id: 'care', name: '写真店', role: '整理', color: '#e09a78', line: 'お気に入りを10枚まで留めて、編集する', close: ['留めた写真とカメラ', '古いカメラ'] },
  { id: 'share', name: 'アパート', role: '共有', color: '#edbd6c', line: 'みんなの写真を見る、週に1枚載せる', close: ['玄関', '玄関先の猫'] },
  { id: 'contest', name: '掲示板', role: '大会', color: '#b9c08a', line: '大会の締切を見る、登録する', close: ['大会の貼り紙', 'いちばん近い締切'] },
  { id: 'office', name: '管理棟', role: '管理棟', color: '#9db8ac', line: '登録とログイン、この端末の設定', close: ['鍵の看板', '鍵の札'] },
];
export const RECENT = { id: 'recent', name: '最近撮ったもの', role: '最近撮ったもの', color: '#d8cdb8' };
