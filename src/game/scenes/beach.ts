// The beach of the seventh day: cold open, title screen backdrop and epilogue.
import { W, H } from '../../engine/core';
import { PixelCanvas, hex, mix, dither, rng, noise2 } from '../../engine/gfx';
import { tree, prop } from '../../art/env';
import { drawRockShape } from '../../art/portraits';
import { drawText } from '../../engine/font';
import { humanFrame } from '../../art/sprites';
import { GOD, ADAM, HumanSpec } from '../../art/human';
import type { Action, Eyes, Mouth, Dir } from '../../art/human';
import { cached } from '../../art/sprites';

export interface Figure {
  spec: HumanSpec; x: number; y: number; dir: Dir; flip: boolean; action: Action; eyes: Eyes; mouth: Mouth;
  walking: boolean; rot: number; visible: boolean; hold?: string; talking?: boolean;
}

export class BeachArt {
  t = 0;
  palmShake = 0;
  sky: HTMLCanvasElement;
  sand: HTMLCanvasElement;
  god: Figure = { spec: GOD, x: 196, y: 198, dir: 'side', flip: false, action: 'chair', eyes: 'closed', mouth: 'closed', walking: false, rot: 0, visible: true, hold: 'mug' };
  adam: Figure & { vy: number; swing: number; hanging: boolean; z: number } = { spec: ADAM, x: 124, y: 40, dir: 'down', flip: false, action: 'armsup', eyes: 'wide', mouth: 'o', walking: false, rot: Math.PI, visible: false, vy: 0, swing: 0, hanging: false, z: 0 };
  vineTop = { x: 122, y: 50 };
  mugOnSand = false;
  sunY = 116;
  dusk = 0; // 0 sunset, 1 night (used for the epilogue)

  constructor() {
    this.sky = this.paintSky();
    this.sand = this.paintSand();
  }

  private paintSky() {
    const pc = new PixelCanvas(W, 120);
    const stops = ['#2a1d4e', '#4a2a6a', '#8a3a72', '#d0566a', '#f08a5a', '#ffc070', '#ffe0a0'].map((c) => hex(c));
    for (let y = 0; y < 120; y++) for (let x = 0; x < W; x++) {
      const t = Math.min(0.999, Math.pow(y / 118, 1.1)) * (stops.length - 1);
      const i = Math.floor(t), f = t - i;
      const c = dither(x, y) < f ? stops[i + 1] : stops[i];
      pc.data[y * W + x] = c;
    }
    // stars in the upper sky
    const R = rng(7);
    for (let i = 0; i < 60; i++) { const x = Math.floor(R() * W), y = Math.floor(R() * 50); pc.px(x, y, hex('#ffffff', 120 + Math.floor(R() * 120))); }
    // clouds: soft lit layers
    for (const [cx, cy, s] of [[70, 50, 1], [280, 36, 1.3], [410, 66, 0.9], [200, 84, 0.7]] as [number, number, number][]) {
      for (let i = 0; i < 9; i++) {
        const x = cx + (i - 4) * 9 * s, y = cy + Math.sin(i * 1.7) * 3 * s;
        pc.ellipse(x, y, 10 * s, 4.5 * s, hex('#c85a7a'));
      }
      for (let i = 0; i < 9; i++) {
        const x = cx + (i - 4) * 9 * s, y = cy + Math.sin(i * 1.7) * 3 * s - 1;
        pc.ellipse(x, y - 1, 9 * s, 3.2 * s, hex('#f09a8a'));
      }
      for (let i = 1; i < 8; i++) pc.hline(cx + (i - 4) * 9 * s - 5, cx + (i - 4) * 9 * s + 4, cy + Math.sin(i * 1.7) * 3 * s + 3 * s, hex('#ffd0a0'));
    }
    // distant islands
    const isl = hex('#5a2a5a'), isl2 = hex('#7a3a62');
    for (let x = 0; x < W; x++) {
      const h1 = x > 330 ? Math.max(0, 22 - Math.abs(x - 420) * 0.45 + noise2(x / 6, 1, 3) * 6) : 0;
      const h2 = x > 200 && x < 300 ? Math.max(0, 8 - Math.abs(x - 250) * 0.16 + noise2(x / 5, 2, 4) * 4) : 0;
      for (let y = 0; y < h1; y++) pc.px(x, 118 - y, y > h1 - 2 ? isl2 : isl);
      for (let y = 0; y < h2; y++) pc.px(x, 118 - y, mix(isl, hex('#c8607a'), 0.4));
    }
    return pc.toCanvas();
  }
  private paintSand() {
    const pc = new PixelCanvas(W, 115);
    const s1 = hex('#e8b878'), s2 = hex('#d8a060'), s3 = hex('#f4cc8c'), wet = hex('#b88858');
    for (let y = 0; y < 115; y++) for (let x = 0; x < W; x++) {
      const n = noise2(x / 4, y / 2, 11) + (y / 115) * 0.3;
      let c = n > 0.75 ? s3 : n < 0.35 ? s2 : s1;
      if (y < 6) c = mix(wet, c, y / 6);
      pc.data[y * W + x] = c;
    }
    const R = rng(3);
    for (let i = 0; i < 14; i++) { const x = R() * W, y = 15 + R() * 90; pc.ellipse(x, y, 2, 1.2, hex('#f8e8e0')); pc.px(x, y, hex('#e0a0a0')); }
    // footprints from the chair toward the water (God went for a paddle earlier)
    for (let i = 0; i < 8; i++) { const x = 232 + i * 13, y = 40 - i * 3.5 + (i % 2) * 3; pc.ellipse(x, y, 2, 1, s2); }
    return pc.toCanvas();
  }

  update(dt: number) {
    this.t += dt;
    this.palmShake *= Math.pow(0.04, dt);
    const a = this.adam;
    if (a.visible && !a.hanging) {
      a.vy += 420 * dt;
      a.y += a.vy * dt;
      if (a.y >= 118) { a.y = 118; a.hanging = true; a.vy = 0; a.swing = 0.6; }
    }
    if (a.hanging) a.swing *= Math.pow(0.6, dt);
  }

  drawBack(ctx: CanvasRenderingContext2D) {
    ctx.drawImage(this.sky, 0, 0);
    // sun with glow
    const sx = 400, sy = this.sunY;
    ctx.save();
    for (let r = 40; r > 18; r -= 6) { ctx.fillStyle = `rgba(255,220,140,${0.05})`; ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#ffe8a0'; ctx.beginPath(); ctx.arc(sx, sy, 17, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff6d0'; ctx.beginPath(); ctx.arc(sx - 3, sy - 3, 11, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // sea
    const seaTop = 118;
    for (let y = seaTop; y < 158; y++) {
      const t = (y - seaTop) / 40;
      ctx.fillStyle = `rgb(${Math.round(90 - t * 40)},${Math.round(70 + t * 50)},${Math.round(130 + t * 30)})`;
      ctx.fillRect(0, y, W, 1);
    }
    // sun reflection & wave glints
    for (let y = seaTop + 1; y < 158; y += 2) {
      const t = (y - seaTop) / 40;
      const w = 14 + t * 40;
      const off = Math.sin(this.t * 2 + y * 0.7) * 4;
      ctx.fillStyle = `rgba(255,220,150,${0.65 - t * 0.4})`;
      for (let k = 0; k < 3; k++) {
        const segX = sx - w / 2 + ((y * 37 + k * 23 + Math.floor(this.t * 3) * 7) % Math.max(1, Math.floor(w)));
        ctx.fillRect(Math.round(segX + off), y, 3 + (k % 2) * 4, 1);
      }
    }
    for (let i = 0; i < 40; i++) {
      const y = seaTop + 3 + ((i * 13) % 36);
      const x = ((i * 97 + this.t * (8 + (i % 5) * 3)) % (W + 40)) - 20;
      ctx.fillStyle = 'rgba(200,230,255,0.35)';
      ctx.fillRect(Math.round(x), y, 4 + (i % 3) * 2, 1);
    }
    // rolling waves toward shore
    for (let k = 0; k < 3; k++) {
      const ph = (this.t * 0.25 + k / 3) % 1;
      const y = 146 + ph * 12;
      ctx.fillStyle = `rgba(240,250,255,${0.5 * Math.sin(ph * Math.PI)})`;
      for (let x = 0; x < W; x += 2) {
        const yy = y + Math.sin(x * 0.04 + k * 2 + this.t) * 1.5;
        ctx.fillRect(x, Math.round(yy), 2, 1);
      }
    }
    ctx.drawImage(this.sand, 0, 157);
    // shoreline foam: advances and recedes
    const surge = Math.sin(this.t * 0.8) * 4;
    ctx.fillStyle = 'rgba(120,170,200,0.55)';
    for (let x = 0; x < W; x++) { const yy = 159 + surge + Math.sin(x * 0.05 + this.t) * 2; ctx.fillRect(x, 157, 1, Math.max(1, Math.round(yy - 157))); }
    ctx.fillStyle = '#f4fbff';
    for (let x = 0; x < W; x += 1) { const yy = 159 + surge + Math.sin(x * 0.05 + this.t) * 2; if ((x + Math.floor(this.t * 6)) % 7 !== 0) ctx.fillRect(x, Math.round(yy), 1, 1); }
    if (this.dusk > 0) { ctx.fillStyle = `rgba(20,10,50,${this.dusk * 0.55})`; ctx.fillRect(0, 0, W, H); }
  }

  drawFigure(ctx: CanvasRenderingContext2D, f: Figure, frame = 0) {
    if (!f.visible) return;
    const talkMouth: Mouth = f.talking ? (Math.floor(this.t * 9) % 2 ? 'open' : 'closed') : f.mouth;
    const img = humanFrame(f.spec, { dir: f.dir, walking: f.walking, frame: f.walking ? Math.floor(this.t * 10) : frame, action: f.action, eyes: f.eyes, mouth: talkMouth, holdColor: f.hold });
    ctx.save();
    ctx.translate(Math.round(f.x), Math.round(f.y));
    if (f.rot) ctx.rotate(f.rot);
    if (f.flip) ctx.scale(-1, 1);
    ctx.drawImage(img, -16, -46);
    ctx.restore();
  }

  drawMid(ctx: CanvasRenderingContext2D) {
    // palms behind God
    const shake = Math.round(Math.sin(this.t * 40) * this.palmShake);
    for (const [x, sd] of [[300, 2], [330, 5], [470, 9]] as [number, number][]) ctx.drawImage(tree('palm', sd, Math.floor(this.t * 1.1 + sd)), x, 74);
    ctx.drawImage(tree('bigpalm', 4, Math.floor(this.t * 1.2 + 1)), -70, 30);
    ctx.drawImage(tree('bigpalm', 3, Math.floor(this.t * 1.2)), 50 + shake, 12);
    // vines hanging from the palm canopy
    const a = this.adam;
    if (a.visible) {
      const sw = Math.sin(this.t * 2.2) * a.swing * 10;
      const ax = a.x + sw;
      ctx.strokeStyle = '#3f7a3a'; ctx.lineWidth = 1;
      for (const off of [-2, 1, 3]) {
        ctx.beginPath(); ctx.moveTo(this.vineTop.x + off * 2, this.vineTop.y);
        ctx.quadraticCurveTo(this.vineTop.x + off * 3 + sw * 0.5, a.y - 30 + off, ax + off, a.y - 4);
        ctx.stroke();
      }
      for (let i = 0; i < 6; i++) { ctx.fillStyle = i % 2 ? '#5aa04a' : '#3f7a3a'; ctx.fillRect(Math.round(ax - 4 + i * 1.5), Math.round(a.y - 6 + (i % 3)), 2, 2); }
      const f: Figure = { ...a, x: ax, y: a.y - 4, rot: Math.PI + Math.sin(this.t * 2.2) * a.swing * 0.25 };
      this.drawFigure(ctx, f);
    }
  }

  crab = { x: 330, dir: 1 };
  drawFront(ctx: CanvasRenderingContext2D) {
    ctx.drawImage(beachDeco(), 0, 157);
    // the crab scuttles sideways (obviously)
    this.crab.x += this.crab.dir * 0.25;
    if (this.crab.x > 440 || this.crab.x < 250) this.crab.dir *= -1;
    const cxp = Math.round(this.crab.x), cyp = 226, leg = Math.floor(this.t * 8) % 2;
    ctx.fillStyle = '#22142c'; ctx.fillRect(cxp - 4, cyp - 3, 9, 4);
    ctx.fillStyle = '#e0503a'; ctx.fillRect(cxp - 3, cyp - 3, 7, 3);
    ctx.fillStyle = '#ff8a6a'; ctx.fillRect(cxp - 2, cyp - 3, 3, 1);
    ctx.fillStyle = '#c03a2a'; for (const dx of [-4, -3, 3, 4]) ctx.fillRect(cxp + dx, cyp + (leg ^ (dx > 0 ? 1 : 0)), 1, 1);
    ctx.fillStyle = '#e0503a'; ctx.fillRect(cxp - 5, cyp - 5, 2, 2); ctx.fillRect(cxp + 4, cyp - 5, 2, 2);
    ctx.fillStyle = '#22142c'; ctx.fillRect(cxp - 1, cyp - 5, 1, 2); ctx.fillRect(cxp + 1, cyp - 5, 1, 2);
    // DO NOT DISTURB sign
    const sx = this.god.x + 30, sy = this.god.y - 2;
    ctx.fillStyle = '#5a3420'; ctx.fillRect(sx + 9, sy - 16, 2, 17);
    ctx.fillStyle = '#22142c'; ctx.fillRect(sx - 1, sy - 26, 22, 13);
    ctx.fillStyle = '#d8b07a'; ctx.fillRect(sx, sy - 25, 20, 11);
    ctx.fillStyle = '#7a4a28'; ctx.fillRect(sx + 1, sy - 22, 18, 1); ctx.fillRect(sx + 1, sy - 18, 18, 1);
    ctx.fillStyle = '#c0302a'; ctx.fillRect(sx + 2, sy - 24, 16, 1);
    // chair + God
    ctx.drawImage(prop('chair'), Math.round(this.god.x - 18), Math.round(this.god.y - 25));
    this.drawFigure(ctx, this.god, Math.floor(this.t * 1.2) % 2);
    if (this.mugOnSand) ctx.drawImage(prop('mug'), Math.round(this.god.x + 16), Math.round(this.god.y - 7));
    // foreground beach flora (frames the shot)
    ctx.drawImage(fgPlants(), 0, H - 34);
  }
}

function fgPlants() {
  return cached('beach:fg2', () => {
    const pc = new PixelCanvas(W, 40);
    const leaf = hex('#2f6a3a'), leaf2 = hex('#4a8a3a'), leaf3 = hex('#6aa84a');
    // hibiscus bushes in the corners
    for (const [bx, by, r] of [[18, 34, 20], [56, 38, 14], [462, 34, 22], [420, 40, 12]] as [number, number, number][]) {
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        pc.disc(bx + Math.cos(a) * r * 0.6, by + Math.sin(a) * r * 0.35, r * 0.45, i % 2 ? leaf : leaf2);
      }
      for (let i = 0; i < 5; i++) pc.disc(bx - r * 0.4 + i * r * 0.2, by - r * 0.35 + (i % 2) * 3, 1.6, leaf3);
    }
    for (const [x, y] of [[10, 24], [30, 20], [52, 30], [450, 20], [472, 26], [428, 32]]) {
      pc.disc(x, y, 3, hex('#e8405a')); pc.disc(x - 1, y - 1, 1.5, hex('#ff7a8a')); pc.px(x, y, hex('#ffe060'));
    }
    // dune grass
    const R = rng(12);
    for (let i = 0; i < 16; i++) {
      const x = 90 + R() * 300, h = 4 + R() * 6;
      if (x > 150 && x < 330 && R() > 0.3) continue;
      for (let k = -1; k <= 1; k++) pc.stroke(x, 39, x + k * 2 + 1, 39 - h, 0.5, k === 0 ? leaf2 : leaf3);
    }
    pc.outline(0.8);
    return pc;
  });
}

function beachDeco() {
  return cached('beach:deco', () => {
    const pc = new PixelCanvas(W, 115);
    for (const [x, y, rx, ry] of [[300, 62, 9, 5], [318, 66, 5, 3], [440, 48, 11, 6], [150, 92, 6, 4], [388, 96, 7, 4]] as [number, number, number, number][]) drawRockShape(pc, x, y, rx, ry);
    // a sandcastle someone built and abandoned
    const sc = hex('#e0b070'), scD = hex('#b88850');
    pc.rect(352, 28, 18, 8, sc); pc.rect(350, 24, 5, 12, sc); pc.rect(367, 24, 5, 12, sc); pc.rect(358, 20, 6, 16, sc);
    for (const x of [350, 352, 354, 367, 369, 371, 358, 360, 362]) pc.px(x, x >= 358 && x <= 362 ? 19 : 23, sc);
    pc.rect(360, 31, 2, 5, scD); pc.px(361, 17, hex('#d84a3a')); pc.px(361, 18, hex('#8a6a4a'));
    pc.outline(0.8);
    return pc;
  });
}
