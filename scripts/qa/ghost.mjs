// Real freeplay. A practice misfire triggers the player's own ghost transition.
import {chromium,expect} from 'playwright/test';
import {mkdir} from 'node:fs/promises';
const output=process.env.QA_OUT || '/tmp/marion-real-play';
await mkdir(output,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
  for(const [key,name] of [['2d','2D Simplified'],['3d-tp','3D Third Person'],['3d-fp','3D First Person']]){
    const p=await browser.newPage({viewport:{width:1024,height:660},deviceScaleFactor:0.8});
    const button=name=>p.getByRole('button',{name,exact:true});
    await p.goto((process.env.BASE||'http://127.0.0.1:8875')+'/?mystery');
    await p.getByRole('radio',{name}).click();
    await button('Freeplay & Tutorial').click();
    await p.getByRole('radio',{name:'Sheriff',exact:true}).click();
    await button('Start practice').click();
    await expect(button('Shoot')).toHaveAttribute('data-ready','true',{timeout:60000});
    await button('Shoot').click();
    await expect(p.locator('.mmh[data-ghost="true"]')).toBeVisible({timeout:20000});
    await p.waitForTimeout(3800);
    await p.screenshot({path:output+'/'+key+'-ghost.jpg',quality:85});
    console.log(key,'Freeplay ghost passed');
    await p.close();
  }
} finally {await browser.close();}
