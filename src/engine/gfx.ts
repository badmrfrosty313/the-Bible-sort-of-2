// Low-level pixel drawing. All art in the game is authored through PixelCanvas,
// a tiny software rasteriser over a Uint32 buffer, then uploaded to a canvas.

export type RGBA = number; // 0xAABBGGRR (little-endian ImageData order)

export function hex(h: string, a = 255): RGBA {
  let s = h.replace('#', '');
  if (s.length === 3) s = s.split('').map((c) => c + c).join('');
  const r = parseInt(s.slice(0, 2), 16);
  const g = parseInt(s.slice(2, 4), 16);
  const b = parseInt(s.slice(4, 6), 16);
  return ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
}
export function rgba(r: number, g: number, b: number, a = 255): RGBA {
  return ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
}
export function chan(c: RGBA): [number, number, number, number] {
  return [c & 255, (c >>> 8) & 255, (c >>> 16) & 255, (c >>> 24) & 255];
}
export function mix(a: RGBA, b: RGBA, t: number): RGBA {
  const A = chan(a), B = chan(b);
  return rgba(
    Math.round(A[0] + (B[0] - A[0]) * t),
    Math.round(A[1] + (B[1] - A[1]) * t),
    Math.round(A[2] + (B[2] - A[2]) * t),
    Math.round(A[3] + (B[3] - A[3]) * t),
  );
}
/** Hue-shifted shading: shadows drift toward cool purple, highlights toward warm yellow. */
export function shade(c: RGBA, amt: number): RGBA {
  if (amt < 0) return lighten(c, -amt);
  return mix(c, hex('#2a1b3d', (c >>> 24) & 255), Math.min(1, amt));
}
/** Lighten toward warm sunlight. */
export function lighten(c: RGBA, amt: number): RGBA {
  return mix(c, hex('#fff4c8', (c >>> 24) & 255), Math.min(1, amt));
}
export function toCss(c: RGBA): string {
  const [r, g, b, a] = chan(c);
  return `rgba(${r},${g},${b},${(a / 255).toFixed(3)})`;
}

export class PixelCanvas {
  w: number;
  h: number;
  data: Uint32Array;
  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.data = new Uint32Array(w * h);
  }
  clone(): PixelCanvas {
    const p = new PixelCanvas(this.w, this.h);
    p.data.set(this.data);
    return p;
  }
  get(x: number, y: number): RGBA {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return 0;
    return this.data[y * this.w + x];
  }
  px(x: number, y: number, c: RGBA) {
    x = Math.floor(x); y = Math.floor(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const a = c >>> 24;
    if (a === 0) return;
    if (a === 255) this.data[y * this.w + x] = c;
    else {
      const d = this.data[y * this.w + x];
      if ((d >>> 24) === 0) this.data[y * this.w + x] = c;
      else this.data[y * this.w + x] = mix(d, c | 0xff000000, a / 255) | 0xff000000;
    }
  }
  erase(x: number, y: number) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.data[(y | 0) * this.w + (x | 0)] = 0;
  }
  rect(x: number, y: number, w: number, h: number, c: RGBA) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, c);
  }
  hline(x0: number, x1: number, y: number, c: RGBA) {
    if (x1 < x0) [x0, x1] = [x1, x0];
    for (let x = Math.round(x0); x <= Math.round(x1); x++) this.px(x, y, c);
  }
  /** Filled ellipse with optional volumetric shading (light from upper-left). */
  ellipse(cx: number, cy: number, rx: number, ry: number, c: RGBA, shadeAmt = 0, hi = 0) {
    const x0 = Math.floor(cx - rx - 1), x1 = Math.ceil(cx + rx + 1);
    const y0 = Math.floor(cy - ry - 1), y1 = Math.ceil(cy + ry + 1);
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
        const d = dx * dx + dy * dy;
        if (d <= 1) {
          let col = c;
          if (shadeAmt) {
            const l = dx * 0.6 + dy * 0.8;
            if (l > 0.45) col = shade(c, shadeAmt);
            else if (hi && l < -0.55 && d > 0.15) col = lighten(c, hi);
          }
          this.px(x, y, col);
        }
      }
  }
  circle(cx: number, cy: number, r: number, c: RGBA) {
    this.ellipse(cx, cy, r, r, c);
  }
  /** Thick line made of stamped discs (good for limbs). */
  stroke(x0: number, y0: number, x1: number, y1: number, r: number, c: RGBA) {
    const len = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.max(1, Math.ceil(len * 2));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
      if (r <= 0.6) this.px(x, y, c);
      else this.disc(x, y, r, c);
    }
  }
  disc(cx: number, cy: number, r: number, c: RGBA) {
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++)
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
        if (dx * dx + dy * dy <= r * r) this.px(x, y, c);
      }
  }
  line(x0: number, y0: number, x1: number, y1: number, c: RGBA) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.px(x0, y0, c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }
  /** Filled polygon (even-odd scanline). */
  poly(pts: [number, number][], c: RGBA) {
    let minY = Infinity, maxY = -Infinity;
    for (const p of pts) { minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); }
    for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
      const yc = y + 0.5;
      const xs: number[] = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        if ((a[1] <= yc && b[1] > yc) || (b[1] <= yc && a[1] > yc)) {
          xs.push(a[0] + ((yc - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
        }
      }
      xs.sort((p, q) => p - q);
      for (let i = 0; i + 1 < xs.length; i += 2)
        for (let x = Math.round(xs[i]); x < Math.round(xs[i + 1]); x++) this.px(x, y, c);
    }
  }
  blit(src: PixelCanvas, dx: number, dy: number, flip = false) {
    for (let y = 0; y < src.h; y++)
      for (let x = 0; x < src.w; x++) {
        const c = src.data[y * src.w + (flip ? src.w - 1 - x : x)];
        if (c >>> 24) this.px(dx + x, dy + y, c);
      }
  }
  /** Replace every opaque pixel by a tint, keeping alpha (for silhouettes/flash). */
  tinted(c: RGBA): PixelCanvas {
    const p = this.clone();
    for (let i = 0; i < p.data.length; i++) if (p.data[i] >>> 24) p.data[i] = c;
    return p;
  }
  /**
   * Selective outline: transparent pixels that touch the sprite become a dark,
   * hue-aware version of the neighbouring colour. Gives a hand-inked look.
   */
  outline(strength = 0.72, diag = false, fixed?: RGBA) {
    const out = this.data.slice();
    const W = this.w, H = this.h;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        if (this.data[y * W + x] >>> 24) continue;
        let n: RGBA = 0;
        const nb = diag
          ? [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]
          : [[1, 0], [-1, 0], [0, 1], [0, -1]];
        for (const [ox, oy] of nb) {
          const xx = x + ox, yy = y + oy;
          if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
          const c = this.data[yy * W + xx];
          if (c >>> 24 > 200) { n = c; break; }
        }
        if (n) out[y * W + x] = fixed ?? (mix(n, hex('#1a0f22'), strength) | 0xff000000);
      }
    this.data = out;
    return this;
  }
  /** Darken interior pixels whose neighbour is a different "ink group" — subtle inner lines. */
  toCanvas(): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = this.w;
    c.height = this.h;
    const ctx = c.getContext('2d')!;
    const img = ctx.createImageData(this.w, this.h);
    new Uint32Array(img.data.buffer).set(this.data);
    ctx.putImageData(img, 0, 0);
    return c;
  }
}

/** Deterministic PRNG so procedural art is identical every boot. */
export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

/** 2D value noise, deterministic. */
export function noise2(x: number, y: number, seed = 0): number {
  const h = (ix: number, iy: number) => {
    let n = ix * 374761393 + iy * 668265263 + seed * 982451653;
    n = (n ^ (n >>> 13)) * 1274126177;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  };
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = h(ix, iy), b = h(ix + 1, iy), c = h(ix, iy + 1), d = h(ix + 1, iy + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
export function fbm(x: number, y: number, seed = 0, oct = 3) {
  let v = 0, amp = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { v += noise2(x * f, y * f, seed + i) * amp; amp *= 0.5; f *= 2; }
  return v / (1 - Math.pow(0.5, oct));
}

/** Ordered-dither threshold (4x4 Bayer) for crisp pixel gradients. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export function dither(x: number, y: number): number {
  return (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
}
