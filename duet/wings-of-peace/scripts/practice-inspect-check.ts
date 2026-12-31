import {strict as A} from 'node:assert';
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync} from 'node:fs';
import * as T from 'three';
import {FlightPracticeState} from '../src/client/flightPracticeState';
import {buildPracticeWorld} from '../src/client/practiceFields';
import {practiceAircraft} from '../src/client/flightRoster';
import {practiceInspectShot,trimAirCamera} from '../src/client/airViewArt';
import {createModel,disposeModel} from '../src/client/render/models';
import {OrthoStudy} from '../src/client/render/ortho';
import type {Input} from '../src/client/input';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const source=readFileSync('src/client/flightPractice.ts','utf8');
A(source.includes("this.inspectButton=cmd(t('fp.inspect'),()=>this.clock.toggleInspection())"));
A(source.includes('panel.append(this.inspectButton)')&&source.includes('this.cam.lookAt(this.inspectAim)'));
for(const ln of ['zh','en','ja'])A(readFileSync(`src/client/lang/${ln}.ts`,'utf8').includes("'fp.inspect':"));
const w=buildPracticeWorld(true,'isles'),def=practiceAircraft.find(x=>x.id==='j16')!;
function player() {
 let look={dx:0,dy:0,w:0},actions:string[]=[],cancels=0;
 const c={throttleAxis:0,pitch:0,roll:0,yaw:0,steer:0,brake:false};
 const input={poll(){},takeActions(){const r=actions;actions=[];return r;},
 consumeLook(){const r=look;look={dx:0,dy:0,w:0};return r;},releaseAll(){actions=[];look={dx:0,dy:0,w:0};},
 cancelPracticeDrag(){cancels++;look={dx:0,dy:0,w:0};},c} as unknown as Input;
 const p=new FlightPracticeState(w,def,input);p.reset('runway');
 return {p,c,drag(dx:number,dy:number){look={dx,dy,w:0}},action(a:string){actions.push(a)},get cancels(){return cancels}};
}
const {p,drag,action}=player();
const origin=new T.Vector3(0,500,0),position=new T.Vector3(),aim=new T.Vector3();
A(!p.inspectView);p.wide=true;p.cockpit=true;
p.toggleInspection();A(p.inspectView&&p.wide&&p.cockpit);
const bearing=p.inspectBearing;const at=()=>p.inspectBearing+p.lookYaw;
const pos=(ar=1.6)=>{practiceInspectShot(position,aim,origin,def.size,at(),p.lookPitch,ar,66);return position.clone();};
const opened=pos();
for(let i=0;i<180;i++){p.state.yaw+=.023;p.frame(1/60);A.equal(p.inspectBearing,bearing);A(pos().distanceTo(opened)<1e-10);}
drag(440,110);p.frame(1/60);A(pos().distanceTo(opened)>7);
const released=pos();for(let i=0;i<140;i++){p.frame(1/60);A(pos().distanceTo(released)<1e-10);}
for(let i=0;i<12;i++){drag(470,0);p.frame(1/60);A(Math.abs(p.lookYaw)<=Math.PI);}
action('frontView');p.frame(1/60);A.equal(p.lookYaw,.93);A.equal(p.lookPitch,.37);
action('camera');p.frame(1/60);A(!p.inspectView&&p.wide&&p.cockpit);
p.toggleInspection();p.reset('approach');A(!p.inspectView&&p.lookPitch===0&&p.lookYaw===0&&p.selected==='approach');
const normal=player(),viewing=player();normal.p.reset('approach');viewing.p.reset('approach');viewing.p.toggleInspection();
let normalLandingFrames=0;
for(let i=0;i<570;i++){
 if(i%20===0)viewing.drag(30,-9);
 normal.p.frame(1/60);viewing.p.frame(1/60);A.deepEqual(viewing.p.state,normal.p.state);A.equal(viewing.p.stage,normal.p.stage);normalLandingFrames++;
}
A(normal.p.landed&&!normal.p.state.crashed);
const sizes=[[320,568],[390,844],[844,390],[1440,900]] as const;
let fit=0,xyMax=0;
for(const id of ['j16','j15','b1a','t4','manta','heron','f14d']){
 const plane=practiceAircraft.find(a=>a.id===id)!;A(plane);
 const m=createModel(id,'factory',true,false);m.flames.forEach(f=>f.visible=false);
 if(m.stores)m.stores.visible=false;
 m.root.position.copy(origin);m.root.updateMatrixWorld(true);
 const parts:T.Vector3[]=[];
 m.root.traverseVisible(o=>{
  const u=o as T.Mesh;if(!u.isMesh||!u.geometry)return;
  const a=u.geometry.getAttribute('position');if(!a)return;
  for(let i=0;i<a.count;i+=3)parts.push(new T.Vector3().fromBufferAttribute(a,i).applyMatrix4(u.matrixWorld));
 });
 for(const [width,height] of sizes)for(const h of [0,.93,1.8,2.4,3.13,-1.4]){
   const ar=width/height;
   const f=practiceInspectShot(position,aim,origin,plane.size,h,.37,ar,66);
   const cam=new T.PerspectiveCamera(f,ar,.8,1600);cam.position.copy(position);cam.lookAt(aim);cam.updateMatrixWorld();
   const at=aim.clone().project(cam);A(Math.hypot(at.x,at.y)<1e-6);
   for(const v of parts){const q=v.clone().project(cam); const extent=Math.max(Math.abs(q.x),Math.abs(q.y));
    A(extent<1.01,JSON.stringify({id,width,height,h,xyz:q.toArray()}));xyMax=Math.max(xyMax,extent);
   }
   fit++;
 }
 if(id==='j16'){
  m.root.position.set(0,0,0);m.root.updateMatrixWorld(true);
  const art=new OrthoStudy(m.root,m.root.userData.air.L,true);
  const backdrops=[
   ['wide',1040,600,.93,.37],
   ['phone',420,760,.93,.37],
   ['orbit',1040,600,2.11,.52]
  ] as const;
  for(const [name,x,y,h,el] of backdrops){
   const f=practiceInspectShot(position,aim,origin,plane.size,h,el,x/y,66);
   const cv=createCanvas(x,y), dist=position.distanceTo(aim), ppm=y/(2*dist*Math.tan(f*Math.PI/360)),az=Math.atan2(position.z-aim.z,position.x-aim.x),elev=el;
   const length=m.root.userData.air.L,cx=.5,cy=.5+ppm*Math.cos(el)*plane.size*.022/y;
   art.draw(cv,{az,elev,dx:0,dy:0,zoom:1,frame:[cx-ppm*length/(2*x),cx+ppm*length/(2*x),cy]});
   writeFileSync((process.env.INSPECT_PROOF??'.')+'/inspect-'+name+'.png',cv.toBuffer('image/png'));
  }
 }
 disposeModel(m);
}
const br=new T.Vector3(4,4,-25),target=new T.Vector3(0,3,0);
trimAirCamera(br,target,{groundAt:()=>0,pointInBuilding:(_x,_y,z)=>z < -8 && z > -14});
A(br.z>-8&&br.y>=3.25);
console.log({staticOrbitFrames:320,normalLandingFrames,modelAspectOrbitViews:fit,worstNdc:xyMax,menuStates:'recenter · return original cockpit view · retry approach clears inspection',clipTests:'wall and ground'});
