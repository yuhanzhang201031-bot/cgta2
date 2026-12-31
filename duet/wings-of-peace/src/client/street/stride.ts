/** Shoe contacts follow distance along an existing decorative footpath.
 * No NPC entity or movement decision is added to the room. */
import * as T from 'three';
import type {World} from '../../shared/world';
import {Pool, jackets, skin, sleeve, shoe} from './art';
import type {Track} from './routes';

const coat=jackets.map(c=>new T.Color(c)),hand=skin.map(c=>new T.Color(c));
const trouser=new T.Color(0x364652),cuff=new T.Color(0x34414c);
const tau=Math.PI*2;

export class Stride {
 readonly limbs:Pool;
 readonly shoes:Pool;
 private p=new T.Vector3();
 private q=new T.Quaternion();
 private e=new T.Euler();
 private s=new T.Vector3();
 private m=new T.Matrix4();
 constructor(parent:T.Group,limit:number){
  this.limbs=new Pool(parent,'street/stride-limbs',sleeve(),10*limit);
  this.shoes=new Pool(parent,'street/stride-shoes',shoe(),2*limit);
 }
 add(w:World,body:Pool,r:Track,x:number,y:number,z:number,dir:number,u:number,alpha:number){
  const {dx,dz,type}=r;
  const step=.53+.145*(r.speed-1.2);
  const phase=(u*r.length/(2*step)+r.phase)%1;
  const hip=y+.721+.033*Math.sin(tau*phase)**2;
  const set=(lateral:number,height:number,forward:number,angle:number,roll=0)=>{
   this.p.set(x+dz*lateral+dx*forward,height,z-dx*lateral+dz*forward);
   this.q.setFromEuler(this.e.set(angle,dir,roll,'YXZ'));
   return this.m.compose(this.p,this.q,this.s);
  };
  const seam=(lateral:number,y0:number,z0:number,y1:number,z1:number,size:number,color:T.Color)=>{
   this.s.set(size,Math.hypot(y0-y1,z1-z0)+.035,size);
   this.limbs.add(set(lateral,(y0+y1)*.5,(z0+z1)*.5,Math.atan2(z0-z1,y0-y1)),alpha,color);
  };
  this.s.setScalar(1);
  body.add(set(0,hip-.721,0,0),alpha);
  for(let i=0;i<2;i++){
   const side=i?1:-1,lat=.1*side;
   const f=(phase+i*.5)%1;
   // First half: the shoe stays planted in world coordinates. Second:
   // lift it and recover with zero world speed at both ends.
   const s=Math.max(0,f*2-1);
   const along=step*(.5-2*f+2*s*s*(3-2*s));
   const rise=.132*Math.sin(Math.PI*s)**2;
   const fx=x+dz*lat+dx*along,fz=z-dx*lat+dz*along;
   const ground=w.heightAt(fx,fz);
   const pitch=-Math.atan2(w.heightAt(fx+dx*.15,fz+dz*.15)-w.heightAt(fx-dx*.106,fz-dz*.106),.256);
   const roll=Math.atan2(w.heightAt(fx+dz*.069,fz-dx*.069)-w.heightAt(fx-dz*.069,fz+dx*.069),.138);
   const heel=ground+.008+rise;
   this.s.setScalar(1);
   this.shoes.add(set(lat,heel,along,pitch,roll),alpha);

   const ankle=heel+.08,d=hip-ankle;
   const reach=Math.max(.001,Math.hypot(d,along));
   const bend=Math.sqrt(Math.max(.0004,.366**2-.25*reach**2))/reach;
   const kneeY=(hip+ankle)*.5+along*bend,kneeZ=along*.5+d*bend;
   seam(lat,hip,0,kneeY,kneeZ,.161,trouser);
   seam(lat,kneeY,kneeZ,ankle,along,.137,trouser);
   // Opposite arm swings forward, elbow bent, hands below the cuffs.
   const arm=side*.236,shoulder=hip+.566,angle=-.42*Math.cos(tau*f);
   const ey=shoulder-.274*Math.cos(angle),ez=.274*Math.sin(angle);
   const wy=ey-.217*Math.cos(angle+.29),wz=ez+.217*Math.sin(angle+.29);
   seam(arm,shoulder,0,ey,ez,.114,coat[type]);
   seam(arm,ey,ez,wy,wz,.099,type===1?cuff:coat[type]);
   seam(arm,wy,wz,wy-.072,wz+.028,.077,hand[type]);
  }
 }
}
