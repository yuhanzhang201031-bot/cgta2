import { strict as A } from 'node:assert';
import * as T from 'three';
import { buildWorld, GRID, Surf, type World } from '../src/shared/world';
import { MAPS } from '../src/shared/maps';
import { GroundCover } from '../src/client/render/grass';
import { PRESETS } from '../src/client/settings';

const saved=globalThis.performance;
Object.defineProperty(globalThis,'performance',{value:{now:()=>0},configurable:true});
const cols=new Float32Array((GRID+1)**2*3).fill(.30);
const keys=(c:GroundCover)=>Array.from({length:c.mesh?.count??0},(_,i)=>{
  const m=c.mesh!.instanceMatrix.array;return [m[16*i+12],m[16*i+14]];
});
const fake=(empty:boolean)=>({
  roads:[],airfields:[],def:MAPS[0],
  surfAt:(x:number)=>empty&&x>=-16&&x<=0?Surf.Rock:Surf.Grass,
  heightAt:()=>10,normalAt:()=>[0,1,0],pointInBuilding:()=>false
} as unknown as World);
try{
  for(const preset of ['low','medium','high'] as const){
    const g={preset,...PRESETS[preset]}, scene=new T.Scene();
    const c=new GroundCover(fake(true),g,scene,cols);
    c.update(0,new T.Vector3(0,13,0));
    if(preset==='low'){A.equal(c.mesh,null);A.equal(scene.children.length,0);continue;}
    const r=preset==='high'?62:42, p=keys(c);
    A(p.filter(([x,z])=>x>12&&x<r-9&&Math.abs(z)<16).length>200,'empty cell stops row prematurely');
    A(!p.some(([x])=>x>=-16&&x<=0),'tufts grew in rock');
    A(p.every(([x,z])=>Math.hypot(x,z)<=r+4.011),'fully faded positions should not be uploaded');
    const h=new GroundCover(fake(false),g,new T.Scene(),cols);
    const cam=new T.Vector3(0,13,0);
    h.update(0,cam);
    const a=keys(h);
    A(a.some(([x,z])=>Math.hypot(x,z)>r+1&&Math.hypot(x,z)<r+3.999),'lost movement margin');
    const count=h.mesh!.count;
    const m=h.mesh!.instanceMatrix;
    A.equal(m.updateRanges[0].count,count*16);
    A.equal(h.mesh!.instanceColor!.updateRanges[0].count,count*3);
    A.equal(h.mesh!.geometry.attributes.position.count,33);
    cam.x=3.99;const stamp=m.version;h.update(1,cam);A.equal(m.version,stamp,'unexpected refresh within guard');
    cam.x=4;h.update(2,cam);A(m.version>stamp,'missing refresh');
    cam.y=1000;h.update(3,cam);A.equal(h.mesh!.visible,false);
    console.log({preset,afterVoid:p.length,allGrass:a.length,movementMargin:r+4});
  }
  for(const def of MAPS){
    const w=buildWorld(def,true),c=new GroundCover(w,{preset:'high',...PRESETS.high},new T.Scene(),cols);
    const sp=w.spawns[0].ground[0];
    for(const [dx,dz] of [[0,0],[21,13],[-15,24],[40,-37]]){
      const x=sp.x+dx,z=sp.z+dz;
      c.update(0,new T.Vector3(x,w.heightAt(x,z)+3,z));
      for(const [px,pz] of keys(c)){
        A(Math.hypot(px-x,pz-z)<=66.011);
        A(!w.pointInBuilding(px,w.heightAt(px,pz)+.3,pz));
        A(w.heightAt(px,pz)>.398);
      }
    }
    console.log({map:def.id,updatedInstances:c.mesh!.count});
  }
}finally{Object.defineProperty(globalThis,'performance',{value:saved,configurable:true});}
