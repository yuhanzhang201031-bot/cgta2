/** Fictional, player-driven free-flight mode in the unarmed training scene.
 * It is intentionally not an aircraft performance, structural or flight-control model. */
import {Euler,Quaternion,Vector3} from 'three';
import {approach,clamp} from '../shared/noise';
const x=new Vector3(1,0,0),z=new Vector3(0,0,1),q=new Quaternion();
export interface PracticeFlowInputs {roll:number;pitch:number}
export const mayUseFlow=(height:number,grounded:boolean,gear:boolean,crashed:boolean)=>height>32&&!grounded&&!gear&&!crashed;
export function practiceFlowStep(attitude:Quaternion,controls:PracticeFlowInputs,dt:number){
 const t=clamp(dt,0,.045),r=clamp(controls.roll,-1,1),p=clamp(controls.pitch,-1,1);
 if(Math.abs(r)<.005&&Math.abs(p)<.005)return;
 // Extra stick authority belongs to this arcade option only. No scripted flip, no weapon or match integration.
 if(Math.abs(r)>.005)attitude.multiply(q.setFromAxisAngle(z,r*t*1.17));
 if(Math.abs(p)>.005)attitude.multiply(q.setFromAxisAngle(x,-p*t*.64));
 attitude.normalize();
}

export const flowMoves=['free','leaf','cobra','recovery'] as const;
export type FlowMove=(typeof flowMoves)[number];

/** The named stunts are stick-shaped arcade offsets, not sequences, and
 * run only in the unarmed practice scene. All display models share them. */
export class PracticeTrick {
 private pitch=0;
 private roll=0;
 private yaw=0;
 private gustClock=0;
 private readonly applied=new Quaternion();
 private readonly next=new Quaternion();
 private readonly angles=new Euler(0,0,0,'YXZ');

 get deflection(){return Math.max(Math.abs(this.pitch),Math.abs(this.roll),Math.abs(this.yaw));}

 clear(){
  this.pitch=this.roll=this.yaw=0;
  this.gustClock=0;
  this.applied.identity(); // leave the current world attitude with the pilot
 }

 step(attitude:Quaternion,move:FlowMove,controls:PracticeFlowInputs,dt:number,gust=0) {
  const r=clamp(controls.roll,-1,1), p=clamp(controls.pitch,-1,1);
  let pitch=0, roll=0, yaw=0, drag=0;
  switch(move){
   case 'free':break;
   case 'leaf':
    // Either held pitch direction can unload the wing, while the
    // pilot alternates roll. Back stick allows a more nose-high leaf.
    pitch=p<0?p*.16:p*.54;
    drag=Math.abs(p)*.43;
    if(Math.abs(r)>.005)this.gustClock+=clamp(dt,0,.045);
    const bend=Math.abs(r)>.005 ? clamp(gust,0,2)*.105*Math.abs(r)*(Math.sin(this.gustClock*2.1)*.65+Math.sin(this.gustClock*3.7)*.35) : 0;
    roll=r*.79+bend;
    yaw=-r*.26+bend*.34;
    break;
   case 'cobra':
    pitch=p>0?p*1.32:p*.35;
    roll=r*.31;
    break;
   case 'recovery':
    pitch=p>0?p*.42:p*.32;
    roll=r*.40;
    drag=Math.max(0,p)*.72;
    break;
  }
  // Input sets the new pose. Opposite inputs reverse it; releasing eases
  // it out. Gust only varies live input; no fixed animation or auto-correction.
  this.pitch=approach(this.pitch,pitch,dt*(move==='cobra'?1.35:1.9));
  this.roll=approach(this.roll,roll,dt*2.9);
  this.yaw=approach(this.yaw,yaw,dt*1.3);
  this.next.setFromEuler(this.angles.set(-this.pitch,this.yaw,this.roll,'YXZ'));
  attitude.multiply(this.applied.invert()).multiply(this.next).normalize();
  this.applied.copy(this.next);
  if(move==='free')practiceFlowStep(attitude,controls,dt);
  // An abstract solo game drag modifier; no payload, aircraft fit or combat use.
  return drag;
 }
}
