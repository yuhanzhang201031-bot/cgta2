import * as T from 'three';
import type {Building,World} from '../../shared/world';
import {createHarborCraneDemo,type CranePhase} from './harborCraneMotion';

const receive=(w:World,b:Building,z:number)=>{
 // Keep the little receiving pads up against the game's quay surface at all
 // four corners, including the far, sloping end. Nothing edits the heightfield.
 let y=-Infinity;
 for(const x of [-1.71,1.71])for(const dz of [-2.86,2.86]){
  const lx=x, lz=z+dz,wx=b.x+lx*b.cos+lz*b.sin,wz=b.z-lx*b.sin+lz*b.cos;
  y=Math.max(y,w.groundAt(wx,wz,Infinity));
 }
 return y-b.y+.12;
};
/** The main exterior geometry remains in its normal static tile. Only the V132
 * hanging art is hidden, and only in the nearer and explicitly opted-in view. */
export class MetroDockCrane{
 readonly group:T.Group;
 private crane:ReturnType<typeof createHarborCraneDemo>;
 private near=false;
 private lit=true;
 private disposed=false;
 private _phase:CranePhase='pickup';
 constructor(w:World,readonly site:Building,private fixed:T.Mesh){
  const rests=[receive(w,site,-.94*site.d),receive(w,site,.26*site.d)] as const;
  this.crane=createHarborCraneDemo(site,0,{overlay:true,feet:rests});
  this.group=this.crane.root;this.group.visible=false;
 }
 get time(){return this.crane.clock.time;}
 get movingView(){return this.near;}
 get powered(){return this.lit;}
 get phase(){return this._phase;}
 togglePower(){
  if(!this.near||this.disposed)return false;
  this.lit=!this.lit;this.crane.setPower(this.lit);return true;
 }
 update(dt:number,cam:T.Vector3){
  if(this.disposed)return;
  const b=this.site,range=Math.hypot(cam.x-b.x,cam.y-(b.y+b.h*.48),cam.z-b.z);
  // Hysteresis avoids toggling the LOD repeatedly when crossing its boundary.
  const now=range<(this.near?385:345);
  this.near=now;this.group.visible=now;this.fixed.visible=!now;
  if(now&&dt>0&&this.lit)this._phase=this.crane.update(Math.min(.12,dt)).phase;
 }
 dispose(){if(this.disposed)return;this.disposed=true;this.near=false;this.crane.dispose();this.fixed.visible=true;}
}
