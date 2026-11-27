import { Input } from './input';
import { Audio } from './audio';

export const W = 480;
export const H = 270;

export interface Scene {
  name: string;
  enter?(): void;
  exit?(): void;
  update(dt: number): void;
  draw(ctx: CanvasRenderingContext2D): void;
  /** When true, the pause menu is not allowed (cutscenes manage their own). */
  noPause?: boolean;
}

type Waiter = { at: number; resolve: () => void } | { cond: () => boolean; resolve: () => void };

/** Scene-scoped game clock. Promises resolve in game time; supports time-scaling & cancellation. */
export class Clock {
  t = 0;
  private waiters: Waiter[] = [];
  cancelled = false;
  wait(sec: number): Promise<void> {
    if (this.cancelled) return new Promise(() => {});
    return new Promise((resolve) => this.waiters.push({ at: this.t + sec, resolve }));
  }
  until(cond: () => boolean): Promise<void> {
    if (this.cancelled) return new Promise(() => {});
    if (cond()) return Promise.resolve();
    return new Promise((resolve) => this.waiters.push({ cond, resolve }));
  }
  frame() { return this.wait(0); }
  tick(dt: number) {
    this.t += dt;
    const ready: (() => void)[] = [];
    this.waiters = this.waiters.filter((w) => {
      const done = 'at' in w ? this.t >= w.at : w.cond();
      if (done) ready.push(w.resolve);
      return !done;
    });
    ready.forEach((r) => r());
  }
  cancel() { this.cancelled = true; this.waiters = []; }
}

export type TransitionKind = 'fade' | 'iris' | 'curtain' | 'white' | 'cut';

export class Game {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  input: Input;
  audio: Audio;
  scene: Scene | null = null;
  overlays: Scene[] = []; // pause menus etc. drawn on top, receive input
  time = 0;
  frame = 0;
  timeScale = 1;
  shakeAmt = 0;
  private trans: { kind: TransitionKind; t: number; dur: number; phase: 'out' | 'in'; next: (() => Scene) | null; resolve?: () => void; color: string } | null = null;
  scale = 1;
  debug = false;
  onBeforeDraw: ((ctx: CanvasRenderingContext2D) => void) | null = null;
  onAfterDraw: ((ctx: CanvasRenderingContext2D) => void) | null = null;
  errors: string[] = [];

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false })!;
    this.ctx.imageSmoothingEnabled = false;
    this.input = new Input(window);
    this.audio = new Audio();
    const unlock = () => this.audio.unlock();
    window.addEventListener('keydown', unlock);
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('gamepadconnected', unlock);
    window.addEventListener('resize', () => this.fit());
    this.fit();
  }

  fit() {
    const s = Math.max(1, Math.floor(Math.min(window.innerWidth / W, window.innerHeight / H)));
    const frac = Math.min(window.innerWidth / W, window.innerHeight / H);
    // Integer scaling when it fits well; otherwise fractional (still pixelated by CSS).
    this.scale = frac - s > 0.6 && s < 3 ? frac : s;
    this.canvas.style.width = `${Math.floor(W * this.scale)}px`;
    this.canvas.style.height = `${Math.floor(H * this.scale)}px`;
  }

  setScene(s: Scene) {
    try { this.scene?.exit?.(); } catch (e) { this.report(e); }
    this.scene = s;
    this.input.consume();
    try { s.enter?.(); } catch (e) { this.report(e); }
  }

  /** Transition to a new scene. Resolves after the new scene has faded in. */
  go(next: () => Scene, kind: TransitionKind = 'fade', dur = 0.5, color = '#000'): Promise<void> {
    if (kind === 'cut') { this.setScene(next()); return Promise.resolve(); }
    return new Promise((resolve) => {
      this.trans = { kind, t: 0, dur, phase: 'out', next, resolve, color };
    });
  }
  get transitioning() { return !!this.trans; }

  shake(amt: number) { this.shakeAmt = Math.max(this.shakeAmt, amt); }

  report(e: unknown) {
    const msg = e instanceof Error ? `${e.message}\n${e.stack ?? ''}` : String(e);
    console.error(e);
    this.errors.push(msg);
  }

  start() {
    let last = performance.now();
    let acc = 0;
    const STEP = 1 / 60;
    const loop = (now: number) => {
      const elapsed = Math.min(0.1, (now - last) / 1000);
      last = now;
      acc += elapsed;
      let steps = 0;
      while (acc >= STEP && steps < 5) {
        this.step(STEP);
        acc -= STEP;
        steps++;
      }
      if (steps === 5) acc = 0;
      this.render();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  step(dt: number) {
    try {
      this.input.update(dt);
      this.audio.tick();
      const sdt = dt * this.timeScale;
      this.time += sdt;
      this.frame++;
      if (this.trans) {
        const tr = this.trans;
        tr.t += dt;
        if (tr.phase === 'out' && tr.t >= tr.dur) {
          if (tr.next) this.setScene(tr.next());
          tr.phase = 'in';
          tr.t = 0;
        } else if (tr.phase === 'in' && tr.t >= tr.dur) {
          this.trans = null;
          tr.resolve?.();
        }
        if (tr.phase === 'out') return; // freeze old scene while closing
      }
      const top = this.overlays[this.overlays.length - 1];
      if (top) top.update(dt);
      else this.scene?.update(sdt);
      this.shakeAmt *= 0.88;
      if (this.shakeAmt < 0.2) this.shakeAmt = 0;
    } catch (e) {
      this.report(e);
    }
  }

  render() {
    const ctx = this.ctx;
    try {
      ctx.save();
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, W, H);
      if (this.shakeAmt && !reduceMotion) ctx.translate(Math.round((Math.random() - 0.5) * this.shakeAmt), Math.round((Math.random() - 0.5) * this.shakeAmt));
      this.scene?.draw(ctx);
      ctx.restore();
      for (const o of this.overlays) o.draw(ctx);
      if (this.trans) this.drawTransition(ctx);
      this.onAfterDraw?.(ctx);
    } catch (e) {
      ctx.restore();
      this.report(e);
    }
  }

  private drawTransition(ctx: CanvasRenderingContext2D) {
    const tr = this.trans!;
    let p = Math.min(1, tr.t / tr.dur);
    if (tr.phase === 'in') p = 1 - p;
    const e = p * p * (3 - 2 * p);
    ctx.save();
    if (tr.kind === 'fade' || tr.kind === 'white') {
      ctx.globalAlpha = e;
      ctx.fillStyle = tr.kind === 'white' ? '#fff8e8' : tr.color;
      ctx.fillRect(0, 0, W, H);
    } else if (tr.kind === 'iris') {
      const r = (1 - e) * 300;
      ctx.fillStyle = tr.color;
      ctx.beginPath();
      ctx.rect(0, 0, W, H);
      ctx.arc(W / 2, H / 2, Math.max(0, r), 0, Math.PI * 2, true);
      ctx.fill();
    } else if (tr.kind === 'curtain') {
      drawCurtains(ctx, e, this.time);
    }
    ctx.restore();
  }
}

export let reduceMotion = false;
export function setReduceMotion(v: boolean) { reduceMotion = v; }

/** Theatrical velvet curtains, closing amount 0..1. Shared by transitions and the theater. */
export function drawCurtains(ctx: CanvasRenderingContext2D, close: number, time: number) {
  const half = W / 2;
  const cw = 30 + close * (half - 30);
  for (const side of [0, 1]) {
    const x0 = side === 0 ? 0 : W - cw;
    for (let x = 0; x < cw; x++) {
      const gx = side === 0 ? x : cw - x;
      const fold = Math.sin((gx / 14) * Math.PI * 2 + Math.sin(time * 0.8 + side) * 0.3);
      const l = 0.5 + fold * 0.35;
      const r = Math.round(90 + l * 90), g = Math.round(12 + l * 18), b = Math.round(28 + l * 22);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x0 + x, 0, 1, H);
    }
    // gold fringe on the inner edge
    const ex = side === 0 ? cw - 2 : W - cw;
    ctx.fillStyle = '#e0b04a';
    ctx.fillRect(ex, 0, 2, H);
    ctx.fillStyle = '#8a5a1c';
    for (let y = 0; y < H; y += 4) ctx.fillRect(ex + (side === 0 ? 2 : -1), y, 1, 2);
  }
  // valance
  ctx.fillStyle = '#5a0b1c';
  ctx.fillRect(0, 0, W, 16);
  for (let x = 0; x < W; x += 24) {
    ctx.fillStyle = '#7d1228';
    ctx.beginPath();
    ctx.ellipse(x + 12, 14, 12, 8, 0, 0, Math.PI);
    ctx.fill();
  }
  ctx.fillStyle = '#e0b04a';
  ctx.fillRect(0, 16, W, 1);
}
