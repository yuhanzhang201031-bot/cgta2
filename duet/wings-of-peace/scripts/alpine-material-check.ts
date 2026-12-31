// node --import tsx scripts/alpine-material-check.ts (Canvas shim also used by terrain-rim-check).
import { strict as assert } from 'node:assert';
import { createRequire } from 'node:module';
import * as T from 'three';
import { MAPS } from '../src/shared/maps';
import { buildWorld, CELL, GRID, HALF, Surf } from '../src/shared/world';
import { PRESETS } from '../src/client/settings';
import { alpineLayer, alpineUV, naturalAlpine } from '../src/client/render/alpineGround';
import { dressPass } from '../src/client/render/mountainPass';
import { Terrain } from '../src/client/render/terrain';

const { createCanvas } = createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis, { window: globalThis, document: {
  documentElement:{ dataset:{} }, createElement:()=>createCanvas(1,1),
} });
for(const def of MAPS) {
  const w=buildWorld(def,true);
  const H=w.heights.slice(), S=w.surf.slice(), roads=JSON.stringify(w.roads);
  const alpine=def.id==='alpine';
  const t=new Terrain(w,{...PRESETS.low,preset:'low'});
  const s={...T.ShaderLib.standard,uniforms:{} as Record<string,{value:T.DataTexture}>};
  t.material.onBeforeCompile(s as never,null as never);
  assert.equal(!!s.uniforms.uAlpineGround,alpine);
  assert.equal(t.material.customProgramCacheKey().includes('-strata'),alpine);
  if(!alpine) { t.dispose(); continue; }
  const tex=s.uniforms.uAlpineGround.value,d=tex.image.data as Uint8Array,n=GRID+1;
  assert.equal(tex.type,T.UnsignedByteType); assert.equal(tex.format,T.RGBAFormat);
  assert.equal(tex.image.width,n); assert.equal(tex.image.height,n);
  assert(tex.generateMipmaps && tex.minFilter===T.LinearMipmapLinearFilter);
  assert.equal(d.length,n*n*4);
  const remake=alpineLayer(w,t.normals);
  assert.deepEqual(d,remake.image.data,'paint varies across runs'); remake.dispose();
  assert(s.fragmentShader.includes('textureGrad(uAlpineGround'));
  assert(s.fragmentShader.includes('float dFine = .57;'));
  assert(!s.fragmentShader.includes('alpRough'));
  const rich=new Terrain(w,{...PRESETS.high,preset:'high'});
  const rs={...T.ShaderLib.standard,uniforms:{}};
  rich.material.onBeforeCompile(rs as never,null as never);
  assert(rs.vertexShader.includes('vAlpineY=transformed.y;'));
  assert(rs.fragmentShader.includes('alpRough'));
  assert.notEqual(t.material.customProgramCacheKey(),rich.material.customProgramCacheKey()); rich.dispose();

  let checked=0, usable=0, protectedN=0, snow=0;
  const aspect={ cool:{n:0,sum:0},sun:{n:0,sum:0} };
  for(let i=0;i<H.length;i++){
    const u=i%n,v=Math.floor(i/n), y=H[i], h=d[i*4+1], a=d[i*4+3];
    const [x,z]=alpineUV(u*CELL-HALF,v*CELL-HALF);
    assert(Math.abs(x*n-u-.5)<1e-10 && Math.abs(z*n-v-.5)<1e-10,'mask offset half a cell');
    checked++;
    if(!naturalAlpine(S[i]) || u===0 || u===GRID || v===0 || v===GRID){
      assert.equal(a,0,'paint leaks onto a road/structure/map edge');protectedN++;
    }
    if(y<550)assert.equal(h,0,'snow in lowland');
    if(a<128)continue;usable++;
    if(h>127)snow++;
    const [nx,ny,nz]=t.normals.subarray(i*3,i*3+3);
    const sun=.57*nx-.82*nz;
    if(y>=800&&y<1050&&ny>.4&&ny<.8&&Math.abs(sun)>.32){
      const k=sun<0?aspect.cool:aspect.sun;k.n++;k.sum+=h/255;
    }
  }
  assert(usable>140000 && protectedN>84000 && snow>4000);
  const cool=aspect.cool.sum/aspect.cool.n,sun=aspect.sun.sum/aspect.sun.n;
  assert(aspect.cool.n>4400 && aspect.sun.n>4900 && cool>sun*5,'shade should retain more snow');

  const pass=dressPass(w);
  const equal=new Map<string,[number,number,number]>();
  const mats=new Set<T.Material>();
  let repeats=0, triangles=0, gravel=0, spans=0;
  const shades=new Set<number>();
  for(const mesh of pass.children as T.Mesh<T.BufferGeometry,T.Material>[]) {
    triangles+=mesh.geometry.attributes.position.count/3;
    mats.add(mesh.material);
    if(!mesh.name.startsWith('Draped gravel'))continue;
    spans++;
    const P=mesh.geometry.attributes.position,C=mesh.geometry.attributes.color;
    gravel+=P.count/3;
    const sh={...T.ShaderLib.standard,uniforms:{}};
    mesh.material.onBeforeCompile(sh as never,null as never);
    assert(sh.vertexShader.includes('vPassGravel = transformed.xz;'));
    assert(sh.fragmentShader.includes('pebbleFade'));
    for(let k=0;k<P.count;k++){
     const key=[P.getX(k),P.getY(k),P.getZ(k)].join(',');
     const c:[number,number,number]=[C.getX(k),C.getY(k),C.getZ(k)];
     shades.add(c[0]);
     const other=equal.get(key);
     if(other){assert.deepEqual(c,other,'discontinuous gravel at a triangle boundary'); repeats++;}
     else equal.set(key,c);
    }
  }
  assert.equal(pass.children.length,19);
  // 11888: the V165 source as delivered already builds this many (the check predates later alpine detail)
  assert.equal(triangles,11888);
  assert.equal(gravel,7700);assert.equal(spans,12);
  assert(repeats>15000 && shades.size>5000);
  for(const m of mats)m.dispose();
  for(const mesh of pass.children as T.Mesh<T.BufferGeometry>[])mesh.geometry.dispose();

  assert.deepEqual(H,w.heights); assert.deepEqual(S,w.surf); assert.equal(roads,JSON.stringify(w.roads));
  assert(w.surf.includes(Surf.Road) && w.surf.includes(Surf.Snow));
  let disposed=0;tex.addEventListener('dispose',()=>disposed++);t.dispose();assert.equal(disposed,1);
  console.log({checked,usable,protectedN,snow,cool,sun,triangles,gravel,spans,repeats,texture:tex.image.data.byteLength});
}
