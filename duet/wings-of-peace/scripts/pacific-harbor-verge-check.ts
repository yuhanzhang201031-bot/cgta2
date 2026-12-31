import {strict as A} from 'node:assert';
import {createRequire} from 'node:module';
import {buildWorld,CELL,GRID,HALF,Surf,segParam} from '../src/shared/world';
import {MAPS} from '../src/shared/maps';
import {PRESETS} from '../src/client/settings';
import {Terrain} from '../src/client/render/terrain';

const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{window:globalThis,document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const p=Terrain.prototype as unknown as {paintPacificHarborVerge:()=>void};
const paint=p.paintPacificHarborVerge;
for(const decor of [false,true]){
 const w=buildWorld(MAPS.find(x=>x.id==='pacific')!,decor),W=GRID+1;
 const heights=w.heights.slice(), surf=w.surf.slice(), roads=JSON.stringify(w.roads);
 p.paintPacificHarborVerge=()=>{};
 const before=new Terrain(w,PRESETS.medium),lowBefore=new Terrain(w,PRESETS.low);
 p.paintPacificHarborVerge=paint;
 const next=new Terrain(w,PRESETS.medium),high=new Terrain(w,PRESETS.high),low=new Terrain(w,PRESETS.low);
 A.deepEqual(next.normals,before.normals);A.deepEqual(next.colors,high.colors);A.deepEqual(low.colors,lowBefore.colors);
 A.equal(next.group.children.length,before.group.children.length);
 A.deepEqual(w.heights,heights);A.deepEqual(w.surf,surf);A.equal(JSON.stringify(w.roads),roads);
 let lee=0,up=0,max=0;
 for(let i=0;i<heights.length;i++){
  const k=i*3,delta=Math.abs(next.colors[k]-before.colors[k])+Math.abs(next.colors[k+1]-before.colors[k+1])+Math.abs(next.colors[k+2]-before.colors[k+2]);
  if(!delta)continue;
  const x=i%W*CELL-HALF,z=Math.floor(i/W)*CELL-HALF;
  const d=Math.min(segParam(x,z,1000,-2800,1500,-2650).d,segParam(x,z,1500,-2650,2000,-2450).d);
  A(x>1040&&x<2060&&heights[i]>=5&&d>13.5&&d<89.5&&[Surf.Grass,Surf.Forest,Surf.Dirt,Surf.Sand,Surf.Rock].includes(surf[i]));
  if(z<(x<1500?-2800+(x-1000)*.3:-2650+(x-1500)*.4))lee++;else up++;max=Math.max(max,delta);
 }
 A(lee>12&&up>12&&max>.12,{message:JSON.stringify({lee,up,max})});
 console.log({decor,lee,up,maxColourDelta:max,low:'unchanged'});
 for(const t of [before,lowBefore,next,high,low])t.dispose();
}
