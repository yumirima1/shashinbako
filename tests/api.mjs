// サーバー側の試験。画面を通さず直接頼んで、断られるべきものが断られるかを確かめる
//   先に tests/run.sh を起動し、空のデータベースで: DB_URL=... node tests/api.mjs
import fs from 'node:fs/promises'; import { execFileSync } from 'node:child_process';
const BASE = 'http://localhost:8200', API = 'http://127.0.0.1:8000/api', STORE = 'http://127.0.0.1:9001/storage/v1';
let bad = 0, n = 0; const is = (name, v, extra = '') => { n++; if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', name, extra); };
// 撮影場所などの付帯情報を、試験用に付け足す
const app1 = s => { const b = Buffer.from(s, 'latin1'); return Buffer.concat([Buffer.from([0xFF, 0xE1, (b.length + 2) >> 8, (b.length + 2) & 255]), b]); };
const plain = await fs.readFile(new URL('./photo.jpg', import.meta.url)), big = Buffer.concat([plain.subarray(0, 2), app1('Exif\0\0GPSTEST'), app1('http://ns.adobe.com/xap/1.0/\0x'), plain.subarray(2)]), small = await fs.readFile(new URL('./photo-s.jpg', import.meta.url));
class Client {
  constructor(ip) { this.ip = ip; }
  async raw(name, args = {}, files, over = {}) {
    let body = JSON.stringify({ ...args, token: this.token }); const headers = { origin: BASE, 'x-forwarded-for': this.ip, ...over.headers };
    if (files) { const f = new FormData(); f.append('json', body); f.append('blob', new Blob([files[0]]), 'a.jpg'); f.append('thumb', new Blob([files[1]]), 'b.jpg'); body = f; }
    const r = await fetch(API + '/' + name, { method: 'POST', headers, body: over.body ?? body }), j = await r.json(); if (j.token !== undefined) this.token = j.token;
    this.allow = r.headers.get('access-control-allow-origin');
    return { status: r.status, ...j };
  }
  async ok(name, args, files) { const r = await this.raw(name, args, files); if (r.error) throw new Error(`${name}: ${r.error}`); return r.ok; }
}
const refuse = async (name, c, act, args, files, match) => { const r = await c.raw(act, args, files); is(name, r.status >= 400 && r.status < 500 && (!match || r.error.includes(match)), `${r.status} ${r.error ?? JSON.stringify(r.ok)}`); };
const pinAs = (c, a = {}) => c.ok('pin', { tags: ['花'], maybe: false, ...a }, [big, small]);

const boss = new Client('10.0.0.1'), ann = new Client('10.0.0.2'), bob = new Client('10.0.0.3'), guest = new Client('10.0.0.4');
const before = (await (await fetch(STORE + '/_list')).json()).length;
// 入り口
await refuse('準備の鍵が違う', guest, 'setup', { key: 'x', club: 'さんぽさんぽさんぽ', nick: 'a', pass: 'abcdefgh' }, null, '準備の鍵');
await boss.ok('setup', { key: 'test-setup-key-0123', club: 'さんぽさんぽさんぽ', nick: 'かかり', pass: 'kakari-pass' });
is('ログインの印は長くてでたらめ', /^[0-9a-f]{64}$/.test(boss.token)); is('許すのは写真箱の画面だけ', boss.allow === BASE);
await refuse('準備は一度だけ', guest, 'setup', { key: 'test-setup-key-0123', club: 'さんぽさんぽさんぽ', nick: 'b', pass: 'abcdefgh' }, null, 'もう終わって');
await ann.ok('join', { club: 'さんぽさんぽさんぽ', nick: 'あん', pass: 'ann-pass-1' }); await bob.ok('join', { club: 'さんぽさんぽさんぽ', nick: 'ぼぶ', pass: 'bob-pass-1' });
await refuse('部の合言葉が違う', guest, 'join', { club: 'ちがう', nick: 'x', pass: 'abcdefgh' }, null, '部の合言葉');
await refuse('短い合言葉', guest, 'join', { club: 'さんぽさんぽさんぽ', nick: 'x', pass: 'abc' });
await refuse('名前の重なり', guest, 'join', { club: 'さんぽさんぽさんぽ', nick: 'あん', pass: 'abcdefgh' }, null, '使っています');
const same = await Promise.all([1, 2, 3].map(i => new Client('10.0.1.' + i).raw('join', { club: 'さんぽさんぽさんぽ', nick: 'どうじ', pass: 'abcdefgh' }))); is('同じ名前を同時に登録しても一人だけ', same.filter(r => r.ok).length === 1);
is('ログインなしの me は空', await guest.ok('me') === null);
is('こわれた本文', (await guest.raw('me', {}, null, { body: '{' })).status === 400);
{ const r = await ann.raw('me', {}, null, { headers: { origin: 'https://evil.example' } }); is('よそのサイトからは入れない', r.status === 403); }
is('ない処理', (await ann.raw('constructor')).status === 404);
is('こわれた印は無視', await (async () => { const c = new Client('10.0.0.9'); c.token = 'f'.repeat(64); return await c.ok('me') === null; })());
// ログインなしで断る
for (const a of ['pins', 'pin', 'label', 'edited', 'unpin', 'share', 'unshare', 'addNote', 'saveContest', 'stamp', 'saveSpot', 'rename', 'repass', 'leave', 'members', 'setMember', 'setClub', 'reports', 'closeReport', 'log', 'backup', 'addTheme', 'nextTheme']) { const r = await guest.raw(a, { id: '00000000-0000-4000-8000-000000000000', checked: 'ok', words: 'x', name: 'x', url: 'https://a.jp', end: '2027-01-01', lat: 33.5, lon: 130.4, photos: 'keep', nick: 'z', old: 'x', pass: 'abcdefgh', club: 'abcdefgh' }); if (r.status !== 400 || !/ログイン|見つかりません/.test(r.error)) is('ログインなし ' + a, false, JSON.stringify(r)); } is('ログインなしの操作は全部断る', true);
// 係だけ
for (const [a, v] of [['members'], ['setMember', { id: 'x', staff: true }], ['setClub', { club: 'abcdefghij' }], ['reports'], ['closeReport', {}], ['log'], ['backup'], ['nextTheme']]) { const r = await ann.raw(a, v); if (!/係だけ/.test(r.error)) is('係だけ ' + a, false, JSON.stringify(r)); } is('部員は係の操作ができない', true);
// 写真
const p1 = (await pinAs(ann)).id; const mine = await ann.ok('pins'); const got = Buffer.from(await (await fetch(mine[0].url)).arrayBuffer());
is('元の写真には位置情報がある', big.includes('Exif') && big.includes('GPSTEST')); is('保存した写真から付帯情報が消えている', !got.includes('Exif') && !got.includes('GPSTEST') && !got.includes('http://ns.adobe') && got.length > 1000, `${big.length}→${got.length}`);
is('リンクの印がないと写真は見えない', (await fetch(mine[0].url.split('?')[0])).status === 400);
is('他人の写真は一覧に出ない', (await bob.ok('pins')).length === 0 && (await boss.ok('pins')).length === 0);
for (const [a, v, f] of [['unpin'], ['label', { maybe: true }], ['share', { checked: 'ok' }], ['edited', {}, [big, small]], ['pin', { replace: p1, tags: [] }, [big, small]]]) for (const c of [bob, boss]) await refuse('他人の写真への ' + a, c, a, { id: p1, ...v }, f, '見つかりません');
await refuse('JPEGでない物', ann, 'pin', {}, [Buffer.from('<svg onload=alert(1)>'.repeat(20)), small], 'JPEG'); await refuse('300KB超', ann, 'pin', {}, [Buffer.concat([big, Buffer.alloc(300 * 1024)]), small], '大き');
await refuse('写真なし', ann, 'pin', {}, null, '届いていません'); await refuse('SQLらしき番号', ann, 'unpin', { id: "' or 1=1 --" });
for (let i = 0; i < 7; i++) await pinAs(ann); // 8枚
const race = await Promise.all([1, 2, 3, 4, 5].map(() => ann.raw('pin', { tags: [] }, [big, small]))); is('同時に送っても10枚まで', race.filter(r => r.ok).length === 2 && (await ann.ok('pins')).length === 10, race.map(r => r.status).join());
await refuse('11枚目', ann, 'pin', {}, [big, small], '10枚'); await ann.ok('pin', { replace: p1, tags: ['空', 'うそ'] }, [big, small]);
{ const l = await ann.ok('pins'); is('入れ替えたら10枚のまま', l.length === 10 && !l.some(p => p.id === p1)); is('知らない札は捨てる', l[0].tags.join() === '空'); }
await ann.ok('edited', { id: (await ann.ok('pins'))[0].id }, [big, small]); is('編集済みの印', (await ann.ok('pins'))[0].edited);
// 共有
const list = await ann.ok('pins'); await ann.ok('label', { id: list[1].id, maybe: true }); is('大会かもだけ変えても札は残る', (await ann.ok('pins'))[1].tags.length === list[1].tags.length);
await refuse('大会かもの共有', ann, 'share', { id: list[1].id, checked: 'ok' }, null, '大会'); await refuse('確認なしの共有', ann, 'share', { id: list[0].id }, null, '確認');
const sr = await Promise.all([0, 2, 3].map(i => ann.raw('share', { id: list[i].id, checked: 'ok' }))); is('同時に共有しても週に1枚', sr.filter(r => r.ok).length === 1, sr.map(r => r.error ?? 'ok').join(' / '));
await refuse('2枚目の共有', ann, 'share', { id: list[4].id, checked: 'ok' }, null, '週に1枚'); is('残りの表示', (await ann.ok('shareLeft')).can === false);
let sh = await guest.ok('shared'); is('共有写真はログインなしで見える', sh.length === 1 && sh[0].nick === 'あん' && !sh[0].can); is('公開の一覧に部員の番号や置き場所が出ない', !/member|path"|pass|week/.test(JSON.stringify(sh)));
await refuse('他人の共有を消す', bob, 'unshare', { id: sh[0].id }, null, '自分が'); await bob.ok('addNote', { id: sh[0].id, words: '光がきれい' }); await refuse('長い付箋', bob, 'addNote', { id: sh[0].id, words: 'あ'.repeat(61) }, null, '60'); await refuse('空の付箋', bob, 'addNote', { id: sh[0].id, words: ' \u200b ' });
sh = await ann.ok('shared'); is('写真の持ち主でも、他人の付箋は消せない', !sh[0].notes[0].can); await refuse('他人の付箋', ann, 'delNote', { id: sh[0].notes[0].id }, null, '自分が');
for (let i = 0; i < 7; i++) await guest.ok('report', { id: sh[0].id, why: 'しらせ' + i }); is('知らせは1枚に5件まで溜まる', (await boss.ok('reports')).length === 5); await boss.ok('closeReport', { id: (await boss.ok('reports'))[0].id }); is('対応したら減る', (await boss.ok('reports')).length === 4);
// 大会とスポット
await ann.ok('saveContest', { name: 'てすと', end: '2030-01-20', theme: '', url: 'https://example.com/', tags: ['夜'] }); const c1 = (await guest.ok('contests'))[0]; is('締切の日がずれない', c1.end === '2030-01-20');
for (const url of ['javascript:alert(1)', 'data:text/html,x', 'https://a:b@c.jp/', 'x']) await refuse('危ないリンク ' + url, ann, 'saveContest', { name: 'x', end: '2030-01-01', url }); await refuse('ない日付', ann, 'saveContest', { name: 'x', end: '2030-02-31', url: 'https://a.jp' });
await refuse('他人の大会を直す', bob, 'saveContest', { ...c1, name: 'のっとり' }, null, '自分が'); await refuse('他人の大会を消す', bob, 'delContest', { id: c1.id }, null, '自分が'); await bob.ok('stamp', { id: c1.id, on: true }); is('スタンプは自分だけ', (await bob.ok('contests'))[0].stamp && !(await ann.ok('contests'))[0].stamp);
await ann.ok('saveSpot', { name: 'ここ', note: '', lat: 33.59, lon: 130.4 }); const s1 = (await guest.ok('spots'))[0]; await refuse('福岡市の外', ann, 'saveSpot', { name: 'x', lat: 35, lon: 139 }); await refuse('他人のスポット', bob, 'delSpot', { id: s1.id }, null, '自分が'); await boss.ok('saveSpot', { ...s1, name: '係が直した' });
// 「行きたい」の印と、締切の予定
await refuse('ログインなしで行きたい', guest, 'want', { id: s1.id, on: true }, null, 'ログイン'); await refuse('ないスポットに行きたい', ann, 'want', { id: crypto.randomUUID(), on: true }, null, '見つかりません'); await Promise.all([1, 2, 3].map(() => bob.ok('want', { id: s1.id, on: true })));
is('行きたいの印は自分だけ', (await bob.ok('spots'))[0].want === true && !(await ann.ok('spots'))[0].want && !(await guest.ok('spots'))[0].want); await bob.ok('want', { id: s1.id, on: false }); is('行きたいを外せる', !(await bob.ok('spots'))[0].want); await ann.ok('want', { id: s1.id, on: true });
{ const cal = i => fetch(`${API}/calendar?id=${i}`), r = await cal(c1.id), t = await r.text(); is('締切をカレンダーの形で返す', r.status === 200 && r.headers.get('content-type').startsWith('text/calendar') && t.includes('DTSTART;VALUE=DATE:20300120\r\n') && t.includes('SUMMARY:締切：てすと') && !/member/.test(t)); is('ない大会の予定', (await cal(crypto.randomUUID())).status === 404 && (await cal("x' or 1=1")).status === 404); is('読むだけの入り口は予定だけ', (await fetch(API + '/shared')).status === 403); }
// 毎週のお題
{ const w0 = await guest.ok('theme'), sql = q => execFileSync('psql', [process.env.DB_URL, '-qAtc', q]).toString().trim(); is('お題はログインなしで見え、月曜から始まる', w0.words && new Date(w0.week + 'T00:00Z').getUTCDay() === 1 && w0.wait.length === 0);
  for (const words of ['橋の下', 'ねこ', 'パンの色']) await bob.ok('addTheme', { words }); await refuse('待てるお題は3つまで', bob, 'addTheme', { words: '四つめ' }, null, '3つ'); await refuse('同じお題', ann, 'addTheme', { words: 'ねこ' }, null, '同じ'); await refuse('長いお題', ann, 'addTheme', { words: 'あ'.repeat(25) }, null, '24');
  is('足しても、今週のお題は変わらない', (await guest.ok('theme')).words === w0.words); const wait = (await ann.ok('theme')).wait; is('待っているお題は部員に見える', wait.length === 3 && !wait[0].can); await refuse('他人のお題を消す', ann, 'delTheme', { id: wait[0].id }, null, '自分が');
  sql("update hako.themes set at = at - interval '8 days'; update hako.weeks set week = week - 7"); const r = await Promise.all([1, 2, 3, 4].map(() => guest.ok('theme'))); is('次の週は、部員が足した古いものから1つだけ使う', r.every(x => x.words === '橋の下' && x.nick === 'ぼぶ') && (await bob.ok('theme')).wait.length === 2 && r[0].past[0].words === w0.words, r.map(x => x.words).join());
  await boss.ok('nextTheme'); is('係はお題を替えられる', (await guest.ok('theme')).words === 'ねこ'); await bob.ok('delTheme', { id: (await bob.ok('theme')).wait[0].id }); await boss.ok('nextTheme'); const p = (await guest.ok('theme')); is('待ちがなければ用意したもの', p.words && !p.nick && p.wait.length === 0);
  const f = (await pinAs(bob)).id; await bob.ok('share', { id: f, checked: 'ok', theme: true }); const sh2 = (await guest.ok('shared')).find(x => x.nick === 'ぼぶ'); is('お題で撮った写真の印', sh2.theme === p.words && (await guest.ok('shared')).find(x => x.nick === 'あん').theme === ''); await bob.ok('unshare', { id: sh2.id }); await bob.ok('unpin', { id: f });
  await ann.ok('saveSpot', { ...(await ann.ok('spots'))[0], name: 'ここ', kind: '海' }); is('スポットの種類', (await guest.ok('spots'))[0].kind === '海'); await ann.ok('saveSpot', { ...(await ann.ok('spots'))[0], kind: '<b>' }); is('知らない種類は捨てる', (await guest.ok('spots'))[0].kind === ''); }
// 係
const ms = await boss.ok('members'), idOf = k => ms.find(m => m.nick === k).id; is('部員一覧に合言葉のハッシュが出ない', !/argon|hash/.test(JSON.stringify(ms)));
await refuse('最後の係を外す', boss, 'setMember', { id: idOf('かかり'), staff: false }, null, '最後の'); await refuse('最後の係を止める', boss, 'setMember', { id: idOf('かかり'), active: false }, null, '最後の'); await refuse('最後の係がやめる', boss, 'leave', { photos: 'keep' }, null, '最後の'); await refuse('合言葉などほかの列', boss, 'setMember', { id: idOf('ぼぶ'), pass_hash: 'x' });
await boss.ok('setMember', { id: idOf('ぼぶ'), reset: true }); is('再設定の印でログアウトされる', await bob.ok('me') === null); await refuse('再設定待ちは前の合言葉で入れない', bob, 'login', { nick: 'ぼぶ', pass: 'bob-pass-1' }); await refuse('印のない人の再設定', guest, 'renew', { club: 'さんぽさんぽさんぽ', nick: 'あん', pass: 'nottori-1' }, null, '印が'); await bob.ok('renew', { club: 'さんぽさんぽさんぽ', nick: 'ぼぶ', pass: 'bob-pass-2' }); is('再設定できる', (await bob.ok('me')).nick === 'ぼぶ');
await boss.ok('setMember', { id: idOf('ぼぶ'), active: false }); await refuse('止めた人のログイン', bob, 'login', { nick: 'ぼぶ', pass: 'bob-pass-2' }, null, '止められて'); await boss.ok('setMember', { id: idOf('ぼぶ'), active: true }); await bob.ok('login', { nick: 'ぼぶ', pass: 'bob-pass-2' });
await boss.ok('setMember', { id: idOf('ぼぶ'), staff: true }); const two = await Promise.all([boss.raw('setMember', { id: idOf('ぼぶ'), staff: false }), bob.raw('setMember', { id: idOf('かかり'), staff: false })]); is('二人の係が同時に外し合っても一人は残る', two.filter(r => !r.error).length === 1, two.map(r => r.error ?? 'ok').join(' / '));
const chief = !two[0].error ? boss : bob;
const other = new Client('10.0.0.5'); await other.ok('login', { nick: 'あん', pass: 'ann-pass-1' }); await refuse('いまの合言葉が違う', ann, 'repass', { old: 'x', pass: 'ann-pass-2' }); await ann.ok('repass', { old: 'ann-pass-1', pass: 'ann-pass-2' }); is('合言葉を変えると、ほかの端末は出る', await other.ok('me') === null && (await ann.ok('me')).nick === 'あん');
const b = await chief.ok('backup'), bs = JSON.stringify(b, (k, v) => /rl$/.test(k) ? undefined : v); is('控えに留めた写真・合言葉・ハッシュがない', b.shared.length === 1 && !/argon|pass|pins|token/.test(bs) && !!b.shared[0].url);
// 続けて間違える
const thief = new Client('10.9.9.9'), tr = await Promise.all(Array.from({ length: 12 }, (_, i) => thief.raw('login', { nick: 'あん', pass: 'guess' + i }))); is('同時に12回まちがえても、試せるのは5回', tr.filter(r => /違います/.test(r.error)).length === 5, tr.map(r => r.error.slice(0, 9)).join());
await refuse('正しい合言葉でも休み中は入れない', thief, 'login', { nick: 'あん', pass: 'ann-pass-2' }, null, 'お休み'); await other.ok('login', { nick: 'あん', pass: 'ann-pass-2' }); is('本人は別の場所から入れる', true);
// やめる
await ann.ok('leave', { photos: 'delete' }); is('やめると、行きたいの印も消える', execFileSync('psql', [process.env.DB_URL, '-qAtc', 'select count(*) from hako.wants']).toString().trim() === '0'); is('やめると写真も消える', (await guest.ok('shared')).length === 0 && await ann.ok('me') === null); execFileSync('psql', [process.env.DB_URL, '-qc', "update hako.trash set at = now() - interval '6 minutes'"]); await guest.ok('me'); const files = await (await fetch(STORE + '/_list')).json(); is('写真ファイルも残っていない', files.length === before, files.length - before);
await chief.ok('logout'); is('ログアウト', await chief.ok('me') === null && chief.token === '');
console.log(`${n - bad} / ${n} 通過`); process.exit(bad ? 1 : 0);
