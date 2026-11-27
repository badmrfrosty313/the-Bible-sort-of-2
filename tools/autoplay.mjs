// Full automated playthrough of Genesis in fast mode. Verifies the story completes
// without runtime errors and captures screenshots at key beats.
// Usage: node tools/autoplay.mjs <outdir>
import { chromium } from 'playwright';
import fs from 'fs';
const out = process.argv[2] || 'test-artifacts';
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
const base = process.env.BASE || 'http://127.0.0.1:5173/';
await page.goto(`${base}?scene=eden&arg=eden_intro&fast&fresh`);
await page.waitForFunction(() => window.__game?.scene() === 'eden');
const sc = () => page.evaluate(() => { const s = window.__game.game.scene; return { name: s.name, phase: s.phase, busy: s.busy, choice: !!s.dlg?.choice, line: !!s.dlg?.line, fade: s.fade }; });
const shot = async (n) => page.locator('canvas').screenshot({ path: `${out}/${n}.png` });
const press = async (a, ms = 50) => { await page.evaluate((x) => window.__game.press(x, true), a); await page.waitForTimeout(ms); await page.evaluate((x) => window.__game.press(x, false), a); await page.waitForTimeout(30); };
async function settle(pred, label, timeout = 60000, choices = []) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    const s = await sc();
    if (await pred(s)) return s;
    if (s.choice) {
      const c = choices.length ? choices.shift() : 0;
      for (let i = 0; i < c; i++) await press('down');
      await press('confirm');
    }
    await page.waitForTimeout(60);
  }
  throw new Error(`timeout waiting for ${label}: ${JSON.stringify(await sc())}`);
}
async function interact(id, choices = []) {
  await page.evaluate((id) => {
    const s = window.__game.game.scene;
    const it = s.world.inter.find((i) => i.id === id);
    if (!it) throw new Error('no interactable ' + id);
    const a = it.actor;
    const x = a ? a.x : it.x, y = a ? a.y : it.y;
    s.player.x = x - 14; s.player.y = y + 4;
    it.run();
  }, id);
  await page.waitForTimeout(100);
  await settle((s) => !s.busy, `interact ${id}`, 90000, [...choices]);
}
const log = (...a) => console.log(...a);
try {
  await settle((s) => s.phase === 'explore' && !s.busy && s.fade < 0.01, 'intro');
  log('intro done'); await shot('01-explore');
  await interact('cow'); await interact('lion'); await interact('elephant');
  await interact('turtle');
  await interact('rock'); // full rock conversation (first options)
  log('rock done', await page.evaluate(() => window.__game.G.save.flags.rockDone)); await shot('02-after-rock');
  await interact('turtle');
  await interact('eagle');
  await interact('god');
  await settle((s) => s.phase === 'naming' && !s.busy, 'naming start');
  log('naming started'); await shot('03-naming');
  await interact('cow', [3]); // Wednesday
  await interact('turtle', [0]); // Moving Rock
  await interact('lion', [3]); // Do Not
  await interact('elephant', [3]); // Kevin
  await interact('rock'); // DON'T callback
  await interact('eagle');
  await settle((s) => s.phase === 'eveDay' && !s.busy, 'eve day', 90000);
  log('eve day'); await shot('04-eve');
  await interact('cow'); await interact('lion'); await interact('elephant');
  await settle((s) => s.phase === 'serpent' && !s.busy, 'serpent phase');
  log('serpent phase'); await shot('05-serpent');
  await interact('serpent', [0, 0, 1, 0]);
  await settle((s) => s.phase === 'leaves' && !s.busy, 'leaves phase', 90000);
  log('leaves phase');
  await page.waitForTimeout(1500); await shot('06-leaves');
  await press('inventory'); await page.waitForTimeout(200); await shot('07-inventory'); await press('confirm');
  await settle((s) => s.name === 'epilogue', 'epilogue', 120000);
  log('epilogue');
  await settle((s) => s.name === 'credits', 'credits', 120000);
  log('credits'); await page.waitForTimeout(800); await shot('08-credits');
  const ach = await page.evaluate(() => Object.keys(window.__game.G.store.achievements()));
  log('achievements:', ach.join(', '));
} catch (e) { log('FAIL:', e.message); await shot('fail'); errors.push(e.message); }
const gameErrors = await page.evaluate(() => window.__game.errors());
errors.push(...gameErrors);
if (errors.length) { console.log('ERRORS:\n' + errors.join('\n')); process.exitCode = 1; } else console.log('OK: no errors');
await browser.close();
