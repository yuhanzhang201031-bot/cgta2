import {rotorPads} from './rotorState';

/** A self-contained arcade hover objective for the fictional civil trainer. */
export const ROTOR_MISSION_HASH='#offline-missions/lark-hover';
export function rotorMissionUrl(hash:string,search:string){
 return hash===ROTOR_MISSION_HASH&&!new URLSearchParams(search).get('room');
}
export const hoverBeacon={x:0,y:9,z:0,radius:5.4,minY:6,maxY:12,seconds:3} as const;
export const coastBeacon={x:-35,y:10,z:28,radius:5.4,minY:7,maxY:13,seconds:3} as const;
// Eight-way hint relative to the airframe, using arcade world axes only.
export function rotorCue(dx:number,dz:number,yaw:number){
 if(Math.hypot(dx,dz)<2)return '◎';
 const angle=Math.atan2(dx,dz)-yaw;
 return ['↑','↗','→','↘','↓','↙','←','↖'][((Math.round(angle/(Math.PI/4))%8)+8)%8];
}
export type HoverCourse='classic'|'coast';
export type HoverPhase='hover'|'land'|'complete';
export class HoverSurvey {
 phase:HoverPhase='hover';
 held=0;
 constructor(public course:HoverCourse='classic'){}
 get beacon(){return this.course==='coast'?coastBeacon:hoverBeacon;}
 get landingPad(){return this.course==='coast'?0:1;}
 choose(course:HoverCourse){this.course=course;this.reset();}
 reset(){this.phase='hover';this.held=0;}
 interrupt(){if(this.phase==='hover')this.held=0;}
 update(s:{x:number;y:number;z:number;vx:number;vy:number;vz:number;onGround:boolean;hardLanding:boolean},dt:number){
  if(this.phase==='complete')return;
  if(this.phase==='land'){
   const pad=rotorPads[this.landingPad];
   if(s.onGround&&!s.hardLanding&&Math.hypot(s.x-pad.x,s.z-pad.z)<5.8)this.phase='complete';
   return;
  }
  const b=this.beacon;
  const inside=!s.onGround&&Math.hypot(s.x-b.x,s.z-b.z)<=b.radius&&s.y>=b.minY&&s.y<=b.maxY
   &&Math.hypot(s.vx,s.vz)<=.85&&Math.abs(s.vy)<=.7;
  this.held=inside?Math.min(b.seconds,this.held+Math.max(0,Math.min(.1,dt))):0;
  if(this.held>=b.seconds-1e-6){this.held=b.seconds;this.phase='land';}
 }
}
