// Procedural animal sprites. All face right; the renderer mirrors for left.

import { PixelCanvas, hex, shade, RGBA, mix } from '../engine/gfx';
import { cached, Img } from './sprites';

export type AnimalKind = 'cherub' | 'cow' | 'lion' | 'elephant' | 'unicorn' | 'turtle' | 'eagle' | 'serpent' | 'rabbit' | 'duck' | 'frog' | 'platypus' | 'sheep';
export interface AnimalFrame { walking: boolean; frame: number; state?: string }

export const ANIMAL_SIZE: Record<AnimalKind, [number, number]> = {
  cherub: [30, 34], cow: [40, 32], lion: [40, 32], elephant: [56, 46], unicorn: [40, 38], turtle: [20, 12], eagle: [24, 22],
  serpent: [30, 34], rabbit: [14, 13], duck: [14, 13], frog: [11, 8], platypus: [22, 11], sheep: [26, 22],
};

const INK = hex('#22142c');

interface Quad {
  bodyC: RGBA; belly?: RGBA; legC: RGBA; hoof?: RGBA;
  bodyX: number; bodyY: number; bodyRx: number; bodyRy: number; legLen: number; legW: number;
  patches?: [number, number, number, number][]; patchC?: RGBA;
}

function quadLegs(pc: PixelCanvas, q: Quad, phase: number, walking: boolean, ground: number) {
  const xs = [q.bodyX - q.bodyRx * 0.6, q.bodyX - q.bodyRx * 0.35, q.bodyX + q.bodyRx * 0.45, q.bodyX + q.bodyRx * 0.7];
  const phases = [0, Math.PI, Math.PI, 0];
  const far = [1, 0, 1, 0];
  const top = q.bodyY + q.bodyRy * 0.4;
  // far legs first
  for (const pass of [1, 0])
    xs.forEach((x, i) => {
      if (far[i] !== pass) return;
      const ph = phase + phases[i];
      const sw = walking ? Math.sin(ph) * 2.2 : 0;
      const lift = walking ? Math.max(0, Math.cos(ph)) * 1.5 : 0;
      const c = pass ? shade(q.legC, 0.22) : q.legC;
      const fx = x + sw;
      pc.stroke(x, top, fx, ground - 1 - lift, q.legW / 2, c);
      if (q.hoof) pc.rect(Math.round(fx - q.legW / 2), Math.round(ground - 1 - lift), Math.ceil(q.legW), 1, pass ? shade(q.hoof, 0.2) : q.hoof);
    });
}
function quadBody(pc: PixelCanvas, q: Quad, bob: number) {
  pc.ellipse(q.bodyX, q.bodyY + bob, q.bodyRx, q.bodyRy, q.bodyC, 0.25, 0.15);
  if (q.belly) for (let x = -q.bodyRx + 3; x < q.bodyRx - 3; x++) pc.px(q.bodyX + x, q.bodyY + bob + q.bodyRy - 1, q.belly);
  if (q.patches && q.patchC) for (const [px, py, rx, ry] of q.patches) {
    for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) {
      if ((x * x) / (rx * rx) + (y * y) / (ry * ry) > 1) continue;
      const X = q.bodyX + px + x, Y = q.bodyY + bob + py + y;
      if (pc.get(X, Y)) pc.px(X, Y, q.patchC);
    }
  }
}

function eye(pc: PixelCanvas, x: number, y: number, closed = false) {
  if (closed) { pc.px(x - 1, y, INK); pc.px(x, y, INK); return; }
  pc.px(x, y, INK); pc.px(x, y - 1, INK);
}

export function drawAnimal(kind: AnimalKind, f: AnimalFrame): PixelCanvas {
  const [w, h] = ANIMAL_SIZE[kind];
  const pc = new PixelCanvas(w, h);
  const N = 8;
  const phase = f.walking ? ((f.frame % N) / N) * Math.PI * 2 : 0;
  const idle = f.walking ? 0 : f.frame % 2;
  const bob = f.walking ? Math.round(Math.abs(Math.sin(phase)) * -1) : 0;
  const st = f.state ?? '';
  const ground = h - 1;
  switch (kind) {
    case 'cherub': {
      // a small, chubby, extremely professional angel with a flaming sword
      const skin = hex('#f4c8a0'), wing = hex('#fbf6ff');
      const hov = Math.round(Math.sin(f.frame * 0.8) * 1);
      const flap = f.frame % 2;
      pc.poly([[10, 12 + hov], [1, 6 - flap * 2 + hov], [3, 16 + hov]], wing);
      pc.poly([[14, 12 + hov], [23, 6 - flap * 2 + hov], [21, 16 + hov]], shade(wing, 0.12));
      pc.ellipse(12, 20 + hov, 5, 6, hex('#fbf6ee'), 0.2); // little robe
      pc.ellipse(12, 10 + hov, 4.5, 4.5, skin, 0.2);
      pc.px(11, 10 + hov, INK); pc.px(14, 10 + hov, INK); pc.px(12, 12 + hov, hex('#c06050'));
      pc.hline(9, 15, 7 + hov, hex('#f8e070'));
      pc.ellipse(12, 3 + hov, 4, 1.2, hex('#ffe060'));
      // flaming sword
      pc.stroke(17, 20 + hov, 24, 9 + hov, 0.6, hex('#c8c8d8'));
      pc.rect(16, 20 + hov, 3, 1, hex('#8a6a3a'));
      const fl = [hex('#fff2a0'), hex('#ffb040'), hex('#ff6a2a')];
      for (let i = 0; i < 5; i++) pc.disc(19 + i * 1.5 + ((f.frame + i) % 2), 15 - i * 2 + hov - ((f.frame + i) % 3), 1.6 - i * 0.15, fl[(i + f.frame) % 3]);
      pc.disc(15, 19 + hov, 1.2, skin);
      break;
    }
    case 'cow': {
      const q: Quad = { bodyC: hex('#f2ece0'), legC: hex('#e6dccb'), hoof: hex('#3a2a2a'), bodyX: 18, bodyY: 17, bodyRx: 12, bodyRy: 7, legLen: 8, legW: 3,
        patches: [[-5, -2, 4, 3], [4, 1, 3, 3], [8, -4, 2, 2]], patchC: hex('#3b2f36'), belly: hex('#d8ccbc') };
      quadLegs(pc, q, phase, f.walking, ground);
      quadBody(pc, q, bob);
      // udder
      pc.ellipse(22, 24 + bob, 2.5, 1.6, hex('#f0a8b0'));
      // tail
      const tw = Math.sin(phase + idle * 1.5) * 1.5;
      pc.stroke(6, 13 + bob, 4 + tw, 22, 0.6, hex('#d8ccbc')); pc.disc(4 + tw, 23, 1.2, hex('#3b2f36'));
      // head
      const hy = 11 + bob + (st === 'moo' ? -2 : idle);
      pc.ellipse(32, hy + 2, 5, 4.5, hex('#f2ece0'), 0.2);
      pc.ellipse(34, hy + 5, 4, 2.6, hex('#f0b0a8'), 0.15); // muzzle
      pc.px(35, hy + 5, hex('#7a3a3a')); pc.px(37, hy + 5, hex('#7a3a3a'));
      if (st === 'moo') pc.rect(33, hy + 7, 3, 1, hex('#5a2020'));
      pc.rect(29, hy - 2, 2, 3, hex('#3b2f36')); // patch over ear
      pc.px(28, hy - 3, hex('#f8f0d8')); pc.px(27, hy - 4, hex('#f8f0d8')); // horn
      pc.px(33, hy - 3, hex('#f8f0d8')); pc.px(34, hy - 4, hex('#f8f0d8'));
      pc.ellipse(27, hy + 1, 2, 1.2, hex('#e0d2c0')); // ear
      eye(pc, 32, hy + 1, st === 'blink');
      break;
    }
    case 'sheep': {
      const q: Quad = { bodyC: hex('#f4f0e6'), legC: hex('#3a3040'), bodyX: 12, bodyY: 11, bodyRx: 9, bodyRy: 6, legLen: 6, legW: 2 };
      quadLegs(pc, q, phase, f.walking, ground);
      for (let i = 0; i < 9; i++) pc.disc(5 + (i % 5) * 3.5, 8 + Math.floor(i / 5) * 5 + bob, 2.8, i % 2 ? hex('#f4f0e6') : hex('#e4ddd0'));
      pc.ellipse(21, 9 + bob + idle, 3.2, 3.5, hex('#3a3040'), 0.2);
      eye(pc, 22, 8 + bob + idle);
      pc.px(19, 6 + bob, hex('#3a3040'));
      break;
    }
    case 'lion': {
      const q: Quad = { bodyC: hex('#d9a650'), legC: hex('#cf9a46'), bodyX: 16, bodyY: 17, bodyRx: 11, bodyRy: 6, legLen: 9, legW: 3, belly: hex('#e8c27a') };
      quadLegs(pc, q, phase, f.walking, ground);
      quadBody(pc, q, bob);
      const tw = Math.sin(phase * 0.5 + idle) * 2;
      pc.stroke(5, 14 + bob, 1 + tw * 0.3, 8 + tw, 0.6, hex('#cf9a46')); pc.disc(1 + tw * 0.3, 7 + tw, 1.4, hex('#7a3e1a'));
      const roar = st === 'roar';
      const hy = 10 + bob + (roar ? -1 : 0);
      // mane
      for (let a = 0; a < 14; a++) {
        const ang = (a / 14) * Math.PI * 2;
        pc.disc(29 + Math.cos(ang) * 5.5, hy + 2 + Math.sin(ang) * 5.5, 2.4, a % 2 ? hex('#a5531e') : hex('#8a3f16'));
      }
      pc.ellipse(29, hy + 2, 6, 6, hex('#9a4a1a'), 0.2);
      pc.ellipse(31, hy + 3, 4, 4, hex('#e0b060'), 0.2);
      pc.ellipse(34, hy + 5, 2.6, 2, hex('#f0d090'));
      pc.px(35, hy + 4, hex('#3a2020'));
      if (roar) { pc.rect(32, hy + 6, 5, 3, hex('#5a1a1a')); pc.px(33, hy + 6, hex('#fff')); pc.px(36, hy + 6, hex('#fff')); pc.px(36, hy + 8, hex('#fff')); }
      else pc.px(34, hy + 7, hex('#7a4a2a'));
      eye(pc, 32, hy + 2, st === 'blink');
      if (roar || st === 'growl') { pc.px(31, hy, INK); pc.px(32, hy + 1, INK); }
      break;
    }
    case 'unicorn': {
      const q: Quad = { bodyC: hex('#faf6ff'), legC: hex('#efe8f6'), hoof: hex('#e0b04a'), bodyX: 17, bodyY: 21, bodyRx: 11, bodyRy: 6, legLen: 10, legW: 3 };
      quadLegs(pc, q, phase, f.walking, ground);
      quadBody(pc, q, bob);
      // neck & head
      pc.stroke(26, 18 + bob, 30, 9 + bob, 3, hex('#faf6ff'));
      pc.ellipse(33, 9 + bob + idle * 0.5, 4.5, 3, hex('#faf6ff'), 0.15);
      pc.px(37, 10 + bob, hex('#c8b8d8'));
      eye(pc, 33, 8 + bob);
      // horn
      for (let i = 0; i < 6; i++) pc.px(32 + i * 0.5, 5 + bob - i, i % 2 ? hex('#ffd860') : hex('#ffb0e0'));
      // rainbow mane & tail
      const rb = ['#ff7a9a', '#ffb04a', '#ffe860', '#7ad870', '#6ac0ff', '#b088ff'].map((c) => hex(c));
      rb.forEach((c, i) => { pc.px(28 - i * 0.6, 7 + bob + i, c); pc.px(27 - i * 0.6, 8 + bob + i, c); });
      rb.forEach((c, i) => pc.stroke(6, 18 + bob + i * 0.5, 2 + Math.sin(phase + i) * 1, 22 + i * 1.3, 0.6, c));
      break;
    }
    case 'elephant': {
      const body = hex('#8e8aa0');
      const q: Quad = { bodyC: body, legC: hex('#86829a'), bodyX: 24, bodyY: 24, bodyRx: 17, bodyRy: 11, legLen: 10, legW: 6, hoof: hex('#cfc8d8') };
      quadLegs(pc, q, phase, f.walking, ground);
      quadBody(pc, q, bob);
      pc.stroke(7, 22 + bob, 4, 30 + Math.sin(phase) * 1, 0.6, body);
      const trumpet = st === 'trumpet';
      const hy = 18 + bob;
      pc.ellipse(41, hy, 8, 8, body, 0.2, 0.1);
      // ear flap
      const flap = f.walking ? Math.sin(phase) * 1.2 : idle * 1.2;
      pc.ellipse(36 - flap * 0.5, hy + 1, 5.5 + flap * 0.4, 7, shade(body, 0.15));
      pc.ellipse(37 - flap * 0.5, hy + 1, 3.5, 5, hex('#c8a0b0'));
      // trunk
      if (trumpet) {
        pc.stroke(47, hy + 2, 50, hy - 6, 2.2, body); pc.stroke(50, hy - 6, 52, hy - 11, 1.8, body);
        pc.rect(51, hy - 13, 3, 2, shade(body, 0.3));
      } else {
        const sw = Math.sin(phase * 0.7 + idle) * 1.5;
        pc.stroke(47, hy + 2, 49 + sw * 0.3, hy + 10, 2.2, body); pc.stroke(49 + sw * 0.3, hy + 10, 50 + sw, hy + 17, 1.7, body);
      }
      // tusk
      pc.stroke(45, hy + 5, 48, hy + 8, 0.8, hex('#fbf4e4'));
      eye(pc, 44, hy - 1, st === 'blink');
      break;
    }
    case 'turtle': {
      const hide = st === 'hide';
      const sh = hex('#4c8a3a');
      // legs
      if (!hide) {
        const s = f.walking ? Math.sin(phase) : 0;
        pc.rect(4 + Math.round(s), 9, 2, 2, hex('#9ac06a'));
        pc.rect(12 - Math.round(s), 9, 2, 2, hex('#9ac06a'));
        // head
        const hx = st === 'peek' ? 15 : 17;
        pc.ellipse(hx, 7, 2.5, 2, hex('#9ac06a'), 0.2);
        eye(pc, hx + 1, 7);
      }
      pc.ellipse(9, 6.5, 7, 4.5, sh, 0.25, 0.2);
      for (let y = 0; y < 12; y++) for (let x = 0; x < 20; x++) {
        if (pc.get(x, y) && ((x + (y % 2) * 2) % 4 === 0) && y < 9 && y > 2) pc.px(x, y, shade(sh, 0.3));
      }
      pc.hline(3, 15, 9, hex('#c8b070'));
      break;
    }
    case 'eagle': {
      const fly = st === 'fly';
      const body = hex('#6a4426');
      if (fly) {
        const up = f.frame % 4 < 2;
        pc.ellipse(12, 12, 6, 3, body, 0.2);
        const wy = up ? 3 : 18;
        pc.poly([[8, 11], [16, 11], [20, wy], [4, wy]], shade(body, up ? 0 : 0.2));
        pc.ellipse(19, 10, 3, 2.6, hex('#f6f2ea'), 0.15);
        pc.px(22, 10, hex('#f0c040')); pc.px(23, 11, hex('#f0c040'));
        eye(pc, 20, 10);
        pc.poly([[6, 12], [1, 10], [1, 14]], hex('#f6f2ea'));
      } else {
        // perched, facing right
        pc.ellipse(11, 13, 5, 7, body, 0.25, 0.1);
        pc.poly([[7, 9], [5, 19], [10, 17]], shade(body, 0.25)); // wing
        pc.ellipse(13, 6, 4, 3.8, hex('#f6f2ea'), 0.15);
        pc.rect(16, 6, 2, 1, hex('#f0c040')); pc.px(17, 7, hex('#f0c040')); pc.px(18, 7, hex('#c09020'));
        eye(pc, 15, 5, st === 'blink');
        pc.px(14, 4, INK); // fierce brow
        pc.rect(9, 19, 2, 2, hex('#f0c040')); pc.rect(12, 19, 2, 2, hex('#f0c040'));
        pc.poly([[8, 18], [4, 21], [10, 20]], hex('#f6f2ea')); // tail
        if (st === 'screech') { pc.px(19, 5, hex('#fff')); pc.px(20, 4, hex('#fff')); pc.px(20, 7, hex('#fff')); }
      }
      break;
    }
    case 'serpent': {
      // The pre-curse serpent: upright, smug, with four tiny legs. state 'cursed' removes them.
      const g = hex('#5aa04a'), gd = hex('#2f6a34'), belly = hex('#e8d890');
      const cursed = st === 'cursed';
      const sway = Math.sin(f.frame * 0.8) * 1;
      const talk = st === 'talk' && f.frame % 2 === 1;
      // tail coil on the ground
      pc.ellipse(13, 28, 10, 4, g, 0.3);
      pc.ellipse(13, 27, 6, 2, gd);
      // body S-curve rising
      const pts: [number, number][] = [];
      for (let i = 0; i <= 20; i++) {
        const t = i / 20;
        pts.push([16 + Math.sin(t * Math.PI * 1.5) * 4 + sway * t, 27 - t * 19]);
      }
      for (let i = 0; i < pts.length - 1; i++) pc.stroke(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], 2.6 - i * 0.04, g);
      for (let i = 2; i < pts.length - 2; i += 2) pc.px(pts[i][0] + 1.5, pts[i][1], belly);
      for (let i = 1; i < pts.length - 2; i += 3) pc.px(pts[i][0] - 1, pts[i][1], gd);
      // head
      const [hx, hy] = pts[pts.length - 1];
      pc.ellipse(hx + 2, hy - 1, 4.5, 3, g, 0.2, 0.2);
      pc.ellipse(hx + 5, hy, 2.4, 1.6, g);
      // eye with heavy lid (smug)
      pc.px(hx + 2, hy - 2, hex('#f8e040')); pc.px(hx + 3, hy - 2, INK); pc.hline(hx + 1, hx + 4, hy - 3, gd);
      if (talk) { pc.rect(hx + 4, hy + 1, 3, 1, hex('#6a1a2a')); pc.px(hx + 7, hy + 2, hex('#e04060')); pc.px(hx + 8, hy + 3, hex('#e04060')); }
      else pc.hline(hx + 3, hx + 6, hy + 1, gd);
      if (!cursed) {
        // tiny legs: two on the coil, two on the body. They are adorable and he is proud of them.
        const lw = f.walking ? Math.sin(phase) * 1 : 0;
        for (const [lx, ly, s] of [[7, 30, 1], [19, 30, -1], [15, 19, 1], [20, 15, -1]] as [number, number, number][]) {
          pc.stroke(lx, ly, lx + s * lw + (ly < 25 ? 3 : 0), ly + (ly < 25 ? 1 : 2), 0.6, gd);
          pc.px(lx + s * lw + (ly < 25 ? 3 : 0), ly + (ly < 25 ? 1 : 2), hex('#f0c080'));
        }
      }
      break;
    }
    case 'rabbit': {
      const hop = f.walking ? Math.round(Math.max(0, Math.sin(phase)) * -3) : 0;
      const c = hex('#c8b6a6');
      pc.ellipse(6, 9 + hop, 4.5, 3, c, 0.25);
      pc.ellipse(10, 6 + hop, 2.8, 2.5, c, 0.2);
      pc.rect(8, 1 + hop - idle, 1, 4, c); pc.rect(10, 1 + hop, 1, 4, shade(c, 0.15)); pc.px(10, 2 + hop, hex('#f0b0b8'));
      eye(pc, 11, 6 + hop);
      pc.disc(2, 8 + hop, 1.4, hex('#fffaf4'));
      pc.rect(8, 11 + hop, 3, 1, shade(c, 0.2));
      break;
    }
    case 'duck': {
      const c = hex('#f4e070');
      pc.ellipse(6, 9, 5, 3, c, 0.25);
      pc.ellipse(10, 4 + idle * 0.5, 2.6, 2.6, c, 0.2);
      pc.rect(12, 4, 2, 1, hex('#f08a30')); pc.rect(12, 5, 2, 1, hex('#d86a20'));
      eye(pc, 10, 3);
      pc.poly([[2, 8], [7, 7], [6, 11]], shade(c, 0.2));
      break;
    }
    case 'frog': {
      const c = hex('#5ab84a');
      const jump = f.walking ? Math.round(Math.max(0, Math.sin(phase)) * -3) : 0;
      pc.ellipse(5, 5 + jump, 4.5, 2.5, c, 0.3);
      pc.disc(3, 2 + jump, 1.5, c); pc.disc(7, 2 + jump, 1.5, c);
      pc.px(3, 2 + jump, INK); pc.px(7, 2 + jump, INK);
      pc.rect(1, 7 + jump, 2, 1, shade(c, 0.2)); pc.rect(8, 7 + jump, 2, 1, shade(c, 0.2));
      if (st === 'croak') pc.ellipse(5, 6 + jump, 2, 1.5, hex('#e8f0a0'));
      break;
    }
    case 'platypus': {
      const c = hex('#8a5a3a');
      pc.ellipse(10, 6, 7, 3.5, c, 0.25);
      pc.poly([[2, 5], [-2, 4], [-2, 8], [3, 8]], shade(c, 0.3)); // beaver tail
      pc.rect(16, 5, 5, 3, hex('#3a3a48')); pc.px(20, 5, hex('#5a5a68'));
      eye(pc, 15, 4);
      const s = f.walking ? Math.sin(phase) : 0;
      pc.rect(6 + Math.round(s), 9, 2, 1, hex('#e08a40')); pc.rect(13 - Math.round(s), 9, 2, 1, hex('#e08a40'));
      break;
    }
  }
  pc.outline(0.75);
  return pc;
}

export function animalFrame(kind: AnimalKind, f: AnimalFrame): Img {
  const n = f.walking ? f.frame % 8 : f.frame % (kind === 'serpent' ? 8 : 2);
  return cached(`a:${kind}:${f.walking ? 'w' : 'i'}${n}:${f.state ?? ''}`, () => drawAnimal(kind, { ...f, frame: n }));
}

/** Butterflies are tiny: drawn directly each frame. */
export function drawButterfly(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, color: string) {
  const open = Math.sin(t * 18) > 0;
  ctx.fillStyle = color;
  if (open) { ctx.fillRect(x - 2, y - 1, 2, 2); ctx.fillRect(x + 1, y - 1, 2, 2); }
  else { ctx.fillRect(x - 1, y - 1, 1, 2); ctx.fillRect(x + 1, y - 1, 1, 2); }
  ctx.fillStyle = '#2a1a2a';
  ctx.fillRect(x, y - 1, 1, 2);
}
void mix;
