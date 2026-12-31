/** Metro civilian parked/moving models: assert widths, detail/poly budget
 * and actual traffic geometry selection without needing a WebGL context. */
import A from 'node:assert/strict';
import * as T from 'three';
import {createHash} from 'node:crypto';
import {Traffic} from '../src/client/street/traffic';
import {carWidths,carLengths,smallCar} from '../src/client/street/art';
import {buildWorld} from '../src/shared/world';
import {MAP_BY_ID} from '../src/shared/maps';
import {PRESETS} from '../src/client/settings';
const hash=(g:T.BufferGeometry)=>{
 const h=createHash('sha256');
 for(const k of ['position','normal','color'])h.update(Buffer.from(g.attributes[k].array.buffer));
 return h.digest('hex');
};
function near(a:number,b:number){A(Math.abs(a-b)<.041,`${a} vs ${b}`);}
for(let i=0;i<6;i++){
 const base=smallCar(i),detail=smallCar(i,true),repeat=smallCar(i,true);
 const varied=i===3||i===5;A.equal(hash(base)===hash(detail),!varied);
 A.equal(hash(detail),hash(repeat));
 for(const g of [base,detail]){
  for(const k of ['position','normal','color'])A(g.attributes[k].array.every(Number.isFinite));
  g.computeBoundingBox();
 }
 const a=base.boundingBox!,b=detail.boundingBox!;
 for(const k of ['x','y','z'] as const){near(a.min[k],b.min[k]);near(a.max[k],b.max[k]);}
 A(detail.attributes.position.count<=base.attributes.position.count);
 if(varied)console.log(i===3?'Hatchback':'Fastback',base.attributes.position.count/3,'→',detail.attributes.position.count/3);
}
for(const online of [false,true])for(const preset of ['low','high'] as const){
 const w=buildWorld(MAP_BY_ID.metro,online), x=415,z=-64;
 const bays=[3,5].map((type,i)=>({x:x+i*12,y:w.heightAt(x+i*12,z)+.025,z,type,heading:Math.PI/2}));
 const root=new T.Group(), tr=new Traffic(w,{bays,lamps:[],trails:[]},PRESETS[preset],root);
 tr.update(0,new T.Vector3(425,8,-60),[]);
 A.equal(tr.present.length,2);A.equal(root.children.length,13);
 for(const [i,type] of [3,5].entries()){
  const n=tr.pools.find(p=>p.node.name==='street/cars-'+type)!.node;
  A.equal(n.count,1);A.equal(hash(n.geometry),hash(smallCar(type,preset==='high')));
  const m=new T.Matrix4();n.getMatrixAt(0,m);const p=new T.Vector3().setFromMatrixPosition(m);
  near(p.x,bays[i].x);near(p.z,bays[i].z);
  A(carWidths[type]>0&&carLengths[type]>0);
 }
 A.equal(tr.pools.find(p=>p.node.name==='street/wheels')!.node.count,8);
 console.log({online,preset,actors:tr.present.length,batches:root.children.length});
}
