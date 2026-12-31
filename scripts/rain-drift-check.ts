// A changing forecast may change a streak's velocity, never its entire previous path.
// Exercise the same schedule key as the practice scene without requiring WebGL.
import assert from 'node:assert/strict';
import * as T from 'three';
import {weatherAt,visualWeatherSeed} from '../src/client/render/weather';
import {WeatherRain} from '../src/client/render/weatherRain';
import {MAPS} from '../src/shared/maps';

const wrapDelta=(d:number,span:number)=>d-Math.round(d/span)*span;
let tracked=0,rising=0,leaps=0,steps=0,squalls=0,popped=0,paused=0,peak=0;
const systems=['practice-isles','mist-strait','snow-strait','pacific'];
for (const [i,name] of systems.entries()) {
  const scene=new T.Scene(), camera=new T.PerspectiveCamera();
  const climate=MAPS.find(m=>m.id===name)?.env??{cloudCover:.31,rain:0,fogDensity:.0001};
  const hz=[30,60,120,60][i], budget=[57,112,184,112][i];
  const seed=visualWeatherSeed(name+'|practice');
  let effects:WeatherRain|undefined;
  const heads=new Float64Array(budget*3);
  let old=0;
  for(let frame=0;frame<300*hz;frame++){
    const t=frame/hz,w=weatherAt(seed,t,climate);
    if(!effects&&w.rain>.12)effects=new WeatherRain(scene,budget);
    if(!effects)continue;
    const art=scene.children[0] as T.LineSegments;
    // Also cross eight-unit snap boundaries in both directions.
    camera.position.set(Math.sin(.72*t)*65, 76+Math.cos(.63*t)*39,3*t);
    effects.update(1/hz,camera,w.rain,Math.max(0,w.chop-.64));
    steps++;
    if(!art.visible){old=0;continue;}
    if(w.phase==='squall')squalls++;
    const coords=art.geometry.getAttribute('position').array;
    const n=art.geometry.drawRange.count/2;
    assert(n<=budget&&n>0);
    assert.equal(art.layers.mask,1<<2);
    for(let k=0;k<n;k++){
      const j=6*k,h=k*3, x=coords[j]+art.position.x,y=coords[j+1]+art.position.y,z=coords[j+2]+art.position.z;
      if(k<old){
        const dy=wrapDelta(y-heads[h+1],43)*hz;
        const dx=wrapDelta(x-heads[h],72)*hz;
        peak=Math.max(peak,Math.abs(dy));tracked++;
        if(dy>=0)rising++;
        if(dy < -56.7 || dy> -27 || !Number.isFinite(dy))leaps++;
        if(dx<=0 || dx>12 || Math.abs(wrapDelta(z-heads[h+2],72))>.001)popped++;
      }
      heads[h]=x;heads[h+1]=y;heads[h+2]=z;
    }
    old=n;
  }
  assert(effects);
  // A paused render must not move old streak heads when weather updates.
  effects.update(7199.9,camera,.8,.85);
  const a=scene.children[0] as T.LineSegments;
  const raw=a.geometry.getAttribute('position').array;
  const before=raw.slice(),count=a.geometry.drawRange.count/2;
  effects.update(0,camera,.9,1.2);
  for(let i=0;i<count;i++)for(let j=0;j<3;j++)if(before[i*6+j]!==raw[i*6+j])paused++;
  effects.update(.05,camera,0,0);assert(!a.visible);
  effects.dispose();assert.equal(scene.children.length,0);
}
console.log({systems,steps,squalls,tracked,rising,leaps,popped,paused,peak:+peak.toFixed(2)});
assert(tracked>1000000 && squalls>0);
assert.equal(rising,0,'streaks changed direction while a front cleared');
assert.equal(leaps,0,'vertical speed exceeds the authored visual envelope');
assert.equal(popped,0,'sideways jumps or backwards streaks');
assert.equal(paused,0,'an update without elapsed time moved a streak');
