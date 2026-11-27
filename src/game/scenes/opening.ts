// Studio splash and the Day Seven cold open.
import { W, H } from '../../engine/core';
import { drawText } from '../../engine/font';
import { StoryScene } from '../story';
import { BeachArt } from './beach';
import { G } from '../ctx';
import { SONGS } from '../music';
import { UI } from '../ui';

export class Splash extends StoryScene {
  name = 'splash';
  noPause = true;
  t = 0;
  protected async run() {
    await this.wait(0.3);
    this.sfx('ding', { vol: 0.6 });
    await this.wait(2.4);
    G.goto('coldopen', undefined, 'fade', 0.8);
  }
  tick(dt: number) {
    this.t += dt;
    if (this.t > 0.5 && (G.game.input.pressed('confirm') || G.game.input.pressed('cancel'))) { this.clock.cancel(); G.goto('coldopen', undefined, 'fade', 0.4); this.t = -99; }
  }
  drawScene(ctx: CanvasRenderingContext2D) {
    ctx.fillStyle = '#0b0710'; ctx.fillRect(0, 0, W, H);
    const a = Math.min(1, Math.max(0, this.t - 0.2) * 2);
    ctx.save(); ctx.globalAlpha = a;
    // a little halo + clapperboard
    const cx = W / 2, cy = H / 2 - 18;
    ctx.strokeStyle = '#e8c060'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(cx, cy - 16, 14, 4, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#f4ead2'; ctx.fillRect(cx - 12, cy - 6, 24, 16);
    ctx.fillStyle = '#22142c'; for (let i = 0; i < 4; i++) ctx.fillRect(cx - 12 + i * 7, cy - 6, 3, 4);
    drawText(ctx, 'A  SORT OF  PRODUCTION', cx, cy + 24, { align: 'center', color: UI.hi });
    drawText(ctx, 'presents', cx, cy + 38, { align: 'center', color: UI.dim });
    ctx.restore();
  }
}

export class ColdOpen extends StoryScene {
  dialogueSide = 'top' as const;
  name = 'coldopen';
  noPause = true;
  art = new BeachArt();
  sips = 0;
  canSip = false;
  sipAnim = 0;
  protected async run() {
    const g = this.art.god;
    this.fade = 1;
    this.letterbox(true);
    this.music(null);
    await this.wait(0.4);
    this.fadeTo(0, 2.2);
    this.surf = true;
    await this.wait(1.6);
    await this.showCard('DAY SEVEN', 'A day of rest', 2.8);
    this.canSip = true;
    this.showHint(`[${G.game.input.label('confirm')}] Sip`);
    await this.until(() => this.sips >= 1 || this.clock.t > 14);
    await this.wait(1.0);
    g.eyes = 'happy';
    await this.say('god', 'This is nice.', { expr: 'happy' });
    await this.until(() => this.sips >= 2 || this.idle > 4);
    await this.wait(1);
    await this.say('god', 'I should do absolutely nothing more often.', { expr: 'proud' });
    await this.wait(2.2);
    // rustle
    this.sfx('rustle'); this.art.palmShake = 1.5;
    g.eyes = 'open'; g.flip = true; g.action = 'chair';
    this.canSip = false;
    await this.wait(1.8);
    g.flip = false; g.eyes = 'closed';
    this.canSip = true;
    await this.wait(2.0);
    this.sfx('rustle'); this.art.palmShake = 2;
    this.canSip = false;
    g.eyes = 'open';
    await this.say('god', 'No.', { expr: 'stern' });
    await this.wait(0.6);
    this.sfx('snap'); await this.wait(0.15); this.sfx('snap'); await this.wait(0.2); this.sfx('crash');
    this.art.palmShake = 4; G.game.shake(3);
    g.eyes = 'closed';
    await this.wait(0.6);
    await this.say('god', 'Please no.', { expr: 'tired' });
    // Adam drops out of the palm and gets caught upside-down in the vines
    const a = this.art.adam;
    a.visible = true; a.y = 40; a.vy = 30;
    this.sfx('whoosh');
    await this.until(() => a.hanging);
    this.sfx('thud'); G.game.shake(4);
    a.action = 'none'; a.eyes = 'open'; a.mouth = 'closed';
    await this.wait(2.4);
    a.eyes = 'happy';
    await this.say('adam', '...Adam.', { expr: 'blank' });
    await this.wait(1.2);
    g.eyes = 'open'; g.dir = 'down';
    await this.wait(1.2);
    g.dir = 'side'; g.action = 'chair-sip';
    this.sfx('sip');
    await this.wait(1.2);
    g.action = 'chair'; g.hold = undefined; this.art.mugOnSand = true;
    await this.wait(0.6);
    await this.say('god', 'I guess my break is over.', { expr: 'tired' });
    if (this.sips >= 10) G.achieve('day_off');
    G.store.markChapter('coldopen');
    await this.wait(0.3);
    G.goto('title', { fromColdOpen: true }, 'cut');
  }
  surf = false;
  surfT = 0;
  idle = 0;
  tick(dt: number) {
    this.art.update(dt);
    this.idle += dt;
    if (this.surf) { this.surfT -= dt; if (this.surfT <= 0) { this.surfT = 3.4; this.sfx('splash', { vol: 0.35 }); } }
    const g = this.art.god;
    if (this.sipAnim > 0) { this.sipAnim -= dt; if (this.sipAnim <= 0) { g.action = 'chair'; g.eyes = 'closed'; } }
    if (this.canSip && !this.dlg.active && !this.dlg.justClosed && G.game.input.pressed('confirm') && this.sipAnim <= 0) {
      this.sips++; this.idle = 0;
      g.action = 'chair-sip'; g.eyes = 'happy';
      this.sipAnim = 0.9;
      this.sfx('sip');
      if (this.sips === 10) G.achieve('day_off');
    }
    // skip the cold open entirely (holding menu)
    if (G.game.input.pressed('menu') && !G.game.transitioning) { this.clock.cancel(); G.goto('title', { fromColdOpen: true }, 'fade', 0.4); }
  }
  drawScene(ctx: CanvasRenderingContext2D) {
    this.art.drawBack(ctx);
    this.art.drawMid(ctx);
    this.art.drawFront(ctx);
  }
}
