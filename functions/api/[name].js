// Cloudflare Pages の中継ぎ。画面と同じ住所で受けて、Supabase の処理へ渡す。
// ログインの印は HttpOnly の Cookie なので、画面のスクリプトからは読めない。
export async function onRequestPost({ request, env, params }) {
  const url = new URL(request.url), origin = request.headers.get('origin');
  if (origin !== url.origin) return Response.json({ error: 'ここからは入れません。' }, { status: 403 });
  if (!/^[a-zA-Z]{1,20}$/.test(params.name)) return Response.json({ error: 'ありません。' }, { status: 404 });
  const h = new Headers({ 'x-proxy-key': env.PROXY_KEY, 'x-client-ip': request.headers.get('cf-connecting-ip') || '-' });
  for (const k of ['content-type', 'cookie', 'content-length']) { const v = request.headers.get(k); if (v) h.set(k, v); }
  const r = await fetch(`${env.API_URL}/${params.name}`, { method: 'POST', headers: h, body: await request.arrayBuffer() });
  const out = new Headers({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }), c = r.headers.get('set-cookie');
  if (c?.startsWith('__Host-hako=')) out.set('set-cookie', c);
  return new Response(r.body, { status: r.status, headers: out });
}
