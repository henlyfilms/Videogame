// Launch the actual packaged binary. Never log renderer text or take a screenshot of private desks.
import { _electron as electron, expect } from 'playwright/test';
import { resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { mkdtemp } from 'node:fs/promises';
const executablePath = process.env.MARION_BIN || resolve('desktop/release/mac-arm64/Marion HQ.app/Contents/MacOS/Marion HQ');
const args = process.env.CHECK_INSTALLED ? [] : ['--user-data-dir='+await mkdtemp(tmpdir()+'/mhq-check-')];
const app = await electron.launch({executablePath,args,timeout:45000});
try {
  const p = await app.firstWindow();
  const errorTypes = [];
  p.on('pageerror',e=>errorTypes.push(e.name));
  await p.locator('.lodge-bar').waitFor();
  console.log('App loaded', new URL(p.url()).protocol);
  await p.locator('[data-signal="on"]').waitFor({timeout:35000});
  console.log('Live watcher connected');
  await p.locator('.lodge-update-toggle').click();
  await p.evaluate(()=>window.marionDesktop.checkForUpdates());
  const {shellVersion,bundle,lastCheck} = await p.evaluate(()=>window.marionDesktop.getInfo());
  console.log({shellVersion,source:bundle.source,build:bundle.build,commit:bundle.commit,latest:lastCheck.latest?.build,available:lastCheck.available});
  if (process.env.CHECK_INSTALLED) {
    expect(bundle.build).toBe(Number(process.env.CHECK_INSTALLED));
    expect(lastCheck.latest.build).toBe(bundle.build);
    await expect(p.locator('.lodge-update [role="status"]')).toHaveText("You're up to date.");
  }
  await p.getByRole('button',{name:'Close',exact:true}).click();
  const documentId = await p.evaluate(()=>performance.timeOrigin);
  const click=name=>p.getByRole('button',{name,exact:true}).click();
  await click('HQ Sandbox');
  await click('Leave sandbox');
  await p.locator('[data-signal="on"]').waitFor();
  await p.getByRole('button',{name:'Game library',exact:true}).click();
  await p.getByRole('button',{name:/START GAME/}).click();
  await click('Sandbox Playground');
  await p.locator('.cab-crt .sandbox-panel').waitFor();
  await click('Exit sandbox');
  await click('Expand Fullscreen');
  await click('Return to Cabinet');
  expect(await p.evaluate(()=>performance.timeOrigin)).toBe(documentId);
  console.log('Both Electron sandboxes and cabinet transitions passed');
  await p.getByRole('button',{name:'Create Room',exact:true}).click();
  await p.locator('.mml-code').first().waitFor();
  console.log('Online Mystery room created in Electron');
  if (process.env.CHECK_INSTALLED) await p.waitForTimeout(5500);
  expect(errorTypes).toEqual([]);
} finally { await app.close(); }
