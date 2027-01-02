/** Rendering-only camera framing; do not feed the result into flight dynamics. */
import {Euler,Quaternion,Vector3,type Object3D} from 'three';
import {clamp} from '../shared/noise';
const slot=new Euler(0,0,0,'YXZ'),look=new Quaternion(),height=new Vector3(),delta=new Vector3();
type CameraGround={groundAt(x:number,z:number,y?:number):number;pointInBuilding?(x:number,y:number,z:number):unknown};
export function cockpitEye(out:Vector3,rot:Quaternion,seat:Object3D,body:Quaternion,yaw:number,pitch:number){
 seat.getWorldPosition(out);
 out.add(height.set(0,.038,0).applyQuaternion(body));
 slot.set(clamp(pitch,-.91,.99),Math.PI+clamp(yaw,-1.34,1.34),0,'YXZ');
 rot.copy(body).multiply(look.setFromEuler(slot)).normalize();
}
/** The board fills the lower half of the view, as it does from the seat. The wide outside angle left it hanging in the
 * sky like a small sign. Narrow screens keep a wider angle so that both edges of the board stay in sight. */
export function cockpitFov(aspect:number,base:number){
 return clamp(Math.atan(1.02/Math.max(.3,aspect))*360/Math.PI,50,Math.max(62,base))*clamp(base/70,.8,1.25);
}
/** T-4 / Kestrel practice only. On a narrow phone, centre the pilot on the first
 * screen and move the eye slightly back within the seat. Keep a normal
 * perspective instead of stretching the world or squeezing the panel texture.
 * Call once after cockpitEye (which restores the original eye every frame). */
export function practicePanelFov(eye:Vector3,body:Quaternion,id:string,aspect:number,baseFov:number){
 // Keep the Kestrel side gauges within the player's neutral portrait view.
 // Widen only the rendered camera, not the flight model or the player's settings.
 // The R-2 pilot is to one side. Keep both outer instrument cassettes in
 // the neutral portrait frame, without rotating the view or stretching UI.
 if(id==='manta'&&aspect>0&&aspect<.74){
   const fit=clamp((.74-aspect)/.14,0,1);
   eye.add(delta.set(-.038*fit,0,-.075*fit).applyQuaternion(body));
   return Math.max(baseFov,Math.min(87,Math.atan(Math.tan(35*Math.PI/180)*.66/aspect)*360/Math.PI));
 }
 if(id==='kestrel'&&aspect>0&&aspect<.52){
   return Math.max(baseFov,Math.min(88,Math.atan(Math.tan(35*Math.PI/180)*.52/aspect)*360/Math.PI));
 }
 if(id!=='t4'||!(aspect>0&&aspect<.76))return baseFov;
 const fit=clamp((.76-aspect)/.16,0,1);
 // Fascia half-width .259 plus trim; its centre is .03 inboard of the seat.
 const halfWidth=.273+.03*(1-fit),depth=.592+.11*fit;
 const fitFov=Math.atan(halfWidth/(depth*aspect))*360/Math.PI;
 const fov=Math.max(baseFov,Math.min(84,fitFov));
 let setback=.11*fit;
 if(fitFov>fov){
   // Once the lens reaches its limit, fit the trim by moving back.
   // Bound the extra travel to one normal adjustment for very thin windows.
   const requiredDepth=halfWidth/(aspect*Math.tan(fov*Math.PI/360));
   setback+=Math.min(.11,requiredDepth-depth);
 }
 eye.add(delta.set(-.03*fit,0,-setback).applyQuaternion(body));
 return fov;
}
/** Close exterior orbit for unarmed practice only. The camera uses a fixed
 * world bearing plus user drag and re-centres on the aircraft every frame. */
export function practiceInspectShot(out:Vector3,aim:Vector3,root:Vector3,length:number,
 heading:number,pitch:number,aspect:number,baseFov:number){
 const ar=clamp(aspect,.28,3), narrow=clamp(1-ar,0,1);
 const fov=clamp(Math.max(baseFov,56+narrow*48),48,88);
 const half=Math.atan(Math.tan(fov*Math.PI/360)*Math.min(ar,1));
 // Just enough room for the illustrated wings/tail in portrait, without
 // making desktop look like wide chase. No model dimensions are altered.
 const sphere=.61+clamp((.85-ar)*.22,0,.07);
 const d=Math.max(12,length*1.08,length*sphere/Math.sin(half*.85));
 const elev=clamp(pitch,-.28,.94),flat=Math.cos(elev)*d;
 aim.copy(root);aim.y+=length*.022;
 out.set(aim.x-Math.sin(heading)*flat,aim.y+Math.sin(elev)*d,aim.z-Math.cos(heading)*flat);
 return fov;
}
export function showPilotHead(head:Object3D|undefined,inSeat:boolean) {
 if(head)head.visible=!inSeat;
}
/** Clear obstacles immediately, then ease the view back to its full distance.
 * Only the length along this frame's checked segment is retained. */
export class ChaseClearance {
 private frac=1;
 reset(){this.frac=1;}
 step(limit:number,dt:number) {
  if(limit<=this.frac)this.frac=limit;
  else this.frac+=(limit-this.frac)*(1-Math.exp(-8*clamp(dt,0,.1)));
  return this.frac;
 }
}
/** Shorten a blocked camera boom without inheriting aircraft roll or changing the requested look angle. */
export function trimAirCamera(out:Vector3,p:Vector3,w:CameraGround,release?:ChaseClearance,dt=0){
 const floor=(x:number,z:number,y:number)=>Math.max(3.25,w.groundAt(x,z,y)+2.5);
 out.y=Math.max(out.y,floor(out.x,out.z,out.y));
 const anchor=height.set(p.x,Math.max(p.y+1.65,floor(p.x,p.z,p.y)),p.z);
 delta.subVectors(out,anchor);
 const n=clamp(Math.ceil(delta.length()/3),3,60);
 let limit=1;
 for(let i=1;i<=n;i++){
  const f=i/n,x=anchor.x+f*delta.x,y=anchor.y+f*delta.y,z=anchor.z+f*delta.z;
  if(y<floor(x,z,y)-.035||w.pointInBuilding?.(x,y,z)){
   limit=Math.max(0,(i-1.4)/n);break;
  }
 }
 const k=release?release.step(limit,dt):limit;
 if(k<1)out.copy(anchor).addScaledVector(delta,k);
 return out;
}
