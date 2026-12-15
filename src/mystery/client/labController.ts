import { grounded } from '../core/elevation';
import { DECK_Z, moveCircle, onDeck, touches, PLAYER_RADIUS } from '../core/map';
import { teamOf } from '../core/roles';
import type { PlayerState, Vec2 } from '../core/types';
import type { Room } from '../server/room';
import { lab, type PanelProps } from './playground';
import { runtime } from './runtime';
import { localPractice, useMystery } from './store';

const sheriff=()=>['plasma','revolver','taser'].includes(lab.gear);
const anchors=new Map<string,Vec2>();
let initialized:Room|undefined;

export function restartLab(){
  const state=useMystery.getState();
  if (!state.sandbox) return;
  if (state.room) {
    state.leave();
    useMystery.setState({ sandbox: true });
  }
  lab.floor=0;
  initialized=undefined;
  state.startFreeplay({map:lab.map,mode:lab.mode,role:lab.role});
}

function place(p:PlayerState,pos:Vec2,floor:0|1){
  delete p.transit;
  Object.assign(p,grounded(),{alive:true,diedAt:null,ejected:false,stunnedUntil:0,inVent:null,corrected:1,
    pos:{x:pos.x,y:pos.y},floor,z:floor*DECK_Z,activeTask:null});
}

function resetTargets(r:Room,p:PlayerState){
  const st=r.match!,m=r.ctx!.map;
  st.bodies=[];st.projectiles=[];st.gunDrop=null;
  anchors.clear();
  const heading = runtime.cameraYaw ?? runtime.aimFacing ?? runtime.local.facing;
  for (const id of st.order.filter(id=>id!==p.id)){
    const dummy=st.players[id]!;
    const a=heading+[0,0.78,-0.78][anchors.size]!;
    const range=anchors.size?2.6:p.role==='murderer'?1.25:3.2;
    const pt=moveCircle(m,p.pos,Math.cos(a)*range,Math.sin(a)*range,undefined,undefined,p.z);
    place(dummy,pt,p.floor);
    dummy.role=p.role==='sheriff'?'murderer':st.hns?'hider':'crewmate';
    dummy.team=teamOf(dummy.role);
    dummy.hasGun=false;
    dummy.moving=false;
    anchors.set(id,pt);
  }
}

function equip(r:Room,p:PlayerState) {
  p.role=lab.role;p.team=teamOf(p.role);p.hasGun=lab.role==='sheriff';
  p.flashlightOn=lab.mode==='lightsout'&&p.team!=='murderers';
  p.battery=1;p.killCd=p.gunCd=0;
  if(lab.gear==='plasma'||lab.gear==='revolver'||lab.gear==='taser')r.settings.sheriffWeapon=lab.gear;
  else {
    r.settings.murdererWeapon=lab.gear;
    r.settings.knifeThrow=lab.gear==='dual'||lab.gear==='throw';
  }
  useMystery.setState({room:r.info(),matchView:lab.view});
}

export const updateLab:PanelProps['update']=patch=>{
  Object.assign(lab,patch);
  if(patch.gear)lab.role=sheriff()?'sheriff':'murderer';
  if(patch.role==='sheriff'&&!sheriff())lab.gear='revolver';
  if(patch.role==='murderer'&&sheriff())lab.gear='melee';
  if(patch.mode)lab.role=lab.mode==='hideseek'?'seeker':'crewmate';
  if(patch.map||patch.mode)return restartLab();
  const r=localPractice();
  if(!r?.match||!r.ctx)return;
  const p=r.match.players[r.hostId]!;
  // Reflect controlled inputs synchronously, including between server snapshots.
  useMystery.setState({room:r.info(),matchView:lab.view});
  if(patch.floor!==undefined){
    const l=r.ctx.map.def.deck!.links[0]!;
    place(p,lab.floor?l.top:l.bottom,lab.floor);
    runtime.local.pos={...p.pos};
  }
  if(patch.gear||patch.role)equip(r,p);
  if(patch.gear||patch.role||patch.floor!==undefined||patch.moving!==undefined)resetTargets(r,p);
};

export const labCommand:PanelProps['command']=action=>{
  const r=localPractice();
  if(action==='restart')return restartLab();
  if(!r?.match||!r.ctx)return;
  const st=r.match,p=st.players[r.hostId]!;
  if(action==='entry')return updateLab({floor:0});
  if(action==='jump')return useMystery.getState().act({a:'jump'});
  if(action==='countdown' || action==='pedestal'){
    if(st.hns){useMystery.getState().toast('Switch to Classic or Lights Out for meetings');return;}
    // All four maps have clear ground west of the pedestal. Starting a
    // collision sweep at the centre can trap the player inside its table.
    const button = r.ctx.map.emergency!;
    place(p, { x: button.x - 1.56, y: button.y }, 0);
    p.facing = runtime.local.facing = 0;
    if (lab.view !== '2d') runtime.requestedYaw = 0;
    if (action === 'pedestal' && st.emergencyReadyAt <= st.t) st.emergencyReadyAt = st.t + 4;
    runtime.local.pos={...p.pos};
    if (action === 'pedestal') return;
    st.emergencyReadyAt=0;p.emergencyLeft=1;
    useMystery.getState().act({a:'emergency'});
  }
  if(action==='reset'){
    if(!p.alive)place(p,r.ctx.map.def.spawn,0);
    equip(r,p);
    resetTargets(r,p);
  }
};

export function targetReadout() {
  const r = localPractice();
  if (!r?.match) return '';
  const { players, t } = r.match;
  const targets = Object.values(players).filter(p => p.id !== r.hostId);
  return `Targets down ${targets.filter(p => !p.alive).length} · stunned ${targets.filter(p => p.stunnedUntil > t).length}`;
}

export function pumpLab() {
  const r=localPractice();
  if(!r)return;
  if(r.stage==='countdown')r.countdownEnds=r.time;
  if(!r.match||!r.ctx)return;
  const st=r.match;
  if(st.phase==='intro'){st.phaseEnds=st.t;return;}
  if(st.phase!=='play')return;
  const p=st.players[r.hostId]!,m=r.ctx.map;
  if(initialized!==r){
    initialized=r;
    place(p,m.def.spawn,0);
    runtime.local.pos={...p.pos};
    if(st.hns)st.hns.hideUntil=0;
    equip(r,p);
    resetTargets(r,p);
  }
  if(lab.zero)p.killCd=p.gunCd=p.abilityCd=0;
  if(lab.moving)for(const [id,anchor] of anchors){
    const q=st.players[id]!;
    if(!q.alive||q.stunnedUntil>st.t)continue;
    const pt=moveCircle(m,anchor,Math.sin(st.t*2)*0.82,Math.cos(st.t*2)*0.54,undefined,undefined,q.z);
    if(!q.floor||onDeck(m,pt))q.pos=pt;
    q.moving=true;
  }
  lab.floor=p.floor;
  p.collidingProp=m.def.props.find(q=>q.solid && (q.topZ??0)>=p.z && touches(q,p.pos.x,p.pos.y,PLAYER_RADIUS+0.04))?.kind;
}
