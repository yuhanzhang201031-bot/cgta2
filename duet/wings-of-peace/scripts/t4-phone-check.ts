// Portrait and orientation changes: test the real solo model and camera math,
// not a substitute HUD canvas. Run alongside flight-panel-check.ts.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import * as T from 'three';
import {cockpitEye,practicePanelFov,showPilotHead} from '../src/client/airViewArt';
import {createModel,disposeModel} from '../src/client/render/models';
import {PANEL_ID} from '../src/client/render/flightPanel';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const m=createModel('t4','factory',true,false),cam=new T.PerspectiveCamera(70,1,.095,90000);
showPilotHead(m.pilotHead,true);
const panel=m.root.getObjectByName(PANEL_ID) as T.Mesh;
const pos=panel.geometry.getAttribute('position');
const points=Array.from({length:6},(_,i)=>new T.Vector3().fromBufferAttribute(pos,i));
const panelBox=new T.Box3().setFromPoints(points);
const solids:T.Mesh[]=[];
m.root.traverseVisible(o=>{if(o instanceof T.Mesh&&!o.material.transparent&&o.geometry)solids.push(o)});
const ray=new T.Raycaster();ray.near=cam.near;ray.far=44;
let samples=0,clear=0,legacyCropped=0;
for(const [w,h] of [[390,844],[360,800],[430,932],[375,667],[768,1024],[844,390],[1360,900]]){
 cam.aspect=w/h;
 for(const roll of [0,Math.PI*.5,Math.PI]){
  m.root.position.set(1200,450,-503);
  m.root.quaternion.setFromEuler(new T.Euler(.25,-1.3,roll,'YXZ'));
  m.root.updateMatrixWorld(true);
  cockpitEye(cam.position,cam.quaternion,m.cockpit!,m.root.quaternion,0,0);
  const old=cam.position.clone();
  cam.fov=70;cam.updateProjectionMatrix();cam.updateMatrixWorld();
  const legacy=cam.clone();legacy.updateMatrixWorld();
  cam.fov=practicePanelFov(cam.position,m.root.quaternion,'t4',cam.aspect,70);
  assert.ok(cam.fov>=70&&cam.fov<=84);
  if(w>=h){assert.ok(cam.position.equals(old));assert.equal(cam.fov,70);}
  const other=old.clone();
  assert.equal(practicePanelFov(other,m.root.quaternion,'b1b',cam.aspect,70),70);
  assert.ok(other.equals(old));
  assert.equal(practicePanelFov(other,m.root.quaternion,'t4',cam.aspect,96),96);
  cam.updateProjectionMatrix();cam.updateMatrixWorld();
  for(const corner of points){
   const px=corner.clone().applyMatrix4(panel.matrixWorld).project(cam);
   assert.ok(Math.abs(px.x)<1,w+' bezel crop '+px.x);
  }
  for(let i=0;i<11;i++)for(let j=0;j<4;j++){
   const p=panelBox.getSize(new T.Vector3()).multiply(new T.Vector3((i+1)/12,.38+j*.16,0)).add(panelBox.min).applyMatrix4(panel.matrixWorld);
   if(w===390&&!roll&&Math.abs(p.clone().project(legacy).x)>=1)legacyCropped++;
   const px=p.clone().project(cam);
   assert.ok(Math.abs(px.x)<1&&Math.abs(px.y)<1);
   ray.set(cam.position,p.clone().sub(cam.position).normalize());
   assert.equal(ray.intersectObjects(solids,false)[0]?.object===panel,true,'obscured live instrument');
   samples++;
  }
  for(let x=-4;x<=4;x++)for(let y=0;y<6;y++){
   ray.set(cam.position,new T.Vector3(x/45,y/45,-1).normalize().applyQuaternion(cam.quaternion));
   assert.equal(ray.intersectObjects(solids,false).length,0,'obscured front glass');clear++;
  }
 }
}
disposeModel(m);
console.log({samples,clear,legacyCropped,fitCropped:0});
