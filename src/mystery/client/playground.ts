import type { Settings } from '../core/settings';
import type { MapId, ModeId, ViewMode, RoleId } from '../core/types';
export type Gear=Settings['murdererWeapon']|Settings['sheriffWeapon'];
export interface LabOptions {
  map:MapId;
  mode:ModeId;
  view:ViewMode;
  floor:0|1;
  role:RoleId;
  gear:Gear;
  zero:boolean;
  wire:boolean;
  fog:number;
  moving:boolean;
}
export interface PanelProps {
  options: LabOptions;
  update(patch:Partial<LabOptions>):void;
  command(action:'reset'|'countdown'|'entry'|'jump'|'restart'):void;
  telemetry:string;
}
export const playground=new URLSearchParams(typeof location==='undefined'?'':location.search).get('sandbox')==='mystery';
export const lab: LabOptions={map:'hq',mode:'classic',view:'3d-fp',floor:0,role:'crewmate',gear:'melee',zero:true,wire:false,fog:0.35,moving:false};
