/** No DOM or fake preview asset. Exercise the playable rig's real joint matrices. */
import assert from 'node:assert/strict';
import * as T from 'three';
import {createGroundCrew} from '../src/client/groundCrew';

const crew=createGroundCrew();
const root=crew.root;
function joint(label: string) {
  const g=root.getObjectByName('crew/'+label);
  assert.ok(g instanceof T.Group,label);
  return g;
}
const head=joint('head'), hips=joint('hips');
const feet=[joint('bootL'),joint('bootR')];
const elbows=[joint('forearmL'),joint('forearmR')];
const knees=[joint('shinL'),joint('shinR')];
const counts=new Map<string,number>();
const materials=new Set<T.Material>(), geometries=new Set<T.BufferGeometry>();
root.traverse(n=>{
  if(!(n instanceof T.Mesh))return;
  const g=n.geometry as T.BufferGeometry;
  assert.ok(!Array.isArray(n.material));
  materials.add(n.material);
  geometries.add(g);
  assert.ok(g.index);
  const size=g.getAttribute('position').count;
  for(const key of ['position','normal','color']){
    const a=g.getAttribute(key);
    assert.equal(a.count,size);
    assert.ok(Array.from(a.array).every(Number.isFinite));
  }
  assert.ok(Array.from(g.index.array).every(i=>i>=0&&i<size));
  assert.ok(g.boundingSphere && g.boundingSphere.radius>0);
});
assert.equal(materials.size,2);
for(const gear of ['vest','pack','binoculars'] as const){
  crew.setGear(gear);
  let draws=0, triangles=0;
  root.traverseVisible(n=>{
    if(!(n instanceof T.Mesh))return;
    draws++;triangles+=n.geometry.index.count/3;
  });
  for(const g of ['vest','pack','binoculars']) assert.equal(joint(g).visible,g===gear);
  assert.ok(draws<=16 && triangles<=18_000);
  counts.set(gear,triangles);
  console.log(gear,draws,'visible meshes;',triangles,'visible triangles');
}
assert.equal(new Set(counts.values()).size,3);
const goal=new T.Vector3(), hand=new T.Vector3(), foot=new T.Vector3();
const bounds=new T.Box3().setFromObject(root,true);
assert.ok(Math.abs(bounds.min.y)<1e-5 && bounds.max.y>1.75 && bounds.max.y<1.82);
const sole=(pivot: T.Object3D)=>{
  const mesh=pivot.getObjectByName('boot');
  assert.ok(mesh instanceof T.Mesh);
  const pos=mesh.geometry.getAttribute('position');
  let low=Infinity;
  for(let i=0; i<pos.count; i++){
    goal.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld);
    low=Math.min(low,goal.y);
  }
  return low;
};
const standingHead=head.getWorldPosition(goal).y;
crew.update(.05,0);
assert.notEqual(head.getWorldPosition(goal).y,standingHead);
let samples=0, plantPairs=0, worstSlip=0;
for(const hz of [30,60,120]){
  for(const speed of [1.5,3.45,7.7]){
    const travel=[0,0],prevY=[1,1],maxLift=[0,0];
    let counter=0, bothAir=0, planted=0, peakHand=0;
    for(let i=0;i<hz*5;i++){
      crew.update(1/hz,speed);
      root.updateMatrixWorld(true);
      if(i<hz)continue;
      let touching=0, kneeDelta=0, armDelta=0;
      for(let j=0;j<feet.length;j++){
        const y=sole(feet[j]);
        assert.ok(y>-.0001,'boot through ground');
        if(y<.003) touching++;
        maxLift[j]=Math.max(y,maxLift[j]);
        const z=foot.setFromMatrixPosition(feet[j].matrixWorld).z+speed*i/hz;
        if(y<.00001 && prevY[j]<.00001) {
          const slip=Math.abs(z-travel[j]);
          assert.ok(slip<.001,'ankle drift during a planted interval');
          worstSlip=Math.max(worstSlip,slip);planted++;
        }
        travel[j]=z;prevY[j]=y;
        hand.set(0,-.31,.01).applyMatrix4(elbows[j].matrixWorld);
        peakHand=Math.max(peakHand,hand.y);
        const knee=foot.setFromMatrixPosition(knees[j].matrixWorld).z;
        armDelta+=(j===0?1:-1)*hand.z;
        kneeDelta+=(j===0?1:-1)*knee;
      }
      counter+=armDelta*kneeDelta;
      if(!touching)bothAir++;
      samples++;
    }
    // A fixed or mirrored pair of legs cannot meet these tests.
    assert.ok(planted>8);
    assert.ok(maxLift.every(x=>x>(speed===7.7?.35:.079)));
    if(speed===7.7)assert.ok(peakHand>1.1 && bothAir>hz*.6);
    if(speed===1.5)assert.equal(bothAir,0);
    assert.ok(counter < -.06*hz,'arms should counterbalance the knees');
    plantPairs+=planted;
  }
  // Once stationary, a reversible boarding transition lowers the profile and
  // brings both hands out. Root position/yaw/visibility belong to the host.
  for(let i=0;i<hz*2;i++) crew.update(1/hz,0,0);
  const h0=head.getWorldPosition(goal).y;
  for(let i=0;i<=hz;i++)crew.update(1/hz,0,i/hz);
  root.updateMatrixWorld(true);
  assert.ok(head.getWorldPosition(goal).y < h0-.27);
  for(const elbow of elbows)assert.ok(hand.set(0,-.31,.01).applyMatrix4(elbow.matrixWorld).z>.35);
  for(let i=hz;i>=0;i--)crew.update(1/hz,0,i/hz);
  assert.ok(Math.abs(head.getWorldPosition(goal).y-h0)<.012);
}
console.log(samples,'poses;',plantPairs,'consecutive contact pairs; maximum steady planted ankle drift',worstSlip.toFixed(6),'m');
root.position.set(2,3,4);root.rotation.y=.7;root.visible=false;
crew.update(NaN,Infinity,NaN);
crew.update(10,4,1.1);
root.updateMatrixWorld(true);
assert.ok(hips.matrixWorld.elements.every(Number.isFinite));
assert.equal(root.visible,false);
assert.deepEqual(root.position.toArray(),[2,3,4]);
assert.equal(root.rotation.y,.7);
const disposals=new Map<T.Material|T.BufferGeometry,number>();
for(const resource of [...materials,...geometries]) {
  disposals.set(resource,0);
  resource.addEventListener('dispose',()=>disposals.set(resource,disposals.get(resource)!+1));
}
const world=new T.Scene();world.add(root);
crew.dispose();crew.dispose();
assert.equal(root.parent,null);
assert.ok([...disposals.values()].every(n=>n===1));
console.log('PASS: motion, contacts, equipment, boarding, placement and resource lifetime');
