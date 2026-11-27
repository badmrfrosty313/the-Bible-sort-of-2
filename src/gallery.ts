// Developer art gallery: renders every sprite/frame for visual inspection.
// Open with ?gallery (dev builds).
import { ADAM, EVE, GOD, HumanSpec } from './art/human';
import { humanFrame } from './art/sprites';
import type { Dir, Action } from './art/human';
import { animalFrame, AnimalKind } from './art/animals';
import { portrait, EXPRESSIONS, PortraitId } from './art/portraits';

export function runGallery(canvas: HTMLCanvasElement, page: string) {
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  const draw = (window as any).__galleryPages?.[page];
  ctx.fillStyle = '#6aa04a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (draw) { draw(ctx); return; }
  if (page === 'icon') {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const x = c.getContext('2d')!; x.imageSmoothingEnabled = false;
    // rounded gold frame, velvet backdrop, God portrait scaled 5x (nearest)
    x.fillStyle = '#5a1424'; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 256; i++) { const l = 0.5 + Math.sin(i / 10) * 0.3; x.fillStyle = `rgb(${110 + l * 70},${16 + l * 14},${30 + l * 14})`; x.fillRect(i, 0, 1, 256); }
    x.drawImage(portrait('god', 'happy')!, 8, 16, 240, 240);
    x.strokeStyle = '#e8c060'; x.lineWidth = 10; x.strokeRect(5, 5, 246, 246);
    (window as any).__icon = c.toDataURL('image/png');
    ctx.drawImage(c, 0, 0, 256, 256);
    return;
  }
  if (page === 'eden') {
    import('./game/scenes/eden_map').then(({ buildEden, EDEN_W, EDEN_H }) => {
      const w = buildEden();
      canvas.width = EDEN_W; canvas.height = EDEN_H;
      canvas.style.width = EDEN_W + 'px'; canvas.style.height = EDEN_H + 'px';
      const big = canvas.getContext('2d')!;
      const tmp = document.createElement('canvas'); tmp.width = 480; tmp.height = 270;
      const tctx = tmp.getContext('2d')!;
      for (let y = 0; y < EDEN_H; y += 270) for (let x = 0; x < EDEN_W; x += 480) {
        w.cam.x = Math.min(x, EDEN_W - 480); w.cam.y = Math.min(y, EDEN_H - 270);
        w.draw(tctx);
        big.drawImage(tmp, w.cam.x, w.cam.y);
      }
      (window as any).__ready = true;
    });
    return;
  }
  if (page === 'portraits') {
    const ids: PortraitId[] = ['god', 'adam', 'eve', 'serpent'];
    ids.forEach((id, row) => EXPRESSIONS.slice(0, 9).forEach((ex, i) => { ctx.fillStyle = '#3a2a4a'; ctx.fillRect(2 + i * 52, 2 + row * 52, 50, 50); ctx.drawImage(portrait(id, ex, false)!, 3 + i * 52, 3 + row * 52); }));
    EXPRESSIONS.slice(9).forEach((ex, i) => { ctx.drawImage(portrait('god', ex)!, 3 + i * 52, 212); });
    return;
  }
  if (page === 'portraits2') {
    const ids: PortraitId[] = ['god', 'adam', 'eve', 'serpent'];
    ids.forEach((id, row) => EXPRESSIONS.slice(9).forEach((ex, i) => { ctx.fillStyle = '#3a2a4a'; ctx.fillRect(2 + i * 52, 2 + row * 52, 50, 50); ctx.drawImage(portrait(id, ex, i % 2 === 1)!, 3 + i * 52, 3 + row * 52); }));
    (['rock', 'cow', 'lion', 'elephant', 'eagle', 'turtle'] as PortraitId[]).forEach((id, i) => ctx.drawImage(portrait(id)!, 3 + i * 52, 212));
    return;
  }
  if (page === 'animals') {
    const kinds: [AnimalKind, string[]][] = [['cow', ['', 'moo']], ['lion', ['', 'roar']], ['elephant', ['', 'trumpet']], ['unicorn', ['']], ['turtle', ['', 'hide', 'peek']], ['eagle', ['', 'screech', 'fly']], ['serpent', ['', 'talk', 'cursed']], ['rabbit', ['']], ['duck', ['']], ['frog', ['', 'croak']], ['platypus', ['']], ['sheep', ['']]];
    let x = 4, y = 4, rowH = 0;
    for (const [k, states] of kinds) {
      const imgs = [...states.map((s) => animalFrame(k, { walking: false, frame: 0, state: s })), ...[0, 2, 4, 6].map((f) => animalFrame(k, { walking: true, frame: f }))];
      for (const im of imgs) {
        if (x + im.width > 476) { x = 4; y += rowH + 4; rowH = 0; }
        ctx.drawImage(im, x, y); x += im.width + 3; rowH = Math.max(rowH, im.height);
      }
      x += 8;
    }
    return;
  }
  const specs: HumanSpec[] = [ADAM, EVE, GOD];
  let y = 2;
  for (const s of specs) {
    let x = 2;
    for (const dir of ['down', 'side', 'up'] as Dir[]) {
      for (let f = 0; f < 8; f++) {
        ctx.drawImage(humanFrame(s, { dir, walking: true, frame: f }), x, y);
        x += 30;
      }
      x += 4;
    }
    y += 50;
  }
  let x = 2;
  const acts: Action[] = ['none', 'point', 'thumbsup', 'armsup', 'crouch', 'sit', 'hold', 'cover', 'shrug', 'facepalm', 'sip', 'stare-hand'];
  for (const a of acts) { ctx.drawImage(humanFrame(ADAM, { dir: 'down', walking: false, frame: 0, action: a, mouth: 'open' }), x, y); x += 30; }
  y += 50; x = 2;
  for (const a of acts) { ctx.drawImage(humanFrame(GOD, { dir: 'side', walking: false, frame: 0, action: a, eyes: 'tired' }), x, y); x += 30; }
}
