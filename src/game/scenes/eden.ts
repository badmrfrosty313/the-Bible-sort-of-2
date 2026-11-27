// The Garden of Eden: Adam's introduction through the Fall and the exile.
import { W, H } from '../../engine/core';
import { drawText, textWidth } from '../../engine/font';
import { StoryScene } from '../story';
import { G } from '../ctx';
import { SONGS } from '../music';
import { Actor } from '../actor';
import { buildEden, human, animal, LOC, ADAM, EVE, GOD } from './eden_map';
import { panel, UI } from '../ui';
import type { Coverage } from '../../art/human';
import { drawTheaterCam } from './theater';
import { BeachArt, Figure } from './beach';
import * as T from './eden_talk';

export type Phase = 'intro' | 'explore' | 'naming' | 'eve' | 'eveDay' | 'serpent' | 'fall' | 'leaves' | 'exile';

export class Eden extends StoryScene {
  name = 'eden';
  adam!: Actor;
  god!: Actor;
  eve!: Actor;
  serpent!: Actor;
  cherub!: Actor;
  a: Record<string, Actor> = {};
  phase: Phase = 'explore';
  player!: Actor;
  inventory = { open: false, index: 0 };
  theaterCam: { lines: string[]; t: number } | null = null;
  camGod: Figure = { spec: GOD, x: 0, y: 0, dir: 'side', flip: true, action: 'chair', eyes: 'tired', mouth: 'closed', walking: false, rot: 0, visible: true, hold: 'mug' };
  camBeach = new BeachArt();
  follower: { who: Actor; target: Actor; t: number } | null = null;
  leavesNag = { t: 0, i: 0 };
  inspected = new Set<string>();
  godCallT = 0;
  idleT = 0;
  reactT = 0;
  lionCd = 0;

  constructor(public cp: string = 'eden_explore') { super(); }

  enter() {
    this.world = buildEden();
    const w = this.world;
    const f = G.save.flags;
    // --- people
    this.adam = w.addActor(human('adam', { ...ADAM }, LOC.start.x, LOC.start.y));
    this.god = w.addActor(human('god', GOD, LOC.god.x, LOC.god.y));
    this.god.facing = 'left';
    this.eve = w.addActor(human('eve', { ...EVE }, -100, -100));
    this.eve.visible = false;
    this.serpent = w.addActor(animal('serpent', 'serpent', LOC.tree.x + 34, LOC.tree.y + 10));
    this.serpent.visible = false; this.serpent.facing = 'left';
    this.cherub = w.addActor(animal('cherub', 'cherub', LOC.gate.x + 26, LOC.gate.y - 16));
    this.cherub.visible = false; this.cherub.solid = false;
    // --- animals
    const add = (id: string, a: Actor) => { this.a[id] = w.addActor(a); a.label = G.save.names[id] ?? ''; return a; };
    add('cow', animal('cow', 'cow', LOC.meadow.x, LOC.meadow.y, 50));
    add('sheep', animal('sheep', 'sheep', LOC.meadow.x - 60, LOC.meadow.y + 40, 40));
    add('sheep2', animal('sheep2', 'sheep', LOC.meadow.x + 50, LOC.meadow.y - 40, 40));
    add('lion', animal('lion', 'lion', LOC.lionRock.x, LOC.lionRock.y + 24, 20));
    add('elephant', animal('elephant', 'elephant', LOC.elephant.x, LOC.elephant.y, 40));
    add('turtle', animal('turtle', 'turtle', LOC.turtle.x, LOC.turtle.y, 30)).speed = 4;
    const eagle = add('eagle', animal('eagle', 'eagle', LOC.eagleTree.x + 7, LOC.eagleTree.y + 1));
    eagle.z = 30; eagle.solid = false; eagle.radius = 3;
    add('unicorn', animal('unicorn', 'unicorn', LOC.glade.x + 10, LOC.glade.y + 40, 20));
    add('platypus', animal('platypus', 'platypus', LOC.platypus.x - 30, LOC.platypus.y, 16));
    for (let i = 0; i < 4; i++) add(`rabbit${i}`, animal(`rabbit${i}`, 'rabbit', 200 + i * 140, 300 + (i % 2) * 300, 50)).speed = 30;
    for (let i = 0; i < 3; i++) {
      // the ducks paddle in a loop close to the shore, so you can actually reach them
      const d = add(`duck${i}`, animal(`duck${i}`, 'duck', LOC.pond.x, LOC.pond.y));
      d.solid = false; d.shadow = false;
      const ph = i * 2.1, sp = 0.09 + i * 0.015;
      d.onUpdate = () => {
        const a = this.clock.t * sp + ph;
        d.x = LOC.pond.x + Math.cos(a) * 62; d.y = LOC.pond.y + Math.sin(a) * 34;
        d.facing = -Math.sin(a) > 0 ? 'right' : 'left';
      };
    }
    add('frog', animal('frog', 'frog', LOC.pond.x - 66, LOC.pond.y + 8)).solid = false;
    if (f.lionLying !== false) this.a.lion.wander = null;

    this.player = this.adam;
    w.player = this.adam;
    w.cam.follow = this.adam;
    w.edgeHit = (d) => this.onEdge(d);
    w.onStep = () => {};
    this.setupInteractions();
    this.applyFlags();
    w.snapCamera();
    super.enter();
  }

  /** Make the world reflect the saved story state (for resume and chapter select). */
  applyFlags() {
    const f = G.save.flags;
    for (const [id, n] of Object.entries(G.save.names)) if (this.a[id]) this.a[id].label = n;
    if (f.jeff) this.a.eagle.label = 'Jeff';
    if (f.eveMade) { this.eve.visible = true; this.eve.x = LOC.start.x + 30; this.eve.y = LOC.start.y; }
    if (f.godLeft) { this.god.visible = false; }
    if (f.doorVisible) this.showDoor();
    if (f.serpentHere && !f.fallen) this.serpent.visible = true;
    if (f.fallen) {
      this.setCoverage(this.adam, f.leaves ? 'leaves' : 'censor');
      this.setCoverage(this.eve, 'leaves');
      this.serpent.visible = true;
      this.world!.tint = { color: '#7a6aa0', a: 0.32 }; this.world!.gloom = 1; this.world!.pollenRate = 0.2;
    }
  }
  setCoverage(a: Actor, c: Coverage) { a.spec = { ...a.spec!, coverage: c }; }

  protected async run() {
    const cp = this.cp;
    this.controls = false;
    if (cp !== 'eden_intro') G.save.checkpoint = cp; // the save always knows which chapter we are in
    if (cp === 'eden_intro') { await this.intro(); }
    else if (cp === 'eve') { await this.eveCreation(); }
    else if (cp === 'serpent' && !G.flag('fallen')) { this.toEve(); this.serpent.visible = true; G.set('serpentHere'); this.phase = 'serpent'; this.music(SONGS.EDEN); }
    else if (cp === 'fall' || cp === 'leaves') {
      // resuming: stage everyone near the tree, God back in his theater
      this.adam.x = LOC.tree.x - 20; this.adam.y = LOC.tree.y + 60;
      this.eve.visible = true; this.eve.x = LOC.tree.x + 40; this.eve.y = LOC.tree.y + 70; this.eve.facing = 'left';
      G.set('godLeft'); G.set('doorVisible'); this.god.visible = false; this.showDoor();
      this.world!.snapCamera();
      await this.startLeaves();
    }
    else if (cp === 'exile') { await this.exile(); return; }
    else if (cp === 'eve_day') { this.toEve(); this.phase = 'eveDay'; this.music(SONGS.EDEN); }
    else if (cp === 'eden_naming' || G.flag('namingStarted')) { this.phase = 'naming'; G.set('namingStarted'); this.music(SONGS.NAMING); }
    else { this.phase = 'explore'; this.music(SONGS.EDEN); }
    if (cp === 'eden_naming' && !G.flag('namingStarted')) G.set('namingStarted');
    this.controls = true;
  }

  // ------------------------------------------------------------------ helpers
  async act(fn: () => Promise<void> | void) {
    if (this.busy) return;
    this.busy = true;
    this.controls = false;
    this.player.walking = false;
    try { await fn(); } catch (e) { G.game.report(e); }
    finally { this.busy = false; if (!this.lockControls) this.controls = true; }
  }
  lockControls = false;
  static WORDS: Record<string, string> = {
    cow: 'Moo', lion: 'No', elephant: 'Five', eagle: 'Show-off', turtle: 'Slow', stick: 'Not food', puddle: 'Two Adam',
    tree: 'Die', hole: 'Hole', mushrooms: 'Small trees', apple1: 'Apple', apple2: 'Apple', apple3: 'Apple', berries: 'Purple',
    pond: 'Wet', river: 'Water', falls: 'Waterfall', willow: 'Sad', flowers: 'Smell', flowers2: 'Smell', sign: 'Read',
    boulder: 'Big', unicorn: 'Horse stick', platypus: 'Beaver duck', sheep: 'Ground cloud', sheep2: 'Ground cloud', rabbit0: 'Jump', rabbit1: 'Jump',
    rabbit2: 'Jump', rabbit3: 'Jump', duck0: 'Quack', duck1: 'Quack', duck2: 'Quack', frog: 'Ribbit', door: 'Door', bush: 'Hot', nest: 'Eggs',
    log: 'Long rock', stump: 'Short tree', deadtree: 'Bald tree', blossom: 'Pink', reeds: 'Tall grass', stones: 'Rock friends', stones2: 'Rock friends', stones3: 'Rock friends', lionrock: 'Warm',
  };
  inspect(id: string) {
    this.inspected.add(id);
    if (!this.isEve && Eden.WORDS[id]) { const w = Eden.WORDS[id]; setTimeout(() => { if (!G.flag('fallen') || id === 'stick') G.learn(w); }, 0); }
    G.inc('interactions');
    G.inc('inspected_total', 0);
    const all = new Set<string>((String(G.flag('inspectedList') ?? '')).split(',').filter(Boolean));
    all.add(id);
    G.set('inspectedList', [...all].join(','));
    if (all.size >= 25) G.achieve('curious');
  }
  get isEve() { return this.player === this.eve; }
  async godWalkTo(x: number, y: number) { this.god.visible = true; await this.god.walkTo(x, y); }
  async cut(dur = 0.5) { await this.fadeTo(1, dur); }
  async uncut(dur = 0.5) { await this.fadeTo(0, dur); }

  toEve() {
    this.eve.visible = true;
    if (this.eve.x < 0) { this.eve.x = LOC.start.x + 30; this.eve.y = LOC.start.y; }
    this.player = this.eve;
    this.world!.player = this.eve;
    this.world!.cam.follow = this.eve;
    this.follower = { who: this.adam, target: this.eve, t: 0 };
    if (G.flag('godLeft')) this.god.visible = false;
  }
  toAdam() {
    this.player = this.adam;
    this.world!.player = this.adam;
    this.world!.cam.follow = this.adam;
    this.follower = null;
  }

  onEdge(_d: string) {
    if (this.busy || this.edgeCooldown > 0) return;
    this.edgeCooldown = 6;
    this.act(async () => {
      G.achieve('edge');
      if (this.isEve) { await this.say('eve', "There's nothing past the trees. It's just... blank. Like He forgot.", { expr: 'skeptical' }); await this.say('godoff', "I didn't forget. It's under construction.", {}); return; }
      const n = G.inc('edgeHits');
      if (n === 1) {
        await this.say('adam', 'Out?', { expr: 'think' });
        await this.say('godoff', "That's the edge. There's nothing past it yet.", {});
        await this.say('godoff', "I'm still working on 'past'.", {});
      } else await this.say('adam', 'Still edge.', { expr: 'blank' });
    });
  }
  edgeCooldown = 0;

  // ------------------------------------------------------------------ interactions
  setupInteractions() {
    const w = this.world!;
    const I = (id: string, x: number, y: number, r: number, run: () => Promise<void> | void, enabled?: () => boolean) => w.addInteract({ id, x, y, r, run: () => this.act(async () => { this.inspect(id); await run(); }), enabled });
    const A = (id: string, run: () => Promise<void> | void) => w.addInteract({ id, x: 0, y: 0, r: 16, actor: this.a[id] ?? (this as any)[id], run: () => this.act(async () => { this.inspect(id); const ac = this.a[id] ?? (this as any)[id]; if (ac instanceof Actor) { ac.stop(); ac.face(this.player); this.player.face(ac); } await run(); }) });
    A('cow', () => T.cow(this));
    A('turtle', () => T.turtle(this));
    A('lion', () => T.lion(this));
    A('elephant', () => T.elephant(this));
    A('eagle', () => T.eagle(this));
    A('god', () => T.talkGod(this));
    A('eve', () => T.talkEve(this));
    A('serpent', () => T.serpent(this));
    A('unicorn', () => T.unicorn(this));
    A('platypus', () => T.platypus(this));
    A('sheep', () => T.sheep(this));
    A('sheep2', () => T.sheep(this));
    A('frog', () => T.frog(this));
    for (let i = 0; i < 4; i++) A(`rabbit${i}`, () => T.rabbit(this));
    for (let i = 0; i < 3; i++) A(`duck${i}`, () => T.duck(this));
    I('rock', LOC.rock.x, LOC.rock.y, 14, () => T.rock(this));
    I('stick', LOC.stick.x, LOC.stick.y, 10, () => T.stick(this));
    I('puddle', LOC.puddle.x, LOC.puddle.y, 14, () => T.puddle(this));
    I('tree', LOC.tree.x, LOC.tree.y + 4, 22, () => T.knowledgeTree(this));
    I('sign', LOC.sign.x, LOC.sign.y, 10, () => T.sign(this));
    I('bush', LOC.bush.x, LOC.bush.y, 12, () => T.burningBush(this));
    I('hole', LOC.hole.x, LOC.hole.y, 10, () => T.hole(this));
    I('mushrooms', 150, 610, 10, () => T.mushrooms(this));
    I('apple1', 170, 420, 14, () => T.appleTree(this));
    I('apple2', 330, 390, 14, () => T.appleTree(this));
    I('apple3', 450, 260, 14, () => T.appleTree(this));
    I('berries', 300, 330, 12, () => T.berries(this));
    I('nest', LOC.eagleTree.x + 30, LOC.eagleTree.y + 6, 10, () => T.nest(this));
    I('pond', LOC.pond.x - 80, LOC.pond.y + 10, 16, () => T.pond(this));
    I('river', 875, 300, 16, () => T.river(this));
    I('falls', LOC.falls.x, LOC.falls.y + 14, 18, () => T.falls(this));
    I('willow', LOC.pond.x - 96, LOC.pond.y - 30, 14, () => T.willow(this));
    I('log', 700, 700, 14, () => T.log(this));
    I('stump', 120, 660, 10, () => T.stump(this));
    I('boulder', 170, 700, 16, () => T.boulder(this));
    I('lionrock', LOC.lionRock.x + 26, LOC.lionRock.y + 6, 16, () => T.lionRock(this));
    I('flowers', 220, 500, 12, () => T.flowers(this));
    I('flowers2', 280, 410, 12, () => T.flowers(this));
    I('deadtree', LOC.eagleTree.x, LOC.eagleTree.y, 12, () => T.deadTree(this));
    I('blossom', 140, 520, 14, () => T.blossom(this));
    I('reeds', 830, 400, 10, () => T.reeds(this));
    I('stones', 870, 221, 16, () => T.stones(this));
    I('stones2', LOC.falls.x, 99, 16, () => T.stones(this));
    I('stones3', 1008, 636, 16, () => T.stones(this));
    I('door', LOC.stageDoor.x, LOC.stageDoor.y, 14, () => T.stageDoor(this), () => !!G.flag('doorVisible'));
  }

  // ------------------------------------------------------------------ frame
  tick(dt: number) {
    const inp = G.game.input;
    const w = this.world!;
    this.edgeCooldown -= dt;
    // follower (Adam trailing Eve)
    if (this.follower && !this.busy) {
      const fl = this.follower;
      fl.t -= dt;
      const d = Math.hypot(fl.target.x - fl.who.x, fl.target.y - fl.who.y);
      if (fl.t <= 0 && d > 26) {
        fl.t = 0.25;
        fl.who.stop();
        const ang = Math.atan2(fl.who.y - fl.target.y, fl.who.x - fl.target.x);
        fl.who.walkTo(fl.target.x + Math.cos(ang) * 18, fl.target.y + Math.sin(ang) * 12, Math.min(90, 40 + d));
      }
      if (d > 220) { fl.who.stop(); fl.who.x = fl.target.x - 16; fl.who.y = fl.target.y + 4; }
      fl.who.solid = false;
      if (!fl.who.moving && Math.random() < 0.002) fl.who.doEmote('heart', 1.6);
    }
    // idle life: the player character fidgets when left alone
    const pl = this.player;
    if (this.controls && !this.busy && !pl.walking && !this.dlg.active) {
      this.idleT += dt;
      if (this.idleT > 8 && pl.action === 'none') { pl.action = this.isEve ? 'hands' : 'stare-hand'; pl.facing = 'down'; }
      if (this.idleT > 11 && !this.isEve && !pl.emote) pl.doEmote('...', 2);
    } else {
      if (this.idleT > 8 && (pl.action === 'stare-hand' || pl.action === 'hands')) pl.action = 'none';
      this.idleT = 0;
    }
    // rabbits bolt when someone runs at them
    if (inp.held('run') && pl.walking) for (let i = 0; i < 4; i++) {
      const r = this.a[`rabbit${i}`];
      if (r && Math.hypot(r.x - pl.x, r.y - pl.y) < 40 && !r.moving) {
        const ang = Math.atan2(r.y - pl.y, r.x - pl.x);
        const tx = r.x + Math.cos(ang) * 60, ty = r.y + Math.sin(ang) * 40;
        if (!w.blocked(tx, ty, r.radius, r)) { r.walkTo(tx, ty, 90); r.doEmote('!', 0.8); }
      }
    }
    // a reactive garden: animals notice you even when you don't press anything
    this.reactT -= dt;
    if (this.reactT <= 0 && !this.busy && this.controls) {
      this.reactT = 0.5;
      const lion = this.a.lion, near = (a: Actor, r: number) => Math.hypot(a.x - pl.x, (a.y - pl.y) * 1.3) < r;
      if (lion && near(lion, 52) && this.lionCd <= 0) { this.lionCd = 7; lion.state = 'growl'; this.sfx('growl', { vol: 0.6 }); lion.doEmote('anger', 1.2); setTimeout(() => { if (lion.state === 'growl') lion.state = ''; }, 900); }
      for (let i = 0; i < 3; i++) { const d = this.a[`duck${i}`]; if (d && near(d, 46) && Math.random() < 0.3) { this.sfx('quack', { pitch: 0.9 + i * 0.15, vol: 0.5 }); d.doEmote('note', 0.8); } }
      const cow = this.a.cow; if (cow && near(cow, 40) && Math.random() < 0.08) { cow.state = 'moo'; this.sfx('moo', { vol: 0.4 }); setTimeout(() => { cow.state = ''; }, 900); }
      if (this.a.elephant && near(this.a.elephant, 60) && Math.random() < 0.05) { this.a.elephant.state = 'trumpet'; this.sfx('trumpet', { vol: 0.35 }); setTimeout(() => { this.a.elephant.state = ''; }, 900); }
    }
    this.lionCd -= dt;
    // the lion naps on its rock
    const lion = this.a.lion;
    if (lion && !lion.wander && !this.busy) lion.state = Math.sin(this.clock.t * 0.4) > 0.9 ? 'growl' : '';
    // interaction
    if (this.controls && !this.busy && !this.dlg.active && !this.dlg.justClosed && !this.inventory.open) {
      if (inp.pressed('confirm') && w.focus) w.focus.run();
      else if (inp.pressed('inventory')) { this.inventory.open = true; this.inventory.index = 0; this.sfx('select'); }
    } else if (this.inventory.open) this.updateInventory();
    // God calls Adam over once he has explored enough
    if (this.phase === 'explore' && !this.busy && Number(G.flag('explored') ?? 0) >= 3 && !G.flag('godCalled')) {
      G.set('godCalled');
      this.god.doEmote('!');
      this.god.say('Adam!', 3);
      this.sfx('ding', { vol: 0.4 });
      this.showHint('God is calling you.');
    }
    if (G.flag('godCalled') && this.phase === 'explore') {
      this.godCallT -= dt;
      if (this.godCallT <= 0) { this.godCallT = 9; this.god.say(['Adam!', 'Over here!', 'ADAM.', "I'm by the path!"][Math.floor(Math.random() * 4)], 2.5); }
    }
    // Leaves nagging from the theater
    if (this.phase === 'leaves' && !G.flag('leaves')) {
      this.leavesNag.t -= dt;
      if (this.leavesNag.t <= 0 && !this.dlg.active && !this.inventory.open) {
        const lines = T.LEAVES_NAG;
        const i = this.leavesNag.i;
        this.leavesNag.t = i < 3 ? 7 : 9;
        this.camLine(lines[Math.min(i, lines.length - 1)]);
        if (i === lines.length - 1) G.achieve('modesty');
        this.leavesNag.i++;
      }
    }
    if (this.theaterCam) this.theaterCam.t += dt;
    // camGod idle
    this.camGod.action = Math.floor(this.clock.t * 0.25) % 4 === 0 ? 'chair-sip' : 'chair';
  }

  camLine(text: string) {
    this.theaterCam = { lines: [text], t: 0 };
    G.game.audio.blip(140, 'triangle');
    let n = 0;
    const blips = () => { if (n++ < Math.min(14, text.length / 2)) { G.game.audio.blip(140, 'triangle', 0.7); setTimeout(blips, 55); } };
    blips();
  }

  // ------------------------------------------------------------------ inventory
  items(): { id: string; name: string; desc: string }[] {
    const it: { id: string; name: string; desc: string }[] = [];
    if (G.flag('fallen') && !this.isEve) it.push({ id: 'leaves', name: G.flag('leaves') ? 'Leaves (worn)' : 'Leaves', desc: 'Large, sturdy fig leaves. Fashion has been invented.' });
    if (G.flag('ateStick')) it.push({ id: 'stickmemory', name: 'Memory of a Stick', desc: 'Not food. You learned that. Twice.' });
    if (G.flag('rockDone')) it.push({ id: 'friend', name: 'A Friend (Rock)', desc: "Not technically in your inventory. It's in your heart. It's also still over there." });
    const words = G.words();
    if (words.length && !this.isEve) it.push({ id: 'words', name: `Adam's Words (${words.length})`, desc: words.join(', ') + '.' });
    return it;
  }
  updateInventory() {
    const inp = G.game.input;
    const items = this.items();
    if (inp.pressed('cancel') || inp.pressed('inventory')) { this.inventory.open = false; this.sfx('back'); G.game.input.consume(); return; }
    if (inp.nav('down') && items.length) { this.inventory.index = (this.inventory.index + 1) % items.length; this.sfx('cursor'); }
    if (inp.nav('up') && items.length) { this.inventory.index = (this.inventory.index - 1 + items.length) % items.length; this.sfx('cursor'); }
    if (inp.pressed('confirm')) {
      const it = items[this.inventory.index];
      this.inventory.open = false;
      G.game.input.consume();
      if (!it) { this.act(async () => { await this.say(this.isEve ? 'eve' : 'adam', this.isEve ? 'Nothing. I should invent pockets.' : 'Nothing.', { expr: 'blank' }); }); return; }
      if (it.id === 'leaves' && !G.flag('leaves')) this.act(() => this.wearLeaves());
      else this.act(async () => { await this.say('narrator', it.desc); });
    }
  }

  // ------------------------------------------------------------------ draw
  drawScene(ctx: CanvasRenderingContext2D) {
    this.world!.draw(ctx);
  }
  drawOver(ctx: CanvasRenderingContext2D) {
    if (this.theaterCam) {
      const tc = this.theaterCam;
      const life = 6.5;
      if (tc.t < life) {
        const slide = tc.t < 0.3 ? 1 - tc.t / 0.3 : tc.t > life - 0.3 ? (tc.t - (life - 0.3)) / 0.3 : 0;
        const x = W - 128 + slide * 140, y = 14;
        this.camGod.talking = tc.t < 1.5;
        drawTheaterCam(ctx, x, y, this.clock.t, this.camGod, this.camBeach);
        const text = tc.lines[0];
        const tw = Math.min(300, Math.max(textWidth(text), textWidth('GOD (from the theater)')) + 14);
        panel(ctx, x + 118 - tw, y + 74, tw, 26, { style: 'dark' });
        drawText(ctx, 'GOD (from the theater)', x + 118 - tw + 6, y + 77, { color: '#ffe08a' });
        drawText(ctx, text, x + 118 - tw + 6, y + 88, { color: UI.text });
      }
    }
    if (this.inventory.open) {
      const items = this.items();
      const w2 = 220, h2 = Math.max(1, items.length) * 14 + 46;
      const x = 16, y = 16;
      panel(ctx, x, y, w2, h2);
      drawText(ctx, this.isEve ? "EVE'S THINGS" : "ADAM'S THINGS", x + 10, y + 7, { color: UI.hi });
      if (!items.length) drawText(ctx, this.isEve ? 'Nothing. Not even pockets.' : 'Nothing. Not even pockets.', x + 14, y + 22, { color: UI.dim });
      items.forEach((it, i) => {
        const sel = i === this.inventory.index;
        drawText(ctx, it.name, x + 20, y + 22 + i * 14, { color: sel ? UI.hi : UI.text });
        if (sel) drawText(ctx, '▶', x + 10, y + 22 + i * 14, { color: UI.hi });
      });
      drawText(ctx, `${G.game.input.label('confirm')}: use   ${G.game.input.label('cancel')}: close`, x + 10, y + h2 - 12, { color: UI.dim });
    }
    // off-screen pointer toward whatever the story wants you to find
    const tgt = this.guideTarget();
    if (tgt && this.controls && !this.dlg.active && !this.inventory.open) {
      const w = this.world!;
      const sx = tgt.x - w.cam.x, sy = tgt.y - 20 - w.cam.y;
      if (sx < 0 || sx > W || sy < 0 || sy > H) {
        const cxs = W / 2, cys = H / 2, a = Math.atan2(sy - cys, sx - cxs);
        const r = Math.min((W / 2 - 18) / Math.abs(Math.cos(a) || 1e-6), (H / 2 - 18) / Math.abs(Math.sin(a) || 1e-6));
        const px = cxs + Math.cos(a) * r, py = cys + Math.sin(a) * r;
        const bob = Math.sin(this.clock.t * 6) * 2;
        ctx.save(); ctx.translate(Math.round(px + Math.cos(a) * bob), Math.round(py + Math.sin(a) * bob)); ctx.rotate(a);
        ctx.fillStyle = '#22142c'; ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(-6, -7); ctx.lineTo(-6, 7); ctx.fill();
        ctx.fillStyle = '#ffe08a'; ctx.beginPath(); ctx.moveTo(7, 0); ctx.lineTo(-4, -5); ctx.lineTo(-4, 5); ctx.fill();
        ctx.restore();
      }
    }
    // objective line
    const obj = this.objective();
    if (obj && this.controls && !this.dlg.active && !this.inventory.open) drawText(ctx, obj, 6, H - 12, { color: 'rgba(255,240,210,0.75)', outline: '#1a0f22' });
  }
  guideTarget(): { x: number; y: number } | null {
    if (this.phase === 'explore' && G.flag('godCalled') && this.god.visible) return this.god;
    if (this.phase === 'serpent') return LOC.tree;
    if (this.phase === 'naming' && G.flag('eagleReady') && !G.flag('jeff')) return this.a.eagle;
    return null;
  }
  objective(): string {
    switch (this.phase) {
      case 'explore': return G.flag('godCalled') ? 'God is calling you.' : 'Explore the Garden.';
      case 'naming': {
        const left = ['cow', 'turtle', 'lion', 'elephant'].filter((a) => !G.save.names[a]);
        return left.length ? `Name the animals (${4 - left.length}/5)` : 'Name the last one: the eagle.';
      }
      case 'eveDay': return `Name the animals properly (${Number(G.flag('eveNamed') ?? 0)})`;
      case 'serpent': return 'Something is rustling in the Tree of Knowledge.';
      case 'leaves': return G.flag('leaves') ? '' : `[${G.game.input.label('inventory')}] Inventory`;
    }
    return '';
  }

  // ------------------------------------------------------------------ big story beats
  async intro() {
    const { adam, god } = this;
    this.letterbox(true);
    this.fade = 1;
    adam.x = LOC.start.x; adam.y = LOC.start.y; adam.facing = 'down';
    god.x = LOC.start.x + 40; god.y = LOC.start.y - 2; god.facing = 'left';
    this.world!.cam.follow = null;
    this.world!.cam.tx = LOC.start.x + 20 - W / 2; this.world!.cam.ty = LOC.start.y - 40 - H / 2;
    this.world!.snapCamera();
    await this.showCard('Episode One', 'Adam & Eve', 2.6);
    this.music(SONGS.EDEN, 3);
    await this.uncut(1.2);
    adam.action = 'stare-hand';
    await this.wait(1.6);
    adam.facing = 'left'; await this.wait(0.6); adam.facing = 'down';
    for (let i = 0; i < 3; i++) { adam.action = i % 2 ? 'stare-hand' : 'hands'; await this.wait(0.6); }
    adam.action = 'stare-hand';
    await this.say('god', 'Adam.', { expr: 'neutral' });
    adam.action = 'none'; adam.face(god);
    await this.say('adam', 'Adam.', { expr: 'blank' });
    await this.say('god', "Yes. You're Adam.", { expr: 'happy' });
    adam.mouth = 'smile';
    await this.say('adam', 'Adam.', { expr: 'proud' });
    await this.say('god', 'Right.', { expr: 'neutral' });
    god.action = 'hands';
    await this.say('god', 'God.', { expr: 'neutral' });
    god.action = 'none';
    adam.doEmote('...', 1.6); await this.wait(1.2);
    await this.say('adam', 'Adam.', { expr: 'blank' });
    await this.wait(0.4);
    await this.say('god', "No, you're Adam.", { expr: 'neutral' });
    god.action = 'point';
    await this.say('god', 'Adam.', { expr: 'neutral' });
    god.action = 'hands';
    await this.say('god', 'God.', { expr: 'neutral' });
    god.action = 'none';
    adam.doEmote('...', 2); await this.wait(1.8);
    adam.action = 'point'; adam.mouth = null;
    await this.say('adam', 'Adam?', { expr: 'think' });
    adam.action = 'none';
    god.facing = 'down';
    await this.wait(0.8);
    await this.say('god', 'We have time.', { expr: 'tired' });
    await this.cut(0.8);
    await this.showCard('Five hours later', undefined, 2);
    // --- five hours later
    adam.action = 'sit'; adam.facing = 'down'; adam.mouth = 'smile';
    god.action = 'crouch'; god.facing = 'left'; god.eyes = 'tired';
    await this.uncut(0.8);
    await this.say('god', 'Okay.', { expr: 'tired' });
    await this.say('god', "Tell me something you've learned.", { expr: 'tired' });
    adam.doEmote('...', 2.4); await this.wait(2.2);
    adam.doEmote('idea', 1);
    adam.eyes = 'happy';
    await this.say('adam', '[w]Adam![/w]', { expr: 'happy' });
    await this.wait(1.2);
    await this.say('god', 'Fantastic.', { expr: 'tired' });
    await this.wait(0.6);
    await this.say('god', 'Five hours.', { expr: 'tired' });
    adam.action = 'thumbsup';
    await this.wait(1);
    god.facing = 'down'; god.action = 'none';
    await this.say('god', 'I made that.', { expr: 'tired' });
    adam.action = 'none'; adam.eyes = null; adam.mouth = null; god.eyes = null;
    // --- teaching montage
    await this.cut(0.4);
    adam.action = 'none'; god.action = 'hold'; god.holdColor = '#9a92a0'; god.facing = 'left';
    await this.uncut(0.4);
    await this.say('god', 'Rock.', { expr: 'neutral' });
    await this.say('adam', 'Adam.', { expr: 'blank' });
    god.holdColor = '#d83a3a';
    await this.say('god', 'Apple.', { expr: 'neutral' });
    await this.say('adam', 'Rock.', { expr: 'blank' });
    god.holdColor = undefined; god.action = 'point'; god.facing = 'up';
    await this.say('god', 'Tree.', { expr: 'neutral' });
    await this.say('adam', 'Apple.', { expr: 'blank' });
    god.facing = 'left'; god.action = 'hands';
    await this.say('god', 'God.', { expr: 'neutral' });
    await this.wait(0.6);
    await this.say('adam', '[p]...God.', { expr: 'think' });
    god.action = 'armsup'; god.eyes = 'wide';
    await this.say('god', '[s]YES.[/s]', { expr: 'shock' });
    adam.action = 'point'; adam.facing = 'up';
    await this.say('adam', 'God.', { expr: 'proud' });
    god.action = 'none'; god.eyes = 'tired';
    await this.wait(0.8);
    await this.cut(0.4);
    // God draws in the dirt; Adam eats the stick
    god.action = 'crouch'; god.eyes = null; adam.action = 'eat'; adam.holdColor = '#8a6040'; adam.facing = 'down';
    await this.uncut(0.4);
    this.sfx('chomp'); await this.wait(0.7); this.sfx('chomp'); await this.wait(0.7);
    god.facing = 'left'; god.eyes = 'angry'; god.doEmote('anger', 1.4);
    await this.wait(1.2);
    await this.cut(0.4);
    // walking around a rock
    adam.action = 'none'; adam.holdColor = undefined; god.action = 'none'; god.eyes = null;
    const rx = LOC.start.x + 10, ry = LOC.start.y + 30;
    const rock = this.world!.addProp('rock', rx, ry, { r: 7 }, 9);
    adam.x = rx - 50; adam.y = ry; god.x = rx - 30; god.y = ry - 18;
    await this.uncut(0.4);
    await god.walkPath([[rx - 10, ry - 16], [rx + 12, ry - 14], [rx + 30, ry]], 40);
    god.face(adam);
    god.action = 'point';
    await this.wait(0.4);
    adam.solid = true;
    await adam.walkTo(rx - 13, ry, 40);
    this.sfx('bonk'); G.game.shake(2);
    adam.doEmote('!?', 1.2);
    adam.z = 2;
    await this.wait(0.4); adam.z = 0;
    await this.wait(0.8);
    god.action = 'facepalm';
    await this.wait(1.4);
    await this.cut(0.4);
    rock.hidden = true;
    adam.x = LOC.start.x; adam.y = LOC.start.y; adam.facing = 'right';
    god.x = LOC.start.x + 36; god.y = LOC.start.y - 2; god.action = 'none'; god.facing = 'left';
    await this.uncut(0.4);
    god.action = 'point'; god.facing = 'up';
    await this.wait(0.6);
    god.facing = 'left'; god.action = 'none';
    await this.say('god', 'You know what?', { expr: 'neutral' });
    adam.face(god);
    await this.say('god', 'Go explore.', { expr: 'happy' });
    adam.mouth = 'smile';
    await this.say('adam', 'Adam.', { expr: 'happy' });
    await this.say('god', 'Sure.', { expr: 'tired' });
    adam.mouth = null;
    this.letterbox(false);
    this.world!.cam.follow = this.adam;
    G.set('introDone');
    G.checkpoint('eden_explore');
    this.phase = 'explore';
    this.showHint(`Explore! [${G.game.input.label('confirm')}] to interact · [${G.game.input.label('run')}] to run`);
  }

  async startNaming() {
    const { god } = this;
    this.phase = 'naming';
    G.set('namingStarted');
    await this.say('god', 'Adam.', { expr: 'neutral' });
    await this.say('adam', 'God.', { expr: 'happy' });
    god.doEmote('heart', 1);
    await this.say('god', 'Very good.', { expr: 'proud' });
    await this.say('god', "I've got something for you to do.", { expr: 'neutral' });
    await this.say('adam', 'Do?', { expr: 'scared' });
    await this.say('god', 'A job.', { expr: 'neutral' });
    await this.say('adam', 'Job.', { expr: 'blank' });
    await this.say('god', "We're going to learn that one the hard way.", { expr: 'tired' });
    G.learn('Job');
    god.action = 'wave';
    await this.say('god', 'All of these creatures need names.', { expr: 'neutral' });
    god.action = 'none';
    await this.say('adam', 'Names.', { expr: 'think' });
    await this.say('god', 'Exactly.', { expr: 'happy' });
    god.action = 'point';
    await this.say('god', 'Adam.', { expr: 'neutral' });
    god.action = 'hands';
    await this.say('god', 'God.', { expr: 'neutral' });
    god.action = 'armsup';
    await this.say('god', 'And now you get to decide what they are called.', { expr: 'happy' });
    god.action = 'none';
    this.adam.doEmote('idea', 2);
    this.music(null, 0.3);
    await this.wait(1.4);
    await this.say('adam', '[s]I decide?[/s]', { expr: 'shock' });
    await this.wait(1.0);
    await this.say('god', '[p]...Yes.', { expr: 'scared' });
    this.music(SONGS.NAMING, 0.5);
    G.checkpoint('eden_naming');
    this.showHint('Talk to the animals to name them.');
  }

  async eveCreation() {
    const { adam, god } = this;
    this.letterbox(true);
    this.music(null, 1);
    god.visible = true; adam.visible = true;
    god.x = LOC.start.x + 30; god.y = LOC.start.y - 4; god.facing = 'left';
    adam.x = LOC.start.x - 10; adam.y = LOC.start.y; adam.facing = 'right';
    this.world!.cam.follow = null;
    this.world!.cam.tx = LOC.start.x - W / 2; this.world!.cam.ty = LOC.start.y - 40 - H / 2; this.world!.snapCamera();
    this.fade = 1;
    await this.uncut(0.8);
    adam.say('Jeff.', 2);
    await this.wait(2.2);
    adam.say('Jeff!', 2);
    await this.wait(2);
    god.facing = 'down';
    await this.say('god', 'He needs help.', { expr: 'think' });
    await this.say('god', "It is not good for the man to be alone. He's naming eagles after nobody.", { expr: 'think' });
    // God picks up the log
    god.facing = 'left';
    god.action = 'hold'; god.holdColor = '#7a5034';
    this.sfx('pickup', { pitch: 0.5 });
    await this.wait(0.8);
    adam.face(god); adam.doEmote('?', 1.5);
    await this.wait(1.2);
    this.fade = 1; this.sfx('bonk', { pitch: 0.6 });
    await this.wait(1.6);
    god.action = 'none'; god.holdColor = undefined;
    adam.rot = -Math.PI / 2; adam.eyes = 'closed'; adam.x -= 8; adam.y += 2;
    adam.doEmote('zzz', 99);
    god.facing = 'down';
    await this.uncut(0.6);
    await this.wait(0.8);
    await this.say('god', 'And I [s]PUT HIM TO SLEEP.[/s]', { expr: 'stern' });
    await this.wait(0.6);
    god.action = 'crouch'; god.facing = 'left';
    this.sfx('sparkle');
    this.world!.spawn('sparkle', adam.x, adam.y - 6, 16, '#fff6c0', 14);
    await this.wait(1.2);
    await this.cut(0.6);
    this.eve.visible = true; this.eve.x = LOC.start.x + 6; this.eve.y = LOC.start.y + 18; this.eve.facing = 'up';
    god.action = 'none'; god.facing = 'down';
    // bring the cow over for the test
    const cow = this.a.cow;
    cow.wander = null; cow.x = LOC.start.x + 60; cow.y = LOC.start.y + 26; cow.facing = 'left';
    await this.uncut(0.8);
    this.sfx('sparkle');
    await this.wait(0.8);
    this.eve.facing = 'right';
    god.face(this.eve);
    god.action = 'point';
    await this.say('god', 'What is this?', { expr: 'neutral' });
    god.action = 'none';
    this.eve.face(cow);
    await this.wait(0.5);
    await this.say('eve', "That's a cow.", { expr: 'neutral' });
    await this.wait(0.6);
    god.action = 'thumbsup'; god.eyes = 'happy';
    this.sfx('ding');
    await this.wait(1.2);
    god.action = 'none'; god.eyes = null;
    god.face(adam);
    await this.wait(0.6);
    god.doEmote('...', 1.6);
    await this.wait(1.6);
    cow.wander = { cx: LOC.meadow.x, cy: LOC.meadow.y, r: 50, t: 1, pause: 3 };
    G.set('eveMade');
    await this.cut(1);
    await this.showCard('The next day', undefined, 2);
    // Adam wakes and sees Eve
    adam.rot = 0; adam.emote = null; adam.eyes = null; adam.x = LOC.start.x - 10; adam.y = LOC.start.y;
    this.eve.x = LOC.start.x + 26; this.eve.y = LOC.start.y + 4;
    god.x = LOC.start.x + 70; god.y = LOC.start.y - 30; god.facing = 'left';
    await this.uncut(0.8);
    adam.facing = 'right';
    await this.wait(0.6);
    adam.doEmote('heart', 3);
    this.sfx('chirp');
    await this.say('adam', '[w]...Adam.[/w]', { expr: 'happy' });
    this.eve.face(adam);
    G.learn('Eve');
    await this.say('eve', "Eve. You're the one who named the eagle Jeff.", { expr: 'skeptical' });
    await this.say('adam', 'Jeff!', { expr: 'proud' });
    await this.say('eve', 'Right.', { expr: 'neutral' });
    await this.say('eve', "I'm going to go and fix some of these names.", { expr: 'smug' });
    await this.say('adam', 'Fix?', { expr: 'confused' });
    await this.say('god', "She's good at this. Follow her. Learn something.", { expr: 'happy' });
    this.letterbox(false);
    this.music(SONGS.EDEN, 2);
    this.toEve();
    this.phase = 'eveDay';
    G.checkpoint('eve_day');
    this.showHint("You're playing as Eve now.");
  }

  async godLeaves() {
    // God sees Eve is doing well and returns to the theater through the stage door.
    const { god } = this;
    G.set('doorVisible');
    this.showDoor();
    this.sfx('sparkle');
    god.visible = true;
    god.x = this.player.x + 60; god.y = this.player.y - 10;
    this.player.face(god);
    await this.say('god', "She's doing great.", { expr: 'happy' });
    god.face(this.adam);
    this.adam.doEmote('heart', 2);
    await this.wait(0.8);
    await this.say('god', "And he's... occupied.", { expr: 'tired' });
    await this.say('god', "I'll be in the theater if anyone needs me. Which they won't. Because everything is fine.", { expr: 'proud' });
    await god.walkTo(LOC.stageDoor.x, LOC.stageDoor.y + 6, 50);
    god.facing = 'up';
    this.sfx('curtain');
    await this.wait(0.4);
    god.visible = false;
    this.sfx('snap', { pitch: 0.6 });
    G.set('godLeft');
    await this.wait(0.6);
    // ...and something rustles in the Tree of Knowledge.
    this.sfx('rustle');
    this.serpent.visible = true;
    G.set('serpentHere');
    this.serpent.say('Psssst.', 3);
    this.phase = 'serpent';
    G.checkpoint('serpent');
  }
  showDoor() {
    if (this.doorProp) return;
    this.doorProp = true;
    G.set('doorVisible');
    this.world!.addProp('stagedoor', LOC.stageDoor.x, LOC.stageDoor.y, { w: 18, h: 4 });
  }
  doorProp = false;

  async theFall() {
    // called after the fruit is eaten
    const { adam, eve } = this;
    this.music(null, 0.2);
    await this.wait(1.2);
    this.sfx('thunder'); G.game.shake(5);
    this.world!.tint = { color: '#7a6aa0', a: 0.0 };
    for (let i = 0; i <= 30; i++) { this.world!.tint.a = (i / 30) * 0.32; this.world!.gloom = i / 30; await this.wait(1 / 30); }
    // the blur glitches into censor bars
    for (let i = 0; i < 6; i++) {
      this.setCoverage(adam, i % 2 ? 'censor' : 'mosaic'); this.setCoverage(eve, i % 2 ? 'censor' : 'mosaic');
      this.sfx('zap', { vol: 0.3, pitch: 0.5 + i * 0.2 });
      await this.wait(0.18);
    }
    this.setCoverage(adam, 'censor'); this.setCoverage(eve, 'censor');
    G.set('fallen');
    await this.wait(1.2);
    eve.face(adam); adam.face(eve);
    await this.say('eve', 'Adam.', { expr: 'shock' });
    await this.say('adam', 'Eve.', { expr: 'happy' });
    await this.say('eve', "[p]...Adam, you're naked.", { expr: 'embarrassed' });
    await this.say('adam', 'What is naked?', { expr: 'confused' });
    eve.action = 'cover';
    await this.say('eve', "THAT. That's naked. We're BOTH naked. We've been naked this WHOLE TIME.", { expr: 'embarrassed' });
    adam.facing = 'down';
    await this.wait(0.8);
    adam.doEmote('!', 1.5);
    adam.action = 'cover';
    await this.say('adam', '[s]AH.[/s]', { expr: 'scared' });
    G.learn('Naked');
    this.music(SONGS.FALL, 2);
    await this.cut(0.4);
    this.sfx('rustle'); await this.wait(0.3); this.sfx('rustle');
    this.setCoverage(eve, 'leaves'); eve.action = 'none';
    await this.uncut(0.4);
    await this.say('eve', 'Leaves. Big ones. Now.', { expr: 'annoyed' });
    adam.action = 'none';
    await this.say('eve', "I'll be over here. Not looking at you. For the rest of time.", { expr: 'embarrassed' });
    await eve.walkTo(eve.x + 50, eve.y + 20);
    eve.facing = 'left';
    await this.startLeaves();
  }

  async startLeaves() {
    this.setCoverage(this.adam, G.flag('leaves') ? 'leaves' : 'censor');
    this.setCoverage(this.eve, 'leaves');
    this.eve.visible = true;
    if (this.eve.x < 0) { this.eve.x = this.adam.x + 50; this.eve.y = this.adam.y + 10; }
    this.serpent.visible = true;
    this.world!.tint = { color: '#7a6aa0', a: 0.32 };
    this.world!.pollenRate = 0.2;
    this.world!.gloom = 1;
    this.toAdam();
    this.phase = 'leaves';
    G.checkpoint('leaves');
    this.music(SONGS.FALL);
    G.set('fallen');
    this.leavesNag = { t: 4, i: 0 };
    this.showHint(`[${G.game.input.label('inventory')}] Open your inventory`);
  }

  async wearLeaves() {
    this.sfx('rustle');
    this.adam.action = 'cover';
    await this.wait(0.3);
    this.setCoverage(this.adam, 'leaves');
    this.adam.action = 'none';
    G.set('leaves');
    this.sfx('pickup');
    this.theaterCam = null;
    this.camLine('Finally.');
    await this.wait(1.6);
    if (this.leavesNag.i >= 4) await this.say('godtheater', 'Thank you. Was that so hard? Do not answer that.', { expr: 'tired' });
    await this.say('adam', 'Leaves.', { expr: 'proud' });
    G.learn('Leaves');
    await this.wait(0.6);
    G.checkpoint('exile');
    await this.exile();
  }

  async exile() {
    const { adam, eve, god, serpent } = this;
    this.lockControls = true;
    this.controls = false;
    this.letterbox(true);
    this.theaterCam = null;
    this.setCoverage(adam, 'leaves'); this.setCoverage(eve, 'leaves');
    eve.visible = true; serpent.visible = true; this.follower = null;
    this.world!.tint = { color: '#7a6aa0', a: 0.25 };
    this.music(null, 1);
    // gather everyone at the tree
    await this.cut(0.6);
    adam.x = LOC.tree.x - 30; adam.y = LOC.tree.y + 44; adam.facing = 'up';
    eve.x = LOC.tree.x - 6; eve.y = LOC.tree.y + 46; eve.facing = 'up';
    serpent.x = LOC.tree.x + 30; serpent.y = LOC.tree.y + 30; serpent.facing = 'left';
    god.visible = true; god.x = LOC.stageDoor.x; god.y = LOC.stageDoor.y + 8; god.facing = 'up';
    this.world!.cam.follow = null; this.world!.cam.tx = LOC.tree.x - W / 2; this.world!.cam.ty = LOC.tree.y + 10 - H / 2; this.world!.snapCamera();
    await this.uncut(0.6);
    this.sfx('curtain');
    await god.walkTo(LOC.tree.x - 18, LOC.tree.y + 82, 40);
    god.facing = 'up';
    adam.facing = 'down'; eve.facing = 'down';
    await this.say('god', 'Adam. Eve.', { expr: 'stern' });
    await this.say('god', 'We need to talk.', { expr: 'stern' });
    await this.say('god', 'Who told you that you were naked?', { expr: 'stern' });
    adam.action = 'point'; adam.facing = 'right';
    await this.wait(1);
    eve.action = 'point'; eve.facing = 'right';
    await this.wait(1);
    serpent.doEmote('sweat', 2);
    await this.wait(1.2);
    adam.action = 'none'; eve.action = 'none';
    await this.say('serpent', '[p]...', { expr: 'scared' });
    await this.say('serpent', 'Him.', { expr: 'sly' });
    await this.say('narrator', 'The Serpent is pointing directly at you.');
    await this.say('god', "Don't you DARE blame the audience.", { expr: 'angry' });
    this.music(SONGS.EXILE, 1);
    // the serpent
    god.face(serpent);
    await this.say('god', 'You. Because you did this, you are cursed above every beast of the field.', { expr: 'stern' });
    await this.say('god', 'On your belly you shall go, and dust you shall eat, all the days of your life.', { expr: 'stern' });
    await this.say('serpent', 'On my belly? But I have legs. Look at these legs.', { expr: 'shock' });
    this.sfx('zap'); G.game.shake(3);
    serpent.state = 'cursed';
    this.world!.spawn('dust', serpent.x, serpent.y - 4, 4, '#2f6a34', 10);
    this.sfx('bonk', { pitch: 1.6 }); await this.wait(0.12); this.sfx('bonk', { pitch: 1.8 }); await this.wait(0.12); this.sfx('bonk', { pitch: 2 }); await this.wait(0.12); this.sfx('bonk', { pitch: 2.2 });
    await this.wait(1);
    await this.say('serpent', '[s]Oh, come ON. I JUST got those.[/s]', { expr: 'angry' });
    await this.say('serpent', "Is the dust at least organic?", { expr: 'sad' });
    await this.say('god', 'Everything is organic. I made all of it.', { expr: 'annoyed' });
    // Eve
    god.face(eve);
    await this.say('god', 'Eve.', { expr: 'sad' });
    await this.say('god', "Childbirth is going to hurt. I'm sorry. That one's on him.", { expr: 'sad' });
    await this.say('eve', 'How much is "hurt"?', { expr: 'scared' });
    await this.say('god', "[p]...I'm going to let that one be a surprise.", { expr: 'embarrassed' });
    // Adam
    god.face(adam);
    await this.say('god', 'And you. The ground is cursed because of you.', { expr: 'stern' });
    await this.say('god', 'Thorns and thistles. You will work it, every single day, by the sweat of your brow.', { expr: 'stern' });
    await this.say('adam', 'Work?', { expr: 'scared' });
    await this.say('god', 'A job.', { expr: 'tired' });
    await this.say('adam', '[p]...Job.', { expr: 'sad' });
    await this.say('god', "Told you we'd learn that one the hard way.", { expr: 'sad' });
    await this.wait(0.8);
    // garments of skin (Genesis 3:21)
    await this.say('god', '[p]...Here.', { expr: 'neutral' });
    await this.cut(0.4);
    this.sfx('pickup');
    this.setCoverage(adam, 'tunic'); this.setCoverage(eve, 'tunic');
    await this.uncut(0.4);
    await this.say('god', 'Proper clothes. I made them myself.', { expr: 'proud' });
    await this.say('adam', 'Leaves were fine.', { expr: 'blank' });
    await this.say('god', 'The leaves were [s]not[/s] fine.', { expr: 'annoyed' });
    await this.say('god', "There's another tree in here. The Tree of Life. Eat from that one and you live forever.", { expr: 'neutral' });
    await this.say('god', 'And given how the last tree went...', { expr: 'tired' });
    god.facing = 'up';
    await this.wait(1);
    god.face(adam);
    await this.say('god', 'You have to go.', { expr: 'sad' });
    await this.say('eve', 'Go where?', { expr: 'sad' });
    await this.say('god', 'Out. East. There\'s a whole world out there. Dirt, mostly. You\'ll love it.', { expr: 'sad' });
    // the walk to the gate
    await this.cut(0.8);
    this.cherub.visible = true;
    adam.x = LOC.gate.x - 12; adam.y = LOC.gate.y - 70; eve.x = LOC.gate.x + 10; eve.y = LOC.gate.y - 72;
    adam.facing = 'down'; eve.facing = 'down';
    god.x = LOC.gate.x - 4; god.y = LOC.gate.y - 110; god.facing = 'down';
    serpent.visible = false;
    this.world!.cam.tx = LOC.gate.x - W / 2; this.world!.cam.ty = LOC.gate.y - 60 - H / 2; this.world!.snapCamera();
    await this.uncut(0.8);
    await Promise.all([adam.walkTo(LOC.gate.x - 12, LOC.gate.y - 34, 26), eve.walkTo(LOC.gate.x + 10, LOC.gate.y - 34, 26)]);
    this.cherub.facing = 'left';
    await this.say('angel', "Exit's this way. Mind the sword, it's on fire.", {});
    await this.say('angel', 'Have a blessed day!', {});
    if (G.flag('rockDone')) {
      adam.facing = 'up';
      await this.wait(1.2);
      await this.say('adam', 'Bye, Rock.', { expr: 'sad' });
      await this.wait(1);
      god.doEmote('...', 2);
      await this.wait(1.5);
    }
    adam.facing = 'down';
    eve.face(adam);
    await this.say('eve', 'Come on.', { expr: 'neutral' });
    eve.action = 'none';
    await Promise.all([adam.walkTo(LOC.gate.x - 6, LOC.gate.y + 30, 26), eve.walkTo(LOC.gate.x + 6, LOC.gate.y + 30, 26), this.fadeTo(1, 3)]);
    this.music(null, 2);
    await this.wait(1);
    G.store.markChapter('exile');
    G.checkpoint('epilogue');
    G.goto('epilogue', undefined, 'fade', 1);
  }
}
