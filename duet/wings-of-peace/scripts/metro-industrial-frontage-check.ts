import { strict as A } from 'node:assert';
import { createRequire } from 'node:module';
import { MAPS } from '../src/shared/maps';
import { buildWorld, CELL, GRID, HALF, Surf } from '../src/shared/world';
import { PRESETS } from '../src/client/settings';
import { Terrain } from '../src/client/render/terrain';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{window:globalThis,document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const def=MAPS.find(m=>m.id==='metro')!;
const proto=Terrain.prototype as unknown as {paintMetroIndustrialFrontage:()=>void};
const method=proto.paintMetroIndustrialFrontage;
for(const local of [false,true]){
 const w=buildWorld(def,local), h=w.heights.slice(), s=w.surf.slice(), roads=JSON.stringify(w.roads);
 const without=(preset:typeof PRESETS.low)=>{
  proto.paintMetroIndustrialFrontage=()=>{};
  try{return new Terrain(w,preset);}finally{proto.paintMetroIndustrialFrontage=method;}
 };
 const low=without(PRESETS.low), low2=new Terrain(w,PRESETS.low);
 A.deepEqual(low.colors,low2.colors); low.dispose(); low2.dispose();
 for(const level of ['medium','high'] as const){
  const old=without(PRESETS[level]),next=new Terrain(w,PRESETS[level]);
  let north=0,south=0;const W=GRID+1;
  for(let i=0;i<h.length;i++){
   const k=i*3,x=i%W*CELL-HALF,z=Math.floor(i/W)*CELL-HALF;
   if(old.colors[k]===next.colors[k]&&old.colors[k+1]===next.colors[k+1]&&old.colors[k+2]===next.colors[k+2])continue;
   A(x>-620&&x<220&&Math.abs(z+1350)<=88&&Math.abs(z+1350)>=20);
   A(s[i]===Surf.Grass||s[i]===Surf.Dirt||s[i]===Surf.Urban); A(h[i]>=3);
   if(z>-1350)north++;else south++;
  }
  A(north>=35&&south>=35,JSON.stringify({north,south}));
  A.deepEqual(w.heights,h); A.deepEqual(w.surf,s); A.equal(JSON.stringify(w.roads),roads);
  A.deepEqual(old.normals,next.normals); A.equal(old.group.children.length,next.group.children.length);
  console.log(local?'local':'online',level,{north,south});
  old.dispose();next.dispose();
 }
}
