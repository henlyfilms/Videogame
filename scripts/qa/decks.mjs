import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const base = process.env.BASE || 'http://127.0.0.1:8875';
const output = '/tmp/mv2decks';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});

async function audit(map){
  const page=await browser.newPage({viewport:{width:860,height:540}});
  page.setDefaultTimeout(65000);
  const errors=[];
  page.on('pageerror',e=>{console.error(e.message);errors.push(e.message);});
  page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,200));});
  await page.addInitScript(()=>localStorage.setItem('marion-mystery:v1',JSON.stringify({view:'2d',quality:'low',name:'Player',onboarded:true})));
  await page.goto(base+'/?mystery&debug=1');
  await page.waitForFunction(()=>window.__mm?.store);
  await page.evaluate(map=>window.__mm.store.getState().startFreeplay({map,role:'crewmate',mode:'classic'}),map);
  await page.waitForFunction(()=>window.__mm.store.getState().snap?.phase==='play');
  await page.addStyleTag({content:'.mm-coach,.mmh-tasks,.mmh-minimap{display:none!important}'});
  await page.evaluate(()=>{
    const {server,store,runtime}=window.__mm;
    const room=server.rooms.get(store.getState().room.code);
    const p=room.match.players[store.getState().pid],d=room.ctx.map.def;
    window.fixture=(spot)=>{
      const l=d.deck.links[0],last=d.deck.links.at(-1);
      const fog=d.rooms.find(r=>r.id===({hq:'engine',manor:'conservatory',express:'yard',greenhouse:'dome'})[d.id]);
      const pt=spot==='fog'?{x:fog.rect[0]+fog.rect[2]/2,y:fog.rect[1]+fog.rect[3]/2}:spot==='drop'?last.top:spot==='entry'?l.bottom:d.spawn;
      const floor=spot==='drop'?1:0;
      Object.assign(p,{pos:{...pt},floor,z:floor*3.2,vz:0,grounded:true,corrected:1});
      Object.assign(runtime.local,{pos:{...pt}});
      Object.assign(runtime.elevation,{floor,z:p.z,vz:0,grounded:true});
    };
    window.camera=(spot)=>{
      const v=window.__mm.view;
      const dest=spot==='ground'?d.deck.links[0].top:room.ctx.map.emergency;
      v.camInit=false;
      v.yaw=Math.atan2(dest.y-p.pos.y,dest.x-p.pos.x);
      v.pitch=v.mode==='fp'?(spot==='upper'?-0.43:spot==='ground'?0.36:0.06):0.63;
    };
  });
  const frames=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true))))));
  for(const view of ['2d','3d-fp','3d-tp']){
    console.log(map,view);
    await page.evaluate(view=>window.__mm.store.setState({matchView:view}),view);
    await page.waitForFunction(v=>v==='2d'?!!window.__mm.view?.r:window.__mm.view?.mode===v.slice(3),view);
    const shot=async spot=>{
      if(spot!=='upper')await page.evaluate(s=>window.fixture(s),spot);
      await page.evaluate(s=>window.camera(s),spot);
      await frames();
      await page.screenshot({path:output+'/'+[map,view,spot].join('-')+'.jpg',quality:73});
    };
    await shot('ground');
    await page.evaluate(()=>window.fixture('entry'));
    await frames();
    await page.keyboard.press('KeyE');
    await page.waitForFunction(()=>window.__mm.store.getState().snap.you.floor===1);
    await shot('upper');
    if(map==='manor'||map==='express'){
      await page.evaluate(()=>window.fixture('drop'));
      await frames();
      await page.keyboard.press('KeyE');
      await page.waitForFunction(()=>window.__mm.store.getState().snap.you.floor===0);
    }
    await shot('fog');
  }
  await page.close();
  assert.deepEqual(errors,[]);
}
try{
  for(const map of process.env.MAPS?.split(',')??['hq','manor','greenhouse','express'])await audit(map);
} finally {await browser.close();}
