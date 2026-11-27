// Garden of Eden: terrain layout, props and resident actors.
import { World } from '../world';
import { Actor } from '../actor';
import { ADAM, EVE, GOD, HumanSpec } from '../../art/human';
import { hex, rng } from '../../engine/gfx';
import type { AnimalKind } from '../../art/animals';

export const EDEN_W = 1120;
export const EDEN_H = 800;

// Key locations
export const LOC = {
  start: { x: 540, y: 610 },
  god: { x: 580, y: 606 },
  tree: { x: 560, y: 352 },
  sign: { x: 606, y: 392 },
  meadow: { x: 250, y: 450 },
  rock: { x: 236, y: 668 },
  stick: { x: 300, y: 640 },
  eagleTree: { x: 180, y: 200 },
  eaglePerch2: { x: 120, y: 330 },
  lionRock: { x: 500, y: 150 },
  pond: { x: 900, y: 430 },
  elephant: { x: 960, y: 600 },
  turtle: { x: 760, y: 540 },
  glade: { x: 1010, y: 120 },
  platypus: { x: 1020, y: 700 },
  bush: { x: 690, y: 650 },
  puddle: { x: 420, y: 300 },
  hole: { x: 400, y: 720 },
  stageDoor: { x: 650, y: 520 },
  gate: { x: 560, y: 776 },
};

const RIVER: [number, number][] = [[830, -10], [810, 100], [850, 210], [880, 330], [900, 400]];
const RIVER2: [number, number][] = [[930, 460], [980, 560], [1010, 660], [1060, 810]];

export function buildEden(): World {
  const w = new World(EDEN_W, EDEN_H, 1234, (pc, water, walk) => {
    // dirt paths
    World.paintPath(pc, [[560, 800], [560, 690], [548, 600], [560, 440]], 9, 1);
    World.paintPath(pc, [[555, 560], [430, 520], [300, 470], [240, 450]], 7, 2);
    World.paintPath(pc, [[560, 520], [700, 520], [800, 500], [840, 470]], 7, 3);
    World.paintPath(pc, [[300, 470], [270, 560], [250, 640]], 6, 4);
    World.paintPath(pc, [[540, 340], [520, 240], [500, 170]], 6, 5);
    World.paintPath(pc, [[300, 470], [240, 330], [190, 220]], 6, 6);
    // water
    World.fillRiver(water, EDEN_W, EDEN_H, RIVER, 16, 7);
    World.fillRiver(water, EDEN_W, EDEN_H, RIVER2, 14, 8);
    World.fillWaterEllipse(water, EDEN_W, LOC.pond.x, LOC.pond.y, 84, 52, 9);
    // a ford across the river (shallow sandbar with stepping stones)
    for (let y = 196; y < 212; y++) for (let x = 780; x < 900; x++) water[y * EDEN_W + x] = 0;
    // flower meadow around the Tree of Knowledge
    const R = rng(77);
    for (let i = 0; i < 260; i++) {
      const a = R() * Math.PI * 2, d = 40 + R() * 40;
      const x = LOC.tree.x + Math.cos(a) * d * 1.3, y = LOC.tree.y + 20 + Math.sin(a) * d * 0.8;
      const c = [hex('#ffffff'), hex('#ffe060'), hex('#ff9ac0'), hex('#c8a0ff')][i % 4];
      pc.px(x, y, c); pc.px(x + 1, y, c);
    }
    void walk;
  });

  // ---------------- border forest
  const B = rng(5);
  const kinds = ['oak', 'pine', 'oak', 'blossom', 'pine'] as const;
  for (let x = 10; x < EDEN_W; x += 28 + B() * 12) {
    w.addTree(kinds[Math.floor(B() * kinds.length)], x, 36 + B() * 10);
    if (B() > 0.3) w.addTree(kinds[Math.floor(B() * kinds.length)], x + 14, 14 + B() * 8);
    if (Math.abs(x - LOC.gate.x) > 40) w.addTree(kinds[Math.floor(B() * kinds.length)], x, EDEN_H - 6 - B() * 6);
  }
  for (let y = 60; y < EDEN_H; y += 30 + B() * 12) {
    w.addTree(kinds[Math.floor(B() * kinds.length)], 14 + B() * 8, y);
    w.addTree(kinds[Math.floor(B() * kinds.length)], EDEN_W - 14 - B() * 8, y);
  }
  w.bounds = { x0: 28, y0: 52, x1: EDEN_W - 28, y1: EDEN_H - 18 };

  // ---------------- landmarks
  w.addTree('knowledge', LOC.tree.x, LOC.tree.y, 3);
  w.addProp('sign', LOC.sign.x, LOC.sign.y, { r: 4 });
  // west meadow: apple + blossom trees
  w.addTree('apple', 170, 420, 1); w.addTree('apple', 330, 390, 2); w.addTree('blossom', 140, 520, 4); w.addTree('oak', 360, 560, 6);
  w.addProp('berrybush', 300, 330, { r: 7 }, 3);
  w.addProp('flowerbed', 220, 500, undefined, 4);
  w.addProp('flowerbed', 280, 410, undefined, 5);
  // rocky south-west
  w.addProp('theRock', LOC.rock.x, LOC.rock.y, { r: 9 });
  w.addProp('boulder', 170, 700, { r: 12 }, 2);
  w.addProp('rock', 300, 710, { r: 7 }, 3);
  w.addProp('smallrock', 200, 620, undefined, 4);
  w.addProp('smallrock', 330, 680, undefined, 5);
  w.addProp('stick', LOC.stick.x, LOC.stick.y);
  w.addProp('mushrooms', 150, 610, undefined, 1);
  w.addProp('hole', LOC.hole.x, LOC.hole.y);
  w.addProp('stump', 120, 660, { r: 5 });
  w.addTree('pine', 110, 740, 3); w.addTree('oak', 340, 760, 8);
  // north-west: dead tree with eagle
  w.addTree('dead', LOC.eagleTree.x, LOC.eagleTree.y, 1);
  w.addProp('nest', LOC.eagleTree.x + 30, LOC.eagleTree.y + 6);
  w.addTree('dead', LOC.eaglePerch2.x, LOC.eaglePerch2.y, 2);
  w.addTree('pine', 260, 120, 5); w.addTree('oak', 330, 200, 9);
  // north: the lion's sunny rock
  w.addProp('boulder', LOC.lionRock.x + 26, LOC.lionRock.y + 6, { r: 12 }, 6);
  w.addTree('oak', 420, 120, 11); w.addTree('blossom', 620, 130, 12); w.addTree('oak', 680, 210, 13);
  w.addProp('puddle', LOC.puddle.x, LOC.puddle.y);
  w.addTree('apple', 450, 260, 7);
  // east: pond, reeds, lilies
  for (const [x, y] of [[830, 400], [850, 470], [985, 400], [960, 476]]) w.addProp('reeds', x, y);
  for (const [x, y, s] of [[880, 420, 3], [920, 446, 4], [945, 412, 6], [870, 450, 9]]) w.addProp('lily', x, y, undefined, s);
  for (const [x, y] of [[810, 204], [828, 207], [846, 203], [864, 206]]) w.addProp('smallrock', x, y, undefined, x);
  w.addTree('oak', 1040, 520, 14); w.addTree('blossom', 760, 620, 15); w.addTree('apple', 1060, 380, 16);
  w.addProp('log', 700, 700, { w: 26, h: 7 });
  w.addTree('oak', 760, 300, 17); w.addTree('pine', 720, 380, 18);
  // north-east secret glade, ringed by bushes; the only gap is from the north-west side near the ford
  for (let a = 0; a < Math.PI * 2; a += 0.35) {
    if (a > 2.3 && a < 3.0) continue; // the gap (west side)
    w.addProp('bush', LOC.glade.x + Math.cos(a) * 70, LOC.glade.y + 30 + Math.sin(a) * 38, { r: 9 }, Math.floor(a * 10));
  }
  w.addProp('flowerbed', LOC.glade.x - 10, LOC.glade.y + 30, undefined, 8);
  w.addProp('flowerbed', LOC.glade.x + 20, LOC.glade.y + 44, undefined, 9);
  // south: burning bush (save point), stumps
  w.addProp('burningbush', LOC.bush.x, LOC.bush.y, { r: 7 });
  w.addTree('oak', 440, 650, 19); w.addTree('blossom', 640, 720, 20); w.addTree('oak', 820, 720, 21);
  w.addProp('bush', 480, 720, { r: 8 }, 22); w.addProp('bush', 640, 760, { r: 8 }, 23);
  // scattered bushes
  for (const [x, y, s] of [[400, 440, 1], [700, 440, 2], [420, 180, 3], [620, 260, 4], [900, 290, 5], [1050, 250, 6], [960, 700, 7]]) w.addProp('bush', x, y, { r: 8 }, s);

  w.scatterTufts(1400, 42, (x, y) => Math.hypot(x - LOC.tree.x, y - LOC.tree.y) < 20);
  w.addButterflies(16, 9);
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
