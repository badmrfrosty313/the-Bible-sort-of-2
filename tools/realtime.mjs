// Real-time "human pace" playthrough to measure honest play length.
// Reads text at ~15 chars/sec, thinks 1.5s at choices, walks between points of interest
// (time estimated from distance at walking speed), pokes a typical number of optional things.
// Usage: node tools/realtime.mjs [curious=1]
import { chromium } from 'playwright';
const curious = process.argv[2] !== '0';
const base = process.env.BASE || 'http://127.0.0.1:5173/';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
const T0 = Date.now();
const marks = [];
const mark = (label) => { const m = (Date.now() - T0) / 60000; marks.push([label, m]); console.log(`${m.toFixed(1).padStart(5)} min  ${label}`); };
const press = async (a, ms = 60) => { await page.evaluate((x) => window.__game.press(x, true), a); await page.waitForTimeout(ms); await page.evaluate((x) => window.__game.press(x, false), a); await page.waitForTimeout(30); };
const st = () => page.evaluate(() => { const s = window.__game.game.scene; const l = s.dlg?.line; return { name: s.name, phase: s.phase, busy: s.busy, choice: s.dlg?.choice?.options?.length ?? 0, line: !!l, done: l?.done ?? false, chars: l ? l.glyphs.length : 0, fade: s.fade ?? 0 }; });
// human-like reader: wait until the line is fully typed, read it, then advance
async function readUntil(pred, choices = [], timeout = 4 * 60000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    const s = await st();
    if (await pred(s)) return s;
    if (await page.evaluate(() => window.__game.game.overlays.length)) { await page.waitForTimeout(1200); await press('cancel'); continue; }
    if (s.choice) { await page.waitForTimeout(1500); const c = choices.length ? choices.shift() : 0; for (let i = 0; i < c; i++) await press('down'); await press('confirm'); continue; }
    if (s.line && s.done) { await page.waitForTimeout(Math.max(500, (s.chars / 15) * 1000)); await press('confirm'); continue; }
    await page.waitForTimeout(80);
  }
  const diag = await page.evaluate(() => { const g = window.__game.game; const l = g.scene.dlg?.line; return { overlays: g.overlays.map((o) => o.name), transitioning: g.transitioning, timeScale: g.timeScale, frame: g.frame, timer: l?.timer, shown: l?.shown, errors: g.errors.slice(-5) }; });
  throw new Error('timeout ' + JSON.stringify(await st()) + ' ' + JSON.stringify(diag));
}
async function walkTo(x, y) {
  const d = await page.evaluate(([x, y]) => { const p = window.__game.game.scene.player; return Math.hypot(p.x - x, p.y - y); }, [x, y]);
  await page.waitForTimeout(Math.min(20000, (d / 58) * 1.3 * 1000)); // walking time at normal speed with some meandering
}
async function interact(id, choices = []) {
  const pos = await page.evaluate((id) => { const s = window.__game.game.scene; const it = s.world.inter.find((i) => i.id === id); const a = it.actor; return [a ? a.x : it.x, a ? a.y : it.y]; }, id);
  await walkTo(pos[0], pos[1]);
  await page.evaluate((id) => { const s = window.__game.game.scene; const it = s.world.inter.find((i) => i.id === id); const a = it.actor; s.player.x = (a ? a.x : it.x) - 14; s.player.y = (a ? a.y : it.y) + 4; s.world.snapCamera(); it.run(); }, id);
  await page.waitForTimeout(100);
  await readUntil((s) => !s.busy, [...choices]);
}

const segment = process.env.SEGMENT === 'afterrock';
if (segment) {
  // resume from the measured point where the Rock conversation ends (story state reproduced)
  await page.goto(base + '?scene=eden&arg=eden_explore&fresh');
  await page.waitForFunction(() => window.__game?.game.scene?.name === 'eden');
  await page.evaluate(() => { const G = window.__game.G; for (const k of ['introDone', 'rockSeen', 'rockDone', 'cowMet', 'turtleMet', 'talked_cow', 'talked_turtle', 'talked_rock', 'ateStick']) G.set(k); G.set('explored', 3); G.set('stickTimes', 1); });
  mark('segment start (after the Rock; add 12.3 min measured in the full run)');
}
if (!segment) {
await page.goto(base + '?scene=coldopen&fresh');
await page.waitForFunction(() => window.__game?.game.scene);
mark('start: cold open');
// sip a few times, like a player would
await page.waitForTimeout(7000);
for (let i = 0; i < 4; i++) { await press('confirm'); await readUntil((s) => !s.line); await page.waitForTimeout(2500); }
await readUntil((s) => s.name === 'title');
mark('title screen');
await page.waitForTimeout(4000);
await press('confirm');
await readUntil((s) => s.name === 'creation', [1]);
mark('creation begins');
const phase = () => page.evaluate(() => window.__game.game.scene.phase);
const until = async (p) => readUntil(async (s) => s.phase === p && !s.line);
await until('switch'); await press('confirm'); await page.waitForTimeout(800); for (let i = 0; i < 4; i++) { await press('confirm'); await page.waitForTimeout(600); } await page.waitForTimeout(1500); await readUntil((s) => !s.line); await press('cancel');
await until('horizon'); await press('down', 300); await page.waitForTimeout(1200); await press('confirm');
await until('land'); for (const [d, ms] of [['left', 700], ['right', 1400], ['left', 500]]) { await press(d, ms); await press('confirm', 1800); } await page.waitForTimeout(800); await press('cancel');
await until('plants'); for (let i = 0; i < 16; i++) { await press(i % 2 ? 'left' : 'right', 120 + i * 20); await press('confirm'); await page.waitForTimeout(250); } await page.waitForTimeout(1500); await press('cancel');
await until('sun'); await press('up', 400); await page.waitForTimeout(800); await press('confirm');
await until('moon'); await press('left', 800); await page.waitForTimeout(800); await press('confirm');
await until('stars'); await press('confirm', 2500); await press('right', 600); await press('confirm', 2500); await page.waitForTimeout(1000); await press('cancel');
await until('workshop'); await page.waitForTimeout(3000); await press('confirm'); await page.waitForTimeout(1500);
await press('right'); await press('down'); await press('right'); await press('down'); await press('right'); await page.waitForTimeout(800); await press('confirm'); await page.waitForTimeout(2000);
await press('right'); await press('up'); await press('right'); await press('up'); await press('right'); await page.waitForTimeout(600); await press('confirm');
await readUntil((s) => s.phase === 'clay' && !s.line);
for (let i = 0; i < 13; i++) { await press('confirm'); await page.waitForTimeout(300); }
await until('breathe'); await press('confirm', 2800);
await readUntil((s) => s.name === 'eden');
mark('eden: intro cutscene');
await readUntil((s) => s.name === 'eden' && s.phase === 'explore' && !s.busy && !s.line);
mark('eden: free roam');
if (curious) for (const id of ['puddle', 'tree', 'sign', 'apple3', 'flowers2']) await interact(id);
await interact('cow'); await interact('turtle');
if (curious) for (const id of ['stick', 'hole', 'mushrooms', 'boulder']) await interact(id);
await interact('rock', [0, 0, 1, 0, 0, 1]); mark('rock conversation finished');
}
await interact('lion'); await interact('elephant');
if (curious) { for (const id of ['pond', 'falls', 'duck0', 'willow']) await interact(id); await interact('bush', [1]); }
await interact('eagle');
await interact('god');
await readUntil((s) => s.phase === 'naming' && !s.busy && !s.line);
mark('naming quest');
await interact('cow', [3]); await interact('turtle', [0]); await interact('lion', [2]); await interact('elephant', [3]);
if (curious) await interact('rock');
await interact('eagle');
await readUntil((s) => s.phase === 'eveDay' && !s.busy && !s.line);
mark('eve');
await interact('cow'); await interact('elephant'); await interact('lion');
await readUntil((s) => s.phase === 'serpent' && !s.busy);
mark('serpent');
if (curious) await interact('door');
await interact('serpent', [0, 1, 1, 0]);
await readUntil((s) => s.phase === 'leaves' && !s.busy);
mark('the fall / leaves');
await page.waitForTimeout(20000); // a typical player wanders before finding the inventory
await press('inventory'); await page.waitForTimeout(800); await press('confirm');
await readUntil((s) => s.name === 'epilogue');
mark('epilogue');
await readUntil((s) => s.name === 'credits');
mark('credits');
await page.waitForTimeout(45000);
mark('end of credits');
console.log('errors:', errors.length ? errors : 'none');
console.log('TOTAL MINUTES', ((Date.now() - T0) / 60000).toFixed(1));
await browser.close();
