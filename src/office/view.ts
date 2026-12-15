import * as T from 'three';
import { createBerry } from '../mystery/characters/rig3d';
import { lookFor } from '../render/seasonal';
import { engine } from '../mystery/audio/engine';
import { sfx } from '../mystery/audio/sfx';
import { colors, spots, type Desk, type OfficeState, type OfficeView, type Point, type Spot } from './model';
import { buildCabinet } from './cabinetModel';
import { buildDesk } from './desk';
import { buildLounge } from './lounge';
import { lodge } from './lodge';

type Person = {
  rig: ReturnType<typeof createBerry>; route: Point[]; goal: string; seated: number; tag: HTMLButtonElement;
  desk: Desk; until: number; slot: number;
};
const clamp = T.MathUtils.clamp;
const distance = (a: Point,b: Point) => Math.hypot(a.x-b.x,a.z-b.z);
function sound(key:string) {
  const c=engine.ctx,b=engine.buses;
  if(!c||!b) return;
  const t=c.currentTime+0.01;
  if(key==='door'||key==='tree') [659,988,1318].forEach((f,i)=>engine.bell(b.sfx,f,t+0.13*i,0.18));
  else if(key==='tub') {
    engine.tone(b.sfx,570,t,0.16,0.13,'triangle',1100);
    engine.noiseHit(b.sfx,t+0.13,0.4,0.16,2200);
  } else if(key==='pool') for(const dt of [0,0.23,0.29,0.42]) engine.tone(b.sfx,620,t+dt,0.06,0.22,'triangle',170);
  else if(key==='window') engine.noiseHit(b.sfx,t,0.32,0.28,480);
  else sfx.play('ui.open');
}
export function mountOffice(host: HTMLDivElement, initial: OfficeState, select:(key:string)=>void): OfficeView {
  const renderer = new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});
  renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.toneMapping=T.ACESFilmicToneMapping; renderer.toneMappingExposure=1.15;
  renderer.shadowMap.enabled=true; renderer.shadowMap.type=T.PCFSoftShadowMap;
  const canvas=renderer.domElement; canvas.style.touchAction='none'; host.append(canvas);
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(43,1,0.05,135);
  const house=lodge(scene), lounge=buildLounge(house.root);
  buildCabinet(house.root);
  const player=createBerry(lookFor('daniel','#ffb378'),{quality:'medium'});
  scene.add(player.group);
  const people=new Map<string,Person>(), furniture=new Map<string,ReturnType<typeof buildDesk>>();
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let state=initial,t=0,pattern=0,impact=-5,chime=-8;
  let yaw=0.08,tilt=0.64,zoom=1,heading=0,pitch=-0.07,first=true,vertical=0;
  const center=new T.Vector3(0,1.1,0), target=center.clone(), avatar=new T.Vector3(1.9,0,5.5);
  const aim=new T.Vector3(), eye=new T.Vector3();
  const keys=new Set<string>();
  function update(next:OfficeState){
    if(state.walk!==next.walk) keys.clear();
    state=next;
    for(const [key,desk] of furniture) desk.root.visible=next.desks.some(d=>d.key===key);
    for(const d of next.desks) {
      if(!furniture.has(d.key)) furniture.set(d.key,buildDesk(house.root,d));
      const desk=furniture.get(d.key)!;
      desk.root.position.set(d.x,0,d.z); desk.update(d);
      const a=d.agent;
      if(!a)continue;
      let p=people.get(a.id);
      if(!p){
        const rig=createBerry(lookFor(d.name==='Bot Builder'?'builder':d.name.toLowerCase(),colors[d.provider]),{quality:'medium'});
        rig.group.position.set(0,0,9.5); rig.group.userData.pick=a.id;
        scene.add(rig.group);
        const tag=document.createElement('button'); tag.className='lodge-tag';
        tag.append(document.createElement('b'),document.createElement('small'));
        tag.onclick=()=>select(a.id); tag.setAttribute('aria-label','Inspect '+d.name);
        host.append(tag);
        p={rig,route:[],goal:'',seated:0,desk:d,tag,until:0,slot:people.size};
        people.set(a.id,p);
        if(t-chime>2){sound('door');chime=t;}
      }
      p.desk=d;
      p.tag.style.setProperty('--provider',colors[a.provider]);
      p.tag.dataset.status=a.status;
      p.tag.title=[d.name,a.provider,a.model,a.effort].join(' · ');
    }
    for(const p of people.values()) {
      const d=p.desk, a=d.agent!;
      const active=next.desks.some(x=>x.agent?.id===a.id);
      const goal=!active?'door':a.status==='working'?d.key:next.pauseAt??(p.slot%2?'pool':'tub');
      if(goal===p.goal)continue;
      const pos=p.rig.group.position, route:Point[]=[];
      // Route round the tree and along the empty aisle in front of the bays.
      if(pos.z>7) route.push({x:0,z:6.25});
      const aisle=d.x<0?-4.25:2.1;
      const south=pos.z>0;
      if(goal===d.key) {
        if(south) route.push({x:aisle,z:5.85},{x:aisle,z:-1.95});
        route.push({x:d.x,z:-1.95},{x:d.x,z:d.z+0.94});
      } else if(goal==='door'){
        if(!south)route.push({x:pos.x,z:-1.9},{x:aisle,z:-1.9},{x:aisle,z:6});
        route.push({x:0,z:6.3},{x:0,z:10});
      } else {
        const lane=goal==='pool'?2.1:-4.3;
        if(!south)route.push({x:pos.x,z:-1.9},{x:lane,z:-1.9});
        else route.push({x:lane,z:6});
        route.push({x:lane,z:3.35},goal==='pool'?{x:5.75,z:3.2+p.slot%3*0.54}:{x:-7.9-p.slot%3*0.76,z:3});
      }
      p.route=route;p.goal=goal;p.until=t+3.2;
    }
  }
  update(initial);
  function focus(key:string) {
    const d=state.desks.find(d=>d.key===key||d.agent?.id===key);
    const spot=spots[key as Spot]??d;
    if(!spot){
      center.set(0,1.1,0); zoom=1; tilt=0.64; yaw=0.08;
      return;
    }
    sound(key);
    if(key==='tree')pattern++;
    if(key==='window')impact=t;
    lounge.activate(key,t);
    const p=people.get(key)?.rig.group.position??spot;
    center.set(p.x,key==='tree'?2.4:key==='arcade'?1.85:1.3,p.z);
    zoom=key==='arcade'?0.16:d?0.29:0.42;
    tilt=key==='arcade'?0.08:d?0.28:0.52;
    yaw=key==='window'?Math.PI/2:d?-0.32:0;
  }
  const resize=new ResizeObserver(()=>{
    const w=host.clientWidth,h=host.clientHeight;
    if(!w||!h)return;
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));renderer.setSize(w,h);
    camera.aspect=w/h;
    if (scene.fog instanceof T.FogExp2) scene.fog.density=0.012*Math.min(1, camera.aspect/1.5);
    camera.updateProjectionMatrix();
  });
  resize.observe(host);
  const events=new AbortController(), signal=events.signal;
  const ray=new T.Raycaster();
  function pick(x:number,y:number) {
    const r=canvas.getBoundingClientRect();
    ray.setFromCamera(new T.Vector2((x-r.left)*2/r.width-1,1-(y-r.top)*2/r.height),camera);
    for(const hit of ray.intersectObjects(scene.children,true)){
      let n:T.Object3D|null=hit.object, key='';
      while(n){ if(!n.visible){key='';break;} key ||= n.userData.pick; n=n.parent; }
      if(key)return key;
    }
    return '';
  }
  let startX=0,startY=0,drag=false,move=false;
  canvas.oncontextmenu=e=>e.preventDefault();
  canvas.onpointerdown=e=>{startX=e.clientX;startY=e.clientY;drag=true;move=false;canvas.setPointerCapture(e.pointerId);};
  canvas.onpointermove=e=>{
    if(!drag)return;
    if(Math.hypot(e.clientX-startX,e.clientY-startY)>4)move=true;
    if(state.walk){heading+=e.movementX*0.006;pitch=clamp(pitch-e.movementY*0.005,-1.18,1.08);}
    else if(e.shiftKey||e.buttons===2) {center.x-=e.movementX*0.025*zoom;center.z-=e.movementY*0.025*zoom;}
    else{yaw-=e.movementX*0.005;tilt=clamp(tilt+e.movementY*0.004,0.08,1.52);}
  };
  canvas.onpointerup=e=>{drag=false;if(!move)select(pick(e.clientX,e.clientY));};
  canvas.onwheel=e=>{e.preventDefault(); if(!state.walk) zoom=clamp(zoom*Math.exp(e.deltaY*0.001),0.12,1.6);};
  window.addEventListener('keydown',e=>{
    if(state.suspended||!state.walk||e.target instanceof HTMLInputElement)return;
    keys.add(e.code);
    if(e.repeat)return;
    if(e.code==='KeyC')first=!first;
    if(e.code==='Space'){e.preventDefault();if(avatar.y===0)vertical=6.5;}
    if(e.code==='KeyE'){
      const near=[...Object.entries(spots),...state.desks.map(d=>[d.key,d] as const)].sort((a,b)=>distance(a[1],avatar)-distance(b[1],avatar))[0]!;
      if(distance(near[1],avatar)<3.4)select(near[0]);
    }
  },{signal});
  window.addEventListener('keyup',e=>keys.delete(e.code),{signal});
  window.addEventListener('blur',()=>keys.clear(),{signal});
  function walkable(x:number,z:number){
    if(Math.abs(x)>12.56||Math.abs(z)>7.98||distance({x,z},spots.tree)<2||distance({x,z},spots.tub)<2.42)return false;
    if(Math.abs(x-8.5)<2.5&&Math.abs(z-3.6)<1.52)return false;
    if(Math.abs(x-4.4)<1.2&&Math.abs(z+0.1)<1.1)return false;
    return !state.desks.some(d=>Math.abs(d.x-x)<1.38&&z>d.z-0.86&&z<d.z+1.5);
  }
  function cameraStep(dt:number){
    player.group.visible=state.walk&&!first;
    if(state.walk) {
      const axis=(a:string,b:string)=>Number(keys.has(a))-Number(keys.has(b));
      heading+=axis('ArrowRight','ArrowLeft')*dt*2.3;
      const v=new T.Vector3(axis('KeyD','KeyA'),0,axis('KeyS','KeyW')).normalize().applyAxisAngle(new T.Vector3(0,1,0),-heading).multiplyScalar(dt*5.5);
      if(walkable(avatar.x+v.x,avatar.z))avatar.x+=v.x;
      if(walkable(avatar.x,avatar.z+v.z))avatar.z+=v.z;
      vertical-=18*dt; avatar.y=Math.max(0,avatar.y+vertical*dt);
      player.group.position.copy(avatar);player.group.rotation.y=Math.PI-heading;player.update(dt,{moving:v.lengthSq()>0});
      eye.copy(avatar);eye.y+=1.65;
      const dir=new T.Vector3(Math.sin(heading)*Math.cos(pitch),Math.sin(pitch),-Math.cos(heading)*Math.cos(pitch));
      aim.copy(eye).addScaledVector(dir,3);
      if(!first) for(let i=0;i<32;i++){
        if(!walkable(eye.x-dir.x*0.1,eye.z-dir.z*0.1))break;
        eye.addScaledVector(dir,-0.1);eye.y+=0.045;
      }
    } else {
      target.lerp(center,reduced?1:1-Math.exp(-dt*7));
      const r=Math.max(27,45/camera.aspect)*zoom;
      aim.copy(target);
      eye.set(Math.sin(yaw)*Math.cos(tilt),Math.sin(tilt),Math.cos(yaw)*Math.cos(tilt)).multiplyScalar(r).add(target);
    }
    camera.position.lerp(eye,reduced||!t||state.walk?1:1-Math.exp(-dt*7));
    camera.lookAt(aim);camera.updateMatrixWorld();
  }
  cameraStep(0);
  function step(dt:number) {
    let entering=false;
    const boxes: {x:number;y:number}[]=[];
    const width=Math.min(186,host.clientWidth*.45),height=38;
    const top=host.clientWidth<=600?114:73;
    for(const [id,p] of people) {
      const pos=p.rig.group.position, next=p.route[0],d=p.desk;
      if(next){
        const dx=next.x-pos.x,dz=next.z-pos.z,len=Math.hypot(dx,dz),f=reduced?1:Math.min(1,dt*5.8/(len||1));
        pos.x+=dx*f;pos.z+=dz*f;
        p.rig.group.rotation.y=Math.atan2(dx,dz);
        if(f===1)p.route.shift();
      } else if(p.goal==='door') {
        scene.remove(p.rig.group);p.rig.dispose();p.tag.remove();people.delete(id);continue;
      } else p.rig.group.rotation.y=p.goal==='pool'?1.57:p.goal==='tub'?0:Math.PI;
      entering ||= pos.z>6.15;
      const sit=!next&&p.goal===d.key;
      p.seated=T.MathUtils.damp(p.seated,sit?1:0,10,dt);
      pos.y=p.seated*0.38+(!next&&p.goal==='tub'?0.42+0.07*Math.sin(t*3):0);
      p.rig.group.scale.y=1-p.seated*0.17;
      p.rig.update(dt,{moving:!!next,emote:!next&&p.goal==='tub'?'wave':null});
      const v=pos.clone();v.y+=1.95;v.project(camera);
      const projectedX=(v.x+1)*host.clientWidth/2,projectedY=(1-v.y)*host.clientHeight/2;
      const x=clamp(projectedX,width/2+3,host.clientWidth-width/2-3);
      let y=projectedY;
      const collides=(py:number)=>boxes.some(b=>Math.abs(x-b.x)<width+4&&Math.abs(py-b.y)<height);
      while(collides(y)&&y>top+height)y-=height;
      if(y<top+height||collides(y)){
        y=Math.max(top+height,projectedY);
        while(collides(y))y+=height;
      }
      p.tag.hidden=v.z>1||v.z< -1||Math.abs(v.x)>1||Math.abs(v.y)>1||y>host.clientHeight-52||p.goal==='door';
      if(p.tag.hidden)continue;
      boxes.push({x,y});
      const a=d.agent!;
      const quip=state.quips&&p.until>t?(p.goal==='tub'?'Bubble break!':p.goal==='pool'?'Corner pocket!':'Fresh context, fresh snow.'):'';
      const title=d.name+' · '+a.model,detail=quip||a.status+' · '+a.effort;
      if(p.tag.firstChild!.textContent!==title)p.tag.firstChild!.textContent=title;
      if(p.tag.lastChild!.textContent!==detail)p.tag.lastChild!.textContent=detail;
      p.tag.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-100%)';
    }
    return entering;
  }
  let frame=0,last=performance.now();
  function render(now:number) {
    frame=requestAnimationFrame(render);
    const dt=Math.min(0.1,(now-last)/1000); last=now;
    if(state.suspended||document.hidden)return;
    t+=dt;cameraStep(dt);
    house.tick(t,dt,camera.position,state.walk,step(dt),reduced,pattern,impact);
    lounge.tick(t,reduced);renderer.render(scene,camera);
  }
  frame=requestAnimationFrame(render);
  return {update,focus,dispose(){
    cancelAnimationFrame(frame);resize.disconnect();events.abort();
    for(const p of people.values()){p.rig.dispose();p.tag.remove();}
    player.dispose();
    house.root.traverse(n=>{
      if(n instanceof T.Mesh||n instanceof T.Points||n instanceof T.Line){
        n.geometry.dispose();
        for(const m of Array.isArray(n.material)?n.material:[n.material]){m.map?.dispose();m.dispose();}
      }
    });
    renderer.dispose();canvas.remove();
  }};
}
