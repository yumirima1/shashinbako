import { Paper, circ } from './paper.js';
import { PROPS } from './props.js';
import { Season } from './season.js';
import { today } from './time.js';
import { pack } from './photo.js';

// 見本の中身。写真は切り絵の絵、大会は架空。スポットの位置は OpenStreetMap から。
function picture(name, sky, kinds, sun) {
  const c = document.createElement('canvas'); c.width = 1200; c.height = 900;
  const x = c.getContext('2d'), k = new Paper(x), s = new Season(name), g = x.createLinearGradient(0, 0, 0, 600);
  g.addColorStop(0, sky[0]); g.addColorStop(1, sky[1]); x.fillStyle = g; x.fillRect(0, 0, 1200, 900);
  k.cut(circ(...sun), s.pal.sun, 8);
  k.cut(circ(300, 1120, 900, 520), s.pal.hill2, 8); k.cut(circ(1000, 1200, 800, 520), s.pal.g1, 8);
  for (const [kind, px, py, z, v] of kinds) k.at(px, py, 0, z, z, () => PROPS[kind](k, 2, s, v));
  return pack(c);
}
const PICS = [
  ['fuyu', ['#7fa3c4', '#f6d9c8'], [['fir', 860, 800, 3, .4], ['tree', 330, 800, 2.4, .7], ['cat', 600, 850, 2.6, .5]], [620, 420, 90]],
  ['aki', ['#8fbcd6', '#fbeed4'], [['tree', 760, 850, 3.6, .8], ['flower', 260, 880, 3.4, .2]], [230, 200, 80]],
  ['aki', ['#f0a27a', '#fbe0b0'], [['poplar', 280, 830, 3, .2], ['lamp', 860, 860, 3.4, .1], ['grass', 560, 880, 4, .3]], [560, 480, 120]],
  ['natsu', ['#5fbfe0', '#dff4ee'], [['flower', 380, 880, 5.4, .8], ['flower', 900, 900, 4.6, .3]], [980, 190, 90]],
  ['natsu', ['#33507f', '#8fa9cf'], [['lamp', 330, 860, 4, .1], ['cat', 760, 860, 4, .1]], [900, 180, 60]],
  ['haru', ['#b5dfe8', '#fff4ee'], [['tree', 420, 860, 3.8, .9], ['tree', 960, 830, 2.7, .3], ['grass', 690, 890, 4, .6]], [840, 190, 70]],
];
export async function seed(hash, id) {
  const now = Date.now(), D = 864e5, off = n => today(now + n * D);
  const members = ['みなと', 'こはる', 'すず'].map(nick => ({ id: id(), nick, pass: null, staff: false, active: true, reset: false }));
  const shared = [];
  for (const [i, p] of PICS.entries()) { const { blob, thumb } = await picture(...p); shared.push({ id: id(), by: members[i % 3].id, at: now - [2, 34, 52, 128, 141, 238][i] * D, blob, thumb, edited: i === 2, tags: ['風景'] }); }
  const by = members[0].id;
  return {
    v: 2, osm: true, me: null, members, club: await hash('さんぽ'), lock: { n: 0, until: 0 }, pins: [], shared, reports: [], stamps: [], log: [],
    notes: [[0, 1, '空の色がすき'], [0, 2, 'ねこ、いい場所にいる'], [2, 0, '夕方の光がきれい'], [5, 2, '春がまちどおしい']].map(([p, m, text]) => ({ id: id(), photo: shared[p].id, by: members[m].id, at: now - D, text })),
    contests: [['見本：冬の光フォトコンテスト', 3, '光', ['光', '季節']], ['見本：まちかど写真展', 16, '自分の町', ['街', '風景']], ['見本：花とみどりの写真賞', 44, '花', ['花']], ['見本：秋空コンテスト', -20, '空', ['空']]].map(([name, d, theme, tags]) => ({ id: id(), by, name, end: off(d), theme, tags, url: 'https://example.com/' })),
    spots: [['桜井二見ヶ浦の鳥居', 33.63936, 130.19709, '夫婦岩と夕日。日没の少し前に着くのがおすすめ'], ['芥屋の大門', 33.59645, 130.1076, '海ぞいの岩と波'], ['大濠公園', 33.58612, 130.37636, '池にうつる空と橋'], ['舞鶴公園', 33.58584, 130.38417, '石垣と木のかげ'], ['ももち浜', 33.59543, 130.35516, '砂浜とタワー'], ['櫛田神社', 33.59307, 130.41068, '朱色と細かい飾り'], ['筥崎宮', 33.6175, 130.41535, '長い参道のならび'], ['博多ポートタワー', 33.6043, 130.39776, '港と船']].map(([name, lat, lon, note]) => ({ id: id(), by, name, lat, lon, note })),
  };
}
