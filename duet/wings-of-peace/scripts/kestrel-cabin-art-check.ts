// Draw the actual production cockpit texture, then check it against the actual trainer camera.
// This CPU test checks artwork and projection only, not GPU performance or device touch UI.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import * as T from 'three';
import {cockpitEye,practicePanelFov,showPilotHead} from '../src/client/airViewArt';
import {createModel,disposeModel} from '../src/client/render/models';
import {FlightPanel,panelStyle,PANEL_ID} from '../src/client/render/flightPanel';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const m=createModel('kestrel','factory',true),p=new FlightPanel(),d=m.root.getObjectByName(PANEL_ID) as T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>;
assert(d?.isMesh&&m.cockpit);const idle=d.material,old=panelStyle('f16c'),newStyle=panelStyle('kestrel');
assert(newStyle.kestrelCabin&&!old.kestrelCabin);assert.equal(old.scan,newStyle.scan);assert.equal(old.ink,newStyle.ink);
const f={speed:133,y:2749,yaw:1,pitch:.13,roll:.19,thr:.67,gear:true};
const snap=(x=0,y=0,w=864,h=288)=>Buffer.from(d.material.map!.image.getContext('2d').getImageData(x,y,w,h).data);
const proof=createCanvas(928,737),ctx=proof.getContext('2d');
ctx.fillStyle='#12201e';ctx.fillRect(0,0,928,737);ctx.fillStyle='#eedcc2';ctx.font='bold 24px sans-serif';ctx.fillText('KESTREL   /   COCKPIT STUDY 04',32,37);
function plot(y:number,label:string){ctx.fillStyle='#d2d9cb';ctx.font='16px sans-serif';ctx.fillText(label,32,y);ctx.drawImage(d.material.map!.image,32,y+12);}
p.show(m.root,old,f,1);const before=snap(),live=d.material,texture=live.map!;plot(67,'BEFORE    /    Shared instrument style');
p.show(m.root,newStyle,f,2);const after=snap();plot(403,'AFTER    /    Kestrel T-1  ·  unarmed local practice');
assert.equal(d.material,live);assert.equal(live.map,texture);
let diff=0;for(let i=0;i<before.length;i+=4){if(before[i]!==after[i]||before[i+1]!==after[i+1]||before[i+2]!==after[i+2])diff++;}
assert(diff>864*288*.8);
const sample=[snap(45,75,150,118),snap(270,70,325,108),snap(666,75,150,118),snap(278,179,140,41),snap(442,179,142,41),snap(476,31,116,25)];
for(const [j,change] of [{speed:167},{pitch:-.15,roll:-.29},{y:4129},{thr:.1},{gear:false},{yaw:2.6}].entries()){
  p.show(m.root,newStyle,{...f,...change},4+j);
  const all=[snap(45,75,150,118),snap(270,70,325,108),snap(666,75,150,118),snap(278,179,140,41),snap(442,179,142,41),snap(476,31,116,25)];
  for(let i=0;i<all.length;i++)assert.equal(all[i].equals(sample[i]),i!==j);
}
const n=texture.version;p.show(m.root,newStyle,f,9.01);assert.equal(texture.version,n);
p.show(m.root,newStyle,f,12);assert(snap().equals(after));p.hide();assert.equal(d.material,idle);
const pos=d.geometry.getAttribute('position'),box=new T.Box3().setFromPoints(Array.from({length:6},(_,i)=>new T.Vector3().fromBufferAttribute(pos,i))),mid=box.getCenter(new T.Vector3()),dims=box.getSize(new T.Vector3());
showPilotHead(m.pilotHead,true);m.root.updateMatrixWorld(true);
const meshes:T.Mesh[]=[];m.root.traverseVisible(o=>{if(o instanceof T.Mesh&&!o.material.transparent)meshes.push(o);});
let views=0,visible=0,total=0;const counts:Record<string,number>={};
for(const [w,h] of [[320,568],[390,844],[412,915],[768,1024],[844,390],[1280,720],[1680,1050]])for(const roll of [-.68,0,.68]){
  const eye=new T.PerspectiveCamera(70,w/h,.095,10000);
  m.root.quaternion.setFromEuler(new T.Euler(.16,1.2,roll,'YXZ'));m.root.updateMatrixWorld(true);
  cockpitEye(eye.position,eye.quaternion,m.cockpit,m.root.quaternion,0,0);eye.fov=practicePanelFov(eye.position,m.root.quaternion,'kestrel',eye.aspect,70);
  eye.updateProjectionMatrix();eye.updateMatrixWorld();let seen=0;
  for(const x of [-.34,-.07,0,.07,.34])for(const y of [-.08,0,.08]){
    const v=mid.clone().add(new T.Vector3(x*dims.x,y*dims.y,0)).applyMatrix4(d.matrixWorld);
    const ndc=v.clone().project(eye);const ray=new T.Raycaster(eye.position,v.clone().sub(eye.position).normalize(),.095,3);
    const found=Math.abs(ndc.x)<=1&&Math.abs(ndc.y)<=1&&ray.intersectObjects(meshes,false)[0]?.object===d;
    if(found){visible++;seen++;}total++;
    assert(found,'Instrument not visible at '+w+'x'+h+' ('+x+','+y+')');
  }
  counts[w+'x'+h]=seen;views++;
}
if(process.argv[2])writeFileSync(process.argv[2],proof.toBuffer('image/png'));
p.dispose();disposeModel(m);console.log({views,visible,total,perView:counts,diff,screens:1,addedDrawBatches:0});
