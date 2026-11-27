// Frame-exact recorder: captures the game canvas at native 480x270 every other frame
// while a script of inputs plays, then encodes a crisp (nearest-neighbour) GIF and/or MP4.
// Usage: node tools/record.mjs <query> <out-basename> <seconds> '<json steps>' [--mp4] [--scale=2]
//   steps: [{ "at": seconds, "press": "right", "hold": ms } | { "at": s, "eval": "js" }]
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

const [query, outBase, secs, stepsJson = '[]', ...flags] = process.argv.slice(2);
const mp4 = flags.includes('--mp4');
const gif = !flags.includes('--nogif');
const scale = Number((flags.find((f) => f.startsWith('--scale=')) ?? '--scale=2').split('=')[1]);
const steps = JSON.parse(stepsJson);
const base = process.env.BASE || 'http://127.0.0.1:5173/';
const tmp = fs.mkdtempSync('/tmp/claude-0/rec-');

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.goto(base + query);
await page.waitForFunction(() => window.__game?.game.scene);
await page.evaluate(() => {
  window.__frames = [];
  const c = document.getElementById('screen');
  let n = 0;
  const grab = () => { if (window.__rec && n++ % 2 === 0) window.__frames.push(c.toDataURL('image/png')); requestAnimationFrame(grab); };
  requestAnimationFrame(grab);
});
await page.evaluate(() => (window.__rec = true));
const t0 = Date.now();
const pending = [...steps].sort((a, b) => a.at - b.at);
while (Date.now() - t0 < Number(secs) * 1000) {
  const t = (Date.now() - t0) / 1000;
  while (pending.length && pending[0].at <= t) {
    const s = pending.shift();
    if (s.press) { await page.evaluate((a) => window.__game.press(a, true), s.press); setTimeout(() => page.evaluate((a) => window.__game.press(a, false), s.press).catch(() => {}), s.hold ?? 60); }
    if (s.eval) await page.evaluate(s.eval);
  }
  await page.waitForTimeout(20);
}
await page.evaluate(() => (window.__rec = false));
const frames = await page.evaluate(() => window.__frames);
frames.forEach((d, i) => fs.writeFileSync(path.join(tmp, `f${String(i).padStart(5, '0')}.png`), Buffer.from(d.split(',')[1], 'base64')));
await browser.close();
const fps = Math.round(frames.length / Number(secs));
const W = 480 * scale;
if (gif) execSync(`ffmpeg -y -loglevel error -framerate ${fps} -i ${tmp}/f%05d.png -vf "scale=${W}:-1:flags=neighbor,split[a][b];[a]palettegen=max_colors=160:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle" ${outBase}.gif`);
if (mp4) execSync(`ffmpeg -y -loglevel error -framerate ${fps} -i ${tmp}/f%05d.png -vf "scale=${W}:-1:flags=neighbor,format=yuv420p" -c:v libx264 -crf 18 -preset slow -movflags +faststart ${outBase}.mp4`);
fs.rmSync(tmp, { recursive: true, force: true });
const sz = (f) => (fs.existsSync(f) ? (fs.statSync(f).size / 1e6).toFixed(2) + 'MB' : '-');
console.log(`${outBase}: ${frames.length} frames @${fps}fps gif ${sz(outBase + '.gif')} mp4 ${sz(outBase + '.mp4')}`);
