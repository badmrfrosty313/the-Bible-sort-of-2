// Title screen, pause menu, options, controls, save/load, chapter select, achievements.
import { Scene, W, H } from '../../engine/core';
import { drawText, textWidth } from '../../engine/font';
import { ACTIONS, ACTION_LABEL, keyLabel, DEFAULT_BINDINGS } from '../../engine/input';
import { panel, Menu, UI, fillScreen } from '../ui';
import { G } from '../ctx';
import { BeachArt } from './beach';
import { SONGS } from '../music';
import { ACHIEVEMENTS, formatTime, newSave, SaveData } from '../state';
import { drawHud } from '../story';
import { prewarm } from '../world';

export const CHECKPOINT_LABEL: Record<string, string> = {
  theater_intro: 'The Theater',
  creation: 'In the Beginning',
  eden_intro: 'Adam',
  eden_explore: 'Exploring Eden',
  eden_naming: 'Name the Animals',
  eve: 'Eve',
  eve_day: 'Eve in Eden',
  serpent: 'The Serpent',
  fall: 'The Fall',
  leaves: 'Adam & the Leaves',
  exile: 'Consequences',
  epilogue: 'Day Eight',
};

export const CHAPTERS: { id: string; title: string; checkpoint?: string; locked?: boolean }[] = [
  { id: 'coldopen', title: 'Prologue: Day Seven' },
  { id: 'creation', title: 'I. In the Beginning', checkpoint: 'creation' },
  { id: 'eden_intro', title: 'II. Adam', checkpoint: 'eden_intro' },
  { id: 'eden_naming', title: 'III. Name the Animals', checkpoint: 'eden_naming' },
  { id: 'eve', title: 'IV. Eve', checkpoint: 'eve' },
  { id: 'serpent', title: 'V. The Serpent', checkpoint: 'serpent' },
  { id: 'exile', title: 'VI. Consequences', checkpoint: 'exile' },
  { id: 'noah', title: "Noah's Ark", locked: true },
  { id: 'babel', title: 'The Tower of Babel', locked: true },
  { id: 'jonah', title: 'Jonah', locked: true },
];

/** Route a save's checkpoint to the right scene. */
export function resume(save: SaveData) {
  G.save = save;
  const cp = save.checkpoint;
  if (cp === 'theater_intro' || cp === 'creation') return G.goto(cp === 'creation' ? 'creation' : 'theater', 'intro');
  if (cp === 'epilogue') return G.goto('epilogue');
  return G.goto('eden', cp);
}

// ------------------------------------------------------------------ Title
export class Title implements Scene {
  name = 'title';
  noPause = true;
  art = new BeachArt();
  menu!: Menu;
  t = 0;
  sub: Scene | null = null;
  confirmNew = false;
  constructor(private opts: { fromColdOpen?: boolean } = {}) {}
  enter() {
    import('./eden_map').then((m) => prewarm(m.buildEden));
    const a = this.art.adam;
    a.visible = true; a.hanging = true; a.y = 118; a.swing = 0.25; a.action = 'none'; a.eyes = 'happy';
    this.art.god.eyes = 'tired'; this.art.god.hold = undefined; this.art.mugOnSand = true;
    G.game.audio.play(SONGS.TITLE, this.opts.fromColdOpen ? 0.05 : 1);
    if (this.opts.fromColdOpen) G.game.audio.sfx('rimshot');
    this.buildMenu();
  }
  buildMenu() {
    const latest = G.store.latest();
    const items = [
      ...(latest ? [{ label: 'Continue', value: 'continue' }] : []),
      { label: 'New Game', value: 'new' },
      { label: 'Load Game', value: 'load', disabled: !latest },
      { label: 'Chapter Select', value: 'chapters' },
      { label: 'Options', value: 'options' },
      { label: 'Achievements', value: 'ach' },
      { label: 'Credits', value: 'credits' },
      ...((window as any).electron ? [{ label: 'Quit', value: 'quit' }] : []),
    ];
    this.menu = new Menu(items, (i) => this.pick(items[i].value!));
  }
  pick(v: string) {
    const latest = G.store.latest();
    switch (v) {
      case 'continue': if (latest) { G.slot = latest.slot; resume(latest.data); } break;
      case 'new':
        if (latest && !this.confirmNew) {
          this.sub = new Confirm('Start a new game? Your saves are kept in their slots,\nbut the autosave will be replaced.', (yes) => { this.sub = null; if (yes) this.startNew(); });
        } else this.startNew();
        break;
      case 'load': this.sub = new SaveLoad('load', () => (this.sub = null)); break;
      case 'chapters': this.sub = new ChapterSelect(() => (this.sub = null)); break;
      case 'options': this.sub = new Options(() => (this.sub = null)); break;
      case 'ach': this.sub = new Achievements(() => (this.sub = null)); break;
      case 'credits': G.goto('credits', 'menu'); break;
      case 'quit': (window as any).electron?.quit?.(); break;
    }
  }
  startNew() {
    G.save = newSave();
    G.slot = 0;
    G.game.audio.stopMusic(1);
    G.goto('theater', 'intro', 'curtain', 0.9);
  }
  update(dt: number) {
    this.t += dt;
    this.art.update(dt);
    if (G.game.transitioning) return;
    if (this.sub) { this.sub.update(dt); return; }
    this.menu.update();
    // poke Adam for fun
    if (G.game.input.pressed('cancel')) { this.art.adam.swing = 0.8; G.game.audio.sfx('bonk'); }
  }
  draw(ctx: CanvasRenderingContext2D) {
    this.art.drawBack(ctx);
    this.art.drawMid(ctx);
    this.art.drawFront(ctx);
    // logo
    const lx = W / 2 + 40, ly = 24;
    const bob = Math.round(Math.sin(this.t * 1.5) * 1.5);
    drawText(ctx, 'THE BIBLE', lx, ly + bob, { align: 'center', scale: 4, color: '#ffd860', outline: '#5a2a10' });
    drawText(ctx, 'THE BIBLE', lx, ly + bob, { align: 'center', scale: 4, color: '#ffd860', shadow: null });
    // highlight stripe on the letters
    ctx.save(); ctx.globalAlpha = 0.35; ctx.fillStyle = '#fff6c0'; ctx.fillRect(lx - 90, ly + bob + 2, 180, 3); ctx.restore();
    drawText(ctx, 'THE BIBLE', lx, ly + bob, { align: 'center', scale: 4, color: 'rgba(0,0,0,0)', shadow: null });
    // wooden sign with "...SORT OF"
    const sx = lx - 46, sy = ly + 34 + bob;
    ctx.fillStyle = '#4a2a18'; ctx.fillRect(sx - 1, sy - 1, 94, 22);
    ctx.fillStyle = '#b8864e'; ctx.fillRect(sx, sy, 92, 20);
    ctx.fillStyle = '#d8a86a'; ctx.fillRect(sx, sy, 92, 2);
    ctx.fillStyle = '#8a5a30'; for (let i = 0; i < 4; i++) ctx.fillRect(sx + 4 + i * 24, sy + 9 + (i % 2), 14, 1);
    drawText(ctx, '...SORT OF', lx, sy + 4, { align: 'center', scale: 2, color: '#3a1a0a', shadow: null });
    for (const [vx, vy] of [[sx - 4, sy + 2], [sx + 90, sy + 14], [sx + 86, sy - 2]]) { ctx.fillStyle = '#3f8a3a'; ctx.fillRect(vx, vy, 6, 3); ctx.fillStyle = '#6ab84a'; ctx.fillRect(vx + 1, vy, 3, 2); }
    if (!this.sub) {
      const mx = lx, my = 92;
      const mh = this.menu.items.length * 12;
      const g = ctx.createRadialGradient(mx, my + mh / 2, 10, mx, my + mh / 2, 80);
      g.addColorStop(0, 'rgba(30,10,40,0.55)'); g.addColorStop(1, 'rgba(30,10,40,0)');
      ctx.fillStyle = g; ctx.fillRect(mx - 90, my - 20, 180, mh + 40);
      this.menu.draw(ctx, mx, my, { align: 'center', spacing: 12, outline: '#2a1030' });
    } else this.sub.draw(ctx);
    drawText(ctx, 'v0.2 alpha  ·  Genesis', 4, H - 10, { color: 'rgba(255,240,220,0.55)', shadow: null });
    drawHud(ctx);
  }
}

// ------------------------------------------------------------------ generic confirm box
export class Confirm implements Scene {
  name = 'confirm';
  menu: Menu;
  constructor(private text: string, private done: (yes: boolean) => void) {
    this.menu = new Menu([{ label: 'No' }, { label: 'Yes' }], (i) => this.done(i === 1), () => this.done(false));
  }
  update() { this.menu.update(); }
  draw(ctx: CanvasRenderingContext2D) {
    const lines = this.text.split('\n');
    const w = Math.max(...lines.map((l) => textWidth(l))) + 30;
    const h = lines.length * 11 + 44;
    const x = (W - w) / 2, y = (H - h) / 2;
    panel(ctx, x, y, w, h);
    lines.forEach((l, i) => drawText(ctx, l, W / 2, y + 10 + i * 11, { align: 'center' }));
    this.menu.draw(ctx, W / 2, y + h - 30, { align: 'center' });
  }
}

// ------------------------------------------------------------------ Options
export class Options implements Scene {
  name = 'options';
  index = 0;
  sub: Scene | null = null;
  constructor(private done: () => void) {}
  rows(): { label: string; value: () => string; adjust?: (d: number) => void; activate?: () => void }[] {
    const s = G.settings;
    const pct = (v: number) => `${Math.round(v * 100)}%`;
    const vol = (k: 'master' | 'music' | 'sfx' | 'voice') => (d: number) => { s[k] = Math.max(0, Math.min(1, Math.round((s[k] + d * 0.1) * 10) / 10)); G.saveSettings(); if (k !== 'music') G.game.audio.sfx('cursor'); };
    const tog = (k: 'autoAdvance' | 'screenShake' | 'reduceFlashing' | 'largeText') => () => { s[k] = !s[k]; G.saveSettings(); };
    const speeds = [0.5, 1, 1.5, 2, 3, 99];
    const speedName = (v: number) => (v >= 99 ? 'Instant' : v === 1 ? 'Normal' : `${v}x`);
    return [
      { label: 'Master Volume', value: () => pct(s.master), adjust: vol('master') },
      { label: 'Music', value: () => pct(s.music), adjust: vol('music') },
      { label: 'Sound Effects', value: () => pct(s.sfx), adjust: vol('sfx') },
      { label: 'Voices (text blips)', value: () => pct(s.voice), adjust: vol('voice') },
      { label: 'Text Speed', value: () => speedName(s.textSpeed), adjust: (d) => { const i = Math.max(0, Math.min(speeds.length - 1, speeds.indexOf(s.textSpeed) + d)); s.textSpeed = speeds[i < 0 ? 1 : i]; G.saveSettings(); } },
      { label: 'Auto-Advance Dialogue', value: () => (s.autoAdvance ? 'On' : 'Off'), adjust: tog('autoAdvance'), activate: tog('autoAdvance') },
      { label: 'Large Dialogue Text', value: () => (s.largeText ? 'On' : 'Off'), adjust: tog('largeText'), activate: tog('largeText') },
      { label: 'Screen Shake', value: () => (s.screenShake ? 'On' : 'Off'), adjust: tog('screenShake'), activate: tog('screenShake') },
      { label: 'Reduce Flashing', value: () => (s.reduceFlashing ? 'On' : 'Off'), adjust: tog('reduceFlashing'), activate: tog('reduceFlashing') },
      { label: 'Fullscreen', value: () => (document.fullscreenElement ? 'On' : 'Off'), activate: () => toggleFullscreen(), adjust: () => toggleFullscreen() },
      { label: 'Controls...', value: () => '', activate: () => (this.sub = new Controls(() => (this.sub = null))) },
      { label: 'Back', value: () => '', activate: () => this.done() },
    ];
  }
  update(dt: number) {
    if (this.sub) { this.sub.update(dt); return; }
    const inp = G.game.input;
    const rows = this.rows();
    if (inp.nav('down')) { this.index = (this.index + 1) % rows.length; G.game.audio.sfx('cursor'); }
    if (inp.nav('up')) { this.index = (this.index - 1 + rows.length) % rows.length; G.game.audio.sfx('cursor'); }
    const r = rows[this.index];
    if (inp.nav('left')) r.adjust?.(-1);
    if (inp.nav('right')) r.adjust?.(1);
    if (inp.pressed('confirm')) { G.game.audio.sfx('select'); r.activate ? r.activate() : r.adjust?.(1); }
    if (inp.pressed('cancel') || inp.pressed('menu')) { G.game.audio.sfx('back'); this.done(); }
  }
  draw(ctx: CanvasRenderingContext2D) {
    if (this.sub) { this.sub.draw(ctx); return; }
    fillScreen(ctx, '#0b0710', 0.55);
    const rows = this.rows();
    const w = 300, h = rows.length * 13 + 34;
    const x = (W - w) / 2, y = (H - h) / 2;
    panel(ctx, x, y, w, h);
    drawText(ctx, 'OPTIONS', W / 2, y + 8, { align: 'center', color: UI.hi });
    rows.forEach((r, i) => {
      const sel = i === this.index;
      const yy = y + 24 + i * 13;
      drawText(ctx, r.label, x + 20, yy, { color: sel ? UI.hi : UI.text });
      const v = r.value();
      if (v) drawText(ctx, (sel && r.adjust ? '< ' : '') + v + (sel && r.adjust ? ' >' : ''), x + w - 16, yy, { align: 'right', color: sel ? UI.hi : UI.dim });
      if (sel) drawText(ctx, '▶', x + 10, yy, { color: UI.hi });
    });
  }
}

function toggleFullscreen() {
  try {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen();
  } catch { /* not allowed in this context */ }
}

export class Controls implements Scene {
  name = 'controls';
  index = 0;
  waiting = false;
  constructor(private done: () => void) {}
  update() {
    const inp = G.game.input;
    if (this.waiting) return;
    const n = ACTIONS.length + 2;
    if (inp.nav('down')) { this.index = (this.index + 1) % n; G.game.audio.sfx('cursor'); }
    if (inp.nav('up')) { this.index = (this.index - 1 + n) % n; G.game.audio.sfx('cursor'); }
    if (inp.pressed('confirm')) {
      if (this.index < ACTIONS.length) {
        const a = ACTIONS[this.index];
        this.waiting = true;
        inp.captureNext = (code) => {
          this.waiting = false;
          if (code === 'Escape' && a !== 'menu') return;
          // remove the key from other actions to avoid conflicts, then make it primary
          for (const k of ACTIONS) G.settings.bindings[k] = G.settings.bindings[k].filter((c) => c !== code);
          G.settings.bindings[a] = [code, ...G.settings.bindings[a]].slice(0, 3);
          G.saveSettings();
          G.game.audio.sfx('select');
          inp.consume();
        };
      } else if (this.index === ACTIONS.length) {
        G.settings.bindings = structuredClone(DEFAULT_BINDINGS); G.saveSettings(); G.game.audio.sfx('select');
      } else this.done();
    }
    if (inp.pressed('cancel')) { G.game.audio.sfx('back'); this.done(); }
  }
  draw(ctx: CanvasRenderingContext2D) {
    fillScreen(ctx, '#0b0710', 0.6);
    const w = 330, h = (ACTIONS.length + 2) * 12 + 46;
    const x = (W - w) / 2, y = (H - h) / 2;
    panel(ctx, x, y, w, h);
    drawText(ctx, 'CONTROLS  (keyboard)', W / 2, y + 8, { align: 'center', color: UI.hi });
    const rows = [...ACTIONS.map((a) => [ACTION_LABEL[a], G.settings.bindings[a].map(keyLabel).join(' / ')]), ['Reset to defaults', ''], ['Back', '']];
    rows.forEach(([l, v], i) => {
      const sel = i === this.index;
      const yy = y + 24 + i * 12;
      drawText(ctx, l, x + 20, yy, { color: sel ? UI.hi : UI.text });
      drawText(ctx, sel && this.waiting ? 'press a key...' : v, x + w - 14, yy, { align: 'right', color: sel ? UI.hi : UI.dim });
      if (sel) drawText(ctx, '▶', x + 10, yy, { color: UI.hi });
    });
    drawText(ctx, 'Gamepad: A confirm · B back · Y inventory · X run · RB fast-forward · Start pause', W / 2, y + h - 14, { align: 'center', color: UI.dim });
  }
}

// ------------------------------------------------------------------ Save / Load
export class SaveLoad implements Scene {
  name = 'saveload';
  index = 0;
  confirm: Confirm | null = null;
  msg = '';
  constructor(private mode: 'save' | 'load', private done: () => void) { if (mode === 'save') this.index = 1; }
  update(dt: number) {
    if (this.confirm) { this.confirm.update(); return; }
    const inp = G.game.input;
    const first = this.mode === 'save' ? 1 : 0;
    if (inp.nav('down')) { this.index = Math.min(3, this.index + 1); G.game.audio.sfx('cursor'); }
    if (inp.nav('up')) { this.index = Math.max(first, this.index - 1); G.game.audio.sfx('cursor'); }
    if (inp.pressed('cancel')) { G.game.audio.sfx('back'); this.done(); return; }
    if (inp.pressed('confirm')) {
      const slot = this.index;
      const existing = G.store.loadSlot(slot);
      if (this.mode === 'save') {
        const doSave = () => { const ok = G.store.saveSlot(slot, structuredClone(G.save)); G.slot = slot; this.msg = ok ? `Saved to slot ${slot}.` : 'Could not save (storage full or blocked).'; G.game.audio.sfx(ok ? 'pickup' : 'deny'); };
        if (existing) this.confirm = new Confirm(`Overwrite slot ${slot}?`, (y) => { this.confirm = null; if (y) doSave(); });
        else doSave();
      } else {
        if (!existing) { G.game.audio.sfx('deny'); return; }
        G.game.audio.sfx('select');
        G.slot = slot;
        G.game.overlays = [];
        resume(existing);
      }
    }
    void dt;
  }
  draw(ctx: CanvasRenderingContext2D) {
    fillScreen(ctx, '#0b0710', 0.6);
    const w = 320, h = 4 * 34 + 40;
    const x = (W - w) / 2, y = (H - h) / 2;
    panel(ctx, x, y, w, h);
    drawText(ctx, this.mode === 'save' ? 'SAVE GAME' : 'LOAD GAME', W / 2, y + 8, { align: 'center', color: UI.hi });
    for (let s = 0; s <= 3; s++) {
      const d = G.store.loadSlot(s);
      const yy = y + 24 + s * 34;
      const sel = s === this.index;
      const disabled = this.mode === 'save' && s === 0;
      panel(ctx, x + 10, yy, w - 20, 30, { style: 'dark', alpha: sel ? 1 : 0.6 });
      const title = s === 0 ? 'Autosave' : `Slot ${s}`;
      drawText(ctx, title, x + 20, yy + 6, { color: disabled ? UI.dim : sel ? UI.hi : UI.text });
      if (d) {
        drawText(ctx, `${d.chapter}: ${CHECKPOINT_LABEL[d.checkpoint] ?? d.checkpoint}`, x + 80, yy + 6, { color: UI.text });
        drawText(ctx, `${formatTime(d.playTime)}  ·  ${new Date(d.savedAt).toLocaleString()}`, x + 80, yy + 17, { color: UI.dim });
      } else drawText(ctx, '— empty —', x + 80, yy + 11, { color: UI.dim });
      if (sel) drawText(ctx, '▶', x + 4, yy + 11, { color: UI.hi });
    }
    if (this.msg) drawText(ctx, this.msg, W / 2, y + h - 12, { align: 'center', color: UI.hi });
    if (this.confirm) this.confirm.draw(ctx);
  }
}

// ------------------------------------------------------------------ Chapter select
export class ChapterSelect implements Scene {
  name = 'chapters';
  index = 0;
  constructor(private done: () => void) {}
  unlocked(id: string) { return G.store.chaptersSeen().includes(id) || id === 'coldopen'; }
  update() {
    const inp = G.game.input;
    const n = CHAPTERS.length;
    if (inp.nav('down')) { this.index = (this.index + 1) % n; G.game.audio.sfx('cursor'); }
    if (inp.nav('up')) { this.index = (this.index - 1 + n) % n; G.game.audio.sfx('cursor'); }
    if (inp.pressed('cancel')) { G.game.audio.sfx('back'); this.done(); }
    if (inp.pressed('confirm')) {
      const c = CHAPTERS[this.index];
      if (c.locked || !this.unlocked(c.id)) { G.game.audio.sfx('deny'); return; }
      G.game.audio.sfx('select');
      if (c.id === 'coldopen') { G.goto('coldopen'); return; }
      const s = newSave();
      s.checkpoint = c.checkpoint!;
      s.flags = chapterFlags(c.id);
      G.slot = 0;
      resume(s);
    }
  }
  draw(ctx: CanvasRenderingContext2D) {
    fillScreen(ctx, '#0b0710', 0.6);
    const w = 260, h = CHAPTERS.length * 14 + 40;
    const x = (W - w) / 2, y = (H - h) / 2;
    panel(ctx, x, y, w, h);
    drawText(ctx, 'CHAPTER SELECT', W / 2, y + 8, { align: 'center', color: UI.hi });
    drawText(ctx, 'GENESIS', x + 14, y + 22, { color: UI.dim });
    CHAPTERS.forEach((c, i) => {
      const sel = i === this.index;
      const yy = y + 32 + i * 14 + (c.locked ? 6 : 0);
      if (c.id === 'noah') drawText(ctx, 'COMING... EVENTUALLY', x + 14, yy - 9, { color: UI.dim });
      const open = !c.locked && this.unlocked(c.id);
      drawText(ctx, open ? c.title : c.locked ? c.title : '??????', x + 26, yy, { color: !open ? UI.dim : sel ? UI.hi : UI.text });
      if (c.locked) drawText(ctx, 'locked', x + w - 14, yy, { align: 'right', color: UI.dim });
      if (sel) drawText(ctx, '▶', x + 14, yy, { color: UI.hi });
    });
  }
}

/** Sensible flag state when starting at a chapter. */
export function chapterFlags(id: string): Record<string, boolean | number | string> {
  const f: Record<string, boolean | number | string> = {};
  const order = ['creation', 'eden_intro', 'eden_naming', 'eve', 'serpent', 'exile'];
  const idx = order.indexOf(id);
  if (idx >= 2) { f.introDone = true; f.explored = 3; }
  if (idx >= 3) { f.namingDone = true; f.jeff = true; }
  if (idx >= 4) { f.eveMade = true; f.eveNamed = 5; }
  if (idx >= 5) { f.fallen = true; f.leaves = true; }
  return f;
}

// ------------------------------------------------------------------ Achievements
export class Achievements implements Scene {
  name = 'achievements';
  scroll = 0;
  constructor(private done: () => void) {}
  update() {
    const inp = G.game.input;
    if (inp.nav('down')) this.scroll = Math.min(ACHIEVEMENTS.length - 8, this.scroll + 1);
    if (inp.nav('up')) this.scroll = Math.max(0, this.scroll - 1);
    if (inp.pressed('cancel') || inp.pressed('confirm')) { G.game.audio.sfx('back'); this.done(); }
  }
  draw(ctx: CanvasRenderingContext2D) {
    fillScreen(ctx, '#0b0710', 0.6);
    const got = G.store.achievements();
    const w = 380, h = 8 * 24 + 40;
    const x = (W - w) / 2, y = (H - h) / 2;
    panel(ctx, x, y, w, h);
    const n = Object.keys(got).length;
    drawText(ctx, `ACHIEVEMENTS  ${n}/${ACHIEVEMENTS.length}`, W / 2, y + 8, { align: 'center', color: UI.hi });
    ACHIEVEMENTS.slice(this.scroll, this.scroll + 8).forEach((a, i) => {
      const yy = y + 24 + i * 24;
      const have = !!got[a.id];
      ctx.fillStyle = have ? '#e8c060' : '#3a2f50'; ctx.fillRect(x + 12, yy + 2, 14, 14);
      ctx.fillStyle = have ? '#fff2b8' : '#4a3f60'; ctx.fillRect(x + 14, yy + 4, 4, 4);
      drawText(ctx, have || !a.secret ? a.name : '???', x + 34, yy + 1, { color: have ? UI.hi : UI.text });
      drawText(ctx, have || !a.secret ? a.desc : 'A secret. Keep poking things.', x + 34, yy + 11, { color: UI.dim });
    });
    if (ACHIEVEMENTS.length > 8) drawText(ctx, '▲▼ scroll', x + w - 12, y + 8, { align: 'right', color: UI.dim });
  }
}

// ------------------------------------------------------------------ Pause overlay
export class Pause implements Scene {
  name = 'pause';
  menu: Menu;
  sub: Scene | null = null;
  constructor() {
    this.menu = new Menu(
      [{ label: 'Resume' }, { label: 'Save Game' }, { label: 'Load Game' }, { label: 'Options' }, { label: 'Achievements' }, { label: 'Quit to Title' }],
      (i) => {
        if (i === 0) this.close();
        if (i === 1) this.sub = new SaveLoad('save', () => (this.sub = null));
        if (i === 2) this.sub = new SaveLoad('load', () => (this.sub = null));
        if (i === 3) this.sub = new Options(() => (this.sub = null));
        if (i === 4) this.sub = new Achievements(() => (this.sub = null));
        if (i === 5) this.sub = new Confirm('Quit to the title screen?\nUnsaved progress since the last autosave will be lost.', (y) => { this.sub = null; if (y) { G.game.overlays = []; G.goto('title'); } });
      },
      () => this.close(),
    );
  }
  close() { G.game.overlays = G.game.overlays.filter((o) => o !== this); G.game.input.consume(); }
  update(dt: number) {
    if (this.sub) { this.sub.update(dt); return; }
    if (G.game.input.pressed('menu')) { this.close(); return; }
    this.menu.update();
  }
  draw(ctx: CanvasRenderingContext2D) {
    if (this.sub) { this.sub.draw(ctx); return; }
    fillScreen(ctx, '#0b0710', 0.55);
    const w = 150, h = 6 * 13 + 34;
    const x = (W - w) / 2, y = (H - h) / 2;
    panel(ctx, x, y, w, h);
    drawText(ctx, 'PAUSED', W / 2, y + 8, { align: 'center', color: UI.hi });
    this.menu.draw(ctx, x + 22, y + 24);
    drawText(ctx, `${CHECKPOINT_LABEL[G.save.checkpoint] ?? ''}  ·  ${formatTime(G.save.playTime)}`, W / 2, y + h + 6, { align: 'center', color: UI.dim, outline: '#0b0710' });
  }
}
