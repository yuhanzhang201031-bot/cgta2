import {strict as assert} from 'node:assert';
import {practiceAircraft} from '../src/client/flightRoster';
import {exhaustProfiles,exhaustFor} from '../src/client/render/exhaustProfiles';
import {createCanvas} from '@napi-rs/canvas';
import {createModel,disposeModel} from '../src/client/render/models';
import {animateAir} from '../src/client/render/airanim';
Object.assign(globalThis,{document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
// Hand-tuned lines must all belong to real aircraft; the restored airframes may use the shared fallbacks.
assert(Object.keys(exhaustProfiles).every(id=>practiceAircraft.some(d=>d.id===id)));
let exits=0,withBoost=0;
for(const d of practiceAircraft){
  const p=exhaustFor(d.id),m=createModel(d.id,'factory',true,false);
  assert.equal(!m.flames.length,p.reach===0,d.id);
  exits+=m.flames.length;
  if(p.boost)withBoost++;
  for(let i=0;i<30;i++) animateAir(m,{cp:0,cy:0,cr:0,engineOn:true,ab:false,thr:0,speed:0,gear:true,ground:true,brk:true,stall:50,t:i/60},1/60);
  for(const f of m.flameMats){
    assert(f.uniforms.uThr.value>0,d.id+' cold at live idle');
    assert.equal(f.uniforms.uRingFront.value,0);
  }
  for(const nozzle of m.flames)assert.equal(nozzle.visible,!['a10','f117'].includes(d.id),d.id+' idle plume');
  const step=(ab:boolean,fast:boolean,n:number)=>{
    for(let i=0;i<n;i++) animateAir(m,{cp:0,cy:0,cr:0,ab,thr:1,speed:(d.abSpeed??d.maxSpeed)*(fast?1:.3),gear:false,ground:false,haze:true,stall:50,t:i/60},1/60);
  };
  step(false,false,60); assert.equal(m.anim.abT,0);
  step(true,false,6);if(p.boost)assert(m.anim.abT>0 && m.anim.abT<1 && m.flameMats[0].uniforms.uFlash.value>0);
  step(true,false,Math.ceil(60*Math.max(1.2,p.ignition)));assert.equal(m.anim.abT,Number(p.boost),d.id);
  for(const anchor of m.flames){
    const sprite=anchor.children[0] as any;
    assert(sprite.visible && sprite.material===m.flameMats[0],d.id+' missing material');
    assert(sprite.geometry.attributes.aSeed.count===sprite.geometry.attributes.position.count);
    assert.equal(anchor.visible,!['a10','f117'].includes(d.id),d.id+' visibility');
  }
  assert(!m.root.getObjectByName('exhaust'),d.id+' duplicate cone');
  if(d.id==='av8b') assert.equal(m.hazes.filter(h=>h.visible).length,4);
  if(d.id==='a10') assert(Math.abs(m.flames[0].position.z+5.17)<.001);
  if(d.id==='f117') assert(m.hazes[0].children[0].scale.y<.1);
  const dryOrWet=m.flames[0]?.scale.z;
  step(true,true,60);
  if(p.boost)assert(m.flames[0].scale.z>dryOrWet,d.id);
  else if(m.flames.length)assert.equal(m.flames[0].scale.z,dryOrWet);
  for(const f of m.flameMats){
    assert.equal(f.uniforms.uFast.value,1);
    assert.equal(f.uniforms.uLook.value.z,p.cells);
    assert.equal(f.uniforms.uRingFront.value,p.boost?1:0);
  }
  step(false,true,45);assert.equal(m.anim.abT,0);
  for(const f of m.flameMats)assert.equal(f.uniforms.uRingFront.value,0);
  disposeModel(m);
}
console.log({planes:practiceAircraft.length,exits,withBoost});
