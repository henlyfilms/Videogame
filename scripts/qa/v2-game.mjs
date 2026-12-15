import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const base = process.env.BASE || 'http://127.0.0.1:8875';
const output = '/tmp/mv2game';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});

async function check(view, berry, role, mode) {
  const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
  const errors = [];
  console.log('QA',view,role);
  page.setDefaultTimeout(120000);
  page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,400));});
  page.on('pageerror', error => {console.error(error.message);errors.push(error.message);});
  try {
    await page.addInitScript(prefs => localStorage.setItem('marion-mystery:v1', JSON.stringify(prefs)), {
      view, quality: 'low', name: 'Tester', onboarded: true, cosmetics: { berry },
    });
    await page.goto(new URL('/?mystery&debug=1', base).href);
    await page.waitForFunction(() => window.__mm?.store);
    await page.evaluate(options => window.__mm.store.getState().startFreeplay(options), { map: 'manor', mode, role });
    await page.waitForFunction(() => window.__mm.store.getState().snap?.phase === 'play');
    const badge = page.locator('.mmh-role-role').filter({ hasText: new RegExp(role, 'i') });
    await badge.waitFor(); console.log('playing');
    await page.waitForFunction(view => {
      const renderer = window.__mm.view;
      return view === '2d' ? !!renderer?.r : renderer?.renderer?.isWebGLRenderer && renderer.mode === view.slice(3);
    }, view);
    if (mode === 'lightsout') {
      await page.evaluate(() => {
        const unsubscribe = window.__mm.store.subscribe(({ snap }) => {
          if (snap?.you.z > 0) {
            window.jumpObserved = true;
            unsubscribe();
          }
        });
      });
      console.log('renderer ready'); await page.keyboard.press('Space');
      await page.waitForFunction(() => window.jumpObserved);
      for (const expected of [false, true]) {
        await page.waitForFunction(expected => window.__mm.store.getState().snap.you.flashlightOn !== expected, expected);
        await page.keyboard.press('KeyF');
        await page.waitForFunction(expected => window.__mm.store.getState().snap.you.flashlightOn === expected, expected);
      }
    }
    console.log('capturing'); await page.screenshot({ path: output + '/' + [mode, role, view, berry].join('-') + '.jpg', quality: 70 });
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

try {
  for (const [view, berry] of [['3d-fp', 'banana'], ['3d-tp', 'kiwi'], ['2d', 'pineapple']]) {
    if(!process.env.ONLY||process.env.ONLY===view) await check(view, berry, 'crewmate', 'lightsout');
  }
  if(!process.env.ONLY)for (const role of ['murderer', 'sheriff']) await check('2d', 'kiwi', role, 'classic');
} finally {
  await browser.close();
}
