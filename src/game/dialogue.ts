// Dialogue box with portraits, typewriter, voice blips, inline effects and choices.
//
// Markup:  [s]shaky[/s]  [w]wavy[/w]  [r]red[/r]  [g]gold[/g]  [q]quiet/grey[/q]  [p] = pause
import { drawChar, charWidth, drawText, textWidth, LINE_H } from '../engine/font';
import { W, H } from '../engine/core';
import { portrait, Expr, PortraitId, PORTRAIT } from '../art/portraits';
import { panel, UI } from './ui';
import { G } from './ctx';

export interface Speaker { name: string; portrait?: PortraitId; voice: number; wave?: OscillatorType; color: string; voiceVol?: number }
export const SPEAKERS: Record<string, Speaker> = {
  god: { name: 'GOD', portrait: 'god', voice: 140, wave: 'triangle', color: '#ffe08a' },
  godoff: { name: 'GOD (offscreen)', voice: 140, wave: 'triangle', color: '#ffe08a' },
  godfar: { name: 'GOD (impossibly distant)', voice: 160, wave: 'triangle', color: '#ffe08a', voiceVol: 0.4 },
  godtheater: { name: 'GOD (from the theater)', portrait: 'god', voice: 140, wave: 'triangle', color: '#ffe08a' },
  adam: { name: 'ADAM', portrait: 'adam', voice: 210, wave: 'square', color: '#ffb070' },
  eve: { name: 'EVE', portrait: 'eve', voice: 330, wave: 'square', color: '#ff9a8a' },
  serpent: { name: 'SERPENT', portrait: 'serpent', voice: 260, wave: 'sawtooth', color: '#9ae07a', voiceVol: 0.6 },
  cow: { name: 'COW', portrait: 'cow', voice: 110, wave: 'sawtooth', color: '#e8e0d0' },
  lion: { name: 'LION', portrait: 'lion', voice: 80, wave: 'sawtooth', color: '#e8b060' },
  elephant: { name: 'ELEPHANT', portrait: 'elephant', voice: 90, wave: 'sawtooth', color: '#b8b0d0' },
  eagle: { name: 'EAGLE', portrait: 'eagle', voice: 900, wave: 'sawtooth', color: '#f0e0c0' },
  jeff: { name: 'JEFF', portrait: 'eagle', voice: 900, wave: 'sawtooth', color: '#f0e0c0' },
  turtle: { name: 'TURTLE', portrait: 'turtle', voice: 300, wave: 'sine', color: '#9ad07a' },
  rock: { name: 'ROCK', portrait: 'rock', voice: 0, color: '#b0a8b8' },
  narrator: { name: '', voice: 0, color: '#f4ead2' },
  sign: { name: '', voice: 0, color: '#f4ead2' },
  angel: { name: 'CHERUB', voice: 520, wave: 'sine', color: '#a8d8ff' },
  usher: { name: 'STAGEHAND', voice: 180, wave: 'square', color: '#c8b0ff' },
};

type Glyph = { ch: string; fx: string; pause: number };

function parse(text: string): Glyph[] {
  const out: Glyph[] = [];
  const stack: string[] = [];
  let i = 0;
  while (i < text.length) {
    if (text[i] === '[') {
      const end = text.indexOf(']', i);
      if (end > i) {
        const tag = text.slice(i + 1, end);
        i = end + 1;
        if (tag === 'p') { if (out.length) out[out.length - 1].pause += 0.45; continue; }
        if (tag.startsWith('/')) stack.pop();
        else stack.push(tag);
        continue;
      }
    }
    const ch = text[i++];
    let pause = 0;
    if ('.!?'.includes(ch) && text[i] !== '.' && text[i] !== '!' && text[i] !== '?') pause = 0.22;
    else if (ch === ',') pause = 0.1;
    else if (ch === '…') pause = 0.35;
    out.push({ ch, fx: stack.join(','), pause });
  }
  return out;
}

export interface SayOpts { expr?: Expr; offscreen?: boolean; auto?: number; speed?: number; noPortrait?: boolean; side?: 'top' | 'bottom' }

interface Line {
  speaker: Speaker;
  glyphs: Glyph[];
  pages: Glyph[][][]; // pages -> lines -> glyphs
  page: number;
  shown: number; // chars shown in current page
  timer: number;
  opts: SayOpts;
  resolve: () => void;
  done: boolean;
  doneT: number;
}

interface Choice {
  options: string[];
  index: number;
  resolve: (i: number) => void;
  timeout?: number;
  onTimeout?: () => void;
  t: number;
  title?: string;
  left?: boolean;
}

export class Dialogue {
  line: Line | null = null;
  choice: Choice | null = null;
  private blipCount = 0;
  open = 0; // open animation 0..1
  history: { name: string; text: string }[] = [];

  closedAt = -1;
  lastSide: 'top' | 'bottom' = 'bottom';
  get active() { return !!this.line || !!this.choice; }
  /** True on the frame a line/choice closed: the same key press must not also act in the world. */
  get justClosed() { return this.closedAt === G.game.frame; }

  say(speakerId: string, text: string, opts: SayOpts = {}): Promise<void> {
    const speaker = SPEAKERS[speakerId] ?? { name: speakerId.toUpperCase(), voice: 200, color: UI.text };
    const glyphs = parse(text);
    const large = G.settings.largeText;
    const hasPortrait = !!speaker.portrait && !opts.noPortrait;
    const maxW = (hasPortrait ? W - 96 : W - 44) / (large ? 2 : 1);
    const pages = layout(glyphs, maxW, large ? 2 : 3);
    this.history.push({ name: speaker.name, text: glyphs.map((g) => g.ch).join('') });
    if (this.history.length > 60) this.history.shift();
    return new Promise((resolve) => {
      this.line = { speaker, glyphs, pages, page: 0, shown: 0, timer: 0, opts, resolve, done: false, doneT: 0 };
    });
  }

  choose(options: string[], opts: { timeout?: number; onTimeout?: () => void; title?: string; left?: boolean } = {}): Promise<number> {
    return new Promise((resolve) => {
      this.choice = { options, index: 0, resolve, timeout: opts.timeout, onTimeout: opts.onTimeout, t: 0, title: opts.title, left: opts.left };
    });
  }

  update(dt: number) {
    const inp = G.game.input;
    const skipping = inp.held('skip');
    this.open = Math.min(1, this.open + dt * (this.active ? 8 : -8));
    if (!this.active) { this.open = Math.max(0, this.open - dt * 8); return; }
    if (this.choice) {
      const c = this.choice;
      c.t += dt;
      if (c.timeout && c.onTimeout && c.t > c.timeout) { const f = c.onTimeout; c.onTimeout = undefined; f(); }
      if (inp.nav('down')) { c.index = (c.index + 1) % c.options.length; G.game.audio.sfx('cursor'); }
      if (inp.nav('up')) { c.index = (c.index - 1 + c.options.length) % c.options.length; G.game.audio.sfx('cursor'); }
      if (inp.pressed('confirm')) {
        G.game.audio.sfx('select');
        const r = c.resolve, i = c.index;
        this.choice = null;
        this.closedAt = G.game.frame;
        r(i);
      }
      return;
    }
    const l = this.line!;
    const page = l.pages[l.page];
    const total = page.reduce((a, ln) => a + ln.length, 0);
    const speed = G.settings.textSpeed >= 9 ? 9999 : 42 * G.settings.textSpeed * (l.opts.speed ?? 1) * (G.fast ? 50 : 1);
    if (!l.done) {
      if (!Number.isFinite(l.timer)) l.timer = 0;
      if (skipping) l.shown = total;
      l.timer -= dt;
      while (l.timer <= 0 && l.shown < total) {
        const g = flat(page)[l.shown];
        l.shown++;
        l.timer += 1 / speed + (g?.pause ?? 0) / Math.max(1, G.settings.textSpeed);
        if (g && g.ch !== ' ' && l.speaker.voice && this.blipCount++ % 2 === 0)
          G.game.audio.blip(l.speaker.voice * (g.fx.includes('s') ? 0.9 : 1), l.speaker.wave, (l.speaker.voiceVol ?? 1) * (g.fx.includes('q') ? 0.4 : 1));
      }
      if (l.shown >= total) { l.done = true; l.doneT = 0; }
      else if (inp.pressed('confirm')) { l.shown = total; l.done = true; l.doneT = 0; return; }
    }
    if (l.done) {
      l.doneT += dt;
      const autoT = l.opts.auto ?? (G.settings.autoAdvance ? 1.2 + total * 0.03 : Infinity);
      if (inp.pressed('confirm') || (skipping && l.doneT > 0.08) || l.doneT > autoT || (G.fast && l.doneT > 0.02)) {
        if (l.page < l.pages.length - 1) { l.page++; l.shown = 0; l.done = false; }
        else { this.line = null; this.closedAt = G.game.frame; l.resolve(); }
      }
    }
  }

  draw(ctx: CanvasRenderingContext2D) {
    if (this.line) this.drawLine(ctx, this.line);
    if (this.choice) this.drawChoice(ctx, this.choice);
  }

  private drawLine(ctx: CanvasRenderingContext2D, l: Line) {
    const large = G.settings.largeText;
    const bh = 70;
    const top = l.opts.side === 'top';
    this.lastSide = top ? 'top' : 'bottom';
    const by = top ? 6 : H - bh - 6;
    const bx = 8, bw = W - 16;
    panel(ctx, bx, by, bw, bh);
    const sp = l.speaker;
    const hasPortrait = !!sp.portrait && !l.opts.noPortrait;
    let tx = bx + 14;
    if (hasPortrait) {
      const px = bx + 9, py = by + 11;
      ctx.fillStyle = '#120c20'; ctx.fillRect(px - 1, py - 1, PORTRAIT + 2, PORTRAIT + 2);
      drawBackdrop(ctx, sp.portrait!, px, py);
      const talking = !l.done && Math.floor(G.game.time * 9) % 2 === 0;
      const img = portrait(sp.portrait!, l.opts.expr ?? 'neutral', talking);
      if (img) {
        const bob = !l.done ? Math.round(Math.sin(G.game.time * 14) * 0.5) : 0;
        ctx.drawImage(img, px, py + bob);
      }
      ctx.strokeStyle = UI.borderD; ctx.lineWidth = 1; ctx.strokeRect(px - 0.5, py - 0.5, PORTRAIT + 1, PORTRAIT + 1);
      tx = px + PORTRAIT + 10;
    }
    if (sp.name) {
      const nw = textWidth(sp.name) + 12;
      panel(ctx, bx + 6, by - 9, nw, 15, { style: 'dark' });
      drawText(ctx, sp.name, bx + 12, by - 5, { color: sp.color });
    }
    const page = l.pages[l.page];
    let n = l.shown;
    const t = G.game.time;
    const lh = large ? LINE_H * 2 + 2 : LINE_H + 4;
    const scale = large ? 2 : 1;
    page.forEach((ln, li) => {
      let x = tx;
      const y = by + 14 + li * lh;
      for (let gi = 0; gi < ln.length && n > 0; gi++, n--) {
        const g = ln[gi];
        let dx = 0, dy = 0;
        let col = l.opts.offscreen ? '#d8cfe8' : UI.text;
        if (g.fx.includes('s')) { dx = Math.round(Math.sin(t * 50 + gi * 7)) ; dy = Math.round(Math.cos(t * 43 + gi * 3)); }
        if (g.fx.includes('w')) dy = Math.round(Math.sin(t * 6 + gi * 0.6) * 1.5);
        if (g.fx.includes('r')) col = UI.red;
        if (g.fx.includes('g')) col = UI.hi;
        if (g.fx.includes('q')) col = UI.dim;
        drawChar(ctx, g.ch, x + dx + scale, y + dy + scale, 'rgba(10,5,20,0.75)', scale);
        drawChar(ctx, g.ch, x + dx, y + dy, col, scale);
        x += charWidth(g.ch) * scale;
      }
    });
    if (l.done) {
      const ay = by + bh - 12 + Math.round(Math.sin(t * 6) * 1.5);
      drawText(ctx, l.page < l.pages.length - 1 ? '▶' : '▼', bx + bw - 14, ay, { color: UI.hi });
    }
    if (G.game.input.held('skip')) drawText(ctx, '▶▶', bx + bw - 26, by + 5, { color: UI.dim });
  }

  private drawChoice(ctx: CanvasRenderingContext2D, c: Choice) {
    const w = Math.max(...c.options.map((o) => textWidth(o)), c.title ? textWidth(c.title) : 0) + 30;
    const h = c.options.length * 13 + 12 + (c.title ? 12 : 0);
    const x = c.left ? 14 : W - w - 14;
    const y = this.lastSide === 'top' ? 84 : H - 82 - h;
    panel(ctx, x, y, w, h);
    let oy = y + 8;
    if (c.title) { drawText(ctx, c.title, x + w / 2, oy, { align: 'center', color: UI.dim }); oy += 12; }
    c.options.forEach((o, i) => {
      const sel = i === c.index;
      drawText(ctx, o, x + 18 + (sel ? 2 : 0), oy + i * 13, { color: sel ? UI.hi : UI.text });
      if (sel) drawText(ctx, '▶', x + 8 + Math.round(Math.sin(G.game.time * 6)), oy + i * 13, { color: UI.hi });
    });
  }
}

function flat(page: Glyph[][]): Glyph[] { return page.flat(); }

const BACKDROPS: Record<string, [string, string, string]> = {
  god: ['#f0b860', '#a05a3a', 'rays'], adam: ['#7ab85a', '#2f5a3a', 'leaves'], eve: ['#f0a0a0', '#7a3a5a', 'leaves'],
  serpent: ['#3a8a6a', '#12302a', 'scales'], rock: ['#8a90a8', '#3a3a50', 'none'],
};
/** A soft, character-coloured backdrop behind each portrait. */
function drawBackdrop(ctx: CanvasRenderingContext2D, id: string, x: number, y: number) {
  const [a, b, pat] = BACKDROPS[id] ?? ['#6a5a8a', '#2a1f45', 'none'];
  const g = ctx.createLinearGradient(0, y, 0, y + PORTRAIT);
  g.addColorStop(0, a); g.addColorStop(1, b);
  ctx.fillStyle = g; ctx.fillRect(x, y, PORTRAIT, PORTRAIT);
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, PORTRAIT, PORTRAIT); ctx.clip();
  ctx.globalAlpha = 0.18; ctx.fillStyle = '#fff6d0';
  const t = G.game.time;
  if (pat === 'rays') for (let i = 0; i < 8; i++) { const an = i * 0.8 + t * 0.15; ctx.beginPath(); ctx.moveTo(x + 24, y + 20); ctx.lineTo(x + 24 + Math.cos(an) * 60, y + 20 + Math.sin(an) * 60); ctx.lineTo(x + 24 + Math.cos(an + 0.25) * 60, y + 20 + Math.sin(an + 0.25) * 60); ctx.fill(); }
  else if (pat === 'leaves') for (let i = 0; i < 9; i++) { const lx = x + ((i * 17 + t * 4) % 56) - 4, ly = y + ((i * 23) % 48); ctx.fillRect(Math.round(lx), Math.round(ly), 3, 2); ctx.fillRect(Math.round(lx) + 1, Math.round(ly) + 2, 1, 1); }
  else if (pat === 'scales') for (let yy = 0; yy < 48; yy += 4) for (let xx = (yy / 4) % 2 ? 2 : 0; xx < 48; xx += 4) ctx.fillRect(x + xx, y + yy, 2, 1);
  ctx.restore();
}

function layout(glyphs: Glyph[], maxW: number, linesPerPage: number): Glyph[][][] {
  // split into words keeping glyph metadata
  const lines: Glyph[][] = [];
  let line: Glyph[] = [];
  let word: Glyph[] = [];
  const width = (gs: Glyph[]) => gs.reduce((a, g) => a + charWidth(g.ch), 0);
  const flushWord = () => {
    if (!word.length) return;
    if (line.length && width(line) + width(word) > maxW) {
      while (line.length && line[line.length - 1].ch === ' ') line.pop();
      lines.push(line);
      line = [];
    }
    line.push(...word);
    word = [];
  };
  for (const g of glyphs) {
    if (g.ch === '\n') { flushWord(); lines.push(line); line = []; continue; }
    word.push(g);
    if (g.ch === ' ') flushWord();
  }
  flushWord();
  if (line.length) lines.push(line);
  const pages: Glyph[][][] = [];
  for (let i = 0; i < lines.length; i += linesPerPage) pages.push(lines.slice(i, i + linesPerPage));
  if (!pages.length) pages.push([[]]);
  return pages;
}
export { layout as _layoutForTests, parse as _parseForTests };
