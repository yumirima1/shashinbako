import { CONFIG } from './config.js';
import { sunrise, sunset, today } from './time.js';

// いまの街の様子：季節、時間、天気、行事。
export const NAMES = {
  season: { haru: '春', natsu: '夏', aki: '秋', fuyu: '冬' }, time: { asa: '朝', hiru: '昼', yugata: '夕方', yoru: '夜' },
  sky: { hare: '晴れ', kumori: 'くもり', ame: '雨', yuki: '雪' }, event: { '': 'なし', halloween: 'ハロウィン', xmas: 'クリスマス', shogatsu: '正月', tanabata: '七夕' },
};
const FUKUOKA = [33.59, 130.4], H = 3600e3;
export function timeOf(now = Date.now()) {
  const a = sunrise(...FUKUOKA, now), b = sunset(...FUKUOKA, now);
  return now < a - H / 2 || now > b + H / 2 ? 'yoru' : now < a + 3 * H ? 'asa' : now > b - 1.5 * H ? 'yugata' : 'hiru';
}
export function eventOf(ymd = today()) {
  const d = ymd.slice(5); // 月-日
  return d >= '10-25' && d <= '10-31' ? 'halloween' : d >= '12-01' && d <= '12-25' ? 'xmas' : d >= '01-01' && d <= '01-07' ? 'shogatsu' : d >= '07-01' && d <= '07-07' ? 'tanabata' : '';
}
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
// 行事に合う天気。行事の当日は、本当の天気の代わりにこれを出す
export const EVENT_SKY = { xmas: 'yuki', halloween: 'kumori', shogatsu: 'hare', tanabata: 'hare' };
const DAYS = { xmas: ['12-24', '12-25'], halloween: ['10-25', '10-31'], shogatsu: ['01-01', '01-03'], tanabata: ['07-07', '07-07'] };
const skyOf = (ymd, season, event) => { const d = ymd.slice(5), r = DAYS[event]; return r && d >= r[0] && d <= r[1] ? EVENT_SKY[event] : season === 'fuyu' && sky === 'ame' ? 'yuki' : sky; }; // 冬（12月から2月）の雨は、街では雪にする
export const now = (ymd = today()) => { const season = seasonOf(ymd), event = eventOf(ymd); return { season, time: timeOf(), sky: skyOf(ymd, season, event), event }; };
