// Shared UI drawing: panels, menus, toasts, prompts.
import { drawText, textWidth } from '../engine/font';
import { W, H } from '../engine/core';
import { G } from './ctx';

export const UI = {
  bg: '#1b1430',
  bg2: '#2a1f45',
  border: '#e8c060',
  borderD: '#8a5a24',
  text: '#f4ead2',
  dim: '#9a8eb0',
  hi: '#ffe08a',
  red: '#ff6a6a',
};

export function panel(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, opts: { alpha?: number; style?: 'gold' | 'paper' | 'dark' } = {}) {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  const style = opts.style ?? 'gold';
  ctx.save();
  ctx.globalAlpha = opts.alpha ?? 1;
  const fill = style === 'paper' ? '#efe2c0' : style === 'dark' ? 'rgba(12,8,20,0.82)' : UI.bg;
  const edge = style === 'paper' ? '#7a5030' : UI.border;
  const edgeD = style === 'paper' ? '#4a2a18' : UI.borderD;
  // shadow
  ctx.fillStyle = 'rgba(8,4,14,0.45)';
  ctx.fillRect(x + 2, y + 3, w, h);
  // body with rounded corners
  ctx.fillStyle = edgeD;
  ctx.fillRect(x + 1, y, w - 2, h); ctx.fillRect(x, y + 1, w, h - 2);
  ctx.fillStyle = edge;
  ctx.fillRect(x + 2, y + 1, w - 4, h - 2); ctx.fillRect(x + 1, y + 2, w - 2, h - 4);
  ctx.fillStyle = fill;
  ctx.fillRect(x + 3, y + 3, w - 6, h - 6);
  if (style === 'gold') {
    // subtle vertical gradient & inner highlight
    ctx.fillStyle = UI.bg2;
    ctx.fillRect(x + 3, y + 3, w - 6, Math.floor((h - 6) / 3));
    ctx.fillStyle = 'rgba(255,224,138,0.12)';
    ctx.fillRect(x + 3, y + 3, w - 6, 1);
    // corner studs
    ctx.fillStyle = '#fff2b8';
    for (const [cx, cy] of [[x + 2, y + 2], [x + w - 3, y + 2], [x + 2, y + h - 3], [x + w - 3, y + h - 3]]) ctx.fillRect(cx, cy, 1, 1);
  }
  ctx.restore();
}

export interface MenuItem { label: string; disabled?: boolean; value?: string; hint?: string }

/** Simple vertical menu state. */
export class Menu {
  index = 0;
  constructor(public items: MenuItem[], public onPick: (i: number) => void, public onBack?: () => void) {
    this.index = Math.max(0, items.findIndex((i) => !i.disabled));
  }
  update() {
    const inp = G.game.input;
    const n = this.items.length;
    if (inp.nav('down')) { let i = this.index; do { i = (i + 1) % n; } while (this.items[i].disabled && i !== this.index); this.index = i; G.game.audio.sfx('cursor'); }
    if (inp.nav('up')) { let i = this.index; do { i = (i - 1 + n) % n; } while (this.items[i].disabled && i !== this.index); this.index = i; G.game.audio.sfx('cursor'); }
    if (inp.pressed('confirm')) {
      if (this.items[this.index]?.disabled) G.game.audio.sfx('deny');
      else { G.game.audio.sfx('select'); this.onPick(this.index); }
    } else if (inp.pressed('cancel') && this.onBack) { G.game.audio.sfx('back'); this.onBack(); }
  }
  draw(ctx: CanvasRenderingContext2D, x: number, y: number, opts: { spacing?: number; align?: 'left' | 'center'; color?: string; scale?: number; outline?: string } = {}) {
    const sp = opts.spacing ?? 13;
    const t = G.game.time;
    this.items.forEach((it, i) => {
      const sel = i === this.index;
      const col = it.disabled ? UI.dim : sel ? UI.hi : opts.color ?? UI.text;
      const off = sel ? 6 : 0;
      const tx = opts.align === 'center' ? x : x + off;
      drawText(ctx, it.label, tx, y + i * sp, { color: col, align: opts.align, scale: opts.scale, outline: opts.outline });
      if (sel) {
        const w = textWidth(it.label, opts.scale ?? 1);
        const ax = opts.align === 'center' ? x - w / 2 - 9 + Math.round(Math.sin(t * 6)) : x - 3 + Math.round(Math.sin(t * 6));
        drawText(ctx, '▶', ax, y + i * sp, { color: UI.hi, outline: opts.outline });
      }
    });
  }
}

export function drawToasts(ctx: CanvasRenderingContext2D, dt: number) {
  const t0 = G.toasts[0];
  if (!t0) return;
  t0.t += dt;
  const life = 4.2;
  const p = t0.t;
  const slide = p < 0.35 ? 1 - p / 0.35 : p > life - 0.35 ? (p - (life - 0.35)) / 0.35 : 0;
  const w = Math.max(150, textWidth(t0.sub) + 40, textWidth(t0.title) + 40);
  const x = W - w - 6, y = 6 - slide * 44;
  panel(ctx, x, y, w, 34);
  // trophy icon
  ctx.fillStyle = '#e8c060'; ctx.fillRect(x + 8, y + 9, 9, 7); ctx.fillRect(x + 11, y + 16, 3, 3); ctx.fillRect(x + 9, y + 19, 7, 2);
  ctx.fillStyle = '#fff2b8'; ctx.fillRect(x + 9, y + 10, 2, 3);
  drawText(ctx, 'ACHIEVEMENT UNLOCKED', x + 24, y + 6, { color: UI.dim });
  drawText(ctx, t0.title, x + 24, y + 15, { color: UI.hi });
  drawText(ctx, t0.sub, x + 24, y + 24, { color: UI.text, shadow: null });
  if (p > life) G.toasts.shift();
}

export function prompt(ctx: CanvasRenderingContext2D, text: string, x: number, y: number) {
  const w = textWidth(text) + 10;
  panel(ctx, x - w / 2, y, w, 15, { style: 'dark' });
  drawText(ctx, text, x, y + 4, { align: 'center', color: UI.text });
}

export function fillScreen(ctx: CanvasRenderingContext2D, color: string, a = 1) {
  ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = color; ctx.fillRect(0, 0, W, H); ctx.restore();
}
