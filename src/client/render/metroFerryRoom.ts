/** Imaginary ferry reading room adjoining the real in-game visitor route.
 * Single coloured statics batch per layer, with one visible timetable face.
 * No external texture, drawing or real port reference. */
import * as T from 'three';
import {roomFixtures,roomWalls} from '../metroPortStationState';
type Put=(g:T.BufferGeometry,c:number)=>void;
export function ferryRoomParts(put:Put,outer:boolean) {
 const box=(x:number,y:number,z:number,w:number,h:number,d:number,c:number)=>put(new T.BoxGeometry(w,h,d).translate(x,y,z),c);
 const bar=(a:number[],b:number[],w:number,d:number,c:number)=>{
  const p=new T.Vector3(...a as [number,number,number]),q=new T.Vector3(...b as [number,number,number]),v=q.clone().sub(p);
  put(new T.BoxGeometry(w,v.length(),d).applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize())).translate((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2),c);
 };
 const jade=0x316863,brass=0xc39a5c,clay=0xab7560,cream=0xe6d1ae,steel=0x566a70,wood=0xa76e44;
 if(outer){
  // Three pitched bays, each with a dark zinc standing seam and slender
  // triangular soffit braces. Roof lifts with the main cutaway when walking.
  for(let i=0;i<3;i++){
   const z=-8-i*3.25, rear=z-2.55,front=z+.68;
   put(new T.BoxGeometry(10.03,.14,3.42).rotateX(-.31).translate(0,3.98,(rear+front)/2),0x719993);
   for(const x of [-4.72,-2.36,0,2.36,4.72]){
    bar([x,3.50,rear],[x,4.52,front],.065,.065,jade);
    bar([x,3.34,rear],[x,4.38,front],.055,.055,cream);
   }
   box(0,3.90,front,9.65,.84,.07,0x9ec4bf);box(0,4.41,front,10.12,.12,.16,steel);
   for(const x of [-4.78,-3.19,-1.59,0,1.59,3.19,4.78])box(x,3.91,front+.04,.09,.92,.11,cream);
  }
  for(const x of [-4.8,4.8])for(const z of [-8,-11.05,-14.15,-17.22]){
   box(x,1.83,z,.29,3.65,.28,clay);box(x,3.42,z,.50,.20,.44,cream);
  }
  box(0,2.95,-17.41,9.6,1.12,.31,cream);
  return;
 }
 box(0,-.081,-12.46,9.84,.21,10.12,0xd4c8b4);
 for(const wall of roomWalls)box(wall.x,.36,wall.z,wall.w,.72,wall.d,clay);
 // Continue the old threshold into the new opening; the trim is flat so
 // wheels and pedestrians need not climb a decorative stair.
 for(const x of [-1.77,1.77])box(x,1.44,-7.5,.16,2.88,.26,jade);
 box(0,2.85,-7.5,3.70,.18,.31,jade);
 for(const z of [-8.15,-9.55,-10.95,-12.35,-13.75,-15.15,-16.55])box(0,.029,z,9.31,.011,.018,0xa4988b);
 for(let i=0;i<7;i++)box(-4.24+i*1.415,.029,-12.41,.019,.011,9.78,0xa4988b);
 // Wave tile frieze: repeated facets and a continuous cream coping.
 for(const side of [-1,1]){
  box(side*4.8,.78,-12.45,.36,.14,9.96,cream);
  for(let i=0;i<19;i++)box(side*4.647,.41,-7.81-i*.505,.055,.32,.45,[0x659899,0x4e7c81,0x528b85,0x76a6a0][i%4]);
  for(let i=0;i<5;i++){
   const z=-8.13-i*2.16;box(side*4.8,1.21,z,.12,.82,.095,jade);
   if(i<4)box(side*4.8,1.62,z-1.08,.13,.085,2.20,brass);
  }
 }
 for(const [i,f] of roomFixtures.slice(0,2).entries()){
  const dir=i===0?-1:1;
  for(const zz of [-1.37,1.37]){
   box(f.x,.25,f.z+zz,.78,.45,.12,steel);
   box(f.x,.064,f.z+zz,.87,.085,.20,jade);
  }
  for(const offset of [-.35,-.12,.11,.34])box(f.x+offset,.55,f.z,.18,.14,3.48,wood);
  for(const y of [.89,1.12])box(f.x+dir*.43,y,f.z,.095,.158,3.48,0xb47f51);
  for(const zz of [-1.37,1.37])box(f.x+dir*.43,.80,f.z+zz,.1,.77,.11,steel);
 }
 // Station clock, tile surround and tile-eave shadow line remain visible
 // in cutaway. Two hands are deliberately fixed like an exhibit dial.
 box(0,1.04,-17.28,9.38,1.18,.20,0xb6c5b4);
 box(0,1.70,-17.28,9.44,.14,.28,cream);
 for(const x of [-3.18,3.18]){
  const disk=new T.CylinderGeometry(.36,.36,.07,24).rotateX(Math.PI/2).translate(x,1.25,-17.135);
  put(disk,brass);
  const face=new T.CylinderGeometry(.306,.306,.052,24).rotateX(Math.PI/2).translate(x,1.25,-17.080);put(face,0xf4e4bf);
  bar([x,1.25,-17.034],[x,1.47,-17.034],.030,.030,jade);
  bar([x,1.25,-17.031],[x-.15,1.18,-17.031],.036,.036,jade);
 }
 const f=roomFixtures[2];
 for(const x of [-1.39,1.39]){box(x,.52,f.z,.13,1.04,.39,steel);box(x,.078,f.z,.43,.13,.65,jade);}
 box(0,1.32,f.z,3.8,1.36,.39,jade);box(0,2.02,f.z,3.94,.12,.46,brass);
 box(0,1.30,f.z+.20,3.48,1.04,.06,0x26383e);
 // Small inlaid turns: each band terminates just before the timetable.
 for(const x of [-.72,.72]){box(x,.041,-12.30,.047,.014,7.60,brass);box(x,.042,-16.05,.21,.014,.047,brass);}
}
const segments=[[0,.21,.23,.047],[.134,.115,.045,.16],[.134,-.115,.045,.16],[0,-.21,.23,.047],[-.134,-.115,.045,.16],[-.134,.115,.045,.16],[0,0,.23,.046]] as const;
const digit:Record<string,string>={'0':'012345','1':'12','2':'01643','3':'01236','7':'012'};
export function ferryBoardFaces(emit:(value:()=>void)=>void,put:Put){
 const f=roomFixtures[2];
 const box=(x:number,y:number,w:number,h:number,color:number)=>put(new T.BoxGeometry(w,h,.04).translate(x,y,f.z+.25),color);
 for(const [idx,num] of ['03','07','12'].entries())emit(()=>{
  // Three styles of line glyph, readable without relying only on colour.
  const pigment=[0xe6b87b,0x7ed8cc,0xf3d982][idx];
  for(let j=0;j<=idx;j++)box(-1.22+j*.15,1.32,.082,.52-j*.11,pigment);
  for(let j=0;j<2;j++)for(const id of digit[num[j]]){const [x,y,w,h]=segments[+id];box(.10+j*.53+x,1.32+y,w,h,pigment);}
  box(1.24,1.32,.38,.066,pigment);
 });
}
