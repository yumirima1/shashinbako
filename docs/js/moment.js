import { CONFIG } from './config.js';
import { sunrise, sunset, today } from './time.js';

// いまの街の様子：季節、時間、天気、行事。
export const NAMES = {
  season: { haru: '春', natsu: '夏', aki: '秋', fuyu: '冬' }, time: { asa: '朝', hiru: '昼', yugata: '夕方', yoru: '夜' },
  sky: { hare: '晴れ', kumori: 'くもり', ame: '雨', yuki: '雪' }, event: { '': 'なし', shogatsu: '正月', setsubun: '節分', valentine: 'バレンタイン', hina: 'ひな祭り', dontaku: '博多どんたく', kodomo: 'こどもの日', yamakasa: '博多祇園山笠', tanabata: '七夕', hanabi: '花火大会', hojoya: '放生会', tsukimi: 'お月見', halloween: 'ハロウィン', xmas: 'クリスマス', omisoka: '大みそか' },
};
const FUKUOKA = [33.59, 130.4], H = 3600e3;
export function timeOf(now = Date.now()) {
  const a = sunrise(...FUKUOKA, now), b = sunset(...FUKUOKA, now);
  return now < a - H / 2 || now > b + H / 2 ? 'yoru' : now < a + 3 * H ? 'asa' : now > b - 1.5 * H ? 'yugata' : 'hiru';
}
// 行事 [名前, 飾る初めの日, 終わりの日, 天気, 当日の初め, 当日の終わり]。当日は本当の天気の代わりに、行事に合う天気を出す。日が重なる時は上にあるものを先に見る
// 中秋の名月は国立天文台の一覧、節分は立春の前の日（2021年から2057年は、4で割って1余る年だけ2月2日）
const MEIGETSU = { 2026: '09-25', 2027: '09-15', 2028: '10-03', 2029: '09-22', 2030: '09-12', 2031: '10-01', 2032: '09-19', 2033: '09-08', 2034: '09-27', 2035: '09-16', 2036: '10-04' };
const before = (d, n) => new Date(Date.parse(`2001-${d}T00:00:00Z`) - n * 864e5).toISOString().slice(5, 10);
const events = y => { const s = y % 4 === 1 ? '02-02' : '02-03', m = MEIGETSU[y]; return [
  ...(m ? [['tsukimi', m, m, 'hare', m]] : []),
  ['shogatsu', '01-01', '01-07', 'hare', '01-01', '01-03'], ['setsubun', '02-01', s, 'hare', s], ['valentine', '02-10', '02-14', 'hare', '02-14'], ['hina', '02-25', '03-03', 'hare', '03-03'],
  ['dontaku', '05-03', '05-04', 'hare', '05-03'], ['kodomo', '04-25', '05-05', 'hare', '05-05'], ['tanabata', '07-05', '07-07', 'hare', '07-07'], ['yamakasa', '07-01', '07-15', 'hare', '07-15'], ['hanabi', '08-01', '08-15', 'hare', '08-05', '08-13'],
  ['hojoya', '09-12', '09-18', 'hare', '09-15'], ...(m ? [['tsukimi', before(m, 2), m, 'hare', m]] : []), ['halloween', '10-25', '10-31', 'kumori', '10-25'], ['xmas', '12-01', '12-25', 'yuki', '12-24'], ['omisoka', '12-29', '12-31', 'yuki', '12-31'],
]; };
const find = ymd => { const d = ymd.slice(5); return events(+ymd.slice(0, 4)).find(e => d >= e[1] && d <= e[2]); };
export const eventOf = (ymd = today()) => find(ymd)?.[0] || '';
export const seasonOf = (ymd = today()) => CONFIG.seasonOfMonth[+ymd.slice(5, 7)];
// 見本で行事を選んだ時に、合わせて替える天気と季節
export const EVENT_LOOK = Object.fromEntries(events(2026).map(e => [e[0], { sky: e[3], season: seasonOf(`2026-${e[2]}`) }]));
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
