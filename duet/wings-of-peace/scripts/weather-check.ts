import {strict as A} from 'node:assert';
import {createRequire} from 'node:module';
import * as T from 'three';
import { MAPS } from '../src/shared/maps';
import { buildWorld } from '../src/shared/world';
import { visualWeatherSeed, weatherAt } from '../src/client/render/weather';
import { Water, swellHeight } from '../src/client/render/water';
import { WeatherRain } from '../src/client/render/weatherRain';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{document:{createElement:()=>createCanvas(1,1)}});
let sampled=0,schedules=0,cases=0;
for (const map of MAPS) {
  const keys=['dot-x','dot-z','dot-zzz'].map(r=>r+'|'+map.id);
  for (const key of keys) {
    const s=visualWeatherSeed(key);
    A.deepEqual(weatherAt(key,0,map.env),{phase:'map',rain:map.env.rain,cloud:map.env.cloudCover,dim:0,fog:1,chop:.9+map.env.rain*.37});
    A.deepEqual(weatherAt(key,NaN,map.env),weatherAt(key,-3,map.env));
    const phases=new Set<string>();
    let prev=weatherAt(s,0,map.env);
    for(let n=1;n<1440;n++){
      const t=n/4,w=weatherAt(s,t,map.env);
      A.deepEqual(w,weatherAt(key,t,map.env),'late join clock cannot start another weather cycle');
      A(w.rain>=0&&w.rain<=1&&w.fog>=.8&&w.fog<=2&&w.chop>=.6&&w.chop<=1.9);
      A(Math.abs(w.rain-prev.rain)<.052&&Math.abs(w.chop-prev.chop)<.093,'smooth settled and transitioning weather');
      phases.add(w.phase);sampled++;prev=w;
    }
    A.equal(phases.size,4);schedules++;
  }
  const s=visualWeatherSeed(keys[0]);
  const quiet=Array.from({length:200},(_,i)=>weatherAt(s,i+20,map.env)).find(w=>w.phase==='clear'&&w.rain===0)!;
  const storm=Array.from({length:200},(_,i)=>weatherAt(s,i+20,map.env)).find(w=>w.phase==='squall'&&w.rain===.92)!;
  A(storm.chop>quiet.chop*2.4&&storm.fog>quiet.fog*2.3&&storm.cloud>quiet.cloud*3);
  const x=-3881,z=-4487,t=13;
  const sky={horizon:new T.Color(0xa8b8c9),zenith:new T.Color(0x8095ad),sun:new T.DirectionalLight(),sunDir:new T.Vector3(0,1,0),lightLevel:1};
  const water=new Water(buildWorld(map,true),sky,false,map.env.rain,'high');
  water.update(t,new T.Vector3(x,9,z));
  water.setWeather(quiet,sky);
  const a=water.heightAt(x,z);
  A.equal(a,swellHeight(x,z,t,quiet.chop));
  water.setWeather(storm,sky);
  A.equal(water.material.uniforms.rain.value,.92);
  A.equal(water.material.uniforms.oceanChop.value,storm.chop);
  const b=water.heightAt(x,z);
  A.equal(b,swellHeight(x,z,t,storm.chop));
  A(Math.abs(b)>Math.abs(a)*2.4);
  water.dispose();cases++;
}
const scene=new T.Scene(),cam=new T.PerspectiveCamera();
const rain=new WeatherRain(scene,90);
rain.update(.016,cam,0,0);
const art=scene.children[0] as T.LineSegments;
A(!art.visible);
cam.position.set(44,32,-57);
rain.update(.016,cam,.92,1.24);
A(art.visible&&art.geometry.drawRange.count>120&&art.geometry.drawRange.count<=180);
A((art.geometry.attributes.position.array as Float32Array).every(Number.isFinite));
rain.update(.016,cam,0,0);A(!art.visible);
rain.dispose();A.equal(scene.children.length,0);
console.log({datedSamples:sampled,schedules,distinctWaterMaps:cases,rain:'bounded points, clears and disposes'});
