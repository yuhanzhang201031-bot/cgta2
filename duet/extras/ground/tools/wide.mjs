import './stubdom.mjs';import * as THREE from 'three';
const SRC=process.env.SRC;const {buildTank}=await import(SRC+'/client/render/models_tank.ts');const {TANKS}=await import(SRC+'/shared/vehicles.ts');const {TANK_GEO}=await import(SRC+'/shared/tankgeo.ts');
for(const def of TANKS){const m=buildTank(def);m.root.updateMatrixWorld(true);const G=TANK_GEO[def.id];
 // per mesh: max |x| and where; turret group separately
 const tb=new THREE.Box3().setFromObject(m.turret?? m.root.getObjectByName('turret'),true);
 let worst=[];m.root.traverse(o=>{if(!o.isMesh||o.isInstancedMesh)return;let far=false;o.traverseAncestors(a=>{if(a.userData?.role==='lodfar')far=true});if(far)return;const p=o.geometry.attributes.position,V=new THREE.Vector3();for(let i=0;i<p.count;i++){V.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);if(Math.abs(V.x)>G.W/2+.05)worst.push([+V.x.toFixed(2),+V.y.toFixed(2),+V.z.toFixed(2)])}});
 worst.sort((a,b)=>Math.abs(b[0])-Math.abs(a[0]));
 const ts=tb.getSize(new THREE.Vector3());
 console.log(def.id,'W',G.W,'beyond:',worst.length,'max',JSON.stringify(worst[0]),'turretBox W',ts.x.toFixed(2),'L',ts.z.toFixed(2),'H',ts.y.toFixed(2),'roof',tb.max.y.toFixed(2),'ringR',G.ringR,'turretW/hullW',(ts.x/G.W).toFixed(2));}
