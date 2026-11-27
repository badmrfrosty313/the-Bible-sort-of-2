import { chromium } from 'playwright';
const b = await chromium.launch(); const p = await b.newPage();
const fast = process.argv[2] === 'fast';
await p.goto(`http://127.0.0.1:5173/?scene=eden&arg=eden_explore&fresh${fast ? '&fast' : ''}`); await p.waitForTimeout(1500);
const st = () => p.evaluate(() => { const s = window.__game.game.scene; const l = s.dlg.line; return { busy: s.busy, line: !!l, done: l?.done, shown: l?.shown, timer: l?.timer, ov: window.__game.game.overlays.length, ts: window.__game.game.timeScale, txt: l?.glyphs.map((g) => g.ch).join('') }; });
const press = async (a) => { await p.evaluate((x) => window.__game.press(x, true), a); await p.waitForTimeout(60); await p.evaluate((x) => window.__game.press(x, false), a); await p.waitForTimeout(40); };
async function run(id, choices) {
  await p.evaluate((id) => { const s = window.__game.game.scene; const it = s.world.inter.find((i) => i.id === id); const a = it.actor; s.player.x = (a ? a.x : it.x) - 14; s.player.y = (a ? a.y : it.y) + 4; it.run(); }, id);
  for (let i = 0; i < 2000; i++) {
    const s = await st();
    if (!s.busy) return true;
    if (await p.evaluate(() => !!window.__game.game.scene.dlg.choice)) { const c = choices.shift() ?? 0; for (let k = 0; k < c; k++) await press('down'); await press('confirm'); continue; }
    if (s.line && s.done) await press('confirm');
    if (i % 100 === 99) console.log(id, JSON.stringify(s), JSON.stringify(await p.evaluate(() => window.__game.errors().slice(-2))));
    await p.waitForTimeout(50);
  }
  return false;
}
for (const id of ['puddle','tree','sign','apple3','flowers2','cow','turtle','stick','hole','mushrooms','boulder']) console.log(id, await run(id, []));
console.log('rock', await run('rock', [0, 0, 1, 0, 0, 1]));
console.log('after rock', JSON.stringify(await st()));
console.log('lion', await run('lion', []));
console.log(await p.evaluate(() => window.__game.errors()));
await b.close();
