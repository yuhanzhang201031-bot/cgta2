/** Real playable Slate link matrices, original material/geometry and rendered close-ups.
 * Software rasterizer is a review image, not captured GPU gameplay. */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import * as T from 'three';
import {GroundRange} from '../src/client/groundRange';
import {GroundState,noFootInput} from '../src/client/groundState';
import {createModel,disposeModel} from '../src/client/render/models';
import {OrthoStudy} from '../src/client/render/ortho';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{window:globalThis,document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const dir=process.env.SLATE_PROOF!;assert(dir);const base=process.argv.includes('--baseline'), tag=base?'before':'after';
const seq=(a:ArrayLike<number>)=>Array.from(a);
const sum=(a:ArrayLike<number>)=>createHash('sha256').update(JSON.stringify(seq(a))).digest('hex');
const range=new GroundRange(), source=createModel('m1a2','factory',false,false);
assert.equal(range.tank.root.getObjectByName('turret'),undefined,'unarmed practice');
const s=new GroundState();s.begin();s.active='tank';range.update(s,0);
const repeat=(v:number[],gap:number)=>{
 let n=0;for(let i=gap;i<v.length;i++)if(v[i]===v[i-gap])n++;
 return {pairs:v.length-gap,repeat:n};
};
const controls=source.links.map(({mesh})=>sum(mesh.instanceColor!.array));
const proof=range.tank.links.map(({mesh},i)=>{
 const a=seq(mesh.instanceColor!.array);
 const r=a.filter((_,j)=>j%3===0);
 assert.equal(mesh.material,source.links[i].mesh.material);
 return {count:mesh.count,colour:a.length,sourceMat:mesh.material===source.links[i].mesh.material,
  lag23:repeat(r,23),tones:new Set(r).size,mean:r.reduce((l,v)=>l+v,0)/r.length,
  positionHash:sum(mesh.geometry.attributes.position.array),normalHash:sum(mesh.geometry.attributes.normal.array),
  uvHash:sum(mesh.geometry.attributes.uv.array),matrix:sum(mesh.instanceMatrix.array),colourHash:sum(a)
 };
});
function close(side:number,view:string){
 const inst=range.tank.links[side].mesh, sample=new T.Group();sample.userData.studio='ground';inst.updateWorldMatrix(true,false);
 const matrix=new T.Matrix4(),tint=new T.Color(),p=new T.Vector3(),root=new T.Matrix4().copy(range.tank.root.matrixWorld).invert();
 const world=new T.Matrix4().multiplyMatrices(root,inst.matrixWorld);
 for(let i=0;i<inst.count;i++){
  inst.getMatrixAt(i,matrix);p.setFromMatrixPosition(matrix);
  if(view==='two-strips'?(p.y<.30||Math.abs(p.z)>3.6):(p.y<.39||p.z<.24||p.z>3.6))continue;
  const mat=(inst.material as T.MeshStandardMaterial).clone();
  inst.getColorAt(i,tint);mat.color.copy(tint);
  // The fixed CPU view uses a representative steel highlight. The game's
  // original swatch shader/roughness textures are shared and untouched.
  mat.roughness=.66;mat.metalness=.51;
  const o=new T.Mesh(inst.geometry,mat);o.matrix.copy(matrix).premultiply(world);o.matrixAutoUpdate=false;sample.add(o);
 }
 assert(sample.children.length>=7);
 const dst=createCanvas(960,385),study=new OrthoStudy(sample,view==='two-strips'?7.85:5,true);
 study.draw(dst,{az:side?.36:-.36,elev:view==='two-strips'?.58:.34,zoom:1.18,fast:true});
 const p0=dst.getContext('2d').getImageData(0,0,dst.width,dst.height).data;assert(p0.some(n=>n>200));
 writeFileSync(dir+'/'+view+'-'+side+'-'+tag+'.png',dst.toBuffer('image/png'));
 sample.children.forEach(o=>((o as T.Mesh).material as T.Material).dispose());
 return createHash('sha256').update(p0).digest('hex');
}
const art=[close(0,'two-strips'),close(1,'two-strips'),close(1,'link-angle')];
const colour=range.tank.links.map(({mesh})=>sum(mesh.instanceColor!.array));
const motionSamples=[];
for(const hz of [30,60,120])for(const forward of [1,-1]){
 for(let i=0;i<hz;i++){
  s.step({...noFootInput,forward,right:i<hz*.5?.68:-.46},1/hz);
  range.update(s,1/hz);
 }
 motionSamples.push(range.tank.links.map(({mesh})=>sum(mesh.instanceMatrix.array)));
}
assert.deepEqual(range.tank.links.map(({mesh})=>sum(mesh.instanceColor!.array)),colour);
assert.deepEqual(source.links.map(({mesh})=>sum(mesh.instanceColor!.array)),controls);
range.dispose();disposeModel(source);
const result={proof,controls,motionSamples,art};
if(!base){
 const old=JSON.parse(readFileSync(dir+'/before.json','utf8'));
 assert.deepEqual(motionSamples,old.motionSamples);
 assert.deepEqual(controls,old.controls);
 for(const [i,a] of proof.entries()){
  const b=old.proof[i];assert.equal(b.lag23.pairs,b.lag23.repeat);assert.equal(a.lag23.repeat,0);
  assert(a.tones>b.tones*2);assert(Math.abs(a.mean-b.mean)<.022);
  for(const k of ['count','colour','sourceMat','positionHash','normalHash','uvHash','matrix'] as const)assert.equal(a[k],b[k]);
 }
 assert(art.every((a,i)=>a!==old.art[i]));
}
writeFileSync(dir+'/'+tag+'.json',JSON.stringify(result,null,2));
console.log(JSON.stringify({mode:tag,links:proof.map(({count,lag23,tones,mean})=>({count,lag23,tones,mean})),motionSamples:motionSamples.length,visibleCPUViews:art.length}));
