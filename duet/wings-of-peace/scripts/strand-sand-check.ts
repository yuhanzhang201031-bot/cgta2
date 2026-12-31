/** Damp ground has a material mask; it doesn't move the beach or the sea. */
import {strict as assert} from 'node:assert';
import {createRequire} from 'node:module';
import * as T from 'three';
import {CELL,GRID,HALF,Surf,buildWorld} from '../src/shared/world';
import {MAPS} from '../src/shared/maps';
import {PRESETS} from '../src/client/settings';
import {Terrain} from '../src/client/render/terrain';
import {strandMask,STRAND_DISTANCE,STRAND_HEIGHT,STRAND_BOTTOM,strandPaint,strandPaintLow} from '../src/client/render/strandSand';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{window:globalThis,document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const found:string[]=[],N=GRID+1;
let coastTexels=0,bareRoads=0,checked=0,closeContacts=0;
for(const map of MAPS){
 const w=buildWorld(map,true),tex=strandMask(w);
 if(!tex){assert(map.id!=='desert'&&map.id!=='pacific');continue;}
 found.push(map.id);
 const data=tex.image.data as Uint8Array;
 assert.equal(data.byteLength,N*N);assert.equal(tex.generateMipmaps,false);
 assert.equal(tex.magFilter,T.LinearFilter);assert.equal(tex.minFilter,T.LinearFilter);
 const land=(x:number,z:number)=>data[z*N+x]/255;
 const near=(x:number,z:number)=>{
  const gx=(x+HALF)/CELL,gz=(z+HALF)/CELL;
  const a=Math.floor(gx),b=Math.floor(gz),u=gx-a,v=gz-b;
  return (1-u)*((1-v)*land(a,b)+v*land(a,b+1))+u*((1-v)*land(a+1,b)+v*land(a+1,b+1));
 };
 for(let i=0;i<data.length;i++){
  if(data[i]){
   assert((w.surf[i]===Surf.Sand && w.heights[i]<24)||(w.surf[i]===Surf.Seabed && w.heights[i]>-25));
   coastTexels++;
  }
  if([Surf.Road,Surf.Runway,Surf.Urban].includes(w.surf[i])){assert.equal(data[i],0);bareRoads++;}
 }
 for(let i=0;i<9;i++){
  const x=(map.id==='pacific'?392:-2398)+i*2, z0=map.id==='pacific'?3380:-2540;
  for(let t=0;t<30;t++){
   const z=z0+t*2/1.1, h=w.heightAt(x,z);
   if(h<.15||h>.85)continue;
   assert(near(x,z)>.74,'drying gradient may disappear at a coarse coastline cell border');
   closeContacts++;
  }
 }
 tex.dispose();
 for(const preset of ['low','high'] as const){
  const t=new Terrain(w,{preset,...PRESETS[preset]});
  const raw={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};
  (t.material.onBeforeCompile as any)(raw);
  assert.match(raw.vertexShader,/strandHeight=transformed\.y;/);
  const spec=/roughnessFactor\*=1\.0 - 0\.26\*dampSand/;
  if(preset==='low')assert.doesNotMatch(raw.fragmentShader,spec);
  else assert.match(raw.fragmentShader,spec);
  assert((raw.uniforms as any).uSandBoundary.value.image.data.length===N*N);
  assert(raw.fragmentShader.includes(preset==="low"?strandPaintLow:strandPaint));
  assert(t.material.customProgramCacheKey().endsWith(preset==='low'?'-damp-sand-low':'-damp-sand'));
  assert.equal((strandPaint.match(/textureLod\(uSandBoundary/g)||[]).length,1);
  assert.equal((strandPaint.match(/dFdx|dFdy/g)||[]).length,0,'no derivatives inside uneven branch');
  assert(!t.outer.geometry.getAttribute('strandHeight'),'not a new vertex attribute');
  t.dispose();checked++;
 }
}
assert.deepEqual(found,['pacific','desert']);
assert.equal(checked,4);assert(closeContacts>7);
assert(STRAND_HEIGHT<3 && STRAND_BOTTOM<0 && STRAND_DISTANCE<=130);
console.log({maps:found,coastTexels,bareRoads,closeContacts,shaderVariants:checked,newMeshAttributes:0,maskBytes:N*N});
