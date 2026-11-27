// Global game context shared by all scenes.
import type { Game } from '../engine/core';
import { setReduceMotion } from '../engine/core';
import { Store, Settings, SaveData, newSave, ACHIEVEMENTS } from './state';

class Context {
  game!: Game;
  store!: Store;
  settings!: Settings;
  save: SaveData = newSave();
  slot = 0;
  toasts: { title: string; sub: string; t: number }[] = [];
  /** Scene-specific factories registered by main.ts (avoids import cycles). */
  scenes: Record<string, (arg?: any) => import('../engine/core').Scene> = {};
  /** Set by automated tests to accelerate everything. */
  fast = false;

  init(game: Game, store: Store) {
    this.game = game;
    this.store = store;
    this.settings = store.loadSettings();
    this.applySettings();
  }
  applySettings() {
    const s = this.settings;
    const a = this.game.audio;
    a.vol = { master: s.master, music: s.music, sfx: s.sfx, voice: s.voice };
    a.applyVolumes();
    this.game.input.bindings = s.bindings;
    setReduceMotion(!s.screenShake);
  }
  saveSettings() { this.store.saveSettings(this.settings); this.applySettings(); }

  flag(k: string) { return this.save.flags[k]; }
  set(k: string, v: number | string | boolean = true) { this.save.flags[k] = v; }
  inc(k: string, by = 1) { const v = (Number(this.save.flags[k]) || 0) + by; this.save.flags[k] = v; return v; }

  achieve(id: string) {
    if (!this.store.unlock(id)) return;
    const a = ACHIEVEMENTS.find((x) => x.id === id);
    if (!a) return;
    this.toasts.push({ title: a.name, sub: a.desc, t: 0 });
    this.game.audio.sfx('achievement');
    (window as any).__achievements = this.store.achievements();
  }
  /** Adam learns a word (once). Returns true if it was new. */
  learn(word: string): boolean {
    const words = this.words();
    if (words.includes(word)) return false;
    words.push(word);
    this.save.flags.words = words.join('|');
    this.notes.push({ text: word, n: words.length, t: 0 });
    this.game.audio.sfx('pickup', { pitch: 1.3, vol: 0.6 });
    if (words.length >= 25) this.achieve('vocab');
    return true;
  }
  words(): string[] { return String(this.save.flags.words ?? '').split('|').filter(Boolean); }
  notes: { text: string; n: number; t: number }[] = [];
  checkpoint(id: string) {
    this.save.checkpoint = id;
    this.store.saveSlot(0, this.save); // autosave
    this.savedFlash = 2;
  }
  savedFlash = 0;
  goto(name: string, arg?: unknown, kind: import('../engine/core').TransitionKind = 'fade', dur = 0.6) {
    const f = this.scenes[name];
    if (!f) throw new Error(`Unknown scene ${name}`);
    return this.game.go(() => f(arg), kind, dur);
  }
}

export const G = new Context();
