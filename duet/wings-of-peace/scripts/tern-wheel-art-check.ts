import A from 'node:assert/strict';
import {createRequire} from 'node:module';
import {writeFileSync,readFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import * as T from 'three';
import {createModel,disposeModel} from '../src/client/render/models';
import {animateAir} from '../src/client/render/airanim';
import {localAircraft} from '../src/client/flightRoster';
import {gearHeight} from '../src/shared/physics';
import {MAT} from '../src/client/render/kit';
import {OrthoStudy} from '../src/client/render/ortho';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const base=process.argv.includes('--baseline'),dir=process.env.TERN_PROOF??'proof';
mkdirSync(dir,{recursive:true});
const report:Record<string,any>={};
function snap(g:T.Group,key:string,len:number,elev:number,az:number){
 const c=createCanvas(640,360),ctx=c.getContext('2d');
 new OrthoStudy(g,len,true).draw(c,{elev,az,fast:true});const pixels=ctx.getImageData(0,0,640,360).data;
 report[key]=createHash('sha256').update(pixels).digest('hex');
 writeFileSync(dir+'/'+key+(base?'-before':'-after')+'.png',c.toBuffer('image/png'));
}
for(const id of ['ternjet','kestrel']){
 const def=localAircraft[id],m=createModel(id,'factory',true,false),legs=m.gearParts.filter(g=>!g.door);
 A.equal(legs.length,3);
 let frame=0;const pose=(down:boolean,ground:boolean,ticks:number)=>{for(let i=0;i<ticks;i++)animateAir(m,{cp:0,cr:0,cy:0,thr:0,ab:false,gear:down,ground,speed:ground?0:60,stall:40,t:frame++/60},1/60);m.root.updateMatrixWorld(true);};
 pose(true,true,250);A(legs.every(l=>l.o.visible));
 const contacts:number[]=[];let tris=0,meshes=0;
 for(const leg of legs){
  const mm=leg.o.children.filter(o=>o instanceof T.Mesh) as T.Mesh[];
  const rubber=mm.find(o=>o.material===MAT.rubber());A(rubber);
  const p=rubber.geometry.attributes.position;let bottom=Infinity;
  for(let i=0;i<p.count;i++)bottom=Math.min(bottom,new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(rubber.matrixWorld).y);
  contacts.push(Number((gearHeight(def)+bottom).toFixed(6)));
  tris+=mm.reduce((a,m)=>a+(m.geometry.index?.count??m.geometry.attributes.position.count)/3,0);meshes+=mm.length;
 }
 report[id+'Stats']={contacts,tris,meshes};
 snap(m.root,id+'Ground',def.size,.14,.23);
 const right=legs.find(l=>l.o.position.x>0);A(right);
 const isolated=new T.Group();isolated.userData.studio='air';
 const close=right.o.clone(true);close.position.set(0,0,0);isolated.add(close);
 snap(isolated,id+'Close',1.8,.045,.26);
 pose(false,false,82);A(legs.every(l=>l.o.visible));A(legs.some(l=>l.o.quaternion.angleTo(l.q0)>.25));
 snap(m.root,id+'Retracting',def.size,-.16,.19);
 pose(false,false,190);A(legs.every(l=>!l.o.visible));snap(m.root,id+'Air',def.size,-.26,.19);
 pose(true,true,260);A(legs.every(l=>l.o.visible && l.o.quaternion.angleTo(l.q0)<.0001));
 snap(m.root,id+'Returned',def.size,.14,.23);A.equal(report[id+'Ground'],report[id+'Returned']);
 disposeModel(m);
}
if(!base){
 const b=JSON.parse(readFileSync(dir+'/before.json','utf8'));
 for(const key of ['kestrelGround','kestrelClose','kestrelRetracting','kestrelAir','ternjetAir']) A.equal(report[key],b[key],key);
 A.deepEqual(report.kestrelStats,b.kestrelStats);
 for(const key of ['ternjetGround','ternjetClose','ternjetRetracting'])A.notEqual(report[key],b[key],key);
 A(report.ternjetStats.contacts.every((x:number)=>Math.abs(x)<.00001));
 A(b.ternjetStats.contacts.every((x:number)=>x>.001));
 A.equal(report.ternjetStats.meshes,b.ternjetStats.meshes);
}
writeFileSync(dir+'/'+(base?'before':'after')+'.json',JSON.stringify(report,null,2));
console.log('contact clearance (world units), gear mesh and triangle counts:',report.ternjetStats,'control:',report.kestrelStats);
