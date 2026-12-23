import { P, circ, rr, clamp, back } from './paper.js';
import { LIVE } from './config.js';

// 建物の絵。足元の真ん中が (0,0)、上が -y、100 で 1 歩ぶん。
// どの関数も (紙, 時間, 季節, 着いてからの秒数) を受け取る。
const { sin, cos, PI, floor, abs } = Math;
const INK = '#4a4d63';
const blink = (t, o = 0) => ((t + o) % 4.3 < .14 ? .1 : 1);

function eye(k, x, y, r, t, dx = 0, o = 0) {
  k.at(x, y, 0, 1, blink(t, o), () => {
    k.flat(circ(0, 0, r), '#ffffff');
    k.flat(circ(dx * r * .4, r * .1, r * .55), INK);
    k.flat(circ(dx * r * .4 + r * .2, -r * .15, r * .18), '#ffffff');
  });
}

/* ---- 背伸びする塔：カメラの蛇腹が首になっている ---- */
const T = {
  foot: P('M-26 0C-30-20-10-26 4-22C16-19 24-12 24 0Z'),
  skirt: P('M-58-14C-50-52-44-74-34-92L34-92C44-74 50-52 58-14Q30-4 0-6Q-30-4-58-14Z'),
  door: P('M-15-12L-15-40Q-15-58 0-58Q15-58 15-40L15-12Q0-8-15-12Z'),
  head: P('M-50 4C-56-30-44-60 0-62C44-60 56-30 50 4C44 22-44 22-50 4Z'),
  roof: P('M-64-44Q-30-62-8-112Q0-124 10-112Q30-64 64-44Q32-34 0-36Q-32-34-64-44Z'),
  snow: P('M-34-72Q-18-90-8-112Q0-124 10-112Q18-92 34-72Q24-62 14-72Q4-60-6-72Q-20-60-34-72Z'),
  tube: P('M0-19L44-25L44 25L0 19Z'),
  flag: P('M0 0Q16-10 34 2Q18 6 34 18Q16 22 0 18Z'),
};
function tower(k, t, s) {
  const up = .5 + .5 * sin(t * .8), h = 96 + up * 58, bend = sin(t * .55) * 26;
  k.at(-24, 0, 0, 1, 1 + .06 * sin(t * 1.6), () => k.cut(T.foot, '#d98e62'));
  k.at(28, 0, 0, 1, 1 + .06 * sin(t * 1.6 + 2), () => k.cut(T.foot, '#d98e62'));
  k.cut(T.skirt, '#f3c65b');
  k.cut(T.door, '#ffffff', 2); k.flat(circ(7, -32, 3), INK);
  const n = 9, X = u => bend * u * u, Y = u => -90 - h * u;
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1), w = (i % 2 ? 26 : 34) - u * 5, H = h / n * .75 + 3;
    k.at(X(u), Y(u), bend * u * .006, 1, 1, () => k.cut(rr(-w, -H, w * 2, H * 2, 7), i % 2 ? '#7d86a8' : '#98a1bf', 2));
  }
  // 顔：ときどききょろきょろして、近いスポットの方で落ち着く
  const look = LIVE.spotDirection + .5 * sin(t * .55) * (sin(t * .21) > .3 ? 1 : .15), d = clamp(look, -1, 1);
  k.at(X(1), Y(1) - 16, d * .06 + bend * .004, 1, 1, () => {
    k.line(P('M2-112L2-146'), '#8c7466', 4);
    k.at(3, -145, 0, 1, 1 + .16 * sin(t * 5), () => k.cut(T.flag, '#ef8f7c', 2));
    k.cut(T.head, '#fbe3a2');
    k.at(d * 30, -14, 0, d < 0 ? -1 : 1, 1, () => {
      k.cut(T.tube, '#7d86a8', 3);
      k.cut(circ(46, 0, 9, 28), '#5d6688', 0);
      k.flat(circ(47, 0, 5, 19), '#bfe6ec');
    });
    eye(k, -d * 16 - 2, -20, 11, t, d);
    k.flat(circ(-d * 22 - 4, 0, 7, 4), '#f5b08e');
    k.cut(T.roof, '#e8846e');
    snow(k, s, T.snow);
    leaves(k, s, [[-20, -70], [22, -66], [2, -98]]);
  });
}

/* ---- しずくの家 ---- */
const D = {
  body: P('M8-282C2-262 12-246 34-214C74-160 100-124 100-78C100-28 60 0 0 0C-60 0-100-28-100-78C-100-134-58-168-30-212C-12-240-14-266-22-280C-14-290 4-294 8-282Z'),
  shade: P('M100-78C100-28 60 0 0 0C-60 0-100-28-100-78Q-60-34 0-36Q60-34 100-78Z'),
  shine: P('M-56-128C-72-108-80-90-78-72C-70-90-60-108-44-126Q-48-134-56-128Z'),
  door: P('M-24 0L-24-52Q-24-80 2-80Q28-80 28-52L28 0Z'),
  snow: P('M8-282C2-262 12-246 34-214Q30-200 20-212Q8-196-2-212Q-14-196-30-212C-12-240-14-266-22-280C-14-290 4-294 8-282Z'),
  drop: P('M0-9Q8 3 0 7Q-8 3 0-9Z'),
};
const scenes = [
  k => { k.flat(rr(-14, -2, 28, 28, 0), '#a9dbe6'); k.flat(P('M-14 26L-14 14Q-4 4 4 14Q10 8 14 14L14 26Z'), '#7bbf8e'); },
  k => { k.flat(rr(-14, -2, 28, 28, 0), '#fbd9a0'); k.flat(circ(3, 9, 7), '#ee8d6d'); k.flat(rr(-14, 18, 28, 8, 0), '#6f86a8'); },
  k => { k.flat(rr(-14, -2, 28, 28, 0), '#e8eef0'); for (let i = 0; i < 5; i++) k.flat(circ(6 * cos(i * 1.257), 12 + 6 * sin(i * 1.257), 4.5), '#ef93a8'); k.flat(circ(0, 12, 3.5), '#ffd45e'); },
  k => { k.flat(rr(-14, -2, 28, 28, 0), '#4f6590'); k.flat(circ(5, 6, 5), '#ffe9a8'); k.flat(P('M-14 26L-14 18L-6 10L2 20L8 14L14 20L14 26Z'), '#8fa4c4'); },
];
const PHOTO = rr(-18, -6, 36, 42, 2);
function photo(k, x, y, t, i) {
  k.at(x, y, sin(t * 1.5 + i * 1.3) * .17, 1, 1, () => {
    k.at(0, 6, 0, 1, 1, () => { k.cut(PHOTO, '#ffffff', 3); LIVE.pins[i] ? k.c.drawImage(LIVE.pins[i], -14, -2, 28, 28) : scenes[i](k); });
    k.flat(rr(-3, -5, 6, 13, 2), '#d98e62');
  });
}
function drop(k, t, s) {
  const j = sin(t * 1.7) * .022;
  k.flat(circ(118, 2, 34, 7), '#b9e2ea');
  for (const x of [-128, 128]) { k.line(P(`M${x} 0L${x}-150`), '#a07f6d', 7); k.cut(circ(x, -154, 8), '#f3c65b', 2); }
  k.at(0, 0, 0, 1 + j, 1 - j, () => {
    k.cut(D.body, '#8accd6', 6); k.flat(D.shade, '#74b8c6'); k.flat(D.shine, '#c8ebef');
    k.cut(D.door, '#f8efe0', 2); k.flat(circ(19, -36, 3.5), INK);
    k.cut(circ(2, -176, 21), '#f8efe0', 2); k.flat(circ(2, -176, 15), '#ffe39a');
    k.line(P('M2-191L2-161M-13-176L17-176'), '#f8efe0', 4);
    eye(k, -30, -112, 9, t, sin(t * .6)); eye(k, 38, -112, 9, t, sin(t * .6));
    k.flat(circ(-46, -98, 8, 5), '#f4b7b0'); k.flat(circ(54, -98, 8, 5), '#f4b7b0');
    snow(k, s, D.snow);
    leaves(k, s, [[-20, -224], [20, -220]]);
  });
  // 軒先のひもと、干してある写真
  const sag = 5 * sin(t * 1.3);
  k.line(P(`M-128-148Q-92 ${-118 + sag}-50-140M50-140Q92 ${-118 - sag} 128-148`), '#6e6a78', 2.5);
  photo(k, -106, -134 + sag * .4, t, 0); photo(k, -68, -130 + sag * .4, t, 1);
  photo(k, 70, -130 - sag * .4, t, 2); photo(k, 108, -134 - sag * .4, t, 3);
  const u = (t * .55) % 1, y = -84 + 86 * u * u;
  if (u < .96) k.at(118, y, 0, 1, 1, () => k.flat(D.drop, '#74b8c6'));
  const w = (t * .55 + .04) % 1;
  if (w < .5) { k.c.globalAlpha = 1 - w * 2; k.line(circ(118, 2, 6 + w * 44, 1 + w * 9), '#ffffff', 2); k.c.globalAlpha = 1; }
}

/* ---- 窓だらけの丘 ---- */
const H = {
  body: P('M-140 0C-138-56-128-96-98-112C-84-160-52-222-2-224C40-226 62-190 74-150C112-146 136-92 140 0Q0 8-140 0Z'),
  back: P('M-52-60C-30-150 20-262 62-262C104-262 124-170 132-60Z'),
  snow: P('M-66-172C-48-204-28-223-2-224C30-225 50-204 64-176Q54-162 42-174Q30-156 14-172Q0-152-16-170Q-30-154-42-170Q-54-158-66-172Z'),
  tuft: P('M-20 6Q-24-18-34-26Q-14-24-8-6Q-6-30 4-38Q8-20 8-4Q18-22 32-22Q22-10 20 6Z'),
  door: P('M-18 2L-18-34Q-18-54 0-54Q18-54 18-34L18 2Z'),
};
const WIN = [
  [-6, -196, 0], [-34, -172, 1], [24, -178, 2], [-4, -160, 1], [50, -150, 0], [-62, -138, 2], [-34, -132, 0], [22, -142, 1],
  [-6, -122, 2], [52, -118, 1], [82, -124, 0], [-98, -92, 1], [-66, -100, 0], [-36, -92, 2], [26, -106, 0], [84, -90, 2], [110, -84, 1],
  [-116, -56, 0], [-84, -60, 2], [-54, -56, 1], [54, -78, 2], [58, -42, 0], [88, -52, 1], [118, -46, 2], [-104, -24, 1], [-68, -22, 0], [-38, -28, 2], [40, -14, 1], [76, -18, 2], [110, -14, 0],
];
const WS = [rr(-9, -10, 18, 20, 3), circ(0, 0, 10), P('M-9 10L-9-2Q-9-12 0-12Q9-12 9-2L9 10Z')];
const WX = P('M0-10L0 10M-9 0L9 0');
function hill(k, t, s, since) {
  k.at(0, 0, 0, 1, 1 + .012 * sin(t * 1.2 + 1), () => k.cut(H.back, '#74aa86', 4));
  for (let i = 0; i < 3; i++) { // 煙突の煙
    const u = (t * .22 + i / 3) % 1;
    k.c.globalAlpha = (1 - u) * .85; k.flat(circ(88 + sin(u * 5 + i) * 10, -272 - u * 62, 6 + u * 13), '#ffffff'); k.c.globalAlpha = 1;
  }
  k.cut(rr(78, -272, 20, 40, 3), '#d98e62', 2);
  k.at(0, 0, 0, 1 - .01 * sin(t * 1.2), 1 + .02 * sin(t * 1.2), () => {
    k.cut(H.body, '#9acb93', 6);
    k.at(-4, -222, sin(t * 1.4) * .1, 1, 1, () => k.cut(H.tuft, '#74aa86', 2));
    snow(k, s, H.snow);
    WIN.forEach(([x, y, f], i) => {
      const lit = i * 7 % WIN.length < LIVE.sharedPhotos;
      const on = lit ? clamp((since - .35 - (i * 7 % WIN.length) * .12) * 4) : 0;
      const pop = on > 0 && on < 1 ? 1 + .5 * sin(on * PI) : 1;
      k.at(x, y, 0, pop, pop, () => {
        k.cut(WS[f], on > .5 ? '#ffe08a' : '#5f8f7d', 2);
        if (on > .5 && sin(t * 1.3 + i * 2.4) > .75) k.flat(circ(1, 4, 4.5, 6), '#d9a24f'); // 窓辺の影
        k.line(WX, '#f8f5e6', 2);
      });
    });
    k.cut(H.door, '#ef9a86', 2); k.flat(circ(11, -22, 3), INK);
    leaves(k, s, [[-48, -186], [66, -168], [-112, -110]]);
  });
}

/* ---- 風の発着場：ケーキスタンドみたいな発着台 ---- */
const A = {
  hut: P('M-44 0C-48-40-34-66 0-68C34-66 48-40 44 0Z'),
  door: P('M-13 0L-13-24Q-13-38 0-38Q13-38 13-24L13 0Z'),
  body: P('M-34 6L34-6L-24-12L-16-2Z'), wingN: P('M-26-4L32-6L-30 22Z'), wingF: P('M-24-8L32-6L-20-26Z'),
};
const tray = w => { let d = `M${-w}-12L${w}-12L${w} 0`; const n = Math.round(w / 13); for (let i = 0; i < n; i++) d += `q${-w / n} 15 ${-2 * w / n} 0`; return P(d + 'Z'); };
const TR = [[-86, 130, '#ef9a86', tray(130)], [-176, 94, '#f7d183', tray(94)], [-256, 60, '#8accd6', tray(60)]];
export function plane(k, x, y, r, size, flap, color) {
  k.at(x, y, r, size, size, () => {
    k.at(0, -7, 0, 1, .35 + flap, () => k.cut(A.wingF, color, 0));
    k.cut(A.body, color, 0);
    k.at(0, -4, 0, 1, .35 + flap, () => k.cut(A.wingN, '#ffffff', 2));
  });
}
function port(k, t, s) {
  k.cut(A.hut, '#f8efe0'); k.cut(A.door, '#7d86a8', 2);
  eye(k, -24, -44, 7, t, sin(t), 1); eye(k, 24, -44, 7, t, sin(t), 1);
  k.cut(rr(-9, -296, 18, 232, 6), '#a9b3cc');
  TR.forEach(([y, w, c, p], i) => k.at(0, y, sin(t * .9 + i) * .022, 1, 1, () => {
    k.cut(p, c, 4);
    k.c.globalAlpha = s.w.fuyu; k.flat(rr(-w + 4, -18, 2 * w - 8, 8, 4), '#ffffff'); k.c.globalAlpha = 1;
  }));
  // 締切が近いほど速く、大きく羽ばたく
  LIVE.contestDaysLeft.forEach((days, i) => {
    const e = clamp(1.15 - days / 40, .08, 1), y = TR[i][0], x = [74, -52, 26][i];
    plane(k, x, y - 26 - e * 14 * abs(sin(t * 2.4)), -.12 * e + sin(t * 2) * .05 * e, 1.05 - i * .14, .35 + .75 * e * abs(sin(t * (1 + 9 * e))), ['#c9705f', '#d9a24f', '#5fa9b8'][i]);
  });
  // 吹き流し
  k.line(P('M0-296L0-336'), '#8c7466', 5);
  let x = 2, y = -330;
  for (let i = 0; i < 5; i++) {
    const a = sin(t * 3 - i * .8) * .28 + .1, L = 19, h = 13 - i * 1.6;
    k.at(x, y, a, 1, 1, () => k.cut(P(`M0 ${-h}L${L} ${-h + 1.4}L${L} ${h - 1.4}L0 ${h}Z`), i % 2 ? '#ffffff' : '#e8846e', 2));
    x += cos(a) * L; y += sin(a) * L;
  }
  // 建物のまわりをひと回りする一機
  const a = t * .6, far = sin(a) < 0;
  if (!far) plane(k, -cos(a) * 118, -218 + sin(a * 2) * 16, -.1, .62, .4 + .4 * abs(sin(t * 7)), '#a99bc9');
  leaves(k, s, [[-100, -98], [96, -100]]);
}

/* ---- 管理棟：たんす ---- */
const O = {
  roof: P('M-122-232Q-60-250-34-292Q0-316 34-292Q60-250 122-232Q60-222 0-224Q-60-222-122-232Z'),
  snow: P('M-74-254Q-50-268-34-292Q0-316 34-292Q52-266 74-254Q60-242 44-254Q26-238 8-254Q-10-238-28-254Q-50-240-74-254Z'),
  hole: P('M0-9a7 7 0 0 1 4 12l3 12h-14l3-12a7 7 0 0 1 4-12z'),
  paper: P('M-30 0L-26-34L16-38L22 0Z'), sock: P('M-10 2L-8-30L12-30L12-8Q26-4 26 6L-10 6Z'),
};
function drawer(k, x, y, w, h, open, color, stuff, face) {
  const o = open * 13;
  if (open > .02) {
    k.flat(rr(x - w / 2, y - h / 2, w, h, 5), '#5c5379');
    k.at(x, y - h / 2 + 8 + (1 - open) * 26, 0, 1, 1, stuff);
  }
  k.at(x, y + o, 0, 1 + open * .05, 1 + open * .05, () => { k.cut(rr(-w / 2, -h / 2 + o * .5, w, h - o * .5, 7), color, 3 + open * 6); face(); });
}
const pull = (t, o, period = 7) => { const u = ((t + o) % period) / 2.6; return u < 1 ? back(clamp(u * 3)) * (1 - clamp((u - .7) / .3)) : 0; };
function office(k, t, s) {
  const j = sin(t * 2.1) * .008;
  k.cut(P('M-88 0L-80-28L-54-28L-64 0Z'), '#7a6c9c', 2); k.cut(P('M88 0L80-28L54-28L64 0Z'), '#7a6c9c', 2);
  k.at(0, 0, j, 1, 1, () => {
    k.cut(rr(-102, -236, 204, 216, 12), '#a99bc9', 6);
    const knob = () => { k.cut(circ(-26, 2, 5), '#f7d183', 1); k.cut(circ(26, 2, 5), '#f7d183', 1); };
    drawer(k, -48, -196, 84, 46, pull(t, 0), '#c8bde0', () => k.cut(O.sock, '#ef9a86', 2), () => eye(k, 4, 2, 12, t, sin(t * .7)));
    drawer(k, 48, -196, 84, 46, pull(t, 3.4), '#c8bde0', () => k.cut(O.paper, '#ffffff', 2), () => eye(k, -4, 2, 12, t, sin(t * .7)));
    drawer(k, 0, -140, 180, 48, pull(t, 5), '#d8cfea', () => { k.cut(O.paper, '#fdebbd', 2); k.at(46, 0, .1, 1, 1, () => k.cut(O.paper, '#cfeaee', 2)); }, knob);
    k.cut(rr(-90, -108, 180, 80, 7), '#c8bde0', 3);
    k.line(P('M0-106L0-30'), '#a99bc9', 3);
    k.cut(circ(0, -66, 17), '#f7d183', 2); k.at(0, -68, 0, 1, 1, () => k.flat(O.hole, INK));
    k.at(0, 0, sin(t * 1.3) * .012, 1, 1 + .01 * sin(t * 2.1), () => {
      k.cut(O.roof, '#7d86a8', 5);
      snow(k, s, O.snow);
      leaves(k, s, [[-56, -250], [52, -252], [0, -298]]);
    });
  });
}

/* ---- 季節の飾り ---- */
function snow(k, s, path) {
  if (s.w.fuyu < .02) return;
  k.c.globalAlpha = s.w.fuyu; k.cut(path, '#ffffff', 2); k.c.globalAlpha = 1;
}
function leaves(k, s, pts) { // 屋根に積もった花びらや落ち葉、夏は葉っぱ
  const a = 1 - s.w.fuyu; if (a < .02) return;
  k.c.globalAlpha = a;
  pts.forEach(([x, y], i) => { for (let j = 0; j < 3; j++) k.flat(circ(x + j * 9 - 9, y + (j % 2) * 5, 6.5, 4), j === 1 ? s.pal.leafB : s.pal.leafA); });
  k.c.globalAlpha = 1;
}

/* ---- 入口の門：写真箱（カメラの形の箱） ---- */
const G = (() => {
  const g = new Path2D('M-168 6L-172-262Q-172-284-150-284L150-284Q172-284 172-262L168 6L104 6L104-92C104-154 60-190 0-190C-60-190-104-154-104-92L-104 6Z');
  return { body: g, ring: P('M-122 6L-122-92C-122-166-68-208 0-208C68-208 122-166 122-92L122 6L104 6L104-92C104-154 60-190 0-190C-60-190-104-154-104-92L-104 6Z'),
    lid: P('M-184-280L-150-322L150-322L184-280Q0-270-184-280Z'), snow: P('M-154-318L-150-326Q0-336 150-326L154-318Q130-302 108-316Q82-300 56-316Q28-302 0-316Q-30-300-58-316Q-86-302-110-316Q-134-304-154-318Z') };
})();
export function gate(k, t, s) {
  k.cut(rr(76, -346, 56, 32, 8), '#e8846e', 3);
  k.at(0, 0, 0, 1, 1 + .015 * sin(t * 1.4), () => {
    k.cut(G.body, '#f3c65b', 8); k.cut(G.ring, '#7d86a8', 3);
    k.cut(G.lid, '#fbe3a2', 5); snow(k, s, G.snow);
    leaves(k, s, [[-120, -312], [40, -314], [126, -308]]);
    [...'写真箱'].forEach((c, i) => k.at((i - 1) * 58, -240, sin(t * 1.8 + i) * .07, 1, 1, () => { k.cut(rr(-25, -25, 50, 50, 6), '#ffffff', 3); k.text(c, 0, 2, 38, INK); }));
    k.cut(circ(136, -240, 14), '#bfe6ec', 2); k.cut(circ(-136, -240, 9), sin(t * 3) > 0 ? '#ef8f7c' : '#c9705f', 2);
  });
}

/* ---- 看板 ---- */
export function sign(k, x, t, text) {
  k.at(x, 4, sin(t * 1.2) * .02, 1, 1, () => {
    const w = text.length * 21 + 26;
    k.cut(rr(-4, -58, 8, 60, 3), '#a07f6d', 2);
    k.cut(rr(-w / 2, -84, w, 38, 8), '#ffffff', 4);
    k.text(text, 0, -64, 21, INK);
  });
}

export const DRAW = { spot: tower, care: drop, share: hill, contest: port, office };
