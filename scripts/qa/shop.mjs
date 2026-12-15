import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const base = process.env.BASE || 'http://127.0.0.1:8875';
const output = '/tmp/mv2-wardrobe';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});

// Every item is free, including a first-time player with no account balance.
try {
  for(const view of ['2d','3d-tp']){
    const p=await browser.newPage({viewport:{width:1100,height:720}});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.addInitScript(view=>localStorage.setItem('marion-mystery:v1',JSON.stringify({quality:'low',view,name:'Lime',onboarded:true,seeds:0,owned:[]})),view);
    await p.goto(base+'/?mystery&debug=1');
    await p.waitForFunction(()=>!!window.__mm?.store);
    await p.evaluate(()=>window.__mm.store.getState().setScreen('wardrobe'));
    await p.locator('#mmce-tab-berry').click();
    for(const item of process.env.FRUIT?[process.env.FRUIT]:['banana','kiwi','pineapple']){
      const tile=p.locator('[data-item="'+item+'"]');
      await tile.click();
      assert.equal(await tile.getAttribute('aria-checked'),'true');
      await p.waitForTimeout(900);
      await p.locator('.mmce-stage').screenshot({path:output+'/'+view+'-'+item+'.jpg',quality:80});
    }
    for(const tab of await p.locator('.mmce-tab').all()){
      await tab.click();
      const blocked=await p.locator('.mmce-item').evaluateAll(items=>items.filter(b=>b.disabled||/locked|seeds/i.test(b.ariaLabel??'')).length);
      assert.equal(blocked,0);
    }
    await p.locator('#mmce-tab-hat').click();
    await p.locator('[data-item="halo"]').click();
    assert.equal(await p.locator('[data-item="halo"]').getAttribute('aria-checked'),'true');
    assert.equal(await p.evaluate(()=>window.__mm.store.getState().prefs.seeds),0);
    assert.deepEqual(errors,[]);
    console.log(view,'free wardrobe passed');
    await p.close();
  }
}finally{await browser.close();}
