import { THEMES } from './themes.js';
import { sunset, clock } from './time.js';

// 次にどっちへ曲がるかを決めるサイコロ。左、右、まっすぐが同じ割合で出る。
let last = -1;
export function cast() {
  const n = new Uint32Array(1);
  do crypto.getRandomValues(n); while (n[0] >= 4294967295); // 3で割り切れない端を捨て、かたよりをなくす
  let i; do i = Math.floor(Math.random() * THEMES.length); while (i === last);
  return { way: n[0] % 3, theme: THEMES[last = i] };
}
export const WAY = ['次は左へ', '次は右へ', 'まっすぐ進む'];
export function sunLine() {
  const s = sunset(33.59, 130.4), m = Math.round((s - Date.now()) / 6e4);
  return m > 0 ? `日没まで ${m >= 60 ? Math.floor(m / 60) + '時間' : ''}${m % 60}分` : `今日の日没は ${clock(s)} でした`;
}
