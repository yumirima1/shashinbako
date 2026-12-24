import * as T from '../vendor/three.module.min.js';
import { Kit } from './kit.js';

// 雨の日だけ出る傘。行事の日は和傘が増え、中に灯りが入って、濡れた道に映る
const AT = [[-10.75, 1.45, .5, 1], [3.2, 1.7, .5, 1], [11.45, 1.35, .48, 1], [-5.5, 1.85, .44, 0], [-8.7, 1.7, .4, 0], [-.35, 1.65, .42, 0], [6.35, 1.9, .46, 0], [8.95, 1.85, .4, 0], [14.05, 1.3, .44, 0], [-14.25, -.5, .4, 0]];
const PLAIN = ['#a8433a', '#3d6a78', '#c79a4a'], WA = ['#5a1612', '#7a5226', '#163448', '#5c3a16', '#6a2c28'], AME = ['#c8504a', '#4a86a0', '#e0b04a', '#7aa860', '#d88aa0'];
export function umbrellas(event) {
  const wet = event === 'tsuyu', wa = event && !wet;
  const k = new Kit(), g = new T.Group();
  AT.forEach(([x, z, r, always], i) => {
    if (!event && !always) return; const c = (wa ? WA : wet ? AME : PLAIN)[i % (event ? 5 : 3)], tilt = 1.02 + (i % 3) * .08, turn = (i % 2 ? -1 : 1) * (.2 + (i % 4) * .09);
    k.in(x, .1, z, turn, q => { // 地面に開いて置いた傘。外側をこちらに向ける
      const n = 16, y = r * .86, at = (geo, col, mat = 'smooth') => q.geo(mat, geo, 0, y, 0, col, [tilt, 0, 0]);
      at(new T.ConeGeometry(r, r * .42, n, 1, true), c, wa ? 'bulb' : 'smooth'); if (wa) { at(new T.CylinderGeometry(r * .68, r * .78, r * .045, n, 1, true).translate(0, -r * .1, 0), '#d8c8a4'); for (let j = 0; j < n; j++) { const a = j / n * 6.2832; at(new T.CylinderGeometry(.005, .007, r * 1.08, 3).rotateX(Math.PI / 2 - .4).translate(0, .006, r * .5).rotateY(a), '#4a2a22'); } }
      at(new T.CylinderGeometry(.02, .03, .09, 6).translate(0, r * .24, 0), wa ? '#2a2224' : '#26262a'); at(new T.CylinderGeometry(.012, .012, r * 1.5, 6).translate(0, -r * .75, 0), wa ? '#8a6a48' : '#c8c4bc');
    });
  });
  g.add(k.build()); return g;
}
