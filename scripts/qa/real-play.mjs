import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium, expect } from 'playwright/test';

const output = process.env.QA_OUT || '/tmp/marion-real-play';
const base = process.env.BASE || 'http://127.0.0.1:8875';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});

async function check(view, berry) {
  const page = await browser.newPage({ viewport: { width: 1180, height: 760 } });
  page.setDefaultTimeout(18000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const button = name => page.getByRole('button', { name, exact: true });
  const press = name => button(name).click();
  const shot = name => page.screenshot({ path: output + '/' + view + '-' + name + '.jpg', quality: 78, timeout: 18000 });
  const readout = page.locator('.sandbox-readout');
  const pick = (name, value) => page.locator('.sandbox-panel').getByLabel(name, { exact: true }).selectOption(value);
  const see = text => expect(readout).toContainText(text, { timeout: 15000 });
  try {
    await page.goto(base + '/?mystery');
    await press('Customize');
    const tile = page.locator('[data-item="' + berry + '"]');
    await tile.click();
    await expect(tile).toHaveAttribute('aria-checked', 'true');
    assert.doesNotMatch(await page.locator('#mmw-body').innerText(), /purchase|locked|\d+ seeds/i);
    await shot('wardrobe');
    await press('Back');
    await press('Sandbox Playground');
    await readout.waitFor();
    await pick('View', view);
    await pick('Mode', 'lightsout');
    await button('Light off').waitFor();
    await page.keyboard.press('KeyF');
    await button('Light on').waitFor();
    await shot('dark');
    await page.keyboard.press('KeyF');
    await button('Light off').waitFor();
    await shot('light');
    console.log(view, 'wardrobe, flashlight');
    await page.keyboard.press('Space');
    await see('airborne');
    await see('grounded');
    await press('Go to connector');
    await expect(button('↑ ladder')).toBeEnabled();
    await page.keyboard.press('KeyE');
    await see('floor 1');
    await shot('deck');
    await expect(button('↓ ladder')).toBeEnabled();
    await page.keyboard.press('KeyE');
    await see('floor 0');
    await press('Restart game');
    await readout.waitFor();
    await button('Light off').waitFor();
    for (const gear of ['melee','throw','dual','bat','revolver','plasma','taser']) {
      console.log(view, gear);
      await pick('Weapon', gear);
      await press('Reset dummies');
      await see('Targets down 0');
      const sheriff = ['revolver','plasma','taser'].includes(gear);
      if (sheriff) {
        await press('Shoot');
      } else {
        const action = button(({melee:'Kill',throw:'Throw',dual:'Melee',bat:'Swing'})[gear]);
        await expect(action).toBeEnabled();
        if (gear === 'dual') {
          await expect(page.getByText('Alt / RMB', {exact:true})).toBeVisible();
          await expect(page.getByText('Q / LMB', {exact:true})).toBeVisible();
          await page.keyboard.press('Alt');
          await see('Targets down 1');
          await press('Reset dummies');
          await see('Targets down 0');
        }
        await expect(action).toBeEnabled();
        await page.keyboard.press('KeyQ');
      }
      await see(gear === 'taser' ? 'stunned 1' : 'Targets down 1');
      await shot(gear);
    }
    await press('Go to pedestal');
    await expect(readout).toHaveText(/Emergency [1-9]\d*s/);
    await page.waitForTimeout(320);
    await shot('pedestal');
    await see('Emergency 0s');
    await page.keyboard.press('KeyE');
    for (const n of [3,2,1]) { await see('Emergency in ' + n); if(n===2) await shot('siren'); }
    await expect(page.getByText('Emergency Meeting', {exact:true}).first()).toBeVisible();
    await shot('meeting');
    await press('Exit sandbox');
    await button('Sandbox Playground').waitFor();
    assert.deepEqual(errors, []);
    console.log(view, 'passed');
  } catch (e) {
    console.error(view, (await page.locator('body').innerText()).slice(-2400));
    await shot('failure').catch(()=>{});
    throw e;
  } finally { await page.close(); }
}

try {
  for (const [view, berry] of [['2d','pineapple'],['3d-tp','kiwi'],['3d-fp','banana']]) {
    if (!process.env.ONLY || process.env.ONLY === view) await check(view, berry);
  }
} finally { await browser.close(); }
