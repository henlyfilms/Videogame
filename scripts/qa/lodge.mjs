import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';

const shots = process.env.SHOTS || '/tmp/lodge-shots';
await mkdir(shots, { recursive: true });
const browser = await chromium.launch({
  headless: true, executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1180, height: 760 } });
  page.setDefaultTimeout(30000);
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') console.error(m.text()); });
  page.on('websocket', ws => { if (new URL(ws.url()).pathname === '/hq-agents') errors.push('Live agent socket opened'); });
  const button = name => page.getByRole('button', { name, exact: true });
  const visible = locator => locator.waitFor({ state: 'visible' });
  const shot = name => page.screenshot({ path: join(shots, name + '.jpg'), type: 'jpeg', quality: 88 });
  await page.goto(new URL('/?sandbox=hq', process.env.BASE || 'http://127.0.0.1:8787').href);
  await visible(button('Summon'));
  await page.waitForTimeout(1800);
  await shot('overview');
  await button('Summon').click();
  if (!process.env.FOCUS) {
  await page.waitForTimeout(1100);
  await shot('entrance');
  await page.waitForTimeout(7000);
  for (const activity of ['Pool table', 'Hot tub', 'Working']) {
    await button(activity).click();
    await page.waitForTimeout(6000);
    await visible(button('Inspect Daniel'));
    await shot(activity.toLowerCase().replaceAll(' ', '-'));
  }
  await page.keyboard.press('v');
  await page.waitForTimeout(1000);
  await shot('player');
  await page.keyboard.press('v');
  await page.waitForTimeout(1000);
  } else await page.waitForTimeout(6500);
  await button('Inspect Daniel').click();
  await visible(page.locator('a[href]').filter({ hasText: /chat/i }).first());
  assert.ok(await page.locator('a[href]').evaluateAll(links => links.some(link => new URL(link.href).host === 'localhost:3000')));
  await page.waitForTimeout(1800);
  await shot('inspector');
  await button('Close panel').click();
  if (!process.env.FOCUS) {
  if (await button('2D').isVisible()) {
    await button('2D').click();
    await visible(button('3D'));
    await visible(page.locator('canvas[aria-label*="Interactive Christmas"]'));
    await page.waitForTimeout(650);
    await shot('floorplan');
    await button('3D').click();
  }
  for (const label of ['All On. Switch to Music Off', 'Music Off. Switch to All Muted', 'All Muted. Switch to All On']) {
    await button('Audio: ' + label).click();
  }
  await visible(button('Audio: All On. Switch to Music Off'));
  await button('Arcade').click();
  const start = page.getByRole('button', { name: /START GAME/ });
  await visible(start);
  await shot('cabinet');
  await start.click();
  await visible(page.locator('.mm-root'));
  await page.waitForTimeout(1500); await shot('arcade-game');
  await button('Expand Fullscreen').click();
  await visible(button('Return to Cabinet'));
  await page.waitForTimeout(700);
  await shot('arcade-fullscreen');
  await button('Return to Cabinet').click();
  await visible(button('Expand Fullscreen'));
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
