// Test only the fictional Horizon unarmed-practice front art; no combat data.
import {strict as ok} from 'node:assert';
import {createRequire} from 'node:module';
import * as T from 'three';
import {createModel,disposeModel} from '../src/client/render/models';
import {animateAir} from '../src/client/render/airanim';
import {OrthoStudy} from '../src/client/render/ortho';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const make=()=>createModel('horizon','factory',true,false);
const model=make();
const pose={cp:0,cy:0,cr:0,thr:0,ab:false,gear:false,ground:false,speed:200,stall:55,t:0,haze:true};
function tick(m:typeof model,t:number,n:number,hz:number){
 for(let i=0;i<n;i++)animateAir(m,{...pose,thr:t,t:i/hz},1/hz);
}
const angle=()=>model.fans[0].rotation.z;
const arc=(a:number,b:number)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const delta=(power:number)=>{const a=angle();tick(model,power,1,60);return arc(angle(),a);};
ok.equal(model.fans.length,4);
const mats=model.fans.map(f=>(f as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>).material);
ok(mats.every(m=>m.map===mats[0].map));
ok(model.fans.every(f=>f.name==='rotor-paint:cloud'&&(f as T.Mesh).geometry.index!.count===96));
tick(model,0,60,60);const idle=delta(0),ramp=delta(1);tick(model,1,100,60);const full=delta(1),coast=delta(0);
ok(idle>0&&ramp>idle&&full>idle*5&&coast>ramp&&coast<full);
function render(){
 const w=800,h=140,c=createCanvas(w,h);
 model.root.updateMatrixWorld(true);
 const fans=model.fans.map(f=>f.getWorldPosition(new T.Vector3()));
 const scale=Math.min(w/(2*Math.max(...fans.map(f=>Math.abs(f.x)+.8))),h/1.7);
 const length=Number(model.root.userData.air.L),cy=.5+scale*fans[0].y/h;
 new OrthoStudy(model.root,length,true).draw(c,{az:Math.PI/2,elev:0,fast:true,frame:[.5-scale*length/(2*w),.5+scale*length/(2*w),cy]});
 return {data:c.getContext('2d').getImageData(0,0,w,h).data,w,h,fans,scale,cy};
}
tick(model,.84,120,60);const a=render();tick(model,.84,2,60);const b=render();
const counts=a.fans.map(f=>{
 const x=Math.round(a.w*.5+a.scale*f.x),y=Math.round(a.h*a.cy-a.scale*f.y),r=Math.floor(a.scale*.325);let seen=0;
 for(let j=y-r;j<=y+r;j++)for(let i=x-r;i<=x+r;i++){
   if((i-x)**2+(j-y)**2>r*r)continue;
   const k=4*(j*a.w+i);
   if([0,1,2].reduce((n,ch)=>n+Math.abs(a.data[k+ch]-b.data[k+ch]),0)>15)seen++;
 }
 return seen;
});
ok(counts.every(n=>n>=20),'visible front apertures '+counts);
const phases=[30,60,120].map(hz=>{const m=make();tick(m,0,hz/2,hz);tick(m,.88,hz,hz);tick(m,.2,hz/2,hz);const p=m.fans[0].rotation.z;disposeModel(m);return p;});
ok(phases.every(v=>Math.abs(arc(v,phases[0]))<1e-7));
console.log(JSON.stringify({craft:'Horizon H-3',frontDiscs:4,changedPixels:counts,phaseByHz:phases,displayStep:[idle,ramp,full,coast].map(v=>+v.toFixed(5)),addedMeshes:0}));
disposeModel(model);
