// node --import tsx scripts/pacific-access-check.ts
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import * as T from 'three';
import {MAPS} from '../src/shared/maps';
import {buildWorld} from '../src/shared/world';
import {PRESETS} from '../src/client/settings';
import {Environment3D} from '../src/client/render/env';
import {PacificAccess,accessSiteOffsets} from '../src/client/render/pacificAccess';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{window:globalThis,document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});

for(const solo of [false,true])for(const map of MAPS){
 const w=buildWorld(map,solo),snapshot=JSON.stringify([w.buildings,w.piers,w.roads]);
 const heights=w.heights.slice(),surfaces=w.surf.slice();
 function make(gfx:typeof PRESETS.high){
  const e=Object.assign(Object.create(Environment3D.prototype),{w,gfx,group:new T.Group(),materials:[],tiles:[],district:{}});
  e.buildPiers();return e;
 }
 const low=make(PRESETS.low),high=make(PRESETS.high);
 const access:PacificAccess|undefined=high.pacificAccess;
 assert.equal(!!access,map.id==='pacific');
 assert.equal(low.pacificAccess,undefined);
 assert.equal(low.group.children.length+(access?1:0),high.group.children.length);
 const init=(e:typeof low)=>e.group.children.filter((m:T.Mesh)=>m!==access?.mesh)
   .map((m:T.Mesh)=>[m.geometry.attributes.position.array,m.geometry.index?.array,
      m.position.toArray(),m.rotation.toArray(),m instanceof T.InstancedMesh?m.instanceMatrix.array:null]);
 assert.deepEqual(init(high),init(low));
 if(access){
  const {mesh,centers}=access, g=mesh.geometry;
  assert.equal(centers.length,12);
  const sh={...T.ShaderLib.standard,uniforms:{} as Record<string,{value:number}>};
  (mesh.material as T.MeshStandardMaterial).onBeforeCompile(sh as never,null as never);
  assert(sh.fragmentShader.includes('if(accessCut>accessNoise)discard;'));
  assert.equal(sh.uniforms.uQuayAccessFade.value,99);
  assert.equal(mesh.count,0);assert(!mesh.visible&&!mesh.castShadow&&mesh.receiveShadow);
  g.computeBoundingBox();
  const b=g.boundingBox!;
  assert(b.min.x>=-.005&&b.max.x<.4&&b.max.y<0&&b.min.y<-3.8);
  assert(b.min.z>=-.85&&b.max.z<=.85);
  for(const p of w.piers){
    for(const z of accessSiteOffsets){
      const n=Array.from({length:12},(_,i)=>(i-5.5)*p.d/12);
      assert(n.every(i=>Math.abs(z-i)>2.5),'fender intersects ladder');
      for(const side of [-1,1]){
        assert.equal(w.groundAt(p.x+side*(p.w*.5-.02),p.z+z),p.y);
        assert(w.heightAt(p.x+side*(p.w*.5+.5),p.z+z)<0,'ladder blocked by shore');
      }
    }
  }
  const p=centers[4],k=new T.Matrix4();
  access.update(p,1,3000);assert(mesh.count>0&&mesh.visible);
  const anchor=Array.from({length:mesh.count},(_,i)=>{
    mesh.getMatrixAt(i,k);return new T.Vector3().setFromMatrixPosition(k);
  });
  assert(anchor.some(a=>a.x===p.x&&a.z===p.z&&a.y===p.y+2.05),'active draw lacks close ladder');
  const ver=mesh.instanceMatrix.version;
  access.update(p.clone().addScalar(.005),1,3000);assert.equal(mesh.instanceMatrix.version,ver);
  access.update(p.clone().setY(600),3,3000);assert(!mesh.visible&&mesh.count===0);
  access.update(p.clone().add(new T.Vector3(0,140,0)),1,3000);assert(!mesh.visible);
  access.update(p.clone().add(new T.Vector3(0,140,0)),2,3000);assert(mesh.visible);
  assert.equal(sh.uniforms.uQuayAccessFade.value,198);
  access.update(p,2,85);assert.equal(sh.uniforms.uQuayAccessFade.value,85);
  const samples:number[]=[];
  for(const y of [0,8,30,80,117,160,260,500])for(let x=-270;x<=270;x+=9)for(let z=-3400;z<=-2900;z+=9){
    access.update(new T.Vector3(x,y,z),1,3000);samples.push(mesh.count);
    if(y>=117)assert.equal(mesh.count,0);
    else assert.equal(mesh.visible,mesh.count>0);
  }
  const tris=g.index!.count/3;
  assert(tris<=850&&Math.max(...samples)<=4,JSON.stringify({tris,max:Math.max(...samples)}));
  console.log({solo,sites:centers.length,samples:samples.length,
    drawBatches:1,tris,peakSubmitted:tris*Math.max(...samples)});
 }
 assert.deepEqual(w.heights,heights);assert.deepEqual(w.surf,surfaces);
 assert.equal(JSON.stringify([w.buildings,w.piers,w.roads]),snapshot);
}
