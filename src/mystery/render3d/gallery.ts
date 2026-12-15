import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { canAscend, climbPoint, DECK_Z as Z, onDeck, type CompiledMap } from '../core/map';
import { mistRooms } from '../core/haze';

type Track=<A extends {dispose():void}>(a:A)=>A;
export function gallery(m:CompiledMap,root:T.Group,roof:T.Group,track:Track) {
  const deck=m.def.deck, id=m.def.id;
  const brass=id==='manor'||id==='express', glass=id==='greenhouse';
  const trim=brass?0xffcb77:glass?0x5fffe1:0xffbf45;
  const floor=brass?0x873e32:glass?0x58d5e0:0x486483;
  const dark=brass?0x45232a:0x1a3247;
  const batches=new Map<number,T.BufferGeometry[]>();
  const box=(c:number,x:number,y:number,z:number,w:number,h:number,d:number,angle=0)=>{
    const b=new T.BoxGeometry(w,h,d);
    b.rotateY(angle);b.translate(x,y,z);
    if(!batches.has(c))batches.set(c,[]);
    batches.get(c)!.push(b);
  };
  const materials:T.Material[]=[];
  function finish(group:T.Group,fade=false) {
    for(const [c,parts] of batches) {
      const mat=track(c===trim?new T.MeshBasicMaterial({color:c}):new T.MeshLambertMaterial({color:c}));
      if(fade){mat.transparent=true;materials.push(mat);}
      const mesh=new T.Mesh(track(mergeGeometries(parts)!),mat);
      group.add(mesh);
      parts.forEach(p=>p.dispose());
    }
    batches.clear();
  }
  // Close the vertical step from each room to the lower adjacent roof.
  const heights=m.def.rooms.map(r=>r.outdoor?0:r.ceilingHeight??2.3);
  const at=(i:number)=>heights[m.roomIdx[i]!]??2.3;
  for(let i=0;i<m.cells.length;i++) {
    const h=at(i);
    if(h<=2.3)continue;
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]] as const) {
      const low=Math.max(2.3,at(i+dx+dy*m.w));
      if(low>=h)continue;
      const x=i%m.w+0.5+dx*0.5,y=Math.floor(i/m.w)+0.5+dy*0.5;
      box(0x48556a,x,(h+low)/2,y,dx?0.04:1,h-low,dy?0.04:1);
      box(dark,x,h-0.24,y,dx?0.16:1,0.18,dy?0.16:1);
    }
  }
  if(deck) {
    const [x,y,w]=deck.slabs[0]!;
    const rear=deck.slabs[deck.slabs.length-1]!;
    for(let z=y;z<rear[1]+rear[3];z+=3) {
      box(dark,x+w/2,7.28,z,w,0.34,0.22);
      box(glass?trim:0xffe4ac,x+w/2,7.08,z,w*0.45,0.06,0.14);
    }
  }
  finish(roof);
  for(const [x,y,w,h] of deck?.slabs??[]) {
    box(floor,x+w/2,Z-0.11,y+h/2,w,0.22,h);
    for(let i=x;i<x+w;i++) for(let j=y;j<y+h;j++){
      box(dark,i+0.5,Z+0.006,j,1,0.012,0.022);
      for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]] as const){
        if(onDeck(m,{x:i+0.5+dx,y:j+0.5+dy}))continue;
        const u=i+0.5+dx*0.5,v=j+0.5+dy*0.5;
        box(trim,u,Z-0.07,v,dx?0.06:1,0.07,dy?0.06:1);
        if(deck?.links.some(l=>Math.hypot(l.top.x-u,l.top.y-v)<1.8))continue;
        box(dark,u,Z+0.37,v,0.075,0.76,0.075);
        box(trim,u,Z+0.74,v,dx?0.085:1,0.08,dy?0.085:1);
      }
    }
  }
  finish(root,true);
  for(const l of deck?.links??[]) {
    const {bottom:b,top:t}=l;
    const angle=Math.atan2(t.x-b.x,t.y-b.y);
    if(l.kind==='ladder') {
      const p=climbPoint(l,0.4);
      for(const sign of [-1,1])box(trim,p.x+sign*0.51*Math.cos(angle),1.93,p.y-sign*0.51*Math.sin(angle),0.105,3.86,0.105);
      for(let k=1;k<=10;k++)box(dark,p.x,k*0.31,p.y,1,0.1,0.14,angle);
    } else if(canAscend(l)) {
      const w=id==='manor'?2.65:1.55;
      for(let k=0;k<15;k++){
        const a=climbPoint(l,k/15),p=climbPoint(l,(k+1)/15),y=Z*(k+1)/15;
        const heading=Math.atan2(p.x-a.x,p.y-a.y);
        box(dark,p.x,y-0.115,p.y,w,0.22,0.48,heading);
        box(trim,p.x,y,p.y,w,0.03,0.08,heading);
        for(const side of [-1,1]){
          const x=p.x+Math.cos(heading)*w*side/2,z=p.y-Math.sin(heading)*w*side/2;
          if(k%2===0)box(dark,x,y+0.36,z,0.07,0.72,0.07);
          box(trim,x,y+0.7,z,0.09,0.1,0.55,heading);
        }
      }
    } else {
      box(0x171829,t.x,Z+0.03,t.y,1.6,0.05,1.6);
      for(const s of [-1,1])box(trim,t.x+0.24*s,Z+0.07,t.y,0.65,0.04,0.14,s*0.7);
    }
    if(canAscend(l))for(const s of [-1,1])box(trim,b.x+0.24*s,0.03,b.y,0.65,0.04,0.14,-s*0.7);
  }
  finish(root);
  const dust:number[]=[];
  for(const room of m.def.rooms) {
    if(!(room.outdoor||mistRooms.test(room.id)||(id==='express'&&room.id==='tickets')))continue;
    const [x,y,w,h]=room.rect;
    for(let k=0;k<w*h*0.55;k++)dust.push(x+(k*1.618)%w,(k*0.741)%(room.ceilingHeight??3),y+(k*2.421)%h);
  }
  const geo=track(new T.BufferGeometry());
  geo.setAttribute('position',new T.Float32BufferAttribute(dust,3));
  const particles=new T.Points(geo,track(new T.PointsMaterial({size:glass?0.065:0.045,color:glass?0x73ffbb:0xf4faff,transparent:true,opacity:0.55,depthWrite:false})));
  root.add(particles);
  return (t:number,fade:boolean)=>{
    particles.position.set(Math.sin(t*0.33)*0.6,Math.sin(t*0.54)*0.42,0);
    for(const mat of materials) {mat.opacity=fade?0.19:glass&&mat instanceof T.MeshLambertMaterial?0.62:1;mat.depthWrite=!fade;}
  };
}
