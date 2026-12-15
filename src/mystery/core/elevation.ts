import { DECK_Z, supportHeight, type CompiledMap } from './map';
import type { Elevation, Vec2 } from './types';

export function grounded(): Elevation {
  return {z:0,vz:0,grounded:true,coyote:0.1,buffered:0,landed:0,floor:0};
}
export function jump(e: Elevation) { e.buffered = 0.1; }

/** Same fixed-size vertical steps on the predicting client and authoritative host. */
export function advanceElevation(map:CompiledMap, pos:Vec2, e:Elevation, delta:number) {
  let dt=Math.min(0.25,delta);
  const support=supportHeight(map,pos,e.z);
  if(e.floor && support<DECK_Z) e.floor=0;
  while(dt>0){
    const step=Math.min(dt,1/120);
    if(e.buffered>0 && (e.grounded||e.coyote>0)){
      e.vz=6.9; e.grounded=false; e.buffered=e.coyote=0;
    }
    e.buffered=Math.max(0,e.buffered-step);
    e.coyote=Math.max(0,e.coyote-step);
    e.landed=Math.max(0,e.landed-step);
    e.vz-=19*step;
    e.z+=e.vz*step;
    if(e.z<=support && e.vz<=0){
      if(!e.grounded && e.vz< -2) e.landed=0.17;
      e.vz=0;e.z=support;e.grounded=true;e.coyote=0.1;
    }else e.grounded=false;
    dt-=step;
  }
}
