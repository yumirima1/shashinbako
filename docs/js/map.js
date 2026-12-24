import { AREA, LAND, toMap, fromMap } from './map-data.js';
import { esc } from './ui.js';

// 手づくりの地図。地図画像を配信元から取らないので、通信も利用規約の心配もいらない。
// 後で本物の地図に替える時は、この関数と同じ形（返り値の mark と onpick）で作る。
const VIEWS = { all: ['全体', 0, 0, AREA.w, AREA.h], ito: ['糸島', 0, 60, 430, 350], city: ['福岡市', 470, 150, 290, 236] };
const PLACES = [['姪浜', 33.5836, 130.3252], ['天神', 33.5914, 130.3989], ['博多駅', 33.5898, 130.4207], ['筑前前原', 33.5575, 130.1994]];
export function paperMap(host, spots, { onpick, onspot, view = 'all' } = {}) {
  let v = view, me = null;
  host.className = 'map';
  host.innerHTML = `<div class="tabs">${Object.entries(VIEWS).map(([k, [n]]) => `<button data-z="${k}">${n}</button>`).join('')}</div>
    <svg role="group" aria-label="写真箱の範囲の地図"><rect x="-200" y="-200" width="1400" height="1200" fill="#1b2a32"/>
    <g>${Object.entries(LAND).map(([n, d]) => `<path d="${d}" fill="${n === '福岡市' ? '#4a5648' : n === '糸島市' ? '#5e5540' : '#34373a'}" fill-rule="evenodd" stroke="#16151a" stroke-width="1.5" vector-effect="non-scaling-stroke"/>`).join('')}</g><g class="names"></g><g class="pins"></g><g class="me"></g></svg>
    <p class="src">地図：国土地理院「地球地図日本」を加工。海岸線と位置はおおよそです。</p>`;
  const svg = host.querySelector('svg'), unit = () => VIEWS[v][3] / (svg.clientWidth || 360);
  const draw = () => {
    const [, x, y, w, h] = VIEWS[v]; svg.setAttribute('viewBox', `${x} ${y} ${w} ${h}`); svg.style.aspectRatio = `${w}/${h}`;
    host.querySelectorAll('[data-z]').forEach(b => b.setAttribute('aria-pressed', b.dataset.z === v));
    const u = unit();
    svg.querySelector('.names').innerHTML = PLACES.map(([n, a, o]) => { const [X, Y] = toMap(a, o); return `<g transform="translate(${X} ${Y}) scale(${u})"><circle r="2.5" fill="#efe6d6" stroke="none"/>${v === 'all' && n === '天神' ? '' : `<text y="-6" text-anchor="middle">${n}</text>`}</g>`; }).join('');
    svg.querySelector('.pins').innerHTML = spots.map((s, i) => { const [X, Y] = toMap(s.lat, s.lon); return `<g class="pin" data-i="${i}" transform="translate(${X} ${Y}) scale(${u})"><title>${esc(s.name)}</title><circle cy="-14" r="20" fill="transparent" stroke="none"/><path d="M0 0C-4-8-11-11-11-19A11 11 0 0 1 11-19C11-11 4-8 0 0Z" fill="#d2553a" stroke="#fff" stroke-width="2"/><circle cy="-19" r="4" fill="#fff" stroke="none"/></g>`; }).join('');
    if (me) { const [X, Y] = toMap(...me); svg.querySelector('.me').innerHTML = `<g transform="translate(${X} ${Y}) scale(${u})"><circle r="14" fill="#8fc0c8" opacity=".22" stroke="none"/><circle r="7" fill="#8fc0c8" stroke="#fff" stroke-width="3"/></g>`; }
  };
  host.querySelectorAll('[data-z]').forEach(b => { b.onclick = () => { v = b.dataset.z; draw(); }; });
  svg.addEventListener('click', e => {
    const p = e.target.closest('.pin'); if (p && onspot) return onspot(spots[p.dataset.i]);
    const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse()); onpick?.(...fromMap(q.x, q.y));
  });
  new ResizeObserver(draw).observe(svg); draw();
  return { mark(lat, lon) { me = [lat, lon]; draw(); } };
}
