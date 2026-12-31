// Geometry audit of the V165 tank models: floating parts, size vs published figures, LOD triangle budgets.
import './stubdom.mjs';
import * as THREE from 'three';
const SRC=process.env.SRC;
const {buildTank}=await import(SRC+'/client/render/models_tank.ts');
const {TANKS}=await import(SRC+'/shared/vehicles.ts');
const {TANK_GEO}=await import(SRC+'/shared/tankgeo.ts');
function comps(root){ // connected components of world-space triangles (vertex welding at 1 mm)
  root.updateMatrixWorld(true); const out=[];
  root.traverse(o=>{ if(!o.isMesh)return; let vis=true;o.traverseAncestors(a=>{if(a.userData?.role==='lodfar')vis=false}); if(o.userData?.role==='lodfar'||!vis)return;
    const g=o.geometry,p=g.attributes.position,idx=g.index; const n=idx?idx.count:p.count; const inst=o.isInstancedMesh?o.count:1; const IM=new THREE.Matrix4(),M=new THREE.Matrix4(),V=new THREE.Vector3();
    for(let k=0;k<inst;k++){ M.copy(o.matrixWorld); if(o.isInstancedMesh){o.getMatrixAt(k,IM);M.multiply(IM)}
      const key=new Map(),par=[],pos=[]; const find=a=>{while(par[a]!==a){par[a]=par[par[a]];a=par[a]}return a};
      const vid=i=>{V.fromBufferAttribute(p,i).applyMatrix4(M);const s=Math.round(V.x*1000)+','+Math.round(V.y*1000)+','+Math.round(V.z*1000);let id=key.get(s);if(id===undefined){id=par.length;par.push(id);pos.push(V.x,V.y,V.z);key.set(s,id)}return id};
      const tri=[];for(let t=0;t<n;t+=3){const a=vid(idx?idx.getX(t):t),b=vid(idx?idx.getX(t+1):t+1),c=vid(idx?idx.getX(t+2):t+2);tri.push(a,b,c);const ra=find(a),rb=find(b),rc=find(c);par[rb]=ra;par[find(rc)]=ra}
      const boxes=new Map();for(let v=0;v<par.length;v++){const r=find(v);let b=boxes.get(r);if(!b){b={min:[1e9,1e9,1e9],max:[-1e9,-1e9,-1e9],n:0};boxes.set(r,b)}for(let j=0;j<3;j++){b.min[j]=Math.min(b.min[j],pos[v*3+j]);b.max[j]=Math.max(b.max[j],pos[v*3+j])}b.n++}
      for(const b of boxes.values())out.push({...b,mesh:o.name||o.parent?.name||'',inst:o.isInstancedMesh})}
  }); return out;}
const gap=(a,b)=>{let d=0;for(let j=0;j<3;j++){const g=Math.max(a.min[j]-b.max[j],b.min[j]-a.max[j],0);d=Math.max(d,g)}return d};
const tris=(root,far)=>{let t=0;root.traverse(o=>{if(!o.isMesh)return;let hidden=false;o.traverseAncestors(a=>{const r=a.userData?.role;if(far?r==='lod':r==='lodfar')hidden=true});const r=o.userData?.role;if(far?(r==='lod'||(r&&r.startsWith('links'))):r==='lodfar')hidden=true;if(hidden)return;const g=o.geometry;t+=((g.index?g.index.count:g.attributes.position.count)/3)*(o.isInstancedMesh?o.count:1)});return Math.round(t)};
const rows=[];
for(const def of TANKS){const m=buildTank(def);const G=TANK_GEO[def.id];const C=comps(m.root);
  const floating=[];for(let i=0;i<C.length;i++){let best=1e9;for(let j=0;j<C.length;j++)if(j!==i){best=Math.min(best,gap(C[i],C[j]));if(best<.03)break}if(best>=.03)floating.push({gap:+best.toFixed(3),at:C[i].min.map((v,j)=>+((v+C[i].max[j])/2).toFixed(2)),size:C[i].max.map((v,j)=>+(v-C[i].min[j]).toFixed(3))})}
  // hull+turret envelope (exclude antennas: thin vertical comps; exclude barrel: z beyond hull)
  let H=0,W=0,L0=1e9,L1=-1e9;for(const c of C){const sx=c.max[0]-c.min[0],sz=c.max[2]-c.min[2],sy=c.max[1]-c.min[1];if(sy>1.2&&sx<.06&&sz<.06)continue;if(c.max[1]>H)H=c.max[1];W=Math.max(W,Math.abs(c.min[0]),Math.abs(c.max[0]))}
  rows.push({id:def.id,comps:C.length,floating:floating.length,examples:floating.slice(0,4),H:+H.toFixed(2),Wmax:+(2*W).toFixed(2),pub:G.pub,near:tris(m.root,false),far:tris(m.root,true)});
}
console.log(JSON.stringify(rows,null,1));
