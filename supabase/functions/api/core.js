import { clean } from './jpeg.js';
import { prepared } from '../../../docs/js/themes.js';
import { ics } from '../../../docs/js/calendar.js';

// 写真箱のサーバー側。誰が何をできるか、枚数の上限、写真の情報の取り除きは、すべてここで判定する。
// 画面からの申告（部員の番号など）は信じず、ログインの印から部員を決める。

const PINS = 10, SIZE = 300 * 1024, SIDE = 1600, THUMB = 60 * 1024, PASS = 8, LOCK = 10, DAYS = 180, WAIT = 3;
const TAGS = ['花', '風景', '空', '海', '街', '人', 'いきもの', '食べもの', '夜', '光', '季節', 'モノクロ'];
const KINDS = ['海', '見晴らし', '花と緑', '水辺', '橋', '神社とお寺', '歴史', '街とアート'];
export class Rule extends Error {}
const no = m => { throw new Rule(m); };
const enc = new TextEncoder();
const hex = u => [...new Uint8Array(u)].map(b => b.toString(16).padStart(2, '0')).join('');
const isId = v => typeof v === 'string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v);
const id = (v, m = '見つかりません。') => isId(v) ? v : no(m);
const text = (v, max, label, need = true) => { v = typeof v === 'string' ? v.normalize('NFC').replace(/[\u0000-\u001f\u007f\u200b\u200c\u200e\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, '').trim() : ''; if (need && !v) no(`${label}を入れてください。`); if ([...v].length > max) no(`${label}は${max}文字までです。`); return v; };
const nickText = v => text(typeof v === 'string' ? v.normalize('NFKC') : '', 12, 'ニックネーム');
const passText = (v, label = '自分の合言葉') => { if (typeof v !== 'string' || [...v].length < PASS) no(`${label}は${PASS}文字以上にしてください。`); if (v.length > 200) no(`${label}が長すぎます。`); return v; };
const tagsOf = t => Array.isArray(t) ? [...new Set(t)].filter(x => TAGS.includes(x)) : [];
const ms = d => d.getTime();

export function makeApi({ sql, storage, pepper, origin, setupKey, argon }) {
  /* ---- 鍵と合言葉 ---- */
  const hmacKey = crypto.subtle.importKey('raw', enc.encode(pepper), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = async s => new Uint8Array(await crypto.subtle.sign('HMAC', await hmacKey, enc.encode(s)));
  const hash = async p => argon.hash({ password: await mac('pass:' + p.normalize('NFKC')), salt: crypto.getRandomValues(new Uint8Array(16)), iterations: 2, memorySize: 19456, parallelism: 1, hashLength: 32, outputType: 'encoded' });
  const verify = async (p, h) => argon.verify({ password: await mac('pass:' + String(p ?? '').slice(0, 200).normalize('NFKC')), hash: h });
  const tokenHash = async t => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(t)));
  const same = async (a, b) => { const [x, y] = [await mac('eq:' + a), await mac('eq:' + b)]; let d = 0; x.forEach((v, i) => { d |= v ^ y[i]; }); return d === 0; };
  let dummy; // 名前がない時も同じだけ時間をかけ、名前があるかどうかを悟らせない
  const noOne = () => dummy ||= hash(crypto.randomUUID());

  /* ---- 入り口の守り。確かめる前に数えるので、同時に何度送られても上限は超えられない ---- */
  async function attempt(keys, check, wrong) {
    const hs = [];
    for (const [k, max] of keys) hs.push([hex(await mac('try:' + k)), max]);
    for (const [k, max] of hs) {
      const [r] = await sql`insert into hako.tries as t (key, n) values (${k}, 1) on conflict (key) do update set
        n = case when t.until <= now() or t.at < now() - interval '1 day' then 1 else t.n + 1 end,
        until = case when t.until > now() then t.until when t.until is null and t.at >= now() - interval '1 day' and t.n + 1 > ${max} then now() + ${LOCK} * interval '1 minute' end,
        at = now() returning until`;
      if (r.until) no(`続けて間違えたので、あと${Math.max(1, Math.ceil((ms(r.until) - Date.now()) / 6e4))}分お休みです。`);
    }
    const ok = await check();
    if (!ok) no(wrong);
    await sql`delete from hako.tries where key = any(${hs.map(h => h[0])}) or at < now() - interval '2 days'`;
    return ok;
  }
  const club = (q, value) => attempt([[`club:${q.ip}`, 20], ['club', 300]], async () => { const [s] = await sql`select club_hash from hako.settings`; return s && await verify(value, s.club_hash); }, '部の合言葉が違います。');

  /* ---- 写真ファイル ---- */
  const store = (path, init = {}) => fetch(storage.url + path, { ...init, headers: { apikey: storage.key, authorization: `Bearer ${storage.key}`, ...init.headers } });
  const jpegs = async files => {
    const read = async (f, max) => { if (!(f instanceof Blob) || f.size > max) no('写真が大きすぎるか、届いていません。'); try { return clean(new Uint8Array(await f.arrayBuffer()), SIDE); } catch { no('この写真は登録できません。JPEGの写真にしてください。'); } };
    return [await read(files.blob, SIZE), await read(files.thumb, THUMB)];
  };
  async function put(dir, [big, small]) {
    const n = crypto.randomUUID(), paths = [`${dir}/${n}.jpg`, `${dir}/${n}-s.jpg`];
    await sql`insert into hako.trash (path) select unnest(${paths}::text[])`; // 途中で失敗しても、後で片付けられるようにする
    for (const [i, b] of [big, small].entries()) { const r = await store(`/object/photos/${paths[i]}`, { method: 'POST', body: b, headers: { 'content-type': 'image/jpeg', 'cache-control': 'max-age=3600' } }); if (!r.ok) throw new Error('storage put ' + r.status); }
    return paths;
  }
  async function copy(dir, from) {
    const n = crypto.randomUUID(), paths = [`${dir}/${n}.jpg`, `${dir}/${n}-s.jpg`];
    await sql`insert into hako.trash (path) select unnest(${paths}::text[])`;
    for (const i of [0, 1]) { const r = await store('/object/copy', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ bucketId: 'photos', sourceKey: from[i], destinationKey: paths[i] }) }); if (!r.ok) throw new Error('storage copy ' + r.status); }
    return paths;
  }
  const using = (t, paths) => t`delete from hako.trash where path = any(${paths})`;
  const toss = (t, paths) => t`insert into hako.trash (path, at) select unnest(${paths}::text[]), 'epoch' on conflict (path) do update set at = 'epoch'`;
  async function sweep() { // 5分たっても使われていない物と、消すと決めた物だけを消す
    const rows = await sql`select path from hako.trash where at < now() - interval '5 minutes' limit 40`; if (!rows.length) return;
    const list = rows.map(r => r.path), r = await store('/object/photos', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prefixes: list }) });
    if (r.ok) await sql`delete from hako.trash where path = any(${list}) and at < now() - interval '5 minutes'`;
  }
  async function links(paths, seconds) {
    if (!paths.length) return new Map();
    const r = await store('/object/sign/photos', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ expiresIn: seconds, paths }) });
    if (!r.ok) throw new Error('storage sign ' + r.status);
    return new Map((await r.json()).filter(x => x.signedURL).map(x => [x.path, storage.url + x.signedURL]));
  }

  /* ---- 人 ---- */
  const pub = m => ({ id: m.id, nick: m.nick, staff: m.staff, active: m.active, reset: m.reset });
  const user = q => q.me || no('管理棟でログインしてください。');
  const staff = q => user(q).staff ? q.me : no('これは係だけができます。');
  const owns = (q, by) => { const m = user(q); if (by !== m.id && !m.staff) no('自分が載せたものだけ変えられます。'); return m; };
  const note = (t, m, what) => t`insert into hako.log (member, what) values (${m}, ${what})`;
  async function enter(t, q, m) { const token = hex(crypto.getRandomValues(new Uint8Array(32))); await t`insert into hako.devices (token_hash, member) values (${await tokenHash(token)}, ${m.id})`; q.give = token; return pub(m); }
  const freeNick = async (t, nick, self = null) => { const [x] = await t`select 1 from hako.members where lower(nick) = lower(${nick}) and id is distinct from ${self}`; if (x) no('そのニックネームは、ほかの部員が使っています。'); };
  const MONDAY = sql`date_trunc('week', now() at time zone 'Asia/Tokyo')::date`;
  // 今週のお題。まだ決まっていなければ、先週までに部員が足したものを古い順に使い、なければ用意したものを使う
  async function odai(again = false) {
    const get = async t => (await t`select w.week::text, w.words, m.nick from hako.weeks w left join hako.members m on m.id = w.member where week = ${MONDAY}`)[0];
    const now = await get(sql); if (now && !again) return now;
    return sql.begin(async t => {
      await t`select pg_advisory_xact_lock(7318)`; const old = await get(t); if (old && !again) return old;
      const [{ monday }] = await t`select ${MONDAY}::text monday`;
      const [x] = await t`delete from hako.themes where id = (select id from hako.themes where at < ${MONDAY}::timestamp at time zone 'Asia/Tokyo' order by at limit 1) returning words, member`;
      let words = x?.words; for (let i = 0; !words || (!x && words === old?.words); i++) words = prepared(monday, i);
      await t`insert into hako.weeks (week, words, member) values (${monday}, ${words}, ${x?.member ?? null}) on conflict (week) do update set words = excluded.words, member = excluded.member`;
      return get(t);
    });
  }
  const today = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);

  const A = {
    /* ---- 入り口 ---- */
    me: async q => q.me && pub(q.me),
    async setup(q, { key, club: c, nick, pass }) {
      if (!setupKey || setupKey.length < 16) no('準備はもう終わっています。');
      await attempt([[`setup:${q.ip}`, 5]], () => same(String(key ?? ''), setupKey), '準備の鍵が違います。');
      nick = nickText(nick); const [ch, ph] = [await hash(passText(c, '部の合言葉')), await hash(passText(pass))];
      return sql.begin(async t => {
        await t`select pg_advisory_xact_lock(7317)`;
        if ((await t`select 1 from hako.settings`).length) no('準備はもう終わっています。');
        await t`insert into hako.settings (club_hash) values (${ch})`;
        // 控えから戻した後は、同じ名前の部員（まだ合言葉がない）を引き継ぐ
        const [m] = await t`insert into hako.members as m (nick, pass_hash, staff) values (${nick}, ${ph}, true) on conflict (lower(nick)) do update set pass_hash = ${ph}, staff = true, active = true, reset = false where m.pass_hash is null returning *`;
        if (!m) no('そのニックネームは、ほかの部員が使っています。');
        await note(t, m.id, '写真箱を準備した'); return enter(t, q, m);
      });
    },
    async join(q, { club: c, nick, pass }) {
      nick = nickText(nick); passText(pass); await club(q, c); await freeNick(sql, nick); const h = await hash(pass);
      return sql.begin(async t => { const [m] = await t`insert into hako.members (nick, pass_hash) values (${nick}, ${h}) on conflict do nothing returning *`; if (!m) no('そのニックネームは、ほかの部員が使っています。'); await note(t, m.id, '登録した'); return enter(t, q, m); });
    },
    async login(q, { nick, pass }) {
      const n = String(nick ?? '').normalize('NFKC').trim().toLowerCase().slice(0, 40); let m;
      await attempt([[`nick:${n}:${q.ip}`, 5], [`nick:${n}`, 30], [`login:${q.ip}`, 60]], async () => { [m] = await sql`select * from hako.members where lower(nick) = ${n}`; const good = await verify(pass, m?.pass_hash || await noOne()); return good && m?.pass_hash && !m.reset; }, 'ニックネームか合言葉が違います。');
      if (!m.active) no('この登録は、いま利用が止められています。係の人に聞いてください。');
      return sql.begin(async t => { await note(t, m.id, 'ログインした'); return enter(t, q, m); });
    },
    // 「再設定」の印が付いた人だけ。ニックネームは公開されるので、部の合言葉も確かめる
    async renew(q, { club: c, nick, pass }) {
      passText(pass); await club(q, c); const n = String(nick ?? '').normalize('NFKC').trim().toLowerCase().slice(0, 40), h = await hash(pass);
      return sql.begin(async t => {
        const [m] = await t`update hako.members set pass_hash = ${h}, reset = false where lower(nick) = ${n} and reset and active returning *`;
        if (!m) no('この名前には「再設定」の印が付いていません。係の人に頼んでください。');
        await t`delete from hako.devices where member = ${m.id}`; await note(t, m.id, '合言葉を再設定した'); return enter(t, q, m);
      });
    },
    async logout(q) { if (q.token) await sql`delete from hako.devices where token_hash = ${await tokenHash(q.token)}`; q.give = ''; },
    async rename(q, { nick }) { const m = user(q); nick = nickText(nick); await freeNick(sql, nick, m.id); await sql.begin(async t => { await t`update hako.members set nick = ${nick} where id = ${m.id}`; await note(t, m.id, 'ニックネームを変えた'); }); },
    async repass(q, { old, pass }) {
      const m = user(q); passText(pass); await attempt([[`old:${m.id}`, 5]], () => verify(old, m.pass_hash), 'いまの合言葉が違います。'); const h = await hash(pass);
      await sql.begin(async t => { await t`update hako.members set pass_hash = ${h} where id = ${m.id}`; await t`delete from hako.devices where member = ${m.id} and token_hash <> ${await tokenHash(q.token)}`; await note(t, m.id, '自分の合言葉を変えた'); });
    },
    // 卒業や退部。留めた写真は消し、共有した写真を残すか消すかは本人が選ぶ
    async leave(q, { photos }) {
      const m = user(q); if (!['keep', 'delete'].includes(photos)) no('共有した写真を残すか消すかを選んでください。');
      await sql.begin(async t => {
        await t`update hako.members set active = false where id = ${m.id}`;
        await t`delete from hako.themes where member = ${m.id}`; await t`delete from hako.wants where member = ${m.id}`; const gone = await t`delete from hako.pins where member = ${m.id} returning path, thumb_path`; if (photos === 'delete') gone.push(...await t`delete from hako.shared where member = ${m.id} returning path, thumb_path`);
        await toss(t, gone.flatMap(r => [r.path, r.thumb_path])); await t`delete from hako.devices where member = ${m.id}`; await note(t, m.id, photos === 'delete' ? '写真箱をやめた（共有写真も消した）' : '写真箱をやめた（共有写真は残した）');
      }); q.give = '';
    },

    /* ---- しずくの家。本人の写真しか取り出せない ---- */
    async pins(q) {
      const m = user(q), rows = await sql`select * from hako.pins where member = ${m.id} order by pinned_at desc`, L = await links(rows.flatMap(r => [r.path, r.thumb_path]), 300);
      return rows.map(r => ({ id: r.id, by: m.id, at: ms(r.pinned_at), tags: r.tags, maybe: r.maybe, edited: r.edited, url: L.get(r.path), thumbUrl: L.get(r.thumb_path) }));
    },
    async pin(q, { tags, maybe, replace }, files) {
      const m = user(q); if (replace) id(replace);
      const [{ n }] = await sql`select count(*)::int n from hako.pins where member = ${m.id} and id is distinct from ${replace ?? null}`; if (n >= PINS) no(`留められるのは${PINS}枚までです。`);
      const paths = await put(`pins/${m.id}`, await jpegs(files));
      return sql.begin(async t => {
        await t`select 1 from hako.members where id = ${m.id} for update`;
        if (replace) { const [o] = await t`delete from hako.pins where id = ${replace} and member = ${m.id} returning path, thumb_path`; if (!o) no('写真が見つかりません。'); await toss(t, [o.path, o.thumb_path]); }
        const [p] = await t`insert into hako.pins (member, path, thumb_path, tags, maybe) values (${m.id}, ${paths[0]}, ${paths[1]}, ${tagsOf(tags)}, ${!!maybe}) returning id`;
        await using(t, paths); await note(t, m.id, '写真を留めた'); return { id: p.id };
      });
    },
    async label(q, { id: p, tags, maybe }) { const m = user(q); const r = await sql`update hako.pins set tags = coalesce(${tags === undefined ? null : tagsOf(tags)}, tags), maybe = coalesce(${maybe === undefined ? null : !!maybe}, maybe) where id = ${id(p)} and member = ${m.id} returning 1`; if (!r.length) no('写真が見つかりません。'); },
    async edited(q, { id: p }, files) {
      const m = user(q); id(p); if (!(await sql`select 1 from hako.pins where id = ${p} and member = ${m.id}`).length) no('写真が見つかりません。');
      const paths = await put(`pins/${m.id}`, await jpegs(files));
      await sql.begin(async t => { const [o] = await t`select path, thumb_path from hako.pins where id = ${p} and member = ${m.id} for update`; if (!o) no('写真が見つかりません。'); await t`update hako.pins set path = ${paths[0]}, thumb_path = ${paths[1]}, edited = true where id = ${p}`; await using(t, paths); await toss(t, [o.path, o.thumb_path]); await note(t, m.id, '写真を編集した'); });
    },
    async unpin(q, { id: p }) { const m = user(q); await sql.begin(async t => { const [o] = await t`delete from hako.pins where id = ${id(p)} and member = ${m.id} returning path, thumb_path`; if (!o) no('写真が見つかりません。'); await toss(t, [o.path, o.thumb_path]); await note(t, m.id, '写真を外した'); }); },

    /* ---- 窓だらけの丘 ---- */
    async shared(q) {
      const m = q.me, rows = await sql`select s.*, m.nick from hako.shared s join hako.members m on m.id = s.member order by shared_at desc`, ns = await sql`select n.*, m.nick from hako.notes n join hako.members m on m.id = n.member order by at`;
      const L = await links(rows.flatMap(r => [r.path, r.thumb_path]), 3600), can = by => !!m && (by === m.id || m.staff);
      return rows.map(r => ({ id: r.id, at: ms(r.shared_at), nick: r.nick, tags: r.tags, edited: r.edited, theme: r.theme, mine: r.member === m?.id, can: can(r.member), url: L.get(r.path), thumbUrl: L.get(r.thumb_path), notes: ns.filter(n => n.photo === r.id).map(n => ({ id: n.id, text: n.words, nick: n.nick, at: ms(n.at), can: can(n.member) })) }));
    },
    async shareLeft(q) { const m = user(q), [r] = await sql`select exists (select 1 from hako.shared where member = ${m.id} and week = date_trunc('week', now() at time zone 'Asia/Tokyo')::date) used, (date_trunc('week', now() at time zone 'Asia/Tokyo') + interval '7 days') at time zone 'Asia/Tokyo' as next`; return { can: !r.used, next: ms(r.next) }; },
    async share(q, { id: p, checked, theme }) {
      const m = user(q); if (!['ok', 'agree'].includes(checked)) no('載せる前の確認をしてください。');
      const get = t => t`select * from hako.pins where id = ${id(p)} and member = ${m.id} for update`, [o] = await get(sql);
      if (!o) no('写真が見つかりません。'); if (o.maybe) no('「大会に出すかも」の写真は公開できません。'); if (!(await A.shareLeft(q)).can) no('共有は週に1枚です。次の月曜から、また共有できます。');
      const words = theme ? (await odai()).words : '', paths = await copy('shared', [o.path, o.thumb_path]);
      return sql.begin(async t => {
        const [now] = await get(t); if (!now || now.path !== o.path) no('写真が変わりました。もう一度ためしてください。'); if (now.maybe) no('「大会に出すかも」の写真は公開できません。');
        const [s] = await t`insert into hako.shared (member, path, thumb_path, tags, edited, theme) values (${m.id}, ${paths[0]}, ${paths[1]}, ${now.tags}, ${now.edited}, ${words}) on conflict (member, week) do nothing returning id`;
        if (!s) no('共有は週に1枚です。次の月曜から、また共有できます。');
        await using(t, paths); await note(t, m.id, checked === 'agree' ? '写真を共有した（写っている人の了解あり）' : '写真を共有した'); return { id: s.id };
      });
    },
    async unshare(q, { id: p }) { const [s] = await sql`select member from hako.shared where id = ${id(p)}`; if (!s) no('写真が見つかりません。'); const m = owns(q, s.member); await sql.begin(async t => { const [o] = await t`delete from hako.shared where id = ${p} returning path, thumb_path`; if (o) { await toss(t, [o.path, o.thumb_path]); await note(t, m.id, '共有した写真を消した'); } }); },
    async addNote(q, { id: p, words }) { const m = user(q); words = text(words, 60, 'ひとこと'); if (!(await sql`select 1 from hako.shared where id = ${id(p)}`).length) no('写真が見つかりません。'); if ((await sql`select 1 from hako.notes where photo = ${p} and member = ${m.id}`).length >= 5) no('付箋は、1枚の写真に一人5つまでです。'); await sql.begin(async t => { await t`insert into hako.notes (photo, member, words) values (${p}, ${m.id}, ${words})`; await note(t, m.id, '付箋を貼った'); }); },
    async delNote(q, { id: n }) { const [x] = await sql`select member from hako.notes where id = ${id(n)}`; if (!x) return; const m = owns(q, x.member); await sql.begin(async t => { await t`delete from hako.notes where id = ${n}`; await note(t, m.id, '付箋をはがした'); }); },
    async report(q, { id: p, why }) {
      why = text(why, 200, '理由'); const k = hex(await mac('try:report:' + today() + q.ip)), [r] = await sql`insert into hako.tries as t (key, n) values (${k}, 1) on conflict (key) do update set n = t.n + 1, at = now() returning n`; if (r.n > 10) no('今日の知らせは、ここまでです。急ぐ時は、係の人に直接伝えてください。');
      if (!(await sql`select 1 from hako.shared where id = ${id(p)}`).length) no('写真が見つかりません。');
      await sql`insert into hako.reports (photo, why) select ${p}, ${why} where (select count(*) from hako.reports where photo = ${p} and not done) < 5`;
    },

    /* ---- 毎週のお題 ---- */
    async theme(q) {
      const m = q.me, now = await odai(), wait = m ? await sql`select t.id, t.words, t.member, m.nick from hako.themes t join hako.members m on m.id = t.member order by t.at` : [], past = await sql`select week::text, words from hako.weeks where week < ${now.week}::text::date order by week desc limit 12`;
      return { week: now.week, words: now.words, nick: now.nick, wait: wait.map(w => ({ id: w.id, words: w.words, nick: w.nick, mine: w.member === m.id, can: w.member === m.id || m.staff })), past };
    },
    async addTheme(q, { words }) {
      const m = user(q); words = text(words, 24, 'お題');
      await sql.begin(async t => {
        await t`select 1 from hako.members where id = ${m.id} for update`;
        if ((await t`select 1 from hako.themes where member = ${m.id}`).length >= WAIT) no(`順番を待てるお題は、一人${WAIT}つまでです。`);
        if ((await t`select 1 from hako.themes where words = ${words}`).length) no('同じお題が、もう順番を待っています。');
        await t`insert into hako.themes (member, words) values (${m.id}, ${words})`; await note(t, m.id, 'お題を足した');
      });
    },
    async delTheme(q, { id: x }) { const [o] = await sql`select member from hako.themes where id = ${id(x)}`; if (!o) return; const m = owns(q, o.member); await sql.begin(async t => { await t`delete from hako.themes where id = ${x}`; await note(t, m.id, 'お題を消した'); }); },
    async nextTheme(q) { const m = staff(q); await odai(true); await note(sql, m.id, '今週のお題を変えた'); },

    /* ---- 風の発着場 ---- */
    async contests(q) {
      const m = q.me, t = today(), rows = await sql`select c.*, ends::text as end_day, s.at stamped from hako.contests c left join hako.stamps s on s.contest = c.id and s.member = ${m?.id ?? null}`;
      return rows.map(c => ({ id: c.id, name: c.name, end: c.end_day, theme: c.theme, url: c.url, tags: c.tags, can: !!m && (c.member === m.id || m.staff), stamp: c.stamped ? ms(c.stamped) : undefined, over: c.end_day < t })).sort((a, b) => a.over - b.over || (a.over ? b.end.localeCompare(a.end) : a.end.localeCompare(b.end)));
    },
    async saveContest(q, c) {
      const m = user(q), bad = '公式ページのリンクを、https:// から入れてください。'; let url; try { url = new URL(String(c.url).trim()); } catch { no(bad); }
      if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.href.length > 500) no(bad);
      if (typeof c.end !== 'string' || !/^20\d\d-\d\d-\d\d$/.test(c.end) || new Date(c.end + 'T00:00:00Z').toJSON()?.slice(0, 10) !== c.end) no('締切の日を入れてください。');
      const v = [text(c.name, 60, '大会の名前'), text(c.theme, 60, 'テーマ', false), tagsOf(c.tags)];
      await sql.begin(async t => {
        if (c.id) { const [o] = await t`select member from hako.contests where id = ${id(c.id)} for update`; if (!o) no('大会が見つかりません。'); owns(q, o.member); await t`update hako.contests set name = ${v[0]}, ends = ${c.end}::text::date, theme = ${v[1]}, url = ${url.href}, tags = ${v[2]} where id = ${c.id}`; await note(t, m.id, '大会を直した'); }
        else { await t`insert into hako.contests (member, name, ends, theme, url, tags) values (${m.id}, ${v[0]}, ${c.end}::text::date, ${v[1]}, ${url.href}, ${v[2]})`; await note(t, m.id, '大会を登録した'); }
      });
    },
    async delContest(q, { id: c }) { const [o] = await sql`select member from hako.contests where id = ${id(c)}`; if (!o) return; const m = owns(q, o.member); await sql.begin(async t => { await t`delete from hako.contests where id = ${c}`; await note(t, m.id, '大会を消した'); }); },
    async stamp(q, { id: c, on }) { const m = user(q); if (!on) await sql`delete from hako.stamps where contest = ${id(c)} and member = ${m.id}`; else if (!(await sql`insert into hako.stamps (contest, member) select id, ${m.id} from hako.contests where id = ${id(c)} on conflict (contest, member) do update set at = hako.stamps.at returning 1`).length) no('大会が見つかりません。'); },

    /* ---- 背伸びする塔。現在位置は送られてこない ---- */
    async spots(q) { const m = q.me; return (await sql`select s.*, w.at wanted from hako.spots s left join hako.wants w on w.spot = s.id and w.member = ${m?.id ?? null} order by name`).map(s => ({ id: s.id, name: s.name, note: s.note, kind: s.kind, lat: s.lat, lon: s.lon, can: !!m && (s.member === m.id || m.staff), want: !!s.wanted })); },
    async want(q, { id: s, on }) { const m = user(q); if (!on) await sql`delete from hako.wants where spot = ${id(s)} and member = ${m.id}`; else if (!(await sql`insert into hako.wants (spot, member) select id, ${m.id} from hako.spots where id = ${id(s)} on conflict (spot, member) do update set at = hako.wants.at returning 1`).length) no('スポットが見つかりません。'); },
    async saveSpot(q, s) {
      const m = user(q); if (!(typeof s.lat === 'number' && typeof s.lon === 'number' && s.lat > 33.41 && s.lat < 33.74 && s.lon > 130.04 && s.lon < 130.53)) no('地図の中から、場所を選んでください。');
      const v = [text(s.name, 30, '名前'), text(s.note, 80, 'ひとこと', false), +s.lat.toFixed(5), +s.lon.toFixed(5), KINDS.includes(s.kind) ? s.kind : ''];
      await sql.begin(async t => {
        if (s.id) { const [o] = await t`select member from hako.spots where id = ${id(s.id)} for update`; if (!o) no('スポットが見つかりません。'); owns(q, o.member); await t`update hako.spots set name = ${v[0]}, note = ${v[1]}, lat = ${v[2]}, lon = ${v[3]}, kind = ${v[4]} where id = ${s.id}`; await note(t, m.id, 'スポットを直した'); }
        else { await t`insert into hako.spots (member, name, note, lat, lon, kind) values (${m.id}, ${v[0]}, ${v[1]}, ${v[2]}, ${v[3]}, ${v[4]})`; await note(t, m.id, 'スポットを登録した'); }
      });
    },
    async delSpot(q, { id: s }) { const [o] = await sql`select member from hako.spots where id = ${id(s)}`; if (!o) return; const m = owns(q, o.member); await sql.begin(async t => { await t`delete from hako.spots where id = ${s}`; await note(t, m.id, 'スポットを消した'); }); },

    /* ---- 係の画面 ---- */
    async members(q) { staff(q); return (await sql`select * from hako.members order by created_at`).map(pub); },
    async setMember(q, { id: x, ...ch }) {
      const me = staff(q), k = ['staff', 'active', 'reset'].filter(k => typeof ch[k] === 'boolean'); if (k.length !== 1) no('変えることを1つ選んでください。');
      try { await sql.begin(async t => {
        const [m] = await t`update hako.members set ${t({ [k[0]]: ch[k[0]] })} where id = ${id(x)} returning *`; if (!m) no('部員が見つかりません。');
        if (!m.active || m.reset) await t`delete from hako.devices where member = ${m.id}`; // 止めた人と再設定する人は、すべての端末からログアウト
        await note(t, me.id, `${m.nick}：${k[0] === 'staff' ? ch.staff ? '係にした' : '係から外した' : k[0] === 'active' ? ch.active ? '利用を再開した' : '利用を止めた' : ch.reset ? '再設定の印を付けた' : '再設定の印を外した'}`);
      }); } catch (e) { if (e.message === 'last_staff') no('最後の一人の係は、外したり止めたりできません。'); throw e; }
    },
    async setClub(q, { club: c }) { const m = staff(q), h = await hash(passText(c, '部の合言葉')); await sql.begin(async t => { await t`update hako.settings set club_hash = ${h}`; await note(t, m.id, '部の合言葉を変えた'); }); },
    async reports(q) { staff(q); const rows = await sql`select r.id, r.why, r.at, s.id photo, s.thumb_path, m.nick from hako.reports r join hako.shared s on s.id = r.photo join hako.members m on m.id = s.member where not r.done order by r.at`, L = await links([...new Set(rows.map(r => r.thumb_path))], 300); return rows.map(r => ({ id: r.id, why: r.why, at: ms(r.at), photo: { id: r.photo, nick: r.nick, thumbUrl: L.get(r.thumb_path) } })); },
    async closeReport(q, { id: r }) { const m = staff(q); await sql.begin(async t => { if ((await t`update hako.reports set done = true where id = ${id(r)} and not done returning 1`).length) await note(t, m.id, '知らせに対応した'); }); },
    async log(q) { staff(q); return (await sql`select l.at, l.what, m.nick from hako.log l left join hako.members m on m.id = l.member order by l.id desc limit 60`).map(l => ({ at: ms(l.at), what: l.what, nick: l.nick ?? '（なし）' })); },
    // 控え。留めた写真と合言葉のハッシュは入れない。暗号化は係の端末で行い、鍵はサーバーに送らない
    async backup(q) {
      const me = staff(q); await note(sql, me.id, '控えをダウンロードした');
      const [members, shared, notes, contests, stamps, spots, reports, log, themes, weeks, wants] = await Promise.all([sql`select id, nick, staff, active, created_at from hako.members`, sql`select * from hako.shared order by shared_at`, sql`select * from hako.notes`, sql`select id, member, name, ends::text, theme, url, tags from hako.contests`, sql`select * from hako.stamps`, sql`select * from hako.spots`, sql`select * from hako.reports`, sql`select at, member, what from hako.log order by id`, sql`select * from hako.themes`, sql`select week::text, words, member from hako.weeks`, sql`select * from hako.wants`]);
      const L = await links(shared.flatMap(r => [r.path, r.thumb_path]), 3600);
      return { v: 2, at: Date.now(), members, shared: shared.map(({ path, thumb_path, week, ...r }) => ({ ...r, week: undefined, url: L.get(path), thumbUrl: L.get(thumb_path) })), notes, contests, stamps, spots, reports, log, themes, weeks, wants };
    },
  };

  /* ---- 受け口。写真箱の画面（origin）からの頼みだけを受ける ---- */
  const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'access-control-allow-origin': origin, vary: 'origin' } });
  return async req => {
    try {
      const at = new URL(req.url);
      // 大会の締切をカレンダーに入れるための予定。だれでも見られる大会の情報だけを、読むだけで返す
      if (req.method === 'GET' && at.pathname.split('/').pop() === 'calendar') {
        const c = isId(at.searchParams.get('id')) && (await sql`select id, name, ends::text as end, theme, url from hako.contests where id = ${at.searchParams.get('id')}`)[0];
        return c ? new Response(ics(c), { headers: { 'content-type': 'text/calendar; charset=utf-8', 'content-disposition': 'inline; filename="shimekiri.ics"', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } }) : new Response('この大会は見つかりませんでした。', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
      }
      if (req.headers.get('origin') !== origin) return json(403, { error: 'ここからは入れません。' });
      if (req.method !== 'POST') return json(405, { error: 'POST だけ受け付けます。' });
      const name = at.pathname.split('/').pop(); if (!Object.hasOwn(A, name)) return json(404, { error: 'ありません。' });
      if (+(req.headers.get('content-length') || 0) > SIZE + THUMB + 8192) return json(413, { error: '写真が大きすぎます。' });
      let body, files = {};
      try {
        if ((req.headers.get('content-type') || '').startsWith('multipart/form-data')) { const f = await req.formData(); body = JSON.parse(f.get('json') || '{}'); files = { blob: f.get('blob'), thumb: f.get('thumb') }; } else body = JSON.parse(await req.text() || '{}');
      } catch { no('送られた形が違います。'); }
      if (!body || typeof body !== 'object' || Array.isArray(body)) no('送られた形が違います。');
      // ログインの印は本文に入れて受け取る。Cookie を使わないので、よそのサイトに勝手に使われることがない
      const { token: sent, ...args } = body, token = typeof sent === 'string' && /^[0-9a-f]{64}$/.test(sent) ? sent : null;
      // x-forwarded-for の先頭は、Supabase の入り口が付け直す本当の住所。送り手が書いた値は捨てられる（2026-12-24に確認）
      const q = { ip: req.headers.get('x-forwarded-for')?.split(',')[0].trim() || '-', token, me: null };
      if (token) {
        const h = await tokenHash(token); [q.me = null] = await sql`select m.* from hako.devices d join hako.members m on m.id = d.member where d.token_hash = ${h} and m.active and d.last_used > current_date - ${DAYS}::int`;
        if (q.me) await sql`update hako.devices set last_used = current_date where token_hash = ${h} and last_used < current_date - 6`;
      }
      const out = await A[name](q, args, files);
      const clean = sweep().catch(e => console.error(e)); globalThis.EdgeRuntime?.waitUntil ? EdgeRuntime.waitUntil(clean) : await clean;
      return json(200, { ok: out ?? null, ...(q.give !== undefined ? { token: q.give } : {}) });
    } catch (e) {
      if (e instanceof Rule) return json(400, { error: e.message });
      if (e?.message === 'pin_limit') return json(400, { error: `留められるのは${PINS}枚までです。` });
      if (e?.code === '23505' && e.constraint_name === 'members_nick') return json(400, { error: 'そのニックネームは、ほかの部員が使っています。' });
      if (e?.message === 'last_staff') return json(400, { error: '最後の一人の係は、外したり止めたりできません。' });
      console.error(e); return json(500, { error: 'うまくいきませんでした。少し待って、もう一度ためしてください。' });
    }
  };
}
