import * as T from 'three';
import {F14,shapeStudies,fuselage,wings,fins,nozzles,lengthScale,migCard} from './portrait';
import {buildJet} from './buildJet.js';
import {SPECS} from './specs.js';
import {corners} from './slot.js';

// v0 appearance only. Capture the visual bounds of the original detail groups.
// Anchors are in one shared +Y up, -Z aft scene. No physical or live state.
const vec = (...a)=>new T.Vector3(...a);
function round(node){
  const box=new T.Box3();
  node.traverse(o=>{
    if(!o.geometry)return;
    o.geometry.computeBoundingBox();
    box.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrix));
  });
  const r=box.getSize(vec()).x*.5;
  const depth=-box.min.z;
  if(!(r>0&&depth>0))throw Error('Missing v0 art contour');
  return {node,origin:node.position.clone(),rotation:node.quaternion.clone(),r,h:r,depth};
}
function classic(id){
  const art=id==='su35'?'su35':undefined;
  const s=art?shapeStudies.su35:F14;
  const k=lengthScale(s);
  const root=new T.Group(),near=new T.Group(),far=new T.Group();
  root.add(near,far);far.visible=false;
  const paint=new T.MeshStandardMaterial({vertexColors:true,color:art?0x829bae:0x9ca7af,roughness:.62,metalness:.19});
  const c={art,s,L:s.L,Lb:s.L*k,k,zN:s.L/2,paint,near,far,root,hi:true};
  fuselage(c,id==='f14d'?'f14':id);wings(c);fins(c);
  const start=far.children.length;
  nozzles(c,id==='f14d'?'f14':id);
  root.updateMatrixWorld(true);
  return {root,near,far,anchors:near.children.filter(g=>g.userData.role?.startsWith('noz:')).map(round),
    spare:far.children.slice(start)};
}
export function basis(id){
  if(id==='f14d'||id==='su35')return classic(id);
  const s=SPECS.find(o=>o.id===id);
  if(!s)throw Error('E1 sample not found');
  const {root,near,far}=buildJet(s);
  const k=root.userData.air.k;
  for(const level of [near,far]){
    const gear=level.getObjectByName('gear');
    if(gear)gear.visible=false;
  }
  if(id==='mig21')migCard(root,near,s,k);
  root.updateMatrixWorld(true);
  if(id==='f117'){
    // The authored slot artwork is a painted opening, not a detachable group.
    const anchors=[1,-1].map(sd=>{
      const [a,b,c,d]=corners(sd,u=>s.L/2-k*u);
      const origin=vec().add(a).add(b).add(c).add(d).multiplyScalar(.25);
      const r=a.distanceTo(b)*.5,h=a.distanceTo(c)*.5;
      origin.z+=h*2.55;
      return {origin,rotation:new T.Quaternion(),r,h,depth:h*2.55};
    });
    return {root,near,far,anchors,spare:[]};
  }
  const anchors=near.getObjectByName('noz').children.map(round);
  return {root,near,far,anchors,spare:[far.getObjectByName('noz')]};
}
