import {strict as A} from 'node:assert';
import {createRequire} from 'node:module';
import {buildWorld,CELL,GRID,HALF,Surf,segParam} from '../src/shared/world';
import {MAPS} from '../src/shared/maps';
import {PRESETS} from '../src/client/settings';
import {Terrain} from '../src/client/render/terrain';

const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{window:globalThis,document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const p=Terrain.prototype as unknown as {paintDesertRoadDrift:()=>void};
const paint=p.paintDesertRoadDrift;
for(const decor of [false,true]){
 const w=buildWorld(MAPS.find(x=>x.id==='desert')!,decor),W=GRID+1;
 const heights=w.heights.slice(), surf=w.surf.slice(), roads=JSON.stringify(w.roads);
 p.paintDesertRoadDrift=()=>{};
 const before=new Terrain(w,PRESETS.medium),lowBefore=new Terrain(w,PRESETS.low);
 p.paintDesertRoadDrift=paint;
 const next=new Terrain(w,PRESETS.medium),high=new Terrain(w,PRESETS.high),low=new Terrain(w,PRESETS.low);
 A.deepEqual(next.normals,before.normals);A.deepEqual(next.colors,high.colors);A.deepEqual(low.colors,lowBefore.colors);
 A.equal(next.group.children.length,before.group.children.length);
 A.deepEqual(w.heights,heights);A.deepEqual(w.surf,surf);A.equal(JSON.stringify(w.roads),roads);
 let lee=0,up=0,max=0;
 for(let i=0;i<heights.length;i++){
  const k=i*3,delta=Math.abs(next.colors[k]-before.colors[k])+Math.abs(next.colors[k+1]-before.colors[k+1])+Math.abs(next.colors[k+2]-before.colors[k+2]);
  if(!delta)continue;
  const x=i%W*CELL-HALF,z=Math.floor(i/W)*CELL-HALF;
  const {t,d}=segParam(x,z,-2300,700,-1500,400);
  A(t>.055&&t<.95&&d>12&&d<136&&(surf[i]===Surf.Sand||surf[i]===Surf.Dirt||surf[i]===Surf.Grass));
  if(800*(z-700)+300*(x+2300)>0)lee++;else up++;max=Math.max(max,delta);
 }
 A(lee>up&&up>12&&max>.12,{message:JSON.stringify({lee,up,max})});
 console.log({decor,lee,up,maxColourDelta:max,low:'unchanged'});
 for(const t of [before,lowBefore,next,high,low])t.dispose();
}
