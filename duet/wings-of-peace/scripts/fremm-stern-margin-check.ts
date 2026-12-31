import assert from 'node:assert/strict';
import {deckMarginGeometry} from '../src/client/render/sternMarginFinish';
import {VEHICLES} from '../src/shared/vehicles';
import {offlineHull} from '../src/shared/fleet';

const plates=[{a:-80,b:-78,half:6},{a:-78,b:-76,half:9},{a:-76,b:-74,half:7.5},{a:-74,b:-72,half:8.1}];
const g=deckMarginGeometry(plates,8.03,.32,.12);
const p=g.attributes.position,n=g.attributes.normal;
assert.equal(p.count,12*plates.length);
for(let i=0;i<p.count;i++){
  const plate=plates[Math.floor(i/12)],x=Math.abs(p.getX(i)),z=p.getZ(i);
  assert(z>=plate.a&&z<=plate.b&&x<=plate.half-.319);
  assert(n.getY(i)>.999&&Math.abs(p.getY(i)-8.03)<.0001);
}
const edge=(indices:number[],z:number)=>indices.map(k=>[p.getX(k),p.getZ(k)]).filter((a)=>a[1]===z)
  .map(a=>a[0]).filter((v,i,arr)=>arr.indexOf(v)===i).sort((a,b)=>a-b);
for(let i=1;i<plates.length;i++){
 const z=plates[i].a;
 assert.deepEqual(edge(Array.from({length:12},(_,k)=>(i-1)*12+k),z),edge(Array.from({length:12},(_,k)=>i*12+k),z));
}
assert.equal(VEHICLES.fremm.cls,'frigate');
assert.equal(offlineHull('fremm'),false);
g.dispose();
console.log({plateJoins:3,allVerticesSupported:true,topFacesTrue:true,sharedFremm:true});
