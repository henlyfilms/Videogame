import * as T from 'three';
import {group, box, ball, cyl, mesh, glow} from './kit';
import {spots} from './model';

const brass = '#ceaa62';
const clamp = (n: number) => Math.max(0, Math.min(1, n));

export function buildLounge(parent: T.Group) {
  const tub = group(parent, spots.tub.x, 0, spots.tub.z, 'tub');
  const pool = group(parent, spots.pool.x, 0, spots.pool.z, 'pool');
  const hoop = (p: T.Object3D, radius: number, tube: number, color: string | T.Material, y: number) => {
    const ring = mesh(p, new T.TorusGeometry(radius, tube, 8, 48), color, 0, y, 0);
    ring.rotation.x = Math.PI / 2;
    return ring;
  };
  cyl(tub, '#74462f', 0, .5, 0, 2.08, 1);
  const stave = new T.BoxGeometry(.386, .92, .12);
  for (let i=0; i<34; i++) {
    const a = i*2*Math.PI/34;
    mesh(tub, stave, ['#ba794b','#ad6740','#c38351'][i%3]!, 2.05*Math.sin(a), .5, 2.05*Math.cos(a)).rotation.y=a;
  }
  for (const y of [.23,.73]) hoop(tub,2.11,.035,'#535951',y);
  hoop(tub,2.05,.11,'#e2aa70',.99);
  cyl(tub,new T.MeshStandardMaterial({color:'#46c7be', emissive:'#0f6865',emissiveIntensity:.4,roughness:.21}),0,.865,0,1.99,.03);
  // The barrel core ends below the water, leaving the inner lip visible.
  tub.children[0]!.scale.y=.82;
  tub.children[0]!.position.y=.41;
  const ducks = [-1,1].map((side,i) => {
    const d=group(tub,side*.75,.99,i*.58-.28);
    d.rotation.y=side*.65;
    ball(d,'#ffcd40',0,0,0,.2).scale.set(1,.82,1.3);
    ball(d,'#ffda51',0,.18,.13,.145);
    ball(d,'#fa842f',0,.155,.266,.09).scale.set(1,.42,.85);
    for(const x of [-.09,.09]) ball(d,'#312923',x,.21,.224,.026);
    const ring=hoop(tub,.28,.017,glow('#a7e9d8'),.899);
    ring.position.x=d.position.x; ring.position.z=d.position.z;
    return {d,ring};
  });
  const mist = new T.MeshBasicMaterial({color:'#d6fff3',transparent:true,opacity:.19,depthWrite:false});
  const droplets = Array.from({length:12},(_,i)=>{
    const a=i*2.4;
    return ball(tub,i%3===0?mist:'#a9ece0',Math.sin(a)*1.5,.9,Math.cos(a)*1.4,i%3===0?.12:.046);
  });

  for(const x of [-1.78,1.78]) for(const z of [-.87,.87]){
    cyl(pool,'#67432e',x,.39,z,.13,.78,.2);
    cyl(pool,brass,x,.095,z,.17,.12);
  }
  box(pool,'#634634',0,.83,0,4.5,.34,2.5);
  box(pool,'#197866',0,.999,0,4.23,.042,2.24);
  for(const s of [-1,1]){
    box(pool,'#99734d',s*2.16,1.038,0,.16,.13,2.26);
    for(const x of [-1.06,1.06]) box(pool,'#99734d',x,1.038,s*1.16,1.88,.13,.16);
    for(const x of [-2.1,0,2.1]){
      cyl(pool,brass,x,1.063,s*1.1,.154,.07);
      cyl(pool,'#1c2928',x,1.102,s*1.1,.119,.012);
    }
  }
  const lamp=group(pool,0,2.9,-.76);
  cyl(lamp,'#255447',0,0,0,.44,.27,.17);
  cyl(lamp,glow('#fff2bf'),0,-.14,0,.403,.016);
  cyl(lamp,brass,0,.56,0,.025,.89);
  const cue=cyl(pool,'#dbc29a',-1.89,1.12,0,.032,1.46,.018);
  cue.rotation.z=-Math.PI/2;
  const spare=cyl(pool,'#dab282',-.65,1.14,1.19,.026,2.13,.016);
  spare.rotation.z=Math.PI/2;
  const white=ball(pool,'#ffefd6',-1.04,1.11,0,.09);
  const colors=['#c34743','#e9b349','#3a75b6','#252c30','#d7813a','#68437c'];
  const balls=colors.map((color,i)=>{
    const row=i===0?0:i<3?1:2;
    const z=(i-row*(row+1)/2-row/2)*.185;
    const x=.27+row*.162;
    const piece=group(pool,x,1.11,z);
    ball(piece,i%2?'#fff0ce':color,0,0,0,.09);
    if(i%2) mesh(piece,new T.SphereGeometry(.091,16,6,0,Math.PI*2,1.12,.9),color,0,0,0).rotation.z=.4;
    return {piece,x,z};
  });
  let splash=-Infinity, shot=-Infinity;
  return {
    activate(spot:string,t:number){ if(spot==='tub') splash=t; if(spot==='pool') shot=t; },
    tick(t:number,reduced:boolean){
      const age=t-splash;
      ducks.forEach(({d,ring},i)=>{
        const phase=reduced?0:t*1.9+i;
        const hop=age>=0&&age<1&&!reduced?Math.sin(age*Math.PI)*.51:0;
        d.position.y=.99+.033*Math.sin(phase)+hop;
        d.rotation.z=.065*Math.sin(phase);
        ring.scale.setScalar(1.2+.22*Math.sin(phase)+hop*1.7);
      });
      droplets.forEach((b,i)=>{
        const phase=reduced?.4:(t*.62+i*.37)%1;
        const steam=i%3===0;
        b.position.y=.905+phase*(steam?.66:.12)+(age<.85&&!reduced?Math.sin(age/.85*Math.PI)*.46:0);
        b.scale.setScalar(.22+Math.sin(phase*Math.PI)*.87);
        if(steam)b.scale.y*=1.55;
      });
      const a=t-shot;
      const live=a>=0&&a<3.4;
      const travel=live?clamp((a-.22)/.34):0;
      cue.position.x=-1.89+(live&&a<.45?(a<.2?-a: .18*(1-clamp((a-.2)/.25))):0);
      white.position.x=-1.04+travel*1.14;
      balls.forEach(({piece,x,z},i)=>{
        const u=live?clamp((a-.56-i*.022)/1.25):0;
        const ease=1-(1-u)**2;
        const pocket=i===2;
        piece.position.set(x+ease*(pocket?2.1-x:.17+i*.16),1.11-(pocket?clamp((u-.85)/.15)*.29:0),z+ease*(pocket?1.1-z:(i%2?-.1:.1)*(i+1)));
        piece.visible=!pocket||u<.98;
      });
    }
  };
}
