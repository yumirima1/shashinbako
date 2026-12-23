import { CONFIG } from './config.js';
import { THEMES } from './themes.js';

// 次にどっちへ曲がるかを決めるサイコロ。面は「左・右・まっすぐ」が2つずつ。
const WAYS = ['左', '右', 'まっすぐ'];
const ARROW = ['M34 10L10 30L34 50L34 38L54 38L54 22L34 22Z', 'M30 10L54 30L30 50L30 38L10 38L10 22L30 22Z', 'M30 8L52 32L39 32L39 54L21 54L21 32L8 32Z'];
const FACES = [ // 面の向きと、その面を正面に出す回転
  [0, 'rotateY(0deg)', [0, 0]], [1, 'rotateY(90deg)', [0, -90]], [2, 'rotateX(90deg)', [-90, 0]],
  [0, 'rotateY(180deg)', [0, 180]], [1, 'rotateY(-90deg)', [0, 90]], [2, 'rotateX(-90deg)', [90, 0]],
];

export function setupDice(calm) {
  const dlg = document.getElementById('dice'), cube = document.getElementById('cube'), out = document.getElementById('dice-out'), roll = document.getElementById('dice-roll');
  cube.innerHTML = FACES.map(([w, tr]) => `<i class="w${w}" style="transform:${tr} translateZ(var(--r))"><svg viewBox="0 0 60 60" aria-hidden="true"><path d="${ARROW[w]}"/></svg></i>`).join('');
  document.getElementById('dice-note').hidden = !CONFIG.diceSafetyNote;
  const theme = document.getElementById('dice-theme');
  let last = -1;
  const pick = () => { let i; do i = Math.floor(Math.random() * THEMES.length); while (i === last); return THEMES[last = i]; };
  let turn = 0, busy = false;
  const throwIt = () => {
    if (busy) return;
    busy = true; turn++;
    const n = new Uint32Array(1);
    do crypto.getRandomValues(n); while (n[0] >= 4294967292); // 6で割り切れない端を捨て、かたよりをなくす
    const [w, , [x, y]] = FACES[n[0] % 6];
    out.textContent = 'ころころ…'; theme.textContent = '\u00a0';
    cube.style.transform = `rotateX(${x + 720 * turn}deg) rotateY(${y + 1080 * turn}deg)`;
    cube.parentElement.classList.remove('hop'); void cube.offsetWidth; cube.parentElement.classList.add('hop');
    setTimeout(() => { out.textContent = w === 2 ? 'まっすぐ進む' : `次は${WAYS[w]}へ`; theme.textContent = `お題：${pick()}`; busy = false; }, calm() ? 0 : 1350);
  };
  roll.onclick = throwIt; cube.parentElement.onclick = throwIt;
  document.getElementById('dice-close').onclick = () => dlg.close();
  dlg.onclick = e => { if (e.target === dlg) dlg.close(); };
  return () => { out.textContent = 'どっちへ曲がる？'; theme.textContent = '\u00a0'; dlg.showModal(); };
}
