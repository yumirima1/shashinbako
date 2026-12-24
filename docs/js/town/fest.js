import * as T from '../vendor/three.module.min.js';
import { Kit, U } from './kit.js';
import { rnd } from './tex.js';

// 後から足した行事の飾り。k は止まった飾り、返すのは動く物（userData.tick を持つ）
const add = (g, o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
const live = o => { o.traverse(m => { m.matrixAutoUpdate = true; }); return o; };
const chochin = (k, x, y, z, s = 1, c = '#c7402c') => { k.geo('bulb', new T.SphereGeometry(.13 * s, 12, 8).scale(1, 1.25, 1), x, y, z, c); for (const d of [-1, 1]) k.cyl('smooth', .06 * s, .06 * s, .03 * s, x, y + d * .155 * s - .015 * s, z, '#1f1c1e', 10); };

const FEST = {
  // 大みそか：雪の中の鐘つき堂と、白い提灯
  omisoka(k, g) {
    const X = -3.9, Z = -2.7, w = new Kit(); k.in(X, .1, Z, .22, q => {
      q.box('stone', 2.3, .34, 2, 0, 0, 0, '#8d857a'); for (const x of [-.95, .95]) for (const z of [-.7, .7]) q.box('wood', .15, 2.65, .15, x, .34, z, '#5a3f2e'); for (const z of [-.7, .7]) q.box('wood', 2.1, .14, .12, 0, 2.8, z, '#5a3f2e'); for (const x of [-.95, .95]) q.box('wood', .12, .14, 1.6, x, 2.8, 0, '#5a3f2e'); q.box('wood', .16, .16, 1.6, 0, 2.86, 0, '#4a3325');
      q.gable(2, 1.7, .5, 0, 2.98, 0, '#46505a', '#6b4a34', 'wood', .26);
    });
    w.in(X, .1, Z, .22, q => { for (const s of [1, -1]) { const a = Math.atan2(.5, .85), l = Math.hypot(.5, .85) + .28; q.box('smooth', 2.56, .13, l, 0, 3.5 - Math.sin(a) * l / 2, s * Math.cos(a) * l / 2, '#eef2fb', { r: [s * a, 0, 0], b: .05 }); } }); const cap = w.build(false); g.add(cap);
    const b = new Kit(); b.geo('smooth', new T.LatheGeometry([[.31, -.84], [.36, -.84], [.33, -.78], [.29, -.5], [.25, -.1], [.16, 0], [.001, .02]].map(p => new T.Vector2(...p)), 24), 0, 0, 0, '#76866c'); b.geo('smooth', new T.TorusGeometry(.07, .025, 6, 14), 0, .06, 0, '#76866c'); for (const y of [-.16, -.47, -.7]) b.cyl('smooth', .3 + (y < -.6 ? .035 : y < -.3 ? 0 : -.03), .3 + (y < -.6 ? .035 : y < -.3 ? 0 : -.03), .03, 0, y, 0, '#8c9b7c', 24); const bell = live(b.build()); bell.scale.setScalar(1.15); bell.position.set(X, 2.86, Z);
    const l = new Kit(); l.cyl('wood', .055, .055, 1.05, 0, -.5, 0, '#8a6a48', 10, [0, 0, Math.PI / 2]); const log = live(l.build()); g.add(bell, log);
    for (const [x, y, z] of [[-10.6, 2, 1.1], [-9.3, 2, 1.1], [-.2, 1.45, 1], [3.1, 1.45, 1], [6.1, 2.35, 1.3], [9.1, 2.35, 1.3], [11.7, 2.35, .3], [13.9, 2.35, .3]]) chochin(k, x, y, z, 1, '#ffe3b4');
    // 9秒に一度、ゆっくり鐘をつく
    const tick = t => { cap.visible = U.snow.value > .5; const u = t % 9, hit = u < 1.2 ? 1 - Math.cos(u / 1.2 * Math.PI) : 0, sw = u > 1 ? Math.sin((u - 1) * 3) * Math.exp(-(u - 1) * .55) * .07 : 0; bell.rotation.z = sw; log.position.set(X + 1.05 + (u < 1.2 ? Math.sin(u / 1.2 * Math.PI) * .3 : Math.sin((u - 1.2) * 2.2) * .06 * Math.exp(-(u - 1.2) * .5)) - (hit > 1.95 ? .05 : 0), 2.2, Z + .1); };
    return [tick];
  },
};
export function festival(name, k, g, town, string) { const f = FEST[name]; if (!f) return []; const o = new T.Group(), ticks = f(k, o, town, string) || []; g.add(o); o.userData.tick = t => ticks.forEach(q => q(t)); o.userData.tick(0); return [o]; }
