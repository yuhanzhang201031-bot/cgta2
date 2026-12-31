import A from 'node:assert/strict';
import * as T from 'three';
import {rotorPads} from '../src/client/rotorState';
import {rotorConnector} from '../src/client/rotorConnector';
const [a,b]=rotorPads,v=new T.Vector3(b.x-a.x,0,b.z-a.z).normalize();
const g=rotorConnector(a,b);g.updateMatrixWorld(true);
const [base,paint]=g.children as T.Mesh[];
A.equal(g.children.length,2);
A.deepEqual(new T.Vector3(0,0,1).transformDirection(g.matrixWorld).toArray().map(n=>Math.round(n*1e8)),v.toArray().map(n=>Math.round(n*1e8)));
const pp=paint.geometry.getAttribute('position'),idx=paint.geometry.index!;
const pq=base.geometry.getAttribute('position');
A.equal(pp.count,36);A.equal(idx.count,54);
let maxOffset=0;
for(let i=8;i<pp.count;i+=4){
 const center=new T.Vector3();
 for(let j=0;j<4;j++)center.add(new T.Vector3().fromBufferAttribute(pp,i+j));
 center.multiplyScalar(.25).applyMatrix4(g.matrixWorld).sub(new T.Vector3(a.x,0,a.z));center.y=0;
 maxOffset=Math.max(maxOffset,center.clone().cross(v).length());
}
A(maxOffset<1e-6);
const old=Math.abs(new T.Vector3(46*36/56,0,36).cross(v).y);
A(old>1.7);
for(let i=0;i<pp.count;i++){
 const px=pp.getX(i),pz=pp.getZ(i);
 A(Math.abs(px)<3.5&&pz>pq.getZ(4)&&pz<pq.getZ(5));
}
for(const k of [4,5]){
 const p=new T.Vector3().fromBufferAttribute(pq,k).applyMatrix4(g.matrixWorld),c=k===4?a:b;
 A(Math.abs(p.x-c.x)<9&&Math.abs(p.z-c.z)<9);
}
console.log({batches:g.children.length,triangles:(base.geometry.index!.count+idx.count)/3,oldDashOffset:old,newDashOffset:maxOffset});
