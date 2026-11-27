// Day Eight epilogue, Noah teaser and curtain-call credits.
import { W, H } from '../../engine/core';
import { drawText } from '../../engine/font';
import { StoryScene } from '../story';
import { G } from '../ctx';
import { SONGS } from '../music';
import { BeachArt } from './beach';
import { TheaterArt } from './theater';
import { animalFrame, AnimalKind } from '../../art/animals';
import { humanFrame } from '../../art/sprites';
import { prop } from '../../art/env';
import { ADAM, EVE, GOD } from '../../art/human';
import { ACHIEVEMENTS, formatTime } from '../state';
import { UI } from '../ui';

export class Epilogue extends StoryScene {
  dialogueSide = 'top' as const;
  name = 'epilogue';
  art = new BeachArt();
  cherub = { x: W + 30, y: 150, visible: false };
  protected async run() {
    const g = this.art.god;
    this.art.adam.visible = false;
    g.action = 'chair'; g.eyes = 'tired'; g.hold = 'mug';
    this.fade = 1;
    this.letterbox(true);
    await this.wait(0.5);
    await this.showCard('DAY EIGHT', 'Take two', 2.6);
    this.music(SONGS.BEACH, 2);
    await this.fadeTo(0, 2);
    await this.wait(1);
    g.action = 'chair-sip'; this.sfx('sip'); await this.wait(1); g.action = 'chair';
    await this.say('god', 'Okay.', { expr: 'tired' });
    await this.say('god', 'Day Eight.', { expr: 'tired' });
    await this.wait(1);
    await this.say('god', "They'll be fine. They've got clothes. They've got each other. They've got a job.", { expr: 'neutral' });
    if (G.flag('rockDone')) await this.say('god', "Adam's got a friend who is a rock.", { expr: 'happy' });
    const nw = G.words().length;
    if (nw >= 20) await this.say('god', `And he knows ${nw} words now. ${nw} words! Two days ago he knew one, and it was his own name.`, { expr: 'proud' });
    else if (nw > 3) await this.say('god', `He knows ${nw} words now. It's a start. One of them is "Jeff".`, { expr: 'tired' });
    g.eyes = 'closed';
    await this.wait(2.2);
    await this.say('god', 'This is nice.', { expr: 'happy' });
    await this.wait(1.6);
    // the cherub arrives with news
    this.sfx('chirp'); this.sfx('whoosh');
    this.cherub.visible = true;
    for (let i = 0; i < 90; i++) { this.cherub.x += (g.x + 50 - this.cherub.x) * 0.06; this.cherub.y = 150 + Math.sin(i * 0.2) * 3; await this.wait(1 / 60); }
    g.eyes = 'open';
    await this.say('angel', 'Sir? Sorry. Sir.', {});
    await this.say('god', '[p]No.', { expr: 'stern' });
    await this.say('angel', "It's about the humans. It's been a few generations.", {});
    await this.say('god', "It's been one day.", { expr: 'annoyed' });
    await this.say('angel', 'Time works differently down there. Things have gotten... weird.', {});
    await this.say('god', 'How weird?', { expr: 'skeptical' });
    await this.wait(0.8);
    await this.say('angel', '[p]...Flood weird.', {});
    this.music(null, 0.3);
    await this.wait(1.2);
    g.action = 'chair'; g.hold = undefined; this.art.mugOnSand = true;
    this.sfx('thud', { vol: 0.4, pitch: 1.6 });
    await this.wait(1.2);
    await this.say('god', 'I guess my break is over.', { expr: 'tired' });
    await this.wait(0.6);
    await this.say('god', "[p]...Somebody's going to need a much bigger boat.", { expr: 'think' });
    await this.fadeTo(1, 1.5);
    G.achieve('genesis');
    G.store.markChapter('noah_tease');
    G.goto('credits', 'end', 'fade', 0.5);
  }
  tick(dt: number) { this.art.update(dt); }
  drawScene(ctx: CanvasRenderingContext2D) {
    this.art.drawBack(ctx);
    this.art.drawMid(ctx);
    this.art.drawFront(ctx);
    if (this.cherub.visible) {
      const img = animalFrame('cherub', { walking: false, frame: Math.floor(this.clock.t * 6) });
      ctx.save(); ctx.translate(Math.round(this.cherub.x), Math.round(this.cherub.y)); ctx.scale(-1, 1); ctx.drawImage(img, -15, -30); ctx.restore();
    }
  }
}

/** Curtain call: the cast takes a bow. The Rock receives a standing ovation. */
export class Credits extends StoryScene {
  name = 'credits';
  art = new TheaterArt();
  roll = 0;
  cast: { kind: 'animal' | 'human'; id: string; x: number; label: string; bow: number }[] = [];
  done = false;
  constructor(private mode = 'end') { super(); }
  protected async run() {
    this.art.curtain = 1;
    this.art.god.visible = false;
    this.music(SONGS.CREDITS, 1);
    await this.wait(0.6);
    this.sfx('curtain');
    for (let i = 0; i <= 50; i++) { this.art.curtain = 1 - i / 50; await this.wait(1 / 60); }
    const lineup: [string, 'animal' | 'human', string][] = [
      ['cow', 'animal', G.save.names.cow ?? 'The Cow'], ['turtle', 'animal', G.save.names.turtle ?? 'The Turtle'], ['adam', 'human', 'Adam'],
      ['eve', 'human', 'Eve'], ['lion', 'animal', G.save.names.lion ?? 'The Lion'], ['eagle', 'animal', 'Jeff'], ['serpent', 'animal', 'The Serpent'],
    ];
    lineup.forEach(([id, kind, label], i) => this.cast.push({ id, kind, label, x: 122 + i * 40, bow: 0 }));
    this.sfx('applause', { vol: 0.5 });
    for (let k = 0; k < this.cast.length; k++) { this.cast[k].bow = 1; await this.wait(0.35); }
    await this.wait(1.2);
    this.cast.forEach((c) => (c.bow = 0));
    this.rockIn = true;
    await this.wait(1.2);
    this.sfx('applause', { vol: 0.9 }); await this.wait(0.6); this.sfx('applause', { vol: 0.9 });
    this.showHint('The Rock receives a standing ovation.');
    await this.wait(3);
    this.rolling = true;
    await this.until(() => this.roll > 1);
    this.done = true;
    this.showHint(`[${G.game.input.label('confirm')}] Return to the title`);
    await this.until(() => G.game.input.pressed('confirm'));
    G.goto('title', undefined, 'curtain', 0.9);
  }
  rockIn = false;
  rolling = false;
  tick(dt: number) {
    this.art.t += dt;
    if (this.rolling) this.roll += dt / 34 * (G.game.input.held('confirm') || G.game.input.held('skip') ? 4 : 1);
    if (this.mode === 'menu' && G.game.input.pressed('cancel')) { this.clock.cancel(); G.goto('title'); }
  }
  drawScene(ctx: CanvasRenderingContext2D) {
    this.art.screenContent = (c) => this.drawStage(c);
    this.art.draw(ctx);
    if (this.rolling) this.drawRoll(ctx);
  }
  drawStage(ctx: CanvasRenderingContext2D) {
    // stage floor inside the opening; coordinates in full-screen space (translated by TheaterArt)
    ctx.fillStyle = '#1a0e1a'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,240,200,0.12)'; ctx.beginPath(); ctx.ellipse(W / 2, 160, 170, 20, 0, 0, 7); ctx.fill();
    const t = this.clock.t;
    for (const c of this.cast) {
      const y = 160 + (c.bow ? 1 : 0);
      let img: HTMLCanvasElement;
      if (c.kind === 'human') img = humanFrame({ ...(c.id === 'adam' ? ADAM : EVE), coverage: 'tunic' }, { dir: 'down', walking: false, frame: Math.floor(t * 1.6) % 2, action: c.bow ? 'crouch' : 'wave', eyes: 'happy', mouth: 'smile' });
      else img = animalFrame(c.id as AnimalKind, { walking: false, frame: Math.floor(t * 2), state: c.id === 'serpent' ? 'cursed' : c.bow && c.id === 'lion' ? 'roar' : '' });
      ctx.drawImage(img, Math.round(c.x - img.width / 2), Math.round(y - (c.kind === 'human' ? 46 : img.height)));
      drawText(ctx, c.label, c.x, 167 + (this.cast.indexOf(c) % 2) * 10, { align: 'center', color: '#f4ead2', scale: 1 });
    }
    if (this.rockIn) {
      const rock = prop('theRock', 1, Math.floor(t * 2));
      ctx.drawImage(rock, W / 2 - 13, 128);
      ctx.fillStyle = `rgba(255,240,180,${0.2 + Math.sin(t * 4) * 0.05})`; ctx.beginPath(); ctx.ellipse(W / 2, 140, 30, 22, 0, 0, 7); ctx.fill();
      drawText(ctx, 'THE ROCK', W / 2, 108, { align: 'center', color: UI.hi });
      drawText(ctx, '(as itself)', W / 2, 118, { align: 'center', color: UI.dim });
    }
    void GOD;
  }
  drawRoll(ctx: CanvasRenderingContext2D) {
    ctx.fillStyle = 'rgba(8,4,14,0.78)'; ctx.fillRect(0, 0, W, H);
    const got = Object.keys(G.store.achievements()).length;
    const lines: [string, string?][] = [
      ['THE BIBLE... SORT OF', 'h'],
      ['Genesis — Part One', 's'],
      [''],
      ['Written, drawn, animated, composed and', 's'],
      ['programmed procedurally, pixel by pixel.', 's'],
      [''],
      ['STARRING', 'h'],
      ['God ........................ Himself'],
      ['Adam ............................ Adam'],
      ['Eve .................... Eve (obviously)'],
      ['The Serpent ............ his former legs'],
      [`The Eagle ...................... Jeff`],
      [`The Cow ......... ${G.save.names.cow ?? 'Cow'}`],
      [`The Lion ........ ${G.save.names.lion ?? 'Lion'}`],
      [`The Elephant .... ${G.save.names.elephant ?? 'Elephant'}`],
      [`The Turtle ...... ${G.save.names.turtle ?? 'Turtle'}`],
      ['The Unicorn ......... (while it lasts)'],
      ['The Platypus .......... (far away)'],
      ['and'],
      ['THE ROCK', 'h'],
      [''],
      ['Based on a story by Moses (allegedly)', 's'],
      ['and a lot of notes from the original project.', 's'],
      [''],
      ['No snakes were harmed. One was inconvenienced.', 's'],
      [''],
      [`Achievements: ${got} / ${ACHIEVEMENTS.length}`, 's'],
      [`Words Adam learned: ${G.words().length}`, 's'],
      [`Play time: ${formatTime(G.save.playTime)}`, 's'],
      [''],
      ['NEXT TIME', 'h'],
      ["NOAH'S ARK", 'h'],
      ['"Two of EVERY animal?"', 's'],
      [''],
      ['Thanks for playing.', 'h'],
    ];
    const total = lines.length * 14 + H;
    const off = H - this.roll * total;
    lines.forEach(([l, style], i) => {
      const y = Math.round(off + i * 14);
      if (y < -10 || y > H) return;
      drawText(ctx, l, W / 2, y, { align: 'center', color: style === 'h' ? UI.hi : style === 's' ? UI.dim : UI.text, scale: style === 'h' && i < 2 ? 2 : 1, outline: '#0b0710' });
    });
  }
}
