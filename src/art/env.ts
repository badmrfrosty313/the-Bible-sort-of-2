// Environment art: trees, bushes, props, terrain painting. All procedural.

import { PixelCanvas, hex, shade, mix, rng, RGBA, fbm, dither, noise2 } from '../engine/gfx';
import { cached, Img } from './sprites';
import { drawRockShape } from './portraits';

export const GRASS = { base: hex('#62a648'), light: hex('#7fbf58'), dark: hex('#4c8c3c'), deep: hex('#3c7436'), dry: hex('#a2b85a') };

function canopy(pc: PixelCanvas, seed: number, cx: number, cy: number, r: number, sway: number, base: RGBA, opts: { fruit?: RGBA; fruitGlow?: boolean; blossoms?: RGBA } = {}) {
  const R = rng(seed);
  const blobs: [number, number, number][] = [];
  const n = 7 + Math.floor(R() * 3);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + R() * 0.5;
    const d = r * (0.45 + R() * 0.25);
    blobs.push([cx + Math.cos(a) * d * 1.15, cy + Math.sin(a) * d * 0.8, r * (0.42 + R() * 0.18)]);
  }
  blobs.push([cx, cy, r * 0.6]);
  blobs.push([cx - r * 0.2, cy - r * 0.35, r * 0.5]);
  const dark = shade(base, 0.38), mid = base, light = shade(base, -0.22), hi = shade(base, -0.45);
  // pass 1: dark silhouette (gives depth on the underside)
  for (const [bx, by, br] of blobs) pc.disc(bx + sway * ((cy - by) / r + 1) * 0.5, by + 2, br, dark);
  // pass 2: lit clusters, each shaded by its own normal + global light
  for (const [bx, by, br] of blobs) {
    const sx = bx + sway * ((cy - by) / r + 1) * 0.5;
    for (let y = Math.floor(by - br); y <= by + br; y++)
      for (let x = Math.floor(sx - br); x <= sx + br; x++) {
        const dx = (x + 0.5 - sx) / br, dy = (y + 0.5 - by) / br;
        const d = dx * dx + dy * dy;
        if (d > 1) continue;
        const l = dx * 0.55 + dy * 0.8 + (y - (cy - r)) / (r * 2) * 0.6 - 0.3;
        let c = mid;
        if (l > 0.55) continue; // let dark pass show through at the bottom of each cluster
        if (l < -0.45) c = light;
        if (l < -0.85 && d > 0.2) c = hi;
        // leaf texture: small clumps from value noise (no regular grid patterns)
        const lv = noise2(x / 2.2, y / 1.8, seed);
        if (l > 0.15 && lv > 0.62) c = dark;
        else if (l > -0.25 && lv > 0.8) c = shade(mid, 0.18);
        if (l < -0.2 && lv < 0.18) c = hi;
        pc.px(x, y, c);
      }
  }
  if (opts.fruit) {
    const F = rng(seed * 7 + 1);
    for (let i = 0; i < 9; i++) {
      const a = F() * Math.PI * 2, d = F() * r * 0.85;
      const fx = Math.round(cx + Math.cos(a) * d * 1.1 + sway * 0.5), fy = Math.round(cy + Math.sin(a) * d * 0.75 + 2);
      if (!pc.get(fx, fy)) continue;
      pc.rect(fx, fy, 2, 2, opts.fruit);
      pc.px(fx, fy, shade(opts.fruit, opts.fruitGlow ? 0.7 : 0.5));
      if (opts.fruitGlow) { pc.px(fx - 1, fy, mix(pc.get(fx - 1, fy), hex('#fff2a0'), 0.5)); pc.px(fx + 2, fy + 1, mix(pc.get(fx + 2, fy + 1), hex('#fff2a0'), 0.4)); }
    }
  }
  if (opts.blossoms) {
    const F = rng(seed * 3 + 5);
    for (let i = 0; i < 16; i++) {
      const a = F() * Math.PI * 2, d = F() * r;
      const fx = Math.round(cx + Math.cos(a) * d * 1.1 + sway * 0.5), fy = Math.round(cy + Math.sin(a) * d * 0.75);
      if (pc.get(fx, fy)) pc.px(fx, fy, opts.blossoms);
    }
  }
}

function trunk(pc: PixelCanvas, x: number, top: number, bottom: number, w: number, col: RGBA, seed: number) {
  const R = rng(seed);
  for (let y = top; y <= bottom; y++) {
    const t = (y - top) / (bottom - top);
    const hw = w / 2 + (t > 0.8 ? (t - 0.8) * 10 : 0);
    for (let xx = Math.round(x - hw); xx <= Math.round(x + hw); xx++) {
      const rel = (xx - (x - hw)) / (hw * 2);
      let c = col;
      if (rel > 0.65) c = shade(col, 0.35);
      else if (rel < 0.25) c = shade(col, 0.2);
      if ((xx * 3 + y) % 7 === 0 && R() > 0.4) c = shade(col, 0.45);
      pc.px(xx, y, c);
    }
  }
  // roots
  pc.px(x - w / 2 - 2, bottom, shade(col, 0.3)); pc.px(x + w / 2 + 2, bottom, shade(col, 0.4));
}

export type TreeKind = 'oak' | 'apple' | 'blossom' | 'pine' | 'knowledge' | 'dead' | 'palm' | 'bigpalm' | 'birch' | 'willow';
export const TREE_SIZE: Record<TreeKind, [number, number]> = {
  oak: [52, 64], apple: [48, 58], blossom: [48, 58], pine: [32, 60], knowledge: [96, 104], dead: [40, 56], palm: [64, 84], bigpalm: [120, 170], birch: [40, 62], willow: [64, 66],
};

export function tree(kind: TreeKind, seed: number, frame: number): Img {
  const f = frame % 4;
  return cached(`t:${kind}:${seed}:${f}`, () => {
    const [w, h] = TREE_SIZE[kind];
    const pc = new PixelCanvas(w, h);
    const sway = [0, 1, 0, -1][f];
    const cx = w / 2;
    const R = rng(seed);
    switch (kind) {
      case 'oak': case 'apple': case 'blossom': {
        const tw = kind === 'oak' ? 6 : 5;
        trunk(pc, cx, h - 26, h - 2, tw, hex('#7a5034'), seed);
        // a branch peeking out
        pc.stroke(cx, h - 20, cx + 8, h - 28, 1.2, hex('#6a4430'));
        const base = kind === 'blossom' ? hex('#6aae52') : kind === 'apple' ? hex('#5a9e44') : mix(GRASS.base, hex('#3f8a46'), 0.3 + R() * 0.3);
        canopy(pc, seed, cx, h - 38, kind === 'oak' ? 22 : 19, sway, base, kind === 'apple' ? { fruit: hex('#d83a3a') } : kind === 'blossom' ? { blossoms: hex('#ffc8e0') } : {});
        break;
      }
      case 'birch': {
        // slim white trunk with dark marks, airy light-green crown
        for (let y = h - 34; y < h - 1; y++) {
          const x = cx + Math.round(Math.sin(y * 0.08) * 0.8);
          pc.px(x - 1, y, hex('#f2eee6')); pc.px(x, y, hex('#e2ddd2')); pc.px(x + 1, y, hex('#b8b2a8'));
          if ((y * 7) % 9 === 0) { pc.px(x - 1, y, hex('#3a3440')); pc.px(x, y, hex('#3a3440')); }
        }
        pc.stroke(cx, h - 26, cx - 6, h - 34, 0.6, hex('#d8d2c8'));
        canopy(pc, seed + 3, cx, h - 40, 15, sway, hex('#86c050'));
        break;
      }
      case 'willow': {
        trunk(pc, cx, h - 24, h - 2, 6, hex('#6a5038'), seed);
        const base = hex('#6aa84a');
        canopy(pc, seed + 5, cx, h - 40, 20, sway * 0.5, base);
        // drooping curtains of leaves that sway
        const R2 = rng(seed + 8);
        for (let i = 0; i < 26; i++) {
          const x0 = cx - 24 + i * 1.9 + (R2() - 0.5) * 2;
          const len = 14 + R2() * 14;
          const y0 = h - 46 + Math.abs(x0 - cx) * 0.35;
          for (let k = 0; k < len; k++) {
            const sx = x0 + sway * (k / len) * 2 + Math.sin(k * 0.3 + i) * 0.4;
            pc.px(sx, y0 + k, k > len - 3 ? shade(base, -0.25) : (i % 3 === 0 ? shade(base, 0.25) : base));
          }
        }
        break;
      }
      case 'pine': {
        trunk(pc, cx, h - 14, h - 2, 4, hex('#6a4430'), seed);
        const g = hex('#3f7a4a');
        for (let i = 0; i < 5; i++) {
          const ty = 4 + i * 9, hw = 5 + i * 2.6;
          const s = sway * (1 - i / 5);
          pc.poly([[cx + s, ty], [cx + hw + s * 0.5, ty + 13], [cx - hw + s * 0.5, ty + 13]], i % 2 ? g : shade(g, 0.1));
          pc.poly([[cx + s, ty], [cx + hw + s * 0.5, ty + 13], [cx + 1 + s, ty + 13]], shade(g, 0.35));
          pc.hline(cx - hw + 2, cx - 1, ty + 12, shade(g, 0.3));
        }
        break;
      }
      case 'dead': {
        trunk(pc, cx, 18, h - 2, 5, hex('#8a7a6a'), seed);
        const c = hex('#8a7a6a');
        pc.stroke(cx, 26, cx - 12 + sway * 0.3, 14, 1.4, c); pc.stroke(cx - 12, 14, cx - 15, 8, 0.8, c);
        pc.stroke(cx, 22, cx + 12 + sway * 0.3, 10, 1.4, c); pc.stroke(cx + 12, 10, cx + 16, 9, 0.8, c);
        pc.stroke(cx, 20, cx + 2, 6, 1.2, c);
        break;
      }
      case 'knowledge': {
        // gnarled trunk with twisting roots
        const tc = hex('#5a3a4a');
        for (let i = 0; i < 3; i++) pc.stroke(cx - 4 + i * 4, h - 2, cx - 2 + i * 2 + Math.sin(i) * 3, h - 44, 3.2, i === 2 ? shade(tc, 0.3) : tc);
        for (const [rx, ry] of [[-18, 0], [-10, 2], [12, 1], [20, -1]]) pc.stroke(cx, h - 8, cx + rx, h - 2 + ry, 1.6, shade(tc, 0.15));
        pc.stroke(cx - 2, h - 40, cx - 22, h - 58, 2, tc);
        pc.stroke(cx + 2, h - 42, cx + 24, h - 60, 2, tc);
        const base = hex('#3f8a6a');
        canopy(pc, seed, cx - 16, h - 66, 24, sway, base);
        canopy(pc, seed + 9, cx + 18, h - 64, 24, sway, shade(base, 0.08));
        canopy(pc, seed + 4, cx, h - 76, 28, sway, base, { fruit: hex('#e8b030'), fruitGlow: true });
        canopy(pc, seed + 11, cx - 18, h - 60, 12, sway, shade(base, 0.05), { fruit: hex('#e8b030'), fruitGlow: true });
        canopy(pc, seed + 12, cx + 18, h - 58, 12, sway, shade(base, 0.05), { fruit: hex('#e8b030'), fruitGlow: true });
        break;
      }
      case 'palm': case 'bigpalm': {
        const S = kind === 'bigpalm' ? 1.9 : 1;
        const tc = hex('#9a7048');
        // curved, ringed trunk
        let px = cx - 10 * S, py = h - 2;
        const segs = Math.round(26 * S);
        for (let i = 0; i < segs; i++) {
          const nx = cx - 10 * S + Math.pow(i / segs, 1.6) * 18 * S + sway * (i / segs) * 1.5, ny = h - 2 - i * 2.6;
          const r = (2.6 - (i / segs) * 1.0) * (S > 1 ? 1.5 : 1);
          pc.stroke(px, py, nx, ny, r, tc);
          if (i % 3 === 0) pc.stroke(nx - r, ny, nx + r, ny + 1, 0.5, shade(tc, 0.35));
          pc.px(nx + r * 0.6, ny, shade(tc, 0.25));
          px = nx; py = ny;
        }
        const top: [number, number] = [px, py];
        // fronds
        const leaf = hex('#4a9a3a');
        const fr = [[-1, 0.2], [-0.7, -0.5], [-0.2, -0.8], [0.3, -0.7], [0.8, -0.3], [1, 0.25], [0.5, 0.6], [-0.5, 0.6]];
        fr.forEach(([dx, dy], i) => {
          const len = (22 + (i % 3) * 3) * S;
          const s = sway * 1.5 * (i % 2 ? 1 : 0.6) * S;
          let lx = top[0], ly = top[1];
          for (let k = 1; k <= 12; k++) {
            const t = k / 12;
            const nx = top[0] + dx * len * t + s * t, ny = top[1] + dy * len * t + t * t * 10 * S;
            pc.stroke(lx, ly, nx, ny, 1.2 * S * (1 - t * 0.6), shade(leaf, i % 2 ? 0.15 : 0));
            // leaflets
            if (k % 2 === 0) { pc.px(nx, ny + 2, shade(leaf, 0.3)); pc.px(nx + 1, ny + 1, leaf); }
            if (S > 1) { pc.stroke(nx, ny, nx - dy * 4 * (1 - t), ny + 3 + dx * 2, 0.6, shade(leaf, 0.25)); pc.stroke(nx, ny, nx + dy * 3 * (1 - t), ny + 4, 0.6, shade(leaf, -0.15)); }
            lx = nx; ly = ny;
          }
        });
        pc.disc(top[0] - 2 * S, top[1] + 3 * S, 2 * S, hex('#6a4a2a')); pc.disc(top[0] + 2 * S, top[1] + 4 * S, 2 * S, hex('#5a3a22')); pc.disc(top[0], top[1] + 5 * S, 2 * S, hex('#7a5a32'));
        break;
      }
    }
    pc.outline(0.8);
    return pc;
  });
}

export type PropKind = 'bush' | 'berrybush' | 'rock' | 'smallrock' | 'theRock' | 'log' | 'stump' | 'stick' | 'mushrooms' | 'sign' | 'reeds' | 'lily' | 'puddle' | 'flowerbed' | 'burningbush' | 'boulder' | 'nest' | 'hole' | 'chair' | 'mug' | 'lever' | 'stagedoor';

export function prop(kind: PropKind, seed = 1, frame = 0): Img {
  const f = frame % 4;
  return cached(`pr:${kind}:${seed}:${['burningbush', 'reeds', 'flowerbed', 'theRock'].includes(kind) ? f : 0}`, () => {
    let pc: PixelCanvas;
    const R = rng(seed);
    switch (kind) {
      case 'bush': case 'berrybush': {
        pc = new PixelCanvas(26, 18);
        canopy(pc, seed, 13, 10, 9, 0, mix(GRASS.base, hex('#2f7a3a'), 0.4 + R() * 0.2), kind === 'berrybush' ? { fruit: hex('#5a3ab8') } : {});
        break;
      }
      case 'flowerbed': {
        pc = new PixelCanvas(20, 12);
        const cols = ['#ff7a9a', '#ffe060', '#ffffff', '#b88aff', '#ff9a4a'].map((c) => hex(c));
        for (let i = 0; i < 9; i++) {
          const x = 2 + R() * 16, y = 4 + R() * 7;
          const s = f % 2 === 0 ? 0 : (i % 2 ? 1 : -1) * 0.5;
          pc.stroke(x, y + 3, x + s, y, 0.5, GRASS.deep);
          const c = cols[Math.floor(R() * cols.length)];
          pc.px(x + s - 1, y, c); pc.px(x + s + 1, y, c); pc.px(x + s, y - 1, c); pc.px(x + s, y + 1, c); pc.px(x + s, y, hex('#fff2a0'));
        }
        return pc;
      }
      case 'rock': pc = new PixelCanvas(22, 16); drawRockShape(pc, 11, 9, 9, 6); break;
      case 'boulder': pc = new PixelCanvas(34, 26); drawRockShape(pc, 17, 14, 15, 10); break;
      case 'smallrock': pc = new PixelCanvas(10, 8); drawRockShape(pc, 5, 4.5, 4, 3); break;
      case 'theRock': {
        // The Rock: conspicuously obvious. Gets a little sparkle so nobody misses it.
        pc = new PixelCanvas(34, 28);
        drawRockShape(pc, 17, 16, 14, 10.5);
        // a satisfied little patch of moss on top, like a hat
        for (let i = 0; i < 9; i++) pc.px(12 + i, 7 + Math.round(Math.sin(i * 0.9)), i % 2 ? hex('#7fbf58') : hex('#5a9a48'));
        pc.outline(0.8);
        const sp = [[24, 8], [9, 12], [20, 5]][f % 3];
        if (f !== 3) { pc.px(sp[0], sp[1], hex('#ffffff')); pc.px(sp[0] - 1, sp[1], hex('#fff2b8')); pc.px(sp[0] + 1, sp[1], hex('#fff2b8')); pc.px(sp[0], sp[1] - 1, hex('#fff2b8')); pc.px(sp[0], sp[1] + 1, hex('#fff2b8')); }
        return pc;
      }
      case 'log': {
        pc = new PixelCanvas(30, 12);
        pc.rect(3, 3, 24, 7, hex('#7a5034'));
        pc.hline(3, 26, 3, hex('#9a6a44')); pc.hline(3, 26, 9, hex('#5a3824'));
        for (let x = 6; x < 25; x += 5) pc.px(x, 6, hex('#5a3824'));
        pc.ellipse(27, 6.5, 3, 4, hex('#c8a070')); pc.px(27, 6, hex('#9a7048'));
        pc.px(10, 2, GRASS.light); pc.px(11, 2, GRASS.base);
        break;
      }
      case 'stump': {
        pc = new PixelCanvas(16, 12);
        pc.rect(3, 4, 10, 7, hex('#7a5034')); pc.rect(10, 4, 3, 7, hex('#5a3824'));
        pc.ellipse(8, 4, 5, 2, hex('#c8a070')); pc.px(8, 4, hex('#9a7048'));
        break;
      }
      case 'stick': {
        pc = new PixelCanvas(14, 6);
        pc.stroke(1, 4, 12, 2, 0.6, hex('#8a6040')); pc.px(7, 2, hex('#8a6040')); pc.px(6, 1, hex('#6a8a3a'));
        break;
      }
      case 'mushrooms': {
        pc = new PixelCanvas(14, 10);
        for (const [x, y, s] of [[3, 6, 2.5], [8, 7, 3], [11, 5, 2]] as [number, number, number][]) {
          pc.rect(x, y, 1, 3, hex('#f0e6d0'));
          pc.ellipse(x + 0.5, y, s, s * 0.7, hex('#d84a3a'), 0.2); pc.px(x - 1, y - 1, hex('#ffffff')); pc.px(x + 1, y, hex('#ffffff'));
        }
        break;
      }
      case 'sign': {
        pc = new PixelCanvas(22, 22);
        pc.rect(10, 10, 2, 11, hex('#6a4430'));
        pc.rect(2, 3, 18, 10, hex('#b88a5a')); pc.hline(2, 19, 3, hex('#d8aa7a')); pc.hline(2, 19, 12, hex('#7a5034'));
        for (let x = 4; x < 18; x += 3) pc.hline(x, x + 1, 6, hex('#5a3420'));
        for (let x = 5; x < 16; x += 3) pc.hline(x, x + 1, 9, hex('#5a3420'));
        break;
      }
      case 'reeds': {
        pc = new PixelCanvas(14, 18);
        for (let i = 0; i < 6; i++) {
          const x = 2 + i * 2, s = [0, 1, 0, -1][(f + i) % 4] * 0.6;
          pc.stroke(x, 17, x + s, 5 + (i % 3) * 2, 0.5, i % 2 ? GRASS.dark : GRASS.base);
          if (i % 2 === 0) pc.rect(Math.round(x + s), 4 + (i % 3) * 2, 1, 3, hex('#7a5034'));
        }
        return pc;
      }
      case 'lily': {
        pc = new PixelCanvas(10, 6);
        pc.ellipse(5, 3, 4, 2.4, hex('#4aa04a'), 0.2); pc.px(6, 2, hex('#8ad06a')); pc.px(5, 3, hex('#2f6a34'));
        if (seed % 3 === 0) { pc.px(3, 2, hex('#ffc0e0')); pc.px(3, 1, hex('#ffffff')); }
        return pc;
      }
      case 'puddle': {
        pc = new PixelCanvas(26, 12);
        pc.ellipse(13, 6, 12, 5, hex('#5a9ad0'));
        pc.ellipse(13, 5, 10, 3.5, hex('#8ac8f0'));
        pc.hline(8, 12, 4, hex('#d8f0ff'));
        return pc;
      }
      case 'burningbush': {
        pc = new PixelCanvas(24, 30);
        canopy(pc, 77, 12, 22, 8, 0, hex('#3f7a3a'));
        const flame = [hex('#fff2a0'), hex('#ffc040'), hex('#ff7a2a'), hex('#d83a2a')];
        for (let i = 0; i < 7; i++) {
          const x = 5 + i * 2.3, hgt = 8 + ((i * 5 + f * 3) % 7);
          for (let k = 0; k < 4; k++) pc.ellipse(x + Math.sin(f + i) * 0.8, 20 - hgt * (0.25 + k * 0.18), 2.2 - k * 0.4, hgt * (0.35 - k * 0.06), flame[3 - k]);
        }
        break;
      }
      case 'nest': {
        pc = new PixelCanvas(14, 7);
        pc.ellipse(7, 4, 6, 2.5, hex('#8a6a3a')); pc.hline(2, 12, 3, hex('#a8804a'));
        pc.ellipse(5, 2.5, 1.5, 1.2, hex('#c8e8f8')); pc.ellipse(8, 2.5, 1.5, 1.2, hex('#c8e8f8'));
        break;
      }
      case 'hole': {
        pc = new PixelCanvas(14, 8);
        pc.ellipse(7, 4, 6, 3, hex('#3a2418')); pc.ellipse(7, 4.5, 4.5, 2, hex('#1a0c08'));
        return pc;
      }
      case 'chair': {
        // beach deck chair, side view facing right
        pc = new PixelCanvas(30, 26);
        const wood = hex('#9a6a3a'), cloth = hex('#d84a3a'), cl2 = hex('#f4e8d8');
        pc.stroke(4, 25, 14, 12, 0.8, wood); pc.stroke(20, 25, 10, 14, 0.8, wood);
        pc.stroke(2, 6, 12, 18, 0.8, wood); pc.stroke(12, 18, 27, 18, 0.8, wood);
        for (let i = 0; i < 6; i++) { const t = i / 6; pc.stroke(3 + t * 9, 7 + t * 11, 3 + (t + 1 / 6) * 9, 7 + (t + 1 / 6) * 11, 1.6, i % 2 ? cloth : cl2); }
        for (let i = 0; i < 6; i++) pc.stroke(12 + i * 2.5, 17, 14.5 + i * 2.5, 17, 1.4, i % 2 ? cloth : cl2);
        break;
      }
      case 'mug': {
        pc = new PixelCanvas(8, 8);
        pc.rect(1, 1, 5, 6, hex('#fbf6ee')); pc.rect(6, 2, 1, 1, hex('#fbf6ee')); pc.rect(7, 3, 1, 2, hex('#fbf6ee')); pc.px(6, 5, hex('#fbf6ee'));
        pc.rect(2, 3, 3, 2, hex('#d84a3a')); pc.hline(1, 5, 1, hex('#6a4430'));
        break;
      }
      case 'stagedoor': {
        pc = new PixelCanvas(24, 40);
        const fr = hex('#5a3420'), dr = hex('#8a5230'), drD = hex('#6a3e24');
        pc.rect(1, 2, 22, 38, fr); pc.rect(3, 4, 18, 36, dr);
        pc.rect(5, 7, 14, 12, drD); pc.rect(5, 22, 14, 15, drD);
        pc.disc(18, 24, 1.3, hex('#e0b04a'));
        pc.rect(6, 0, 12, 5, hex('#e0b04a')); pc.hline(7, 16, 2, hex('#7a5420'));
        // a little gold star
        pc.px(12, 12, hex('#ffe060')); pc.px(11, 13, hex('#ffe060')); pc.px(13, 13, hex('#ffe060')); pc.px(12, 14, hex('#ffe060')); pc.px(12, 13, hex('#fff6c0'));
        break;
      }
      case 'lever': {
        pc = new PixelCanvas(12, 16);
        pc.rect(2, 12, 8, 4, hex('#4a4a5a'));
        pc.stroke(6, 13, 6 + (seed ? 4 : -4), 3, 0.8, hex('#9a9aaa'));
        pc.disc(6 + (seed ? 4 : -4), 3, 1.8, hex('#d84a3a'));
        break;
      }
      default: pc = new PixelCanvas(4, 4);
    }
    pc.outline(0.8);
    return pc;
  });
}

/** Small swaying grass tuft or flower, 4 frames. */
export function tuft(kind: number, frame: number): Img {
  const f = frame % 4;
  return cached(`tu:${kind}:${f}`, () => {
    const pc = new PixelCanvas(7, 7);
    const s = [0, 0.5, 0, -0.5][f];
    if (kind < 3) {
      const c = [GRASS.light, GRASS.dark, GRASS.dry][kind];
      pc.stroke(1, 6, 0.5 + s * 2, 1, 0.4, c);
      pc.stroke(3, 6, 3 + s * 2.4, 0, 0.4, shade(c, -0.1));
      pc.stroke(5, 6, 5.5 + s * 2, 2, 0.4, c);
    } else {
      const col = [hex('#ffffff'), hex('#ffe060'), hex('#ff8ab0'), hex('#a88aff'), hex('#ff6a4a')][kind - 3] ?? hex('#ffffff');
      pc.stroke(3, 6, 3 + s * 2, 2, 0.4, GRASS.deep);
      const x = Math.round(3 + s * 2);
      pc.px(x - 1, 2, col); pc.px(x + 1, 2, col); pc.px(x, 1, col); pc.px(x, 3, col); pc.px(x, 2, hex('#fff2a0'));
    }
    return pc;
  });
}

/** Paint the base grass for a region into a PixelCanvas with natural tonal variation. */
export function paintGrass(pc: PixelCanvas, seed: number) {
  for (let y = 0; y < pc.h; y++)
    for (let x = 0; x < pc.w; x++) {
      const n = fbm(x / 60, y / 60, seed, 3);
      const n2 = fbm(x / 9, y / 9, seed + 5, 2);
      const v = n * 0.75 + n2 * 0.25 + (dither(x, y) - 0.5) * 0.08;
      let c = GRASS.base;
      if (v > 0.62) c = GRASS.light;
      else if (v < 0.36) c = GRASS.dark;
      if (v < 0.27) c = GRASS.deep;
      pc.data[y * pc.w + x] = c;
    }
  // grass blade speckles
  const R = rng(seed);
  for (let i = 0; i < pc.w * pc.h * 0.012; i++) {
    const x = Math.floor(R() * pc.w), y = Math.floor(R() * pc.h);
    const c = pc.get(x, y);
    pc.px(x, y, shade(c, R() > 0.5 ? 0.18 : -0.15));
    pc.px(x, y - 1, shade(c, -0.12));
  }
}
