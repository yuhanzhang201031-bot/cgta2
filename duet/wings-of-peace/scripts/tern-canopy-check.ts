/** Regression at the actual solo aircraft factory and roster (software raster, not device GPU). */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {writeFileSync,readFileSync} from 'node:fs';
import * as T from 'three';
import {createModel,disposeModel} from '../src/client/render/models';
import {OrthoStudy} from '../src/client/render/ortho';
import {practiceAircraft} from '../src/client/flightRoster';
import {studioPose,studioProjection,type StudyFocus,type StudioModel} from '../src/client/render/airStudyMesh';
import {PracticeSwap} from '../src/client/practiceSwap';
const {createCanvas,loadImage}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const base=process.argv.includes('--before'),dir=process.env.TERN_CANOPY_QA;
assert(dir,'set TERN_CANOPY_QA to an existing output directory');
const W=900,H=490,data:Record<string,any>={};
for(const id of ['ternjet','kestrel','heron']){
  const d=practiceAircraft.find(p=>p.id===id)!; assert(d&&!d.weapons.length);
  const swap=new PracticeSwap<ReturnType<typeof createModel>>();
  let active:ReturnType<typeof createModel>|undefined;
  await swap.select(()=>Promise.resolve(),()=>createModel(d.id,'factory',true,false),()=>Promise.resolve(),v=>{active=v},disposeModel,e=>{throw e});
  assert(active);
  const m=active;let mesh=0,tri=0;
  const near=m.root.children.find(x=>x.userData.role==='lod')!;
  near.traverse(o=>{if(o instanceof T.Mesh){mesh++;const p=o.geometry.attributes.position;assert(Array.from(p.array as Float32Array).every(Number.isFinite));tri+=(o.geometry.index?.count??p.count)/3;}});
  const hinge=m.root.getObjectByName('canopy')?.children[0];assert(hinge&&hinge.userData.role==='canopyHinge'&&m.cockpit);
  data[id]={mesh,tri,hinge:hinge.position.toArray(),eye:m.cockpit.position.toArray()};
  if(id==='ternjet'){
    m.root.updateMatrixWorld(true);
    const glass=hinge.children.find(o=>o instanceof T.Mesh&&(o.material as T.Material).transparent) as T.Mesh<T.BufferGeometry,T.MeshPhysicalMaterial>;
    assert(glass);const bounds=new T.Box3().setFromObject(glass),span=bounds.max.z-bounds.min.z;
    // Sample the top of the rear headrest and both upper corners; exclude the hinge
    // itself when finding the uppermost interior object, not the model's bounding box.
    const rz=m.cockpit.position.z+.045-.30*span-.30, solids:T.Mesh[]=[];
    near.traverseVisible(o=>{if(o instanceof T.Mesh&&!o.material.transparent &&
      !m.canopy?.getObjectById(o.id))solids.push(o);});
    const materialSide=glass.material.side;glass.material.side=T.DoubleSide;
    const clearance:number[]=[];
    for(const x of [-.14,0,.14])for(const dz of [-.075,0,.075]){
      const cast=new T.Raycaster(new T.Vector3(x,5,rz+dz),new T.Vector3(0,-1,0));
      const roof=cast.intersectObject(glass,false)[0], top=cast.intersectObjects(solids,false)[0];
      assert(roof&&top);clearance.push(roof.point.y-top.point.y);
    }
    glass.material.side=materialSide;
    data.headrest={samples:clearance.length,clipped:clearance.filter(h=>h<=0).length,minimum:Math.min(...clearance)};
    if(!base){assert.equal(data.headrest.clipped,0);assert(data.headrest.minimum>.025);}
  }
  const modes:StudyFocus[]=id==='ternjet'?['nose','side','top','tail']:['nose'];
  if(m.gear)m.gear.visible=false;if(m.stores)m.stores.visible=false;
  m.flames.forEach(f=>{f.visible=false});
  for(const focus of modes){
    const canvas=createCanvas(W,H),ctx=canvas.getContext('2d');
    const L=m.root.userData.air?.L??d.size;const view={id,model:new OrthoStudy(m.root,L,true),length:L,air:true} as StudioModel;
    view.model.draw(canvas,studioProjection(view,{...studioPose(focus,true),focus,zoom:1,dx:0,dy:0},W,H));
    const rgba=ctx.getImageData(0,0,W,H).data;
    const key=id+'-'+focus;
    if(!base){
      const prev=createCanvas(W,H).getContext('2d');prev.drawImage(await loadImage(dir+'/'+key+'-before.png'),0,0);
      const v=prev.getImageData(0,0,W,H).data;let changed=0,silhouette=0;
      for(let i=0;i<v.length;i+=4){if(Math.max(...[0,1,2,3].map(j=>Math.abs(v[i+j]-rgba[i+j])))>14)changed++;if((v[i+3]>128)!==(rgba[i+3]>128))silhouette++;}
      data[key]={changed,silhouette};if(id!=='ternjet')assert.equal(changed,0,key);
    }
    writeFileSync(dir+'/'+key+(base?'-before':'-after')+'.png',canvas.toBuffer('image/png'));
  }
  disposeModel(m);
}
if(!base){
 const src=JSON.parse(readFileSync(dir+'/before.json','utf8'));
 for(const id of ['ternjet','kestrel','heron']){assert.deepEqual(data[id].eye,src[id].eye);assert.deepEqual(data[id].hinge,src[id].hinge);}
 assert(data['ternjet-nose'].changed>700);assert(data['ternjet-side'].changed>50);
 assert(data.ternjet.mesh-src.ternjet.mesh<=1);assert(data.ternjet.tri-src.ternjet.tri<1100);
}
writeFileSync(dir+'/'+(base?'before':'after')+'.json',JSON.stringify(data));console.log(JSON.stringify(data));
