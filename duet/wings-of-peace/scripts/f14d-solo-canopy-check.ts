/** Actual practice model factory; software render and scene ray queries, not device FPS. */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import * as T from 'three';
import { createModel, disposeModel } from '../src/client/render/models';
import { OrthoStudy } from '../src/client/render/ortho';
import { studioProjection, studioPose, type StudioModel, type StudyFocus } from '../src/client/render/airStudyMesh';
import { practiceAircraft } from '../src/client/flightRoster';
import { PracticeSwap } from '../src/client/practiceSwap';

const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const dir=process.env.F14_PROOF!;assert(dir);const base=process.argv.includes('--baseline'), stage=base?'before':'after';
type Model=ReturnType<typeof createModel>;
let active:Model|undefined;
const swap=new PracticeSwap<Model>();
const audit:Record<string,any>={};
for(const id of ['f14d','su35','ternjet']){
 const aircraft=practiceAircraft.find(v=>v.id===id);assert(aircraft);
 await swap.select(()=>Promise.resolve(),()=>createModel(aircraft.id,'factory',true,false),()=>Promise.resolve(),m=>{
  if(active)disposeModel(active);active=m;
 },disposeModel,e=>{throw e;});
 const m=active!;assert.equal(m.kind,'air');assert.equal(m.stores?.children.length??0,0);
 if(m.gear)m.gear.visible=false;m.flames.forEach(x=>x.visible=false);
 const hinge=m.root.getObjectByName('canopy')?.children[0];assert(hinge&&m.cockpit);
 const glass=hinge.children.find(x=>x instanceof T.Mesh&&(x.material as T.Material).transparent) as T.Mesh<T.BufferGeometry,T.MeshPhysicalMaterial>;
 assert(glass);m.root.updateMatrixWorld(true);
 const bounds=new T.Box3().setFromObject(glass),span=bounds.max.z-bounds.min.z;
 const near=m.root.children.find(x=>x.userData.role==='lod')!;const exterior:T.Mesh[]=[];
 const canopyParts=new Set<number>();hinge.traverse(n=>canopyParts.add(n.id));
 near.traverseVisible(n=>{if(n instanceof T.Mesh&&!canopyParts.has(n.id)&&!(n.material as T.Material).transparent)exterior.push(n);});
 const triangles=exterior.reduce((n,m)=>n+(m.geometry.index?.count??m.geometry.getAttribute('position').count)/3,0);
 const glSide=glass.material.side;glass.material.side=T.DoubleSide;
 const cast=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
 const roofSamples = [];
 for(const seat of [0,1]){
  if(seat&&id!=='f14d'&&id!=='ternjet')continue;
  const centre=m.cockpit.position.z+.045-.30*span*seat-.30;
  for(const x of [-.16,-.08,0,.08,.16])for(const d of [-.088,-.044,0,.044,.088]){
   cast.ray.origin.set(x,5,centre+d);
   const roof=cast.intersectObject(glass,false)[0],solid=cast.intersectObjects(exterior,false)[0];
   assert(roof&&solid);
   roofSamples.push(+((roof.point.y-solid.point.y).toFixed(6)));
  }
 }
 glass.material.side=glSide;
 audit[id]={eye:m.cockpit.position.toArray(),hinge:hinge.position.toArray(),nearMeshes:exterior.length,triangles,
  roof:{samples:roofSamples.length,worst:Math.min(...roofSamples),intersections:roofSamples.filter(h=>h<=0).length}};
 for(const [W,H,focus] of (id==='f14d'?[[920,510,'side'],[920,510,'nose'],[390,320,'nose']]:[[920,510,'nose']]) as [number,number,StudyFocus][]){
  const out=createCanvas(W,H);const L=m.root.userData.air?.L??aircraft.size;
  const view={id,model:new OrthoStudy(m.root,L,true),length:L,air:true} as StudioModel;
  view.model.draw(out,studioProjection(view,{...studioPose(focus,true),focus,zoom:id==='f14d'&&focus==='side'?.9:1.25,dx:0,dy:0},W,H));
  const pixels=out.getContext('2d').getImageData(0,0,W,H).data;
  const bytes=out.toBuffer('image/png');writeFileSync(dir+'/'+id+'-'+focus+'-'+W+'-'+stage+'.png',bytes);
  audit[id][focus+W]=createHash('sha256').update(pixels).digest('hex');
 }
}
if(active)disposeModel(active);
if(!base){
 const prior=JSON.parse(readFileSync(dir+'/before.json','utf8'));
 // In V137 Su-35S receives its own independent canopy art; its geometrical
 // envelope and entry are covered by su35-canopy-check and the entry fixture.
 const controlIds=process.argv.includes('--combined-release')?['ternjet']:['su35','ternjet'];
 for(const id of controlIds)assert.deepEqual(audit[id],prior[id],'non-target '+id);
 assert(prior.f14d.roof.intersections>0);
 assert.equal(audit.f14d.roof.intersections,0);
 assert(audit.f14d.roof.worst>.025);
 for(const key of ['nearMeshes','triangles'])assert.equal(audit.f14d[key],prior.f14d[key],'no additional outside complexity');
 for(const key of ['side920','nose920','nose390'])assert.notEqual(audit.f14d[key],prior.f14d[key],'visible before/after '+key);
 for(const key of ['eye','hinge'])assert.deepEqual(audit.f14d[key],prior.f14d[key],'preserve original '+key);
}
writeFileSync(dir+'/'+stage+'.json',JSON.stringify(audit,null,2));console.log(JSON.stringify(audit));
