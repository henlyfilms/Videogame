import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const base = process.env.BASE || 'http://127.0.0.1:8875';
const output = '/tmp/mv2physics';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});

// Fixed-step practice host inside the production browser. Only placement is
// synthetic. Each jump and horizontal sweep runs through Room.handle and tick.
function exercise(){
  const {store,server,runtime}=window.__mm;
  const room=server.rooms.get(store.getState().room.code);
  const m=room.ctx.map,d=m.def,p=room.match.players[room.hostId];
  if(!room.match.practice)throw Error('Not local practice');
  function place(x,y,floor=0){
    Object.assign(p,{pos:{x,y},floor,z:3.2*floor,grounded:true,vz:0,coyote:0,buffered:0,stunnedUntil:0});
  }
  function check(ok,label){
    if(!ok)throw Error(JSON.stringify([d.id,label,p.pos,p.z,p.floor]));
  }
  const act=action=>room.handle(p.id,{t:'act',action});
  const move=(dx,dy)=>{room.update(0.05);act({a:'move',x:p.pos.x+dx,y:p.pos.y+dy,facing:0,seq:++runtime.local.seq});};
  const table=d.props.find(o=>o.kind==='roundTable'&&Math.hypot(o.x-d.spawn.x,o.y-d.spawn.y)<8);
  check(!!table,'no table');
  place(table.x-1.5,table.y);
  for(let i=0;i<6;i++)move(0.13,0);
  check(p.pos.x<table.x-1,'walked through table');
  act({a:'jump'});
  for(let i=0;i<18;i++)move(Math.min(0.14,table.x-p.pos.x),0);
  check(p.grounded&&p.z===table.topZ,'jump onto table');
  const [x,y,w,h]=d.deck.slabs[0];
  place(x+w/2,y+h-0.45,1);
  for(let i=0;i<5;i++)move(0,0.13);
  check(p.pos.y<y+h,'walked through rail');
  act({a:'jump'});
  for(let i=0;i<32;i++)move(0,i<14?0.135:0);
  check(p.pos.y>y+h&&p.floor===0&&p.z===0&&p.grounded,'balcony landing');
  for(const {rect:[x,y,w,h],id} of d.doors){
    const horizontal=w<h;
    place(x+(horizontal?0.33:w/2),y+(horizontal?h/2:0.33));
    const distance=(horizontal?w:h)-0.66;
    const steps=Math.ceil(distance/0.12);
    for(let i=0;i<steps;i++)move(horizontal?distance/steps:0,horizontal?0:distance/steps);
    check(Math.abs((horizontal?p.pos.x-x-w:p.pos.y-y-h)+0.33)<0.01,'door '+id);
  }
  place(d.spawn.x,d.spawn.y);
  runtime.local.pos={...p.pos};p.corrected=runtime.local.seq;
  return d.doors.length;
}
try{
  const p=await browser.newPage({viewport:{width:760,height:480}});
  p.setDefaultTimeout(90000);
  await p.addInitScript(()=>localStorage.setItem('marion-mystery:v1',JSON.stringify({quality:'low',view:'2d',onboarded:true,name:'Test'})));
  await p.goto(base+'/?sandbox=mystery&debug=1');
  await p.waitForFunction(()=>window.__mm?.store.getState().snap?.phase==='play');
  const pick=(name,value)=>p.locator('.sandbox-panel').getByLabel(name,{exact:true}).selectOption(value);
  for(const view of ['2d','3d-tp','3d-fp']){
    await pick('View',view);
    for(const map of ['hq','express','greenhouse','manor']){
      await pick('Map',map);
      await p.waitForFunction(({map,view})=>{
        const mm=window.__mm,s=mm.store.getState().snap;
        return s?.map===map&&s.phase==='play'&&(view==='2d'?!!mm.view?.r:mm.view?.mode===view.slice(3));
      },{map,view});
      await p.waitForTimeout(250);
      console.log(view,map,await p.evaluate(exercise),'doors, jump and rail');
    }
  }
}finally{await browser.close();}
