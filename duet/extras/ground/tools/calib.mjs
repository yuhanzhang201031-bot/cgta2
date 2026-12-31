import {scenario,lot,summary} from './sim.mjs';
const cases=[
 ['tank shell, house wall',[lot(0,0,10,8,6.4,'house',0xd8c8a8)],[{t:.1,lot:0,x:5,y:1.5,z:0,e:30,r:2.2}]],
 ['3 tank shells same spot, house',[lot(0,0,10,8,6.4,'house',0xd8c8a8)],[0,1,2].map(i=>({t:.1+i*.8,lot:0,x:5,y:1.5,z:0,e:30,r:2.2}))],
 ['406mm naval, apartment ground floor corner',[lot(0,0,20,14,16,'apartment',0xc9b79c)],[{t:.1,lot:0,x:10,y:1.6,z:7,e:412,r:6.6}]],
 ['missile s2 apartment centre ground',[lot(0,0,20,14,16,'apartment',0xc9b79c)],[{t:.1,lot:0,x:10,y:1.6,z:0,e:500,r:9}]],
 ['missile s1 apartment top',[lot(0,0,20,14,16,'apartment',0xc9b79c)],[{t:.1,lot:0,x:6,y:14,z:7,e:120,r:5}]],
 ['bomb warehouse',[lot(0,0,40,24,9,'warehouse',0x8a7a6a)],[{t:.1,lot:0,x:0,y:5,z:12,e:500,r:9}]],
 ['tower 60m base x3 naval',[lot(0,0,24,24,60,'tower',0xcfd0d0)],[0,1,2].map(i=>({t:.1+i,lot:0,x:12,y:2,z:-6+i*6,e:412,r:6.6}))],
];
for(const [name,L,H] of cases){const r=await scenario({lots:L,hits:H,frames:600});const c=r.col;const lv=[...c.lots.values()][0];if(!lv){console.log(name,"NO LOT",c.lots.size,!!c.phys,c.pending.length);continue}const lotS=lv.s;
 console.log(name.padEnd(42),'pieces',lotS.pieces.length,'intact',lotS.intactCount(),'rubble',c.stats.rubble,'peak',Math.max(...r.bodies),JSON.stringify(summary(r.times)),'top',lotS.top().toFixed(1));}
