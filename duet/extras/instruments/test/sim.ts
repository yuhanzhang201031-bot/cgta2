// Builds realistic avionics states by actually flying a few seconds of the
// sample manoeuvre through Avionics.update (same code path as the game).
import * as T from 'three';
import {Avionics,type Avio} from '../src/client/render/avionics';
import type {Values} from '../src/client/render/galleryCabinFaces';

export type Sample={name:string;label:string;V:number;alt:number;pitchDeg:number;bankDeg:number;g:number;thr:number;ab:boolean;gear:boolean;ground?:boolean;hdg:number;sink?:number;brk?:boolean};
export const SAMPLES:Sample[]=[
 {name:'turn',label:'巡航转弯 720 km/h · 3000 m · 4G 右转',V:200,alt:3000,pitchDeg:2,bankDeg:75,g:4,thr:.85,ab:false,gear:false,hdg:65},
 {name:'climb',label:'加力爬升 940 km/h · 5000 m · 俯仰 +25°',V:260,alt:5000,pitchDeg:25,bankDeg:0,g:1,thr:1,ab:true,gear:false,hdg:300},
 {name:'approach',label:'进近 270 km/h · 300 m · 放起落架',V:75,alt:300,pitchDeg:-2,bankDeg:-8,g:1,thr:.55,ab:false,gear:true,hdg:180,sink:4},
 {name:'ground',label:'地面慢车 · 停机',V:0,alt:12,pitchDeg:0,bankDeg:0,g:1,thr:0,ab:false,gear:true,ground:true,hdg:90},
];
const ax=new T.Vector3();
/** Fly `secs` at 60 Hz with the velocity turning so that the load factor is `g`. */
export function fly(id:string,s:Sample,secs=4):{v:Values;av:Avio}{
 const a=new Avionics();a.select(id);
 const yaw=(180-s.hdg)*Math.PI/180;let t=0,heading=yaw;let out:Avio|undefined;
 const bank=s.bankDeg*Math.PI/180,pitch=s.pitchDeg*Math.PI/180;
 const omega=s.V>1&&Math.abs(bank)>.01?9.81*Math.sqrt(Math.max(0,s.g*s.g-1))/s.V*Math.sign(bank):0;
 const q=new T.Quaternion();
 for(let k=0;k<secs*60;k++){
  t+=1/60;heading-=omega/60;
  const fwd=new T.Vector3(Math.sin(heading)*Math.cos(pitch),Math.sin(pitch),Math.cos(heading)*Math.cos(pitch));
  const v=fwd.clone().multiplyScalar(s.V);v.y-=s.sink??0;
  // up axis along lift: centripetal + gravity reaction
  const cen=new T.Vector3(Math.cos(heading),0,-Math.sin(heading)).multiplyScalar(-omega*s.V);
  const up=cen.add(new T.Vector3(0,9.81,0)).normalize();
  if(s.V<1)up.set(0,1,0);
  const left=new T.Vector3().crossVectors(up,fwd).normalize();up.crossVectors(fwd,left).normalize();
  q.setFromRotationMatrix(new T.Matrix4().makeBasis(left,up,fwd));
  const roll=Math.atan2(-left.y,up.y);
  out=a.update({speed:s.V,y:s.alt,yaw:heading,pitch,roll,thr:s.thr,gear:s.gear,vx:v.x,vy:v.y,vz:v.z,q,mach:undefined,ab:s.ab,brk:s.brk,onGround:s.ground,sink:s.sink??0},t);
 }
 void ax;
 const v:Values={speed:s.V,y:s.alt,pitch,roll:s.bankDeg*Math.PI/180,yaw:heading,thr:s.thr,gear:s.gear,hook:false,av:structuredClone(out!)};
 return {v,av:out!};
}
