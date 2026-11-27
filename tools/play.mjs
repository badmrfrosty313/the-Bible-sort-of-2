// Scripted playtest driver: node tools/play.mjs <url-query> <outprefix> <script.json>
// script: [{wait:ms} | {press:'confirm', hold:ms} | {shot:'name'} | {eval:'js'}]
import { chromium } from 'playwright';
import fs from 'fs';
const [q, prefix, scriptFile] = process.argv.slice(2);
const steps = JSON.parse(fs.readFileSync(scriptFile, 'utf8'));
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
page.on('pageerror', (e) => console.log('pageerror:', e.message));
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('console:', m.text()); });
await page.goto(`http://127.0.0.1:5173/${q}`);
await page.waitForTimeout(300);
for (const s of steps) {
  if (s.wait) await page.waitForTimeout(s.wait);
  if (s.press) { await page.evaluate(([a]) => window.__game.press(a, true), [s.press]); await page.waitForTimeout(s.hold ?? 60); await page.evaluate(([a]) => window.__game.press(a, false), [s.press]); await page.waitForTimeout(40); }
  if (s.hold) { if (s.down) await page.evaluate(([a]) => window.__game.press(a, true), [s.down]); }
  if (s.up) await page.evaluate(([a]) => window.__game.press(a, false), [s.up]);
  if (s.key) await page.keyboard.press(s.key);
  if (s.eval) console.log('eval:', JSON.stringify(await page.evaluate(s.eval)));
  if (s.shot) await page.locator('canvas').screenshot({ path: `${prefix}${s.shot}.png` });
}
const errs = await page.evaluate(() => window.__game?.errors?.() ?? []);
if (errs.length) console.log('GAME ERRORS:', errs.join('\n'));
console.log('scene:', await page.evaluate(() => window.__game?.scene?.()));
await browser.close();
