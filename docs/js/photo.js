import { RULES } from './config.js';

// 写真の処理は、すべてこの端末の中だけで行う。
// キャンバスに描き直して書き出すので、撮影場所などの付帯情報（EXIF）は残らない。

// 写真は、端末の中のデータか、サーバーの短い時間だけ使えるリンク
export const load = async v => { if (typeof v !== 'string') return v; const r = await fetch(v); if (!r.ok) throw new Error('写真を取り出せませんでした。開き直してください。'); return r.blob(); };
export async function open(from) {
  const blob = await load(from);
  try { return await createImageBitmap(blob, { imageOrientation: 'from-image' }); }
  catch { throw new Error('この写真は、この端末では開けませんでした。JPEGかPNGの写真を選んでください。'); }
}
// 読み込みが終わらない写真（iCloudから届かない時など）を、待ち続けない
const within = (p, ms) => { let t; return Promise.race([p, new Promise((_, ng) => { t = setTimeout(() => ng(new Error('写真の読み込みに時間がかかりすぎました。もう一度選んでください。')), ms); })]).finally(() => clearTimeout(t)); };
// 使い終わった絵の場所をすぐ返す。iPhoneは、ためておける絵の量が少なく、超えると何も描けなくなる
const free = c => { c.width = c.height = 0; };
// 何枚も続けて扱う時の開き方。元の大きさのまま広げず、必要な大きさの絵だけを作る
async function small(file, long) {
  const img = new Image(), url = URL.createObjectURL(file);
  try { img.src = url; await within(img.decode(), 20000); const c = fit({ width: img.naturalWidth, height: img.naturalHeight, img }, long); return c; }
  catch (e) { if (/時間/.test(e.message)) throw e; const b = await within(open(file), 20000); try { return fit(b, long); } finally { b.close(); } }
  finally { img.removeAttribute('src'); URL.revokeObjectURL(url); }
}
export async function thumbOf(file) { const c = await small(file, RULES.thumb); try { return await thumbnail(c); } finally { free(c); } }
export async function packFile(from) { const c = await small(await load(from), RULES.longSide); try { return await pack(c); } finally { free(c); } }
function fit(src, long) {
  const s = Math.min(1, long / Math.max(src.width, src.height)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(src.width * s)); c.height = Math.max(1, Math.round(src.height * s));
  const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(src.img || src, 0, 0, c.width, c.height);
  return c;
}
const jpeg = (c, q) => new Promise((ok, ng) => c.toBlob(b => b ? ok(b) : ng(new Error('写真を保存できる形にできませんでした。')), 'image/jpeg', q));

// 長い辺1600px、300KB以内に収める
export async function pack(src) {
  let c = fit(src, RULES.longSide), blob;
  for (;;) {
    for (const q of [.86, .78, .7, .6, .5]) { blob = await jpeg(c, q); if (blob.size <= RULES.bytes) break; }
    if (blob.size <= RULES.bytes) break;
    const next = fit(c, Math.max(c.width, c.height) * .85); free(c); c = next;
  }
  const out = { blob, thumb: await thumbnail(c), w: c.width, h: c.height }; free(c); return out;
}
async function thumbnail(src) {
  let thumb; for (const [side, q] of [[RULES.thumb, .74], [RULES.thumb, .55], [360, .5], [280, .4]]) { const c = fit(src, side); thumb = await jpeg(c, q); free(c); if (thumb.size <= RULES.thumbBytes) break; }
  return thumb;
}

export const FILTERS = {
  none: { name: 'なし' },
  soft: { name: 'やわらか', con: -.18, bri: .06, sat: -.12, lift: 14 },
  sky: { name: '夏空', con: .1, sat: .28, warm: -.16 },
  dusk: { name: '夕暮れ', con: .05, sat: .12, warm: .34, bri: -.02 },
  film: { name: 'フィルム', con: -.06, sat: -.2, warm: .12, lift: 22 },
  mono: { name: '白黒', con: .14, sat: -1 },
};
export const PLAIN = { filter: 'none', bri: 0, con: 0, warm: 0, tilt: 0, turn: 0, aspect: 0, zoom: 1, x: 0, y: 0 };

// 調節した結果を、長い辺 long px のキャンバスに描く
export function develop(src, e, long, canvas = document.createElement('canvas')) {
  const side = e.turn % 2, sw = side ? src.height : src.width, sh = side ? src.width : src.height;
  const asp = e.aspect ? (sw >= sh ? e.aspect : 1 / e.aspect) : sw / sh, long2 = Math.min(long, Math.max(sw, sh));
  const w = Math.round(asp >= 1 ? long2 : long2 * asp), h = Math.round(asp >= 1 ? long2 / asp : long2);
  canvas.width = w; canvas.height = h;
  const c = canvas.getContext('2d', { willReadFrequently: true }), a = e.tilt * Math.PI / 180, co = Math.abs(Math.cos(a)), si = Math.abs(Math.sin(a));
  // 傾けても角に余白が出ない、いちばん小さな倍率
  const need = Math.max((w * co + h * si) / sw, (w * si + h * co) / sh), s = need * e.zoom;
  const mx = Math.max(0, (sw * s - (w * co + h * si)) / 2), my = Math.max(0, (sh * s - (w * si + h * co)) / 2);
  c.imageSmoothingQuality = 'high'; c.save(); c.translate(w / 2, h / 2); c.rotate(a); c.translate(e.x * mx, e.y * my); c.rotate(e.turn * Math.PI / 2); c.scale(s, s);
  c.drawImage(src, -src.width / 2, -src.height / 2); c.restore();

  const f = FILTERS[e.filter], bri = e.bri + (f.bri || 0), con = e.con + (f.con || 0), warm = e.warm + (f.warm || 0), sat = 1 + (f.sat || 0), lift = f.lift || 0;
  if (!bri && !con && !warm && sat === 1 && !lift) return canvas;
  const lut = gain => Uint8ClampedArray.from({ length: 256 }, (_, i) => { let v = 255 * Math.pow(i / 255, Math.pow(2, -bri * 1.3)) * gain; v = (v - 128) * (1 + con * .9) + 128; return lift + v * (1 - lift / 255); });
  const R = lut(1 + warm * .2), G = lut(1), B = lut(1 - warm * .24), im = c.getImageData(0, 0, w, h), d = im.data;
  for (let i = 0; i < d.length; i += 4) {
    let r = R[d[i]], g = G[d[i + 1]], b = B[d[i + 2]];
    if (sat !== 1) { const l = .299 * r + .587 * g + .114 * b; r = l + (r - l) * sat; g = l + (g - l) * sat; b = l + (b - l) * sat; }
    d[i] = r; d[i + 1] = g; d[i + 2] = b;
  }
  c.putImageData(im, 0, 0);
  return canvas;
}

// スマホへの保存。iPhoneやAndroidでは共有画面から「画像を保存」、そのほかはダウンロード
// 1枚でも、何枚かまとめてでも保存できる（まとめる時は、写真も名前も配列で渡す）
export async function saveToDevice(from, filename) {
  const names = [filename].flat(), blobs = await Promise.all([from].flat().map(load));
  if (window.claude?.use) {
    const d = await Promise.race([claude.use('downloads'), new Promise(r => setTimeout(r, 4000, null))]); if (!d) throw new Error('この見本の画面からは、保存できませんでした。');
    for (const [i, data] of blobs.entries()) await d.save({ filename: names[i], data }); return;
  }
  const files = blobs.map((b, i) => new File([b], names[i], { type: b.type }));
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files })) { await navigator.share({ files }); return; }
  for (const f of files) { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60e3); }
}
