import { CONFIG } from './config.js';
import { sunrise, sunset, today } from './time.js';

// いまの街の様子：季節、時間、天気、行事。
export const NAMES = {
  season: { haru: '春', natsu: '夏', aki: '秋', fuyu: '冬' }, time: { asa: '朝', hiru: '昼', yugata: '夕方', yoru: '夜' },
  sky: { hare: '晴れ', kumori: 'くもり', ame: '雨', yuki: '雪' }, event: { '': 'なし', halloween: 'ハロウィン', xmas: 'クリスマス', omisoka: '大みそか', shogatsu: '正月', tanabata: '七夕' },
};
const FUKUOKA = [33.59, 130.4], H = 3600e3;
export function timeOf(now = Date.now()) {
  const a = sunrise(...FUKUOKA, now), b = sunset(...FUKUOKA, now);
  return now < a - H / 2 || now > b + H / 2 ? 'yoru' : now < a + 3 * H ? 'asa' : now > b - 1.5 * H ? 'yugata' : 'hiru';
}
// 行事 [名前, 飾る初めの日, 終わりの日, 天気, 当日の初め, 当日の終わり]。当日は本当の天気の代わりに、行事に合う天気を出す。上にあるものを先に見る
const EVENTS = [
  ['halloween', '10-25', '10-31', 'kumori', '10-25'], ['xmas', '12-01', '12-25', 'yuki', '12-24'], ['omisoka', '12-29', '12-31', 'yuki', '12-31'], ['shogatsu', '01-01', '01-07', 'hare', '01-01', '01-03'], ['tanabata', '07-01', '07-07', 'hare', '07-07'],
];
const find = ymd => { const d = ymd.slice(5); return EVENTS.find(e => d >= e[1] && d <= e[2]); };
export const eventOf = (ymd = today()) => find(ymd)?.[0] || '';
export const EVENT_SKY = Object.fromEntries(EVENTS.map(e => [e[0], e[3]]));
export const seasonOf = (ymd = today()) => CONFIG.seasonOfMonth[+ymd.slice(5, 7)];
let sky = 'hare', asked = 0;
const kind = c => c < 2 ? 'hare' : c <= 48 ? 'kumori' : c >= 71 && c <= 77 || c === 85 || c === 86 ? 'yuki' : 'ame';
// 天気は30分に一度だけ聞く。聞けない時は、前の天気のままにする
export async function weather() {
  if (CONFIG.preview || Date.now() - asked < H / 2) return sky;
  asked = Date.now();
  try { const r = await fetch(CONFIG.weather, { signal: AbortSignal.timeout(6000), referrerPolicy: 'no-referrer', credentials: 'omit' }), c = (await r.json()).current?.weather_code; if (r.ok && Number.isInteger(c)) sky = kind(c); } catch { /* つながらない日は、そのまま */ }
  return sky;
}
// 冬（12月から2月）の雨は、街では雪にする
const skyOf = (ymd, season) => { const d = ymd.slice(5), e = find(ymd); return e && d >= e[4] && d <= (e[5] || e[2]) ? e[3] : season === 'fuyu' && sky === 'ame' ? 'yuki' : sky; };
export const now = (ymd = today()) => { const season = seasonOf(ymd), event = eventOf(ymd); return { season, time: timeOf(), sky: skyOf(ymd, season), event }; };
