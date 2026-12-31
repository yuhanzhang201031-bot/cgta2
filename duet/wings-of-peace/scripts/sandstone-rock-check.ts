import assert from 'node:assert/strict';
import * as T from 'three';
import {RNG} from '../src/shared/noise';
import {sandstoneRock} from '../src/client/render/sandstoneRock';
import {MAP_BY_ID} from '../src/shared/maps';
import {buildWorld} from '../src/shared/world';

function openEdges(g:T.BufferGeometry) {
 const p=g.attributes.position,edges=new Map<string,number>(),key=(i:number)=>Array.from(new T.Vector3().fromBufferAttribute(p,i)).map(v=>Math.round(v*1e5)).join('/');
 for(let i=0;i<p.count;i+=3)for(let d=0;d<3;d++){
  const a=key(i+d),b=key(i+(d+1)%3);assert.notEqual(a,b);
  const k=a<b?a+' '+b:b+' '+a;edges.set(k,(edges.get(k)??0)+1);
 }
 assert([...edges.values()].every(n=>n<=2));
 return [...edges.values()].filter(n=>n===1).length;
}
const old=new T.IcosahedronGeometry(1,1),op=old.attributes.position,r=new RNG(9);
for(let i=0;i<op.count;i++){
 const f=.75+r.next()*.4;op.setXYZ(i,op.getX(i)*f,op.getY(i)*f*.7,op.getZ(i)*f);
}
const w=buildWorld(MAP_BY_ID.desert,true),g=sandstoneRock(w.def.palette.rock),p=g.attributes.position;
assert.equal(op.count,p.count);assert.equal(p.count/3,80);assert.equal(openEdges(old),240);assert.equal(openEdges(g),0);
g.computeBoundingBox();old.computeBoundingBox();
assert(g.boundingBox&&old.boundingBox);
assert(p.array.every(Number.isFinite)&&g.attributes.normal.array.every(Number.isFinite)&&g.attributes.color.array.every(Number.isFinite));
for(let i=0;i<p.count;i++){
 assert(Math.hypot(p.getX(i),p.getZ(i))<=1.15&&Math.abs(p.getY(i))<=.81);
}
const N=w.rocks.length/5;
assert(N>150);
console.log({desertInstances:N,trianglesPerRock:p.count/3,oldOpenEdges:openEdges(old),newOpenEdges:openEdges(g),addedTextures:0});
g.dispose();old.dispose();
