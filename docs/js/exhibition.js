import { esc, src } from './ui.js';
import { jpDate } from './time.js';

// 季節の写真展。その季節に共有された写真を、撮った順に1枚ずつ、暗い部屋の壁に掛けて見せる
export function exhibition(box) {
  const list = [...box.list].sort((a, b) => a.at - b.at), who = [...new Set(list.map(p => p.nick))], d = document.createElement('dialog'), back = document.activeElement;
  d.id = 'show'; d.className = box.season; d.setAttribute('aria-label', box.title);
  d.innerHTML = `<button class="x" aria-label="写真展を出る"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15"/></svg></button><div class="wall" tabindex="0">
    <section class="plate"><p>写真箱</p><h3>${esc(box.title)}</h3><p>${list.length}枚・${who.length}人</p><ul>${who.map(n => `<li>${esc(n)}</li>`).join('')}</ul><p class="go">横に進む →</p></section>
    ${list.map((p, i) => `<section><figure><img ${i > 1 ? 'loading="lazy" ' : ''}src="${src(p.blob)}" alt="${esc(p.nick)}さんの写真"></figure><p class="cap"><b>${p.theme ? `「${esc(p.theme)}」` : '無題'}</b><span>${esc(p.nick)}　${jpDate(p.at)}</span>${p.notes.length ? `<q>${esc(p.notes[0].text)}</q>` : ''}</p></section>`).join('')}
    <section class="plate"><h3>おわり</h3><p>見てくれて、ありがとうございました。</p><button class="main" data-end>写真展を出る</button><button class="sub" data-top>はじめから見る</button></section></div>
    <nav><button data-go="-1" aria-label="前の写真">‹</button><span aria-live="polite"></span><button data-go="1" aria-label="次の写真">›</button></nav>`;
  document.body.append(d);
  const wall = d.querySelector('.wall'), all = [...wall.children], nav = d.querySelector('nav'), now = () => Math.round(wall.scrollLeft / wall.clientWidth), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const to = i => wall.scrollTo({ left: Math.max(0, Math.min(all.length - 1, i)) * wall.clientWidth, behavior: calm ? 'auto' : 'smooth' });
  let was = -1; const mark = () => { const i = now(); if (i === was) return; was = i; nav.querySelector('span').textContent = i > 0 && i <= list.length ? `${i} / ${list.length}` : ''; nav.children[0].disabled = !i; nav.children[2].disabled = i === all.length - 1; all.forEach((s, n) => { s.inert = n !== i; }); };
  const end = () => { d.close(); d.remove(); back?.isConnected && back.focus({ preventScroll: true }); };
  wall.addEventListener('scroll', mark, { passive: true }); new ResizeObserver(() => { if (was >= 0) wall.scrollLeft = was * wall.clientWidth; }).observe(wall);
  nav.onclick = e => { const b = e.target.closest('[data-go]'); if (b) to(now() + +b.dataset.go); };
  d.addEventListener('keydown', e => { const s = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (s) { e.preventDefault(); to(now() + s); } });
  d.querySelector('.x').onclick = d.querySelector('[data-end]').onclick = end; d.querySelector('[data-top]').onclick = () => to(0); d.addEventListener('cancel', e => { e.preventDefault(); end(); });
  d.showModal(); mark();
}
