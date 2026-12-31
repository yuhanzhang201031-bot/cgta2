/** Production models and canvas readouts; browser/GPU/physical handset not claimed. */
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import * as T from 'three';
import {FlightPanel,panelStyle,PANEL_ID} from '../src/client/render/flightPanel';
import {cockpitEye,practicePanelFov,showPilotHead} from '../src/client/airViewArt';
import {createModel,disposeModel} from '../src/client/render/models';
import {localAircraft} from '../src/client/flightRoster';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const m=createModel('manta','factory',true),p=new FlightPanel(),screen=m.root.getObjectByName(PANEL_ID) as T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>;
assert(m.cockpit&&screen?.isMesh&&localAircraft.manta.weapons.length===0);
const idle=screen.material,profile=panelStyle('manta'),old=panelStyle('unknown');
assert(profile.mantaCabin&&!old.mantaCabin&&!panelStyle('heron').mantaCabin);
const f={speed:158,y:2614,thr:.46,gear:true,roll:.32,pitch:-.065,yaw:1.02};
const pixels=(box:number[]=[0,0,864,288])=>Buffer.from(screen.material.map!.image.getContext('2d').getImageData(...box).data);
const proof=createCanvas(928,718),ctx=proof.getContext('2d');
ctx.fillStyle='#17252c';ctx.fillRect(0,0,928,718);
const label=(label:string,y:number)=>{ctx.fillStyle='#faf0df';ctx.font='bold 19px sans-serif';ctx.fillText(label,32,y);ctx.drawImage(screen.material.map!.image,32,y+9);};
p.show(m.root,old,f,1);const before=pixels();label('V157   /   DEFAULT',32);
p.show(m.root,profile,f,2);const after=pixels(),live=screen.material,map=live.map!;label('MANTA R-2   /   SURVEY COCKPIT',382);
let changed=0;for(let i=0;i<before.length;i+=4)if(before[i]!==after[i]||before[i+1]!==after[i+1]||before[i+2]!==after[i+2])changed++;
assert(changed>864*288*.70);
const regions=[[40,91,205,48],[40,181,205,52],[275,55,312,136],[400,194,182,41],[620,58,200,72],[620,182,200,51]],samples=regions.map(pixels);
const changes=[{speed:83},{y:855},{pitch:.33,roll:-.31},{yaw:-1.1},{thr:.89},{gear:false}];
for(let i=0;i<changes.length;i++){p.show(m.root,profile,{...f,...changes[i]},4+i);for(let j=0;j<regions.length;j++)assert.equal(pixels(regions[j]).equals(samples[j]),i!==j);}
p.show(m.root,profile,f,20);assert(pixels().equals(after));
p.show(m.root,profile,f,22);assert(pixels().equals(after),'Panel should not draw a decorative radar animation.');
const generation=map.version;p.show(m.root,profile,f,22.02);assert.equal(map.version,generation);assert.equal(screen.material,live);assert.equal(live.map,map);
showPilotHead(m.pilotHead,true);m.root.updateMatrixWorld(true);
const positions=screen.geometry.getAttribute('position'),pilot=new T.Box3().setFromPoints(Array.from({length:6},(_,i)=>new T.Vector3().fromBufferAttribute(positions,i))),mid=pilot.getCenter(new T.Vector3()),dim=pilot.getSize(new T.Vector3());
const meshes:T.Mesh[]=[];m.root.traverseVisible(o=>{if(o instanceof T.Mesh&&!o.material.transparent)meshes.push(o);});
const results:any[]=[];
for(const [w,h] of [[320,568],[390,844],[412,915],[768,1024],[844,390],[1280,720],[1680,1050]]){
  let seen=0,points=0,worst=0;
  for(const roll of [-.68,0,.68]){
    m.root.quaternion.setFromEuler(new T.Euler(.16,1.2,roll,'YXZ'));m.root.updateMatrixWorld(true);
    const eye=new T.PerspectiveCamera(70,w/h,.095,10000);cockpitEye(eye.position,eye.quaternion,m.cockpit!,m.root.quaternion,0,0);
    eye.fov=practicePanelFov(eye.position,m.root.quaternion,'manta',eye.aspect,70);eye.updateProjectionMatrix();eye.updateMatrixWorld();
    for(const [u,v] of [[.19,.39],[.19,.71],[.5,.425],[.59,.75],[.88,.265],[.88,.72]]){
      const target=mid.clone().add(new T.Vector3((.5-u)*dim.x,(.5-v)*dim.y,0)).applyMatrix4(screen.matrixWorld);
      const ndc=target.clone().project(eye),ray=new T.Raycaster(eye.position,target.clone().sub(eye.position).normalize(),.095,4);
      if(Math.abs(ndc.x)<=1&&Math.abs(ndc.y)<=1&&ray.intersectObjects(meshes,false)[0]?.object===screen)seen++;
      worst=Math.max(worst,Math.abs(ndc.x),Math.abs(ndc.y));points++;
    }
  }
  assert.equal(seen,points,'Clipped or obstructed local screen: '+w+'×'+h);
  results.push({size:w+'x'+h,seen,points,worst:+worst.toFixed(3)});
}
if(process.argv[2])writeFileSync(process.argv[2],proof.toBuffer('image/png'));
console.log(JSON.stringify({changed,panels:1,addedMeshes:0,addedFrameTextures:0,independentFields:6,results}));
p.hide();assert.equal(screen.material,idle);p.dispose();disposeModel(m);
