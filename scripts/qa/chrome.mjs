import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';

const output = process.env.SHOTS || '/tmp/marion-crt-qa';
const base = process.env.BASE || 'http://127.0.0.1:4317';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ executablePath:process.env.CHROMIUM_PATH || undefined,
  args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
try {
  for (const [width,height] of [[1280,720],[1440,900],[390,844]]) {
    const context = await browser.newContext({ viewport:{width,height}, reducedMotion:'reduce', permissions:['clipboard-read','clipboard-write'] });
    const page=await context.newPage(),errors=[], captures=[];
    page.on('pageerror',error=>errors.push(error.message));
    page.setDefaultTimeout(35000);
    await page.addInitScript(()=>{
      localStorage.setItem('marion-mystery:v1',JSON.stringify({quality:'low',view:'2d',onboarded:true,name:'Maple'}));
      const status={available:true,latest:{build:9},current:{build:8},shellVersion:'1.0.0'};
      window.marionDesktop={getInfo:async()=>({shellVersion:'1.0.0',bundle:status.current,lastCheck:status}),checkForUpdates:async()=>status,
        onOpenRequest:()=>()=>{},onStatus:()=>()=>{},onProgress:()=>()=>{}};
    });
    const rows=[['Daniel','claude','Claude Opus','working'],['Barry','gemini','Gemini 4 Neon','working'],['Sift','codex','GPT-6.3 Astra','paused']];
    await page.routeWebSocket('**/hq-agents',ws=>ws.send(JSON.stringify(rows.map(([name,provider,model,status],i)=>({
      id:'agent-'+i,sessionId:'session-'+i,name,provider,model,status,effort:'High',projectPath:'/demo/office',lastActiveAt:Date.now(),liveOutput:['Checking the floor plan','Desk assignment verified']
    })))));
    const button=name=>page.getByRole('button',{name,exact:true});
    const click=name=>button(name).click();
    const shot=async label=>{
      await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
      const path=join(output,width+'-'+label+'.jpg');
      await page.screenshot({path,quality:82}); captures.push({path,label});
    };
    await page.goto(base);
    await button('Inspect Daniel').waitFor();
    await shot('overseer');
    const tagBounds=await page.locator('.lodge-tag:visible').evaluateAll(tags=>tags.map(t=>t.getBoundingClientRect().toJSON()));
    assert.equal(tagBounds.length,3);
    for(const [i,a] of tagBounds.entries())for(const b of tagBounds.slice(i+1))assert.ok(a.right<=b.left||a.left>=b.right||a.bottom<=b.top||a.top>=b.bottom,'tags overlap');
    await click('Update available');await shot('update');await click('Close');
    await click('Inspect Daniel');await page.getByRole('link',{name:/Open in Marion Agent/}).waitFor();
    await click('Copy session ID');assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),'session-0');
    await click('Copy link');assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),'http://localhost:3000/chat/agent-0');
    await shot('inspector');await click('Close panel');
    await click('Settings');await page.getByLabel('CRT scanlines / bloom').uncheck();assert.equal(await page.locator('.lodge').getAttribute('data-crt'),'false');
    await page.getByLabel('CRT scanlines / bloom').check();await shot('settings');await click('Close panel');
    await page.keyboard.press('v');await page.keyboard.down('w');await page.waitForTimeout(420);await page.keyboard.up('w');await page.keyboard.press('Space');await page.keyboard.press('e');
    await shot('player');await page.keyboard.press('v');
    await click('2D');await page.getByLabel('Interactive Christmas lodge floor plan').waitFor();await shot('floorplan');
    const documentId = await page.evaluate(()=>performance.timeOrigin);
    await click('HQ Sandbox');await click('Summon');await click('Hot tub');await shot('hq-sandbox');await click('Leave sandbox');
    assert.equal(await page.evaluate(()=>performance.timeOrigin),documentId);
    await click('3D');
    if(width<600)await page.setViewportSize({width:height,height:width});
    await click('Game library');await page.getByRole('button',{name:/START GAME/}).waitFor();await shot('cabinet');
    await page.getByRole('button',{name:/START GAME/}).click();await button('Sandbox Playground').waitFor();await shot('title');
    await click('Sandbox Playground');await page.locator('.cab-crt .sandbox-panel').waitFor();await shot('playground');
    await click('Exit sandbox');await page.locator('.cab-crt').getByRole('button',{name:'Sandbox Playground'}).waitFor();
    await click('Expand Fullscreen');await button('Return to Cabinet').waitFor();await shot('expanded');await click('Return to Cabinet');
    await click('‹ Game library');await click('‹ Exit cabinet');await button('Overview').waitFor();
    assert.equal(await page.evaluate(()=>performance.timeOrigin),documentId);assert.deepEqual(errors,[]);
    await context.close();
    const sheet=await browser.newPage({viewport:{width:1080,height:720}});
    const cells=await Promise.all(captures.map(async({path,label})=>'<figure><img src="data:image/jpeg;base64,'+(await readFile(path)).toString('base64')+'"><figcaption>'+label+'</figcaption></figure>'));
    await sheet.setContent('<style>*{box-sizing:border-box}body{display:grid;grid-template-columns:repeat(3,1fr);background:#191b20;color:#ffddaa;font:14px monospace;margin:10px;gap:10px}figure{margin:0;background:#0b1013}img{width:100%;height:230px;object-fit:contain;display:block}figcaption{padding:5px}</style>'+cells.join(''));
    await sheet.screenshot({path:join(output,width+'-sheet.jpg'),quality:90,fullPage:true});await sheet.close();
    console.log(width+'×'+height+' passed ('+captures.length+' states)');
  }
} finally {await browser.close();}
