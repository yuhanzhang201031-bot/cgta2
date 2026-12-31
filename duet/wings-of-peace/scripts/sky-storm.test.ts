// Render-only storm tint. Exercise the stock Sky shader plus the game's
// injection, but no GPU is needed for the PMREM reflection bake here.
import assert from 'node:assert/strict';
import * as T from 'three';
import { SkySystem } from '../src/client/render/sky';
import { MAPS } from '../src/shared/maps';
import { PRESETS } from '../src/client/settings';
import { weatherAt, visualWeatherSeed } from '../src/client/render/weather';

Object.assign(globalThis,{document:{createElement:()=>({
  getContext:()=>({
    getImageData:(_x:number,_y:number,w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)}),
    putImageData() {},
  }),
})}});
class TestSky extends SkySystem { buildEnvMap() {} }
let cases=0, frames=0, largestStep=0;
for (const map of MAPS) for (const night of [false,true]) {
  const sky=new TestSky(new T.Scene(),{} as T.WebGLRenderer,{...map.env,night},{preset:'medium',...PRESETS.medium});
  const shader=sky.sky.material.fragmentShader;
  assert(shader.includes('bankDepth = depth * deckVisibility;'),'missing dome density in this Three.js version');
  assert(shader.includes('if ( uStorm > 0.0 )'));
  assert.equal(shader.includes('const float uNight = 1.0;'),night);
  assert.equal(shader.includes('const float uStorm = 0.0;'),night);
  assert.equal(shader.includes('uniform float uStorm;'),!night);
  assert(shader.includes('uniform float cloudCoverage;') && shader.includes('uniform float time;'));
  const shoulder=shader.indexOf('Lin *= halo / ( halo + excess * glare * ( halo - 0.42 ) );');
  assert.equal(shoulder>=0,!night,'only the day sky needs highlight compression');
  if(!night)assert(shoulder<shader.indexOf('vec3 texColor = ( Lin + L0 )'),'must not compress the sun disc');
  const u=sky.sky.material.uniforms, mat=sky.clouds!.material as T.MeshBasicMaterial;
  const base=mat.color.clone(), seed=visualWeatherSeed('dot-x|'+map.id);
  const states=new Set<string>();
  let prev=0;
  for(let i=0;i<=300*30;i++) {
    const w=Object.freeze(weatherAt(seed,i/30,map.env));
    sky.setWeather(w);
    const strength=u.uStorm.value;
    assert(Number.isFinite(strength)&&strength>=0&&strength<=1);
    largestStep=Math.max(largestStep,Math.abs(strength-prev));
    prev=strength;
    if(night||w.dim===0) {
      assert.equal(strength,0);
      assert.deepEqual(mat.color,base.clone().multiplyScalar(1-w.dim*.47));
    } else if(w.dim>.56) {
      assert(strength>.82);
      assert(mat.color.r<base.r*.53);
    }
    assert.equal(u.cloudSpeed.value,.00003);
    assert.equal(u.cloudCoverage.value,w.cloud*.86);
    states.add(w.phase);frames++;
  }
  assert.equal(states.size,4);
  let freed=0, atlasFreed=0;
  const atlas=mat.map!, onFree=()=>{atlasFreed++;};
  atlas.addEventListener('dispose',onFree);
  sky.clouds!.addEventListener('dispose',()=>{freed++;});
  sky.dispose();sky.dispose();
  atlas.removeEventListener('dispose',onFree);
  assert.equal(freed,1,'instance buffers need one mesh dispose per scene');
  assert.equal(atlasFreed,0,'sky must not dispose the shared atlas');
  assert.equal(sky.clouds,null);
  assert.equal(sky.cloudData.length,0);
  assert.equal(sky.scene.children.length,0);
  cases++;
}
assert(largestStep<.006,'storm tint jumped during a weather change');
console.log({cases,frames,largestStep});

// The highlight curve stays monotonic near the sun, retaining a brighter
// inner glow; the opposite hemisphere and low radiance stay unchanged.
for (const elevation of [.08,.16,.29,.55,.88]){
  const low=1-T.MathUtils.smoothstep(elevation,.11,.50);
  for (const angle of [-1,0,.5,.75,.95,.999,1]){
    const glare=T.MathUtils.smoothstep(angle,.50,.995)*T.MathUtils.lerp(.092,.41,low);
    const halo=1+1600*(1-angle);
    let prior=0;
    for(const radiance of [0,.55,1.14,1.15,1.16,2,4,8,16,32,64,128,256]){
      const out=radiance*halo/(halo+Math.max(0,radiance-1.15)*glare*(halo-.42));
      assert(out>=prior&&out<=radiance+1e-9);
      if(angle<=.5||radiance<=1.15)assert(Math.abs(out-radiance)<1e-9);
      prior=out;
    }
    if(angle>.99&&low>.99)assert(prior<4.3);
  }
}
