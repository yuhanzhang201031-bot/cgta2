// Offline pixels from the actual solo cockpit texture; no multiplayer or sensors.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import * as T from 'three';
import {createModel,disposeModel} from '../src/client/render/models';
import {courseFace} from '../src/client/render/soloCourseCard';
import {FlightPanel,panelStyle,PANEL_ID} from '../src/client/render/flightPanel';
import {practiceFields} from '../src/client/practiceFields';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const fields=practiceFields.map(f=>f.strip);
const pose={speed:110,y:600,yaw:1,pitch:0,roll:0,thr:.6,gear:true};
const preview=createCanvas(864,288*3),out=preview.getContext('2d');
for(const [row,id] of ['kestrel','horizon','heron'].entries()){
  const plane=createModel(id,'factory',true),cockpit=new FlightPanel(),base=panelStyle(id);
  const mesh=plane.root.getObjectByName(PANEL_ID) as T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>;
  assert.ok(mesh?.isMesh && plane.cockpit,id+' has a cockpit and screen');
  const region=[650,30,167,200] as const;
  function draw(sec:number,chosen=0,still=false, chart=true){
    const face=chart?courseFace(id,fields,fields[chosen],()=>still):undefined;
    cockpit.show(plane.root,base,pose,sec,false,face);
    const img=mesh.material.map!.image as any, pen=img.getContext('2d');
    return {img,region:Buffer.from(pen.getImageData(...region).data),
      left:Buffer.from(pen.getImageData(0,0,615,288).data)};
  }
  const before=draw(.1,0,false,false),first=draw(1,0),later=draw(1.5,0);
  assert.deepEqual(before.left,first.left);assert.notDeepEqual(before.region,first.region);
  if(id==='heron'){
    assert.deepEqual(first.region,later.region);assert.deepEqual(first.region,draw(2,1).region);
  }else{
    assert.notDeepEqual(first.region,later.region);
    const period=id==='horizon'?2:5;
    assert.deepEqual(first.region,draw(1+period,0).region);
    assert.notDeepEqual(first.region,draw(1+2*period,1).region);
    assert.deepEqual(draw(21,1,true).region,draw(22,1,true).region);
  }
  out.drawImage(draw(30,1).img,0,row*288);
  cockpit.dispose();disposeModel(plane);
}
assert.equal(courseFace('other',fields,fields[0],()=>false),undefined);
if(process.argv[2])writeFileSync(process.argv[2],preview.toBuffer('image/png'));
console.log('PASS: 3 actual cockpit textures; 2 visible static routes with distinct cycles, fixed marker selection, reduced motion, transport static/no scope, unchanged other instruments.');
