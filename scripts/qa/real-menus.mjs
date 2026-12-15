import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, expect } from 'playwright/test';

const base = process.env.QA_BASE ?? 'http://127.0.0.1:5177';
const output = process.env.QA_SHOTS ?? '/tmp/marion-real-menus';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(15000);
  const named = text => new RegExp('^' + text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$', 'i');
  const button = name => page.getByRole('button', { name: named(name) });
  const tab = name => page.getByRole('tab', { name: named(name) });
  const shot = name => page.screenshot({ path: join(output, name + '.png') });
  // Observe the projected map tiles to measure the camera's real displacement.
  // This leaves input, collision detection, rendering and game state untouched.
  await page.addInitScript(() => {
    const draw = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (source, ...args) {
      if (this.canvas.getAttribute?.('aria-label') === 'Game view' && args.length === 4 && args[2] > 300 && args[3] === args[2]) {
        const matrix = this.getTransform();
        const tile = args[2] / 16;
        this.canvas.dataset.cameraX = String((this.canvas.width / 2 - matrix.e) / (matrix.a * tile));
      }
      return draw.call(this, source, ...args);
    };
  });
  await page.goto(base + '/?mystery');
  console.log('Title ready');
  const fruits = ['Banana', 'Kiwi', 'Pineapple'];
  for (const [label, view] of [['3D Third Person', '3d'], ['2D Simplified', '2d']]) {
    await page.getByRole('radio', { name: named(label) }).click();
    await button('Customize').click();
    await expect(page.getByText('Wardrobe · All items free')).toBeVisible();
    if (view === '3d') {
      await tab('Hat').click();
      await page.locator('[data-item="propeller"]').click();
      await tab('Berry').click();
    }
    for (const fruit of fruits) {
      const option = page.getByRole('radio', { name: fruit, exact: true });
      await option.click();
      await expect(option).toBeChecked();
      const preview = page.locator('.mmce-canvas');
      await expect.poll(() => preview.evaluate((el, which) => which === '3d' ? !!el.getContext('webgl2') : !!el.getContext('2d'), view)).toBe(true);
      await page.waitForTimeout(400);
      await shot(view + '-' + fruit.toLowerCase());
      console.log(view, fruit);
    }
    if (view === '2d') {
      for (const section of await page.getByRole('tab').allTextContents()) {
        await tab(section).click();
        const panel = page.getByRole('tabpanel');
        await expect(panel).not.toContainText(/\b(?:locked|buy|purchase|price|coins)\b|\d+ seeds/i);
        const items = panel.locator('[data-item]');
        assert(await items.count() > 0, section);
        assert.equal(await panel.locator('[data-item]:disabled').count(), 0);
        // Equip one item from every individual grid, including multi-select emotes.
        for (const grid of await panel.locator('[role="radiogroup"], [role="group"]').all()) {
          const item = grid.locator('[data-item]:not([aria-checked="true"]):not([aria-pressed="true"])').first();
          const id = await item.getAttribute('data-item');
          await item.click();
          const selected = grid.locator('[data-item="' + id + '"]');
          assert(await selected.getAttribute('aria-checked') === 'true' || await selected.getAttribute('aria-pressed') === 'true', section);
        }
      }
    }
    await button('Done').click();
  }
  await button('Quick Play vs Marion Bots').click();
  await button('Edit match settings').click();
  await page.getByRole('button', { name: /^Lights Out/i }).first().click();
  await tab('rules').click();
  for (const [name, values] of [
    ['Murderer weapon', ['throw', 'dual', 'bat', 'melee']],
    ['Sheriff weapon', ['plasma', 'revolver', 'taser']],
    ['Taser effect', ['eliminate', 'stun']],
  ]) {
    const select = page.getByRole('combobox', { name, exact: true });
    for (const value of values) {
      await select.selectOption(value);
      await expect(select).toHaveValue(value);
    }
  }
  await page.getByLabel('Taser effect', { exact: true }).scrollIntoViewIfNeeded();
  await shot('weapon-settings');
  const battery = page.getByLabel('Unlimited flashlight battery', { exact: true });
  await expect(battery).not.toBeChecked();
  await battery.click();
  await expect(battery).toBeChecked();
  await shot('battery-settings');
  await button('Close').click();
  await page.locator('.mm-modal').waitFor({state:'detached'});
  await page.waitForTimeout(450);
  const game = page.getByLabel('Game view', { exact: true });
  const camera = () => game.evaluate(el => Number(el.dataset.cameraX));
  await expect.poll(camera).toBeGreaterThan(5);
  const start = await camera();
  console.log('Lobby start',start);
  await page.keyboard.down('KeyA');
  await expect.poll(camera, { timeout: 20000 }).toBeLessThan(start - 4);
  await expect.poll(camera, { timeout: 20000 }).toBeLessThan(5);
  await page.waitForTimeout(1200);
  const atWall = await camera();
  assert(atWall >= 4 && atWall < 5, 'left wall at tile 4, camera at ' + atWall);
  await page.waitForTimeout(700);
  assert(Math.abs(await camera() - atWall) < 0.1, 'continued movement through the wall');
  await shot('waiting-wall');
  await button('Start match').click();
  await expect(page.locator('.mml-count-num')).toBeVisible();
  await shot('countdown');
  await page.locator('.mmh-role').waitFor({ timeout: 35000 });
  await page.keyboard.up('KeyA');
  await shot('play');
  assert.deepEqual(errors, []);
  console.log('Wardrobe, match options, lobby wall and match start passed. Captures in ' + output);
} finally {
  await browser.close();
}
