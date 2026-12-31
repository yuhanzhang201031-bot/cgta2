// Production meshes from the unarmed solo apron; CPU proof uses the same vertices
// and each instance matrix, but is not WebGL or a device performance benchmark.
import A from 'node:assert/strict';
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import * as T from 'three';
import {GroundRange} from '../src/client/groundRange';
import {GroundState,noFootInput} from '../src/client/groundState';
import {createModel,disposeModel} from '../src/client/render/models';
import {trackPathOf,placeLinks} from '../src/client/render/models_tank';
import {OrthoStudy} from '../src/client/render/ortho';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{window:globalThis,document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const original=createModel('m1a2','factory',false,false);
const init=original.links.map(x=>Array.from(x.mesh.instanceColor!.array));
const range=new GroundRange(),links=range.tank.links;
const s=new GroundState();s.begin();s.active='tank';
A.equal(range.tank.root.getObjectByName('turret'),undefined);
A.equal(links.length,2);
A.equal(links[0].mesh.geometry,links[1].mesh.geometry);
A.notEqual(links[0].mesh.geometry,original.links[0].mesh.geometry);
let tris=0;
for(const [i,{mesh}] of links.entries()){
 const old=original.links[i].mesh,geom=mesh.geometry,src=old.geometry;
 A.equal(mesh.count,old.count);A.deepEqual(mesh.instanceMatrix.array,old.instanceMatrix.array);
 A.notDeepEqual(Array.from(mesh.instanceColor!.array),init[i]);A.deepEqual(Array.from(old.instanceColor!.array),init[i]);
 A.equal(mesh.material,old.material);A.equal(mesh.userData.role,old.userData.role);
 geom.computeBoundingBox();src.computeBoundingBox();
 A(src.boundingBox!.containsBox(geom.boundingBox!));
 A.equal(geom.attributes.position.count,src.attributes.position.count);
 A.equal(geom.attributes.color.count,src.attributes.color.count);
 A(geom.attributes.normal.array.every(Number.isFinite));
 tris+=mesh.count*geom.attributes.position.count/3;
}
const baseline=createModel('m1a2','factory',false,false);
A.deepEqual(baseline.links.map(o=>Array.from(o.mesh.instanceColor!.array)),init);
for(const [i,belt] of range.tank.belts.entries())A.equal(belt.map!.image,baseline.belts[i].map!.image);
const memo=links.map(l=>l.mesh.instanceMatrix.version);
let frames=0;
for(const hz of [30,60,120])for(const f of [1,-1])for(let i=0;i<hz*1.3;i++){
 s.step({...noFootInput,forward:f,right:(i<hz*.65?1:-1)*.63},1/hz);
 range.update(s,1/hz);frames++;
 for(const [k,link] of links.entries()){
  placeLinks(original.links[k].mesh,trackPathOf(link.key)!,link.off);
  A.deepEqual(link.mesh.instanceMatrix.array,original.links[k].mesh.instanceMatrix.array, 'visual tread cannot perturb link placement');
 }
}
A(links.every((l,i)=>l.mesh.instanceMatrix.version>memo[i]));
const coords=new T.Matrix4();
function sample(mesh:T.InstancedMesh,art:boolean){
 const g=new T.Group();g.userData.studio='ground';
 const pick:T.Matrix4[]=[];
 for(let i=0;i<mesh.count;i++){
  mesh.getMatrixAt(i,coords);
  const e=coords.elements;
  if(e[13]>.8&&Math.abs(e[14])<1.3)pick.push(coords.clone());
 }
 A(pick.length>7);
 const tint=new T.Color();
 for(const m of pick){
  let k=0;
  for(;k<mesh.count;k++){mesh.getMatrixAt(k,coords);if(m.equals(coords))break;}
  const mat=(mesh.material as T.MeshStandardMaterial).clone();
  mesh.getColorAt(k,tint);mat.color.copy(tint);mat.roughness=.59;
  const detail=new T.Mesh(mesh.geometry,mat);
  detail.matrix.copy(m);detail.matrixAutoUpdate=false;g.add(detail);
 }
 const dst=createCanvas(620,342);
 new OrthoStudy(g,2.62,true).draw(dst,{az:.21,elev:art?.29:.15,zoom:.90,fast:true});
 return dst;
}
let results=0;
for(const view of [false,true]){
 const imgs=[sample(original.links[1].mesh,view),sample(links[1].mesh,view)],p=imgs.map(c=>c.getContext('2d').getImageData(0,0,620,342).data);
 let changed=0;for(let i=0;i<p[0].length;i+=4)if(Math.abs(p[0][i]-p[1][i])+Math.abs(p[0][i+1]-p[1][i+1])+Math.abs(p[0][i+2]-p[1][i+2])>30)changed++;
 A(changed>450);results+=changed;
 if(view&&process.env.TRACK_PROOF){
  const out=createCanvas(1280,448),ctx=out.getContext('2d');
  ctx.fillStyle='#1a292c';ctx.fillRect(0,0,out.width,out.height);
  ctx.fillStyle='#e3efec';ctx.font='bold 24px sans-serif';ctx.fillText('SLATE / UNARMED APRON TRAINER',14,34);
  ctx.font='16px sans-serif';ctx.fillText('Actual game link meshes • fixed view • offline model preview',14,58);
  imgs.forEach((pic,i)=>{const x=i*638+10;ctx.drawImage(pic,x,69);ctx.fillText(i?'V97 / FACETED COVERS + WORN STEEL':'V96 / ORIGINAL FINISH',x+5,429);});
  writeFileSync(process.env.TRACK_PROOF,out.toBuffer('image/jpeg',92));
 }
}
const own=links[0].mesh.geometry;
let thrown=0,shared=0;
own.addEventListener('dispose',()=>thrown++);
original.links[0].mesh.geometry.addEventListener('dispose',()=>shared++);
range.dispose();range.dispose();
A.equal(thrown,1);A.equal(shared,0);
disposeModel(original);disposeModel(baseline);
console.log({frames,draws:2,tris,changedPixelsAcrossTwoViews:results,backing:'actual model, CPU fixed-view; no WebGL test'});
