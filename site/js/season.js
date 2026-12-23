import { CONFIG } from './config.js';

export const SEASONS = ['haru', 'natsu', 'aki', 'fuyu'];
export const SEASON_NAME = { haru: '春', natsu: '夏', aki: '秋', fuyu: '冬' };

const PALETTES = {
  haru:  { skyT: '#b5dfe8', skyB: '#f6f4e6', sun: '#ffd877', cloud: '#ffffff', hill1: '#cde4da', hill2: '#b5d9bb', hill3: '#a0cd9d', g1: '#bcde9f', g2: '#aed592', path: '#fbf4e3', pathE: '#dccfae', leafA: '#f8c3cc', leafB: '#f2a9ba', leafC: '#97cc88', trunk: '#a68a78', flowerA: '#ffd45e', flowerB: '#ffffff', fall: '#f7b6c4' },
  natsu: { skyT: '#74cbe3', skyB: '#dff4ee', sun: '#ffcb42', cloud: '#ffffff', hill1: '#a6d8d0', hill2: '#80c5a6', hill3: '#61b18a', g1: '#93d17e', g2: '#80c572', path: '#fcf2d3', pathE: '#cdbf87', leafA: '#4cab7a', leafB: '#3a966f', leafC: '#78c668', trunk: '#8f7565', flowerA: '#ffc22e', flowerB: '#ff8c6e', fall: '#ffffff' },
  aki:   { skyT: '#aed0e2', skyB: '#fbf1dd', sun: '#ffb956', cloud: '#ffffff', hill1: '#d9d6c4', hill2: '#dcc393', hill3: '#cfa870', g1: '#e0d08a', g2: '#d5c278', path: '#fbf1de', pathE: '#c9b27c', leafA: '#f4b830', leafB: '#e67f48', leafC: '#c4a63f', trunk: '#8c6d5a', flowerA: '#f093ab', flowerB: '#ffffff', fall: '#eb9a3c' },
  fuyu:  { skyT: '#a9c9df', skyB: '#eff4f4', sun: '#ffe2a0', cloud: '#ffffff', hill1: '#cfdeea', hill2: '#dfeaf0', hill3: '#bed5df', g1: '#f7fafb', g2: '#e8f0f5', path: '#e6d9c6', pathE: '#c4b39b', leafA: '#76aaa0', leafB: '#5f9690', leafC: '#c6d8df', trunk: '#8a7a78', flowerA: '#e2566a', flowerB: '#ffffff', fall: '#ffffff' },
};

export function seasonByDate(d = new Date()) {
  return CONFIG.seasonOfMonth[d.getMonth() + 1];
}

const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const hex = a => '#' + a.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
export const mix = (a, b, t) => {
  const p = rgb(a), q = rgb(b);
  return hex(p.map((v, i) => v + (q[i] - v) * t));
};

// 季節は、色と飾りの「重み」をゆっくり混ぜて移り変わる。
export class Season {
  constructor(name) {
    this.name = name;
    this.pal = { ...PALETTES[name] };
    this.w = Object.fromEntries(SEASONS.map(s => [s, s === name ? 1 : 0]));
    this.from = null;
    this.version = 0;
  }
  set(name) {
    if (name === this.name) return;
    this.from = { pal: { ...this.pal }, w: { ...this.w }, t: 0 };
    this.name = name;
  }
  tick(dt) {
    if (!this.from) return;
    const f = this.from;
    f.t = Math.min(1, f.t + dt / 1.6);
    const e = f.t * f.t * (3 - 2 * f.t);
    for (const k in this.pal) this.pal[k] = mix(f.pal[k], PALETTES[this.name][k], e);
    for (const s of SEASONS) this.w[s] = f.w[s] + ((s === this.name ? 1 : 0) - f.w[s]) * e;
    this.version++;
    if (f.t === 1) this.from = null;
  }
}
