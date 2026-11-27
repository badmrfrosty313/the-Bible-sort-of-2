import { chromium } from 'playwright';
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage();
for (const q of ['?scene=title&fresh', '?scene=eden&arg=eden_explore&fresh', '?scene=eden&arg=eden_naming&fresh', '?scene=eden&arg=leaves&fresh', '?scene=epilogue&fresh']) {
  await page.goto('http://127.0.0.1:5173/' + q);
  await page.waitForTimeout(300);
  await page.keyboard.press('KeyX');
  const r = await page.evaluate(async () => {
    const a = window.__game.game.audio;
    const an = a.ctx.createAnalyser(); an.fftSize = 2048; a.master.connect(an);
    const buf = new Float32Array(2048);
    let peak = 0, sum = 0, n = 0;
    for (let i = 0; i < 40; i++) { await new Promise((r) => setTimeout(r, 100)); an.getFloatTimeDomainData(buf); for (const v of buf) { peak = Math.max(peak, Math.abs(v)); sum += v * v; n++; } }
    return { song: a.currentSong, peak: +peak.toFixed(3), rms: +Math.sqrt(sum / n).toFixed(4) };
  });
  console.log(q, JSON.stringify(r));
}
await browser.close();
