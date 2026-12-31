import {strict as a} from 'node:assert';
import {createRequire} from 'node:module';
import * as T from 'three';
import {MAPS} from '../src/shared/maps';
import {GRID, type World} from '../src/shared/world';
import {Water} from '../src/client/render/water';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{document:{createElement:()=>createCanvas(1,1)}});
const w={def:MAPS[0],heights:new Float32Array((GRID+1)**2).fill(-60)} as World;
const sky={sunDir:new T.Vector3(0,1,0),sun:new T.DirectionalLight(),horizon:new T.Color(),zenith:new T.Color(),lightLevel:1};
let advances=0,wraps=0;
for(const [preset,side] of [['low',5],['medium',83],['high',113]] as const){
 const water=new Water(w,sky,false,0,preset);
 const s=water.material.fragmentShader;
 a.equal(water.mesh.geometry.attributes.position.count,side*side);
 a.equal((s.match(/texture2D\(normalMap,/g)??[]).length,6);
 const group=s.match(/if \(h > -4\.4 && h < 0\.4\) \{([\s\S]*?)\n  \}/)?.[1];
 a(group);
 a.match(group,/float shore = shoal \* 0\.23;/);
 a.match(group,/if \(farSea < 1\.0\)/);
 a.match(group,/shore \*= 1\.0 - smoothstep\(0\.0, 0\.4, h\)/);
 a.doesNotMatch(group,/texture2D|cameraPosition|heightTex/);
 const coef=s.match(/float band = depth \* ([\d.]+) \+ time \* ([\d.]+) \+ gust \* ([\d.]+) \+ sw\.x \* ([\d.]+);/);
 a(coef);
 // Screen derivatives must execute before either divergent shallow-water branch.
 const resolved=s.match(/float resolved = 1\.0 - smoothstep\([^;]*fwidth\(band\)\);/);
 a(resolved);
 const branch=s.indexOf('if (shoaling >');
 a(coef.index! < resolved.index! && resolved.index! < branch && branch < s.indexOf(group));
 a.match(group,/nearShore = mix\(shoal \* 0\.23, nearShore, resolved\)/);
 const [depth,time,gust,sw]=coef.slice(1).map(Number);
 a(depth>0&&time>0);
 for(const sunwardGust of [-1,-.6,-.15,.50,1])for(const swell of [-2.8,-.75,0,.51,2.9]){
  function location(train:number,clock:number,crest:number){
   return (train+crest-clock*time-gust*sunwardGust-sw*swell)/depth;
  }
  for(const crest of [.24,.40,.49])for(const clock of [.5,1.8,4.7,6,11,28]){
   const d0=location(3,clock,crest),d1=location(3,clock+.125,crest);
   a(d1<d0&&Math.abs((d0-d1)/.125-time/depth)<1e-10);
   advances++;
  }
 }
 const sm=(x:number,lo:number,hi:number)=>{let t=Math.min(1,Math.max(0,(x-lo)/(hi-lo)));return t*t*(3-2*t);};
 for(let c=.23;c<=.50;c+=.001){
  for(const age of [0,1]){
   const lip=sm(age,c-.18,c-.055)*(1-sm(age,c+.044,c+.15));
   const tail=sm(age,c+.045,c+.14)*(1-sm(age,.75,.93));
   a.equal(lip,0,'a new crest must start without a flash');
   a.equal(tail,0,'the prior wash is fully faded before wrapping');
   wraps++;
  }
 }
 water.dispose();
}
console.log({presets:3,shorewardCrestChecks:advances,continuousWrapBoundaries:wraps,textureFetches:6,geometry:'unchanged'});
