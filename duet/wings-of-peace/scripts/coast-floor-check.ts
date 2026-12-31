// NODE_PATH=... node --import tsx scripts/coast-floor-check.ts
// Reproduce the shader's linear R16F height lookup at the real map coasts.
import { strict as assert } from 'node:assert';
import { createRequire } from 'node:module';
import * as T from 'three';
import { MAPS } from '../src/shared/maps';
import { GRID, HALF, CELL, buildWorld } from '../src/shared/world';
import { Water, coastFloor, swellHeight } from '../src/client/render/water';

const {createCanvas} = createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{document:{createElement:()=>createCanvas(1,1)}});
const sky={sunDir:new T.Vector3(0,1,0),sun:new T.DirectionalLight(),horizon:new T.Color(),zenith:new T.Color(),lightLevel:1};
const width=GRID+1;
let samples=0, original=0, corrected=0, shallow=0, mids=0;
for(const map of MAPS){
  const w=buildWorld(map,true), water=new Water(w,sky,false,0,'high');
  const data=water.heightTex.image.data as unknown as Uint16Array;
  assert.equal(data.length,width*width);
  assert.equal(water.heightTex.magFilter,T.LinearFilter);
  assert.equal(water.heightTex.minFilter,T.LinearFilter);
  const {vertexShader:vs,fragmentShader:fs}=water.material;
  const code=(s:string)=>s.slice(s.indexOf('float coastFloor('),s.indexOf('\n}',s.indexOf('float coastFloor('))+2);
  assert.equal(code(vs),code(fs));
  assert(vs.includes('coastFloor(wp.xz)')&&fs.includes('coastFloor(vWorld.xz)'));
  assert(code(vs).includes('0.5 * '+GRID+'.0 / '+width+'.0 / extent'));
  for(const s of [vs,fs])assert.equal(s.match(/texture2D\(heightTex,/g)?.length,1);
  const clamp=(x:number)=>Math.max(0,Math.min(GRID,x));
  const read=(x:number,y:number)=>T.DataUtils.fromHalfFloat(data[clamp(y)*width+clamp(x)]);
  const sample=(u:number,v:number)=>{
    const p=u*width-.5,q=v*width-.5,i=Math.floor(p),j=Math.floor(q);
    const mix=T.MathUtils.lerp;
    return mix(mix(read(i,j),read(i+1,j),p-i),mix(read(i,j+1),read(i+1,j+1),p-i),q-j);
  };
  // Retain V56's fixed shoreline interval as the comparison benchmark,
  // independent of the wider, animated surf envelope used in the shader.
  assert.equal(fs.match(/texture2D\(normalMap,/g)?.length,6,'no extra texture taps');
  assert(fs.includes('h > -4.4 && h < 0.4') && fs.includes('shoal * 0.23, farSea'));
  const outside=(floor:number)=>floor>.4||floor< -2.2;
  let count=0,old=0,now=0,maxDelta=0;
  const eye=new T.Vector3();
  for(let j=0;j<GRID;j++)for(let i=0;i<GRID;i++){
    const a=j*width+i;
    const heights=[w.heights[a],w.heights[a+1],w.heights[a+width],w.heights[a+width+1]];
    if(Math.min(...heights)>0||Math.max(...heights)<-13)continue;
    for(let u=.05;u<1;u+=.1)for(let v=.05;v<1;v+=.1){
      const x=(i+u)*CELL-HALF,z=(j+v)*CELL-HALF,h=w.heightAt(x,z);
      if(h>0||h< -13)continue;
      const cpu=coastFloor(w.heights,x,z);
      const gpu=sample(.5+x/(CELL*width),.5+z/(CELL*width));
      maxDelta=Math.max(maxDelta,Math.abs(cpu-gpu));
      if(h> -2.2){
        count++;
        old+=+outside(sample(.5+x/(2*HALF),.5+z/(2*HALF)));
        now+=+outside(gpu);
      }
      water.update(13,eye.set(x,8,z));
      const y=water.heightAt(x,z);
      if(cpu>=-5){assert.equal(y,0);shallow++;}
      else if(cpu> -13){
        const f=T.MathUtils.smoothstep(-gpu,5,13);
        assert(Math.abs(y-swellHeight(x,z,13,.9)*f)<.006);
        mids++;
      }
    }
  }
  assert(maxDelta<.018,'CPU and half-float heights diverged: '+maxDelta);
  assert(count>10000&&now<.02*count&&now<.04*old);
  for(const v of [-HALF,-3456,0,975,HALF])for(const s of [-1,1]){
    const x=s*HALF,p=coastFloor(w.heights,x,v);
    assert(Math.abs(p-coastFloor(w.heights,x+s*.0001,v))<.002);
    assert.equal(coastFloor(w.heights,x+s*480,v),-60);
    assert.equal(coastFloor(w.heights,v,x+s*480),-60);
  }
  console.log(map.id,{count,old,now,maxDelta});
  original+=old;corrected+=now;samples+=count;
  water.dispose();
}
assert(shallow>125000&&mids>100000);
console.log({samples,original,corrected,shallow,mids});
