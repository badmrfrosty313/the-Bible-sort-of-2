// Renders the app icon (God + mug portrait) at 256x256 using the game's own art.
import { chromium } from 'playwright';
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto('http://127.0.0.1:5173/?gallery=icon');
await page.waitForFunction(() => window.__icon);
const data = await page.evaluate(() => window.__icon);
(await import('fs')).writeFileSync('build/icon.png', Buffer.from(data.split(',')[1], 'base64'));
await browser.close();
