import {strict as assert} from 'node:assert';
import {createRequire} from 'node:module';
import {createModel,disposeModel} from '../src/client/render/models';
import {PracticeTailPaint} from '../src/client/render/practiceTailPaint';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const keep=createModel('kestrel','factory',true,false);
const before=keep.glowMats.map(g=>[g.emissive.toArray(),g.emissiveIntensity]);
const curves:number[][]=[];
for(const hz of [30,60,120]){
  const m=createModel('kestrel','factory',true,false),fx=new PracticeTailPaint();
  assert(m.glowMats.length && m.flames.length);
  const geom=m.root.children.length, g=m.glowMats[0];
  m.anim.abT=1;
  const tick=(power:number)=>fx.frame('kestrel',m,power,1/hz,true);
  const sample:number[]=[];
  for(let i=0;i<hz*2;i++){
    tick(1);if((i+1)%(hz/2)===0)sample.push(g.emissiveIntensity);
  }
  const bright=g.emissiveIntensity,amber=g.emissive.g;
  assert(bright>2&&bright<2.25);
  for(let i=0;i<hz*4;i++){
    tick(0);if((i+1)%(hz/2)===0)sample.push(g.emissiveIntensity);
    if(i===hz/2-1){assert(g.emissiveIntensity>0.3 && g.emissiveIntensity<bright);assert(g.emissive.g<amber);}
  }
  assert.equal(g.emissiveIntensity,0);assert.equal(m.root.children.length,geom);
  for(let i=0;i<hz;i++)tick(1);
  fx.frame('kestrel',m,1,1/hz,false);
  assert.equal(g.emissiveIntensity,0);assert(m.flames.every(f=>!f.visible));
  tick(0);assert.equal(g.emissiveIntensity,0);
  fx.frame('kestrel',m,Number.NaN,Number.POSITIVE_INFINITY,true);assert.equal(g.emissiveIntensity,0);
  const cold=g.emissiveIntensity;fx.frame('kestrel',m,1,.75,true);assert(g.emissiveIntensity>cold&&g.emissiveIntensity<.5);
  const held=g.emissiveIntensity;fx.frame('other',m,0,1,false);assert.equal(g.emissiveIntensity,held);
  assert.deepEqual(before,keep.glowMats.map(x=>[x.emissive.toArray(),x.emissiveIntensity]));
  curves.push(sample);disposeModel(m);
}
curves.forEach(row=>row.forEach((n,i)=>assert(Math.abs(n-curves[0][i])<1e-10)));
console.log('Real Kestrel liner material, 30/60/120Hz matched',curves[0].map(n=>+n.toFixed(3)));
disposeModel(keep);
