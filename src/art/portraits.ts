// Dialogue portraits, 48x48. Built from the same palettes as the field sprites.

import { PixelCanvas, hex, shade, mix, RGBA } from '../engine/gfx';
import { cached, Img } from './sprites';
import { animalFrame, AnimalKind } from './animals';

export const PORTRAIT = 48;

export type Expr =
  | 'neutral' | 'happy' | 'tired' | 'annoyed' | 'shock' | 'think' | 'confused' | 'scared' | 'proud'
  | 'smug' | 'sad' | 'stern' | 'sly' | 'blank' | 'embarrassed' | 'skeptical' | 'angry' | 'sleep';

interface Face {
  skin: RGBA; hair: RGBA; eye: RGBA; beard?: RGBA;
}

interface ExprDef {
  lid: number; // 0 open .. 1 closed
  happyEyes?: boolean; // ^ ^
  brow: [number, number]; // tilt per brow: +1 = inner end down (angry), -1 = inner up (sad/worried)
  browY: number; // vertical offset (-2 raised)
  pupil: [number, number];
  mouth: 'line' | 'smile' | 'grin' | 'o' | 'frown' | 'wavy' | 'side' | 'smirk' | 'flat' | 'open';
  sweat?: boolean; blush?: boolean; bags?: boolean; small?: boolean;
  oneBrowUp?: boolean;
}

const EXPR: Record<Expr, ExprDef> = {
  neutral: { lid: 0.1, brow: [0, 0], browY: 0, pupil: [0, 0], mouth: 'line' },
  blank: { lid: 0, brow: [0, 0], browY: -1, pupil: [0, 0], mouth: 'flat', small: true },
  happy: { lid: 0, happyEyes: true, brow: [-0.3, -0.3], browY: -2, pupil: [0, 0], mouth: 'grin' },
  proud: { lid: 0, happyEyes: true, brow: [-0.2, -0.2], browY: -1, pupil: [0, 0], mouth: 'smile' },
  tired: { lid: 0.55, brow: [-0.6, -0.6], browY: 1, pupil: [0, 0], mouth: 'flat', bags: true },
  annoyed: { lid: 0.45, brow: [0.8, 0.8], browY: 1, pupil: [0, 0], mouth: 'frown' },
  angry: { lid: 0.2, brow: [1.2, 1.2], browY: 1, pupil: [0, 0], mouth: 'open' },
  shock: { lid: 0, brow: [-0.4, -0.4], browY: -3, pupil: [0, 0], mouth: 'o', small: true },
  think: { lid: 0.2, brow: [0.2, -0.6], browY: -1, pupil: [1, -1], mouth: 'side' },
  confused: { lid: 0.1, brow: [0.6, -0.8], browY: 0, pupil: [0, 0], mouth: 'wavy', oneBrowUp: true },
  scared: { lid: 0, brow: [-1, -1], browY: -2, pupil: [0, 0], mouth: 'wavy', sweat: true, small: true },
  smug: { lid: 0.5, brow: [0.3, -0.3], browY: 0, pupil: [1, 0], mouth: 'smirk' },
  sly: { lid: 0.45, brow: [0.6, 0.1], browY: 0, pupil: [1, 0], mouth: 'smirk' },
  sad: { lid: 0.35, brow: [-1, -1], browY: 0, pupil: [0, 1], mouth: 'frown' },
  stern: { lid: 0.25, brow: [0.9, 0.9], browY: 1, pupil: [0, 0], mouth: 'line' },
  embarrassed: { lid: 0.2, brow: [-0.8, -0.8], browY: 0, pupil: [-1, 1], mouth: 'wavy', blush: true },
  skeptical: { lid: 0.35, brow: [0.8, -0.7], browY: 0, pupil: [0, 0], mouth: 'side', oneBrowUp: true },
  sleep: { lid: 1, brow: [0, 0], browY: 1, pupil: [0, 0], mouth: 'o' },
};

const INK = hex('#22142c');
const WHITE = hex('#fbf6ee');
const MOUTH = hex('#5a1e28');
const TONGUE = hex('#d0606a');

function drawEyes(pc: PixelCanvas, f: Face, e: ExprDef, cy: number, lx: number, rx: number, browCol: RGBA, thickBrow = 1) {
  for (const [i, ex] of [[0, lx], [1, rx]] as [number, number][]) {
    const dirSign = i === 0 ? 1 : -1; // inner side is toward the centre
    // brows
    const by = cy - 5 + e.browY - (e.oneBrowUp && i === 1 ? 2 : 0);
    for (let k = -3; k <= 3; k++) {
      const tilt = e.brow[i] * (k * dirSign) * 0.5;
      for (let t = 0; t < thickBrow; t++) pc.px(ex + k, Math.round(by + tilt) + t, browCol);
    }
    if (e.happyEyes) {
      pc.px(ex - 2, cy + 1, INK); pc.px(ex - 1, cy, INK); pc.px(ex, cy - 1, INK); pc.px(ex + 1, cy, INK); pc.px(ex + 2, cy + 1, INK);
      continue;
    }
    if (e.lid >= 1) { pc.hline(ex - 2, ex + 2, cy + 1, INK); pc.px(ex - 2, cy, INK); pc.px(ex + 2, cy, INK); continue; }
    // eye white (3 wide, 4 tall)
    const h = e.small ? 4 : 4;
    for (let y = 0; y < h; y++) for (let x = -2; x <= 2; x++) {
      if ((y === 0 || y === h - 1) && Math.abs(x) === 2) continue;
      pc.px(ex + x, cy - 1 + y, WHITE);
    }
    // iris + pupil
    const px = ex + e.pupil[0], py = cy + e.pupil[1];
    if (e.small) { pc.rect(px, py, 1, 2, INK); }
    else { pc.rect(px - 1, py - 1 + 1, 2, 3, f.eye); pc.rect(px, py, 1, 2, INK); pc.px(px - 1, py, WHITE); }
    // upper lid
    pc.hline(ex - 2, ex + 2, cy - 2, INK);
    const lidRows = Math.round(e.lid * 3);
    for (let r = 0; r < lidRows; r++) pc.hline(ex - 2, ex + 2, cy - 1 + r, f.skin);
    if (lidRows) pc.hline(ex - 2, ex + 2, cy - 1 + lidRows, INK);
    if (e.bags) { pc.px(ex - 1, cy + 3, shade(f.skin, 0.3)); pc.px(ex, cy + 3, shade(f.skin, 0.3)); pc.px(ex + 1, cy + 3, shade(f.skin, 0.3)); }
  }
}

function drawMouth(pc: PixelCanvas, e: ExprDef, mx: number, my: number, talk: boolean, skin: RGBA) {
  let m = e.mouth;
  if (talk) m = m === 'grin' || m === 'smile' ? 'grin' : m === 'o' ? 'o' : 'open';
  const lip = shade(skin, 0.45);
  switch (m) {
    case 'line': pc.hline(mx - 2, mx + 2, my, lip); break;
    case 'flat': pc.hline(mx - 1, mx + 1, my, lip); break;
    case 'smile': pc.px(mx - 3, my - 1, lip); pc.hline(mx - 2, mx + 2, my, lip); pc.px(mx + 3, my - 1, lip); break;
    case 'grin':
      pc.hline(mx - 3, mx + 3, my - 1, INK);
      pc.hline(mx - 3, mx + 3, my, MOUTH); pc.hline(mx - 2, mx + 2, my + 1, MOUTH); pc.hline(mx - 1, mx + 1, my + 2, TONGUE);
      pc.hline(mx - 2, mx + 2, my, WHITE);
      break;
    case 'open': pc.rect(mx - 2, my - 1, 4, 3, MOUTH); pc.hline(mx - 1, mx, my + 1, TONGUE); break;
    case 'o': pc.rect(mx - 1, my - 1, 3, 3, MOUTH); pc.px(mx - 1, my - 1, skin); pc.px(mx + 1, my - 1, skin); break;
    case 'frown': pc.px(mx - 3, my + 1, lip); pc.hline(mx - 2, mx + 2, my, lip); pc.px(mx + 3, my + 1, lip); break;
    case 'wavy': pc.px(mx - 3, my, lip); pc.px(mx - 2, my - 1, lip); pc.px(mx - 1, my, lip); pc.px(mx, my - 1, lip); pc.px(mx + 1, my, lip); pc.px(mx + 2, my - 1, lip); break;
    case 'side': pc.hline(mx, mx + 3, my, lip); pc.px(mx + 4, my - 1, lip); break;
    case 'smirk': pc.hline(mx - 2, mx + 2, my, lip); pc.px(mx + 3, my - 1, lip); pc.px(mx + 4, my - 2, lip); break;
  }
}

function extras(pc: PixelCanvas, e: ExprDef, f: Face, cx: number, cy: number) {
  if (e.sweat) { pc.px(cx + 12, cy - 6, hex('#9ad8ff')); pc.rect(cx + 11, cy - 5, 3, 2, hex('#9ad8ff')); pc.px(cx + 12, cy - 3, hex('#cdeeff')); }
  if (e.blush) for (const bx of [cx - 9, cx + 7]) { pc.rect(bx, cy + 4, 3, 1, mix(f.skin, hex('#e05060'), 0.45)); }
}

/** Common bust: shoulders + head, with hair layers drawn by the caller. */
function bust(pc: PixelCanvas, skin: RGBA, cx: number, cy: number, rx: number, ry: number, body: RGBA) {
  // shoulders
  pc.ellipse(cx, 50, 19, 11, body, 0.18, 0.12);
  pc.rect(cx - 4, cy + ry - 5, 9, 50 - (cy + ry - 5) - 6, shade(skin, 0.12)); // neck
  pc.rect(cx - 4, cy + ry - 5, 9, 3, shade(skin, 0.3)); // shadow under the jaw
  pc.ellipse(cx + 0.5, cy, rx, ry, skin, 0.1, 0.08);
  for (let y = cy - ry; y <= cy + ry; y++) for (let x = cx + rx - 2; x <= cx + rx + 1; x++) if (pc.get(x, y) === skin && pc.get(x + 1, y) === 0) pc.px(x, y, shade(skin, 0.18));
  // ears
  pc.ellipse(cx - rx, cy + 2, 2, 3, skin, 0.2);
  pc.ellipse(cx + rx + 1, cy + 2, 2, 3, shade(skin, 0.2));
}

function god(expr: Expr, talk: boolean): PixelCanvas {
  const pc = new PixelCanvas(PORTRAIT, PORTRAIT);
  const e = EXPR[expr];
  const f: Face = { skin: hex('#e9b08a'), hair: hex('#f4f0f6'), eye: hex('#4a78b8'), beard: hex('#fbf8fb') };
  const hairD = hex('#c4bfd8');
  const cx = 24, cy = 22;
  // flowing hair: dome + long wavy locks down both sides
  pc.ellipse(cx, cy - 3, 15, 13, hairD);
  for (const side of [-1, 1]) for (let y = cy - 6; y < 46; y++) {
    const wav = Math.sin(y * 0.45 + side) * 1.5;
    const x0 = cx + side * (11 + (y - cy) * 0.15) + wav;
    for (let k = 0; k < 7; k++) pc.px(x0 + side * k, y, k > 4 ? hairD : (k + y) % 6 === 0 ? hairD : f.hair);
  }
  pc.ellipse(cx, cy - 4, 14, 12, f.hair, 0.2, 0.1);
  bust(pc, f.skin, cx, cy + 1, 11, 12, hex('#e2cfa6'));
  // red sash on shoulder
  pc.poly([[cx - 18, 42], [cx - 10, 40], [cx + 4, 48], [cx - 12, 48]], hex('#b8322c'));
  pc.poly([[cx - 18, 42], [cx - 15, 41], [cx - 4, 48], [cx - 12, 48]], hex('#8a2026'));
  // fringe: swept-back waves
  for (let y = 6; y < cy - 5; y++) for (let x = cx - 12; x <= cx + 12; x++) {
    const dx = (x - cx) / 12.5, dy = (y - (cy - 4)) / 12;
    if (dx * dx + dy * dy <= 1 && y < cy - 7 + Math.abs(Math.sin(x * 0.5)) * 2.5) {
      const strand = Math.sin(x * 0.9 + y * 0.25) > 0.75;
      pc.px(x, y, strand ? hairD : f.hair);
    }
  }
  // beard (big, fluffy)
  const bTop = cy + 5;
  pc.poly([[cx - 12, cy + 1], [cx - 9, bTop], [cx + 10, bTop], [cx + 13, cy + 1], [cx + 12, cy + 14], [cx + 5, 47], [cx - 4, 47], [cx - 11, cy + 14]], f.beard!);
  for (let i = 0; i < 18; i++) pc.px(cx - 8 + ((i * 7) % 17), bTop + 3 + ((i * 5) % 16), hairD);
  // moustache
  pc.ellipse(cx - 4, bTop + 1, 5, 2, f.hair, 0.2); pc.ellipse(cx + 5, bTop + 1, 5, 2, f.hair, 0.2);
  // nose
  pc.ellipse(cx + 0.5, cy + 3, 2.5, 2.5, shade(f.skin, 0.12), 0.25);
  pc.px(cx - 1, cy + 4, shade(f.skin, 0.4)); pc.px(cx + 2, cy + 4, shade(f.skin, 0.4));
  drawEyes(pc, f, e, cy - 1, cx - 6, cx + 7, hex('#ffffff'), 2);
  // brow shadow so white brows read against skin
  
  // mouth peeking through beard
  const mY = bTop + 4;
  if (talk || ['grin', 'o', 'open', 'smile', 'frown'].includes(e.mouth)) {
    pc.rect(cx - 3, mY - 1, 7, 3, f.beard!);
    drawMouth(pc, e, cx + 0, mY, talk, hex('#e9b08a'));
  }
  if (e.bags) { pc.px(cx - 13, cy - 8, hairD); }
  extras(pc, e, f, cx, cy);
  pc.outline(0.7);
  return pc;
}

function adam(expr: Expr, talk: boolean): PixelCanvas {
  const pc = new PixelCanvas(PORTRAIT, PORTRAIT);
  const e = EXPR[expr];
  const f: Face = { skin: hex('#d99a6c'), hair: hex('#5b3420'), eye: hex('#6a4a2a') };
  const hairD = hex('#3e2214'), hairL = hex('#7a4a2c');
  const cx = 24, cy = 24;
  // messy hair back volume: a dome with spiky locks fanning out
  pc.ellipse(cx, cy - 4, 14.5, 13, hairD);
  for (let i = 0; i < 11; i++) {
    const a = Math.PI * (0.95 + (i / 10) * 1.1);
    const r0 = 11, r1 = 17 + (i % 3) * 1.5;
    const bx = cx + Math.cos(a) * r0, by = cy - 4 + Math.sin(a) * r0;
    const tx = cx + Math.cos(a + 0.12) * r1, ty = cy - 4 + Math.sin(a + 0.12) * r1;
    pc.poly([[bx - Math.sin(a) * 3.5, by + Math.cos(a) * 3.5], [bx + Math.sin(a) * 3.5, by - Math.cos(a) * 3.5], [tx, ty]], i % 2 ? f.hair : hairD);
  }
  bust(pc, f.skin, cx, cy, 11, 12, shade(hex('#d99a6c'), 0.05));
  // collarbone hint (he's not wearing anything; keep portrait at the shoulders)
  pc.hline(cx - 10, cx - 4, 44, shade(f.skin, 0.25)); pc.hline(cx + 5, cx + 11, 44, shade(f.skin, 0.25));
  // hair fringe
  for (let y = 6; y < cy - 3; y++) for (let x = cx - 13; x <= cx + 13; x++) {
    const dx = (x - cx) / 13, dy = (y - (cy - 4)) / 13;
    const edge = cy - 7 + ((x * 3) % 5 === 0 ? 2 : (x * 7) % 3 === 0 ? 1 : 0);
    if (dx * dx + dy * dy > 1 || y >= edge) continue;
    const arc = Math.hypot(dx + 0.3, dy + 0.25);
    let c = f.hair;
    if (arc > 0.52 && arc < 0.6 && dx < 0.1 && dx > -0.7) c = mix(f.hair, hairL, 0.6); // soft highlight
    if (y >= edge - 1) c = hairD; // fringe shadow
    if (dx > 0.55) c = hairD;
    pc.px(x, y, c);
  }
  // fringe locks poking down over the forehead
  for (const [x, len] of [[cx - 7, 4], [cx - 2, 5], [cx + 3, 3], [cx + 8, 4]]) pc.poly([[x - 2, cy - 8], [x + 2, cy - 8], [x + 0.5, cy - 8 + len]], f.hair);
  // beard scruff
  for (let y = cy + 5; y < cy + 13; y++) for (let x = cx - 11; x <= cx + 12; x++) {
    const dx = (x - cx - 0.5) / 11.5, dy = (y - cy) / 12.5;
    if (dx * dx + dy * dy <= 1 && (y > cy + 8 || Math.abs(x - cx) > 7) && ((x + y) % 2 === 0 || y > cy + 9))
      pc.px(x, y, (x * y) % 3 === 0 ? hairD : f.hair);
  }
  // nose
  pc.px(cx, cy + 3, shade(f.skin, 0.3)); pc.px(cx + 1, cy + 4, shade(f.skin, 0.35)); pc.px(cx - 1, cy + 4, shade(f.skin, 0.2));
  drawEyes(pc, f, e, cy - 1, cx - 5, cx + 6, hairD, 2);
  pc.rect(cx - 4, cy + 7, 10, 3, f.skin);
  drawMouth(pc, e, cx + 1, cy + 8, talk, f.skin);
  extras(pc, e, f, cx, cy);
  pc.outline(0.7);
  return pc;
}

function eve(expr: Expr, talk: boolean): PixelCanvas {
  const pc = new PixelCanvas(PORTRAIT, PORTRAIT);
  const e = EXPR[expr];
  const f: Face = { skin: hex('#e3ad84'), hair: hex('#a63e26'), eye: hex('#3a7a4a') };
  const hairD = hex('#6e2418'), hairL = hex('#d06a3a');
  const cx = 24, cy = 23;
  // long hair behind, falling past shoulders
  pc.poly([[cx - 15, cy - 6], [cx + 16, cy - 6], [cx + 18, 48], [cx - 17, 48]], hairD);
  pc.ellipse(cx, cy - 2, 15, 15, f.hair, 0.25, 0.2);
  bust(pc, f.skin, cx, cy, 10, 12, f.skin);
  // locks over the shoulders (cover chest)
  pc.poly([[cx - 12, cy], [cx - 7, cy + 6], [cx - 4, 48], [cx - 17, 48]], f.hair);
  pc.poly([[cx + 13, cy], [cx + 8, cy + 6], [cx + 5, 48], [cx + 18, 48]], f.hair);
  for (let y = cy + 2; y < 48; y++) { pc.px(cx - 13 + Math.round(Math.sin(y * 0.3)), y, hairL); pc.px(cx + 14 + Math.round(Math.sin(y * 0.3 + 1)), y, hairD); if (y % 2) pc.px(cx - 9, y, hairD); }
  // fringe swept to one side
  for (let y = 5; y < cy - 2; y++) for (let x = cx - 13; x <= cx + 13; x++) {
    const dx = (x - cx) / 13, dy = (y - (cy - 3)) / 13;
    const edge = cy - 7 + (x - cx) * 0.35;
    if (dx * dx + dy * dy > 1 || y >= edge) continue;
    const arc = Math.hypot(dx + 0.25, dy + 0.3);
    pc.px(x, y, arc > 0.48 && arc < 0.64 && dx < 0.4 ? hairL : y >= edge - 1 || dx > 0.6 ? hairD : f.hair);
  }
  // a flower behind the ear
  pc.disc(cx + 12, cy - 4, 2, hex('#f8f0ff')); pc.px(cx + 12, cy - 4, hex('#f0c040'));
  pc.px(cx, cy + 3, shade(f.skin, 0.3)); pc.px(cx + 1, cy + 4, shade(f.skin, 0.25));
  drawEyes(pc, f, e, cy - 1, cx - 5, cx + 6, hairD, 1);
  // lashes
  if (!e.happyEyes && e.lid < 1) { pc.px(cx - 8, cy - 3, INK); pc.px(cx + 9, cy - 3, INK); }
  drawMouth(pc, e, cx + 1, cy + 7, talk, f.skin);
  if (e.mouth === 'line' && !talk) pc.hline(cx - 1, cx + 3, cy + 7, mix(f.skin, hex('#c04050'), 0.5));
  extras(pc, e, f, cx, cy);
  pc.outline(0.7);
  return pc;
}

function serpent(expr: Expr, talk: boolean): PixelCanvas {
  const pc = new PixelCanvas(PORTRAIT, PORTRAIT);
  const e = EXPR[expr];
  const g = hex('#5aa04a'), gd = hex('#2f6a34'), gl = hex('#8ad06a'), belly = hex('#e8d890');
  // neck rising from bottom
  pc.poly([[14, 48], [30, 48], [28, 30], [18, 30]], g);
  for (let y = 32; y < 48; y += 3) pc.hline(19, 26, y, belly);
  // head: wide, flat-topped
  pc.ellipse(24, 22, 16, 11, g, 0.25, 0.25);
  pc.ellipse(30, 27, 10, 6, g, 0.2);
  for (let i = 0; i < 12; i++) pc.px(12 + ((i * 7) % 22), 15 + ((i * 3) % 8), gd);
  pc.hline(14, 34, 14, gl);
  // eyes: yellow slit, heavy lids
  for (const ex of [17, 30]) {
    pc.rect(ex - 2, 19, 5, 4, hex('#f8e040'));
    pc.rect(ex, 19 + (e.pupil[1] > 0 ? 1 : 0), 1, 4, INK);
    const lid = Math.round((e.lid + (expr === 'smug' ? 0.2 : 0)) * 3);
    for (let r = 0; r < lid; r++) pc.hline(ex - 2, ex + 2, 19 + r, gd);
    pc.hline(ex - 3, ex + 3, 18 + (e.brow[0] > 0.5 ? 1 : 0), INK);
    if (e.oneBrowUp && ex === 30) pc.hline(ex - 2, ex + 3, 16, INK);
  }
  // nostrils & mouth line
  pc.px(36, 25, INK); pc.px(38, 25, INK);
  const mouthOpen = talk || e.mouth === 'grin' || e.mouth === 'o' || e.mouth === 'open';
  if (mouthOpen) {
    pc.poly([[16, 29], [40, 28], [36, 34], [20, 33]], hex('#5a1a2a'));
    pc.px(20, 30, WHITE); pc.px(35, 29, WHITE); // fangs
    if (talk) { pc.stroke(30, 32, 38, 36, 0.6, hex('#e04060')); pc.px(39, 37, hex('#e04060')); pc.px(37, 38, hex('#e04060')); }
  } else {
    pc.line(16, 29, 38, 28, INK);
    if (e.mouth === 'smirk' || e.mouth === 'smile') { pc.px(39, 27, INK); pc.px(40, 26, INK); }
    if (e.mouth === 'frown') { pc.px(15, 30, INK); }
  }
  extras(pc, e, { skin: g, hair: g, eye: g }, 24, 22);
  pc.outline(0.7);
  return pc;
}

function rock(): PixelCanvas {
  const pc = new PixelCanvas(PORTRAIT, PORTRAIT);
  drawRockShape(pc, 24, 30, 15, 11);
  pc.outline(0.7);
  return pc;
}

export function drawRockShape(pc: PixelCanvas, cx: number, cy: number, rx: number, ry: number) {
  // Faceted boulder: three planes (lit top, mid front, shadowed right) plus cracks.
  const base = hex('#958da0');
  const top = shade(base, -0.28), lit = shade(base, -0.12), mid = base, dark = shade(base, 0.22), deep = shade(base, 0.4);
  for (let y = Math.floor(cy - ry - 2); y <= cy + ry; y++)
    for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) {
      const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
      // slightly flat-bottomed, lumpy outline
      const lump = Math.sin(Math.atan2(dy, dx) * 3 + rx) * 0.07;
      const d = dx * dx + (dy < 0 ? dy * dy * 1.15 : dy * dy * 0.75);
      if (d > 1 + lump) continue;
      let c = mid;
      if (dy < -0.35 + dx * 0.25) c = dy < -0.62 ? top : lit; // top plane
      else if (dx > 0.38 - dy * 0.2) c = dx > 0.72 ? deep : dark; // right plane
      if (dy > 0.7) c = shade(c, 0.18); // contact shadow
      // a crack or two
      if (Math.abs(x - cx - (y - cy) * 0.5 + rx * 0.2) < 0.55 && dy > -0.3 && dy < 0.5) c = deep;
      pc.px(x, y, c);
    }
  // speckle highlights on the top plane
  for (let i = 0; i < rx; i += 3) pc.px(cx - rx * 0.4 + i, cy - ry * 0.6 + (i % 2), shade(base, -0.4));
}

function animalPortrait(kind: AnimalKind): PixelCanvas | HTMLCanvasElement {
  const src = animalFrame(kind, { walking: false, frame: 0 });
  const c = document.createElement('canvas');
  c.width = PORTRAIT; c.height = PORTRAIT;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  const s = Math.max(1, Math.floor(Math.min(PORTRAIT / src.width, PORTRAIT / src.height) * 1.6));
  // frame the head (right side of the sprite)
  const sw = src.width * s, sh = src.height * s;
  ctx.drawImage(src, PORTRAIT - sw + Math.round(sw * 0.12), Math.round((PORTRAIT - sh) / 2 + sh * 0.12), sw, sh);
  return c;
}

export type PortraitId = 'god' | 'adam' | 'eve' | 'serpent' | 'rock' | AnimalKind;

export function portrait(id: PortraitId, expr: Expr = 'neutral', talk = false): Img | null {
  const key = `p:${id}:${expr}:${talk ? 1 : 0}`;
  switch (id) {
    case 'god': return cached(key, () => god(expr, talk));
    case 'adam': return cached(key, () => adam(expr, talk));
    case 'eve': return cached(key, () => eve(expr, talk));
    case 'serpent': return cached(key, () => serpent(expr, talk));
    case 'rock': return cached('p:rock', () => rock());
    default: return cached(`p:${id}`, () => animalPortrait(id as AnimalKind));
  }
}
export const EXPRESSIONS = Object.keys(EXPR) as Expr[];
