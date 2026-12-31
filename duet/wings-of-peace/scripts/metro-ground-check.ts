// node --import tsx scripts/metro-ground-check.ts (same canvas shim as terrain-rim-check).
import { strict as assert } from 'node:assert';
import { createRequire } from 'node:module';
import * as T from 'three';
import { MAPS } from '../src/shared/maps';
import { buildWorld, CELL, HALF, GRID, Surf } from '../src/shared/world';
import { Noise2D } from '../src/shared/noise';
import { PRESETS } from '../src/client/settings';
import { Reserve } from '../src/client/street/grid';
import { Terrain } from '../src/client/render/terrain';
import { metroLayer, metroLocal, metroUnderlay } from '../src/client/render/metroGround';

const { createCanvas } = createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis, { window: globalThis, document: {
  documentElement: { dataset: {} }, createElement: () => createCanvas(1, 1),
} });
for(const def of MAPS) {
  const w=buildWorld(def,true);
  const oldH=w.heights.slice(), oldS=w.surf.slice();
  const city=def.id==='metro';
  const t=new Terrain(w,{...PRESETS.low,preset:'low'});
  const s={...T.ShaderLib.standard,uniforms:{} as Record<string,{value:T.DataTexture}>};
  t.material.onBeforeCompile(s as never,null as never);
  assert.equal(!!s.uniforms.uMetroGround,city);
  assert.equal(t.material.customProgramCacheKey().includes('-lots'),city);
  if(!city) { t.dispose(); continue; }
  const tex=s.uniforms.uMetroGround.value, data=tex.image.data as Uint8Array,n=tex.image.width;
  assert.equal(tex.format,T.RGFormat); assert.equal(tex.type,T.UnsignedByteType);
  assert(tex.generateMipmaps && tex.minFilter===T.LinearMipmapLinearFilter);
  assert.equal(n,1024);assert.equal(data.byteLength,2*1024*1024);
  assert.deepEqual(data,metroLayer(w).image.data);
  assert(s.fragmentShader.includes('textureGrad(uMetroGround'));
  const land=new Noise2D(def.seed);
  let recolored=0,lots=0,roads=0,walks=0;
  for(let k=0;k<w.surf.length;k++){
    const x=(k%(GRID+1))*CELL-HALF,z=Math.floor(k/(GRID+1))*CELL-HALF;
    const s=metroUnderlay(land,w.surf[k],x,z);
    if(w.surf[k]===Surf.Urban && Math.hypot(x-450,z-100)<1250) {
      assert(s===Surf.Grass || s===Surf.Dirt); recolored++;
    } else assert.equal(s,w.surf[k],'paint leaked to another zone');
  }
  assert.equal(recolored,8408);
  // Bilinear sampling including the half-texel offset, matching the GPU.
  const sample=(x:number,z:number,c:number)=>{
    const [u,v]=metroLocal(x,z), fx=u*n-.5, fz=v*n-.5;
    const i=Math.floor(fx),j=Math.floor(fz),a=fx-i,b=fz-j;
    const at=(x:number,y:number)=>x>=0&&x<n&&y>=0&&y<n?data[(y*n+x)*2+c]:0;
    return (1-b)*((1-a)*at(i,j)+a*at(i+1,j))+b*((1-a)*at(i,j+1)+a*at(i+1,j+1));
  };
  for(let i=0;i<n;i++)for(const k of [i,i+(n-1)*n,i*n,i*n+n-1]) {
    assert.equal(data[k*2+1],0,'texture cut at district edge');
  }
  for(const b of w.buildings) {
    if((b.type!=='apartment'&&b.type!=='skyscraper')||b.w<50)continue;
    assert(sample(b.x,b.z,0)>200 && sample(b.x,b.z,1)>200); lots++;
  }
  const reserve=new Reserve(w);
  for(const r of w.roads) {
    if(r.deck)continue;
    for(const [x,z] of r.pts) {
      assert.equal(sample(x,z,1),0,'painted over road centre'); roads++;
    }
    if(r.kind!=='street'||r.width!==18)continue;
    const horizontal=Math.abs(r.pts[0][0]-r.pts.at(-1)![0])>1;
    for(let k=5;k<r.pts.length-5;k++)for(const sign of [-1,1]) {
      const [x,z]=r.pts[k], along=horizontal?x:z-100;
      if(Math.abs(along-Math.round(along/150)*150)<=22)continue;
      const u=x+(horizontal?0:12*sign),v=z+(horizontal?12*sign:0);
      if(reserve.paved(u,v,2.5,r))continue; // other streets take priority
      assert(sample(u,v,0)>=155 && sample(u,v,1)>=180,'broken pavement'); walks++;
    }
  }
  assert.equal(lots,148); assert(roads>13000 && walks>7300);
  // Three distinct open-space plans: round loop, square and central plaza.
  assert(sample(-525+28,25+28,0)>170 && sample(-525,25,0)<20);
  assert(sample(-525+42,-275+20,0)>170 && sample(-525+25,-275+20,0)<40);
  assert(sample(-525,-125,0)>170 && sample(-525+29,-125+29,0)<40);
  assert.deepEqual(w.heights,oldH); assert.deepEqual(w.surf,oldS);
  let disposed=0; tex.addEventListener('dispose',()=>disposed++);
  t.dispose(); assert.equal(disposed,1);
  console.log(def.id,{recolored,lots,roads,walks,bytes:data.byteLength});
}
