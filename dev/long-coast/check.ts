import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {RADIUS,TILE,ISLANDS,STEPS,GRID_SIDE,RINGS,MAX_CHUNKS,ROUTE,DIRECT,WAY,start,advance,relief,TileWindow,tileData,PATCH_INDICES} from './land';

assert(2*RADIUS>100000 && DIRECT>100000 && ROUTE>DIRECT);
const fixtures=[[-1,-1],[0,0],[15,-3],[-16,2]];
let seams=0;
for(const [x,z] of fixtures){
  const A=tileData(x,z),R=tileData(x+1,z),B=tileData(x,z+1);
  for(let q=0;q<GRID_SIDE;q++){
    for(const att of ['pos','color','normal'] as const){
      const c=att==='pos'?1:0,end=att==='pos'?2:3;
      for(let ii=c;ii<end;ii++){
        assert.equal(A[att][(STEPS+q*GRID_SIDE)*3+ii],R[att][(q*GRID_SIDE)*3+ii]);
        assert.equal(A[att][(STEPS*GRID_SIDE+q)*3+ii],B[att][q*3+ii]);
        seams+=2;
      }
    }
  }
}
const bench:number[]=[];let frames=0, rebases=0, maxChunks=0, maxBytes=0, loaded=0, disposed=0;
const arr=new TileWindow((i,j)=>{loaded++;return tileData(i,j);},()=>{disposed++;});
const testRoute=(back:boolean,dt:number)=>{
  const s=start(back),startAt={x:s.x,z:s.z},route:number[]=[];let changes=0,skip=0,least=Infinity;
  while(!s.finish&&skip<360/dt){
    advance(s,dt,{pace:480,follow:true,yaw:0,rise:0},back);
    assert(Number.isFinite(s.y)&&!s.limit);least=Math.min(least,s.y-relief(s.x,s.z));
    const t=performance.now();
    if(arr.update(s.x,s.z)){bench.push(performance.now()-t);rebases++;changes++;
      assert(arr.active.size===MAX_CHUNKS);
      maxChunks=Math.max(maxChunks,arr.active.size);
      const vertices=Array.from(arr.active.values()).reduce((sz,{value:v})=>sz+v.pos.byteLength+v.normal.byteLength+v.color.byteLength,0);
      maxBytes=Math.max(maxBytes,vertices+arr.active.size*PATCH_INDICES.byteLength);
    }
    if(!route.includes(s.next))route.push(s.next);
    frames++;skip++;
  }
  assert.deepEqual(route,[1,2,3,4]);
  assert(s.finish&&s.distance>100000&&changes>26);
  assert(Math.hypot(startAt.x-s.x,startAt.z-s.z)>117940&&least>140);
  return {back,km:+(s.distance/1000).toFixed(3),seconds:+(skip*dt).toFixed(2),rebases:changes,minimumHeightClearance:+least.toFixed(2)};
};
const results=[testRoute(false,1/12),testRoute(true,1/16)];
 const manual=start();let manualSeconds=0,turnFrames=0,climbFrames=0;
 while(!manual.finish&&manualSeconds<520){
  const p=WAY[manual.next],error=Math.atan2(p.z-manual.z,p.x-manual.x)-manual.heading;
  const signed=Math.atan2(Math.sin(error),Math.cos(error));
  const yaw=Math.abs(signed)<.048?0:Math.sign(signed);const rise=manual.y<1580?1:0;
  turnFrames+=Number(!!yaw);climbFrames+=rise;
  advance(manual,1/30,{follow:false,pace:290,yaw,rise});manualSeconds+=1/30;
 }
 assert(manual.finish&&manual.distance>100000&&turnFrames>10&&climbFrames>10);
arr.dispose();assert.equal(loaded,disposed);
let absolute=0,rebased=0,continuity=0;
for(let i=0;i<25000;i++){
  const x=-65_200+i*130400/24999 + Math.sin(i)*.000129,k=Math.floor(x/TILE)*TILE;
  absolute=Math.max(absolute,Math.abs(x-Math.fround(x)));
  const a=Math.fround(x-k)+k,b=Math.fround(x-(k+TILE))+k+TILE;
  rebased=Math.max(rebased,Math.abs(x-a));continuity=Math.max(continuity,Math.abs(a-b));
}
assert(rebased<.000123&&continuity<=.000248&&absolute>rebased*8);
let waters=0,lands=0;
const count= new Array(ISLANDS.length).fill(0);
for(let i=-RADIUS;i<=RADIUS;i+=300)for(let j=-RADIUS;j<=RADIUS;j+=300){
 if(i*i+j*j>RADIUS*RADIUS)continue;
 if(relief(i,j)<=0){waters++;continue;}
 lands++;
 const site=ISLANDS.findIndex(([x,z,rx,rz])=>Math.abs(i-x)<=rx*1.28&&Math.abs(j-z)<=rz*1.28);
 assert(site>=0);count[site]++;
}
assert(waters/(waters+lands)>.992&&count.every(n=>n>30));
// Both the route and the Manual controls can change heading and altitude
// continuously across boundaries; this never changes the four main maps.
const m=start(),first={...m};
for(let i=0;i<95;i++)advance(m,1/30,{pace:175,follow:false,yaw:.22,rise:.9});
assert(m.distance>200&&m.y>first.y+700&&Math.abs(m.heading-first.heading)>.35);
const lim={...m,x:RADIUS-100,z:0,heading:0};
for(let i=0;i<30;i++)advance(lim,1/30,{pace:380,follow:false,yaw:0,rise:0});
assert(lim.limit&&Math.hypot(lim.x,lim.z)<=RADIUS-85+.00001);
bench.sort((a,b)=>a-b);
console.log(JSON.stringify({diameter:2*RADIUS,direct:DIRECT,route:ROUTE,waterPercent:100*waters/(waters+lands),
 tilesPerWindow:MAX_CHUNKS,observedMaxChunks:maxChunks,tilesLoadedAndDisposed:loaded,cpuGpuPositionNormalColorAndIndexBytesPerCopy:maxBytes,
 routeFrameSamples:frames, tileRebases:rebases,results,tileSeamCoordinatesTested:seams,planetAbsoluteFloat32Meters:absolute,
 manualCruiseWithSimulatedKeyboard:{seconds:+manualSeconds.toFixed(2),distance:+manual.distance.toFixed(2),turnFrames,climbFrames},
 rebasedFloat32Meters:rebased, originShiftDifferenceMeters:continuity,
 warmingAndGenerationWallMs:{median:bench[Math.floor(bench.length*.5)],p95:bench[Math.floor(bench.length*.95)],maximum:bench.at(-1)},
 observer:'Node CPU on test computer; no device GPU frame-rate measurement'
},null,2));
