import {strict as assert} from 'node:assert';
import {TideAirState,gates,opening,craftTune,rallyUrl,RALLY_HASH,type Flyer} from '../src/client/tideAirState';
assert(rallyUrl(RALLY_HASH,''));assert(!rallyUrl(RALLY_HASH,'?room=ABC12'));assert(!rallyUrl('#flight-practice',''));
const readings:number[]=[];
for(const id of Object.keys(craftTune) as Flyer[]){
 const t=new TideAirState();t.pick(id);t.retry();for(let i=0;i<60;i++)t.tick(1/60,0,true);readings.push(t.speed);
 for(const hz of [30,60,120]){
  const t=new TideAirState();t.pick(id);t.retry();
  for(let f=0;f<hz*130&&t.phase==='racing';f++){
   const dx=gates[t.gate].x-t.x;const steer=Math.abs(dx)>2.7?Math.sign(dx):0;
   t.tick(1/hz,steer,true);
   if(f===10){const pos=JSON.stringify(t);t.pause();t.tick(1,1,true);t.resume();assert.equal(JSON.stringify(t),pos);}
  }
  assert.equal(t.phase,'finish');assert.equal(t.splits.length,6);assert.equal(t.misses,0);assert(t.splits.every((v,i,a)=>i===0||v>a[i-1]));
  const time=t.elapsed;t.tick(1,1,true);assert.equal(t.elapsed,time);t.retry();assert.equal(t.splits.length,0);assert.equal(t.elapsed,0);console.log(id,hz,'Hz',time.toFixed(3),'s');
 }
}
assert(readings[0]-readings[1]>.25);const a=new TideAirState();a.retry();for(let i=0;i<1200;i++)a.tick(1/60,0,false);assert.equal(a.gate,1);assert(a.misses>0);assert.equal(a.phase,'racing');
assert(gates.some(g=>Math.abs(g.x)>opening));console.log('Distinct normalized 1s throttle and miss/retry verified',readings);
