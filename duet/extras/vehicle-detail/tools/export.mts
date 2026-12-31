// usage: SRC=<root> tsx --import stub.mjs export.mts <outDir> ids...
import fs from 'node:fs';
const R=process.env.SRC!;
const THREE=await import(R+'/node_modules/three/build/three.module.js');
const { createModel } = await import(R+'/src/client/render/models.ts');
const out=process.argv[2]; fs.mkdirSync(out,{recursive:true});
const ids=process.argv.slice(3);
function visibleIn(o:any){ for(let p=o;p;p=p.parent) if(!p.visible) return false; return true; }
const tmpM=new THREE.Matrix4(), nM=new THREE.Matrix3(), v=new THREE.Vector3(), n=new THREE.Vector3();
function collect(root:any){
  const P:number[]=[],N:number[]=[],C:number[]=[]; let tris=0, draws=0; const meshes:any[]=[];
  root.traverse((o:any)=>{ if((o.isMesh)&&visibleIn(o)) meshes.push(o); });
  for(const o of meshes){
    const g=o.geometry,pos=g.attributes.position; if(!pos) continue;
    const mats=Array.isArray(o.material)?o.material:[o.material]; const mat=mats[0];
    if(mat.visible===false) continue;
    if(mat.isShaderMaterial && !mat.isMeshStandardMaterial && mat.blending!==1) continue; // flames etc
    if(mat.transparent && mat.opacity<0.35) continue;
    const nor=g.attributes.normal, col=g.attributes.color; const mc=mat.color?mat.color:new THREE.Color(.6,.6,.6);
    const glass = !!(mat.transmission>0 || (mat.transparent && mat.opacity<0.9));
    const cnt=o.isInstancedMesh?o.count:1; draws++;
    for(let inst=0;inst<cnt;inst++){
      tmpM.copy(o.matrixWorld); if(o.isInstancedMesh){const im=new THREE.Matrix4();o.getMatrixAt(inst,im);tmpM.multiply(im);}
      nM.getNormalMatrix(tmpM); const flip=tmpM.determinant()<0;
      const idx=g.index?g.index.array:null; const tc=idx?idx.length:pos.count;
      for(let k=0;k<tc;k+=3){ const ia=[idx?idx[k]:k, idx?idx[k+(flip?2:1)]:k+(flip?2:1), idx?idx[k+(flip?1:2)]:k+(flip?1:2)];
        for(const i of ia){ v.fromBufferAttribute(pos,i).applyMatrix4(tmpM); P.push(v.x,v.y,v.z);
          if(nor){n.fromBufferAttribute(nor,i).applyMatrix3(nM).normalize(); N.push(n.x,n.y,n.z);} else N.push(0,0,0);
          let r=mc.r,gg=mc.g,b=mc.b; if(col&&mat.vertexColors){r*=col.getX(i);gg*=col.getY(i);b*=col.getZ(i);}
          if(glass){r=.12;gg=.16;b=.2;}
          C.push(r,gg,b); }
        tris++; }
    }
  }
  return {P:new Float32Array(P),N:new Float32Array(N),C:new Float32Array(C),tris,draws};
}
const sum:any=fs.existsSync(`${out}/summary.json`)?JSON.parse(fs.readFileSync(`${out}/summary.json`,'utf8')):{};
for(const id of ids){
  const t0=performance.now(); let m:any;
  try{ m=createModel(id);}catch(e:any){console.log('FAIL',id,e.message);continue;}
  const ms=performance.now()-t0; const root=m.root; root.updateMatrixWorld(true);
  const d=collect(root);
  fs.writeFileSync(`${out}/${id}.bin`,Buffer.concat([d.P,d.N,d.C].map((b:any)=>Buffer.from(b.buffer))));
  const box=new THREE.Box3().setFromObject(root);
  sum[id]={tris:d.tris,draws:d.draws,ms:+ms.toFixed(1),kind:m.kind,box:[box.min.toArray(),box.max.toArray()]};
  console.log(id,d.tris,d.draws,ms.toFixed(0)+'ms');
}
fs.writeFileSync(`${out}/summary.json`,JSON.stringify(sum,null,1));
