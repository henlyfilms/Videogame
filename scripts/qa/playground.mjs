import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const base = process.env.BASE || 'http://127.0.0.1:8875';
const output = '/tmp/mv2play';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});

const p=await browser.newPage({viewport:{width:1120,height:720}});
p.setDefaultTimeout(70000);
const errors=[];
p.on('pageerror',e=>{console.log(e.message);errors.push(e.message);});
p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,200));});
const pick=(label,value)=>p.locator('.sandbox-panel').getByLabel(label,{exact:true}).selectOption(value);
const press=name=>p.getByRole('button',{name,exact:true}).click();
const frame=()=>p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))));
const screen=async name=>{await frame();await p.screenshot({path:output+'/'+name+'.jpg',quality:76});};
const play=()=>p.waitForFunction(()=>window.__mm?.store.getState().snap?.phase==='play');
try{
  await p.addInitScript(()=>localStorage.setItem('marion-mystery:v1',JSON.stringify({quality:'low',view:'2d',onboarded:true,name:'Lime'})));
  await p.goto(base+'/?sandbox=mystery&debug=1');
  await play();
  await p.waitForFunction(()=>window.__mm.view?.mode==='fp');
  await p.evaluate(()=>{window.room=()=>[...window.__mm.server.rooms.values()][0];});
  await screen('start');
  await pick('Floor','1');
  await p.waitForFunction(()=>window.__mm.store.getState().snap.you.floor===1);
  await p.getByLabel('Wireframe').check();
  await screen('wire3d');
  await pick('View','2d');
  await p.waitForFunction(()=>window.__mm.view.r);
  await screen('wire2d');
  await p.getByLabel('Wireframe').uncheck();
  await press('Go to connector');
  await press('Jump');
  await p.waitForFunction(()=>window.__mm.store.getState().snap.you.z>0);
  await p.waitForFunction(()=>window.__mm.store.getState().snap.you.grounded);
  await p.getByLabel('Moving targets').check();
  await p.waitForFunction(()=>Object.values(window.room().match.players).some(q=>q.moving));
  await p.getByLabel('Moving targets').uncheck();
  console.log('Entry, jump, floor, wireframe, moving dummies passed');
  for (const map of ['greenhouse','express','manor','hq']){
    await pick('Map',map);
    await p.waitForFunction(map=>window.__mm.store.getState().room?.settings.map===map&&window.__mm.store.getState().snap?.phase==='play',map);
    await press('Go to connector');
    await p.evaluate(()=>document.activeElement?.blur());
    await frame();
    await p.keyboard.press('KeyE');
    await p.waitForFunction(()=>window.__mm.store.getState().snap.you.floor===1);
    console.log('Sandbox transition',map);
  }
  for(const mode of ['hideseek','lightsout','classic']){
    await pick('Mode',mode);
    await p.waitForFunction(mode=>window.__mm.store.getState().snap?.mode===mode&&window.__mm.store.getState().snap.phase==='play',mode);
    if(mode==='lightsout'){
      await p.keyboard.press('KeyF');
      await p.waitForFunction(()=>!window.__mm.store.getState().snap.you.flashlightOn);
      await p.keyboard.press('KeyF');
      await p.waitForFunction(()=>window.__mm.store.getState().snap.you.flashlightOn);
      await pick('View','3d-fp');
      await p.waitForFunction(()=>window.__mm.view?.mode==='fp');
      await screen('lightsout');
    }
    console.log('Mode',mode);
  }
  for(const gear of ['melee','throw','dual','bat','revolver','plasma','taser']){
    console.log('Testing',gear);
    await pick('Weapon',gear);
    await press('Reset dummies');
    const shot=['revolver','plasma','taser'].includes(gear);
    await p.waitForFunction(shot=>window.__mm.store.getState().snap.you.hasGun===shot,shot);
    await frame();
    await p.evaluate(()=>document.activeElement?.blur());
    if(shot)await p.getByRole('button',{name:'Shoot',exact:true}).evaluate(b=>b.click());
    else await p.keyboard.press('KeyQ');
    await p.waitForFunction(gear=>{
      const r=window.room(),s=r.match;
      return gear==='taser'?Object.values(s.players).some(a=>a.stunnedUntil>s.t):s.bodies.length>0;
    },gear,{timeout:14000});
    await screen(gear);
  }
  await press('Emergency');
  await p.waitForFunction(()=>window.__mm.store.getState().snap.you.emergencyIn>0);
  await screen('siren');
  await p.waitForFunction(()=>window.__mm.store.getState().snap.phase==='meeting');
  console.log('All seven loadouts and meeting passed');
  assert.deepEqual(errors,[]);
}catch(e){
  console.error(await p.evaluate(()=>{const s=window.__mm?.store.getState();return [s?.room?.stage,s?.snap?.phase,s?.snap?.you.role,s?.snap?.you.floor,s?.snap?.you.pos,s?.toasts];}));
  await screen('failed');throw e;
}finally{await browser.close();}
