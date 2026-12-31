/** Regression for the V132 city sedan, through the same two ambient actor paths
 * used in play. Optional geometry dump for identical-camera A/B screenshots. */
import A from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import * as T from 'three';
import {smallCar} from '../src/client/street/art';
import {Traffic} from '../src/client/street/traffic';
import {buildWorld} from '../src/shared/world';
import {MAP_BY_ID} from '../src/shared/maps';
import {PRESETS} from '../src/client/settings';
import type {Plans,Track} from '../src/client/street/routes';
const hash=(g:T.BufferGeometry)=>{
 const h=createHash('sha256');for(const key of ['position','normal','color'])h.update(Buffer.from(g.attributes[key].array.buffer));return h.digest('hex');
};
const old=smallCar(0,true),fresh=smallCar(0,true,true);
const tris=(g:T.BufferGeometry)=>(g.index?.count??g.attributes.position.count)/3;
A(hash(old)!==hash(fresh));A.equal(hash(smallCar(0,true,true)),hash(fresh));
for(let t=0;t<6;t++){
 A.equal(hash(smallCar(t,false,true)),hash(smallCar(t,false)));
 if(t)A.equal(hash(smallCar(t,true,true)),hash(smallCar(t,true)));
}
A(tris(fresh)<650);fresh.computeBoundingBox();old.computeBoundingBox();
for(const key of ['x','y','z'] as const)for(const corner of ['min','max'] as const)A(Math.abs(old.boundingBox![corner][key]-fresh.boundingBox![corner][key])<.04);
for(const key of ['position','normal','color'])A(fresh.attributes[key].array.every(Number.isFinite));
const zz=1.46;
for(const s of [-1,1])for(const eje of [-zz,zz]){
 const hit=new T.Raycaster(new T.Vector3(s*2,.51,eje),new T.Vector3(-s,0,0),0,1.27);
 const model=(g:T.BufferGeometry)=>new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide}));
 A(hit.intersectObject(model(old)).length>0);A.equal(hit.intersectObject(model(fresh)).length,0);
}
let n=0,fixtureForWheel:T.InstancedMesh|undefined;
for(const online of [false,true])for(const map of ['metro','pacific'] as const)for(const preset of ['low','medium','high','ultra'] as const){
 const w=buildWorld(MAP_BY_ID[map],online),x=415,z=-64;
 const track={x:x+18,z,dx:0,dz:1,cx:x+18,cz:z+20,length:40,speed:3,phase:.46,walk:false,type:0} as Track;
 const plans:Plans={lamps:[],bays:[{x,y:w.heightAt(x,z)+.025,z,type:0,heading:0}],trails:[track]};
 const tr=new Traffic(w,plans,PRESETS[preset],new T.Group());
 for(let tick=0;tick<3;tick++){
  tr.update(1/60,new T.Vector3(x+10,w.heightAt(x,z)+7,z+8),[]);
  const node=tr.pools.find(p=>p.node.name==='street/cars-0')!.node, wheel=tr.pools.find(p=>p.node.name==='street/wheels')!.node;
  A.equal(node.count,2);A.equal(wheel.count,8);A.equal(node.geometry.groups.length,0);
  A.equal(hash(node.geometry),hash(map==='metro'&&preset!=='low'?fresh:old));
  A.equal(tr.present.filter(a=>a.kind==='car').length,1);A.equal(tr.present.filter(a=>a.kind==='parked').length,1);
  if(map==='metro'&&preset==='high')fixtureForWheel=wheel;
  n++;
 }
}
console.log({actorFixtures:n,openingRays:4,baseTriangles:tris(old),candidateTriangles:tris(fresh),extraDraws:0});
if(process.argv[2]){
 const dump=(g:T.BufferGeometry)=>({p:Array.from(g.attributes.position.array),rgb:Array.from(g.attributes.color.array)});
 writeFileSync(process.argv[2],JSON.stringify({base:dump(old),candidate:dump(fresh),wheel:dump(fixtureForWheel!.geometry)}));
}
