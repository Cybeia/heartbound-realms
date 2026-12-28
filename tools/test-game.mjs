// Acceptance checks for Heartbound Realms v2.4.19 in this repo.
// Usage: node sites/heartboundrealms/tools/test-game.mjs
// Runs the game from the games source in Chromium (Playwright), offline.

import { chromium } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const game = path.resolve(here, '..', '..', 'games', 'src', 'games', 'game-73-heartbound-realms', 'play', 'index.html');
const url = 'file:///' + game.replace(/\\/g, '/');

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? '  ok  ' : '  FAIL'} ${name}${detail ? ` (${detail})` : ''}`);
};

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const errors = [];
const requests = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
page.on('request', (r) => requests.push(r.url()));

await page.goto(url);
await page.waitForTimeout(1500);
check('loads with zero page errors', errors.length === 0, errors.join(' | '));
check('setup screen appears on a fresh profile', await page.locator('#uGo').isVisible());
await page.getByRole('button', { name: /Let's play/ }).click();
await page.waitForTimeout(800);
check('starts at day 1 after Let\'s play', await page.evaluate(() => phase().day === 1));

// Pan and zoom
const box0 = await page.evaluate(() => document.getElementById('map').getAttribute('viewBox'));
await page.mouse.move(700, 500); await page.mouse.down(); await page.mouse.move(820, 560, { steps: 5 }); await page.mouse.up();
await page.waitForTimeout(200);
const box1 = await page.evaluate(() => document.getElementById('map').getAttribute('viewBox'));
check('dragging pans the map', box0 !== box1, `${box0} -> ${box1}`);
await page.keyboard.press('+'); await page.waitForTimeout(200);
const box2 = await page.evaluate(() => document.getElementById('map').getAttribute('viewBox'));
check('keyboard zoom changes the viewBox', box1 !== box2);

// Tile selection via a real pointer click on a building tile
const tile = await page.evaluate(() => {
  const i = st.tiles.findIndex((t) => t.b);
  const [x, y] = XY(i);
  const svg = document.getElementById('map');
  const p = svg.createSVGPoint(); p.x = isoX(x, y); p.y = isoY(x, y);
  const s = p.matrixTransform(svg.getScreenCTM());
  return { i, sx: s.x, sy: s.y };
});
await page.mouse.click(tile.sx, tile.sy); await page.waitForTimeout(300);
check('clicking a tile selects it', (await page.evaluate(() => sel)) === tile.i, `tile ${tile.i}`);

// Build window + place a woodcutter beside a grove
await page.locator('#menubar [data-win="build"]').click(); await page.waitForTimeout(500);
const cardCount = await page.locator('#cards .bcard').count();
check('Build & Bloom renders building cards', cardCount > 0, `${cardCount} cards`);
const card = page.locator('#cards [data-card-type24="woodcutter"], #cards .bcard[data-t="woodcutter"]').first();
await card.click(); await page.waitForTimeout(200);
let spot = null, placed = null, attempt = 0;
// A tile can be visually busy (a walker, an effect), so retry a few different
// grove-adjacent tiles before calling a real placement failure. The building
// tool stays selected between map clicks.
for (; attempt < 3 && placed?.type !== 'woodcutter'; attempt++) {
  spot = await page.evaluate((skip) => {
    const svg = document.getElementById('map');
    const wins = [...document.querySelectorAll('.win:not([hidden]), .panel')]
      .map((w) => w.getBoundingClientRect())
      .filter((r) => r.width > 10 && r.height > 10);
    const covered = (x, y) => wins.some((r) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom);
    let seen = 0;
    for (let gi = 0; gi < st.tiles.length; gi++) {
      if (st.tiles[gi].n !== 'grove') continue;
      for (const i of around(gi)) {
        if (st.tiles[i].b || st.tiles[i].n) continue;
        const [x, y] = XY(i);
        const p = svg.createSVGPoint(); p.x = isoX(x, y); p.y = isoY(x, y);
        const s = p.matrixTransform(svg.getScreenCTM());
        if (covered(s.x, s.y) || s.x < innerWidth * 0.12 || s.x > innerWidth * 0.88 || s.y < innerHeight * 0.15 || s.y > innerHeight * 0.85) continue;
        if (seen++ < skip * 11) continue;
        return { gi, i, sx: s.x, sy: s.y };
      }
    }
    return null;
  }, attempt);
  if (!spot) break;
  // Hide the HUD for the map click so a panel cannot intercept it.
  await page.evaluate(() => document.querySelectorAll('.panel').forEach((p) => { p.style.visibility = 'hidden'; }));
  await page.mouse.click(spot.sx, spot.sy); await page.waitForTimeout(400);
  await page.evaluate(() => document.querySelectorAll('.panel').forEach((p) => { p.style.visibility = ''; }));
  placed = await page.evaluate((i) => ({ type: st.tiles[i].b?.t, mult: st.tiles[i].b ? calc(i).mult : 0, parts: st.tiles[i].b ? calc(i).parts.map((p) => p.label) : [] }), spot.i);
}
check('found an uncovered grove-adjacent tile', !!spot, JSON.stringify(spot));
check('a building can be placed', placed?.type === 'woodcutter', `${placed?.type} after ${attempt} attempt(s)`);
check('placing beside a matching node gives +25%', placed.mult > 1 && placed.parts.length > 0, `x${placed.mult.toFixed(2)} ${placed.parts.join(', ')}`);
await page.keyboard.press('Escape');

// Collecting production
const before = await page.evaluate(() => ({ ...st.res }));
await page.evaluate(() => { setSpeed(3); advance(120); });
await page.evaluate(() => document.querySelectorAll('.panel').forEach((p) => { p.style.visibility = 'hidden'; }));
await page.mouse.click(spot.sx, spot.sy); await page.waitForTimeout(300);
await page.evaluate(() => document.querySelectorAll('.panel').forEach((p) => { p.style.visibility = ''; }));
const after = await page.evaluate(() => ({ ...st.res }));
check('collecting adds resources to the HUD', (after.wood || 0) > (before.wood || 0), `wood ${before.wood} -> ${after.wood}`);
await page.evaluate(() => setSpeed(1));

// Windows
for (const [key, label] of [['research', 'Research'], ['trips', 'Trips & Ribbon Roads'], ['sisters', 'Sisters'], ['journal', 'Journal']]) {
  await page.locator(`#menubar [data-win="${key}"]`).click(); await page.waitForTimeout(350);
  const shown = await page.locator('.win:visible header b').first().innerText().catch(() => '');
  await page.keyboard.press('Escape'); await page.waitForTimeout(250);
  const hidden = await page.locator('.win:visible').count();
  check(`${label} opens and closes`, shown.includes(label.split(' ')[0]) && hidden === 0, shown);
}

// Speed pause / resume
await page.evaluate(() => setSpeed(1));
await page.keyboard.press('p'); await page.waitForTimeout(200);
const paused = await page.evaluate(() => st.opts.speed);
await page.keyboard.press('p'); await page.waitForTimeout(200);
const resumed = await page.evaluate(() => st.opts.speed);
check('P pauses and resumes', paused === 0 && resumed === 1, `${paused} -> ${resumed}`);

// View modes
await page.keyboard.press('v'); await page.waitForTimeout(300);
const view1 = await page.evaluate(() => ({ mode: document.body.dataset.viewMode, saved: UI.view, hud: getComputedStyle(document.getElementById('top')).transform }));
check('V cycles the view and saves it', view1.mode === '2.5d' && view1.saved === '2.5d', JSON.stringify(view1));
check('the HUD stays flat in a tilted view', view1.hud === 'none');
// Pointer accuracy while tilted: the SVG CTM is the same math the game uses.
// HUD panels are hidden for the click so only the map can receive it.
await page.waitForTimeout(700); // let the tilt transition finish
const tiltTile = await page.evaluate(() => {
  const i = st.tiles.findIndex((t) => t.b);
  const [x, y] = XY(i);
  const svg = document.getElementById('map');
  const p = svg.createSVGPoint(); p.x = isoX(x, y); p.y = isoY(x, y);
  const s = p.matrixTransform(svg.getScreenCTM());
  return { i, sx: s.x, sy: s.y };
});
await page.evaluate(() => document.querySelectorAll('.panel').forEach((p) => { p.style.visibility = 'hidden'; }));
await page.mouse.click(tiltTile.sx, tiltTile.sy); await page.waitForTimeout(300);
const tiltSelected = await page.evaluate(() => sel);
await page.evaluate(() => document.querySelectorAll('.panel').forEach((p) => { p.style.visibility = ''; }));
check('a clicked tile still matches the pointer in a tilted view', tiltSelected === tiltTile.i, `tile ${tiltTile.i}, selected ${tiltSelected}`);

// Keyboard shortcut outside a form field
await page.keyboard.press('b'); await page.waitForTimeout(300);
check('B opens Build & Bloom', await page.locator('#w-build').isVisible());
await page.keyboard.press('Escape'); await page.waitForTimeout(200);

// Feedback card + form guard
await page.locator('#hbfFold').click(); await page.waitForTimeout(300);
const preview = await page.locator('#hbfPreview').inputValue().catch(() => '');
check('Feedback & Support previews the exact report', preview.includes('2.4.19'), preview.split('\n')[0]);
const speedBefore = await page.evaluate(() => st.opts.speed);
await page.locator('#hbfNote').focus();
await page.keyboard.press('p'); await page.keyboard.type('b v 1');
await page.waitForTimeout(250);
const guard = await page.evaluate(() => ({ speed: st.opts.speed, build: !document.getElementById('w-build').hidden, note: document.getElementById('hbfNote').value }));
check('typing in the feedback note cannot trigger game shortcuts', guard.speed === speedBefore && !guard.build, `speed ${guard.speed}, build open ${guard.build}, note "${guard.note}"`);
await page.locator('#hbfFold').click();

// Save and reload
const savedCount = await page.evaluate(() => st.tiles.filter((t) => t.b).length);
const key = await page.evaluate(() => localStorage.getItem('unni-heartbound-v2') !== null);
await page.reload(); await page.waitForTimeout(1600);
const reloadedCount = await page.evaluate(() => st.tiles.filter((t) => t.b).length);
const viewAfterReload = await page.evaluate(() => document.body.dataset.viewMode);
check('progress saves and reloads', key && savedCount === reloadedCount && savedCount > 0, `${savedCount} buildings`);
check('the view choice persists after reload', viewAfterReload === '2.5d', viewAfterReload);

// Mobile layout
const mobile = await browser.newPage({ viewport: { width: 390, height: 844 } });
await mobile.goto(url); await mobile.waitForTimeout(1200);
await mobile.getByRole('button', { name: /Let's play/ }).click(); await mobile.waitForTimeout(600);
const mobileInfo = await mobile.evaluate(() => ({
  overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  menubar: !!document.getElementById('menubar')?.offsetParent,
}));
check('mobile: no horizontal page overflow and menu visible', mobileInfo.overflow <= 0 && mobileInfo.menubar, `overflow ${mobileInfo.overflow}px`);
await mobile.close();

const desktopOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
check('desktop 1440x900: no horizontal page overflow', desktopOverflow <= 0, `${desktopOverflow}px`);

const external = [...new Set(requests.filter((u) => !/^(file|data|about|blob):/.test(u)))];
check('works offline: no network requests', external.length === 0, external.slice(0, 3).join(', '));
check('zero page errors across the run', errors.length === 0, errors.slice(0, 3).join(' | '));

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
if (failed.length) process.exit(1);
