// JPEG から、撮影場所などの付帯情報をサーバー側でもう一度取り除く。
// 絵を描くのに要る部分だけを書き写すので、知らない情報は残らない。
export function clean(u, maxSide) {
  const bad = () => { throw new Error('jpeg'); };
  if (u.length < 100 || u[0] !== 0xFF || u[1] !== 0xD8) bad();
  const keep = [u.subarray(0, 2)]; let p = 2, w = 0, h = 0, scans = 0;
  for (;;) {
    if (u[p] !== 0xFF) bad();
    while (u[p + 1] === 0xFF) p++;
    const m = u[p + 1];
    if (m === 0xD9) { keep.push(Uint8Array.of(0xFF, 0xD9)); break; }     // 終わり。この後ろに付いた物は捨てる
    if (p + 4 > u.length || m === 0 || m === 1 || (m >= 0xD0 && m <= 0xD8)) bad();
    const len = u[p + 2] << 8 | u[p + 3], end = p + 2 + len;
    if (len < 2 || end > u.length) bad();
    if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC) {
      if (w || len < 8) bad(); h = u[p + 5] << 8 | u[p + 6]; w = u[p + 7] << 8 | u[p + 8];
      if (!w || !h || w > maxSide || h > maxSide) bad();
    }
    // 残すのは、表・枠・走査・再開の間隔と、色の決まりを持つ短い APP14 だけ
    const adobe = m === 0xEE && len === 14 && String.fromCharCode(...u.subarray(p + 4, p + 9)) === 'Adobe';
    if ((m >= 0xC0 && m <= 0xCF) || m === 0xDA || m === 0xDB || m === 0xDD || adobe) keep.push(u.subarray(p, end));
    p = end;
    if (m === 0xDA) {
      if (!w) bad(); scans++;
      const s = p;
      while (p + 1 < u.length && !(u[p] === 0xFF && u[p + 1] !== 0 && !(u[p + 1] >= 0xD0 && u[p + 1] <= 0xD7))) p++;
      if (p + 1 >= u.length) bad();
      keep.push(u.subarray(s, p));
    }
  }
  if (!scans) bad();
  const out = new Uint8Array(keep.reduce((n, k) => n + k.length, 0)); let o = 0;
  for (const k of keep) { out.set(k, o); o += k.length; }
  return out;
}
