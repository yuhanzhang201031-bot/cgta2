// Exports the in-game model (createModel: game canopy, cockpit, gear, exhaust anchors, airframe detail) of each
// Cold War type as flat geometry for the GL preview renderer (cw-tools/afd/tools/render_cw.py). QA only.
import {createRequire} from 'node:module';
import fs from 'node:fs'; import path from 'node:path';
import * as T from 'three';
import {createModel} from '../../src/client/render/models';
import {SPECS} from '../../src/client/ext/coldwar/specs.js';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const [outDir,...ids]=process.argv.slice(2); fs.mkdirSync(outDir,{recursive:true});
const summary:Record<string,any>={};
const extra=ids.filter(i=>!(SPECS as any[]).some(s=>s.id===i)).map(id=>({id,name:id,L:20,canopy:{zf0:3,zf1:5}}));
for(const spec of [...(SPECS as any[]),...extra]){
  if(ids.length&&!ids.includes(spec.id))continue;
  const m=createModel(spec.id,undefined,false,false); const root=m.root; root.updateMatrixWorld(true);
  const chunks:Buffer[]=[],meshes:any[]=[]; let off=0;
  root.traverse(o=>{
    const mesh=o as T.Mesh; if(!mesh.isMesh)return;
    let vis=true; o.traverseAncestors(a=>{if(!a.visible||a.userData?.role==='lodfar'||a.name==='far')vis=false;}); if(!vis||!o.visible)return;
    const mat=(Array.isArray(mesh.material)?mesh.material[0]:mesh.material) as any; if(mat.transparent&&mat.opacity<.05)return;
    if(mat.blending===T.AdditiveBlending)return;
    let g=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry.clone(); g.applyMatrix4(mesh.matrixWorld);
    if(!g.attributes.normal)g.computeVertexNormals();
    const n=g.attributes.position.count, F=(nm:string,sz:number)=>g.attributes[nm]?Float32Array.from(g.attributes[nm].array as ArrayLike<number>).slice(0,n*sz):new Float32Array(n*sz);
    const col=F('color',3); const c=mat.color as T.Color|undefined;
    if(!g.attributes.color||!mat.vertexColors){ for(let i=0;i<n;i++){col[i*3]=c?.r??.6;col[i*3+1]=c?.g??.6;col[i*3+2]=c?.b??.6;} }
    else if(c&&(c.r!==1||c.g!==1||c.b!==1)) for(let i=0;i<n;i++){col[i*3]*=c.r;col[i*3+1]*=c.g;col[i*3+2]*=c.b;}
    const arrs=[F('position',3),F('normal',3),col,F('aSkin',4)];
    meshes.push({mat:mat.name||mat.type,n,offset:off,detail:!!g.attributes.aSkin,rough:mat.roughness??1,metal:mat.metalness??0,basic:!mat.isMeshStandardMaterial&&!mat.isMeshPhysicalMaterial});
    for(const a of arrs){chunks.push(Buffer.from(a.buffer));off+=a.byteLength;}
  });
  fs.writeFileSync(path.join(outDir,spec.id+'.bin'),Buffer.concat(chunks));
  const near=root.children.find(c=>c.name==='near')??root; const box=new T.Box3().setFromObject(near);
  const P=root.userData.airframeDetail?.params;
  summary[spec.id]={spec:JSON.parse(JSON.stringify(spec)),name:spec.name,L:spec.L,meshes,box:[box.min.toArray(),box.max.toArray()],detail:{params:P}};
  console.log(spec.id,meshes.length,'meshes',P?'detail':'NO detail');
}
fs.writeFileSync(path.join(outDir,'index.json'),JSON.stringify(summary));
