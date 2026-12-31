import { strict as A } from 'node:assert';
import { createRequire } from 'node:module';
import { MAPS } from '../src/shared/maps';
import { buildWorld, CELL, GRID, HALF, Surf } from '../src/shared/world';
import { PRESETS } from '../src/client/settings';
import { Terrain } from '../src/client/render/terrain';

const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{window:globalThis,document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const def=MAPS.find(m=>m.id==='alpine')!;
for(const local of [false,true]){
  const w=buildWorld(def,local), h=w.heights.slice(), s=w.surf.slice(), roads=JSON.stringify(w.roads);
  const old=new Terrain(w,PRESETS.low), next=new Terrain(w,PRESETS.medium);
  A.deepEqual(w.heights,h); A.deepEqual(w.surf,s); A.equal(JSON.stringify(w.roads),roads);
  A.deepEqual(old.normals,next.normals); A.equal(old.group.children.length,next.group.children.length);
  let hits=0,max=0;const W=GRID+1;
  for(let i=0;i<h.length;i++){
    const x=i%W*CELL-HALF,z=Math.floor(i/W)*CELL-HALF,k=i*3;
    const delta=Math.abs(old.colors[k]-next.colors[k])+Math.abs(old.colors[k+1]-next.colors[k+1])+Math.abs(old.colors[k+2]-next.colors[k+2]);
    if(!delta)continue;
    A(x>-350&&x<1510&&z>-1490&&z<840);
    A(h[i]>=3&&h[i]<=142);
    A(s[i]===Surf.Grass||s[i]===Surf.Dirt);
    hits++;max=Math.max(max,delta);
  }
  A(hits>1000&&max>.05,JSON.stringify({hits,max}));
  const repeat=new Terrain(w,PRESETS.medium);
  A.deepEqual(next.colors,repeat.colors);
  console.log(local?'local':'online',{changedMeadowVertices:hits,maxColourDelta:max});
  repeat.dispose();old.dispose();next.dispose();
}
