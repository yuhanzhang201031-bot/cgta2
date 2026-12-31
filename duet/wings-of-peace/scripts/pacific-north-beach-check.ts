import { strict as A } from 'node:assert';
import { createRequire } from 'node:module';
import { MAPS } from '../src/shared/maps';
import { buildWorld, CELL, GRID, HALF, Surf } from '../src/shared/world';
import { PRESETS } from '../src/client/settings';
import { Terrain } from '../src/client/render/terrain';

const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{window:globalThis,document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const def=MAPS.find(m=>m.id==='pacific')!;
for(const local of [false,true]){
  const w=buildWorld(def,local), h=w.heights.slice(), s=w.surf.slice(), roads=JSON.stringify(w.roads);
  const old=new Terrain(w,PRESETS.low), next=new Terrain(w,PRESETS.medium);
  A.deepEqual(w.heights,h); A.deepEqual(w.surf,s); A.equal(JSON.stringify(w.roads),roads);
  A.deepEqual(old.normals,next.normals); A.equal(old.group.children.length,next.group.children.length);
  let hits=0,max=0;const W=GRID+1;
  for(let i=0;i<h.length;i++){
    const x=i%W*CELL-HALF,z=Math.floor(i/W)*CELL-HALF,k=i*3;
    const delta=Math.abs(old.colors[k]-next.colors[k])+Math.abs(old.colors[k+1]-next.colors[k+1])+Math.abs(old.colors[k+2]-next.colors[k+2]);
    if(!delta||x>1560)continue;
    // Other pacific areas (summit, lava shelves, tide pockets) also tint the medium preset, each with its own check:
    // this one looks only at its own north-beach box.
    if(!(x>=-1190&&x<770&&z>=2750&&z<3920))continue;
    A(h[i]>=.15&&h[i]<=32);
    A(s[i]===Surf.Sand||s[i]===Surf.Grass||s[i]===Surf.Dirt);
    hits++;max=Math.max(max,delta);
  }
  A(hits>200&&max>.05,JSON.stringify({hits,max}));
  const repeat=new Terrain(w,PRESETS.medium);
  A.deepEqual(next.colors,repeat.colors);
  console.log(local?'local':'online',{changedSandVertices:hits,maxColourDelta:max});
  repeat.dispose();old.dispose();next.dispose();
}
