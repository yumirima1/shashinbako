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
// 何枚もの写真を1枚ずつ扱う間、どこまで進んだかを出し続ける。途中でやめることもできる
export async function steps(title, items, work) {
  let stop = false, n = 0, bad = 0, full, shut, show;
  sheet(`<h3>${title}</h3><p class="count"><b></b> / ${items.length}枚目</p><progress max="${items.length}" value="0"></progress><p class="hint">終わるまで、この画面のまま待ってください。</p><button class="sub wide">ここでやめる</button>`,
    (d, close) => { shut = close; d.setAttribute('aria-live', 'polite'); show = i => { d.querySelector('b').textContent = i + 1; d.querySelector('progress').value = i; }; d.querySelector('.wide').onclick = () => close(); }).then(v => { stop = v !== 'end'; });
  for (const [i, x] of items.entries()) {
    if (stop) break; show(i); await new Promise(r => setTimeout(r, 30)); // 画面を描く間を空ける
    try { await work(x); n++; } catch (e) { if (e.full) { full = e; n++; break; } bad++; }
  }
  shut('end'); return { n, bad, full, stop };
}
export const ask = (title, body, choices) => sheet(`<h3>${esc(title)}</h3><p>${esc(body)}</p><div class="col">${choices.map(([v, t, c]) => `<button class="${c || 'sub'}" data-v="${v}">${esc(t)}</button>`).join('')}</div>`,
  (d, close) => d.querySelectorAll('[data-v]').forEach(b => { b.onclick = () => close(b.dataset.v); }));

export const chips = (list, on, name) => `<div class="chips" role="group" aria-label="${name}">${list.map(t => `<label><input type="checkbox" value="${esc(t)}"${on.includes(t) ? ' checked' : ''}><span>${esc(t)}</span></label>`).join('')}</div>`;
export const picked = el => [...el.querySelectorAll('.chips input:checked')].map(i => i.value);
