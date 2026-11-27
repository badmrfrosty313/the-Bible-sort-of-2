// Persistent state: settings, save slots, achievements. Pure logic (unit-tested).

import { Bindings, DEFAULT_BINDINGS } from '../engine/input';

export const SAVE_VERSION = 1;

export interface Settings {
  master: number; music: number; sfx: number; voice: number;
  textSpeed: number; // chars/sec multiplier 0.5..3 (99 = instant)
  autoAdvance: boolean;
  screenShake: boolean;
  reduceFlashing: boolean;
  largeText: boolean;
  fullscreen: boolean;
  bindings: Bindings;
}
export const DEFAULT_SETTINGS: Settings = {
  master: 0.8, music: 0.6, sfx: 0.8, voice: 0.7,
  textSpeed: 1, autoAdvance: false, screenShake: true, reduceFlashing: false, largeText: false, fullscreen: false,
  bindings: structuredClone(DEFAULT_BINDINGS),
};

export type Flags = Record<string, number | string | boolean>;
export interface SaveData {
  version: number;
  checkpoint: string; // scene/checkpoint id
  flags: Flags;
  names: Record<string, string>; // animal -> given name
  playTime: number;
  savedAt: number;
  chapter: string;
}

export function newSave(): SaveData {
  return { version: SAVE_VERSION, checkpoint: 'theater_intro', flags: {}, names: {}, playTime: 0, savedAt: Date.now(), chapter: 'Genesis' };
}

export const ACHIEVEMENTS: { id: string; name: string; desc: string; secret?: boolean }[] = [
  { id: 'day_off', name: 'Day Off', desc: 'Sip from the mug ten times on the seventh day.' },
  { id: 'flicker', name: 'Let There Be Light Switch', desc: 'Flip the light on and off more than strictly necessary.' },
  { id: 'billions', name: 'Nobody Will Count', desc: 'Place an unreasonable number of stars.' },
  { id: 'leftovers', name: 'Leftovers', desc: 'Make something from the parts bin.', secret: true },
  { id: 'rock', name: "That's a Rock, Adam", desc: 'Finish the entire conversation with the Rock.' },
  { id: 'jeff', name: 'FIRST JEFF', desc: 'Name the eagle.' },
  { id: 'kevin', name: 'Never Explain Kevin', desc: 'Name the elephant Kevin.', secret: true },
  { id: 'do_not', name: 'Do Not', desc: 'Name the lion an instruction.', secret: true },
  { id: 'wednesday', name: 'Wednesday', desc: 'Name a cow after a day that does not exist yet.', secret: true },
  { id: 'moving_rock', name: 'Of Course You Did', desc: 'Name the turtle Moving Rock.', secret: true },
  { id: 'roughage', name: 'Roughage', desc: 'Eat the stick. Again.', secret: true },
  { id: 'fetch', name: 'Good Boy', desc: 'Play fetch with a Grass Dog.', secret: true },
  { id: 'reflection', name: 'Two Adam', desc: 'Meet your reflection.', secret: true },
  { id: 'edge', name: 'Under Construction', desc: 'Find the edge of the world.', secret: true },
  { id: 'unicorn', name: 'Missed the Boat', desc: 'Find the unicorn. Enjoy it while it lasts.', secret: true },
  { id: 'platypus', name: 'Some Assembly Required', desc: 'Find the platypus in Eden.', secret: true },
  { id: 'bush', name: 'Not Your Episode', desc: 'Talk to the burning bush.', secret: true },
  { id: 'modesty', name: 'Modesty Is a Process', desc: 'Make God run out of things to say about the leaves.', secret: true },
  { id: 'curious', name: 'Touched Everything', desc: 'Inspect 25 different things in Eden.' },
  { id: 'vocab', name: 'Expanded Vocabulary', desc: 'Teach Adam 25 words.' },
  { id: 'genesis', name: 'In the Beginning... Sort Of', desc: 'Finish Genesis.' },
];

export class Store {
  constructor(private ls: { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }) {}
  private read<T>(k: string): T | null {
    try {
      const v = this.ls.getItem(k);
      return v ? (JSON.parse(v) as T) : null;
    } catch { return null; }
  }
  private write(k: string, v: unknown): boolean {
    try { this.ls.setItem(k, JSON.stringify(v)); return true; } catch { return false; }
  }
  loadSettings(): Settings {
    const s = this.read<Partial<Settings>>('tbso.settings') ?? {};
    const merged = { ...structuredClone(DEFAULT_SETTINGS), ...s };
    // ensure every action has bindings (forward compatible)
    merged.bindings = { ...structuredClone(DEFAULT_BINDINGS), ...(s.bindings ?? {}) };
    return merged;
  }
  saveSettings(s: Settings) { this.write('tbso.settings', s); }

  /** slot 0 = autosave, 1..3 manual */
  loadSlot(slot: number): SaveData | null {
    const d = this.read<SaveData>(`tbso.save.${slot}`);
    return validateSave(d);
  }
  saveSlot(slot: number, d: SaveData): boolean {
    d.savedAt = Date.now();
    // keep a backup of the previous save so a failed/corrupt write never loses progress
    try {
      const prev = this.ls.getItem(`tbso.save.${slot}`);
      if (prev) this.ls.setItem(`tbso.save.${slot}.bak`, prev);
    } catch { /* storage unavailable: the write below will report failure */ }
    return this.write(`tbso.save.${slot}`, d);
  }
  deleteSlot(slot: number) { try { this.ls.removeItem(`tbso.save.${slot}`); } catch { /* ignore */ } }
  latest(): { slot: number; data: SaveData } | null {
    let best: { slot: number; data: SaveData } | null = null;
    for (let i = 0; i <= 3; i++) {
      const d = this.loadSlot(i) ?? validateSave(this.read<SaveData>(`tbso.save.${i}.bak`));
      if (d && (!best || d.savedAt > best.data.savedAt)) best = { slot: i, data: d };
    }
    return best;
  }
  achievements(): Record<string, number> { return this.read<Record<string, number>>('tbso.ach') ?? this.memAch; }
  private memAch: Record<string, number> = {};
  unlock(id: string): boolean {
    const a = this.achievements();
    if (a[id]) return false;
    a[id] = Date.now();
    if (!this.write('tbso.ach', a)) this.memAch = a;
    return true;
  }
  chaptersSeen(): string[] { return this.read<string[]>('tbso.chapters') ?? []; }
  markChapter(id: string) { const c = new Set(this.chaptersSeen()); c.add(id); this.write('tbso.chapters', [...c]); }
}

export function validateSave(d: unknown): SaveData | null {
  if (!d || typeof d !== 'object') return null;
  const s = d as SaveData;
  if (typeof s.version !== 'number' || s.version > SAVE_VERSION) return null;
  if (typeof s.checkpoint !== 'string' || typeof s.flags !== 'object' || !s.flags) return null;
  return { ...newSave(), ...s, names: s.names ?? {} };
}

export function formatTime(sec: number): string {
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
  return h ? `${h}h ${m.toString().padStart(2, '0')}m` : `${m}m ${Math.floor(sec % 60).toString().padStart(2, '0')}s`;
}
