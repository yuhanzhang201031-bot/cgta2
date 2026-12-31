import A from 'node:assert/strict';
import * as T from 'three';
import {buildWorld} from '../src/shared/world';
import {MAP_BY_ID} from '../src/shared/maps';
import {metroBuilding} from '../src/client/street/metroArt';
import {streetReserve} from '../src/client/street/grid';
import {planStreets} from '../src/client/street/routes';
import {metroShelterSites} from '../src/client/street/metroShelters';
const w=buildWorld(MAP_BY_ID.metro,true);
const b=w.buildings.find(b=>b.x===375&&b.z===-125)!;
const old=JSON.stringify(b);
let frontage=0;
const keys=new Set<string>();
metroBuilding(b,(_b,k,g,colour)=>{
 if(k==='metal'&&(colour===0xaa9171||colour===0xb7a07c||colour===0x384948||colour===0x9aa29b||colour===0x5f6259)){
  frontage+=g.index!.count/3;
  g.computeBoundingBox();const bb=g.boundingBox!;
  A(bb.min.z>b.d*.5-.08&&bb.max.z<b.d*.5+1.45);
  A(bb.min.y>.18&&bb.max.y<4.1&&Math.max(-bb.min.x,bb.max.x)<b.w*.41);
  keys.add(k);
 }
 g.dispose();
});
A.equal(frontage,300);
A.equal(keys.size,1);A.equal(JSON.stringify(b),old);
for(const solo of [true,false]){
 const r=streetReserve(w,solo);
 planStreets(r,solo,.85);
 const s=metroShelterSites(r).find(s=>s.line===8)!;
 A(Math.abs(s.z+63.46)<.01&&s.x>415&&s.x<435);
 A(s.z-(-125+b.d*.5+1.45)>10,'frontage leaves shelter and walkway separate');
 console.log(solo?'local':'online',{stop:[s.x,s.z],frontage:[b.x,b.z+b.d*.5],sampleTris:frontage})
}
