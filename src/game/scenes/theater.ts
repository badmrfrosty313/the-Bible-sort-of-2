// The Theater: God's private screening room and the anthology's frame.
import { W, H } from '../../engine/core';
import { PixelCanvas, hex, rng, dither } from '../../engine/gfx';
import { drawText } from '../../engine/font';
import { StoryScene } from '../story';
import { G } from '../ctx';
import { SONGS } from '../music';
import { cached } from '../../art/sprites';
import { Figure, BeachArt } from './beach';
import { GOD } from '../../art/human';

const OPEN = { x: 70, y: 30, w: 340, h: 138 };

export class TheaterArt {
  t = 0;
  curtain = 1; // 1 closed .. 0 open
  spot = 0.6;
  buttonGlow = 0;
  god: Figure = { spec: GOD, x: 494, y: 226, dir: 'side', flip: true, action: 'none', eyes: 'open', mouth: 'closed', walking: false, rot: 0, visible: true, hold: 'mug' };
  beach = new BeachArt();
  screenContent: ((ctx: CanvasRenderingContext2D) => void) | null = null;

  static room(): HTMLCanvasElement {
    return cached('theater:room', () => {
      const pc = new PixelCanvas(W, H);
      // walls: dark damask
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const pat = ((x + (y >> 3) * 4) % 16 < 2 || (y % 16) < 1) && dither(x, y) > 0.4;
        pc.data[y * W + x] = pat ? hex('#3a1d33') : hex('#2a1426');
      }
      // the stage opening is transparent so the show behind it can be seen
      for (let y = OPEN.y; y < OPEN.y + OPEN.h; y++) for (let x = OPEN.x; x < OPEN.x + OPEN.w; x++) pc.data[y * W + x] = 0;
      // proscenium arch (gold)
      const gold = hex('#c8963c'), goldL = hex('#f0c86a'), goldD = hex('#7a5420');
      const ox = OPEN.x, oy = OPEN.y, ow = OPEN.w, oh = OPEN.h;
      pc.rect(ox - 16, oy - 16, ow + 32, 16, gold);
      pc.rect(ox - 16, oy, 16, oh + 10, gold);
      pc.rect(ox + ow, oy, 16, oh + 10, gold);
      pc.hline(ox - 16, ox + ow + 15, oy - 16, goldL); pc.hline(ox - 1, ox + ow, oy - 1, goldD);
      for (let y = oy; y < oy + oh + 10; y++) { pc.px(ox - 16, y, goldL); pc.px(ox - 1, y, goldD); pc.px(ox + ow, y, goldD); pc.px(ox + ow + 15, y, goldL); }
      for (let x = ox - 12; x < ox + ow + 12; x += 8) { pc.rect(x, oy - 11, 4, 6, goldD); pc.rect(x + 1, oy - 10, 2, 2, goldL); }
      // keystone with an eye-in-a-cloud crest
      pc.rect(W / 2 - 14, oy - 22, 28, 20, gold); pc.rect(W / 2 - 13, oy - 21, 26, 1, goldL);
      pc.ellipse(W / 2, oy - 12, 8, 4, hex('#fbf6ee')); pc.disc(W / 2, oy - 12, 2.5, hex('#3a78c8')); pc.px(W / 2, oy - 12, hex('#22142c'));
      // stage floor
      for (let y = oy + oh; y < oy + oh + 26; y++) for (let x = ox - 30; x < ox + ow + 30; x++) {
        const t = (y - (oy + oh)) / 26;
        const spread = 30 * t;
        if (x < ox - spread || x > ox + ow + spread) continue;
        const plank = Math.floor((x - W / 2) / (14 + t * 6));
        let c = (plank & 1) ? hex('#8a5a34') : hex('#7a4e2e');
        if (Math.abs(((x - W / 2) % (14 + t * 6))) < 1) c = hex('#4a2a18');
        pc.px(x, y, c);
      }
      pc.hline(ox - 30, ox + ow + 30, oy + oh + 26, hex('#2a1408'));
      pc.rect(ox - 30, oy + oh + 27, ow + 60, 6, hex('#3a2010'));
      // stage door on the left wall
      pc.rect(10, 120, 34, 80, hex('#5a3420')); pc.rect(12, 122, 30, 78, hex('#7a4a2c'));
      pc.rect(15, 126, 24, 30, hex('#6a3e24')); pc.rect(15, 162, 24, 32, hex('#6a3e24'));
      pc.disc(37, 162, 1.5, gold);
      pc.rect(13, 108, 28, 9, hex('#22142c')); pc.rect(14, 109, 26, 7, hex('#e8d8b0'));
      // auditorium seats (foreground rows)
      for (let row = 0; row < 2; row++) {
        const y0 = 224 + row * 22;
        for (let x = -10 + row * 12; x < W; x += 26) {
          pc.rect(x, y0, 22, 30, hex('#5a1424')); pc.rect(x + 1, y0 + 1, 20, 4, hex('#8a2438')); pc.rect(x + 2, y0 + 2, 18, 1, hex('#b03a4a'));
          pc.rect(x, y0 + 5, 22, 1, hex('#2a0812'));
        }
      }
      pc.outline(0.7);
      return pc;
    });
  }

  drawCurtains(ctx: CanvasRenderingContext2D) {
    const { x, y, w, h } = OPEN;
    const close = this.curtain;
    const half = w / 2;
    const cw = 14 + close * (half - 14);
    for (const side of [0, 1]) {
      const x0 = side === 0 ? x : x + w - cw;
      for (let i = 0; i < cw; i++) {
        const gx = side === 0 ? i : cw - i;
        const fold = Math.sin((gx / 11) * Math.PI * 2 + Math.sin(this.t * 0.8 + side) * 0.3 * close);
        const l = 0.5 + fold * 0.35;
        ctx.fillStyle = `rgb(${Math.round(110 + l * 80)},${Math.round(14 + l * 18)},${Math.round(30 + l * 20)})`;
        ctx.fillRect(Math.round(x0 + i), y, 1, h);
      }
      const ex = side === 0 ? x + cw - 1 : x + w - cw;
      ctx.fillStyle = '#e0b04a'; ctx.fillRect(Math.round(ex), y, 1, h);
    }
    // valance
    ctx.fillStyle = '#6a0c20'; ctx.fillRect(x, y, w, 10);
    for (let i = 0; i < w; i += 20) { ctx.fillStyle = '#8a1430'; ctx.beginPath(); ctx.ellipse(x + i + 10, y + 9, 10, 6, 0, 0, Math.PI); ctx.fill(); }
    ctx.fillStyle = '#e0b04a'; for (let i = 0; i < w; i += 20) ctx.fillRect(x + i + 9, y + 14, 2, 3);
  }

  draw(ctx: CanvasRenderingContext2D) {
    // stage interior (behind curtains)
    const { x, y, w, h } = OPEN;
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.fillStyle = '#0a0612'; ctx.fillRect(x, y, w, h);
    if (this.screenContent) { ctx.translate(x - (W - w) / 2, y - (H - h) / 2 + 10); this.screenContent(ctx); }
    ctx.restore();
    ctx.drawImage(TheaterArt.room(), 0, 0);
    this.drawCurtains(ctx);
    drawText(ctx, 'STAGE', 27, 109, { align: 'center', color: '#3a1a0a', shadow: null });
    // footlights
    for (let i = 0; i < 12; i++) {
      const lx = x + 10 + i * (w - 20) / 11;
      const fl = 0.7 + Math.sin(this.t * 3 + i) * 0.05;
      ctx.fillStyle = `rgba(255,230,160,${0.12 * fl})`; ctx.beginPath(); ctx.ellipse(lx, y + h + 2, 12, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff2c0'; ctx.fillRect(Math.round(lx) - 1, y + h + 1, 3, 2);
    }
    // spotlight cone
    if (this.spot > 0) {
      ctx.save(); ctx.globalAlpha = this.spot * 0.18;
      const grd = ctx.createLinearGradient(0, 0, 0, y + h);
      grd.addColorStop(0, 'rgba(255,240,200,0)'); grd.addColorStop(1, 'rgba(255,240,200,1)');
      ctx.fillStyle = grd;
      ctx.beginPath(); ctx.moveTo(W / 2 - 6, 0); ctx.lineTo(W / 2 + 6, 0); ctx.lineTo(W / 2 + 60, y + h); ctx.lineTo(W / 2 - 60, y + h); ctx.fill();
      ctx.restore();
    }
    // God and the desk (desk drawn in front of God)
    this.beach.t = this.t;
    this.beach.drawFigure(ctx, this.god, Math.floor(this.t * 1.2) % 2);
    drawDesk(ctx, 350, 216, this.buttonGlow, this.t);
    // auditorium dimness
    ctx.fillStyle = 'rgba(10,4,20,0.15)'; ctx.fillRect(0, 0, W, H);
  }
}

export function drawDesk(ctx: CanvasRenderingContext2D, x: number, y: number, glow: number, t: number) {
  const img = cached('theater:desk', () => {
    const pc = new PixelCanvas(110, 46);
    pc.rect(0, 8, 110, 38, hex('#5a3420')); pc.rect(2, 10, 106, 2, hex('#8a5a34'));
    pc.rect(0, 4, 110, 6, hex('#3a3a4a')); pc.rect(1, 4, 108, 1, hex('#6a6a7a'));
    for (let i = 0; i < 9; i++) pc.rect(6 + i * 7, 5, 4, 2, [hex('#e84a3a'), hex('#3ae86a'), hex('#e8c03a')][i % 3]);
    pc.rect(80, 0, 3, 6, hex('#9a9aaa')); pc.disc(81, 0, 1.6, hex('#d8d8e8'));
    for (let i = 0; i < 4; i++) { pc.rect(10 + i * 24, 18, 18, 22, hex('#6a3e24')); pc.rect(11 + i * 24, 19, 16, 1, hex('#8a5a34')); }
    pc.outline(0.8);
    return pc;
  });
  ctx.drawImage(img, x, y);
  // the Big Red Button
  ctx.fillStyle = '#22142c'; ctx.fillRect(x + 92, y - 1, 12, 6);
  ctx.fillStyle = glow > 0 ? '#ff6a5a' : '#c8302a'; ctx.fillRect(x + 93, y - 2 + (glow > 0.5 ? 1 : 0), 10, 4);
  ctx.fillStyle = '#ff9a8a'; ctx.fillRect(x + 94, y - 2 + (glow > 0.5 ? 1 : 0), 4, 1);
  if (glow > 0) { ctx.fillStyle = `rgba(255,90,70,${glow * 0.3})`; ctx.beginPath(); ctx.arc(x + 98, y, 9, 0, Math.PI * 2); ctx.fill(); }
  // blinking lights
  if (Math.floor(t * 2) % 2) { ctx.fillStyle = '#9aff9a'; ctx.fillRect(x + 12, y + 5, 2, 1); }
}

export class Theater extends StoryScene {
  dialogueSide = 'top' as const;
  name = 'theater';
  art = new TheaterArt();
  constructor(private mode: string = 'intro') { super(); }
  protected async run() {
    G.checkpoint('theater_intro');
    const g = this.art.god;
    this.music(null);
    this.art.spot = 0;
    this.sfx('applause', { vol: 0.25 });
    await this.wait(1.2);
    this.art.spot = 1;
    this.sfx('curtain', { vol: 0.5 });
    // God enters from the right, mug in hand, and sits at the desk.
    g.walking = true; g.flip = true;
    const walk = async (tx: number) => { while (Math.abs(g.x - tx) > 1) { g.x += Math.sign(tx - g.x) * 0.9; await this.wait(1 / 60); } g.x = tx; };
    await walk(420);
    g.walking = false; g.action = 'chair'; g.dir = 'side';
    await this.wait(0.6);
    this.music(SONGS.THEATER, 2);
    await this.say('god', 'Right.', { expr: 'neutral' });
    await this.say('god', "You're probably wondering what that was.", { expr: 'neutral' });
    await this.say('god', 'That was Day Seven. My day off.', { expr: 'tired' });
    await this.say('god', 'It went great. For about four minutes.', { expr: 'tired' });
    g.action = 'chair-sip'; this.sfx('sip'); await this.wait(0.9); g.action = 'chair';
    await this.say('god', 'Let me back up.', { expr: 'neutral' });
    await this.say('god', '[p]...Way up.', { expr: 'think' });
    await this.say('god', 'Before the beach. Before the chair. Before the mug.', { expr: 'neutral' });
    await this.say('god', 'Okay, the mug was very early.', { expr: 'embarrassed' });
    const c = await this.choose(['Nice mug.', 'Who gave you that mug?', 'Just get on with it.'], { left: true });
    if (c === 0) await this.say('god', 'Thank you. It says [g]World\'s Greatest Creator[/g]. Which is accurate. Statistically.', { expr: 'proud' });
    else if (c === 1) {
      await this.say('god', 'I bought it for myself.', { expr: 'neutral' });
      await this.say('god', 'There was nobody else around to buy it for me.', { expr: 'sad' });
      await this.say('god', "That's sort of the whole problem we're about to solve.", { expr: 'think' });
    } else await this.say('god', "Wow. Okay. Six days of work and the audience wants me to hurry.", { expr: 'annoyed' });
    await this.say('god', 'In the beginning, there was nothing.', { expr: 'neutral' });
    await this.say('god', 'Which, honestly? Very relaxing. Great acoustics.', { expr: 'happy' });
    await this.say('god', 'Then I had an idea.', { expr: 'sly' });
    await this.wait(0.4);
    this.art.buttonGlow = 1;
    this.sfx('buzz');
    G.game.shake(2);
    await this.wait(0.5);
    this.music(null, 1.5);
    this.sfx('curtain');
    for (let i = 0; i <= 60; i++) { this.art.curtain = 1 - i / 60; await this.wait(1 / 60); }
    await this.wait(0.6);
    G.store.markChapter('creation');
    G.goto('creation', undefined, 'fade', 1.0);
  }
  tick(dt: number) {
    this.art.t += dt;
    this.art.buttonGlow = Math.max(0, this.art.buttonGlow - dt * 1.5);
  }
  drawScene(ctx: CanvasRenderingContext2D) { this.art.draw(ctx); }
}

/** Picture-in-picture "theater cam" used when God comments from outside the story. */
export function drawTheaterCam(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, god: Figure, beach: BeachArt) {
  const w = 118, h = 70;
  ctx.save();
  ctx.fillStyle = '#22142c'; ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#c8963c'; ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.fillStyle = '#2a1426'; ctx.fillRect(x, y, w, h);
  // curtain backdrop
  for (let i = 0; i < w; i++) { const l = 0.5 + Math.sin(i / 6) * 0.35; ctx.fillStyle = `rgb(${Math.round(90 + l * 70)},${Math.round(12 + l * 14)},${Math.round(26 + l * 16)})`; ctx.fillRect(x + i, y, 1, h - 20); }
  const f: Figure = { ...god, x: x + 70, y: y + 62 };
  beach.t = t;
  beach.drawFigure(ctx, f, Math.floor(t * 1.2) % 2);
  drawDesk(ctx, x + 30, y + 54, 0, t);
  ctx.restore();
  ctx.fillStyle = '#e83a3a'; if (Math.floor(t * 2) % 2) ctx.fillRect(x + 4, y + 4, 3, 3);
  drawText(ctx, 'THEATER', x + 10, y + 3, { color: '#fff2c0' });
}
void rng;
