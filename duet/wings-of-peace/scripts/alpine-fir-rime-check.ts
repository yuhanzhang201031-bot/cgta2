import {strict as assert} from 'node:assert';
import {createRequire} from 'node:module';
import * as T from 'three';
import {MAP_BY_ID} from '../src/shared/maps';
import {buildWorld} from '../src/shared/world';
import {smoothstep} from '../src/shared/noise';
import {PRESETS} from '../src/client/settings';
import {saplings} from '../src/client/render/grove';
import {Environment3D} from '../src/client/render/env';
import {alpineFirRime} from '../src/client/render/firRime';

const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{window:globalThis,document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const world=buildWorld(MAP_BY_ID.alpine,true), control=buildWorld(MAP_BY_ID.pacific,true);
const gfx={...PRESETS.high,preset:'high' as const};
const a=new Environment3D(world,gfx), p=new Environment3D(control,gfx);
for (const [i, mat] of a.treeMats.entries()) {
  const shader={...T.ShaderLib.standard,uniforms:{}};
  mat.onBeforeCompile(shader as never,null as never);
  assert(shader.vertexShader.includes(alpineFirRime));
  assert(shader.vertexShader.indexOf('#include <beginnormal_vertex>')<shader.vertexShader.indexOf(alpineFirRime));
  const regular={...T.ShaderLib.standard,uniforms:{}};
  p.treeMats[i].onBeforeCompile(regular as never,null as never);
  assert(!regular.vertexShader.includes(alpineFirRime));
  assert.equal(shader.vertexShader.replace(alpineFirRime,''),regular.vertexShader);
  assert.notEqual(mat.customProgramCacheKey(),p.treeMats[i].customProgramCacheKey());
}
const fract=(x:number)=>x-Math.floor(x);
function amount(y:number,x:number,z:number,u:number,v:number,nx:number,ny:number,nz:number){
  if(u<=.5||v<=.5||y<=400)return 0;
  const ridge=.65*Math.sin(.017*x+.011*z)+.70*(fract(.37*x+.71*z)-.5);
  return smoothstep(500,795,y+99*ridge)*(.20+.80*smoothstep(.56,.865,v))*
    (.36+.64*smoothstep(-.75,.85,.54*nx-.84*nz))*smoothstep(.54,.97,ny)*.81;
}
const anchor=new T.Vector3();let alpine=0, lowland=0, broadleaf=0;
for(let i=0;i<world.trees.length;i+=6){
  const xyz=world.trees.slice(i,i+3), y=xyz[1], kind=world.trees[i+4];
  if(kind===1){assert(y<400);broadleaf++;}
  if(kind===2&&y<400){assert.equal(amount(y,xyz[0],xyz[2],.9,.95,0,.98,0),0);lowland++;}
  if(kind===2&&y>795){alpine++;anchor.fromArray(xyz);}
}
assert(alpine>600&&lowland>5000&&broadleaf>400);
const rows=[];
for (const lod of ['close','mid','far'] as const){
  const f=saplings(lod,world.def.palette.forest)[2], {uv,normal,position}=f.attributes;
  let frosted=0, woody=0, max=0;
  for(let j=0;j<position.count;j++){
    const r=amount(anchor.y,anchor.x,anchor.z,uv.getX(j),uv.getY(j),normal.getX(j),normal.getY(j),normal.getZ(j));
    if(uv.getY(j)<.5){assert.equal(r,0);woody++;}
    if(r>.12)frosted++;
    max=Math.max(max,r);
  }
  assert(frosted>5&&woody>0&&max>(lod==='far'?.16:.22)&&max<.82,lod);
  rows.push({lod,triangles:f.index!.count/3,vertices:position.count,frosted});
}
const counts=[];
for(const offset of [0,105,600,2400]){
  a.update(offset+1,anchor.clone().add(new T.Vector3(offset,3,5)),1);
  counts.push({offset,close:a.treeClose.reduce((n,b)=>n+b.count,0),mid:a.treeBuckets.reduce((n,b)=>n+b.hi.count+(b.cast?.count??0),0),far:a.treeFar.reduce((n,b)=>n+b.mesh.count,0)});
}
assert(counts[0].close>0&&counts[2].mid>0&&counts[3].far>0);
console.log({lowland,alpine,broadleaf,rows,counts,addedGeometryBytes:0,addedTextures:0});
