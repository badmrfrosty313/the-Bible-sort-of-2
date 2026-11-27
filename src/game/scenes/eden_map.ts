// Garden of Eden: terrain layout, props and resident actors.
import { World } from '../world';
import { Actor } from '../actor';
import { ADAM, EVE, GOD, HumanSpec } from '../../art/human';
import { hex, rng } from '../../engine/gfx';
import type { AnimalKind } from '../../art/animals';
import { paintPath, paintCliff, decal } from '../../art/terrain';

export const EDEN_W = 1120;
export const EDEN_H = 800;

/** The NE plateau's southern lip (y of the cliff top) for x in [CLIFF_X0, EDEN_W]. */
export const CLIFF_X0 = 600;
export const cliffEdge = (x: number) => 150 + Math.sin(x / 60) * 5 + Math.sin(x / 23) * 2;
export const CLIFF_H = 26;
export const RAMP: [number, number] = [640, 676];
export const FALLS_X = 836;

// Key locations
export const LOC = {
  start: { x: 540, y: 610 },
  god: { x: 580, y: 606 },
  tree: { x: 520, y: 360 },
  sign: { x: 566, y: 400 },
  meadow: { x: 250, y: 450 },
  rock: { x: 236, y: 668 },
  stick: { x: 300, y: 640 },
  eagleTree: { x: 180, y: 200 },
  eaglePerch2: { x: 120, y: 330 },
  lionRock: { x: 720, y: 96 },
  pond: { x: 905, y: 440 },
  elephant: { x: 930, y: 630 },
  turtle: { x: 790, y: 540 },
  glade: { x: 1005, y: 98 },
  platypus: { x: 1075, y: 690 },
  bush: { x: 690, y: 660 },
  puddle: { x: 400, y: 290 },
  hole: { x: 400, y: 720 },
  stageDoor: { x: 640, y: 520 },
  gate: { x: 560, y: 776 },
  falls: { x: FALLS_X, y: 165 },
};

const RIVER_TOP: [number, number][] = [[FALLS_X - 4, 30], [FALLS_X + 2, 90], [FALLS_X, 158]];
const RIVER: [number, number][] = [[FALLS_X + 2, 176], [870, 260], [890, 340], [905, 400]];
const RIVER2: [number, number][] = [[940, 470], [985, 560], [1010, 660], [1060, 812]];

export function buildEden(): World {
  const w = new World(EDEN_W, EDEN_H, 1234, (pc, water, walk) => {
    // dirt paths
    const pm = new Uint8Array(EDEN_W * EDEN_H);
    paintPath(pc, [[560, 800], [560, 690], [548, 600], [530, 450]], 13, 1, pm);
    paintPath(pc, [[555, 560], [430, 520], [300, 470], [240, 450]], 11, 2, pm);
    paintPath(pc, [[560, 520], [700, 520], [800, 500], [835, 470]], 11, 3, pm);
    paintPath(pc, [[300, 470], [270, 560], [250, 645]], 10, 4, pm);
    paintPath(pc, [[548, 470], [600, 300], [658, 190], [658, 150], [690, 110]], 10, 5, pm);
    paintPath(pc, [[300, 470], [240, 330], [190, 220]], 10, 6, pm);
    // water
    World.fillRiver(water, EDEN_W, EDEN_H, RIVER_TOP, 12, 7);
    World.fillRiver(water, EDEN_W, EDEN_H, RIVER, 16, 7);
    World.fillRiver(water, EDEN_W, EDEN_H, RIVER2, 14, 8);
    World.fillWaterEllipse(water, EDEN_W, LOC.pond.x, LOC.pond.y, 78, 48, 9);
    // the falls themselves are animated separately; keep that strip out of the water mask
    for (let y = 150; y < 178; y++) for (let x = FALLS_X - 16; x < FALLS_X + 18; x++) water[y * EDEN_W + x] = 0;
    // fords (shallow sandbars with stepping stones)
    for (let y = 92; y < 104; y++) for (let x = FALLS_X - 24; x < FALLS_X + 26; x++) water[y * EDEN_W + x] = 0;
    for (let y = 214; y < 228; y++) for (let x = 820; x < 920; x++) water[y * EDEN_W + x] = 0;
    for (let y = 628; y < 642; y++) for (let x = 960; x < 1060; x++) water[y * EDEN_W + x] = 0;
    // the NE plateau and its cliff, with a worn ramp
    paintCliff(pc, walk, cliffEdge, CLIFF_X0, EDEN_W, CLIFF_H, [RAMP], 11);
    // west end of the cliff tapers into a rocky slope
    for (let x = CLIFF_X0 - 14; x < CLIFF_X0; x++) for (let y = Math.round(cliffEdge(x)); y < cliffEdge(x) + CLIFF_H * ((x - (CLIFF_X0 - 14)) / 14); y++) { pc.px(x, y, hex('#7a5844')); walk[y * EDEN_W + x] = 1; }
    // flower carpet around the Tree of Knowledge
    decal(pc, 'flowers', LOC.tree.x, LOC.tree.y + 24, 70, 280, 77);
    decal(pc, 'clover', LOC.tree.x, LOC.tree.y + 24, 80, 140, 78);
    // meadow wildflowers
    decal(pc, 'flowers', LOC.meadow.x, LOC.meadow.y, 90, 260, 79);
    // fallen leaves and stones in the rocky hollow
    decal(pc, 'stones', LOC.rock.x, LOC.rock.y, 70, 50, 80);
    // The Rock sits in a little clearing of its own, ringed with pebbles: it should be VERY obvious
    for (let a = 0; a < Math.PI * 2; a += 0.26) { const x = LOC.rock.x + Math.cos(a) * 26, y = LOC.rock.y + 2 + Math.sin(a) * 15; pc.px(x, y, hex('#aea6b6')); pc.px(x + 1, y, hex('#8c8496')); pc.px(x, y - 1, hex('#d0c8d8')); }
    for (let y = -14; y < 14; y++) for (let x = -24; x < 24; x++) { if ((x * x) / 576 + (y * y) / 196 < 1 && (x + y) % 2 === 0) { const i = (LOC.rock.y + 2 + y) * EDEN_W + LOC.rock.x + x; if (pc.data[i] === hex('#78b250')) pc.data[i] = hex('#96c95c'); } }
    decal(pc, 'leaves', 360, 560, 30, 40, 81);
    decal(pc, 'petals', 140, 520, 30, 50, 82);
    decal(pc, 'petals', 760, 620, 28, 40, 83);
    decal(pc, 'flowers', LOC.glade.x, LOC.glade.y + 10, 50, 160, 84);
    void pm;
  });

  // ---------------- border forest (clustered, layered) ----------------
  const B = rng(5);
  const kinds = ['oak', 'pine', 'oak', 'birch', 'pine', 'oak'] as const;
  const pick = () => kinds[Math.floor(B() * kinds.length)];
  for (let x = 10; x < EDEN_W; x += 22 + B() * 14) {
    w.addTree(pick(), x, 34 + B() * 12);
    if (B() > 0.25) w.addTree(pick(), x + 12, 12 + B() * 8);
    if (Math.abs(x - LOC.gate.x) > 44) { w.addTree(pick(), x, EDEN_H - 4 - B() * 8); if (B() > 0.5) w.addTree(pick(), x + 10, EDEN_H - 20 - B() * 8); }
  }
  for (let y = 60; y < EDEN_H; y += 24 + B() * 12) {
    w.addTree(pick(), 12 + B() * 10, y);
    if (B() > 0.5) w.addTree(pick(), 30 + B() * 8, y + 10);
    w.addTree(pick(), EDEN_W - 12 - B() * 10, y);
  }
  w.bounds = { x0: 28, y0: 52, x1: EDEN_W - 28, y1: EDEN_H - 18 };
  // gate posts
  w.addProp('boulder', LOC.gate.x - 34, LOC.gate.y + 8, { r: 12 }, 31);
  w.addProp('boulder', LOC.gate.x + 34, LOC.gate.y + 8, { r: 12 }, 32);

  // ---------------- landmarks ----------------
  w.addTree('knowledge', LOC.tree.x, LOC.tree.y, 3);
  w.addProp('sign', LOC.sign.x, LOC.sign.y, { r: 4 });
  // west meadow
  w.addTree('apple', 170, 420, 1); w.addTree('apple', 330, 390, 2); w.addTree('blossom', 140, 520, 4); w.addTree('oak', 360, 560, 6);
  w.addProp('berrybush', 300, 330, { r: 7 }, 3);
  w.addProp('flowerbed', 220, 500, undefined, 4);
  w.addProp('flowerbed', 280, 410, undefined, 5);
  w.addProp('flowerbed', 190, 470, undefined, 6);
  // rocky south-west hollow
  w.addProp('theRock', LOC.rock.x, LOC.rock.y, { r: 9 });
  w.addProp('boulder', 170, 700, { r: 12 }, 2);
  w.addProp('rock', 300, 710, { r: 7 }, 3);
  w.addProp('rock', 140, 640, { r: 6 }, 7);
  w.addProp('smallrock', 200, 620, undefined, 4);
  w.addProp('smallrock', 330, 680, undefined, 5);
  w.addProp('smallrock', 270, 700, undefined, 6);
  w.addProp('stick', LOC.stick.x, LOC.stick.y);
  w.addProp('mushrooms', 150, 610, undefined, 1);
  w.addProp('hole', LOC.hole.x, LOC.hole.y);
  w.addProp('stump', 110, 670, { r: 5 });
  w.addTree('pine', 100, 740, 3); w.addTree('oak', 340, 760, 8); w.addTree('birch', 380, 620, 9);
  // north-west: dead tree with eagle and its nest
  w.addTree('dead', LOC.eagleTree.x, LOC.eagleTree.y, 1);
  w.addProp('nest', LOC.eagleTree.x + 30, LOC.eagleTree.y + 6);
  w.addTree('dead', LOC.eaglePerch2.x, LOC.eaglePerch2.y, 2);
  w.addTree('pine', 260, 120, 5); w.addTree('oak', 330, 200, 9); w.addTree('birch', 90, 160, 10); w.addTree('pine', 400, 110, 12);
  w.addProp('puddle', LOC.puddle.x, LOC.puddle.y);
  w.addTree('apple', 440, 250, 7);
  w.addTree('blossom', 560, 200, 12);
  // NE plateau: the lion's sunny rock, overlooking the falls
  w.addProp('boulder', LOC.lionRock.x + 26, LOC.lionRock.y + 6, { r: 12 }, 6);
  w.addTree('oak', 620, 90, 13); w.addTree('pine', 780, 70, 14); w.addTree('birch', 900, 140, 15);
  // the unicorn's hidden glade, across the stepping stones above the falls
  for (let a = 0; a < Math.PI * 2; a += 0.32) {
    if (a > 2.5 && a < 3.3) continue; // gap on the west side, facing the stones
    w.addProp('bush', LOC.glade.x + Math.cos(a) * 62, LOC.glade.y + 4 + Math.sin(a) * 34, { r: 9 }, Math.floor(a * 10));
  }
  w.addProp('flowerbed', LOC.glade.x - 8, LOC.glade.y + 4, undefined, 8);
  w.addProp('flowerbed', LOC.glade.x + 22, LOC.glade.y + 18, undefined, 9);
  for (const x of [FALLS_X - 16, FALLS_X - 5, FALLS_X + 6, FALLS_X + 17]) w.addProp('smallrock', x, 99 + (x % 3), undefined, x);
  // east: willow pond, reeds, lilies
  w.addTree('willow', LOC.pond.x - 96, LOC.pond.y - 30, 3);
  w.addTree('willow', LOC.pond.x + 92, LOC.pond.y + 34, 4);
  for (const [x, y] of [[835, 410], [850, 478], [985, 405], [972, 482]]) w.addProp('reeds', x, y);
  for (const [x, y] of [[880, 430], [920, 456], [948, 420], [872, 458], [LOC.pond.x - 66, LOC.pond.y + 9]]) w.addProp('lily', x, y, undefined, x);
  for (const [x, y] of [[835, 220], [852, 223], [869, 219], [886, 222], [903, 220]]) w.addProp('smallrock', x, y, undefined, x);
  for (const [x, y] of [[972, 635], [990, 638], [1008, 634], [1026, 637], [1044, 635]]) w.addProp('smallrock', x, y, undefined, x);
  w.addTree('oak', 1040, 520, 14); w.addTree('blossom', 760, 620, 15); w.addTree('apple', 1060, 330, 16);
  w.addProp('log', 700, 700, { w: 26, h: 7 });
  w.addTree('oak', 760, 300, 17); w.addTree('pine', 720, 380, 18); w.addTree('birch', 1000, 250, 19);
  // south: the burning bush (save point)
  w.addProp('burningbush', LOC.bush.x, LOC.bush.y, { r: 7 });
  w.addTree('oak', 440, 650, 19); w.addTree('blossom', 640, 720, 20); w.addTree('oak', 820, 720, 21);
  w.addProp('bush', 480, 720, { r: 8 }, 22); w.addProp('bush', 640, 760, { r: 8 }, 23);
  for (const [x, y, s] of [[400, 440, 1], [700, 440, 2], [420, 180, 3], [620, 260, 4], [960, 300, 5], [1060, 250, 6], [880, 720, 7], [470, 330, 8], [330, 600, 9]]) w.addProp(s % 3 ? 'bush' : 'berrybush', x, y, { r: 8 }, s);

  // ---------------- animated ground fx: the waterfall ----------------
  w.groundFx.push((ctx, cx, cy, t) => {
    const top = Math.round(cliffEdge(FALLS_X)) - 3 - cy;
    const xc = FALLS_X - cx;
    if (xc < -40 || xc > 520 || top < -60 || top > 300) return;
    const h = CLIFF_H + 6;
    // falling sheet: narrower at the lip, widening as it falls, with streaks moving down
    for (let y = 0; y < h; y++) {
      const half = 9 + (y / h) * 4;
      for (let dx = -Math.floor(half); dx <= Math.ceil(half); dx++) {
        const edge = Math.abs(dx) > half - 1.5;
        const streak = Math.sin(dx * 1.9 + Math.floor(dx * 0.7)) * 3 + (y * 0.9 - t * 22);
        const k = ((streak % 7) + 7) % 7;
        let c = k < 1.2 ? '#f6fdff' : k < 3 ? '#a8def6' : k < 5 ? '#78c4ec' : '#5aaee0';
        if (edge) c = k < 2 ? '#bfe8fa' : '#4a96cc';
        if (y < 2) c = '#e6f8ff';
        ctx.fillStyle = c;
        ctx.fillRect(xc + dx, top + y, 1, 1);
      }
    }
    // white water churning at the base
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4 + t * 3;
      const fx = xc + Math.round(Math.cos(a) * (8 + (i % 4) * 3)), fy = top + h - 1 + Math.round(Math.abs(Math.sin(a * 1.3)) * 4);
      ctx.fillStyle = i % 3 ? '#ffffff' : '#cfefff';
      ctx.fillRect(fx, fy, 2, 1 + (i % 2));
    }
    // drifting spray
    ctx.save();
    for (let i = 0; i < 3; i++) {
      ctx.globalAlpha = 0.12 + Math.sin(t * 1.7 + i) * 0.05;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.ellipse(xc + Math.sin(t * 0.8 + i) * 6, top + h + 3 - i * 4, 24 - i * 5, 6, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  });
  // the waterfall is loud: a soft sparkle of spray particles
  w.overFx.push((ctx, cx, cy, t) => {
    const x = FALLS_X - cx, y = cliffEdge(FALLS_X) + CLIFF_H - cy;
    if (x < -30 || x > 510) return;
    for (let i = 0; i < 10; i++) {
      const p = (t * 0.9 + i / 10) % 1;
      ctx.fillStyle = `rgba(255,255,255,${0.7 * (1 - p)})`;
      ctx.fillRect(Math.round(x + Math.sin(i * 7.1) * 16 * p), Math.round(y - p * 14 + p * p * 10), 1, 1);
    }
  });
  // The Rock gets its own gentle spotlight. It has earned it.
  w.groundFx.push((ctx, cx, cy, t) => {
    const x = LOC.rock.x - cx, y = LOC.rock.y - cy;
    if (x < -60 || x > 540 || y < -40 || y > 320) return;
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    const g = ctx.createRadialGradient(x, y - 2, 4, x, y - 2, 34);
    g.addColorStop(0, `rgba(255,240,190,${0.75 + Math.sin(t * 1.5) * 0.15})`); g.addColorStop(1, 'rgba(255,240,190,0)');
    ctx.fillStyle = g; ctx.fillRect(x - 40, y - 40, 80, 60);
    ctx.restore();
  });
  // god rays over the Tree of Knowledge
  w.overFx.push((ctx, cx, cy, t) => {
    const x = LOC.tree.x - cx, y = LOC.tree.y - cy;
    if (x < -120 || x > 600 || y < -40 || y > 400) return;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (let i = 0; i < 4; i++) {
      const a = 0.05 + Math.sin(t * 0.7 + i * 1.3) * 0.025;
      ctx.fillStyle = `rgba(255,236,170,${a})`;
      const bx = x - 50 + i * 26;
      ctx.beginPath();
      ctx.moveTo(bx - 10, y - 140); ctx.lineTo(bx + 4, y - 140); ctx.lineTo(bx + 40, y + 40); ctx.lineTo(bx + 18, y + 40);
      ctx.fill();
    }
    // drifting golden motes
    for (let i = 0; i < 14; i++) {
      const mx = x - 40 + ((i * 29 + t * 6) % 90), my = y - 80 + ((i * 17 - t * 9) % 100 + 100) % 100;
      ctx.fillStyle = `rgba(255,230,140,${0.5 + Math.sin(t * 3 + i) * 0.4})`;
      ctx.fillRect(Math.round(mx), Math.round(my), 1, 1);
    }
    ctx.restore();
  });

  w.scatterTufts(1500, 42, (x, y) => Math.hypot(x - LOC.tree.x, y - LOC.tree.y) < 20 || (x > CLIFF_X0 && y > cliffEdge(x) - 3 && y < cliffEdge(x) + CLIFF_H + 2));
  w.addButterflies(18, 9);
  return w;
}

export function human(id: string, spec: HumanSpec, x: number, y: number) {
  const a = new Actor(id, 'human', x, y, spec);
  a.radius = 5;
  return a;
}
export function animal(id: string, kind: AnimalKind, x: number, y: number, wander = 0) {
  const a = new Actor(id, 'animal', x, y, undefined, kind);
  if (wander) a.wander = { cx: x, cy: y, r: wander, t: 1 + Math.random() * 3, pause: 3 };
  return a;
}
export { ADAM, EVE, GOD };
void hex;
