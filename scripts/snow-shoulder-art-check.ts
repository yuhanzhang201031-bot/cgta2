import {strict as A} from 'node:assert';
import {createRequire} from 'node:module';
import {buildPracticeWorld} from '../src/client/practiceFields';
import {CELL,GRID,HALF,Surf} from '../src/shared/world';
import {PRESETS} from '../src/client/settings';
import {Terrain} from '../src/client/render/terrain';

const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{window:globalThis,document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const w=buildPracticeWorld(false,'snow'), f=w.airfields[0], W=GRID+1;
const heights=w.heights.slice(),surfaces=w.surf.slice(),roads=JSON.stringify(w.roads);
const low=new Terrain(w,PRESETS.low), next=new Terrain(w,PRESETS.medium), repeat=new Terrain(w,PRESETS.medium);
A.deepEqual(next.normals,low.normals);A.deepEqual(next.colors,repeat.colors);
A.equal(next.group.children.length,low.group.children.length);
A.deepEqual(w.heights,heights);A.deepEqual(w.surf,surfaces);A.equal(JSON.stringify(w.roads),roads);
let left=0,right=0,max=0;
for(let i=0;i<heights.length;i++){
 const k=i*3;
 const delta=Math.abs(next.colors[k]-low.colors[k])+Math.abs(next.colors[k+1]-low.colors[k+1])+Math.abs(next.colors[k+2]-low.colors[k+2]);
 if(!delta)continue;
 const x=i%W*CELL-HALF-f.x,z=Math.floor(i/W)*CELL-HALF-f.z;
 const a=x*Math.sin(f.heading)+z*Math.cos(f.heading), b=x*Math.cos(f.heading)-z*Math.sin(f.heading), d=Math.abs(b)-f.width*.5;
 A(surfaces[i]===Surf.Snow&&d>0&&d<192&&Math.abs(a)<f.length*.5+94&&Math.abs(heights[i]-f.y)<=10);
 if(b<0)left++;else right++;
 max=Math.max(max,delta);
}
A(left>100&&right>60&&max>.19,JSON.stringify({left,right,max}));
console.log({left,right,maxColourDelta:max,snowStrip:'unchanged'});
repeat.dispose();next.dispose();low.dispose();
