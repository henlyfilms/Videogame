// Exercise the actual loopback upgrade without pointing at real provider homes.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, mkdir, appendFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import WebSocket from 'ws';

const home=await mkdtemp(join(tmpdir(),'marion-live-'));
const port=Number(process.env.TEST_PORT??8894);
const base='http://127.0.0.1:'+port;
let srv,ws;
try {
  const logs=['.claude/projects/demo/demo.jsonl','.codex/sessions/2026/sample.jsonl','.gemini/antigravity/brain/green/.system_generated/logs/transcript.jsonl'];
  const paths=logs.map(l=>join(home,l));
  for(const path of paths)await mkdir(join(path,'..'),{recursive:true});
  await writeFile(paths[0],JSON.stringify({type:'assistant',agentName:'Daniel',message:{role:'assistant',content:'First line'}})+'\n');
  await writeFile(paths[1],JSON.stringify({type:'turn_context',payload:{model:'local-test'}})+'\n');
  await writeFile(paths[2],JSON.stringify({type:'PLANNER_RESPONSE',text:'Reading fixture'})+'\n');
  // More review sessions than the live cap, plus a zero-byte and an idle metadata stub.
  await Promise.all(Array.from({length:100},(_,i)=>writeFile(join(paths[1],'..',i+'.jsonl'),
    JSON.stringify({ type:'session_meta', payload:{thread_source:'codex-auto-review'} })+'\\n'+
    JSON.stringify({type:'event_msg',payload:{type:'agent_message',message:'Review'}})+'\\n')));
  await writeFile(join(paths[1],'..','empty.jsonl'),'');
  const idle=join(paths[1],'..','idle.jsonl');
  await writeFile(idle,JSON.stringify({type:'turn_context',payload:{model:'idle'}})+'\\n');
  const {utimes}=await import('node:fs/promises');
  await utimes(idle,new Date(),new Date(Date.now()-120000));
  const db=new DatabaseSync(join(home,'.gemini/antigravity/conversation_summaries.db'));
  db.exec("CREATE TABLE conversations(id TEXT PRIMARY KEY,title TEXT); INSERT INTO conversations VALUES ('green','Test garden')");
  db.close();
  await writeFile(join(home,'.codex/.codex-global-state.sqlite'),'unsupported fixture');
  srv=spawn(process.execPath,['--import','tsx','server/index.ts'],{env:{...process.env,HOME:home,HOST:'127.0.0.1',PORT:String(port),SERVER_MODE:'hq'},stdio:'ignore'});
  for(let i=0;i<80;i++){
    if(srv.exitCode!==null)throw Error('Fixture server exited');
    if(await fetch(base+'/healthz').then(r=>r.ok).catch(()=>false))break;
    await wait(100);
  }
  ws=new WebSocket(base.replace('http','ws')+'/hq-agents',{origin:base});
  const next=()=>new Promise((ok,fail)=>{
    const timeout=setTimeout(()=>fail(Error('Watcher timeout')),8000);
    ws.once('error',fail);ws.once('message',data=>{clearTimeout(timeout);ok(JSON.parse(String(data)));});
  });
  const first=await next();
  assert.equal(first.length,3);
  assert.equal(first.find(a=>a.provider==='gemini').name,'Test garden');
  assert.equal(first.find(a=>a.provider==='codex').model,'local-test');
  const changed=next();
  await appendFile(paths[0],JSON.stringify({type:'assistant',message:{role:'assistant',content:'Second line'}})+'\n');
  assert.deepEqual((await changed).find(a=>a.name==='Daniel').liveOutput,['First line','Second line']);
  console.log('HQ loopback, three providers, incremental updates and optional indexes passed');
} finally {
  ws?.terminate();srv?.kill();
  await rm(home,{recursive:true,force:true});
}
