import {scenario,lot,summary} from './sim.mjs';
import fs from 'node:fs';
const W='/tmp/gw/work/src';
const {BuildingCollapse}=await import(W+'/client/street/collapse/collapse.ts');
// time each hit's fracture + structural solve
const ap=BuildingCollapse.prototype.apply;let hitMs=[];
BuildingCollapse.prototype.apply=function(...a){const t=performance.now();const r=ap.apply(this,a);hitMs.push(performance.now()-t);return r};
const S={
 house_tank3:{lots:[lot(0,0,10,8,6.4,'house',0xd8c8a8)],hits:[0,1,2].map(i=>({t:.1+i*.8,lot:0,x:5,y:1.5,z:0,e:30,r:2.2}))},
 apartment_missile:{lots:[lot(0,0,20,14,16,'apartment',0xc9b79c)],hits:[{t:.1,lot:0,x:10,y:1.6,z:0,e:500,r:9}]},
 apartment_naval_corner_x2:{lots:[lot(0,0,20,14,16,'apartment',0xc9b79c)],hits:[{t:.1,lot:0,x:10,y:1.6,z:7,e:412,r:6.6},{t:1.5,lot:0,x:10,y:5,z:3,e:412,r:6.6}]},
 three_lots_bombs:{lots:[lot(0,0,20,14,16,'apartment',0xc9b79c),lot(40,0,40,24,9,'warehouse',0x8a7a6a),lot(-35,10,12,10,9.6,'house',0xd8c8a8)],hits:[{t:.1,lot:0,x:0,y:2,z:7,e:500,r:9},{t:.3,lot:1,x:40,y:5,z:12,e:500,r:9},{t:.5,lot:2,x:-35,y:3,z:15,e:500,r:9}]},
 tower60_base_naval_x4:{lots:[lot(0,0,24,24,60,'tower',0xcfd0d0)],hits:[0,1,2,3].map(i=>({t:.1+i*.7,lot:0,x:12,y:2,z:-9+i*6,e:529,r:7}))},
};
const rows=[];
for(const q of ['low','medium','high'])for(const backend of ['rapier','cannon'])for(const [name,sp] of Object.entries(S)){
  hitMs=[];const r=await scenario({...sp,backend,quality:q,frames:720,cam:[40,20,60]});
  const lotsArr=[...r.col.lots.values()];
  const row={scenario:name,backend,quality:q,frame:summary(r.times),peakBodies:Math.max(...r.bodies),hitMs:+Math.max(...hitMs).toFixed(2),pieces:lotsArr.reduce((a,l)=>a+l.s.pieces.length,0),fallen:lotsArr.reduce((a,l)=>a+l.s.pieces.length-l.s.intactCount(),0),instances:r.col.stats.instances,stillMoving:r.col.debris.length};
  rows.push(row);console.log(JSON.stringify(row));
}
fs.writeFileSync('/tmp/gw/bench.json',JSON.stringify(rows,null,1));
