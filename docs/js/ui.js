// 画面の部品。データの文字は、必ず esc を通してから入れる
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const urls = new WeakMap();
export const src = blob => { if (typeof blob === 'string') return blob; let u = urls.get(blob); if (!u) urls.set(blob, u = URL.createObjectURL(blob)); return u; };

let timer;
export function toast(msg) {
  const t = document.getElementById('toast'), host = [...document.querySelectorAll('dialog[open]')].at(-1) || document.body;
  host.append(t); t.textContent = msg; t.classList.add('on');
  clearTimeout(timer); timer = setTimeout(() => t.classList.remove('on'), 3600);
}
// 失敗は、その理由を短く出す。押している間は二重に動かさない
export async function run(btn, fn) {
  if (btn?.getAttribute('aria-busy') === 'true') return;
  btn?.setAttribute('aria-busy', 'true');
  try { return await fn(); }
  catch (e) { if (e?.name !== 'AbortError' && e?.code !== 'declined') { if (!e?.message) console.error(e); toast(e?.message || 'うまくいきませんでした。もう一度ためしてください。'); } return undefined; }
  finally { btn?.removeAttribute('aria-busy'); }
}

// 下から出てくる紙。fill(中身の要素, 閉じる関数) で中を組み立てる。閉じた時の値を返す
export function sheet(html, fill, cls = '') {
  return new Promise(done => {
    const d = document.createElement('dialog'), back = document.activeElement; d.className = 'sheet ' + cls;
    d.innerHTML = `<button class="x" aria-label="とじる"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15"/></svg></button>${html}`;
    document.body.append(d);
    const close = v => { if (!d.open) return; document.body.append(document.getElementById('toast')); d.close(); d.remove(); back?.isConnected && back.focus({ preventScroll: true }); done(v); };
    d.querySelector('.x').onclick = () => close();
    d.addEventListener('cancel', e => { e.preventDefault(); close(); });
    let down; d.addEventListener('pointerdown', e => { down = e.target === d; }); d.addEventListener('click', e => { if (e.target === d && down) close(); });
    fill?.(d, close);
    d.showModal();
  });
}
export const ask = (title, body, choices) => sheet(`<h3>${esc(title)}</h3><p>${esc(body)}</p><div class="col">${choices.map(([v, t, c]) => `<button class="${c || 'sub'}" data-v="${v}">${esc(t)}</button>`).join('')}</div>`,
  (d, close) => d.querySelectorAll('[data-v]').forEach(b => { b.onclick = () => close(b.dataset.v); }));

export const chips = (list, on, name) => `<div class="chips" role="group" aria-label="${name}">${list.map(t => `<label><input type="checkbox" value="${esc(t)}"${on.includes(t) ? ' checked' : ''}><span>${esc(t)}</span></label>`).join('')}</div>`;
export const picked = el => [...el.querySelectorAll('.chips input:checked')].map(i => i.value);
