import {strict as A} from 'node:assert';
import {createRequire} from 'node:module';
import {MAPS} from '../src/shared/maps';
import {buildWorld,CELL,GRID,HALF,Surf} from '../src/shared/world';
import {PRESETS} from '../src/client/settings';
import {Terrain} from '../src/client/render/terrain';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{window:globalThis,document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const W=GRID+1;
for(const local of [false,true]){
 const w=buildWorld(MAPS.find(x=>x.id==='pacific')!,local),h=w.heights.slice(),s=w.surf.slice(),roads=JSON.stringify(w.roads);
 const unaffected=new Terrain(w,PRESETS.low),terrain=new Terrain(w,PRESETS.medium);
 A.deepEqual(w.heights,h); A.deepEqual(w.surf,s); A.equal(JSON.stringify(w.roads),roads);
 A.deepEqual(unaffected.normals,terrain.normals); A.equal(unaffected.group.children.length,terrain.group.children.length);
 let hits=0,deltaMax=0;
 const quadrants=[0,0,0,0];
 for(let i=0;i<h.length;i++){
   const x=i%W*CELL-HALF-500,z=Math.floor(i/W)*CELL-HALF-1500,k=i*3,d=Math.hypot(x,z);
   if(d>=900)continue;
   const delta=Math.abs(unaffected.colors[k]-terrain.colors[k])+Math.abs(unaffected.colors[k+1]-terrain.colors[k+1])+Math.abs(unaffected.colors[k+2]-terrain.colors[k+2]);
   if(!delta)continue;
   A(d>58&&d<840); A(h[i]>430); A.equal(s[i],Surf.Rock);
   hits++;deltaMax=Math.max(deltaMax,delta); if(delta>.03)quadrants[(x>=0?1:0)+(z>=0?2:0)]++;
 }
 A(hits>2000&&deltaMax>.08&&quadrants.every(x=>x>125),JSON.stringify({hits,deltaMax,quadrants}));
 console.log(local?'offline':'online',{hits,deltaMax,quadrants});
 unaffected.dispose();terrain.dispose();
}
