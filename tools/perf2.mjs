// Measures CPU ms per frame (update + render) and scene build time.
import { chromium } from 'playwright';
const base = process.argv[2] || 'http://127.0.0.1:5173/';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
for (const q of ['scene=title', 'scene=coldopen', 'scene=theater', 'scene=creation', 'scene=eden&arg=eden_explore', 'scene=eden&arg=leaves', 'scene=credits']) {
  const t0 = Date.now();
  await page.goto(`${base}?${q}&fresh`);
  await page.waitForFunction(() => window.__game?.game.scene);
  const boot = Date.now() - t0;
  const r = await page.evaluate(async () => {
    const g = window.__game.game;
    const st = [], rt = [];
    const os = g.step.bind(g), or = g.render.bind(g);
    g.step = (dt) => { const a = performance.now(); os(dt); st.push(performance.now() - a); };
    g.render = () => { const a = performance.now(); or(); rt.push(performance.now() - a); };
    // walk around if there is a player
    window.__game.press('right', true); window.__game.press('run', true);
    await new Promise((res) => setTimeout(res, 3000));
    window.__game.press('right', false); window.__game.press('run', false);
    const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length, p95 = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length * 0.95)];
    return { update: +avg(st).toFixed(2), update95: +p95(st).toFixed(2), render: +avg(rt).toFixed(2), render95: +p95(rt).toFixed(2), frames: rt.length, heapMB: Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1e6) };
  });
  console.log(q.padEnd(28), 'boot', boot + 'ms', JSON.stringify(r));
}
await browser.close();
