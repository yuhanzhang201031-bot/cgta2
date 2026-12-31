import A from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import * as T from 'three';
import {airStudyModel,studioPose,studioProjection,type StudyFocus} from '../src/client/render/airStudyMesh';
import {createModel,disposeModel} from '../src/client/render/models';
const {createCanvas,loadImage}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const W=768,H=400,base=process.argv.includes('--baseline'), out=process.env.HERON_QA_DIR??'.';
const data:Record<string,unknown>={};
const chk=(id:string)=>{
  const m=createModel(id,'factory',false,false);const budget=(name:string)=>{
    const q=m.root.children.find(n=>n.userData.role===name)!;A(q);const old=q.visible;q.visible=true;
    let meshes=0,tris=0;q.traverseVisible(n=>{if(n instanceof T.Mesh){meshes++;const p=n.geometry.attributes.position;
      tris+=(n.geometry.index?.count??p.count)/3;A(Array.from(p.array as Float32Array).every(Number.isFinite));}});
    q.visible=old;return{meshes,tris};
  };const b={near:budget('lod'),far:budget('lodfar'),propellers:m.root.getObjectsByProperty('name','transport-propeller').length,gear:!!m.gear};disposeModel(m);return b;
};
for(const id of ['heron','horizon','ternjet']){
  const stats=chk(id);data[id]=stats;if(id==='heron')A.equal(stats.propellers,4);
  const obj=airStudyModel(id,'factory','neutral');
  for(const focus of (id==='heron'?['side','tail','detail','front']:['detail']) as StudyFocus[]){
    const canvas=createCanvas(W,H);const p=studioPose(focus,true);obj.model.draw(canvas,studioProjection(obj,{...p,focus,dx:0,dy:0,zoom:1},W,H));
    const ctx=canvas.getContext('2d'),rgba=ctx.getImageData(0,0,W,H).data;
    const key=id+'-'+focus,file=out+'/'+key;
    const hash=createHash('sha256').update(rgba).digest('hex');let opaque=0;
    for(let i=3;i<rgba.length;i+=4)opaque+=rgba[i]>100?1:0;A(opaque>1000,key);
    if(base){writeFileSync(file+'-before.png',canvas.toBuffer('image/png'));data[key]={hash,opaque};continue;}
    const c0=createCanvas(W,H),c0ctx=c0.getContext('2d');c0ctx.drawImage(await loadImage(file+'-before.png'),0,0);const prev=c0ctx.getImageData(0,0,W,H).data;
    let changed=0,sil=0;for(let i=0;i<rgba.length;i+=4){
      if(Math.max(...[0,1,2,3].map(k=>Math.abs(prev[i+k]-rgba[i+k])))>12)changed++;
      if((prev[i+3]>100)!==(rgba[i+3]>100))sil++;
    }if(id!=='heron')A.equal(changed,0,key);
    writeFileSync(file+'-after.png',canvas.toBuffer('image/png'));data[key]={hash,opaque,changed,sil};
  }
}
if(!base){
  const old=JSON.parse(readFileSync(out+'/before.json','utf8'));
  const stat=data.heron as {near:{meshes:number,tris:number},far:{meshes:number,tris:number}};
  A.equal(stat.near.meshes,old.heron.near.meshes);A.equal(stat.far.meshes,old.heron.far.meshes);
  A(stat.near.tris>old.heron.near.tris && stat.near.tris-old.heron.near.tris<1400);
  A(stat.far.tris-old.heron.far.tris<=200);
  A((data['heron-tail'] as {changed:number}).changed>200);
  A((data['heron-detail'] as {sil:number}).sil>80);
  A((data['heron-front'] as {changed:number}).changed<100);
}
writeFileSync(out+'/'+(base?'before':'after')+'.json',JSON.stringify(data,null,2));console.log(JSON.stringify(data));
