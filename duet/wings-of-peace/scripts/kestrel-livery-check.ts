import A from 'node:assert/strict';
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createModel,disposeModel} from '../src/client/render/models';
import {airStudyModel,studioPose,studioProjection,studyWingTop,type StudyFocus} from '../src/client/render/airStudyMesh';
import {localAircraft} from '../src/client/flightRoster';
import {kestrelPaints} from '../src/shared/kestrelPaintIds';
import {skinsFor,sanitizeSkin} from '../src/shared/skins';
import type * as T from 'three';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const list=['factory',...kestrelPaints];
A.deepEqual(skinsFor(localAircraft.kestrel).slice(-5),kestrelPaints);
A.equal(sanitizeSkin(localAircraft.ternjet,'k-tidal'),'factory');
const counts:Array<{id:string;meshes:number;triangles:number;coated:number}>=[];
const photos:Record<string,string[]>={};
for(const id of list){
 const m=createModel('kestrel',id,true,false);A.equal(m.skin,id);A.equal(localAircraft.kestrel.weapons.length,0);
 let meshes=0,triangles=0,coated=0;m.root.traverse(o=>{
   const n=o as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>;if(!n.isMesh)return;meshes++;
   triangles+=(n.geometry.index?.count??n.geometry.attributes.position.count)/3;
   if(n.material?.name===id){coated++;A(n.geometry.attributes.uv);A(n.material.map);}
 });counts.push({id,meshes,triangles,coated});disposeModel(m);
 if(kestrelPaints.includes(id as any))A(coated>3);
 const study=airStudyModel('kestrel',id);const hashes=[];
 for(const [W,H,focus] of [[600,350,'gallery'],[600,350,'top'],[390,260,'gallery']] as [number,number,StudyFocus][]){
   const cv=createCanvas(W,H);const angle=focus==='top'?studyWingTop:studioPose(focus,true);
   study.model.draw(cv,studioProjection(study,{focus,...angle,zoom:1,dx:0,dy:0},W,H));
   const px=cv.getContext('2d').getImageData(0,0,W,H).data;
   let alpha=0;for(let j=3;j<px.length;j+=4)if(px[j]>100)alpha++;A(alpha>1200);
   hashes.push(createHash('sha256').update(px).digest('hex'));writeFileSync('proof/'+id+'-'+W+'-'+focus+'.png',cv.toBuffer('image/png'));
 }photos[id]=hashes;
}
for(let i=0;i<3;i++)A.equal(new Set(Object.values(photos).map(h=>h[i])).size,6);
A(counts.every(q=>q.meshes===counts[0].meshes&&q.triangles===counts[0].triangles));
for(const id of kestrelPaints){const a=createModel('kestrel',id,true,false),b=createModel('kestrel',id,false,false);const l:T.Mesh[]=[],r:T.Mesh[]=[];a.root.traverse(o=>{if((o as T.Mesh).isMesh)l.push(o as T.Mesh)});b.root.traverse(o=>{if((o as T.Mesh).isMesh)r.push(o as T.Mesh)});A(l.some((m,i)=>m.geometry===r[i].geometry));disposeModel(a);disposeModel(b);}
writeFileSync('proof/tests.json',JSON.stringify({counts,photos},null,2));
console.log(JSON.stringify({counts,totalImages:18,distinctEachView:6}));
