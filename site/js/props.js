import { P, circ, rr } from './paper.js';
const { sin, cos, abs } = Math;

// 道ばたの物。low: true は背が低く、建物の前に置いても邪魔にならない。
const crown = P('M-62-92C-84-128-58-164-30-166C-20-200 34-202 44-168C76-164 86-120 60-94C40-74-42-72-62-92Z');
const crownSnow = P('M-52-146C-46-160-38-166-30-166C-20-200 34-202 44-168C56-166 66-158 70-146Q54-136 42-148Q26-132 10-148Q-8-134-22-148Q-38-134-52-146Z');
const poplar = P('M0-232C28-190 42-140 36-86Q34-46 0-44Q-34-46-36-86C-42-140-28-190 0-232Z');
const fir = [P('M-58-34L0-116L58-34Q0-22-58-34Z'), P('M-46-84L0-162L46-84Q0-72-46-84Z'), P('M-32-134L0-204L32-134Q0-124-32-134Z')];
const firS = P('M-18-164L0-204L18-164Q8-156 0-166Q-8-156-18-164Z');
const bush = P('M-54 0C-64-26-42-44-26-40C-18-60 20-58 26-38C48-42 62-20 52 0Z');
const bushS = P('M-40-36Q-32-41-26-40C-18-60 20-58 26-38Q34-40 40-36Q28-24 16-34Q0-22-14-34Q-28-24-40-36Z');
const blade = P('M-14 0Q-16-18-22-26Q-8-20-6-4Q-4-26 4-34Q6-16 6-3Q12-18 22-20Q14-10 14 0Z');

export const PROPS = {
  tree(k, t, s, v) {
    const p = s.pal, w = sin(t * 1.1 + v * 9) * .035;
    k.cut(P('M-9 0L-6-92L6-92L10 0Z'), p.trunk, 3);
    k.at(0, -60, w, 1, 1, () => k.at(0, 60, 0, 1, 1 + .015 * sin(t * 1.7 + v * 5), () => {
      k.cut(crown, v > .5 ? p.leafA : p.leafB, 5);
      k.flat(circ(-20, -128, 20, 15), v > .5 ? p.leafB : p.leafA); k.flat(circ(30, -112, 13, 10), v > .5 ? p.leafB : p.leafA);
      if (s.w.fuyu > .02) { k.c.globalAlpha = s.w.fuyu; k.cut(crownSnow, '#ffffff', 1); k.c.globalAlpha = 1; }
    }));
  },
  poplar(k, t, s, v) {
    const p = s.pal;
    k.cut(rr(-6, -60, 12, 60, 3), p.trunk, 2);
    k.at(0, -20, sin(t * 1.3 + v * 7) * .045, 1, 1, () => k.at(0, 20, 0, 1, 1, () => {
      k.cut(poplar, v > .5 ? p.leafC : p.leafB, 4);
      k.line(P('M0-60L0-186M0-96L-16-116M0-120L16-142'), p.trunk, 3);
    }));
  },
  fir(k, t, s, v) {
    const c = s.w.fuyu > .5 ? s.pal.leafB : s.pal.leafC;
    k.cut(rr(-7, -36, 14, 36, 3), s.pal.trunk, 2);
    fir.forEach((f, i) => k.at(0, 0, sin(t * 1.2 + v * 6 - i * .5) * .014 * (i + 1), 1, 1, () => {
      k.cut(f, c, 3);
    }));
    if (s.w.fuyu > .02) { k.c.globalAlpha = s.w.fuyu; k.cut(firS, '#ffffff', 1); k.c.globalAlpha = 1; }
  },
  bush(k, t, s, v) {
    const p = s.pal;
    k.at(0, 0, 0, 1 + .02 * sin(t * 1.6 + v * 8), 1 - .03 * sin(t * 1.6 + v * 8), () => {
      k.cut(bush, s.w.fuyu > .5 ? p.leafA : p.leafC, 3);
      for (let i = 0; i < 4; i++) k.flat(circ(-32 + i * 21, -20 - (i % 2) * 14, 5.5), p.flowerA);
      if (s.w.fuyu > .02) { k.c.globalAlpha = s.w.fuyu; k.flat(bushS, '#ffffff'); k.c.globalAlpha = 1; }
    });
  },
  flower(k, t, s, v) {
    const p = s.pal, big = 1 + s.w.natsu * .7;
    for (let i = 0; i < 3; i++) {
      const h = (30 + ((v * 97 + i * 37) % 22)) * big, x = (i - 1) * 24, a = sin(t * 1.5 + i + v * 6) * .11;
      k.at(x, 0, a, 1, 1, () => {
        k.line(P(`M0 0Q4 ${-h / 2} 0 ${-h}`), s.w.fuyu > .5 ? p.leafB : p.leafC, 3.5);
        k.at(0, -h, t * .25 * (i % 2 ? 1 : -1), big, big, () => {
          for (let j = 0; j < 5; j++) k.flat(circ(7 * cos(j * 1.257), 7 * sin(j * 1.257), 5.6), (i + (v > .5)) % 2 ? p.flowerA : p.flowerB);
          k.flat(circ(0, 0, 4.4), s.w.natsu > .5 ? '#8a6242' : '#ffd45e');
        });
      });
    }
  },
  grass(k, t, s, v) { k.at(0, 0, sin(t * 2 + v * 6) * .07, 1, 1, () => k.cut(blade, s.pal.hill3, 1)); },
  lamp(k, t, s, v) { // カメラのフラッシュの街灯
    k.cut(rr(-4, -150, 8, 150, 3), '#7d86a8', 2);
    k.at(0, -150, sin(t * 1.4 + v * 5) * .06, 1, 1, () => {
      const on = (t + v * 9) % 5 < .16;
      if (on) { k.c.globalAlpha = .5; k.flat(circ(0, -14, 54), '#ffffff'); k.c.globalAlpha = 1; }
      k.cut(rr(-25, -32, 50, 34, 7), '#98a1bf', 3); k.flat(rr(-18, -26, 36, 22, 4), on ? '#ffffff' : '#ffe39a');
    });
  },
  cat(k, t, s, v) { // しっぽを振るねこ
    const c = ['#5f6684', '#f2b880', '#f8f3ea'][Math.floor(v * 3)];
    k.at(17, -10, 0, 1, 1, () => k.line(P(`M0 0Q26-4 ${24 + sin(t * 2.2) * 9} ${-36}`), c, 8));
    k.cut(P('M-22 0C-26-34-12-46 0-46C14-46 27-30 23 0Z'), c, 2);
    k.at(-3, -54, sin(t * .8 + v) * .1, 1, 1, () => {
      k.cut(P('M-21-4L-19-29L-7-18L7-18L19-29L21-4Q18 15 0 15Q-18 15-21-4Z'), c, 2);
      const b = (t + v * 3) % 3.7 < .13 ? .1 : 1, e = v < .33 ? '#ffe39a' : '#4a4d63';
      k.at(0, -3, 0, 1, b, () => { k.flat(circ(-8, 0, 3.2), e); k.flat(circ(8, 0, 3.2), e); });
    });
  },
};
export const LOW = ['flower', 'grass', 'flower', 'cat', 'bush'];
export const TALL = ['tree', 'tree', 'poplar', 'fir', 'bush', 'lamp', 'flower', 'tree', 'grass'];

// 道案内の小鳥。カメラを首から下げて、少し先を跳ねていく。
export function bird(k, t, moving, dir) {
  const hop = moving ? abs(sin(t * 7)) : Math.max(0, sin(t * 1.3) - .93) * 5;
  k.flat(circ(0, 0, 21 - hop * 6, 5), '#c9bda3');
  k.at(0, -hop * 24, 0, dir, 1, () => {
    k.line(P('M-5-9L-6 0M6-9L7 0'), '#d98e62', 3);
    k.cut(P('M-26-26L-46-34L-42-18Z'), '#5fa9b8', 1);
    k.cut(P('M-28-24C-28-52 0-58 12-50C28-42 28-10 0-7C-16-6-28-12-28-24Z'), '#83c3cd', 3);
    k.at(-8, -28, moving ? sin(t * 14) * .5 : 0, 1, 1, () => k.cut(P('M0-6Q-20-4-22 9Q-6 12 4 3Z'), '#5fa9b8', 1));
    k.cut(P('M22-39L36-33L22-28Z'), '#f3b04b', 1);
    k.at(12, -38, 0, 1, t % 3.1 < .12 ? .1 : 1, () => k.flat(circ(0, 0, 3.4), '#4a4d63'));
    k.cut(rr(2, -25, 19, 13, 3), '#4a4d63', 1); k.flat(circ(12, -18, 4.2), '#bfe6ec');
  });
}
