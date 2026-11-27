// Base class for scripted scenes. Cutscenes are plain async functions:
//   await this.say('god', 'This is nice.', { expr: 'happy' });
import { Scene, Clock, W, H } from '../engine/core';
import { Dialogue, SayOpts } from './dialogue';
import { World } from './world';
import { Actor } from './actor';
import { G } from './ctx';
import { drawText, textWidth } from '../engine/font';
import { drawToasts, UI, panel } from './ui';
import type { Song } from '../engine/audio';

export abstract class StoryScene implements Scene {
  abstract name: string;
  clock = new Clock();
  dlg = new Dialogue();
  world: World | null = null;
  bars = 0; // letterbox 0..1
  barsTarget = 0;
  fade = 0; // black overlay
  fadeColor = '#000';
  private fadeAnim: { from: number; to: number; t: number; dur: number; resolve: () => void } | null = null;
  card: { title: string; sub?: string; t: number; dur: number } | null = null;
  busy = false; // a script is running that owns control
  noPause = false;
  hint: { text: string; t: number } | null = null;
  started = false;
  /** where dialogue boxes go by default in this scene (keep the action visible) */
  dialogueSide: 'top' | 'bottom' = 'bottom';

  enter() {
    this.clock = new Clock();
    this.started = true;
    this.busy = true;
    this.run().catch((e) => G.game.report(e)).finally(() => { this.busy = false; });
  }
  exit() { this.clock.cancel(); }

  /** The scene's main script. */
  protected abstract run(): Promise<void>;

  // ---------------- script helpers
  wait(sec: number) { return this.clock.wait(G.fast ? sec * 0.02 : sec); }
  until(c: () => boolean) { return this.clock.until(c); }
  say(who: string, text: string, opts: SayOpts = {}) {
    const actor = this.actorFor(who);
    if (actor) actor.talking = true;
    let side = this.dialogueSide;
    if (this.world && !opts.side) {
      // keep the action visible: if the speaker (or the player) is low on screen, talk from the top
      const a = actor ?? this.world.player;
      if (a && a.visible && a.y - this.world.cam.y > 270 - 92) side = 'top';
    }
    return this.dlg.say(who, text, { side, ...opts }).then(() => { if (actor) actor.talking = false; });
  }
  /** Map speaker ids to world actors so their sprites animate while speaking. */
  actorFor(who: string): Actor | undefined {
    if (!this.world) return undefined;
    const id = who === 'godoff' || who === 'godfar' || who === 'godtheater' ? '' : who === 'jeff' ? 'eagle' : who;
    return this.world.actors.find((a) => a.id === id);
  }
  choose(opts: string[], o?: Parameters<Dialogue['choose']>[1]) { return this.dlg.choose(opts, o); }
  letterbox(on: boolean) { this.barsTarget = on ? 1 : 0; }
  fadeTo(to: number, dur = 0.6, color = '#000'): Promise<void> {
    this.fadeColor = color;
    if (G.fast) dur = 0.01;
    return new Promise((resolve) => { this.fadeAnim = { from: this.fade, to, t: 0, dur, resolve }; });
  }
  async showCard(title: string, sub?: string, dur = 2.6) {
    this.card = { title, sub, t: 0, dur };
    await this.wait(dur);
    this.card = null;
  }
  music(song: Song | null, fade = 0.8) { G.game.audio.play(song, fade); }
  sfx(name: string, opt?: { pitch?: number; vol?: number }) { G.game.audio.sfx(name, opt); }
  showHint(text: string) { this.hint = { text, t: 0 }; }
  get controls() { return !!this.world?.controlEnabled; }
  set controls(v: boolean) { if (this.world) this.world.controlEnabled = v; }

  // ---------------- frame
  update(dt: number) {
    // a failing scripted condition must never freeze dialogue: isolate the clock
    try { this.clock.tick(dt); } catch (e) { G.game.report(e); }
    const skipping = G.game.input.held('skip') && this.busy;
    G.game.timeScale = skipping && !this.dlg.choice ? 3 : 1;
    this.dlg.update(dt);
    if (this.world) this.world.update(dt, !this.dlg.active && !this.busy);
    this.bars += (this.barsTarget - this.bars) * Math.min(1, dt * 6);
    if (this.fadeAnim) {
      const f = this.fadeAnim;
      f.t += dt;
      const p = Math.min(1, f.t / f.dur);
      this.fade = f.from + (f.to - f.from) * p;
      if (p >= 1) { this.fadeAnim = null; f.resolve(); }
    }
    if (this.card) this.card.t += dt;
    if (this.hint) { this.hint.t += dt; if (this.hint.t > 6) this.hint = null; }
    G.save.playTime += dt;
    // pause
    if (!this.noPause && G.game.input.pressed('menu') && !G.game.transitioning && !this.dlg.choice) {
      G.game.overlays.push(G.scenes.pause());
    }
    this.tick(dt);
  }
  /** Per-frame hook for subclasses. */
  tick(_dt: number) {}

  abstract drawScene(ctx: CanvasRenderingContext2D): void;

  draw(ctx: CanvasRenderingContext2D) {
    this.drawScene(ctx);
    if (this.bars > 0.01) {
      const bh = Math.round(this.bars * 22);
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, W, bh);
      ctx.fillRect(0, H - bh, W, bh);
    }
    if (this.fade > 0.001) { ctx.save(); ctx.globalAlpha = this.fade; ctx.fillStyle = this.fadeColor; ctx.fillRect(0, 0, W, H); ctx.restore(); }
    if (this.card) this.drawCard(ctx, this.card);
    this.drawOver(ctx);
    this.dlg.draw(ctx);
    if (this.hint && !this.dlg.active) {
      const a = Math.min(1, this.hint.t * 3, (6 - this.hint.t) * 2);
      ctx.save(); ctx.globalAlpha = a;
      drawText(ctx, this.hint.text, W / 2, 8, { align: 'center', color: UI.text, outline: '#1a0f22' });
      ctx.restore();
    }
    drawHud(ctx);
  }
  drawOver(_ctx: CanvasRenderingContext2D) {}

  private drawCard(ctx: CanvasRenderingContext2D, c: { title: string; sub?: string; t: number; dur: number }) {
    const a = Math.min(1, c.t * 2.5, (c.dur - c.t) * 2.5);
    ctx.save();
    ctx.globalAlpha = Math.max(0, a);
    drawText(ctx, c.title, W / 2, H / 2 - 14, { align: 'center', scale: 2, color: UI.hi, outline: '#1a0f22' });
    if (c.sub) drawText(ctx, c.sub, W / 2, H / 2 + 8, { align: 'center', color: UI.text, outline: '#1a0f22' });
    ctx.restore();
  }
}

export function drawHud(ctx: CanvasRenderingContext2D) {
  drawToasts(ctx, 1 / 60);
  const n = G.notes[0];
  if (n) {
    n.t += 1 / 60;
    const life = 2.6;
    const a = Math.min(1, n.t * 5, (life - n.t) * 4);
    const label = `NEW WORD: ${n.text}`;
    const w = textWidth(label) + 34;
    const x = 6, y = 6 + (1 - Math.min(1, n.t * 6)) * -10;
    ctx.save(); ctx.globalAlpha = Math.max(0, a);
    panel(ctx, x, y, w, 17, { style: 'dark' });
    ctx.fillStyle = '#efe2c0'; ctx.fillRect(x + 6, y + 4, 9, 9); ctx.fillStyle = '#8a3a2a'; ctx.fillRect(x + 6, y + 4, 2, 9);
    drawText(ctx, label, x + 20, y + 5, { color: UI.hi });
    drawText(ctx, String(n.n), x + w - 6, y + 5, { align: 'right', color: UI.dim });
    ctx.restore();
    if (n.t > life) G.notes.shift();
  }
  if (G.savedFlash > 0) {
    G.savedFlash -= 1 / 60;
    const a = Math.min(1, G.savedFlash * 2);
    ctx.save(); ctx.globalAlpha = a;
    // little quill + book icon
    ctx.fillStyle = '#8a3a2a'; ctx.fillRect(W - 22, H - 18, 12, 9);
    ctx.fillStyle = '#efe2c0'; ctx.fillRect(W - 21, H - 17, 10, 7);
    ctx.fillStyle = '#8a3a2a'; ctx.fillRect(W - 16, H - 17, 1, 7);
    drawText(ctx, 'Saved', W - 26, H - 17, { align: 'right', color: UI.text, outline: '#1a0f22' });
    ctx.restore();
  }
}
