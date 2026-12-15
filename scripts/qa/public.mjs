import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import WebSocket from 'ws';

const base=process.env.BASE??'http://127.0.0.1:8876';
for(const [path,status] of [['/healthz',200],['/hq-agents',404],['/api/info',404],['/mcp',404],['/api/agents',404],['/marion',404]]){
  assert.equal((await fetch(base+path)).status,status);
}
await new Promise((resolve,reject)=>{
  const ws=new WebSocket(base.replace('http','ws')+'/hq-agents',{origin:base});
  ws.on('open',()=>{ws.close();reject(new Error('watcher socket reachable'));});
  ws.on('error',e=>/404/.test(e.message)?resolve():reject(e));
});
console.log('Public HTTP and WS isolation verified');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
const errors=[];
async function client(name,code=''){
  const p=await browser.newPage({viewport:{width:960,height:620}});
  p.setDefaultTimeout(55000);
  p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(name=>localStorage.setItem('marion-mystery:v1',JSON.stringify({quality:'low',view:'2d',onboarded:true,name})),name);
  await p.goto(base+'/?debug=1&room='+code);
  await p.waitForFunction(()=>!!window.__mm?.store);
  if(!code){
    await p.getByText('Create Room',{exact:true}).waitFor();
    await p.evaluate(()=>window.__mm.store.getState().createRoom({
      map:'hq',mode:'classic',bots:0,murdererWeapon:'dual',sheriffWeapon:'taser',taserMode:'stun',
      roles:{sheriff:{count:3,chance:100},murderer:{count:1,chance:100},medic:{count:0},detective:{count:0}},
    }));
  }
  await p.waitForFunction(()=>window.__mm.store.getState().room?.stage==='lobby');
  assert.equal(await p.evaluate(()=>window.__mm.store.getState().transport),'ws');
  return p;
}

async function climb(p){
  await p.waitForFunction(()=>window.__mm.store.getState().snap?.phase==='play');
  await p.evaluate(()=>{
    const {runtime,store}=window.__mm;
    window.events=[];
    store.subscribe(({snap:s})=>{
      if(!s)return;
      if(s.you.z>0.3&&s.you.floor===0)window.jumped=true;
      window.events.push(...s.events);
    });
    const goal=runtime.map().def.deck.links[0].bottom;
    const down=new Set();
    const steer=()=>{
      const {x,y}=runtime.local.pos;
      const k=Math.hypot(goal.x-x,goal.y)<0.62?'':Math.abs(goal.x-x)>0.37?(goal.x>x?'KeyD':'KeyA'):(goal.y>y?'KeyS':'KeyW');
      for(const old of down)if(k!==old){window.dispatchEvent(new KeyboardEvent('keyup',{code:old}));down.delete(old);}
      if(k&&!down.has(k)){down.add(k);window.dispatchEvent(new KeyboardEvent('keydown',{code:k}));}
      if(k)requestAnimationFrame(steer);
    };
    steer();
  });
  await p.keyboard.press('Space');
  await p.waitForFunction(()=>{
    const {store,runtime}=window.__mm;
    const q=store.getState().snap.you,l=runtime.map().def.deck.links[0].bottom;
    return window.jumped&&q.grounded&&Math.hypot(q.pos.x-l.x,q.pos.y-l.y)<1.1;
  });
  await p.keyboard.press('KeyE');
  await p.waitForFunction(()=>window.__mm.store.getState().snap.you.floor===1);
  return p.evaluate(()=>window.__mm.store.getState().snap.you);
}
try{
  const host=await client('Orchid');
  const code=await host.evaluate(()=>window.__mm.store.getState().room.code);
  const pages=[host,...await Promise.all(['Pear','Peach','Plum'].map(n=>client(n,code)))];
  await host.waitForFunction(()=>window.__mm.store.getState().room.players.length===4);
  console.log('Four browsers joined',code);
  await host.keyboard.down('KeyW');
  await host.waitForTimeout(3400);
  await host.keyboard.up('KeyW');
  assert.ok(await host.evaluate(()=>window.__mm.runtime.local.pos.y>=4.31));
  await host.evaluate(()=>window.__mm.store.getState().send({t:'host.start'}));
  const roster=await Promise.all(pages.map(climb));
  console.log('Everyone moved, jumped and climbed',roster.map(q=>q.role));
  const s=roster.findIndex(q=>q.role==='sheriff'),m=roster.findIndex(q=>q.role==='murderer');
  assert.ok(s>=0&&m>=0);
  const killer=pages[m],sheriff=pages[s];
  await killer.waitForFunction(()=>window.__mm.store.getState().snap.you.killCd===0);
  await killer.evaluate(()=>window.__mm.store.getState().act({a:'throw',dir:0}));
  await killer.waitForFunction(()=>window.events.some(e=>e.type==='shot'&&e.data?.weapon==='throw'));
  const shooter=await Promise.any(pages.filter((_,i)=>i!==m).map(async p=>{
    await p.waitForFunction(()=>{const q=window.__mm.store.getState().snap.you;return q.alive&&q.hasGun&&q.gunCd===0;});
    return p;
  }));
  await shooter.evaluate(id=>window.__mm.store.getState().act({a:'shoot',target:id}),roster[m].id);
  await killer.waitForFunction(()=>window.__mm.store.getState().snap.you.stunned>0);
  console.log('Server confirmed upper-deck throw and stun');
  await sheriff.screenshot({path:'/tmp/mv2-online.jpg',quality:74});
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
