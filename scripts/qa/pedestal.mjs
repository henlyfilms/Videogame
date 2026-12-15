// Test all three camera positions via the panel, with no debug hooks.
import { chromium,expect } from 'playwright/test';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
 const p=await browser.newPage({viewport:{width:1100,height:700},deviceScaleFactor:0.8});
 await p.goto((process.env.BASE||'http://127.0.0.1:8875')+'/?sandbox=mystery');
 const btn=name=>p.getByRole('button',{name,exact:true});
 const panel=p.locator('.sandbox-panel'),readout=p.locator('.sandbox-readout');
 const pick=(name,value)=>panel.getByLabel(name,{exact:true}).selectOption(value);
 for(const view of ['2d','3d-tp','3d-fp']){
   await readout.waitFor();
   await pick('View',view);
   await pick('Mode','lightsout');
   await btn('Light off').waitFor();
   await p.waitForTimeout(600);
   await btn('Go to pedestal').click();
   await expect(readout).toContainText('x 49.94');
   await expect(readout).toContainText('collidingProp —');
   await expect(readout).toHaveText(/Emergency [1-9]\d*s/);
   await p.waitForTimeout(450);
   const shot=label=>p.screenshot({path:'/tmp/marion-real-play/'+view+'-'+label+'.jpg',quality:85});
   await shot('pedestal');
   await expect(readout).toContainText('Emergency 0s',{timeout:90000});
   await p.keyboard.press('KeyE');
   let siren;
   for(const n of [3,2,1]) {
     await expect(readout).toContainText('Emergency in '+n);
     if(n===2)siren=shot('siren');
   }
   await siren;
   await expect(p.getByText('Emergency Meeting',{exact:true}).first()).toBeVisible();
   console.log(view,'visible cooldown, clear arrival, 3-2-1, meeting passed');
   await btn('Restart game').click();
   await btn('Light off').waitFor();
 }
}finally{await browser.close();}
