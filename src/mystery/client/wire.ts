import { Cell, DECK_Z, INTERACT_RANGE, PLAYER_RADIUS, canAscend } from '../core/map';
import type { FrameData } from '../render2d/renderer';

type Line=(x:number,y:number,z:number,u:number,v:number,w:number,c:number)=>void;
export function collisionLines(f:FrameData,line:Line){
  const m=f.map;
  function outline(x:number,y:number,w:number,h:number,z:number,top:number,c:number,round=false) {
    if(Math.abs(x-f.focus.x)>19+w/2||Math.abs(y-f.focus.y)>19+h/2)return;
    const n=round?24:4;
    const point=(i:number)=>{
      const a=i*Math.PI*2/n;
      return [x+w/2*(round?Math.cos(a):i%4===1||i%4===2?1:-1),
        y+h/2*(round?Math.sin(a):i%4<2?-1:1)] as const;
    };
    for(let i=0;i<n;i++){
      const [a,b]=point(i),[u,v]=point(i+1);
      line(a,b,z,u,v,z,c);
      line(a,b,top,u,v,top,c);
      if(!round||i%6===0)line(a,b,z,a,b,top,c);
    }
  }
  for(const i of m.walls){
    const x=i%m.w,y=Math.floor(i/m.w);
    if(Math.abs(x-f.focus.x)>19||Math.abs(y-f.focus.y)>19)continue;
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]] as const){
      if(m.cells[i+dx+dy*m.w]===Cell.Void)continue;
      const a=x+0.5+dx/2,b=y+0.5+dy/2;
      line(a-dy/2,b-dx/2,0.04,a+dy/2,b+dx/2,0.04,0xf06291);
      line(a-dy/2,b-dx/2,0.04,a-dy/2,b-dx/2,2.3,0xf06291);
      line(a-dy/2,b-dx/2,2.3,a+dy/2,b+dx/2,2.3,0xf06291);
    }
  }
  for(const p of m.def.props)if(p.solid){
    const k=p.kind==='crate'||p.kind==='cart'?0.9:1;
    outline(p.x,p.y,(p.w??1)*k,(p.h??1)*k,0.02,p.topZ??2.3,0xffb638,p.kind==='roundTable'||p.kind==='barrel');
  }
  for(const [x,y,w,h] of m.def.deck?.slabs??[])outline(x+w/2,y+h/2,w,h,DECK_Z-0.2,DECK_Z,0x50bfff);
  for(const l of m.def.deck?.links??[]){
    if(canAscend(l))outline(l.bottom.x,l.bottom.y,INTERACT_RANGE*2,INTERACT_RANGE*2,0.05,0.2,0x5affde,true);
    outline(l.top.x,l.top.y,INTERACT_RANGE*2,INTERACT_RANGE*2,DECK_Z,DECK_Z+0.2,0x5affde,true);
  }
  for(const p of f.players)outline(p.pos.x,p.pos.y,2*PLAYER_RADIUS,2*PLAYER_RADIUS,p.z??0,(p.z??0)+1.1,0x9eff50,true);
}
