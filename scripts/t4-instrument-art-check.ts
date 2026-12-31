// CPU textures and projection regression. This does not measure a device's WebGL FPS.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import * as T from 'three';
import {cockpitEye,practicePanelFov,showPilotHead} from '../src/client/airViewArt';
import {createModel,disposeModel} from '../src/client/render/models';
import {FlightPanel,panelStyle,PANEL_ID} from '../src/client/render/flightPanel';

const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const model=createModel('t4','factory',true);
const view=new T.PerspectiveCamera(70,16/9,.095,10000),panel=new FlightPanel();
const display=model.root.getObjectByName(PANEL_ID) as T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>;
assert(display?.isMesh && model.cockpit);
const idle=display.material;
const state=Object.freeze({speed:164,y:3150,yaw:1.36,pitch:.22,roll:.34,thr:.61,gear:true});
const old=panelStyle(''),trainer=panelStyle('t4');
assert.equal(trainer.trainer,true);
assert.equal(old.trainer,undefined);
assert.equal(old.ink,trainer.ink); // unchanged minimap theme/sweep
assert.equal(old.scan,trainer.scan);
const proof=createCanvas(928,736),p=proof.getContext('2d');
p.fillStyle='#101b21';p.fillRect(0,0,928,736);
p.fillStyle='#c5cdb0';p.font='bold 18px sans-serif';p.fillText('STEEL HORIZON  /  T-4 INSTRUMENT ART',32,35);
const snapshot=(x:number,y:number,w:number,h:number)=>Buffer.from((display.material.map!.image as ReturnType<typeof createCanvas>).getContext('2d').getImageData(x,y,w,h).data);
const plot=(label:string,y:number)=>{
  p.fillStyle='#e6ebe0';p.font='bold 16px sans-serif';p.fillText(label,32,y+19);
  p.drawImage(display.material.map!.image,32,y+32);
};
panel.show(model.root,old,state,1);
const live=display.material,tex=live.map!;
const before=snapshot(0,0,864,288);
plot('BEFORE   /   Shared cockpit theme',56);
panel.show(model.root,trainer,state,1);
assert.equal(display.material,live);
assert.equal(display.material.map,tex);
assert.equal(tex.image.width,864);assert.equal(tex.image.height,288);
assert.equal(tex.generateMipmaps,false);
const after=snapshot(0,0,864,288);
let diff=0;for(let i=0;i<before.length;i+=4)if(before[i]!==after[i]||before[i+1]!==after[i+1]||before[i+2]!==after[i+2])diff++;
assert(diff>.8*864*288,diff+' redesigned pixels');
plot('AFTER   /   Recessed flight and backup instruments',388);
p.fillStyle='#a6b5b2';p.font='14px sans-serif';p.fillText('Same simulator inputs  ·  Production canvas rendered offline  ·  No real instrument calibration',32,728);

const version=tex.version;
panel.show(model.root,trainer,state,1.012);
assert.equal(tex.version,version);
panel.show(model.root,trainer,state,1.2);
assert.deepEqual(snapshot(0,0,864,288),after);
const left=snapshot(35,23,198,190),center=snapshot(272,23,320,201),right=snapshot(631,23,198,190),power=snapshot(274,239,316,33),gear=snapshot(641,239,178,33);
panel.show(model.root,trainer,{...state,speed:206},2);
assert.notDeepEqual(snapshot(35,23,198,190),left);assert.deepEqual(snapshot(631,23,198,190),right);
panel.show(model.root,trainer,{...state,y:3190},3);
assert.deepEqual(snapshot(35,23,198,190),left);assert.notDeepEqual(snapshot(631,23,198,190),right);
panel.show(model.root,trainer,{...state,roll:-.19,pitch:-.12},4);
assert.notDeepEqual(snapshot(272,23,320,201),center);assert.deepEqual(snapshot(35,23,198,190),left);
panel.show(model.root,trainer,{...state,thr:.13,gear:false},5);
assert.notDeepEqual(snapshot(274,239,316,33),power);assert.notDeepEqual(snapshot(641,239,178,33),gear);
panel.hide();assert.equal(display.material,idle);

let views=0,shown=0,emptyRays=0;
const points=display.geometry.getAttribute('position'),vec=new T.Vector3();
showPilotHead(model.pilotHead,true);
for(const [w,h] of [[320,568],[390,844],[412,915],[768,1024],[844,390],[1280,720],[1680,1050]]) {
  for(const roll of [-.68,0,.68]) {
    view.aspect=w/h;
    model.root.position.set(700,412,-295);
    model.root.quaternion.setFromEuler(new T.Euler(.16,1.2,roll,'YXZ'));
    model.root.updateMatrixWorld(true);
    cockpitEye(view.position,view.quaternion,model.cockpit,model.root.quaternion,0,0);
    view.fov=practicePanelFov(view.position,model.root.quaternion,'t4',view.aspect,70);
    view.updateProjectionMatrix();view.updateMatrixWorld();
    const box=new T.Box3().setFromPoints(Array.from({length:6},(_,i)=>vec.fromBufferAttribute(points,i).clone()));
    const size=box.getSize(new T.Vector3());
    const ray=new T.Raycaster();ray.near=.095;ray.far=.875;
    const occluders:T.Mesh[]=[];
    model.root.traverseVisible(o=>{if(o instanceof T.Mesh&&!o.material.transparent) occluders.push(o);});
    for(let i=0;i<11;i++)for(let j=0;j<4;j++){
      const p=vec.set((i+1)/12,.38+j*.16,0).multiply(size).add(box.min).applyMatrix4(display.matrixWorld);
      const f=p.clone().project(view);
      assert(Math.abs(f.x)<1 && Math.abs(f.y)<1,[w,h,roll,f.x,f.y].join(','));
      ray.set(view.position,p.clone().sub(view.position).normalize());
      assert.equal(ray.intersectObjects(occluders,false)[0]?.object,display,[w,h,roll,i,j].join(','));
      shown++;
    }
    // Ray check of a point just above the whole dashboard, so display art cannot obstruct the horizon.
    for(const x of [-.2,0,.2]){
      const point=vec.set(x,0,-.8).applyQuaternion(view.quaternion).add(view.position);
      ray.set(view.position,point.sub(view.position).normalize());
      assert(ray.intersectObjects(occluders,false).every(hit=>hit.object!==display));
      emptyRays++;
    }
    views++;
  }
}
if(process.argv[2])writeFileSync(process.argv[2],proof.toBuffer('image/jpeg',93));
panel.dispose();disposeModel(model);
console.log({views,visiblePanelSamples:shown,clearDisplayRays:emptyRays,changedPixels:diff,addedDraws:0,liveTextureDimensions:[864,288],maxRefreshHz:20});
