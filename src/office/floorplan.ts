import { colors, providers, spots, type Desk, type OfficeState, type OfficeView, type Point } from './model';

export function mountPlan(host: HTMLDivElement, initial: OfficeState, select: (key: string) => void): OfficeView {
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none';
  canvas.setAttribute('aria-label','Interactive Christmas lodge floor plan');
  host.append(canvas);
  const c = canvas.getContext('2d')!;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const keys = new Set<string>(), events = new AbortController();
  const player = {x:0,z:6};
  const people = new Map<string, Point & {desk:Desk, goal:string, route:Point[], slot:number}>();
  let state = initial, selected = '', scale = 1, ox = 0, oy = 0, time = 0, frame = 0, last = 0, pattern=0;
  const distance = (a:Point,b:Point) => Math.hypot(a.x-b.x,a.z-b.z);
  function update(next:OfficeState) {
    if(next.walk!==state.walk || next.suspended) keys.clear();
    state=next;
    for(const desk of next.desks) if(desk.agent){
      const id=desk.agent.id;
      if(!people.has(id)) people.set(id,{x:0,z:8.9,desk,goal:'',route:[],slot:people.size});
      people.get(id)!.desk=desk;
    }
    for(const [id,p] of people){
      const active=next.desks.some(d=>d.agent?.id===id);
      const goal=!active?'door':p.desk.agent?.status==='working'?p.desk.key:next.pauseAt??(p.slot%2?'pool':'tub');
      if(goal===p.goal)continue;
      p.goal=goal;
      const lane=goal==='pool'?2.2:goal==='tub'?-4.4:p.desk.x<0?-4.4:2.2;
      const end=goal==='door'?{x:0,z:9}:goal==='pool'?{x:6,z:3+p.slot%3*.55}:goal==='tub'?{x:-9.3+p.slot%3*.7,z:3.3}:{x:p.desk.x,z:p.desk.z+1};
      const aisle=p.z<0?-2:6.2;
      p.route=[{x:p.x,z:aisle},{x:lane,z:aisle},{x:lane,z:end.z<0?-2:goal==='door'?6.2:end.z},{x:end.x,z:end.z<0?-2:goal==='door'?6.2:end.z},end];
    }
  }
  update(initial);
  function rect(x:number,y:number,w:number,h:number,color:string){c.fillStyle=color;c.fillRect(x,y,w,h);}
  function dot(x:number,y:number,r:number,color:string){c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();}
  function label(s:string,x:number,y:number,size=.38,max=6){
    c.font='600 '+size+'px Menlo, monospace';c.textAlign='center';
    c.fillStyle='#291c24';c.fillText(s,x,y+.045,max);
    c.fillStyle='#fff3da';c.fillText(s,x,y,max);
  }
  function glow(x:number,y:number,r:number){
    const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'#ffce6777');g.addColorStop(1,'#ffce6700');
    c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
  }
  function berry(x:number,y:number,color:string){
    dot(x,y+.1,.39,'#332022');dot(x,y,.36,color);dot(x+.1,y-.34,.14,'#78ab64');
    for(const dx of [-.13,.13])dot(x+dx,y,.042,'#30232e');
  }
  function nearest(pt:Point){
    return [...Object.entries(spots),...state.desks.map(d=>[d.key,d] as const)].sort((a,b)=>distance(a[1],pt)-distance(b[1],pt))[0]!;
  }
  function draw(now:number){
    frame=requestAnimationFrame(draw);
    const dt=Math.min(.06,(now-last)/1000);last=now;
    if(state.suspended||document.hidden)return;
    const w=host.clientWidth,h=host.clientHeight,dpr=Math.min(devicePixelRatio,2);
    if(!w||!h)return;
    if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);}
    if(!motion.matches)time+=dt;
    scale=Math.min(w/28,h/20);ox=w/2;oy=h/2;
    c.setTransform(dpr,0,0,dpr,0,0);rect(0,0,w,h,'#152b38');c.translate(ox,oy);c.scale(scale,scale);
    for(let i=0;i<100;i++)dot((i*13.37)%36-18,(i*7.39+time*.45)%24-12,.045,'#d0e7ed');
    rect(-13.2,-8.7,26.4,17.4,'#3b2827');
    for(let i=0;i<34;i++){
      const y=-8.5+i*.5;rect(-13,y,26,.48,['#966646','#925f42','#996a49'][i%3]!);
      for(let j=-12+i%4;j<13;j+=4)rect(j,y,.025,.47,'#734e38');
    }
    for(let i=0;i<8;i++){const x=-11.6+i*3.27;rect(x,-8.5,1.9,.33,'#abcdd6');rect(x+.89,-8.5,.1,.33,'#483c37');}
    rect(-13,-1.4,.36,2.8,'#c1e5ef');
    // Inlaid aisle runner and three station rugs echo the walkable lodge.
    rect(-3.65,-1.72,6.1,9.23,'#59232b');
    rect(-3.55,-1.62,5.9,9.03,'#a8373e');
    for(const x of [-3.33,2.13]){
      rect(x,-1.46,.035,8.68,'#fcc878');
      for(let j=0;j<21;j++)dot(x,-1.24+j*.41,.065,'#ffcf7f');
    }
    for(const [i,provider] of providers.entries()){
      const x=(i-1)*8.5;
      const height=state.desks.some(d=>d.provider===provider&&d.z>-5)?5.55:2.96;
      rect(x-4.1,-7.71,8.2,height,'#543534');
      rect(x-4,-7.62,8,height-.18,['#21443f','#343249','#193f43'][i]!);
      rect(x-1.85,-8.02,3.7,.72,'#1d1924');
      rect(x-1.85,-7.34,3.7,.045,colors[provider]);
      label(provider.toUpperCase(),x,-7.49,.45);
    }
    for(const d of state.desks){
      rect(d.x-1.25,d.z-.8,2.5,1.7,'#513935');rect(d.x-.62,d.z-.61,1.24,.55,'#201f28');
      rect(d.x-.52,d.z-.53,1.04,.37,d.agent?.status==='working'?colors[d.provider]:'#58636a');
      rect(d.x-1.25,d.z+.78,2.5,.12,'#32242b');
      rect(d.x-1.08,d.z-.63,.10,.56,colors[d.provider]);
      if(d.agent?.status==='working')glow(d.x,d.z-.35,1.24);
      const name=Array.from(d.name);
      label(name.length>13?name.slice(0,12).join('')+'…':d.name,d.x,d.z+.55,.38,2.24);
    }
    const {tree,tub,pool,arcade}=spots;
    for(const [x,z] of [[tree.x,tree.z],[pool.x,pool.z],[tub.x,tub.z],[arcade.x,arcade.z]] as const)glow(x,z,3.65);
    for(let i=0;i<5;i++){
      const x=tree.x-1.8+i*.75,z=tree.z+1.25+(i%2)*.44;
      rect(x,z,.63,.59,['#d75242','#64b19e','#ecb444'][i%3]!);
      rect(x+.25,z,.1,.59,'#ffe5a5');rect(x,z+.23,.63,.09,'#ffe5a5');
    }
    for(let i=0;i<4;i++)dot(tree.x,tree.z-i*.29,1.76-i*.33,['#204d3d','#286248','#367453','#45855c'][i]!);
    for(let i=0;i<26;i++){
      const a=i*2.4,r=.24+1.23*Math.sqrt(i/26);
      dot(tree.x+Math.cos(a)*r,tree.z-.28+Math.sin(a)*r,.092,['#ffe199','#fd806d','#9bdfd5'][(i+pattern)%3]!);
    }
    label('★',tree.x,tree.z-.96,.67);
    dot(tub.x,tub.z,2,'#51362e');dot(tub.x,tub.z,1.78,'#b98a64');dot(tub.x,tub.z,1.52,'#589fa2');
    for(let i=0;i<7;i++)dot(tub.x+Math.sin(i*4+time*.4)*1.1,tub.z-((time*.42+i*.37)%1.6),.14,'#e5f8ec66');
    rect(pool.x-2.45,pool.z-1.35,4.9,2.7,'#57382d');rect(pool.x-2.24,pool.z-1.16,4.48,2.32,'#357c62');
    for(const dx of [-2.19,0,2.19])for(const dz of [-1.11,1.11])dot(pool.x+dx,pool.z+dz,.14,'#242829');
    for(let i=0;i<6;i++)dot(pool.x+.4+(i%3)*.24,pool.z+(i%2)*.23,.11,['#f0c54c','#d75e54','#eeece2'][i%3]!);
    rect(arcade.x-.85,arcade.z-.88,1.7,1.76,'#352a43');rect(arcade.x-.63,arcade.z-.65,1.26,.74,'#446081');
    label('✦',arcade.x,arcade.z-.1,.54);dot(arcade.x-.36,arcade.z+.42,.12,'#ff8678');dot(arcade.x+.38,arcade.z+.42,.09,'#ffca77');
    label('Hot tub',tub.x,tub.z+2.48);label('Pool table',pool.x,pool.z+1.89);label('Arcade',arcade.x,arcade.z+1.4);
    const opened=[...people.values()].some(p=>p.z>6.6);
    rect(-1.05,8.13,2.1,.42,opened?'#c1dae0':'#50352c');
    if(opened)rect(-1.05,7.1,.21,1.24,'#563a30');
    for(const [id,p] of people){
      const target=motion.matches?p.route[p.route.length-1]:p.route[0];
      if(target){
        const f=motion.matches?1:Math.min(1,dt*5/(distance(p,target)||1));
        p.x+=(target.x-p.x)*f;p.z+=(target.z-p.z)*f;
        if(motion.matches)p.route=[];else if(f===1)p.route.shift();
      }else if(p.goal==='door'){people.delete(id);continue;}
      berry(p.x,p.z+(target?Math.sin(time*10)*.047:0),colors[p.desk.provider]);
    }
    if(state.walk){
      const down=(a:string,b:string)=>Number(keys.has(a)||keys.has(b));
      const dx=down('KeyD','ArrowRight')-down('KeyA','ArrowLeft'),dz=down('KeyS','ArrowDown')-down('KeyW','ArrowUp');
      const speed=dt*5/Math.max(1,Math.hypot(dx,dz));
      player.x=Math.max(-12.5,Math.min(12.5,player.x+dx*speed));player.z=Math.max(-8,Math.min(8,player.z+dz*speed));
      berry(player.x,player.z,'#f8cd7c');
    }
    const mark=Object.entries(spots).find(([k])=>k===selected)?.[1]??state.desks.find(d=>d.key===selected||d.agent?.id===selected);
    if(mark){c.strokeStyle='#ffe3a6';c.lineWidth=.09;c.beginPath();c.arc(mark.x,mark.z,1.55,0,Math.PI*2);c.stroke();}
  }
  canvas.onclick=e=>{
    if(state.suspended)return;
    const b=canvas.getBoundingClientRect(),pt={x:(e.clientX-b.left-ox)/scale,z:(e.clientY-b.top-oy)/scale};
    for(const [id,p] of people)if(distance(p,pt)<.55){select(id);return;}
    const [k,target]=nearest(pt);if(distance(target,pt)<2.45)select(k);
  };
  window.addEventListener('keydown',e=>{
    if(!state.walk||state.suspended||e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement)return;
    keys.add(e.code);if(e.code.startsWith('Arrow'))e.preventDefault();
    if(e.code==='KeyE'&&!e.repeat){const [k,target]=nearest(player);if(distance(player,target)<3.4)select(k);}
  },{signal:events.signal});
  window.addEventListener('keyup',e=>keys.delete(e.code),{signal:events.signal});
  window.addEventListener('blur',()=>keys.clear(),{signal:events.signal});
  frame=requestAnimationFrame(draw);
  return {update,focus(key){selected=key;if(key==='tree')pattern++;},dispose(){cancelAnimationFrame(frame);events.abort();canvas.remove();}};
}
