import { THEMES } from './themes.js';
import { nextSun, clock } from './time.js';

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
  const s = nextSun(33.59, 130.4);
  return `${s.label} ${s.left}（${clock(s.at)}）`;
}
