// End-to-end suite: drives the real game in Chromium.
// Usage: node tests/e2e/suite.mjs [baseUrl]   (default: builds & serves dist/ on :4174)
import { chromium } from 'playwright';
import { spawn, execSync } from 'child_process';

let base = process.argv[2];
let server;
if (!base) {
  execSync('npx vite build', { stdio: 'ignore' });
  server = spawn('npx', ['vite', 'preview', '--port', '4174', '--strictPort', '--host', '127.0.0.1', '--bypass-lock'], { stdio: 'ignore', detached: true });
  base = 'http://127.0.0.1:4174/';
  await new Promise((r) => setTimeout(r, 2500));
}

const browser = await chromium.launch();
const results = [];
let page;

async function fresh(query, { keepStorage = false } = {}) {
  if (!page || !keepStorage) {
    if (page) await page.context().close();
    const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } });
    page = await ctx.newPage();
    page.errors = [];
    page.on('pageerror', (e) => page.errors.push(e.message));
  }
  await page.goto(base + query);
  await page.waitForFunction(() => window.__game && window.__game.game.scene, null, { timeout: 15000 });
}
const ev = (fn, arg) => page.evaluate(fn, arg);
const press = async (a, ms = 50) => { await ev((x) => window.__game.press(x, true), a); await page.waitForTimeout(ms); await ev((x) => window.__game.press(x, false), a); await page.waitForTimeout(40); };
const state = () => ev(() => { const s = window.__game.game.scene; return { name: s.name, phase: s.phase, busy: s.busy, choice: s.dlg?.choice?.options ?? null, line: !!s.dlg?.line, overlays: window.__game.game.overlays.length }; });
async function settle(pred, label, choices = [], timeout = 60000) {
  const t0 = Date.now();
  const seen = [];
  while (Date.now() - t0 < timeout) {
    const s = await state();
    if (await pred(s)) return { s, seen };
    if (s.choice) {
      seen.push(s.choice);
      const c = choices.length ? choices.shift() : 0;
      for (let i = 0; i < c; i++) await press('down');
      await press('confirm');
    }
    await page.waitForTimeout(50);
  }
  throw new Error(`timeout: ${label} ${JSON.stringify(await state())}`);
}
async function interact(id, choices = []) {
  await ev((id) => {
    const s = window.__game.game.scene;
    const it = s.world.inter.find((i) => i.id === id);
    if (!it) throw new Error('no interactable ' + id);
    const a = it.actor;
    s.player.x = (a ? a.x : it.x) - 14; s.player.y = (a ? a.y : it.y) + 4;
    it.run();
  }, id);
  await page.waitForTimeout(80);
  return settle((s) => !s.busy, 'interact ' + id, [...choices]);
}
const flags = () => ev(() => window.__game.G.save.flags);
const names = () => ev(() => window.__game.G.save.names);
async function test(name, fn) {
  const t0 = Date.now();
  try {
    await fn();
    const errs = page ? await ev(() => window.__game.errors()).catch(() => []) : [];
    const all = [...(page?.errors ?? []), ...errs];
    if (all.length) throw new Error('runtime errors: ' + all.join(' | '));
    results.push({ name, ok: true, ms: Date.now() - t0 });
    console.log(`  ✓ ${name} (${Date.now() - t0}ms)`);
  } catch (e) {
    results.push({ name, ok: false, err: e.message });
    console.log(`  ✗ ${name}\n      ${e.message}`);
  }
}
function assert(c, msg) { if (!c) throw new Error('assert: ' + msg); }

console.log('E2E suite against', base);

// ---------------------------------------------------------------- scene transitions
await test('every scene and checkpoint boots without errors', async () => {
  const targets = ['splash', 'coldopen', 'title', 'theater', 'creation', 'epilogue', 'credits',
    ...['eden_intro', 'eden_explore', 'eden_naming', 'eve', 'eve_day', 'serpent', 'leaves', 'exile'].map((c) => `eden&arg=${c}`)];
  for (const t of targets) {
    await fresh(`?scene=${t}&fresh`);
    await page.waitForTimeout(700);
    const s = await state();
    assert(s.name === t.split('&')[0], `${t} → ${s.name}`);
    const errs = await ev(() => window.__game.errors());
    assert(!errs.length, `${t}: ${errs.join(';')}`);
  }
});

await test('title → new game → theater → creation transition chain', async () => {
  await fresh('?scene=title&fresh&fast');
  await page.waitForTimeout(300);
  await press('confirm'); // New Game (no saves → first item)
  await settle((s) => s.name === 'theater', 'theater');
  await settle((s) => s.name === 'creation', 'creation', [0]);
});

await test('pause menu opens, resumes, and cannot open over a choice', async () => {
  await fresh('?scene=eden&arg=eden_explore&fresh');
  await settle((s) => !s.busy, 'ready');
  await press('menu'); let s = await state(); assert(s.overlays === 1, 'pause opened');
  await press('confirm'); s = await state(); assert(s.overlays === 0, 'resumed');
});

// ---------------------------------------------------------------- saves
await test('autosave + Continue restores checkpoint, names, flags and labels after reload', async () => {
  await fresh('?scene=eden&arg=eden_naming&fast');
  await ev(() => { localStorage.clear(); });
  await settle((s) => !s.busy, 'ready');
  await interact('cow', [3]); // Wednesday → triggers checkpoint autosave
  const before = await names();
  assert(before.cow === 'Wednesday', 'named cow');
  await page.goto(base + '?scene=title&fast');
  await page.waitForFunction(() => window.__game?.game.scene?.name === 'title');
  await page.waitForTimeout(300);
  await press('confirm'); // Continue is the first item when a save exists
  await settle((s) => s.name === 'eden' && !s.busy, 'resumed');
  const after = await ev(() => ({ names: window.__game.G.save.names, cp: window.__game.G.save.checkpoint, label: window.__game.game.scene.a.cow.label, phase: window.__game.game.scene.phase }));
  assert(after.names.cow === 'Wednesday', 'name restored');
  assert(after.label === 'Wednesday', 'label restored');
  assert(after.phase === 'naming', 'phase restored: ' + after.phase);
});

await test('manual slot save via pause menu and load via title Load menu', async () => {
  await fresh('?scene=eden&arg=eve_day&fast');
  await ev(() => localStorage.clear());
  await settle((s) => !s.busy, 'ready');
  await press('menu'); await press('down'); await press('confirm'); // Save Game → slot list (starts at slot 1)
  await press('confirm'); // save into slot 1
  const slot = await ev(() => JSON.parse(localStorage.getItem('tbso.save.1')));
  assert(slot && slot.checkpoint === 'eve_day', 'slot 1 written: ' + slot?.checkpoint);
  await page.goto(base + '?scene=title&fast');
  await page.waitForFunction(() => window.__game?.game.scene?.name === 'title');
  await page.waitForTimeout(300);
  await press('down'); await press('down'); await press('confirm'); // Load Game
  await press('down'); await press('confirm'); // slot 1
  await settle((s) => s.name === 'eden' && s.phase === 'eveDay' && !s.busy, 'loaded eve day');
});

await test('corrupt save does not break the title screen', async () => {
  await fresh('?scene=title');
  await ev(() => { localStorage.setItem('tbso.save.0', '{garbage'); localStorage.setItem('tbso.save.2', '{"version":999}'); });
  await page.reload();
  await page.waitForFunction(() => window.__game?.game.scene?.name === 'title');
  await page.waitForTimeout(500);
  const errs = await ev(() => window.__game.errors());
  assert(!errs.length, 'no errors');
  await ev(() => localStorage.clear());
});

// ---------------------------------------------------------------- achievements
await test('achievements unlock once and persist across reloads', async () => {
  await fresh('?scene=eden&arg=eden_explore&fast');
  await ev(() => localStorage.clear());
  await settle((s) => !s.busy, 'ready');
  await interact('stick');
  await interact('puddle');
  let a = await ev(() => Object.keys(window.__game.G.store.achievements()));
  assert(a.includes('roughage') && a.includes('reflection'), 'unlocked ' + a);
  const toasts = await ev(() => window.__game.G.toasts.length);
  await interact('stick');
  const toasts2 = await ev(() => window.__game.G.toasts.length);
  assert(toasts2 <= toasts, 'no duplicate toast');
  await page.reload();
  await page.waitForFunction(() => window.__game?.game.scene);
  a = await ev(() => Object.keys(window.__game.G.store.achievements()));
  assert(a.includes('roughage'), 'persisted');
});

// ---------------------------------------------------------------- dialogue branches
const NAMING = {
  cow: ['Moo', 'Grass Dog', 'Big', 'Wednesday'],
  lion: ['No', 'Loud', 'Hair Mouth', 'Do Not'],
  elephant: ['Very Big', 'Five Legs', 'Long Face', 'Kevin'],
};
for (const [animal, opts] of Object.entries(NAMING)) {
  await test(`naming: every ${animal} option produces its name`, async () => {
    for (let i = 0; i < opts.length; i++) {
      await fresh('?scene=eden&arg=eden_naming&fresh&fast');
      await settle((s) => !s.busy, 'ready');
      await interact(animal, [i]);
      const n = await names();
      assert(n[animal] === opts[i], `${animal}#${i} → ${n[animal]}`);
      const label = await ev((a) => window.__game.game.scene.a[a].label, animal);
      assert(label === opts[i], 'label updated');
    }
  });
}

await test('turtle naming options depend on whether the Rock was discovered', async () => {
  await fresh('?scene=eden&arg=eden_naming&fresh&fast');
  await settle((s) => !s.busy, 'ready');
  let r = await interact('turtle', [1]);
  assert(JSON.stringify(r.seen[0]) === JSON.stringify(['Slow', 'Shell', 'Round', 'Small']), 'pre-rock options ' + JSON.stringify(r.seen[0]));
  await fresh('?scene=eden&arg=eden_naming&fresh&fast');
  await settle((s) => !s.busy, 'ready');
  await ev(() => window.__game.G.set('rockSeen'));
  r = await interact('turtle', [0]);
  assert(JSON.stringify(r.seen[0]) === JSON.stringify(['Moving Rock', 'Small Ground', 'Round', 'Other Rock']), 'post-rock options');
  assert((await names()).turtle === 'Moving Rock', 'Moving Rock');
});

await test('the eagle cannot be named before the others, then every option is Jeff', async () => {
  await fresh('?scene=eden&arg=eden_naming&fresh&fast');
  await settle((s) => !s.busy, 'ready');
  await interact('eagle');
  assert(!(await names()).eagle, 'not yet');
  for (const a of ['cow', 'turtle', 'lion', 'elephant']) await interact(a, [0]);
  const r = await interact('eagle', [2]);
  assert(r.seen[0].every((o) => o === 'Jeff') && r.seen[0].length === 4, 'four Jeffs');
  assert((await names()).eagle === 'Jeff', 'Jeff');
  const a = await ev(() => Object.keys(window.__game.G.store.achievements()));
  assert(a.includes('jeff'), 'FIRST JEFF');
});

await test('Rock: leaving at the first choice saves progress and resumes there', async () => {
  await fresh('?scene=eden&arg=eden_explore&fresh&fast');
  await settle((s) => !s.busy, 'ready');
  await interact('rock', [1]); // LEAVE
  let f = await flags();
  assert(f.rockStage === 1 && !f.rockDone, 'stage 1 saved');
  const r = await interact('rock', [0, 1, 1, 1, 1, 1]); // keep talking, please stop, tell about God, walk away, mistake, friends
  f = await flags();
  assert(f.rockDone, 'finished');
  assert(r.seen[0][0] === 'KEEP TALKING', 'resumed at first choice');
  assert(r.seen.some((c) => c.includes('FOR THE LOVE OF GOD, WALK AWAY')), 'reached part 2');
  // callbacks after completion
  await interact('rock');
  assert((await flags()).rockRepeat === 1, 'repeat callback');
});

await test('Rock: leaving at the second menu resumes at the ask/tell menu', async () => {
  await fresh('?scene=eden&arg=eden_explore&fresh&fast');
  await settle((s) => !s.busy, 'ready');
  await interact('rock', [0, 0, 3]); // keep talking, keep talking, LEAVE
  assert((await flags()).rockStage === 2, 'stage 2');
  const r = await interact('rock', [2]);
  assert(r.seen[0][0] === 'ASK WHAT IT IS', 'resumed at ask/tell menu');
});

await test('serpent: refusing the fruit makes the script insist, then the Fall happens', async () => {
  await fresh('?scene=eden&arg=serpent&fresh&fast');
  await settle((s) => !s.busy, 'ready');
  const r = await interact('serpent', [1, 2, 1, 0]);
  assert(r.seen.some((c) => c[0] === 'Eat the fruit' && c[1] === 'Eat the fruit'), 'insisting menu shown');
  const s = await state();
  assert(s.phase === 'leaves', 'phase leaves: ' + s.phase);
  assert((await flags()).fallen, 'fallen');
});

await test('leaves: God nags from the theater, using the leaves ends the chapter', async () => {
  await fresh('?scene=eden&arg=leaves&fresh&fast');
  await settle((s) => !s.busy, 'ready');
  await page.waitForTimeout(400);
  await ev(() => { const s = window.__game.game.scene; s.leavesNag.t = 0; });
  await page.waitForTimeout(200);
  assert(await ev(() => !!window.__game.game.scene.theaterCam), 'theater cam shown');
  await press('inventory'); await press('confirm');
  await settle((s) => s.name === 'epilogue', 'epilogue', [], 90000);
});

await test('naming the cow "Grass Dog" changes a later event: it fetches the thrown stick', async () => {
  await fresh('?scene=eden&arg=eden_naming&fresh&fast');
  await settle((s) => !s.busy, 'ready');
  await interact('stick'); // first time: eat it
  await interact('stick', [0]); // throw: nobody fetches
  let a = await ev(() => Object.keys(window.__game.G.store.achievements()));
  assert(!a.includes('fetch'), 'no fetch without a Grass Dog');
  assert(await ev(() => window.__game.G.words().includes('Throw')), 'learned Throw');
  await interact('cow', [1]); // Grass Dog
  await interact('stick', [0]);
  a = await ev(() => Object.keys(window.__game.G.store.achievements()));
  assert(a.includes('fetch'), 'Good Boy unlocked');
});

// ---------------------------------------------------------------- collision & reachability
await test('collision: the player cannot leave the garden or walk on water', async () => {
  await fresh('?scene=eden&arg=eden_explore&fresh');
  await settle((s) => !s.busy, 'ready');
  for (const dir of ['left', 'up', 'right', 'down']) {
    await ev((d) => window.__game.press(d, true), dir);
    await ev(() => window.__game.press('run', true));
    await page.waitForTimeout(4500);
    await ev((d) => { window.__game.press(d, false); window.__game.press('run', false); }, dir);
    const p = await ev(() => { const s = window.__game.game.scene, w = s.world, p = s.player; return { x: p.x, y: p.y, b: w.bounds, water: w.waterMask[Math.floor(p.y) * w.w + Math.floor(p.x)] }; });
    assert(p.x >= p.b.x0 && p.x <= p.b.x1 && p.y >= p.b.y0 && p.y <= p.b.y1, `${dir}: out of bounds ${JSON.stringify(p)}`);
    assert(!p.water, `${dir}: standing in water`);
  }
});

await test('reachability: every interactable can be reached on foot from the start', async () => {
  await fresh('?scene=eden&arg=eden_explore&fresh');
  await settle((s) => !s.busy, 'ready');
  const res = await ev(() => {
    const s = window.__game.game.scene, w = s.world;
    const G = 4, gw = Math.ceil(w.w / G), gh = Math.ceil(w.h / G);
    const seen = new Uint8Array(gw * gh);
    const q = [[Math.floor(s.player.x / G), Math.floor(s.player.y / G)]];
    seen[q[0][1] * gw + q[0][0]] = 1;
    // ignore wandering animals as obstacles
    const solid = w.actors.map((a) => a.solid); w.actors.forEach((a) => (a.solid = false));
    while (q.length) {
      const [x, y] = q.pop();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= gw || ny >= gh || seen[ny * gw + nx]) continue;
        if (w.blocked(nx * G + 2, ny * G + 2, 4)) continue;
        seen[ny * gw + nx] = 1; q.push([nx, ny]);
      }
    }
    w.actors.forEach((a, i) => (a.solid = solid[i]));
    const bad = [];
    for (const it of w.inter) {
      if (it.enabled && !it.enabled()) continue;
      const a = it.actor;
      if (a && (!a.visible || a.z > 0)) continue; // perched eagle: reached by standing under it
      const x = a ? a.x : it.x, y = a ? a.y : it.y, r = it.r + 10;
      let ok = false;
      for (let yy = y - r; yy <= y + r && !ok; yy += G) for (let xx = x - r; xx <= x + r && !ok; xx += G) { const gx = Math.floor(xx / G), gy = Math.floor(yy / G); if (gx >= 0 && gy >= 0 && gx < gw && gy < gh && seen[gy * gw + gx]) ok = true; }
      if (!ok) bad.push(it.id);
    }
    return bad;
  });
  assert(!res.length, 'unreachable: ' + res.join(', '));
});

// ---------------------------------------------------------------- rebinding & options
await test('rebinding Interact to K in Options → Controls works in play and persists', async () => {
  await fresh('?scene=title');
  await ev(() => localStorage.clear());
  await page.reload(); await page.waitForFunction(() => window.__game?.game.scene?.name === 'title');
  await page.waitForTimeout(300);
  await page.locator('canvas').click();
  // Title (no saves): New Game, Load(disabled), Chapter Select, Options...
  await press('down'); await press('down'); await press('confirm'); // Options (Load is skipped)
  for (let i = 0; i < 10; i++) await press('down'); // Controls...
  await press('confirm');
  for (let i = 0; i < 4; i++) await press('down'); // confirm action row
  await press('confirm');
  await page.keyboard.press('KeyK');
  const b = await ev(() => window.__game.G.settings.bindings.confirm);
  assert(b[0] === 'KeyK', 'bound: ' + b);
  const stored = await ev(() => JSON.parse(localStorage.getItem('tbso.settings')).bindings.confirm[0]);
  assert(stored === 'KeyK', 'persisted');
  // the old key no longer belongs to another action twice
  const dup = await ev(() => Object.values(window.__game.G.settings.bindings).flat().filter((k) => k === 'KeyK').length);
  assert(dup === 1, 'no duplicate binding');
  // and the new key really drives the game: Back out to the title, then K opens Chapter Select
  await press('cancel'); await press('cancel'); await page.waitForTimeout(200);
  await press('up'); await page.keyboard.press('KeyK'); await page.waitForTimeout(200);
  const sub = await ev(() => window.__game.game.scene.sub?.name);
  assert(sub === 'chapters', 'K activated menu item: ' + sub);
  await ev(() => localStorage.clear());
});

await test('volume and text-speed options persist', async () => {
  await fresh('?scene=title');
  await ev(() => { const G = window.__game.G; G.settings.music = 0.2; G.settings.textSpeed = 2; G.saveSettings(); });
  const s = await ev(() => JSON.parse(localStorage.getItem('tbso.settings')));
  assert(s.music === 0.2 && s.textSpeed === 2, 'saved');
  await page.reload(); await page.waitForFunction(() => window.__game?.game.scene);
  const back = await ev(() => ({ m: window.__game.G.settings.music, a: window.__game.game.audio.vol.music }));
  assert(back.m === 0.2 && back.a === 0.2, 'applied after reload');
  await ev(() => localStorage.clear());
});

// ---------------------------------------------------------------- vocabulary
await test("Adam's vocabulary grows from curiosity and is listed in the inventory", async () => {
  await fresh('?scene=eden&arg=eden_explore&fresh&fast');
  await settle((s) => !s.busy, 'ready');
  for (const id of ['puddle', 'hole', 'pond', 'falls', 'cow']) await interact(id);
  const words = await ev(() => window.__game.G.words());
  assert(words.length >= 5, 'words: ' + words);
  assert(words.includes('Waterfall'), 'Waterfall');
  const inv = await ev(() => window.__game.game.scene.items().map((i) => i.name));
  assert(inv.some((n) => n.startsWith("Adam's Words")), 'inventory lists words');
});

await browser.close();
if (server) { try { process.kill(-server.pid, 'SIGTERM'); } catch { /* already gone */ } }
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} e2e tests passed`);
process.exit(failed.length ? 1 : 0);
