// A top-down explorable world: terrain, water, props, actors, collision, camera, ambience.
import { W, H } from '../engine/core';
import { PixelCanvas, hex, mix, shade, fbm, rng, dither, RGBA, noise2 } from '../engine/gfx';
import { Actor, Facing } from './actor';
import { tree, prop, tuft, TreeKind, PropKind, GRASS, TREE_SIZE } from '../art/env';
import { paintGrass } from '../art/terrain';
import { drawButterfly } from '../art/animals';
import { G } from './ctx';
import { prompt } from './ui';

export interface Prop {
  kind: 'tree' | 'prop';
  sub: TreeKind | PropKind;
  x: number; y: number; seed: number;
  collide?: { r: number } | { w: number; h: number };
  sway?: boolean;
  animate?: boolean;
  hidden?: boolean;
  phase: number;
}

export interface Interactable {
  id: string;
  x: number; y: number; r: number;
  label?: string; // shown as hint
  enabled?: () => boolean;
  run: () => Promise<void> | void;
  actor?: Actor;
}

export interface Trigger { id: string; x: number; y: number; w: number; h: number; once?: boolean; fired?: boolean; run: () => void | Promise<void> }

interface Particle { x: number; y: number; vx: number; vy: number; life: number; max: number; kind: 'pollen' | 'leaf' | 'petal' | 'sparkle' | 'firefly' | 'dust'; c: string; ph: number }

const TERRAIN_CACHE = new Map<string, { waterMask: Uint8Array; walk: Uint8Array; ground: HTMLCanvasElement; waterFrames: HTMLCanvasElement[]; waterBox: { x: number; y: number; w: number; h: number } }>();
/** Pre-build a world's terrain during an idle moment (e.g. on the title screen). */
export function prewarm(build: () => unknown) { setTimeout(() => { try { build(); } catch { /* ignore */ } }, 50); }

export class World {
  w: number; h: number;
  ground: HTMLCanvasElement;
  waterMask: Uint8Array;
  waterFrames: HTMLCanvasElement[] = [];
  walk: Uint8Array; // 1 = blocked terrain
  props: Prop[] = [];
  actors: Actor[] = [];
  player: Actor | null = null;
  inter: Interactable[] = [];
  triggers: Trigger[] = [];
  cam = { x: 0, y: 0, tx: 0, ty: 0, follow: null as Actor | null, lock: false };
  tufts: { x: number; y: number; k: number; ph: number }[] = [];
  butterflies: { x: number; y: number; t: number; c: string; vx: number; vy: number }[] = [];
  particles: Particle[] = [];
  controlEnabled = false;
  time = 0;
  light: HTMLCanvasElement;
  tint: { color: string; a: number } | null = null;
  focus: Interactable | null = null;
  clouds: { x: number; y: number; r: number }[] = [];
  onStep?: (a: Actor) => void;
  bounds = { x0: 8, y0: 8, x1: 0, y1: 0 };
  edgeHit?: (dir: Facing) => void;
  pollenRate = 1;
  /** Animated effects drawn on the ground layer (waterfalls, etc). */
  groundFx: ((ctx: CanvasRenderingContext2D, cx: number, cy: number, t: number) => void)[] = [];
  /** Effects drawn above entities, below lighting (god rays...). */
  overFx: ((ctx: CanvasRenderingContext2D, cx: number, cy: number, t: number) => void)[] = [];
  dapple = true;
  /** 0..1: overcast, windy mood after the Fall */
  gloom = 0;

  constructor(w: number, h: number, private seed: number, painter: (pc: PixelCanvas, water: Uint8Array, walk: Uint8Array) => void) {
    this.w = w; this.h = h;
    this.bounds.x1 = w - 8; this.bounds.y1 = h - 8;
    const cached = TERRAIN_CACHE.get(`${seed}:${w}x${h}`);
    if (cached) {
      // terrain is deterministic: reuse the painted layers instead of repainting (~0.5s)
      this.waterMask = cached.waterMask; this.walk = cached.walk.slice(); this.ground = cached.ground;
      this.waterFrames = cached.waterFrames; this.waterBox = cached.waterBox;
    } else {
      this.waterMask = new Uint8Array(w * h);
      this.walk = new Uint8Array(w * h);
      const pc = new PixelCanvas(w, h);
      paintGrass(pc, seed);
      painter(pc, this.waterMask, this.walk);
      this.paintShores(pc);
      this.ground = pc.toCanvas();
      this.buildWater();
      TERRAIN_CACHE.set(`${seed}:${w}x${h}`, { waterMask: this.waterMask, walk: this.walk.slice(), ground: this.ground, waterFrames: this.waterFrames, waterBox: this.waterBox });
    }
    this.light = this.buildLight();
    const R = rng(seed + 3);
    for (let i = 0; i < 6; i++) this.clouds.push({ x: R() * w, y: R() * h, r: 50 + R() * 60 });
  }

  // ---------------------------------------------------------------- terrain helpers
  static paintPath(pc: PixelCanvas, pts: [number, number][], width: number, seed: number) {
    const dirt = hex('#c9a26a'), dirtD = hex('#a8824e'), dirtL = hex('#dcbc84');
    const N = 500;
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
      const len = Math.hypot(x1 - x0, y1 - y0);
      for (let s = 0; s <= len; s += 1) {
        const t = s / len;
        const cx = x0 + (x1 - x0) * t, cy = y0 + (y1 - y0) * t;
        const wv = width * (0.8 + fbm(cx / 30, cy / 30, seed, 2) * 0.5);
        for (let y = Math.floor(cy - wv); y <= cy + wv; y++)
          for (let x = Math.floor(cx - wv); x <= cx + wv; x++) {
            const d = Math.hypot(x - cx, y - cy) / wv;
            if (d > 1) continue;
            const edge = d > 0.75 && dither(x, y) < (d - 0.75) * 4;
            if (edge) continue;
            const n = noise2(x / 3, y / 3, seed);
            pc.px(x, y, n > 0.72 ? dirtL : n < 0.25 ? dirtD : dirt);
          }
      }
    }
    void N;
  }
  static fillWaterEllipse(water: Uint8Array, w: number, cx: number, cy: number, rx: number, ry: number, seed: number) {
    for (let y = Math.floor(cy - ry - 4); y <= cy + ry + 4; y++)
      for (let x = Math.floor(cx - rx - 4); x <= cx + rx + 4; x++) {
        const dx = (x - cx) / rx, dy = (y - cy) / ry;
        const wob = (fbm(x / 14, y / 14, seed, 2) - 0.5) * 0.35;
        if (dx * dx + dy * dy <= 1 + wob && x >= 0 && y >= 0 && x < w) water[y * w + x] = 1;
      }
  }
  static fillRiver(water: Uint8Array, w: number, h: number, pts: [number, number][], width: number, seed: number) {
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
      const len = Math.hypot(x1 - x0, y1 - y0);
      for (let s = 0; s <= len; s += 1) {
        const t = s / len;
        const cx = x0 + (x1 - x0) * t, cy = y0 + (y1 - y0) * t;
        const wv = width * (0.85 + fbm(cx / 40, cy / 40, seed, 2) * 0.3);
        for (let y = Math.floor(cy - wv); y <= cy + wv; y++)
          for (let x = Math.floor(cx - wv); x <= cx + wv; x++)
            if (x >= 0 && y >= 0 && x < w && y < h && Math.hypot(x - cx, y - cy) <= wv) water[y * w + x] = 1;
      }
    }
  }

  private shoreDist: Uint8Array = new Uint8Array(0);
  private paintShores(pc: PixelCanvas) {
    // distance from shore (in px, capped) via two-pass chamfer
    const W2 = this.w, H2 = this.h, m = this.waterMask;
    const INF = 255;
    const din = new Uint8Array(W2 * H2), dout = new Uint8Array(W2 * H2);
    for (let i = 0; i < m.length; i++) { din[i] = m[i] ? INF : 0; dout[i] = m[i] ? 0 : INF; }
    const pass = (d: Uint8Array) => {
      for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) {
        const i = y * W2 + x; if (!d[i]) continue;
        let v = d[i];
        if (x > 0) v = Math.min(v, d[i - 1] + 1);
        if (y > 0) v = Math.min(v, d[i - W2] + 1);
        d[i] = v;
      }
      for (let y = H2 - 1; y >= 0; y--) for (let x = W2 - 1; x >= 0; x--) {
        const i = y * W2 + x; if (!d[i]) continue;
        let v = d[i];
        if (x < W2 - 1) v = Math.min(v, d[i + 1] + 1);
        if (y < H2 - 1) v = Math.min(v, d[i + W2] + 1);
        d[i] = v;
      }
    };
    pass(din); pass(dout);
    this.shoreDist = din;
    const sand = hex('#e6d39a'), sandD = hex('#cdb47c'), wet = hex('#8a7048');
    for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) {
      const i = y * W2 + x;
      if (m[i]) { this.walk[i] = 1; continue; }
      const d = dout[i];
      if (d <= 4 + (noise2(x / 6, y / 6, 9) * 3 | 0)) {
        const base = d <= 1 ? wet : noise2(x / 2, y / 2, 4) > 0.7 ? sandD : sand;
        pc.data[i] = d === 4 ? mix(pc.data[i], base, 0.5) : base;
      }
    }
  }

  private buildWater() {
    const F = 8;
    const m = this.waterMask, d = this.shoreDist;
    // bounding box of water
    let x0 = this.w, y0 = this.h, x1 = 0, y1 = 0;
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (m[y * this.w + x]) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    if (x1 < x0) return;
    this.waterBox = { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
    const deep = hex('#2f6aa8'), mid = hex('#3f8ac8'), shallow = hex('#5ab0d8'), foam = hex('#e6f6ff'), glint = hex('#bfe8ff');
    for (let f = 0; f < F; f++) {
      const pc = new PixelCanvas(this.waterBox.w, this.waterBox.h);
      const ph = (f / F) * Math.PI * 2;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const i = y * this.w + x;
        if (!m[i]) continue;
        const dd = d[i];
        let c: RGBA = dd < 3 ? shallow : dd < 9 ? mid : deep;
        if (dd >= 3 && dd < 5 && dither(x, y) > 0.5) c = mix(shallow, mid, 0.5);
        if (dd >= 9 && dd < 12 && dither(x, y) > 0.5) c = mix(mid, deep, 0.5);
        // moving ripples
        const nA = noise2(x / 5, y / 2.5, 2), nB = noise2(x / 23, y / 11, 3);
        const r = Math.sin(ph + nA * 14 + nB * 6);
        if (dd > 2 && nA > 0.62 && r > 0.85) c = glint;
        else if (dd > 2 && nB > 0.55 && Math.sin(ph + x * 0.12 + nB * 9) > 0.92) c = mix(c, glint, 0.45);
        // animated foam at the shoreline
        if (dd === 1 && Math.sin(x * 0.7 + y * 0.5 + ph * 2) > -0.2) c = foam;
        else if (dd === 2 && Math.sin(x * 0.5 - y * 0.6 + ph * 2) > 0.6) c = mix(foam, shallow, 0.4);
        pc.data[(y - y0) * pc.w + (x - x0)] = c;
      }
      this.waterFrames.push(pc.toCanvas());
    }
  }
  waterBox = { x: 0, y: 0, w: 0, h: 0 };

  private buildLight(): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(W * 0.25, -40, 20, W * 0.4, H * 0.3, W * 0.9);
    g.addColorStop(0, 'rgba(255,240,190,0.22)');
    g.addColorStop(0.6, 'rgba(255,220,160,0.04)');
    g.addColorStop(1, 'rgba(40,20,80,0.0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, W * 0.62);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(30,10,50,0.32)');
    ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
    return c;
  }

  // ---------------------------------------------------------------- content
  addTree(sub: TreeKind, x: number, y: number, seed = Math.floor(x * 7 + y * 13)) {
    const r = sub === 'knowledge' ? 14 : sub === 'palm' ? 4 : sub === 'pine' ? 4 : 5;
    const p: Prop = { kind: 'tree', sub, x, y, seed: seed % 20, collide: { r }, sway: true, phase: Math.random() * 10 };
    this.props.push(p);
    return p;
  }
  addProp(sub: PropKind, x: number, y: number, collide?: Prop['collide'], seed = 1) {
    const animate = ['burningbush', 'reeds', 'flowerbed', 'theRock'].includes(sub);
    const p: Prop = { kind: 'prop', sub, x, y, seed, collide, animate, phase: Math.random() * 10 };
    this.props.push(p);
    return p;
  }
  addActor(a: Actor) { this.actors.push(a); return a; }
  removeActor(a: Actor) { this.actors = this.actors.filter((x) => x !== a); }
  addInteract(i: Interactable) { this.inter = this.inter.filter((x) => x.id !== i.id); this.inter.push(i); return i; }
  addTrigger(t: Trigger) { this.triggers.push(t); }
  scatterTufts(n: number, seed: number, avoid?: (x: number, y: number) => boolean) {
    const R = rng(seed);
    for (let i = 0; i < n; i++) {
      const x = R() * this.w, y = R() * this.h;
      if (this.waterMask[(y | 0) * this.w + (x | 0)] || avoid?.(x, y)) continue;
      const r = R();
      this.tufts.push({ x, y, k: r < 0.55 ? Math.floor(R() * 3) : 3 + Math.floor(R() * 5), ph: R() * 4 });
    }
  }
  addButterflies(n: number, seed: number) {
    const R = rng(seed);
    const cols = ['#ffe060', '#ffffff', '#ff8ab0', '#8ac8ff', '#ffb04a'];
    for (let i = 0; i < n; i++) this.butterflies.push({ x: R() * this.w, y: R() * this.h, t: R() * 10, c: cols[i % cols.length], vx: 0, vy: 0 });
  }

  // ---------------------------------------------------------------- collision
  blocked(x: number, y: number, r: number, self?: Actor): boolean {
    if (x - r < this.bounds.x0 || y - 2 < this.bounds.y0 || x + r > this.bounds.x1 || y + 2 > this.bounds.y1) return true;
    // terrain (sample a few points)
    for (const [ox, oy] of [[0, 0], [-r, 0], [r, 0], [0, -2], [0, 2]]) {
      const ix = Math.floor(x + ox), iy = Math.floor(y + oy);
      if (this.walk[iy * this.w + ix]) return true;
    }
    for (const p of this.props) {
      if (!p.collide || p.hidden) continue;
      if ('r' in p.collide) { if (Math.hypot(p.x - x, (p.y - y) * 1.6) < p.collide.r + r) return true; }
      else { const c = p.collide; if (x + r > p.x - c.w / 2 && x - r < p.x + c.w / 2 && y + 2 > p.y - c.h && y - 2 < p.y) return true; }
    }
    for (const a of this.actors) {
      if (a === self || !a.solid || !a.visible) continue;
      if (Math.hypot(a.x - x, (a.y - y) * 1.5) < a.radius + r) return true;
    }
    return false;
  }

  tryMove(a: Actor, dx: number, dy: number) {
    let moved = false;
    if (dx && !this.blocked(a.x + dx, a.y, a.radius, a)) { a.x += dx; moved = true; }
    else if (dx) {
      // slide around corners
      for (const s of [1, -1]) if (!this.blocked(a.x + dx, a.y + s * Math.abs(dx), a.radius, a)) { a.x += dx; a.y += s * Math.abs(dx) * 0.7; moved = true; break; }
    }
    if (dy && !this.blocked(a.x, a.y + dy, a.radius, a)) { a.y += dy; moved = true; }
    else if (dy) {
      for (const s of [1, -1]) if (!this.blocked(a.x + s * Math.abs(dy), a.y + dy, a.radius, a)) { a.y += dy; a.x += s * Math.abs(dy) * 0.7; moved = true; break; }
    }
    return moved;
  }

  // ---------------------------------------------------------------- update
  update(dt: number, interactionsAllowed: boolean) {
    this.time += dt;
    const inp = G.game.input;
    const p = this.player;
    this.focus = null;
    if (p && this.controlEnabled) {
      const ax = inp.axis.x, ay = inp.axis.y;
      const run = inp.held('run');
      const spd = (run ? 92 : 58) * dt;
      if (ax || ay) {
        const before = { x: p.x, y: p.y };
        this.tryMove(p, ax * spd, ay * spd);
        p.walking = Math.hypot(p.x - before.x, p.y - before.y) > 0.05;
        p.speed = run ? 92 : 58;
        if (Math.abs(ax) > Math.abs(ay)) p.facing = ax > 0 ? 'right' : 'left';
        else p.facing = ay > 0 ? 'down' : 'up';
        if (!p.walking && this.edgeHit) {
          if (p.x - p.radius - 2 < this.bounds.x0) this.edgeHit('left');
          else if (p.x + p.radius + 2 > this.bounds.x1) this.edgeHit('right');
          else if (p.y - 4 < this.bounds.y0) this.edgeHit('up');
          else if (p.y + 4 > this.bounds.y1) this.edgeHit('down');
        }
        if (p.walking) {
          this.stepT -= dt * (run ? 1.6 : 1);
          if (this.stepT <= 0) {
            this.stepT = 0.28;
            G.game.audio.sfx('step', { vol: 0.5 });
            this.onStep?.(p);
            // brushing through grass tufts kicks up a few blades
            for (const t of this.tufts) if (Math.abs(t.x - p.x) < 7 && Math.abs(t.y - p.y) < 5) { this.spawn('leaf', t.x, t.y - 3, 2, t.k >= 3 ? '#ffffff' : '#7fbf58', 4); G.game.audio.sfx('grass', { vol: 0.35 }); t.ph += 2; break; }
            if (run) this.spawn('dust', p.x, p.y, 2, '#e8d8b0', 4);
          }
        }
      } else p.walking = false;
      // interaction focus: nearest interactable in front of the player
      if (interactionsAllowed) {
        const fx = p.x + (p.facing === 'left' ? -8 : p.facing === 'right' ? 8 : 0);
        const fy = p.y + (p.facing === 'up' ? -8 : p.facing === 'down' ? 6 : 0);
        let best: Interactable | null = null, bd = Infinity;
        for (const it of this.inter) {
          if (it.enabled && !it.enabled()) continue;
          const ix = it.actor ? it.actor.x : it.x, iy = it.actor ? it.actor.y : it.y;
          if (it.actor && !it.actor.visible) continue;
          const d = Math.hypot(ix - fx, (iy - fy) * 1.2);
          if (d < it.r + 6 && d < bd) { bd = d; best = it; }
        }
        this.focus = best;
      }
      // triggers
      for (const t of this.triggers) {
        if (t.once && t.fired) continue;
        if (p.x > t.x && p.x < t.x + t.w && p.y > t.y && p.y < t.y + t.h) { t.fired = true; t.run(); }
      }
    }
    for (const a of this.actors) {
      a.update(dt, this);
      a.showLabel = !!this.focus && this.focus.actor === a;
    }
    // camera
    const f = this.cam.follow ?? p;
    if (f && !this.cam.lock) { this.cam.tx = f.x - W / 2; this.cam.ty = f.y - 20 - H / 2; }
    const k = 1 - Math.pow(0.0015, dt);
    this.cam.x += (this.cam.tx - this.cam.x) * k;
    this.cam.y += (this.cam.ty - this.cam.y) * k;
    this.cam.x = Math.max(0, Math.min(this.w - W, this.cam.x));
    this.cam.y = Math.max(0, Math.min(this.h - H, this.cam.y));
    this.updateAmbient(dt);
  }
  private stepT = 0;

  snapCamera() {
    const f = this.cam.follow ?? this.player;
    if (f) { this.cam.tx = f.x - W / 2; this.cam.ty = f.y - 20 - H / 2; }
    this.cam.x = Math.max(0, Math.min(this.w - W, this.cam.tx));
    this.cam.y = Math.max(0, Math.min(this.h - H, this.cam.ty));
  }

  private updateAmbient(dt: number) {
    const pl = this.player;
    for (const b of this.butterflies) {
      b.t += dt;
      if (pl && Math.abs(b.x - pl.x) < 18 && Math.abs(b.y - pl.y) < 14) { const a = Math.atan2(b.y - pl.y, b.x - pl.x); b.vx += Math.cos(a) * 120 * dt; b.vy += Math.sin(a) * 120 * dt; }
      b.vx += (Math.sin(b.t * 1.3 + b.x * 0.01) * 18 - b.vx) * dt;
      b.vy += (Math.cos(b.t * 1.7 + b.y * 0.01) * 12 - b.vy) * dt;
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.x < 0) b.x += this.w; if (b.x > this.w) b.x -= this.w;
      if (b.y < 0) b.y += this.h; if (b.y > this.h) b.y -= this.h;
    }
    // pollen / leaves spawn around the camera
    if (Math.random() < 0.35 * this.pollenRate) {
      this.particles.push({ x: this.cam.x + Math.random() * W, y: this.cam.y + Math.random() * H, vx: 4 + Math.random() * 4, vy: -2 + Math.random() * 3, life: 0, max: 4 + Math.random() * 3, kind: 'pollen', c: Math.random() < 0.5 ? '#fff6c0' : '#ffffff', ph: Math.random() * 6 });
    }
    if (this.gloom > 0 && Math.random() < this.gloom * 0.5) {
      this.particles.push({ x: this.cam.x - 10, y: this.cam.y + Math.random() * H, vx: 40 + Math.random() * 30, vy: 6 + Math.random() * 8, life: 0, max: 9, kind: 'leaf', c: Math.random() < 0.5 ? '#8a9a40' : '#a8702c', ph: Math.random() * 6 });
    }
    for (const pr of this.props) {
      if (pr.kind === 'tree' && pr.sub !== 'dead' && Math.random() < 0.004 && this.onScreen(pr.x, pr.y, 40)) {
        const blossom = pr.sub === 'blossom';
        this.particles.push({ x: pr.x - 15 + Math.random() * 30, y: pr.y - 40, vx: 6 + Math.random() * 6, vy: 8, life: 0, max: 5, kind: blossom ? 'petal' : 'leaf', c: blossom ? '#ffc8e0' : '#6aae52', ph: Math.random() * 6 });
      }
    }
    this.particles = this.particles.filter((q) => {
      q.life += dt;
      q.ph += dt;
      if (q.kind === 'leaf' || q.kind === 'petal') { q.x += (q.vx + Math.sin(q.ph * 3) * 10) * dt; q.y += q.vy * dt; }
      else if (q.kind === 'firefly') { q.x += Math.sin(q.ph * 1.3) * 8 * dt; q.y += Math.cos(q.ph) * 6 * dt; }
      else { q.x += (q.vx + Math.sin(q.ph * 2) * 3) * dt; q.y += (q.vy + Math.cos(q.ph * 1.5) * 2) * dt; q.vy -= (q.kind === 'sparkle' ? -12 : 0) * dt; }
      return q.life < q.max;
    });
  }
  spawn(kind: Particle['kind'], x: number, y: number, n: number, c = '#ffffff', spread = 8) {
    for (let i = 0; i < n; i++) this.particles.push({ x: x + (Math.random() - 0.5) * spread, y: y + (Math.random() - 0.5) * spread, vx: (Math.random() - 0.5) * 30, vy: -10 - Math.random() * 30, life: 0, max: 0.6 + Math.random() * 0.8, kind, c, ph: Math.random() * 6 });
  }

  onScreen(x: number, y: number, m = 30) {
    return x > this.cam.x - m && x < this.cam.x + W + m && y > this.cam.y - m && y < this.cam.y + H + m * 3;
  }

  // ---------------------------------------------------------------- draw
  draw(ctx: CanvasRenderingContext2D) {
    const cx = Math.round(this.cam.x), cy = Math.round(this.cam.y);
    ctx.drawImage(this.ground, cx, cy, W, H, 0, 0, W, H);
    if (this.waterFrames.length) {
      const wf = this.waterFrames[Math.floor(this.time * 5) % this.waterFrames.length];
      const b = this.waterBox;
      ctx.drawImage(wf, b.x - cx, b.y - cy);
    }
    for (const f of this.groundFx) f(ctx, cx, cy, this.time);
    // ground tufts / flowers
    for (const t of this.tufts) {
      if (t.x < cx - 8 || t.x > cx + W + 8 || t.y < cy - 8 || t.y > cy + H + 8) continue;
      const fr = Math.floor(this.time * 2.2 + t.ph + t.x * 0.01);
      ctx.drawImage(tuft(t.k, fr), Math.round(t.x - cx - 3), Math.round(t.y - cy - 6));
    }
    // cloud shadows on the ground
    ctx.save();
    for (const c of this.clouds) {
      const x = ((c.x + this.time * 6) % (this.w + 200)) - 100 - cx;
      const y = c.y - cy;
      if (x < -c.r * 2 || x > W + c.r * 2 || y < -c.r || y > H + c.r) continue;
      ctx.fillStyle = `rgba(30,40,70,${0.1 + this.gloom * 0.14})`;
      ctx.beginPath(); ctx.ellipse(x, y, c.r * 1.4, c.r * 0.6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(x + c.r * 0.6, y - c.r * 0.2, c.r * 0.8, c.r * 0.45, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    // y-sorted entities
    type D = { y: number; draw: () => void };
    const list: D[] = [];
    for (const p of this.props) {
      if (p.hidden) continue;
      const size = p.kind === 'tree' ? TREE_SIZE[p.sub as TreeKind] : [40, 40];
      if (p.x < cx - size[0] || p.x > cx + W + size[0] || p.y < cy - 10 || p.y > cy + H + size[1] + 10) continue;
      list.push({
        y: p.y,
        draw: () => {
          let img;
          if (p.kind === 'tree') {
            const fr = Math.floor(this.time * 1.4 + p.phase) % 4;
            img = tree(p.sub as TreeKind, p.seed, fr);
            const [tw, th] = TREE_SIZE[p.sub as TreeKind];
            // soft canopy shadow
            ctx.fillStyle = 'rgba(20,40,30,0.22)';
            ctx.beginPath(); ctx.ellipse(p.x - cx + 3, p.y - cy, tw * 0.36, 6, 0, 0, Math.PI * 2); ctx.fill();
            ctx.drawImage(img, Math.round(p.x - cx - tw / 2), Math.round(p.y - cy - th + 2));
          } else {
            img = prop(p.sub as PropKind, p.seed, p.animate ? Math.floor(this.time * (p.sub === 'burningbush' ? 10 : 2) + p.phase) : 0);
            if (p.sub !== 'puddle' && p.sub !== 'lily' && p.sub !== 'hole') {
              ctx.fillStyle = 'rgba(20,40,30,0.2)';
              ctx.beginPath(); ctx.ellipse(p.x - cx, p.y - cy - 1, img.width * 0.4, 2.5, 0, 0, Math.PI * 2); ctx.fill();
            }
            ctx.drawImage(img, Math.round(p.x - cx - img.width / 2), Math.round(p.y - cy - img.height + 1));
          }
        },
      });
    }
    for (const a of this.actors) if (a.visible && this.onScreen(a.x, a.y, 60)) list.push({ y: a.y + (a.z > 30 ? 1000 : 0), draw: () => a.draw(ctx, cx, cy) });
    list.sort((a, b) => a.y - b.y);
    for (const d of list) d.draw();

    // particles & butterflies
    for (const b of this.butterflies) {
      if (!this.onScreen(b.x, b.y)) continue;
      drawButterfly(ctx, Math.round(b.x - cx), Math.round(b.y - cy - 10 + Math.sin(b.t * 4) * 3), b.t, b.c);
    }
    for (const q of this.particles) {
      const a = Math.min(1, q.life * 2, (q.max - q.life) * 2);
      ctx.globalAlpha = Math.max(0, a) * (q.kind === 'pollen' ? 0.7 : 1);
      ctx.fillStyle = q.c;
      const x = Math.round(q.x - cx), y = Math.round(q.y - cy);
      if (q.kind === 'leaf' || q.kind === 'petal') { ctx.fillRect(x, y, 2, 1); ctx.fillRect(x + (Math.sin(q.ph * 3) > 0 ? 1 : 0), y + 1, 1, 1); }
      else if (q.kind === 'sparkle') { ctx.fillRect(x, y - 1, 1, 3); ctx.fillRect(x - 1, y, 3, 1); }
      else if (q.kind === 'firefly') { ctx.fillStyle = 'rgba(255,240,140,0.35)'; ctx.fillRect(x - 1, y - 1, 3, 3); ctx.fillStyle = q.c; ctx.fillRect(x, y, 1, 1); }
      else ctx.fillRect(x, y, 1, 1);
    }
    ctx.globalAlpha = 1;
    for (const f of this.overFx) f(ctx, cx, cy, this.time);
    // dappled sunlight drifting across the garden
    if (this.dapple && this.gloom < 0.5) {
      ctx.save();
      ctx.globalCompositeOperation = 'soft-light';
      for (let i = 0; i < 7; i++) {
        const x = ((i * 173 + this.time * (4 + i)) % (W + 160)) - 80, y = ((i * 97) % H) + Math.sin(this.time * 0.2 + i) * 20;
        const g = ctx.createRadialGradient(x, y, 4, x, y, 60 + (i % 3) * 20);
        g.addColorStop(0, 'rgba(255,236,170,0.5)'); g.addColorStop(1, 'rgba(255,236,170,0)');
        ctx.fillStyle = g; ctx.fillRect(x - 90, y - 90, 180, 180);
      }
      ctx.restore();
    }
    // lighting
    ctx.drawImage(this.light, 0, 0);
    if (this.tint) { ctx.save(); ctx.globalAlpha = this.tint.a; ctx.fillStyle = this.tint.color; ctx.globalCompositeOperation = 'multiply'; ctx.fillRect(0, 0, W, H); ctx.restore(); }
    for (const a of this.actors) a.drawOverlay(ctx, cx, cy);
    if (this.focus && this.controlEnabled && this.focus.actor && !this.focus.actor.label) {
      const a = this.focus.actor;
      const fx = Math.round(a.x - cx), fy = Math.round(a.y - cy - a.z - a.topY() - 8 + Math.sin(this.time * 5) * 1.5);
      ctx.fillStyle = '#22142c'; ctx.fillRect(fx - 2, fy - 1, 5, 9);
      ctx.fillStyle = '#ffe08a'; ctx.fillRect(fx - 1, fy, 3, 4); ctx.fillRect(fx - 1, fy + 5, 3, 2);
    }
    // teach the controls: label the first few things the player can poke
    if (this.focus && this.controlEnabled && Number(G.save.flags.interactions ?? 0) < 5) {
      const f = this.focus, a = f.actor;
      const fx = Math.round((a ? a.x : f.x) - cx), fy = Math.round((a ? a.y + 4 : f.y + 4) - cy);
      prompt(ctx, `[${G.game.input.label('confirm')}] ${a ? 'Talk' : 'Look'}`, fx, fy);
    }
    if (this.focus && this.controlEnabled && this.focus.label && !this.focus.actor) {
      const fx = this.focus.x - cx, fy = this.focus.y - cy;
      const bob = Math.round(Math.sin(this.time * 5));
      prompt(ctx, this.focus.label, fx, fy - 28 + bob);
    } else if (this.focus && this.controlEnabled && !this.focus.label && !this.focus.actor) {
      const fx = this.focus.x - cx, fy = this.focus.y - cy;
      const bob = Math.round(Math.sin(this.time * 5) * 1.5);
      ctx.fillStyle = '#22142c'; ctx.fillRect(fx - 2, fy - 26 + bob, 5, 8);
      ctx.fillStyle = '#ffe08a'; ctx.fillRect(fx - 1, fy - 25 + bob, 3, 4); ctx.fillRect(fx - 1, fy - 20 + bob, 3, 1);
    }
  }
}
export { shade, GRASS };
