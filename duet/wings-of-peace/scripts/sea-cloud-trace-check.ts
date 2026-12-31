import { strict as A } from 'node:assert';
import { createRequire } from 'node:module';
import * as T from 'three';
import { MAPS } from '../src/shared/maps';
import { GRID, type World } from '../src/shared/world';
import { Water } from '../src/client/render/water';
import { CLOUD_WIND } from '../src/client/render/cloudDeck';
import type { VisualWeather } from '../src/client/render/weather';

const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{document:{createElement:()=>createCanvas(1,1)}});
const world={def:MAPS[0],heights:new Float32Array((GRID+1)**2).fill(-60)} as World;
const sky={sunDir:new T.Vector3(.76,.56,-.33).normalize(),sun:new T.DirectionalLight(),
  horizon:new T.Color(0xa2baca),zenith:new T.Color(0x4278a7),lightLevel:1};
const looks:VisualWeather[]=[
  {phase:'clear',cloud:.24,rain:0,chop:.66,fog:.81,dim:0},
  {phase:'overcast',cloud:.70,rain:.23,chop:1.15,fog:1.22,dim:.23},
  {phase:'squall',cloud:.96,rain:.92,chop:1.88,fog:1.98,dim:.57},
];
for(const preset of ['low','medium','high'] as const){
  const water=new Water(world,sky,false,0,preset);
  A.equal(!!water.material.defines.SEA_CLOUD_TRACE,preset!=='low','low compiles without cloud trace');
  A.equal(water.material.fragmentShader.match(/texture2D\(normalMap,/g)?.length,6);
  A.equal(water.material.vertexShader.includes('SEA_CLOUD_TRACE'),false,'geometry/wake slopes unchanged');
  const f=water.material.fragmentShader;
  A.match(f,/p -= time \* vec2\(13\.8, 5\.0\)/);
  A.match(f,/smoothstep\(6\.0, 24\.0, depth\).*smoothstep\(5500\.0, 9850\.0, dist\)/);
  A.match(f,/scatter \*= 1\.0 - cloudTrace \* 0\.56/);
  A.match(f,/spec \*= 1\.0 - cloudTrace \* 0\.89/);
  A.doesNotMatch(f,/refl[^;]*cloudTrace|shore[^;]*cloudTrace|cap[^;]*cloudTrace/);
  const u=water.material.uniforms;
  A.equal(u.seaCloudK.value,0,'no shader change before weather state');
  const [clear,broken,opaque]=looks.map(w=>{water.setWeather(w,sky);return u.seaCloudK.value;});
  A(clear>.02&&clear<.08 && broken>.39&&broken<.47 && opaque>.02&&opaque<.10);
  water.setWeather(looks[1],{...sky,lightLevel:.15});
  A.equal(u.seaCloudK.value,0,'same night shading');
  let prev=0;
  for(let i=0;i<=500;i++){
    const t=i/500,w={...looks[1],cloud:T.MathUtils.lerp(.16,1,t),rain:t*.91};
    water.setWeather(w,sky);const a=u.seaCloudK.value;
    A(a>=0&&a<=.47&&Math.abs(a-prev)<.005);
    prev=a;
  }
  water.dispose();
}
const F=(x:number)=>x-Math.floor(x);
const sm=(x:number,a:number,b:number)=>T.MathUtils.smoothstep(x,a,b);
function cell(x:number,z:number) {
  x=F(x*.1031);z=F(z*.1099);
  const d=x*(z+19.19)+z*(x+19.19);
  return F((x+d)*(z+d)*13.73);
}
function shade(x:number,z:number,t:number,depth:number,distance:number){
  x+=sky.sunDir.x*1170-t*CLOUD_WIND[0];
  z+=sky.sunDir.z*1170-t*CLOUD_WIND[1];
  const u=x*.00063+z*.00023,v=-x*.00036+z*.00088;
  const a=u+.29*Math.sin(v*2.12+u*.37),b=v+.29*Math.sin(u*1.31-v*.62);
  const i=Math.floor(a),j=Math.floor(b),fx=sm(F(a),0,1),fz=sm(F(b),0,1);
  const mix=T.MathUtils.lerp;
  return .4*sm(mix(mix(cell(i,j),cell(i+1,j),fx),mix(cell(i,j+1),cell(i+1,j+1),fx),fz),.37,.73)*
    sm(depth,6,24)*(1-sm(distance,5500,9850));
}
let n=0,min=1,max=0,largestAdjacentDelta=0;
for(let x=-3800;x<=3800;x+=19)for(let z=-3330;z<=3330;z+=37){
  const t=23.8,h=shade(x,z,t,60,3300);
  min=Math.min(min,h);max=Math.max(max,h);
  A(Math.abs(h-shade(x+CLOUD_WIND[0]*6,z+CLOUD_WIND[1]*6,t+6,60,3300))<1e-11,'drift must follow the same world pattern');
  A.equal(shade(x,z,t,6,3300),0);A.equal(shade(x,z,t,60,9850),0);
  largestAdjacentDelta=Math.max(largestAdjacentDelta,Math.abs(h-shade(x+1,z,t,60,3300)));
  n++;
}
A(min<.002&&max>.39);
A(largestAdjacentDelta<.004);
console.log({presets:3,fieldPoints:n,coverageRange:[min,max],maxContinuousStep:largestAdjacentDelta,textureFetches:6,geometry:'unchanged'});
