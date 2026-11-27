// Terrain painting v2: structured grass, edged paths, cliffs with strata,
// ground decals. Replaces the noisy per-pixel grass of the alpha.
import { PixelCanvas, hex, mix, RGBA, fbm, noise2, rng, dither } from '../engine/gfx';

export const PAL = {
  g0: hex('#3a6b3e'), // deepest shade
  g1: hex('#4b8443'),
  g2: hex('#5f9c48'),
  g3: hex('#78b250'),
  g4: hex('#96c95c'), // sunlit
  g5: hex('#b4dc72'),
  dirt0: hex('#7c5a3a'), dirt1: hex('#a07a4e'), dirt2: hex('#c29a62'), dirt3: hex('#dcbb80'),
  rock0: hex('#4e4658'), rock1: hex('#6c6478'), rock2: hex('#8c8496'), rock3: hex('#aea6b6'),
  cliff0: hex('#5a4038'), cliff1: hex('#7a5844'), cliff2: hex('#9a7454'), cliff3: hex('#b89268'),
};

/** Grass with large soft light/shade regions and hand-placed-looking blade clusters. */
export function paintGrass(pc: PixelCanvas, seed: number) {
  const { g1, g2, g3, g4 } = PAL;
  const W = pc.w, H = pc.h;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      // low-frequency field: broad sunny and shaded areas
      const n = fbm(x / 170, y / 140, seed, 2) * 0.85 + fbm(x / 40, y / 36, seed + 9, 2) * 0.15;
      const d = (dither(x, y) - 0.5) * 0.03; // only softens band edges
      const v = n + d;
      pc.data[y * W + x] = v > 0.68 ? g4 : v > 0.44 ? g3 : v > 0.3 ? g2 : g1;
    }
  // blade clusters: small "v"/"w" strokes, darker on light ground and lighter on dark ground
  const R = rng(seed * 3 + 1);
  const n = Math.floor(W * H * 0.0065);
  for (let i = 0; i < n; i++) {
    const x = Math.floor(R() * W), y = Math.floor(R() * H);
    const base = pc.get(x, y);
    const dens = noise2(x / 18, y / 18, seed + 4);
    if (dens < 0.35) continue;
    const dark = base === g4 ? g3 : base === g3 ? g2 : base === g2 ? g1 : PAL.g0;
    const lite = base === g1 ? g2 : base === g2 ? g3 : base === g3 ? g4 : PAL.g5;
    const kind = R();
    if (kind < 0.55) { // "v" blade pair with a lit tip
      pc.px(x, y, dark); pc.px(x + 2, y, dark); pc.px(x + 1, y + 1, dark);
      pc.px(x, y - 1, lite);
    } else if (kind < 0.85) { // single tall blade
      pc.px(x, y, dark); pc.px(x, y + 1, dark); pc.px(x + 1, y - 1, lite);
    } else { // clover dot cluster
      pc.px(x, y, lite); pc.px(x + 1, y, lite); pc.px(x, y + 1, dark);
    }
  }
}

/** A dirt path with a darker rim, pebbles and grass blades overhanging the edge. */
export function paintPath(pc: PixelCanvas, pts: [number, number][], width: number, seed: number, mask?: Uint8Array) {
  const W = pc.w;
  const field = new Float32Array(pc.w * pc.h).fill(9);
  let minX = W, minY = pc.h, maxX = 0, maxY = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
    const len = Math.hypot(x1 - x0, y1 - y0);
    for (let s = 0; s <= len; s += 1) {
      const t = s / len;
      const cx = x0 + (x1 - x0) * t, cy = y0 + (y1 - y0) * t;
      const wv = width * (0.85 + fbm(cx / 40, cy / 40, seed, 2) * 0.35);
      const r = Math.ceil(wv + 3);
      for (let y = Math.floor(cy - r); y <= cy + r; y++)
        for (let x = Math.floor(cx - r); x <= cx + r; x++) {
          if (x < 0 || y < 0 || x >= W || y >= pc.h) continue;
          const d = Math.hypot(x - cx, (y - cy) * 1.1) / wv;
          const i2 = y * W + x;
          if (d < field[i2]) field[i2] = d;
          minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
        }
    }
  }
  const R = rng(seed + 77);
  for (let y = minY; y <= maxY; y++)
    for (let x = minX; x <= maxX; x++) {
      const i = y * W + x;
      const d = field[i] + (noise2(x / 3, y / 3, seed) - 0.5) * 0.18;
      if (d > 1.06) continue;
      if (mask) mask[i] = 1;
      let c: RGBA;
      if (d > 0.9) c = PAL.dirt0; // rim / shadow under the grass lip
      else {
        const n = noise2(x / 4, y / 3, seed + 2);
        c = n > 0.68 ? PAL.dirt3 : n < 0.3 ? PAL.dirt1 : PAL.dirt2;
        if (d > 0.78) c = PAL.dirt1;
      }
      pc.data[i] = c;
    }
  // pebbles
  for (let i = 0; i < (maxX - minX) * (maxY - minY) * 0.004; i++) {
    const x = minX + Math.floor(R() * (maxX - minX)), y = minY + Math.floor(R() * (maxY - minY));
    if (field[y * W + x] > 0.7) continue;
    pc.px(x, y, PAL.rock2); pc.px(x + 1, y, PAL.rock1); pc.px(x, y - 1, PAL.rock3);
  }
  // grass blades overhanging the top edge of the path
  for (let y = minY; y <= maxY; y++)
    for (let x = minX; x <= maxX; x++) {
      const i = y * W + x;
      if (field[i] > 1.06 && field[i] < 1.3 && R() < 0.28) {
        const below = y + 1 < pc.h ? field[i + W] : 9;
        if (below <= 1.06) { pc.px(x, y + 1, PAL.g2); if (R() < 0.5) pc.px(x, y + 2, PAL.g1); }
      }
    }
}

/**
 * A plateau whose southern edge is a cliff. `edge(x)` is the y of the plateau lip.
 * Cliff face is drawn from the lip down `height` px; blocked in `walk` except ramps.
 */
export function paintCliff(pc: PixelCanvas, walk: Uint8Array, edge: (x: number) => number, x0: number, x1: number, height: number, ramps: [number, number][], seed: number) {
  const W = pc.w;
  const inRamp = (x: number) => ramps.some(([a, b]) => x >= a && x <= b);
  for (let x = Math.max(0, x0); x <= Math.min(W - 1, x1); x++) {
    const top = Math.round(edge(x));
    const ramp = inRamp(x);
    const rampT = ramps.reduce((m, [a, b]) => (x >= a && x <= b ? Math.min(x - a, b - x) / ((b - a) / 2) : m), 0);
    for (let y = top; y < top + height; y++) {
      if (y < 0 || y >= pc.h) continue;
      const i = y * W + x;
      const k = (y - top) / height;
      if (ramp) {
        // a worn earthen slope with steps
        const step = Math.floor((y - top) / 4) % 2;
        let c = step ? PAL.dirt1 : PAL.dirt2;
        if (rampT < 0.25) c = PAL.cliff1;
        if ((y - top) % 4 === 0) c = PAL.dirt0;
        pc.data[i] = c;
        continue;
      }
      walk[i] = 1;
      // strata bands with noise
      const band = Math.sin((y - top) * 0.55 + noise2(x / 9, y / 5, seed) * 3);
      let c = band > 0.4 ? PAL.cliff2 : band < -0.5 ? PAL.cliff0 : PAL.cliff1;
      if (k < 0.12) c = PAL.cliff3; // lit top of the face
      if (noise2(x / 2, y / 6, seed + 3) > 0.82) c = PAL.cliff0; // cracks
      if (k > 0.85) c = mix(c, PAL.cliff0, 0.5);
      // vertical shading per column ridge
      if (noise2(x / 5, 1, seed + 5) > 0.66 && k > 0.1) c = mix(c, PAL.cliff3, 0.35);
      pc.data[i] = c;
    }
    // grass lip overhang with tufts
    for (let y = top - 2; y < top + 1; y++) if (y >= 0 && !ramp) pc.data[y * W + x] = y === top ? PAL.g1 : PAL.g3;
    if (!ramp && noise2(x / 3, 7, seed) > 0.55) { pc.px(x, top + 1, PAL.g2); if (noise2(x / 2, 9, seed) > 0.6) pc.px(x, top + 2, PAL.g1); }
    // block a thin line along the lip so nobody walks off the plateau edge
    if (!ramp) for (let y = top - 3; y < top; y++) if (y >= 0) walk[y * W + x] = 1;
    // cast shadow on the grass below the cliff
    for (let y = top + height; y < top + height + 7; y++) {
      if (y < 0 || y >= pc.h) continue;
      const i = y * W + x;
      if (ramp) continue;
      const a = 1 - (y - (top + height)) / 7;
      if (dither(x, y) < a * 0.9) pc.data[i] = darker(pc.data[i]);
    }
  }
}

function darker(c: RGBA): RGBA {
  const order = [PAL.g5, PAL.g4, PAL.g3, PAL.g2, PAL.g1, PAL.g0];
  const i = order.indexOf(c);
  if (i >= 0) return order[Math.min(order.length - 1, i + 1)];
  return mix(c, PAL.g0, 0.4);
}

/** Scatter of small ground details: fallen leaves, petals, stones, clover. */
export function decal(pc: PixelCanvas, kind: 'leaves' | 'petals' | 'stones' | 'flowers' | 'clover', cx: number, cy: number, r: number, n: number, seed: number) {
  const R = rng(seed);
  for (let i = 0; i < n; i++) {
    const a = R() * Math.PI * 2, d = Math.sqrt(R()) * r;
    const x = Math.round(cx + Math.cos(a) * d), y = Math.round(cy + Math.sin(a) * d * 0.7);
    switch (kind) {
      case 'leaves': pc.px(x, y, [hex('#c8a040'), hex('#a8702c'), hex('#8aa040')][i % 3]); if (R() < 0.5) pc.px(x + 1, y, hex('#a8702c')); break;
      case 'petals': pc.px(x, y, [hex('#ffd0e4'), hex('#ffb0cc'), hex('#ffffff')][i % 3]); break;
      case 'stones': pc.px(x, y, PAL.rock2); pc.px(x + 1, y, PAL.rock1); pc.px(x, y - 1, PAL.rock3); break;
      case 'clover': pc.px(x, y, PAL.g4); pc.px(x + 1, y, PAL.g5); pc.px(x, y + 1, PAL.g3); break;
      case 'flowers': {
        // small clumps of the same colour read as flowers rather than noise
        if (i % 4) break;
        const c = [hex('#ffffff'), hex('#ffe060'), hex('#ff9ac0'), hex('#c8a0ff'), hex('#ff7a5a')][Math.floor(R() * 5)];
        for (let k = 0; k < 3 + Math.floor(R() * 3); k++) {
          const fx = x + Math.round((R() - 0.5) * 6), fy = y + Math.round((R() - 0.5) * 4);
          pc.px(fx, fy + 1, PAL.g1); pc.px(fx, fy, c); pc.px(fx + 1, fy, c); pc.px(fx, fy - 1, c);
          pc.px(fx, fy, c === hex('#ffe060') ? hex('#ff9a30') : hex('#ffe060'));
        }
        break;
      }
    }
  }
}
