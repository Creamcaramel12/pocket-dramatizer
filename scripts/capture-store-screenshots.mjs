/**
 * Capture the two phone screenshots for the Play Store listing from the
 * exported web build. Start a static server on the built dist/ folder first:
 *
 *   npx expo export --platform web --output-dir dist
 *   python3 -m http.server 3000 --bind 127.0.0.1 --directory dist &
 *   node scripts/capture-store-screenshots.mjs
 *
 * Requires Playwright and its Chromium browser:
 *   npm install
 *   npx playwright install chromium
 */

import { mkdir } from 'node:fs/promises';
import path from 'node:path';

import { chromium } from 'playwright';

const baseUrl = process.env.APP_URL ?? 'http://127.0.0.1:3000/';
const outDir = path.join(process.cwd(), 'store', 'screenshots');

await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({ args: ['--no-sandbox'] });
const page = await browser.newPage({
  viewport: { width: 540, height: 960 },
  deviceScaleFactor: 2,
});

await page.goto(baseUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForFunction(() => document.body.innerText.includes('DRAMATIZER'), null, {
  timeout: 60000,
});
await page.waitForTimeout(1200);

// The page uses an inner scroll view. Setting scrollTop directly works in
// headless Chromium, where a mouse wheel scroll would ask for a hit target.
async function scrollToList(offset) {
  await page.evaluate((top) => {
    const scroller = Array.from(document.querySelectorAll('div')).find(
      (element) =>
        element.scrollHeight > element.clientHeight + 400 &&
        getComputedStyle(element).overflowY === 'auto',
    );
    if (scroller) scroller.scrollTop = top;
  }, offset);
}

async function tapCue(id) {
  await page.locator(`[data-testid="cue-${id}"]`).evaluate((element) => element.click());
}

// Screenshot 1: the main stage with the Orchestral Hit cue showing.
await tapCue('orchestra');
await page.waitForTimeout(1100);
await scrollToList(0);
await page.waitForTimeout(300);
await page.screenshot({ path: path.join(outDir, '01-main.png') });

// Screenshot 2: the cue sheet with Glass Shatter showing as playing.
await tapCue('glass');
await page.waitForTimeout(1100);
await scrollToList(640);
await page.waitForTimeout(500);
await page.screenshot({ path: path.join(outDir, '02-cue-sheet.png') });

await browser.close();
console.log(`Saved screenshots to ${outDir}`);
