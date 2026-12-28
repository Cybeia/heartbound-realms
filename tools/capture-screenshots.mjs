// Captures the Heartbound Realms screenshots used on this site.
// Usage: node sites/heartboundrealms/tools/capture-screenshots.mjs
// Reads the current build from the games site and writes JPEGs into src/screenshots.

import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const site = path.resolve(here, '..');
const game = path.resolve(site, '..', 'games', 'src', 'games', 'game-73-heartbound-realms', 'play', 'index.html');
const out = path.join(site, 'src', 'screenshots');

if (!fs.existsSync(game)) throw new Error(`missing game: ${game}`);
fs.mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

await page.goto('file:///' + game.replace(/\\/g, '/'));
await page.waitForTimeout(1500);
await page.getByRole('button', { name: /Let's play/ }).click();
await page.waitForTimeout(1200);

// Fold the feedback card so the HUD screenshots show the village.
await page.locator('#hbfGear').click();
await page.locator('#hbfIcon').check();
await page.locator('#hbfFold').click();
await page.waitForTimeout(400);

const shot = (name) => page.screenshot({ path: path.join(out, name), type: 'jpeg', quality: 85 });
await shot('village.jpg');

for (const [key, name] of [['build', 'build'], ['research', 'research'], ['sisters', 'sisters'], ['trips', 'trips']]) {
  await page.locator(`#menubar [data-win="${key}"]`).click();
  await page.waitForTimeout(900);
  await shot(`${name}.jpg`);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
}

// 3D view of the village.
await page.locator('#bView').click();
await page.locator('#bView').click();
await page.waitForTimeout(4200); // let the view toasts fade before the shot
await shot('view-3d.jpg');

await browser.close();
console.log(`captured 6 screenshots -> ${out}`);
if (errors.length) {
  console.error('page errors:', errors);
  process.exit(1);
}
