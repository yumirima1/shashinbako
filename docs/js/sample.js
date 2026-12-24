import { today } from './time.js';
import { pack, open } from './photo.js';
import * as recent from './recent.js';

// 見本の中身。写真は、この街を模型カメラで撮ったもの。大会は架空。
const picture = async n => { const r = await fetch(`img/smp-${n}.jpg`); if (!r.ok) throw new Error('見本の写真を読み込めませんでした。'); const b = await open(await r.blob()), out = await pack(b); b.close(); return out; };
const pick = ({ blob, thumb }) => ({ blob, thumb });
export async function seed(hash, id) {
  const now = Date.now(), D = 864e5, off = n => today(now + n * D);
  const members = ['みなと', 'こはる', 'すず', 'あお（見本）'].map(nick => ({ id: id(), nick, pass: null, staff: nick.startsWith('あお'), active: true, reset: false }));
  const pic = await Promise.all(Array.from({ length: 10 }, (_, i) => picture(i + 1))), mine = members[3].id;
  const shared = [[8, 2], [1, 12], [7, 34], [3, 128], [6, 141], [2, 238]].map(([n, d], i) => ({ id: id(), by: members[i % 3].id, at: now - d * D, ...pick(pic[n - 1]), edited: i === 2, tags: ['風景'] }));
  const pins = [[10, 1, ['季節', '夜']], [5, 6, ['街']], [9, 9, ['街', '季節']], [4, 15, ['夜']], [3, 30, ['海', '空']], [8, 41, ['風景']]].map(([n, d, tags], i) => ({ id: id(), by: mine, at: now - d * D, ...pick(pic[n - 1]), tags, maybe: i === 3, edited: i === 4 }));
  if (!(await recent.all()).length) for (const [n, d] of [[10, .1], [4, .2], [7, 1], [1, 1.1], [9, 3], [6, 5], [5, 8]]) await recent.put(pic[n - 1].blob, pic[n - 1].thumb, false, now - d * D);
  const by = members[0].id;
  return {
    v: 2, me: mine, members, club: await hash('さんぽ'), lock: { n: 0, until: 0 }, pins, shared, reports: [], stamps: [], log: [],
    notes: [[0, 1, '空の色がすき'], [0, 2, '窓の数がすき'], [2, 0, 'かぼちゃ、笑ってる'], [5, 2, '春がまちどおしい']].map(([p, m, text]) => ({ id: id(), photo: shared[p].id, by: members[m].id, at: now - D, text })),
    contests: [['見本：冬の光フォトコンテスト', 3, '光', ['光', '季節']], ['見本：まちかど写真展', 16, '自分の町', ['街', '風景']], ['見本：花とみどりの写真賞', 44, '花', ['花']], ['見本：秋空コンテスト', -20, '空', ['空']]].map(([name, d, theme, tags]) => ({ id: id(), by, name, end: off(d), theme, tags, url: 'https://example.com/' })),
    spots: [],
  };
}
