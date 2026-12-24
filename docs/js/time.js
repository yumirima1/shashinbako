// 日付の決まりは、すべて日本時間で数える
const JST = 9 * 3600e3, DAY = 864e5;
const day = ms => Math.floor((ms + JST) / DAY);
export const today = (now = Date.now()) => new Date(now + JST).toISOString().slice(0, 10);
export const daysLeft = (ymd, now = Date.now()) => Math.round(Date.parse(ymd + 'T00:00:00Z') / DAY) - day(now);
// 週は月曜0時に切り替わる（1970-01-01 は木曜）
export const week = ms => Math.floor((day(ms) + 3) / 7);
export const nextMonday = (now = Date.now()) => new Date(((week(now) + 1) * 7 - 3) * DAY - JST);
export const jpDate = v => { const [y, m, d] = (typeof v === 'string' ? v : today(v)).split('-').map(Number); return `${y}年${m}月${d}日`; };
// 12〜2月は、年をまたいで一つの冬
export function seasonBox(ms) {
  const [y, m] = today(ms).split('-').map(Number), i = m === 12 || m < 3 ? 3 : Math.floor((m - 3) / 3);
  return { key: `${m < 3 ? y - 1 : y}-${i}`, name: `${m < 3 ? y - 1 : y}年 ${'春夏秋冬'[i]}の箱`, title: `${m < 3 ? y - 1 : y}年 ${'春夏秋冬'[i]}の写真展`, season: ['haru', 'natsu', 'aki', 'fuyu'][i] };
}

// 日の入りと日の出（NOAAの近似式。誤差は1〜2分ほど）
export const sunset = (lat, lon, now) => sun(lat, lon, -1, now), sunrise = (lat, lon, now) => sun(lat, lon, 1, now);
// 次に来るのが日の入りか日の出か。日が沈んだ後は、次の朝の日の出までを数える
export function nextSun(lat, lon, now = Date.now()) {
  const rise = sunrise(lat, lon, now), set = sunset(lat, lon, now), up = now < rise || now >= set, at = now < rise ? rise : now < set ? set : sunrise(lat, lon, now + DAY), m = Math.max(1, Math.round((at - now) / 6e4));
  return { up, at, label: up ? '日の出まで' : '日没まで', left: `${m >= 60 ? Math.floor(m / 60) + '時間' : ''}${m % 60 || m < 60 ? m % 60 + '分' : ''}` };
}
function sun(lat, lon, side, now = Date.now()) {
  const r = Math.PI / 180, d0 = day(now), y0 = Date.UTC(new Date(now + JST).getUTCFullYear(), 0, 1) / DAY;
  const g = 2 * Math.PI / 365.25 * (d0 - y0 + .25);
  const eq = 229.18 * (.000075 + .001868 * Math.cos(g) - .032077 * Math.sin(g) - .014615 * Math.cos(2 * g) - .040849 * Math.sin(2 * g));
  const dec = .006918 - .399912 * Math.cos(g) + .070257 * Math.sin(g) - .006758 * Math.cos(2 * g) + .000907 * Math.sin(2 * g) - .002697 * Math.cos(3 * g) + .00148 * Math.sin(3 * g);
  const ha = Math.acos(Math.cos(90.833 * r) / (Math.cos(lat * r) * Math.cos(dec)) - Math.tan(lat * r) * Math.tan(dec)) / r;
  return d0 * DAY + (720 - 4 * (lon + side * ha) - eq) * 60e3;
}
export const clock = ms => new Date(ms + JST).toISOString().slice(11, 16).replace(/^0/, '');
