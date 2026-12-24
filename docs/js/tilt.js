import { CONFIG } from './config.js';

// スマホの傾き。値はこのファイルの変数の中だけで使い、保存も送信もしない。
const memo = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* 覚えないだけ */ } } };
const still = matchMedia('(prefers-reduced-motion:reduce)'), KEY = 'shashinbako.motion', ASKED = 'shashinbako.tilt';
let on = memo.get(KEY) !== 'off', out = () => {}, base = null, live = false, frame = null;
export const moves = () => on && !still.matches;
export const usesTilt = () => live;

function read(e) {
  if (!moves() || e.gamma === null || e.beta === null) return;
  const a = (screen.orientation?.angle ?? window.orientation ?? 0) * Math.PI / 180, x = e.gamma * Math.cos(a) + e.beta * Math.sin(a), y = e.beta * Math.cos(a) - e.gamma * Math.sin(a);
  // 持ち方がどうでも、いまの角度を真ん中として扱う
  if (!base || Math.abs(x - base[0]) > 60 || Math.abs(y - base[1]) > 60) base = [x, y];
  base[0] += (x - base[0]) * .006; base[1] += (y - base[1]) * .006;
  const lim = v => Math.max(-1, Math.min(1, v / 20)); live = true; out(lim(x - base[0]), lim(y - base[1]));
}
export function start(fn) {
  out = fn; addEventListener('deviceorientation', read);
  if (CONFIG.preview && window.claude?.use) Promise.race([claude.use('permissions'), new Promise(r => setTimeout(r, 8000, null))]).then(async p => { if (p) { frame = { p, state: await p.state?.('motion') }; } }).catch(() => {});
}
// iPhoneは、開き直すたびに許可が切れる。前に許した人には勝手に聞かず、押した時だけ聞くボタンを出す
export const wantsTap = () => moves() && !live && !frame && matchMedia('(pointer:coarse)').matches && typeof DeviceOrientationEvent !== 'undefined' && !!DeviceOrientationEvent.requestPermission && memo.get(ASKED) === 'yes';
// 最初のシャッターの時に、一度だけ聞く。断られたら二度と聞かず、指とマウスで動かす
export async function askOnce(again) {
  if (!moves() || live || !matchMedia('(pointer:coarse)').matches) return;
  const need = typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission, was = memo.get(ASKED);
  if (was !== null && !again) return;
  try {
    if (frame && frame.state !== 'unavailable' && frame.state !== 'granted') { memo.set(ASKED, 'yes'); frame.state = await frame.p.request(['motion']); }
    if (need) memo.set(ASKED, await DeviceOrientationEvent.requestPermission() === 'granted' ? 'yes' : 'no');
  } catch { if (need) memo.set(ASKED, 'no'); }
}
export async function set(v) { on = v; memo.set(KEY, v ? 'on' : 'off'); if (v) await askOnce(true); else out(0, 0); }
