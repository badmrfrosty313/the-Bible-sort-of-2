// Actors: characters and animals living in a World.
import { HumanSpec, Action, Eyes, Mouth } from '../art/human';
import { humanFrame, Img } from '../art/sprites';
import { animalFrame, AnimalKind, ANIMAL_SIZE } from '../art/animals';
import { drawText, textWidth } from '../engine/font';
import { panel } from './ui';
import type { World } from './world';
import { G } from './ctx';

export type Facing = 'down' | 'up' | 'left' | 'right';
export type Emote = '!' | '?' | '...' | 'heart' | 'sweat' | 'anger' | 'zzz' | 'note' | 'idea' | '!?';

export class Actor {
  x: number;
  y: number;
  z = 0; // height above ground (falls, hops)
  facing: Facing = 'down';
  speed = 52;
  walking = false;
  animT = Math.random() * 10;
  action: Action = 'none';
  eyes: Eyes | null = null;
  mouth: Mouth | null = null;
  holdColor?: string;
  talking = false;
  state = ''; // animal sprite state
  emote: { type: Emote; t: number; dur: number } | null = null;
  bark: { text: string; t: number; dur: number } | null = null;
  visible = true;
  alpha = 1;
  rot = 0; // radians, e.g. lying down / upside-down
  flipY = false;
  radius = 5;
  solid = true;
  label = '';
  showLabel = false;
  wander: { cx: number; cy: number; r: number; t: number; pause: number } | null = null;
  private target: { x: number; y: number; resolve: () => void; speed: number }[] = [];
  blinkT = 2 + Math.random() * 3;
  stateT = 0; // timer for temporary states
  onUpdate?: (dt: number) => void;
  bobAmp = 0;
  shadow = true;
  scale = 1;

  constructor(public id: string, public kind: 'human' | 'animal', x: number, y: number, public spec?: HumanSpec, public animal?: AnimalKind) {
    this.x = x; this.y = y;
    if (animal) {
      const [w] = ANIMAL_SIZE[animal];
      this.radius = Math.max(3, w * 0.28);
      this.speed = 22;
    }
  }

  get moving() { return this.target.length > 0; }

  walkTo(x: number, y: number, speed?: number): Promise<void> {
    return new Promise((resolve) => this.target.push({ x, y, resolve, speed: speed ?? this.speed }));
  }
  async walkPath(pts: [number, number][], speed?: number) { for (const [x, y] of pts) await this.walkTo(x, y, speed); }
  stop() { const t = this.target; this.target = []; t.forEach((q) => q.resolve()); this.walking = false; }
  face(f: Facing | Actor) {
    if (f instanceof Actor) {
      const dx = f.x - this.x, dy = f.y - this.y;
      this.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
      if (this.kind === 'animal') this.facing = dx > 0 ? 'right' : 'left';
    } else this.facing = f;
  }
  doEmote(type: Emote, dur = 1.4) { this.emote = { type, t: 0, dur }; }
  say(text: string, dur = 2.2) { this.bark = { text, t: 0, dur }; }

  update(dt: number, world?: World) {
    this.animT += dt;
    this.stateT -= dt;
    this.blinkT -= dt;
    if (this.blinkT < -0.12) this.blinkT = 2 + Math.random() * 4;
    if (this.emote) { this.emote.t += dt; if (this.emote.t > this.emote.dur) this.emote = null; }
    if (this.bark) { this.bark.t += dt; if (this.bark.t > this.bark.dur) this.bark = null; }
    const tg = this.target[0];
    if (tg) {
      const dx = tg.x - this.x, dy = tg.y - this.y;
      const d = Math.hypot(dx, dy);
      const step = tg.speed * dt;
      if (d <= step || d < 0.5) {
        this.x = tg.x; this.y = tg.y;
        this.target.shift();
        tg.resolve();
        if (!this.target.length) this.walking = false;
      } else {
        this.x += (dx / d) * step; this.y += (dy / d) * step;
        this.walking = true;
        if (this.kind === 'animal') this.facing = dx >= 0 ? 'right' : 'left';
        else this.facing = Math.abs(dx) > Math.abs(dy) * 0.9 ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
      }
    } else if (this.wander && world) {
      const w = this.wander;
      w.t -= dt;
      if (w.t <= 0) {
        w.t = w.pause + Math.random() * w.pause;
        const a = Math.random() * Math.PI * 2, r = Math.random() * w.r;
        const tx = w.cx + Math.cos(a) * r, ty = w.cy + Math.sin(a) * r * 0.7;
        if (!world.blocked(tx, ty, this.radius, this)) this.walkTo(tx, ty);
      }
    }
    this.onUpdate?.(dt);
  }

  frameImg(): Img {
    const walkFrame = Math.floor(this.animT * (this.speed > 70 ? 14 : 10));
    if (this.kind === 'human' && this.spec) {
      const dir = this.facing === 'left' || this.facing === 'right' ? 'side' : this.facing;
      const blinking = this.blinkT < 0;
      const talkMouth: Mouth = this.talking ? (Math.floor(this.animT * 9) % 2 ? 'open' : 'closed') : 'closed';
      return humanFrame(this.spec, {
        dir,
        walking: this.walking,
        frame: this.walking ? walkFrame : Math.floor(this.animT * 1.6) % 2,
        eyes: blinking && (!this.eyes || this.eyes === 'open') ? 'closed' : this.eyes ?? 'open',
        mouth: this.talking ? talkMouth : this.mouth ?? 'closed',
        action: this.action,
        holdColor: this.holdColor,
      });
    }
    const st = this.state || (this.blinkT < 0 ? 'blink' : '');
    const idleFrame = Math.floor(this.animT * (this.animal === 'serpent' ? 4 : 1.2));
    return animalFrame(this.animal!, { walking: this.walking, frame: this.walking ? Math.floor(this.animT * 8) : idleFrame, state: this.talking && this.animal === 'serpent' ? 'talk' : st });
  }

  draw(ctx: CanvasRenderingContext2D, ox: number, oy: number) {
    if (!this.visible) return;
    const img = this.frameImg();
    const sx = Math.round(this.x - ox), sy = Math.round(this.y - oy);
    ctx.save();
    ctx.globalAlpha = this.alpha;
    if (this.shadow && this.z < 60) {
      const sw = this.kind === 'human' ? 10 : Math.max(6, img.width * 0.4);
      const sc = 1 - Math.min(0.6, this.z / 80);
      ctx.fillStyle = 'rgba(20,30,20,0.28)';
      ctx.beginPath();
      ctx.ellipse(sx, sy, (sw / 2) * sc * this.scale, 2.5 * sc * this.scale, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    const flip = this.facing === 'left';
    const bob = this.bobAmp ? Math.round(Math.sin(this.animT * 3) * this.bobAmp) : 0;
    const w = img.width * this.scale, h = img.height * this.scale;
    ctx.translate(sx, sy - Math.round(this.z) + bob);
    if (this.rot) ctx.rotate(this.rot);
    if (flip) ctx.scale(-1, 1);
    if (this.flipY) ctx.scale(1, -1);
    const footY = this.kind === 'human' ? 46 * this.scale : h - 1;
    ctx.drawImage(img, -Math.round(w / 2), -Math.round(footY), w, h);
    ctx.restore();
  }

  /** Overlays (emotes, barks, labels) drawn after everything in world space. */
  drawOverlay(ctx: CanvasRenderingContext2D, ox: number, oy: number) {
    if (!this.visible) return;
    const top = this.topY();
    const sx = Math.round(this.x - ox), sy = Math.round(this.y - oy - this.z - top);
    if (this.emote) drawEmote(ctx, this.emote.type, sx, sy - 6, this.emote.t);
    if (this.bark) {
      const p = Math.min(1, this.bark.t * 6);
      const tw = textWidth(this.bark.text);
      const bw = tw + 10, bh = 14;
      const bx = Math.round(sx - bw / 2), by = Math.round(sy - 20 - (1 - p) * 4);
      ctx.globalAlpha = Math.min(1, (this.bark.dur - this.bark.t) * 4);
      ctx.fillStyle = '#22142c'; ctx.fillRect(bx - 1, by, bw + 2, bh); ctx.fillRect(bx, by - 1, bw, bh + 2);
      ctx.fillStyle = '#fbf6ee'; ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = '#22142c'; ctx.fillRect(sx - 1, by + bh + 1, 3, 1); ctx.fillRect(sx, by + bh + 2, 1, 1);
      ctx.fillStyle = '#fbf6ee'; ctx.fillRect(sx - 1, by + bh, 3, 1);
      drawText(ctx, this.bark.text, sx, by + 4, { align: 'center', color: '#2a1a30', shadow: null });
      ctx.globalAlpha = 1;
    }
    if (this.label && this.showLabel && !this.bark) {
      const tw = textWidth(this.label) + 8;
      panel(ctx, sx - tw / 2, sy - 16, tw, 13, { style: 'dark', alpha: 0.9 });
      drawText(ctx, this.label, sx, sy - 13, { align: 'center', color: '#ffe08a' });
    }
  }
  topY() {
    if (this.kind === 'human') return 40 + (this.spec?.tall ?? 0);
    return ANIMAL_SIZE[this.animal!][1] - 2;
  }
}

export function drawEmote(ctx: CanvasRenderingContext2D, type: Emote, x: number, y: number, t: number) {
  const pop = t < 0.15 ? t / 0.15 : 1;
  const yy = Math.round(y - 10 * pop + (t < 0.15 ? 0 : Math.sin(t * 5)));
  const ink = '#22142c';
  // balloon
  ctx.fillStyle = ink; ctx.fillRect(x - 7, yy - 6, 14, 12); ctx.fillRect(x - 6, yy - 7, 12, 14);
  ctx.fillStyle = '#fbf6ee'; ctx.fillRect(x - 6, yy - 6, 12, 12);
  ctx.fillStyle = ink; ctx.fillRect(x - 1, yy + 7, 2, 1); ctx.fillRect(x, yy + 8, 1, 1);
  ctx.fillStyle = '#fbf6ee'; ctx.fillRect(x - 1, yy + 6, 2, 1);
  const c = (col: string, pts: [number, number, number, number][]) => { ctx.fillStyle = col; for (const [a, b, w, h] of pts) ctx.fillRect(x + a, yy + b, w, h); };
  switch (type) {
    case '!': c('#e83a3a', [[-1, -4, 2, 6], [-1, 3, 2, 2]]); break;
    case '?': c('#3a6ae8', [[-2, -4, 4, 1], [1, -3, 1, 2], [0, -1, 1, 1], [-1, 0, 1, 2], [-1, 3, 1, 1]]); break;
    case '!?': c('#e83a3a', [[-3, -4, 1, 5], [-3, 3, 1, 1]]); c('#3a6ae8', [[0, -4, 3, 1], [2, -3, 1, 2], [1, -1, 1, 2], [1, 3, 1, 1]]); break;
    case '...': c(ink, ([[-4, 1, 2, 2], [-1, 1, 2, 2], [2, 1, 2, 2]] as [number, number, number, number][]).slice(0, 1 + Math.floor(t * 3) % 3)); break;
    case 'heart': c('#e83a6a', [[-4, -3, 3, 3], [1, -3, 3, 3], [-4, -1, 8, 2], [-3, 1, 6, 1], [-2, 2, 4, 1], [-1, 3, 2, 1]]); break;
    case 'sweat': c('#5ab0f0', [[0, -4, 1, 1], [-1, -3, 3, 2], [-2, -1, 5, 3], [-1, 2, 3, 1]]); break;
    case 'anger': c('#e83a3a', [[-4, -4, 2, 3], [2, -4, 2, 3], [-4, 1, 2, 3], [2, 1, 2, 3], [-2, -2, 1, 1], [1, -2, 1, 1], [-2, 1, 1, 1], [1, 1, 1, 1]]); break;
    case 'zzz': c('#6a5ab8', [[-4, 0, 4, 1], [-2, 1, 1, 1], [-4, 3, 4, 1], [1, -4, 3, 1], [2, -3, 1, 1], [1, -2, 3, 1]]); break;
    case 'note': c('#8a3ae8', [[-2, 1, 3, 3], [1, -4, 1, 6], [1, -4, 3, 1], [3, -3, 1, 2]]); break;
    case 'idea': c('#f0c030', [[-2, -4, 4, 1], [-3, -3, 6, 4], [-2, 1, 4, 1], [-1, 2, 2, 2]]); break;
  }
  void G;
}
