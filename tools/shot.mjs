// Usage: node tools/shot.mjs "<query>" out.png [scale] [waitMs]
import { chromium } from 'playwright';
const [q, out, scale = '3', wait = '500'] = process.argv.slice(2);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 480 * +scale, height: 270 * +scale } });
page.on('console', (m) => { if (m.type() === 'error') console.log('console:', m.text()); });
page.on('pageerror', (e) => console.log('pageerror:', e.message));
await page.goto(`http://127.0.0.1:5173/${q}`);
await page.waitForTimeout(+wait);
await page.locator('canvas').screenshot({ path: out });
await browser.close();
