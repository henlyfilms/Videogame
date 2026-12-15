import { roomAt, type CompiledMap } from './map';
import type { Vec2 } from './types';

export const mistRooms = /engine|boiler|cellar|crypt|conservatory|garden|observation|fern|dome|coupling|reactor|water|hull|courtyard/;
export function hazeAt(m:CompiledMap,p:Vec2) {
  const def=m.def;
  if(def.id==='lobby')return 0;
  const room=m.roomById.get(roomAt(m,p)??'');
  const base=def.id==='manor'?0.38:def.id==='express'?0.24:0.06;
  return Math.min(1,base+(room?.outdoor?0.56:mistRooms.test(room?.id??'')?0.46:0));
}
export function beamMist(m:CompiledMap,p:Vec2,angle:number,range:number){
  let amount=hazeAt(m,p);
  for(let d=1;d<range;d+=1.5)amount=Math.max(amount,hazeAt(m,{x:p.x+d*Math.cos(angle),y:p.y+d*Math.sin(angle)}));
  return amount;
}
