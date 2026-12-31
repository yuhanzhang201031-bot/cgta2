import assert from 'node:assert/strict';
import * as T from 'three';
import { SkySystem } from '../src/client/render/sky';

// Canvas shim covers only procedural texture setup; no browser or GPU required.
let atlas=new Uint8ClampedArray(0);
Object.assign(globalThis, { document: { createElement: () => ({
  getContext: () => ({
    createRadialGradient: () => ({ addColorStop() {} }),
    beginPath() {}, arc() {}, fill() {},
    putImageData: (img:ImageData) => { atlas=img.data.slice(); },
    getImageData: (x:number,y:number,w:number,h:number) => ({ data: new Uint8ClampedArray(w*h*4) }),
  }),
}) } });
function sample(cloudCover: number, clouds: number, azimuth = 128) {
  const o = Object.assign(Object.create(SkySystem.prototype), {
    scene: new T.Scene(), env: { cloudCover, sunAzimuth: azimuth, sunElevation: 42, fogColor: 0x91aabc },
    gfx: { clouds }, sun: new T.DirectionalLight(), sunDir: new T.Vector3(1, 0.5, 0).normalize(),
    sky: { material: { uniforms: {uStorm:{value:0},uNight:{value:0}} }, position: new T.Vector3() },
    cloudData: [], _m: new T.Matrix4(), _q: new T.Quaternion(), _roll: new T.Quaternion(),
    _p: new T.Vector3(), _s: new T.Vector3(), t: 0,
  }) as SkySystem;
  o.buildClouds();
  return o;
}
assert.equal(sample(0, 1).cloudData.length, 0);
assert.equal(sample(1, 0).cloudData.length, 0);
const dense = sample(1, 1), sparse = sample(1, 0.35);
assert.equal(dense.cloudData.length, 560);
assert.equal(sparse.cloudData.length, 196);
assert.equal(dense.scene.children.length, 1);
assert.equal(dense.clouds!.count, 560);
assert.equal(dense.clouds!.instanceMatrix.usage, T.DynamicDrawUsage);
assert.equal(dense.clouds!.instanceColor!.count, 560);
assert.equal(new Set(dense.clouds!.instanceColor!.array).size > 20, true);
assert.deepEqual(dense.cloudData, sample(1, 1).cloudData);
assert.notDeepEqual(dense.cloudData, sample(1, 1, 257).cloudData);
for (const p of dense.cloudData) {
  assert.ok(p.speed === 9 ? p.y > 3100 && p.height / p.width < 0.35 : p.y < 2500 && p.height / p.width > 0.47);
}
const geo=dense.clouds!.geometry;
const cells=geo.getAttribute('cloudTile') as T.InstancedBufferAttribute;
const mat=dense.clouds!.material as T.MeshBasicMaterial;
assert(cells.isInstancedBufferAttribute);
assert.equal(cells.count,dense.cloudData.length);
assert.equal(mat.forceSinglePass,true);
assert.equal(mat.side,T.DoubleSide);
assert.equal(mat.map,(sparse.clouds!.material as T.MeshBasicMaterial).map);
assert.equal(atlas.length,512*512*4);
// A seam or residual circular haze is particularly visible at low sun.
const layouts=new Set<string>(), masses:number[]=[];
for(let tile=0;tile<4;tile++){
  let opaque=0,soft=0,peak=0,mass=0,cool=0;
  for(let y=0;y<256;y++)for(let x=0;x<256;x++){
    const p=((y+256*(tile>>1))*512+x+256*(tile&1))*4;
    const a=atlas[p+3];
    if(Math.min(x,y,255-x,255-y)<8)assert.equal(a,0,'atlas gutter must be transparent');
    if(y<32||y>=208)assert.equal(a,0,'close-up cut must retain 16px of transparent filtering guard');
    if(a===255)opaque++;
    if(a>5&&a<181)soft++;
    if(a>126&&atlas[p+2]-atlas[p]>10)cool++;
    mass+=a;peak=Math.max(peak,a);
  }
  assert(soft>3000,'missing wispy edge');
  if(tile===3)assert(peak<=160 && peak>100 && !opaque,'high band should transmit light');
  else assert(opaque>1400 && cool>2500,'lost body or shaded base');
  masses.push(mass);
}
assert.equal(new Set(masses).size,4);
for(const [i,c] of dense.cloudData.entries()){
  const u=cells.getX(i),v=cells.getY(i),du=cells.getZ(i);
  assert(Math.abs(du)===.5 && (v===0||v===.5));
  assert(Math.min(u,u+du)>=0&&Math.max(u,u+du)<=1);
  const tile=(v===0?2:0)+Math.min(u,u+du)*2;
  assert.equal(tile===3,c.speed===9,'do not put a dense bank on a cirrus card');
  layouts.add(tile+':'+du);
}
assert.equal(layouts.size,8);
const shader={...T.ShaderLib.basic,uniforms:{...T.ShaderLib.basic.uniforms} as T.ShaderMaterial['uniforms']};
mat.onBeforeCompile(shader as any,{} as T.WebGLRenderer);
assert(shader.vertexShader.includes('vMapUv = cloudTile.xy') && shader.fragmentShader.includes('cloudRay.x * 0.58'));
// Changing the viewing direction must not move cloud fog or sunlight.
// Weather is a live uniform, not a stale copy captured at compilation.
assert.equal(shader.uniforms.bankSun.value,dense.sunDir);
assert.equal(shader.uniforms.bankStorm,dense.sky.material.uniforms.uStorm);
assert.equal(shader.uniforms.bankNight,dense.sky.material.uniforms.uNight);
assert(shader.vertexShader.includes('( modelMatrix * instanceMatrix[3] ).xyz - cameraPosition'));
assert(shader.vertexShader.includes('cloudRay.y *= smoothstep( reach, 3.0 * reach, radial )'));
assert(shader.fragmentShader.includes('( 1.0 - bankNight ) * ( 1.0 - bankStorm )'));
for(const night of [0,1]) {
  let previous=1;
  for(let d=0;d<=30000;d+=10){
    const fog=1-Math.exp(-((.00016*.58*d)**2));
    const transmission=1-fog*(night ? .99 : .80);
    assert(transmission>=0 && transmission<=previous);
    previous=transmission;
  }
  assert(previous<(night ? .02 : .21),'fog-coloured cards lingered on the horizon');
}
// Clear opens the sky between banks; squall retains all of the allocated
// cards. Test actual geometry's per-bank attributes and live material uniform.
const saturation=geo.getAttribute('cloudSaturation') as T.InstancedBufferAttribute;
assert.equal(saturation.count,dense.cloudData.length);
assert.equal(saturation.array.byteLength,2240);
const fade=(rank:number,cover:number)=>T.MathUtils.smoothstep(cover,rank-.11,rank+.11);
const clear=[0,0,0], overcast=[0,0,0];
for(let i=0;i<saturation.count;i+=4){
  const rank=saturation.getX(i);
  for(let j=1;j<4;j++)assert.equal(saturation.getX(i+j),rank,'puffs in a bank switch together');
  assert.equal(fade(rank,.96),1);
  clear[0]+=fade(rank,.24)<.01?1:0; clear[1]+=fade(rank,.24)>.25?1:0; clear[2]+=fade(rank,.24);
  overcast[2]+=fade(rank,.70);
  let last=0;
  for(let k=0;k<=480;k++){
    const next=fade(rank,.24+(.96-.24)*T.MathUtils.smoothstep(k,0,480));
    assert(next>=last || k===0); if(k>0)assert(next-last<.016);
    last=next;
  }
}
assert(clear[0]>50&&clear[1]>20&&overcast[2]>clear[2]*3);
assert(shader.vertexShader.includes('smoothstep( cloudSaturation - 0.11, cloudSaturation + 0.11, bankCoverage )'));
assert.equal(shader.uniforms.bankCoverage.value,1);
Object.assign(dense,{horizon:new T.Color(),zenith:new T.Color(),fogTint:new T.Color(),fogDisplay:new T.Color(),stormSky:new T.Color(),hemi:new T.HemisphereLight(),cloudShade:new T.Color()});
dense.sky.material.uniforms.uHorizon={value:new T.Vector3()};
dense.setWeather({phase:'clear',cloud:.24,rain:0,dim:0,fog:.81,chop:.66});
assert.equal(shader.uniforms.bankCoverage.value,.24,'compiled cloud banks see runtime weather');
console.log({clearHiddenBanks:clear[0],clearVisibleBanks:clear[1],clearEquivalentBanks:+clear[2].toFixed(1),overcastEquivalentBanks:+overcast[2].toFixed(1)});
// The near-card projected depth must stay monotonic, fade out beyond the
// camera and rejoin the original projection continuously at the front.
assert(shader.vertexShader.includes('cloudVeil = smoothstep( -reach, reach, eyeDepth )'));
assert(shader.vertexShader.includes('mvPosition.z -= 0.25 * reach * entry * entry'));
assert(shader.fragmentShader.includes('diffuseColor.a *= cloudVeil'));
// Crop the mesh and its UVs together so visible texels keep their
// position, including when the camera banks or crosses a cloud.
assert(shader.vertexShader.includes('vMapUv.y += trim;'));
assert(shader.vertexShader.includes('transformed.y += trim;'));
assert(shader.vertexShader.includes('smoothstep( 0.22, 0.44, span )'));
for (const span of [0,.22,.24,.28,.32,.40,.44,1,10]) {
  const fraction=T.MathUtils.smoothstep(span,.22,.44);
  const shift=(y:number)=>(.03125-.1875*y)*fraction;
  const first=shift(-.5), last=1+shift(.5);
  assert(first<=32/256 && last>=240/256);
  if(span<=.22)assert(first===0&&last===1);
  if(span>=.44)assert.equal(last-first,.8125);
  for(let y=32;y<208;y++){
    const uv=1-(y+.5)/256;
    const local=(uv-first)/(last-first);
    const projected=T.MathUtils.lerp(-.5+shift(-.5),.5+shift(.5),local);
    assert(Math.abs(projected+.5-uv)<1e-12);
  }
}
// No visible pop at the +/-15 km deck wrap, at either drift speed.
assert(shader.vertexShader.includes('smoothstep( 14700.0, 15000.0, abs( instanceMatrix[3].x ) )'));
const fadeAt=(x:number)=>1-T.MathUtils.smoothstep(Math.abs(x),14700,15000);
assert.equal(fadeAt(14700),1);
assert.equal(fadeAt(-14700),1);
assert.equal(fadeAt(-15000),0);
assert.equal(fadeAt(15000),0);
let largestWrapStep=0;
for(const speed of [4,9])for(const hz of [24,30,60,120]){
  let previous=1;
  for(let i=0;i<=Math.ceil(604*hz/speed);i++){
    const x=14698+speed*i/hz;
    const opacity=fadeAt(x>15000?x-30000:x);
    largestWrapStep=Math.max(largestWrapStep,Math.abs(previous-opacity));
    previous=opacity;
  }
  assert.equal(previous,1);
}
assert(largestWrapStep<.002,'cloud disappeared at the deck edge');
let largestChange=0;
for(const c of dense.cloudData) {
  const reach=.18*c.width;
  let prevDepth=0,prevAlpha=0;
  for(let z=-reach;z<=reach;z+=4) {
    const projected=z+.25*reach*(1-z/reach)**2;
    const alpha=T.MathUtils.smoothstep(z,-reach,reach);
    assert(projected>=prevDepth-1e-6&&projected<=reach);
    assert(alpha>=prevAlpha);
    largestChange=Math.max(largestChange,alpha-prevAlpha);
    prevDepth=projected;prevAlpha=alpha;
  }
}
assert(largestChange<.05,'near-plane cloud popped within a four-unit step');
console.log({largestChange,largestWrapStep,masses,layouts:layouts.size,atlasBytes:atlas.length,staticAttributeBytes:cells.array.byteLength});
const camera = new T.PerspectiveCamera();
const target = new T.Vector3(), m = new T.Matrix4(), p = new T.Vector3();
for (const dt of [1, 45, 45_000, 4_500_000]) {
  dense.update(dt, camera, target);
  for (let i = 0; i < dense.cloudData.length; i++) {
    dense.clouds!.getMatrixAt(i, m);
    p.setFromMatrixPosition(m);
    assert.ok(Number.isFinite(p.x) && Math.abs(p.x) <= 15000);
  }
}
console.log('Cloud bands, instances, tint, deterministic seeds, and long-session wrap: PASS');

// Check the live OS preference during a crossing, not an invented low-graphics flag.
const media={matches:true};
Object.assign(globalThis,{matchMedia:(q:string)=>{assert.equal(q,'(prefers-reduced-motion: reduce)');return media;}});
const comfortSky=sample(1,.35);
const comfortShader={...T.ShaderLib.basic,uniforms:{...T.ShaderLib.basic.uniforms} as T.ShaderMaterial['uniforms']};
(comfortSky.clouds!.material as T.MeshBasicMaterial).onBeforeCompile(comfortShader as any,{} as T.WebGLRenderer);
const mode=comfortShader.uniforms.bankComfort;
assert.equal(mode.value,1);assert.equal(shader.uniforms.bankComfort.value,0);
assert(comfortShader.vertexShader.includes('gl_Position.w + gl_Position.z'));
assert(!comfortShader.fragmentShader.includes('bankComfort'),'no added per-pixel shader work');
const sizeBefore=comfortSky.clouds!.instanceMatrix.array.byteLength,version=(comfortSky.clouds!.material as T.Material).version;
for(const enabled of [false,true]){
  media.matches=enabled;let last=mode.value;
  for(let i=0;i<150;i++){comfortSky.update(1/60,camera,target);const v=mode.value;
    assert(enabled?v>=last:v<=last);assert(Math.abs(v-last)<.13);last=v;}
  assert.equal(mode.value,Number(enabled));
}
assert.equal(comfortSky.clouds!.instanceMatrix.array.byteLength,sizeBefore);
assert.equal((comfortSky.clouds!.material as T.Material).version,version);
console.log({livePreferenceFrames:300,normalAndReducedShareGeometry:true,shaderRecompilesOnToggle:0});
