// CPU-only display checks. Optional local dependency: @napi-rs/canvas.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import * as T from 'three';
import {cockpitEye,showPilotHead} from '../src/client/airViewArt';
import {AIRCRAFT} from '../src/shared/vehicles';
import {createModel,disposeModel} from '../src/client/render/models';
import {FlightPanel,panelStyle,PANEL_ID,paintSweep,mapHeading} from '../src/client/render/flightPanel';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const panels=new FlightPanel();
const plane=Object.freeze({speed:235,y:1570,yaw:1.2,pitch:.16,roll:.34,thr:.72,gear:false});
assert.deepEqual([0,1,2,3,4].map(i=>Math.round(mapHeading(i*Math.PI/2))),[180,90,0,270,180]);
const proof=createCanvas(1130,8*302),pen=proof.getContext('2d');
pen.fillStyle='#0c1218';pen.fillRect(0,0,proof.width,proof.height);
let tested=0,visible=0,total=0;
const names=new Set<string>();
const regular=AIRCRAFT.map(def=>[def.id,'factory']);
for(const [id,skin] of [...regular,['j35','factory'],['t4','factory']]){
  const m=createModel(id,skin,true);
  const display=m.root.getObjectByName(PANEL_ID) as T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>;
  assert.ok(display?.isMesh,id+' panel');
  const parked=display.material;
  const style=panelStyle(id,skin);
  const clone=createModel(id,skin,true);
  panels.show(m.root,style,plane,1.83);
  const live=display.material;
  assert.notEqual(live,parked);
  assert.equal((clone.root.getObjectByName(PANEL_ID) as T.Mesh).material,parked);
  const tex=live.map!;
  const version=tex.version;
  panels.show(m.root,style,plane,1.84);assert.equal(tex.version,version);
  const canvas=tex.image as any;
  const frame=canvas.toBuffer('image/png');
  panels.show(m.root,style,plane,2.13);(style.analog||style.deck||style.trainer?assert.deepEqual:assert.notDeepEqual)(canvas.toBuffer('image/png'),frame);
  if(!names.has(style.name)){
    const y=names.size*302+7;names.add(style.name);
    pen.drawImage(canvas,8,y);
    pen.save();pen.translate(1001,y+145);
    pen.fillStyle='#172833';pen.fillRect(-110,-110,220,220);
    paintSweep(pen,style,2.13,true);pen.restore();
  }
  panels.show(m.root,style,plane,2.25,true);const still=canvas.toBuffer('image/png');
  panels.show(m.root,style,plane,3.49,true);assert.deepEqual(canvas.toBuffer('image/png'),still);
  panels.show(m.root,style,{...plane,speed:0,y:249,yaw:0,thr:0,gear:true},4,true);
  assert.notDeepEqual(canvas.toBuffer('image/png'),still);

  // Camera attachment and near clipping follow the in-game pilot eye. Ensure
  // the fascia is unobscured and the upper readout band stays in view.
  const view=new T.PerspectiveCamera(70,16/9,.15,10000);
  m.root.updateMatrixWorld(true);
  showPilotHead(m.pilotHead,true);
  cockpitEye(view.position,view.quaternion,m.cockpit!,m.root.quaternion,0,0);
  view.near=.095;view.updateProjectionMatrix();view.updateMatrixWorld();
  const occluders:T.Mesh[]=[];
  m.root.traverseVisible(o=>{
    if(o instanceof T.Mesh && !o.material.transparent && o.geometry) occluders.push(o);
  });
  const ray=new T.Raycaster();ray.near=.15;ray.far=.86;
  const positions=display.geometry.getAttribute('position');
  const points=Array.from({length:positions.count},(_,i)=>new T.Vector3().fromBufferAttribute(positions,i).applyMatrix4(display.matrixWorld));
  const eye=view.position;
  const front=new T.Box3().setFromPoints(points.slice(0,6));
  let n=0,v=0;
  for(let i=0;i<11;i++)for(let j=0;j<4;j++){
    const p=front.getSize(new T.Vector3()).multiply(new T.Vector3((i+1)/12, .38+j*.16,0)).add(front.min);
    const screen=p.clone().project(view);
    assert.ok(Math.abs(screen.x)<1 && Math.abs(screen.y)<1,id+' camera bounds');
    ray.set(eye,p.clone().sub(eye).normalize());
    const hit=ray.intersectObjects(occluders,false)[0];
    n++;if(hit?.object===display)v++;
  }
  console.log(id,skin,style.scan,v+'/'+n);
  visible+=v;total+=n;
  panels.hide();assert.equal(display.material,parked);
  disposeModel(m);disposeModel(clone);
  tested++;
}
assert.equal(names.size,8);
panels.dispose();
if(process.argv[2])writeFileSync(process.argv[2],proof.toBuffer('image/png'));
console.log({tested,visible,total,panelStyles:names.size});
assert.equal(visible,total);
