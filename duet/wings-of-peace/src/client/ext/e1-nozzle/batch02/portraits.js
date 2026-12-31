import * as T from 'three';
import {SPECS} from './shapes.js';
import {buildJet} from './buildJet.js';
import {staticPrint} from './paper.js';

function contour(o){
  const box=new T.Box3();
  o.updateMatrixWorld(true);
  const inv=o.matrixWorld.clone().invert();
  o.traverse(m=>{
    if(!m.isMesh)return;
    m.geometry.computeBoundingBox();
    box.union(m.geometry.boundingBox.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(inv,m.matrixWorld)));
  });
  const size=box.getSize(new T.Vector3());
  return {origin:o.position.clone(),orientation:o.quaternion.clone(),radius:Math.max(size.x,size.y)*.5,depth:-box.min.z};
}
export function portrait(id){
  const s=SPECS.find(s=>s.id===id);
  if(!s||!s.noz?.length||s.noz.some(n=>n.kind!=='round'))throw Error('Missing compatible v0 art');
  const {root,near,far}=buildJet(s);
  const prints=staticPrint(root,near,s,root.userData.air.k);
  const shells=[near,far].map(level=>{
    const gear=level.getObjectByName('gear');
    if(gear)gear.visible=false;
    return level.getObjectByName('noz');
  });
  root.updateMatrixWorld(true);
  const ends=shells[0].children.map(contour);
  if(!ends.length||ends.some(a=>!(a.radius>0&&a.depth>0)))throw Error('Check v0 contour '+id);
  return {root,near,far,prints,shells,ends};
}
