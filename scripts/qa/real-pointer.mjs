// Only visible controls and telemetry. Verify a rail is solid while walking and can be vaulted.
import {chromium,expect} from 'playwright/test';
import {mkdir} from 'node:fs/promises';
const base=process.env.BASE || 'http://127.0.0.1:8875';
const output=process.env.QA_OUT || '/tmp/marion-pointer';
await mkdir(output,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined,
  args:process.platform === 'darwin' && !process.env.QA_SOFTWARE_GL
    ? ['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist']
    : ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
  for (const view of ['2d','3d-tp','3d-fp']) {
    if(process.env.ONLY && view!==process.env.ONLY)continue;
    const p=await browser.newPage({viewport:{width:960,height:610},deviceScaleFactor:0.75});
    const btn=name=>p.getByRole('button',{name,exact:true});
    const click=name=>btn(name).click();
    const panel=p.locator('.sandbox-panel');
    const status=panel.locator('.sandbox-readout');
    const pick=(name,value)=>panel.getByLabel(name,{exact:true}).selectOption(value);
    const see=text=>expect(status).toContainText(text,{timeout:15000});
    const shot=label=>p.screenshot({path:output+'/'+view+'-'+label+'.jpg',quality:84});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.name));
    try {
      await p.goto(base+'/?sandbox=mystery');
      await status.waitFor();
      await pick('View',view);
      await pick('Mode','lightsout');
      await btn('Light off').waitFor();
      const fog=panel.getByLabel('Fog',{exact:true});
      await fog.press('Home');
      await p.waitForTimeout(550);
      await shot('clear');
      await fog.press('End');
      await p.waitForTimeout(550);
      await shot('mist');
      await click('Go to connector');
      await expect(btn('↑ ladder')).toBeEnabled();
      await p.keyboard.press('KeyE');
      await see(/floor 1\s+grounded/);
      await p.keyboard.down('KeyS');
      // Wait for the edge on this map instead of depending on render speed.
      await see(/y (?:32\.9\d|33\.00)/);
      await p.waitForTimeout(350);
      await see(/floor 1\s+grounded/);
      await p.keyboard.press('Space');
      await see('airborne');
      await see(/floor 0\s+grounded/);
      await p.keyboard.up('KeyS');
      await shot('drop');
      console.log(view,'balcony passed');
      await click('Restart game');
      await btn('Light off').waitFor();
      await pick('Weapon','dual');
      await p.mouse.move(570,305);
      await p.waitForTimeout(300);
      await click('Reset dummies');
      await expect(btn('Melee')).toBeEnabled();
      await p.mouse.click(570,305,{button:'right'});
      await see('Targets down 1');
      await shot('throw');
      await click('Reset dummies');
      await see('Targets down 0');
      await expect(btn('Melee')).toBeEnabled();
      await p.mouse.click(570,305);
      await see('Targets down 1');
      await shot('melee');
      expect(errors).toEqual([]);
      console.log(view,'mouse passed');
    } catch(e){
      console.error(view,await status.textContent({timeout:1500}).catch(()=>''));await shot('failure');throw e;
    } finally {await p.close();}
  }
} finally {await browser.close();}
