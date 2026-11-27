import { chromium } from 'playwright';
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
for (const q of ['?scene=title&fresh', '?scene=eden&arg=eden_explore&fresh', '?scene=coldopen&fresh']) {
  await page.goto('http://127.0.0.1:5173/' + q);
  await page.waitForTimeout(500);
  await page.keyboard.press('KeyX');
  await page.keyboard.down('ArrowRight');
  const r = await page.evaluate(async () => {
    const g = window.__game.game;
    let frames = 0, worst = 0, last = performance.now();
    await new Promise((res) => { const f = (t) => { frames++; worst = Math.max(worst, t - last); last = t; if (frames < 180) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
    return { fps: 0, frames, worstMs: Math.round(worst), audio: g.audio.ctx?.state, song: g.audio.currentSong, scene: g.scene.name };
  });
  await page.keyboard.up('ArrowRight');
  const t0 = Date.now(); await page.evaluate(() => new Promise((r) => { let n = 0; const f = () => (++n < 120 ? requestAnimationFrame(f) : r()); requestAnimationFrame(f); }));
  console.log(q, JSON.stringify(r), 'ms/frame≈', ((Date.now() - t0) / 120).toFixed(1));
}
console.log('errors', errs);
await browser.close();
