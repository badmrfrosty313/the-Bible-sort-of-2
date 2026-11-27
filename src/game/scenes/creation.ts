// Interactive Creation: six days, six tiny toys, one exhausted deity.
import { W, H } from '../../engine/core';
import { PixelCanvas, hex, rng } from '../../engine/gfx';
import { drawText, textWidth } from '../../engine/font';
import { StoryScene } from '../story';
import { G } from '../ctx';
import { SONGS } from '../music';
import { cached } from '../../art/sprites';
import { animalFrame, AnimalKind } from '../../art/animals';
import { humanFrame } from '../../art/sprites';
import { ADAM } from '../../art/human';
import { panel, UI } from '../ui';
import { prewarm } from '../world';

type Phase = 'none' | 'switch' | 'horizon' | 'land' | 'plants' | 'sun' | 'moon' | 'stars' | 'workshop' | 'clay' | 'breathe';

const PARTS = {
  head: ['Fish', 'Bird', 'Duck bill'],
  body: ['Fish', 'Bird', 'Beaver'],
  tail: ['Fish', 'Bird', 'Beaver'],
};

function handCursor() {
  return cached('creation:hand', () => {
    const pc = new PixelCanvas(14, 16);
    const s = hex('#f4d8b8'), sl = hex('#fff0dc');
    pc.rect(3, 0, 3, 8, s); pc.px(4, 0, sl); pc.rect(4, 1, 1, 5, sl); // index finger up
    pc.rect(1, 7, 11, 7, s); pc.rect(6, 6, 2, 2, s); pc.rect(8, 6, 2, 2, s); pc.rect(10, 7, 2, 2, s);
    pc.rect(2, 8, 4, 1, sl);
    pc.rect(2, 14, 9, 2, hex('#e2cfa6')); // robe sleeve
    pc.outline(0.8);
    return pc;
  });
}

export class Creation extends StoryScene {
  name = 'creation';
  phase: Phase = 'none';
  cur = { x: W / 2, y: H / 2 };
  light = 0;
  flips = 0;
  lightOn = false;
  sea: number | null = null; // horizon y
  seaPreview = H / 2;
  terrain = new Float32Array(W);
  plants: { x: number; kind: number; t: number }[] = [];
  sun: { x: number; y: number } | null = null;
  moon: { x: number; y: number } | null = null;
  stars: { x: number; y: number; tw: number }[] = [];
  night = 0;
  fish: { x: number; y: number; vx: number }[] = [];
  birds: { x: number; y: number; vx: number; ph: number }[] = [];
  oddities: { x: number; y: number; t: number; name: string }[] = [];
  workshop = { slot: 0, sel: [0, 0, 0], made: new Set<string>() };
  animals: { kind: AnimalKind; x: number; y: number; vy: number; landed: boolean; dir: number }[] = [];
  clay = 0;
  breath = 0;
  adamUp = false;
  quips: { text: string; t: number }[] = [];
  sparkles: { x: number; y: number; t: number }[] = [];
  dayLabel = '';
  ready = false; // player can continue
  pressedContinue = false;

  protected async run() {
    G.checkpoint('creation');
    import('./eden_map').then((m) => prewarm(m.buildEden));
    this.music(null);
    this.fade = 1;
    await this.fadeTo(0, 1.2);
    // ---------------------------------------------------------- DAY ONE
    await this.day('DAY ONE', 'Light');
    await this.say('god', 'In the beginning, the earth was without form, and void.', { expr: 'neutral', side: 'top' });
    await this.say('god', 'And darkness was upon the face of the deep.', { expr: 'neutral', side: 'top' });
    await this.say('god', 'Very moody. Bit hard to find anything.', { expr: 'think', side: 'top' });
    await this.say('god', 'Let there be...', { expr: 'sly', side: 'top' });
    this.phase = 'switch';
    this.showHint(`[${G.game.input.label('confirm')}] Flip the switch`);
    await this.until(() => this.flips >= 1);
    this.hint = null;
    this.music(SONGS.CREATION, 2);
    await this.wait(0.8);
    await this.say('god', '[w]Light.[/w]', { expr: 'happy', side: 'top' });
    await this.say('god', 'And I saw the light, that it was good.', { expr: 'proud', side: 'top' });
    this.ready = true;
    this.showHint(`Flip it some more, or [${G.game.input.label('cancel')}] to continue`);
    await this.until(() => this.pressedContinue);
    this.phase = 'none'; this.ready = false; this.hint = null;
    if (!this.lightOn) { this.lightOn = true; this.sfx('light'); }
    await this.say('god', 'The light I call Day. The dark I call Night.', { expr: 'neutral', side: 'top' });
    await this.say('god', 'Naming things is easy. I should get someone else to do it.', { expr: 'think', side: 'top' });
    // ---------------------------------------------------------- DAY TWO
    await this.day('DAY TWO', 'The Sky');
    await this.say('god', "Next: there's water everywhere. Up, down, sideways.", { expr: 'neutral', side: 'top' });
    await this.say('god', "Let's put some sky in the middle of it.", { expr: 'neutral', side: 'top' });
    this.phase = 'horizon';
    this.showHint(`Move to choose where the sky ends. [${G.game.input.label('confirm')}] to separate the waters`);
    await this.until(() => this.sea !== null);
    this.phase = 'none'; this.hint = null;
    this.sfx('whoosh');
    const s = this.sea!;
    if (s < 100) await this.say('god', 'A lot of ocean. The fish are going to love this. Once fish exist.', { expr: 'think', side: 'bottom' });
    else if (s > 190) await this.say('god', "That's a LOT of sky. Bold. Very roomy.", { expr: 'skeptical', side: 'top' });
    else await this.say('god', 'Perfect. Sky up there. Water down here. Nobody gets confused.', { expr: 'proud', side: 'top' });
    // ---------------------------------------------------------- DAY THREE
    await this.day('DAY THREE', 'Land & Plants');
    await this.say('god', 'Now: somewhere to stand.', { expr: 'neutral', side: 'top' });
    this.phase = 'land';
    this.showHint(`Hold [${G.game.input.label('confirm')}] to raise land. [${G.game.input.label('cancel')}] when you're happy`);
    this.ready = true; this.pressedContinue = false;
    await this.until(() => this.pressedContinue && this.landAmount() > 400);
    this.ready = false; this.hint = null;
    if (this.landAmount() < 1500) { this.raise(W / 2, 30, 1); await this.say('god', 'A bit more. People will want elbow room.', { expr: 'neutral', side: 'top' }); }
    await this.say('god', 'And let the earth bring forth grass, and herbs, and trees.', { expr: 'neutral', side: 'top' });
    this.phase = 'plants';
    this.pressedContinue = false; this.ready = true;
    this.showHint(`[${G.game.input.label('confirm')}] to plant. [${G.game.input.label('cancel')}] when done`);
    await this.until(() => this.pressedContinue && this.plants.length >= 3);
    this.phase = 'none'; this.ready = false; this.hint = null;
    if (this.plants.length > 40) await this.say('god', 'Okay. There are... a lot of trees. Somebody is going to comment on that.', { expr: 'skeptical', side: 'top' });
    else await this.say('god', 'Lovely. Tasteful. Green.', { expr: 'proud', side: 'top' });
    // ---------------------------------------------------------- DAY FOUR
    await this.day('DAY FOUR', 'Lights in the Sky');
    await this.say('god', 'Yes, I did light on Day One. Yes, the sun is Day Four.', { expr: 'annoyed', side: 'bottom' });
    await this.say('god', 'The light was a prototype. Please hold your letters.', { expr: 'stern', side: 'bottom' });
    this.phase = 'sun';
    this.showHint(`[${G.game.input.label('confirm')}] Place the sun`);
    await this.until(() => !!this.sun);
    this.sfx('light');
    await this.say('god', 'A greater light, to rule the day.', { expr: 'happy', side: 'bottom' });
    this.phase = 'moon';
    this.showHint(`[${G.game.input.label('confirm')}] Place the moon`);
    await this.until(() => !!this.moon);
    await this.say('god', 'And a lesser light, to rule the night. Nobody tell it it is lesser.', { expr: 'sly', side: 'bottom' });
    this.phase = 'stars';
    this.ready = true; this.pressedContinue = false;
    this.showHint(`[${G.game.input.label('confirm')}] Add stars. [${G.game.input.label('cancel')}] when done`);
    await this.until(() => this.pressedContinue && this.stars.length >= 5);
    this.phase = 'none'; this.ready = false; this.hint = null;
    if (this.stars.length >= 120) G.achieve('billions');
    // ---------------------------------------------------------- DAY FIVE
    await this.day('DAY FIVE', 'Fish & Birds');
    await this.say('god', "Creatures. This is the fun part. I've got a workshop.", { expr: 'happy', side: 'top' });
    await this.say('god', 'Pick a head, a body, and a tail. I need at least one fish and one bird.', { expr: 'neutral', side: 'top' });
    this.phase = 'workshop';
    this.showHint('Up/Down: part · Left/Right: change · Confirm: create');
    await this.until(() => this.workshop.made.has('fish') && this.workshop.made.has('bird') && !this.dlg.active);
    this.phase = 'none'; this.hint = null;
    await this.wait(0.6);
    await this.say('god', 'Be fruitful, and multiply.', { expr: 'proud', side: 'top' });
    if (!this.workshop.made.has('platypus')) await this.say('god', "I've got some spare parts left over. I'm sure they'll never come up again.", { expr: 'think', side: 'top' });
    // ---------------------------------------------------------- DAY SIX
    await this.day('DAY SIX', 'Animals... and one more thing');
    await this.say('god', 'Cattle, and creeping things, and beasts of the earth.', { expr: 'neutral', side: 'top' });
    this.music(SONGS.CREATION);
    const kinds: AnimalKind[] = ['cow', 'sheep', 'lion', 'elephant', 'turtle', 'rabbit', 'duck', 'frog'];
    for (const k of kinds) {
      const x = this.landX();
      this.animals.push({ kind: k, x, y: -30, vy: 0, landed: false, dir: Math.random() < 0.5 ? -1 : 1 });
      this.sfx('pop');
      await this.wait(0.45);
    }
    await this.wait(1.4);
    await this.say('god', 'Good. All good.', { expr: 'proud', side: 'top' });
    await this.say('god', "[p]...It's quiet though. Nobody to appreciate it.", { expr: 'sad', side: 'top' });
    await this.say('god', 'Nobody to say "wow, nice sky".', { expr: 'sad', side: 'top' });
    await this.say('god', 'Let us make man in our image.', { expr: 'neutral', side: 'top' });
    await this.say('god', "Grab some dust. Let's sculpt.", { expr: 'happy', side: 'top' });
    this.phase = 'clay';
    this.showHint(`Tap [${G.game.input.label('confirm')}] to sculpt`);
    await this.until(() => this.clay >= 12);
    this.phase = 'none'; this.hint = null;
    await this.say('god', 'Hm. Close enough.', { expr: 'skeptical', side: 'top' });
    await this.say('god', 'Now, the breath of life.', { expr: 'neutral', side: 'top' });
    this.phase = 'breathe';
    this.showHint(`Hold [${G.game.input.label('confirm')}] to breathe`);
    await this.until(() => this.breath >= 1);
    this.phase = 'none'; this.hint = null;
    this.sfx('sparkle');
    this.adamUp = true;
    await this.wait(1.6);
    await this.say('adam', '...', { expr: 'blank', side: 'top' });
    await this.say('adam', '[p]...Adam.', { expr: 'blank', side: 'top' });
    await this.say('god', 'Huh. He named himself.', { expr: 'shock', side: 'top' });
    await this.say('god', "That's... fine. Good name. Short. Hard to misspell.", { expr: 'think', side: 'top' });
    await this.say('god', 'And I saw everything that I had made, and behold, it was very good.', { expr: 'proud', side: 'top' });
    // ---------------------------------------------------------- DAY SEVEN
    await this.day('DAY SEVEN', 'Rest');
    await this.say('god', 'And on the seventh day, I rested.', { expr: 'happy', side: 'top' });
    await this.say('god', '[p]Briefly.', { expr: 'tired', side: 'top' });
    await this.say('god', 'You saw how that went.', { expr: 'tired', side: 'top' });
    this.music(null, 2);
    await this.fadeTo(1, 1.2);
    G.store.markChapter('eden_intro');
    G.goto('eden', 'eden_intro', 'fade', 0.4);
  }

  async day(title: string, sub: string) {
    this.dayLabel = title;
    this.sfx('ding', { vol: 0.5 });
    await this.showCard(title, sub, 2.4);
  }

  quip(text: string) { this.quips.push({ text, t: 0 }); if (this.quips.length > 3) this.quips.shift(); }

  landAmount() { let s = 0; for (let i = 0; i < W; i++) s += this.terrain[i]; return s; }
  landX() {
    // a random x with land on it
    for (let i = 0; i < 50; i++) { const x = 20 + Math.random() * (W - 40); if (this.terrain[Math.floor(x)] > 6) return x; }
    return W / 2;
  }
  raise(x: number, amt: number, wide = 1) {
    for (let i = 0; i < W; i++) {
      const d = (i - x) / (34 * wide);
      this.terrain[i] = Math.min(78, this.terrain[i] + amt * Math.exp(-d * d) * Math.max(0.05, 1 - this.terrain[i] / 80));
    }
  }
  groundY(x: number) { return (this.sea ?? H * 0.6) - this.terrain[Math.max(0, Math.min(W - 1, Math.floor(x)))]; }

  tick(dt: number) {
    const inp = G.game.input;
    const sp = 150 * dt;
    if (this.phase !== 'none' && this.phase !== 'workshop' && !this.dlg.active) {
      this.cur.x = Math.max(4, Math.min(W - 4, this.cur.x + inp.axis.x * sp));
      this.cur.y = Math.max(4, Math.min(H - 4, this.cur.y + inp.axis.y * sp));
    }
    if (this.ready && inp.pressed('cancel') && !this.dlg.active) { this.pressedContinue = true; this.sfx('select'); }
    for (const q of this.quips) q.t += dt;
    this.quips = this.quips.filter((q) => q.t < 3);
    this.sparkles = this.sparkles.filter((s) => (s.t += dt) < 0.8);
    const lt = this.lightOn ? 1 : 0;
    this.light += (lt - this.light) * Math.min(1, dt * (G.settings.reduceFlashing ? 2 : 10));
    const c = inp.pressed('confirm') && !this.dlg.active && !this.dlg.justClosed;
    switch (this.phase) {
      case 'switch':
        if (c) {
          this.flips++;
          this.lightOn = !this.lightOn;
          this.sfx(this.lightOn ? 'light' : 'back');
          const lines: Record<number, string> = { 3: 'Okay.', 5: 'Yes, it works both ways.', 7: 'This is a once-in-eternity switch, you know.', 9: 'Are you having fun?', 12: 'I am going to call this one "Night Club". No. Never mind.' };
          if (lines[this.flips]) this.quip(lines[this.flips]);
          if (this.flips === 10) G.achieve('flicker');
        }
        break;
      case 'horizon':
        this.seaPreview = this.cur.y;
        if (c) this.sea = Math.max(60, Math.min(220, Math.round(this.cur.y)));
        break;
      case 'land':
        if (inp.held('confirm') && !this.dlg.active) {
          this.raise(this.cur.x, 50 * dt);
          if (Math.random() < 0.3) this.sparkles.push({ x: this.cur.x + (Math.random() - 0.5) * 30, y: this.groundY(this.cur.x), t: 0 });
          this.rumble -= dt; if (this.rumble < 0) { this.rumble = 0.18; this.sfx('thud', { vol: 0.25, pitch: 1.5 }); }
        }
        break;
      case 'plants':
        if (c) {
          const gx = this.cur.x;
          if (this.terrain[Math.floor(gx)] > 3) {
            this.plants.push({ x: gx, kind: Math.floor(Math.random() * 4), t: 0 });
            this.sfx('pop', { pitch: 0.8 + Math.random() * 0.5 });
            const n = this.plants.length;
            const lines: Record<number, string> = { 5: 'Trees.', 12: 'More trees.', 25: 'Lots of trees.', 40: "That's plenty of trees.", 60: 'Do you have something against open space?', 90: 'This is a forest now. You made a forest.' };
            if (lines[n]) this.quip(lines[n]);
          } else { this.sfx('splash', { vol: 0.4 }); this.quip(['That\'s water.', 'Trees do not grow on water. Yet. Ever.', 'Splash.'][Math.floor(Math.random() * 3)]); }
        }
        for (const p of this.plants) p.t += dt;
        break;
      case 'sun':
        if (c) this.sun = { x: this.cur.x, y: Math.min(this.cur.y, (this.sea ?? H) - 20) };
        break;
      case 'moon':
        if (c) { this.moon = { x: this.cur.x, y: Math.min(this.cur.y, (this.sea ?? H) - 20) }; this.sfx('ding', { pitch: 0.7, vol: 0.5 }); }
        break;
      case 'stars':
        this.night = Math.min(1, this.night + dt);
        if (inp.held('confirm') && !this.dlg.active) {
          this.starT -= dt;
          if (this.starT <= 0) {
            this.starT = 0.06;
            this.stars.push({ x: this.cur.x + (Math.random() - 0.5) * 14, y: this.cur.y + (Math.random() - 0.5) * 14, tw: Math.random() * 6 });
            this.sfx('chirp', { pitch: 0.6 + Math.random(), vol: 0.4 });
            const n = this.stars.length;
            const lines: Record<number, string> = { 30: 'Ooh. Twinkly.', 80: "Okay, that's enough stars.", 120: 'Fine. Make it a few hundred billion. Nobody is going to count.' };
            if (lines[n] && !this.saidStar.has(n)) { this.saidStar.add(n); this.quip(lines[n]); }
          }
        }
        break;
      case 'workshop': this.updateWorkshop(); break;
      case 'clay':
        if (c) { this.clay++; this.sfx('thud', { pitch: 1.2 + this.clay * 0.04, vol: 0.4 }); G.game.shake(1.5); for (let i = 0; i < 4; i++) this.sparkles.push({ x: W / 2 + (Math.random() - 0.5) * 20, y: this.groundY(W / 2) - 6, t: 0 }); }
        break;
      case 'breathe':
        if (inp.held('confirm') && !this.dlg.active) { this.breath = Math.min(1, this.breath + dt * 0.5); if (Math.random() < 0.5) this.sparkles.push({ x: W / 2 + 40 - this.breath * 30 + Math.random() * 10, y: this.groundY(W / 2) - 20 + Math.random() * 8, t: 0 }); this.breathSfx -= dt; if (this.breathSfx <= 0) { this.breathSfx = 0.4; this.sfx('whoosh', { vol: 0.3 }); } }
        else this.breath = Math.max(0, this.breath - dt * 0.1);
        break;
    }
    if (this.phase !== 'stars' && this.night > 0 && this.sun) this.night = Math.max(0, this.night - dt * 0.5);
    for (const f of this.fish) { f.x += f.vx * dt; if (f.x < 0 || f.x > W) f.vx *= -1; }
    for (const b of this.birds) { b.x += b.vx * dt; b.ph += dt; if (b.x < -10) b.x = W + 10; if (b.x > W + 10) b.x = -10; }
    for (const a of this.animals) {
      if (!a.landed) { a.vy += 300 * dt; a.y += a.vy * dt; const gy = this.groundY(a.x); if (a.y >= gy) { a.y = gy; a.landed = true; this.sfx('thud', { vol: 0.3 }); } }
      else { a.x += a.dir * 6 * dt; if (this.terrain[Math.floor(a.x)] < 4) a.dir *= -1; a.y = this.groundY(a.x); }
    }
    for (const o of this.oddities) o.t += dt;
  }
  private rumble = 0;
  private starT = 0;
  private breathSfx = 0;
  private saidStar = new Set<number>();

  updateWorkshop() {
    const inp = G.game.input;
    if (this.dlg.active) return;
    const w = this.workshop;
    if (inp.nav('down')) { w.slot = (w.slot + 1) % 3; this.sfx('cursor'); }
    if (inp.nav('up')) { w.slot = (w.slot + 2) % 3; this.sfx('cursor'); }
    if (inp.nav('right')) { w.sel[w.slot] = (w.sel[w.slot] + 1) % 3; this.sfx('cursor'); }
    if (inp.nav('left')) { w.sel[w.slot] = (w.sel[w.slot] + 2) % 3; this.sfx('cursor'); }
    if (inp.pressed('confirm') && !this.dlg.justClosed && !this.creating) { this.creating = true; this.create().finally(() => (this.creating = false)); }
  }
  creating = false;
  async create() {
    const [h, b, t] = this.workshop.sel;
    const key = `${h}${b}${t}`;
    this.sfx('sparkle');
    const sea = this.sea ?? 150;
    if (key === '000') {
      this.fish.push({ x: Math.random() * W, y: sea + 10 + Math.random() * (H - sea - 30), vx: (Math.random() < 0.5 ? -1 : 1) * (15 + Math.random() * 20) });
      if (!this.workshop.made.has('fish')) { this.workshop.made.add('fish'); this.quip('A fish! Classic.'); } else this.quip('Another fish.');
    } else if (key === '111') {
      this.birds.push({ x: Math.random() * W, y: 30 + Math.random() * (sea - 70), vx: (Math.random() < 0.5 ? -1 : 1) * (25 + Math.random() * 20), ph: Math.random() * 6 });
      if (!this.workshop.made.has('bird')) { this.workshop.made.add('bird'); this.quip('A bird! Up you go.'); } else this.quip('More birds.');
    } else if (key === '222') {
      this.workshop.made.add('platypus');
      this.oddities.push({ x: this.landX(), y: 0, t: 0, name: 'platypus' });
      G.achieve('leftovers');
      await this.say('god', '[p]...', { expr: 'shock', side: 'top' });
      await this.say('god', "It's got a duck's bill. A beaver's tail. It's... it's laying eggs? Why is it laying eggs?", { expr: 'confused', side: 'top' });
      await this.say('god', "I'll put that one somewhere far away.", { expr: 'tired', side: 'top' });
    } else if (key === '010' || key === '011') {
      this.quip('A fish with wings? Sure. Flying fish. Why not.');
      this.fish.push({ x: Math.random() * W, y: sea + 6, vx: 40 });
    } else if (key === '101' || key === '100') {
      this.quip('A bird that swims? Fine. That is a penguin. Very formal.');
    } else {
      const lines = ['No.', 'Absolutely not.', 'That one goes in the "maybe later" pile.', "I can't look at it.", 'That is a crime against biology, and I invented biology.', 'Oh no. It has knees.'];
      this.quip(lines[Math.floor(Math.random() * lines.length)]);
      this.sfx('boom', { vol: 0.2, pitch: 2 });
    }
  }

  // ---------------------------------------------------------------- draw
  drawScene(ctx: CanvasRenderingContext2D) {
    const L = this.light;
    const sea = this.sea ?? (this.phase === 'horizon' ? this.seaPreview : null);
    // background
    if (L < 0.02) { ctx.fillStyle = '#07040c'; ctx.fillRect(0, 0, W, H); }
    else {
      const top = mixc([7, 4, 12], [110, 170, 230], L * (1 - this.night * 0.85));
      const bot = mixc([7, 4, 12], [200, 230, 250], L * (1 - this.night * 0.8));
      const g = ctx.createLinearGradient(0, 0, 0, sea ?? H);
      g.addColorStop(0, `rgb(${top})`); g.addColorStop(1, `rgb(${bot})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
    // void sparkles
    const R = rng(4);
    for (let i = 0; i < 70; i++) {
      const x = R() * W, y = R() * H, tw = Math.sin(this.clock.t * 2 + i) * 0.5 + 0.5;
      ctx.fillStyle = `rgba(200,180,255,${(1 - L) * 0.5 * tw})`; ctx.fillRect(x, y, 1, 1);
    }
    // stars
    for (const s of this.stars) {
      const tw = 0.6 + Math.sin(this.clock.t * 3 + s.tw) * 0.4;
      ctx.fillStyle = `rgba(255,250,220,${tw * Math.max(0.15, this.night)})`;
      ctx.fillRect(Math.round(s.x), Math.round(s.y), 1, 1);
      if (tw > 0.9 && this.night > 0.5) { ctx.fillRect(Math.round(s.x) - 1, Math.round(s.y), 3, 1); ctx.fillRect(Math.round(s.x), Math.round(s.y) - 1, 1, 3); }
    }
    // sun & moon
    if (this.sun) { ctx.fillStyle = 'rgba(255,230,150,0.25)'; ctx.beginPath(); ctx.arc(this.sun.x, this.sun.y, 22, 0, 7); ctx.fill(); ctx.fillStyle = '#ffe890'; ctx.beginPath(); ctx.arc(this.sun.x, this.sun.y, 13, 0, 7); ctx.fill(); ctx.fillStyle = '#fff8d0'; ctx.beginPath(); ctx.arc(this.sun.x - 3, this.sun.y - 3, 7, 0, 7); ctx.fill(); }
    if (this.moon) { ctx.fillStyle = '#eef0ff'; ctx.beginPath(); ctx.arc(this.moon.x, this.moon.y, 8, 0, 7); ctx.fill(); ctx.fillStyle = `rgba(110,170,230,${1 - this.night * 0.85})`; ctx.beginPath(); ctx.arc(this.moon.x + 4, this.moon.y - 2, 7, 0, 7); ctx.fill(); }
    // once there is a sky: horizon glow and slow clouds
    if (L > 0.3 && sea !== null) {
      const sy = sea;
      const hg = ctx.createLinearGradient(0, sy - 50, 0, sy);
      hg.addColorStop(0, 'rgba(255,240,210,0)'); hg.addColorStop(1, `rgba(255,240,210,${0.35 * L * (1 - this.night)})`);
      ctx.fillStyle = hg; ctx.fillRect(0, sy - 50, W, 50);
      for (let i = 0; i < 5; i++) {
        const cx2 = ((i * 113 + this.clock.t * (4 + i)) % (W + 120)) - 60, cy2 = 26 + ((i * 37) % Math.max(20, sy - 70));
        const a = (0.75 - this.night * 0.6) * L;
        ctx.fillStyle = `rgba(255,255,255,${a})`;
        for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.ellipse(cx2 + k * 9 - 13, cy2 + (k % 2) * 2, 9, 4.5, 0, 0, 7); ctx.fill(); }
        ctx.fillStyle = `rgba(190,210,235,${a * 0.8})`; ctx.fillRect(Math.round(cx2 - 20), Math.round(cy2 + 3), 36, 2);
      }
    }
    // birds
    for (const b of this.birds) {
      const up = Math.sin(b.ph * 10) > 0;
      ctx.fillStyle = '#2a1a30';
      const x = Math.round(b.x), y = Math.round(b.y + Math.sin(b.ph * 2) * 3);
      ctx.fillRect(x - 3, y + (up ? -1 : 1), 3, 1); ctx.fillRect(x, y, 1, 1); ctx.fillRect(x + 1, y + (up ? -1 : 1), 3, 1);
    }
    // the waters
    if (L > 0.02 || this.phase === 'switch') {
      const sy = sea ?? 0;
      for (let y = Math.round(sy); y < H; y++) {
        const t = (y - sy) / Math.max(1, H - sy);
        const c = mixc([10, 8, 20], mixc([70, 150, 210], [20, 60, 120], t).split(',').map(Number) as [number, number, number], L * (1 - this.night * 0.6));
        ctx.fillStyle = `rgb(${c})`;
        ctx.fillRect(0, y, W, 1);
        if (L > 0.3 && (y - Math.round(sy)) % 5 === 2) {
          ctx.fillStyle = `rgba(220,240,255,${0.25 * L})`;
          for (let x = (y * 13 + Math.floor(this.clock.t * 20)) % 40; x < W; x += 40) ctx.fillRect(x, y, 6, 1);
        }
      }
      if (sea !== null) { ctx.fillStyle = `rgba(255,255,255,${0.4 * L})`; ctx.fillRect(0, Math.round(sea), W, 1); }
    }
    if (this.sun && sea !== null && this.night < 0.5) {
      for (let y = Math.round(sea) + 2; y < H; y += 3) {
        const w2 = 6 + (y - sea) * 0.25, off = Math.sin(this.clock.t * 2 + y) * 3;
        ctx.fillStyle = `rgba(255,240,180,${0.45 - (y - sea) / H})`;
        ctx.fillRect(Math.round(this.sun.x - w2 / 2 + off), y, Math.round(w2), 1);
      }
    }
    if (this.phase === 'horizon') { ctx.fillStyle = '#ffe08a'; for (let x = 0; x < W; x += 6) ctx.fillRect(x, Math.round(this.seaPreview), 3, 1); }
    // fish
    for (const f of this.fish) { const x = Math.round(f.x), y = Math.round(f.y); ctx.fillStyle = '#f0a040'; ctx.fillRect(x - 3, y, 6, 2); ctx.fillRect(f.vx > 0 ? x - 5 : x + 3, y - 1, 2, 4); ctx.fillStyle = '#22142c'; ctx.fillRect(f.vx > 0 ? x + 2 : x - 3, y, 1, 1); }
    // land
    if (sea !== null) {
      for (let x = 0; x < W; x++) {
        const h = this.terrain[x];
        if (h < 0.5) continue;
        const top = Math.round(sea - h);
        const sl = Math.round(sea);
        const slope = Math.abs(this.terrain[Math.min(W - 1, x + 1)] - this.terrain[Math.max(0, x - 1)]);
        ctx.fillStyle = '#8a6a44'; ctx.fillRect(x, top + 3, 1, Math.max(0, sl - top - 1));
        ctx.fillStyle = '#7a5a3a'; if (h > 14) ctx.fillRect(x, top + 10 + ((x * 3) % 5), 1, Math.max(0, sl - top - 14));
        ctx.fillStyle = '#6a4a30'; if (x % 3 === 0) ctx.fillRect(x, top + 6 + (x * 7) % 11, 1, 2);
        if (x % 11 === 0 && h > 20) { ctx.fillStyle = '#9a92a0'; ctx.fillRect(x, top + 14 + (x % 7), 3, 2); }
        ctx.fillStyle = h > 4 ? (slope > 1.5 ? '#4c8c3c' : '#5aa048') : '#e2cc8e'; ctx.fillRect(x, top, 1, h > 4 ? 4 : 3);
        ctx.fillStyle = '#7fbf58'; if (h > 4 && x % 2 === 0) ctx.fillRect(x, top, 1, 1);
        // submerged foot of the island, seen through the water
        ctx.fillStyle = 'rgba(40,70,90,0.55)'; ctx.fillRect(x, sl, 1, Math.min(H - sl, Math.round(h * 1.4) + 6));
      }
      // night tint over land
      if (this.night > 0) {
        ctx.fillStyle = `rgba(20,20,60,${this.night * 0.45})`;
        for (let x = 0; x < W; x++) { const h = this.terrain[x]; if (h > 0.5) ctx.fillRect(x, Math.round(sea - h), 1, Math.round(h) + 1); }
      }
    }
    // plants
    for (const p of this.plants) {
      const gy = this.groundY(p.x);
      const s = Math.min(1, p.t * 4);
      const x = Math.round(p.x), y = Math.round(gy);
      if (p.kind === 3) { ctx.fillStyle = ['#ff7a9a', '#ffe060', '#ffffff'][x % 3]; ctx.fillRect(x, y - 2, 1, 1); ctx.fillStyle = '#3c7436'; ctx.fillRect(x, y - 1, 1, 1); continue; }
      const hgt = Math.round((6 + p.kind * 2) * s);
      const r = (3 + p.kind) * s;
      ctx.fillStyle = '#6a4430'; ctx.fillRect(x, y - hgt, 1, hgt);
      if (p.kind === 1) {
        ctx.fillStyle = '#2f5a3a'; ctx.beginPath(); ctx.moveTo(x + 0.5, y - hgt - r * 2.2); ctx.lineTo(x + r + 1, y - hgt + 2); ctx.lineTo(x - r, y - hgt + 2); ctx.fill();
        ctx.fillStyle = '#3f7a4a'; ctx.beginPath(); ctx.moveTo(x + 0.5, y - hgt - r * 2.2); ctx.lineTo(x + 0.5, y - hgt + 2); ctx.lineTo(x - r, y - hgt + 2); ctx.fill();
      } else {
        ctx.fillStyle = '#2f6a34'; ctx.beginPath(); ctx.arc(x + 1, y - hgt + 1, r, 0, 7); ctx.fill();
        ctx.fillStyle = '#4c9a3c'; ctx.beginPath(); ctx.arc(x + 0.5, y - hgt, r * 0.9, 0, 7); ctx.fill();
        ctx.fillStyle = '#7fbf58'; ctx.beginPath(); ctx.arc(x - r * 0.3, y - hgt - r * 0.3, r * 0.45, 0, 7); ctx.fill();
        if (p.kind === 2) { ctx.fillStyle = '#d83a3a'; ctx.fillRect(x - 1, y - hgt, 1, 1); ctx.fillRect(x + 2, y - hgt + 1, 1, 1); }
      }
    }
    // animals
    for (const a of this.animals) {
      const img = animalFrame(a.kind, { walking: a.landed, frame: Math.floor(this.clock.t * 6) });
      ctx.save(); ctx.translate(Math.round(a.x), Math.round(a.y)); if (a.dir < 0) ctx.scale(-1, 1);
      ctx.drawImage(img, -Math.round(img.width / 2), -img.height + 1); ctx.restore();
    }
    for (const o of this.oddities) {
      const img = animalFrame('platypus', { walking: true, frame: Math.floor(o.t * 6) });
      const x = Math.round(W - 30 - (o.t * 20) % (W - 60)), y = Math.round(this.groundY(x));
      ctx.drawImage(img, x - 11, y - 10);
    }
    // clay → Adam
    if (this.clay > 0 || this.adamUp) {
      const x = W / 2, gy = Math.round(this.groundY(x));
      if (this.adamUp) {
        ctx.drawImage(humanFrame(ADAM, { dir: 'down', walking: false, frame: Math.floor(this.clock.t * 1.6) % 2, eyes: 'open' }), x - 16, gy - 46);
      } else {
        const st = Math.min(5, Math.floor(this.clay / 2.4));
        const clay = '#a8784e', clayD = '#7a5434';
        ctx.fillStyle = clayD; ctx.beginPath(); ctx.ellipse(x, gy - 2, 10 - st, 4, 0, 0, 7); ctx.fill();
        ctx.fillStyle = clay;
        const hgt = 6 + st * 6;
        ctx.beginPath(); ctx.ellipse(x, gy - hgt / 2, 6 - st * 0.4, hgt / 2, 0, 0, 7); ctx.fill();
        if (st >= 2) { ctx.beginPath(); ctx.arc(x, gy - hgt - 3, 4, 0, 7); ctx.fill(); }
        if (st >= 3) { ctx.fillStyle = clayD; ctx.fillRect(x - 7, gy - hgt + 6, 3, 8); ctx.fillRect(x + 4, gy - hgt + 6, 3, 8); }
        if (st >= 4) { ctx.fillStyle = '#3a2418'; ctx.fillRect(x - 2, gy - hgt - 4, 1, 1); ctx.fillRect(x + 1, gy - hgt - 4, 1, 1); }
        if (this.breath > 0) { ctx.fillStyle = `rgba(255,250,220,${this.breath * 0.5})`; ctx.beginPath(); ctx.arc(x, gy - hgt / 2, 16 + this.breath * 10, 0, 7); ctx.fill(); }
      }
    }
    // sparkles
    for (const s of this.sparkles) { ctx.fillStyle = `rgba(255,250,200,${1 - s.t / 0.8})`; const y = s.y - s.t * 20; ctx.fillRect(Math.round(s.x), Math.round(y) - 1, 1, 3); ctx.fillRect(Math.round(s.x) - 1, Math.round(y), 3, 1); }
    // light switch
    if (this.phase === 'switch' || (this.flips > 0 && this.phase === 'none' && this.dayLabel === 'DAY ONE')) this.drawSwitch(ctx);
    if (this.phase === 'workshop') this.drawWorkshop(ctx);
    // cursor
    if (['horizon', 'land', 'plants', 'sun', 'moon', 'stars', 'clay', 'breathe'].includes(this.phase) && !this.dlg.active) {
      const x = Math.round(this.phase === 'clay' || this.phase === 'breathe' ? W / 2 + 22 : this.cur.x), y = Math.round(this.phase === 'clay' || this.phase === 'breathe' ? this.groundY(W / 2) - 30 : this.cur.y);
      const bob = this.phase === 'clay' && G.game.input.held('confirm') ? 3 : 0;
      ctx.drawImage(handCursor(), x - 4, y - 1 + bob);
    }
    // quips
    this.quips.forEach((q, i) => {
      const a = Math.min(1, q.t * 4, (3 - q.t) * 2);
      ctx.save(); ctx.globalAlpha = a;
      const tw = textWidth(q.text) + 16;
      panel(ctx, W / 2 - tw / 2, 22 + i * 18, tw, 15, { style: 'dark' });
      drawText(ctx, q.text, W / 2, 26 + i * 18, { align: 'center', color: UI.hi });
      ctx.restore();
    });
    if (this.dayLabel && !this.card) drawText(ctx, this.dayLabel, W - 6, H - 12, { align: 'right', color: 'rgba(255,240,200,0.6)', shadow: null });
  }
  drawOver(_ctx: CanvasRenderingContext2D) {}

  drawSwitch(ctx: CanvasRenderingContext2D) {
    const x = W / 2, y = H / 2 + 10;
    ctx.fillStyle = '#22142c'; ctx.fillRect(x - 13, y - 21, 26, 42);
    ctx.fillStyle = '#efe6d6'; ctx.fillRect(x - 12, y - 20, 24, 40);
    ctx.fillStyle = '#d8ccb8'; ctx.fillRect(x + 8, y - 20, 4, 40);
    ctx.fillStyle = '#9a8e7e'; ctx.fillRect(x - 1, y - 16, 2, 2); ctx.fillRect(x - 1, y + 14, 2, 2);
    ctx.fillStyle = '#22142c'; ctx.fillRect(x - 5, y - 9, 10, 18);
    ctx.fillStyle = '#c8bca8'; ctx.fillRect(x - 4, y - 8, 8, 16);
    ctx.fillStyle = '#fbf6ee'; ctx.fillRect(x - 3, this.lightOn ? y - 8 : y, 6, 8);
    if (!this.lightOn) { ctx.fillStyle = `rgba(255,240,180,${0.15 + Math.sin(this.clock.t * 4) * 0.1})`; ctx.beginPath(); ctx.arc(x, y, 30, 0, 7); ctx.fill(); }
  }

  drawWorkshop(ctx: CanvasRenderingContext2D) {
    const w = 230, h = 92, x = (W - w) / 2, y = 64;
    panel(ctx, x, y, w, h);
    drawText(ctx, "GOD'S CREATURE WORKSHOP", W / 2, y + 7, { align: 'center', color: UI.hi });
    const labels = ['HEAD', 'BODY', 'TAIL'];
    const keys = ['head', 'body', 'tail'] as const;
    labels.forEach((l, i) => {
      const yy = y + 24 + i * 16;
      const sel = this.workshop.slot === i;
      drawText(ctx, l, x + 16, yy, { color: sel ? UI.hi : UI.dim });
      const v = PARTS[keys[i]][this.workshop.sel[i]];
      drawText(ctx, `< ${v} >`, x + 140, yy, { align: 'center', color: sel ? UI.hi : UI.text });
      if (sel) drawText(ctx, '▶', x + 6, yy, { color: UI.hi });
    });
    const made = [...this.workshop.made].filter((m) => m !== 'platypus');
    drawText(ctx, `Made: ${made.length ? made.join(', ') : 'nothing yet'}`, W / 2, y + h - 14, { align: 'center', color: UI.dim });
  }
}

function mixc(a: [number, number, number], b: [number, number, number], t: number): string {
  return `${Math.round(a[0] + (b[0] - a[0]) * t)},${Math.round(a[1] + (b[1] - a[1]) * t)},${Math.round(a[2] + (b[2] - a[2]) * t)}`;
}
