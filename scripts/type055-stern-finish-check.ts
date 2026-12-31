import assert from 'node:assert/strict';
import * as T from 'three';
import {Part} from '../src/client/render/kit';
import {sternRollerFinish} from '../src/client/render/sternRollerFinish';
import {VEHICLES} from '../src/shared/vehicles';
import {offlineHull} from '../src/shared/fleet';

class Probe extends Part {
  members: {box:T.Box3, vertices:number}[]=[];
  override add(_:T.Material,g:T.BufferGeometry){
    g.computeBoundingBox();
    this.members.push({box:g.boundingBox!.clone(),vertices:g.attributes.position.count});
    const p=g.attributes.position;
    for(let i=0;i<p.count;i++)assert([p.getX(i),p.getY(i),p.getZ(i)].every(Number.isFinite));
    g.dispose();
    return g;
  }
}
const layout={x:0,z0:-67,w:18.9,base:7.4,top:12.3,lean:.087};
const floor=7.7,p=new Probe(),dp=new Probe(),mat=new T.MeshStandardMaterial();
sternRollerFinish(p,dp,layout,floor,mat);
assert.equal(p.members.length,12);
assert.equal(dp.members.length,44);
let sideChanges=0,seamPairs=0;
for(const handed of [-1,1]){
 const group=dp.members.filter(o=>Math.sign(o.box.getCenter(new T.Vector3()).x)===handed);
 const stripes=group.filter(o=>o.box.getSize(new T.Vector3()).y<.041);
 assert.equal(stripes.length,18);
 for(let i=0;i<stripes.length;i+=2){
  const dark=stripes[i].box.getCenter(new T.Vector3()),silver=stripes[i+1].box.getCenter(new T.Vector3());
  const wallZ=(v:T.Vector3)=>layout.z0+(v.y-layout.base)*layout.lean;
  assert(Math.abs(wallZ(dark)-dark.z-.220)<.00002);
  assert(Math.abs(wallZ(silver)-silver.z-.213)<.00002);
  assert(dark.y>silver.y&& dark.z < wallZ(dark)-.20);
  ++seamPairs;
 }
 ++sideChanges;
}
assert.equal(VEHICLES.type055.cls,'destroyer');
assert.equal(offlineHull('type055'),false);
mat.dispose();
console.log({sideChanges,seamPairs,nearParts:dp.members.length,sharedRosterId:'type055'});
