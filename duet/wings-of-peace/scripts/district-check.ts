/**
 * Run with node --import tsx scripts/district-check.ts [results.json].
 * Real generated maps, the in-process room, render geometry, three density
 * profiles, independent lane sampling, decor budgets and replayable art cues.
 */
import {strict as ok} from 'node:assert';
import {createRequire}from 'node:module';
import {writeFileSync}from 'node:fs';
import {createHash}from 'node:crypto';
import * as T from 'three';
import {MAPS}from '../src/shared/maps';
import {buildWorld}from '../src/shared/world';
import {sanitizeOpts}from '../src/shared/room';
import {LocalTransport}from '../src/client/net';
import {PRESETS}from '../src/client/settings';
import {District}from '../src/client/street/district';
import {Reserve,crown,stone}from '../src/client/street/grid';
import {Environment3D}from '../src/client/render/env';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{window:globalThis,document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const report:any[]=[];
const cmp=(a:number,b:number)=>Math.abs(a-b)<.0001;
const hash=(obj:any)=>createHash('sha256').update(JSON.stringify(obj)).digest('hex');
const geometryHash=(env:Environment3D)=>{
 const h=createHash('sha256');for(const o of env.tiles){
  const m=o.obj as T.Mesh;if(!m.geometry)continue;
  for(const name of ['position','color']){const a=m.geometry.getAttribute(name)?.array;if(a)h.update(new Uint8Array(a.buffer,a.byteOffset,a.byteLength))}
 }return h.digest('hex')
};
for(const def of MAPS){
 const w=buildWorld(def,true),host=new LocalTransport(sanitizeOpts({map:def.id,mode:'combined',teamSize:3,bots:false}),'Park');
 await new Promise(r=>setTimeout(r,6));host.close();
 const room=host.room.match.w;
 const own=new Reserve(w);
 const buildings=w.buildings.length;
 const old=w.buildings.filter(b=>own.touches(b,0));
 const hit=old.map(b=>({...b}));
 const h0=hash(w.heights),r0=hash(w.roads),br0=hash(w.bridges);
 const maps={id:def.id,buildings,overlap:hit.length,examples:hit.slice(0,2),samples:0,stages:0,stress:0,eligible:0,skipped:0,relocated:0,compact:0,removedTrees:0,treesReset:0,tiers:[] as any[]};
 const low={preset:'low' as const,...PRESETS.low};
 const env=new Environment3D(w,low,false,room),d=env.district;
 const {reserve,blocks}=d;ok(blocks&&reserve);
 ok.equal(h0,hash(w.heights));ok.equal(br0,hash(w.bridges));ok.equal(r0,hash(w.roads));
 ok.equal(w.buildings.length,buildings);ok.equal(hash(w.buildings),hash(room.buildings));ok.equal(hash(w.rocks),hash(room.rocks));
 const stats=reserve.report;
 Object.assign(maps,{relocated:stats.relocated,compact:stats.compact,skipped:stats.skippedLots.length,removedTrees:stats.trees,treesReset:stats.resetTrees});
 for(const b of w.buildings)ok(!reserve.touches(b,.77),'road/lot '+def.id);
 for(let i=0;i<w.trees.length;i+=6){
  const a=w.trees;ok(!reserve.paved(a[i],a[i+2],crown(a[i+3],a[i+4])),'tree');
  ok(Math.abs(w.heightAt(a[i],a[i+2])-a[i+1])<.011);
 }
 for(let i=0;i<w.rocks.length;i+=5){
  const a=w.rocks;ok(!reserve.paved(a[i],a[i+2],stone(a[i+3])),'rock');
 }
 // A second check against actual collision volumes, without the reserve.
 for(const road of w.roads)for(let i=1;i<road.pts.length;i++){
  const [a,b]=road.pts[i-1],[x,z]=road.pts[i],dx=x-a,dz=z-b,len=Math.hypot(dx,dz);if(!len)continue;
  const steps=Math.ceil(len/3);
  for(let n=0;n<=steps;n++)for(const off of [0,-.25,.25,-.495,.495]){
   const X=a+dx*n/steps+dz*road.width*off/len,Z=b+dz*n/steps-dx*road.width*off/len,y=w.groundAt(X,Z);
   ok(w.circleClear(X,y+.03,Z,.35)&&room.circleClear(X,y+.03,Z,.35),'occupied lane '+[def.id,X,Z]);
   maps.samples++;
  }
 }
 const perspective=new T.PerspectiveCamera(60,16/9,.15,5000);
 // Lots the physics collapse handles (collapse.ts DESTRUCTIBLE, district.ts PHYSICS_COLLAPSE) break up there and never
 // pass through the staged block phases below. In V165 that is every lot with spans, so the staged checks only run if
 // the physics collapse is switched off again.
 const eligible=w.buildings.filter(b=>blocks.eligible(b)&&!(d as any).collapse?.eligible(b));
 if(!(d as any).collapse)ok(eligible.length>10);
 maps.eligible=eligible.length;
 const types=new Set<string>(),before=geometryHash(env);
 for(const b of eligible){
  if(types.has(b.type))continue;types.add(b.type);
  const i=w.buildings.indexOf(b),peer=room.buildings[i],height=b.h;
  const cam=perspective;cam.position.set(b.x+13,b.y+6,b.z+18);
  const hh=b.y+Math.min(height*.45,4);
  const cue=()=>blocks.cue(b.x,hh,b.z);
  const step=(dt:number)=>{d.traffic.update(dt,cam.position,[]);blocks.update(dt,cam)};
  ok.equal(blocks.phase(b),0);
  cue();cue();step(.12);ok.equal(blocks.phase(b),0,'wait for decor');
  step(.14);ok.equal(blocks.phase(b),1);ok.equal(peer.h,b.h);ok(b.h<=height);
  ok(d.traffic.present.every(a=>Math.hypot(a.x-b.x,a.z-b.z)>Math.hypot(b.w,b.d)/2+23));
  step(.3);cue();cue();step(.27);ok.equal(blocks.phase(b),1,'first state readable');
  const worn=b.h;step(.20);ok.equal(blocks.phase(b),1);ok.equal(peer.h,b.h);ok(b.h<worn,'transition missing');
  const middle=b.h;step(.30);ok(b.h<middle);ok.equal(blocks.phase(b),2);ok.equal(peer.h,b.h);ok(b.h<height);
  const base=w.heightAt(b.x,b.z);
  for(const u of [w,room]){
   ok(u.pointInBuilding(b.x,base+.65,b.z),'low marker absent');
   ok.equal(u.pointInBuilding(b.x,b.y+b.h+1,b.z),null,'invisible tall lot');
  }
  ok(d.traffic.present.every(a=>Math.hypot(a.x-b.x,a.z-b.z)>Math.hypot(b.w,b.d)/2+23));
  cue();step(.31);ok.equal(blocks.phase(b),2);
  d.reset();ok.equal(b.h,height);ok.equal(peer.h,height);ok.equal(blocks.phase(b),0);maps.stages++;
 }
 ok.equal(geometryHash(env),before,'reset restores all geometry');
 // Force the instancing buffer to grow twice, then transition all eligible
 // prefabs in parallel. This is an offline stress test, not a gameplay input.
 const crowd=(arr:typeof eligible)=>{for(const b of arr)blocks.cue(b.x,b.y+Math.min(b.h/2,3),b.z)};
 const verifyPool=()=>d.group.traverse(o=>{
  if(o instanceof T.InstancedMesh)ok(o.count<=o.instanceMatrix.count,'overfilled '+o.name);
 });
 for(const batch of [eligible.slice(0,9),eligible.slice(9,31),eligible.slice(31)]){
  crowd(batch);blocks.update(.28,perspective);verifyPool();
 }
 for(const b of eligible)ok.equal(blocks.phase(b),1,'missing worn '+b.type+' '+b.x+','+b.z);
 blocks.update(.31,perspective);crowd(eligible);blocks.update(.51,perspective);verifyPool();
 blocks.update(.51,perspective);verifyPool();
 for(const b of eligible){
  ok.equal(blocks.phase(b),2,'missing plinth '+b.type+' '+b.x+','+b.z);
  ok.equal(room.buildings[w.buildings.indexOf(b)].h,b.h);maps.stress++;
 }
 d.reset();
 ok.equal(geometryHash(env),before,'stress reset');
 ok.equal(hash(w.buildings),hash(room.buildings));

 for(const tier of ['low','medium','high'] as const){
  const district=tier==='low'?d:new District(buildWorld(def,true),{preset:tier,...PRESETS[tier]},buildWorld(def,false));
  const tr=district.traffic,paths=tr.routes;
  const cars=paths.trails.filter(t=>!t.walk),peds=paths.trails.filter(t=>t.walk);
  ok(cars.length>4&&peds.length>5,'no routes');
  for(const p of paths.lamps)ok(!district.reserve.paved(p.x,p.z,.7),'lamp');
  for(const p of paths.bays)ok(!district.reserve.paved(p.x,p.z,3),'bay');
  const limits=tr.limits;
  const counts={tier,paths:cars.length,footpaths:peds.length,bays:paths.bays.length,lamps:paths.lamps.length,
   draws:0,tris:0,observations:0,cars:0,walkers:0,parked:0,frames:0,meanStepMs:0};
  let elapsed=0;
  for(let j=0;j<10;j++){
   const track=cars[Math.floor(j*(cars.length-1)/10)];
   const camera=new T.Vector3(track.cx,9+w.heightAt(track.cx,track.cz),track.cz);
   for(let k=0;k<45;k++){
    const t=performance.now();tr.update(.19,camera,[]);elapsed+=performance.now()-t;
    const actors=tr.present,nd=actors.filter(p=>p.kind==='car').length,nw=actors.filter(p=>p.kind==='walker').length,np=actors.length-nd-nw;
    ok(nd<=limits.cars&&nw<=limits.people&&np<=limits.parked);
    counts.frames++;counts.observations+=actors.length;counts.cars=Math.max(counts.cars,nd);counts.walkers=Math.max(counts.walkers,nw);counts.parked=Math.max(counts.parked,np);
    let draws=0,tris=0;for(const {node}of tr.pools)if(node.visible){
     ok(node.count<=node.instanceMatrix.count);draws++;tris+=(node.geometry.index?.count??node.geometry.getAttribute('position').count)*node.count/3;
    }
    counts.draws=Math.max(counts.draws,draws);counts.tris=Math.max(counts.tris,tris);
    for(const [idx,p]of actors.entries()){
     ok(Number.isFinite(p.x+p.z+p.alpha+p.y)&&p.y>0);
     ok(!w.pointInBuilding(p.x,p.y+.7,p.z),'actor through building');
     if(p.kind==='car'){ok(reserve.paved(p.x,p.z,-1.3),'off lane');ok(Math.abs(p.y-w.heightAt(p.x,p.z)-.125)<.005)}
     else ok(!reserve.paved(p.x,p.z,.4),'decor in road');
     for(let i=0;i<idx;i++){const o=actors[i];ok(Math.hypot(o.x-p.x,o.z-p.z)>p.r+o.r,'intersecting scene pieces')}
    }
   }
  }
  const person=tr.present.find(a=>a.kind==='walker');
  if(person){
   const guard={x:person.x,z:person.z,r:5};
   const cam=new T.Vector3(guard.x,person.y+2,guard.z);
   tr.update(.01,cam,[guard]);
   ok(tr.present.every(a=>Math.hypot(guard.x-a.x,guard.z-a.z)>=(a.kind==='walker'?24:15)),'crowd did not clear');
  }
  ok(counts.walkers&&counts.cars);counts.meanStepMs=+(elapsed/counts.frames).toFixed(4);
  tr.update(.25,new T.Vector3(0,3200,0),[]);ok(!tr.present.length);ok(tr.pools.every(b=>!b.node.visible));
  maps.tiers.push(counts);if(district!==d)district.dispose();
 }
 const net=buildWorld(def,true),initial=hash([net.buildings,net.rocks]);
 const inert=new District(net,low);
 // online districts now carry blocks too, for the picture only (district.ts); the collision hash below still has to hold
 ok(!inert.traffic.routes.trails.length);ok.equal(initial,hash([net.buildings,net.rocks]),'external collision must not change');
 inert.dispose();env.dispose();
 report.push(maps);console.log(JSON.stringify({id:def.id,checked:maps.samples,types:maps.stages,eligible:maps.eligible,moved:[maps.relocated,maps.compact],tiers:maps.tiers.map(t=>[t.cars,t.walkers,t.parked,t.draws,t.tris,t.meanStepMs])}));
}
if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(report,null,2));
