// 控えの暗号化。鍵の言葉は控えの中にもサーバーにも残らないので、別の場所に覚えておく。
const enc = new TextEncoder(), ROUNDS = 600000;
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
const un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function key(pass, salt, iterations) {
  const k = await crypto.subtle.importKey('raw', enc.encode(pass.normalize('NFKC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
const toJson = v => v instanceof Blob ? v.arrayBuffer().then(b => ({ $blob: b64(new Uint8Array(b)), type: v.type }))
  : Array.isArray(v) ? Promise.all(v.map(toJson))
  : v && typeof v === 'object' ? Promise.all(Object.entries(v).map(async ([k, x]) => [k, await toJson(x)])).then(Object.fromEntries) : Promise.resolve(v);
export async function lock(data, pass) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const body = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(pass, salt, ROUNDS), enc.encode(JSON.stringify(await toJson(data))));
  return new Blob([JSON.stringify({ app: 'shashinbako', v: 1, rounds: ROUNDS, salt: b64(salt), iv: b64(iv), body: b64(new Uint8Array(body)) })], { type: 'application/json' });
}
export async function unlock(text, pass) {
  const f = JSON.parse(text);
  if (f.app !== 'shashinbako' || f.v !== 1) throw new Error('写真箱の控えではありません。');
  let out; try { out = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un64(f.iv) }, await key(pass, un64(f.salt), f.rounds), un64(f.body)); } catch { throw new Error('控えの鍵が違います。'); }
  return JSON.parse(new TextDecoder().decode(out), (k, v) => v && v.$blob ? new Blob([un64(v.$blob)], { type: v.type }) : v);
}
