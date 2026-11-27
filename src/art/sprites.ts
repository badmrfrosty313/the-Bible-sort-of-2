// Sprite cache: turns procedural PixelCanvas frames into canvases on demand.

import { PixelCanvas } from '../engine/gfx';
import { drawHuman, HumanSpec, Pose, Dir, Action, Eyes, Mouth } from './human';

export type Img = HTMLCanvasElement;
const cache = new Map<string, Img>();

export function cached(key: string, make: () => PixelCanvas | Img): Img {
  let c = cache.get(key);
  if (!c) {
    const r = make();
    c = r instanceof PixelCanvas ? r.toCanvas() : r;
    cache.set(key, c);
  }
  return c;
}
export function cacheSize() { return cache.size; }

export const WALK_FRAMES = 8;

export interface HumanFrameReq {
  dir: Dir;
  walking: boolean;
  frame: number; // walk frame index or idle frame
  eyes?: Eyes;
  mouth?: Mouth;
  action?: Action;
  look?: number;
  holdColor?: string;
}

export function humanFrame(spec: HumanSpec, r: HumanFrameReq): Img {
  const f = r.walking ? r.frame % WALK_FRAMES : r.frame % 2;
  const key = `h:${spec.id}:${spec.coverage}:${r.dir}:${r.walking ? 'w' : 'i'}${f}:${r.eyes ?? 'open'}:${r.mouth ?? 'closed'}:${r.action ?? 'none'}:${r.look ?? 0}:${r.holdColor ?? ''}`;
  return cached(key, () => {
    const phase = r.walking ? (f / WALK_FRAMES) * Math.PI * 2 : 0;
    const pose: Pose = {
      dir: r.dir,
      phase: r.action === 'wave' ? (f / 2) * Math.PI : phase,
      walking: r.walking,
      breathe: r.walking ? 0 : f,
      eyes: r.eyes ?? 'open',
      mouth: r.mouth ?? 'closed',
      action: r.action ?? 'none',
      hairSway: r.walking ? -Math.cos(phase * 2) * 0.8 - 0.6 : f * 0.4,
      look: r.look,
      holdColor: r.holdColor,
    };
    return drawHuman(spec, pose);
  });
}
