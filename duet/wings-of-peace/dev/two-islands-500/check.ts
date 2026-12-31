import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {RADIUS,TILE,ISLANDS,STEPS,GRID_SIDE,MAX_CHUNKS,ROUTE,DIRECT,WAY,start,advance,relief,TileWindow,tileData,PATCH_INDICES,waterPhase,WATER_BANDS} from './land';

assert.equal(2*RADIUS,500000);
assert(DIRECT>450000&&DIRECT<2*RADIUS&&ROUTE>500000);
let seams=0;
for(const [x,z] of [[-57,-6],[57,-5],[-1,-1],[0,0]]){
 const a=tileData(x,z),r=tileData(x+1,z),b=tileData(x,z+1);
 for(let q=0;q<GRID_SIDE;q++)for(const att of ['pos','color','normal'] as const){
  const begin=att==='pos'?1:0,end=att==='pos'?2:3;
  for(let v=begin;v<end;v++){
   assert.equal(a[att][(STEPS+q*GRID_SIDE)*3+v],r[att][q*GRID_SIDE*3+v]);
   assert.equal(a[att][(STEPS*GRID_SIDE+q)*3+v],b[att][q*3+v]);seams+=2;
  }
 }
}
let allocated=0,dropped=0,peak=0,peakBytes=0,samples=0;
const times:number[]=[];
const tiles=new TileWindow((a,b)=>{allocated++;return tileData(a,b);},()=>{dropped++;});
function ride(reverse:boolean, manual=false){
 const c=start(reverse),dt=manual?1/20:1/12, path:number[]=[], first=[c.x,c.z];
 const speed=manual?290:480;let frames=0,rebases=0,least=1e8,turns=0;
 for(;frames<2500/dt&&!c.finish;frames++){
  const target=WAY[reverse?WAY.length-1-c.next:c.next];
  const err=Math.atan2(target.z-c.z,target.x-c.x)-c.heading;
  const angle=Math.atan2(Math.sin(err),Math.cos(err));
  const yaw=manual&&Math.abs(angle)>.048?Math.sign(angle):0;
  if(yaw)turns++;
  advance(c,dt,{follow:!manual,pace:speed,yaw,rise:manual&&c.y<1550?1:0},reverse);
  if(!path.includes(c.next))path.push(c.next);
  assert(Number.isFinite(c.y)&&!c.limit);
  least=Math.min(least,c.y-relief(c.x,c.z));
  if(!manual){
   const t=performance.now();
   if(tiles.update(c.x,c.z)){
    times.push(performance.now()-t);rebases++;peak=Math.max(peak,tiles.active.size);
    const payload=Array.from(tiles.active.values()).reduce((s,v)=>s+v.value.pos.byteLength+v.value.color.byteLength+v.value.normal.byteLength,0);
    peakBytes=Math.max(peakBytes,payload+tiles.active.size*PATCH_INDICES.byteLength);
    assert(tiles.active.size===MAX_CHUNKS);
   }
  }
 }
 assert(c.finish&&c.distance>500000&&Math.hypot(c.x-first[0],c.z-first[1])>466720);
 assert.deepEqual(path,[1,2,3,4,5]);
 assert(least>140&&(!manual||turns>100));
 samples+=frames;
 return {reverse,manual,simulatedDuration:+(frames*dt).toFixed(3),traveled:+c.distance.toFixed(3),rebases,
  routePoints:path,turnKeyInputFrames:turns,minimumClearance:+least.toFixed(2)};
}
const routes=[ride(false),ride(true),ride(false,true)];
tiles.dispose();assert.equal(allocated,dropped);
let abs=0,rebased=0,reset=0,phaseJump=0,phaseError=0;
for(let i=0;i<32000;i++){
 const x=-249990+i*499980/31999+Math.cos(i)*.00215,z=Math.cos(i/1137)*170000;
 const u=Math.floor(x/TILE)*TILE,v=Math.floor(z/TILE)*TILE, f=Math.fround;
 abs=Math.max(abs,Math.abs(x-f(x)));
 rebased=Math.max(rebased,Math.abs(x-(u+f(x-u))),Math.abs(z-(v+f(z-v))));
 reset=Math.max(reset,Math.abs((u+f(x-u))-(u+TILE+f(x-u-TILE))));
 const a=waterPhase(u,v),b=waterPhase(u+TILE,v-TILE);
 const ref=(i:number,l:number,k:number,p:number)=>{const [m,n]=WATER_BANDS[i];return Math.sin(f(f(f(l)*f(m))+f(f(k)*f(n))+f(p)));};
 for(let j=0;j<a.length;j++){
  const before=ref(j,x-u,z-v,a[j]),after=ref(j,x-u-TILE,z-v+TILE,b[j]);
  phaseJump=Math.max(phaseJump,Math.abs(before-after));
  phaseError=Math.max(phaseError,Math.abs(before-Math.sin(x*WATER_BANDS[j][0]+z*WATER_BANDS[j][1])));
 }
}
assert(abs>.007&&rebased<.000123&&reset<.000125&&phaseJump<.00035&&phaseError<.00024);
let sea=0,site=[0,0];
for(let x=-250000;x<=250000;x+=500)for(let z=-250000;z<=250000;z+=500){
 if(x*x+z*z>RADIUS*RADIUS)continue;
 if(relief(x,z)<=0){sea++;continue;}
 const i=ISLANDS.findIndex(([a,b,rx,rz])=>Math.abs(x-a)<rx*1.38&&Math.abs(z-b)<rz*1.38);
 assert(i>=0);site[i]++;
}
assert(site.every(a=>a>45));
times.sort((a,b)=>a-b);
console.log(JSON.stringify({diameterMeters:2*RADIUS,directMeters:DIRECT,chartedMeters:ROUTE,routes,
 sampledLandByIsland:site,waterPercent:(sea/(sea+site.reduce((a,b)=>a+b,0)))*100,
 samples,peakTiles:peak,geometryArraysPerCopyBytes:peakBytes,tilesAllocatedAndRecycled:allocated,seamComponents:seams,
 worstFloat32AbsoluteCoordinateMeters:abs,worstFloat32RebasedCoordinateMeters:rebased,
 originShiftWorldDeltaMeters:reset,waterSineValueMaxShiftDelta:phaseJump,waterSineMaxGlobalDoubleDeviation:phaseError,
 renderTileUpdateCPUms:{median:times[Math.floor(times.length*.50)],p95:times[Math.floor(times.length*.95)],max:times.at(-1)},
 note:'actual viewer state and tile geometry, CPU execution; not measured phone or WebGL frame rates'
},null,2));
