/** Flight boundaries, independent of rendering. Tests game clocks and
 * player lifecycle in real LocalTransport rooms plus shared movement steps. */
import {strict as assert} from 'node:assert';
import {AIRCRAFT} from '../src/shared/vehicles';
import {MAPS} from '../src/shared/maps';
import {LocalTransport}from '../src/client/net';
import {Match}from '../src/shared/match';
import {sanitizeOpts}from '../src/shared/room';
import {newInput,newState,stepAir,seaFootprint,gearHeight}from '../src/shared/physics';
import {Euler}from 'three';
import {F}from '../src/shared/protocol';
const data:Record<string,string>={};
Object.assign(globalThis,{document:{documentElement:{dataset:{}}},window:globalThis,localStorage:{getItem:(k:string)=>data[k]??null,setItem:(k:string,v:string)=>{data[k]=v}},__matchSeed:77142});
const checks={planes:AIRCRAFT.length,atRest:0,landing:0,water:0,spawn:0,respawn:0,stale:0,shared:0,missed:0};
const maps:any[]=[];
for(const map of MAPS){
 const opts=sanitizeOpts({map:map.id,mode:'air',bots:false,teamSize:2});
 const t=new LocalTransport(opts,'Boundary test');
 await new Promise(r=>setTimeout(r,9));t.close();
 const m=t.room.match,w=m.w,p=m.players.get(t.pid)!;
 assert.equal(w.def.id,map.id);assert.equal(m.state,'playing');
 let wet:[number,number]|undefined;
 for(let z=-4370;!wet&&z<=4370;z+=250)for(let x=-4215;x<=4215;x+=250)if(w.groundAt(x,z)<-40){wet=[x,z];break}
 assert(wet);const [x,z]=wet;
 const bare=new Match(opts,()=>{},w);assert(!bare.localArcade);
 const bp=bare.addPlayer(81,'Observer',false);bare.state='playing';
 const packet=(y:number,flags=0)=>({t:'st',d:[x,y,z,0,0,0,1,0,0,0,0,0,0,0,0,0,0,flags],trig:0,ws:0});
 for(const def of AIRCRAFT){
  for(const f of w.airfields){
   const park=newState(def,f.x,f.y+gearHeight(def),f.z,f.heading);
   park.onGround=true;
   for(let j=0;j<16;j++)stepAir(park,newInput(),def,1/60,w);
   assert(!park.crashed&&park.onGround);assert(Math.abs(park.y-f.y-gearHeight(def))<.02);
   checks.atRest++;
   const s=newState(def,f.x,f.y+gearHeight(def)-.008,f.z,f.heading);
   s.speed=70;s.gear=true;stepAir(s,newInput(),def,1/90,w);
   assert(s.onGround&&!s.crashed);checks.landing++;
  }
  for(const pitch of [.23,.83,1.45])for(const delta of [1/144,1/30,.16,.39])for(const side of [0,1.04]){
   const s=newState(def,x,19,z,0);s.speed=220;s.gear=false;s.q.setFromEuler(new Euler(pitch,0,side,'YXZ'));
   const inp=newInput();inp.throttle=.43;
   for(let i=0;i<125&&!s.crashed;i++){
    stepAir(s,inp,def,delta,w);
    assert(s.y>=0,'seabed flight '+map.id+' '+def.id);
    assert(!s.onGround);
   }
   if(!s.crashed)checks.missed++;
   assert(s.crashed,'contact not recorded '+[map.id,def.id,pitch,delta,side].join(':'));
   assert(Math.abs(s.y-seaFootprint(def,s.q))<.001);
   const pos=[s.x,s.y,s.z];
   stepAir(s,inp,def,.33,w);
   assert.deepEqual([s.x,s.y,s.z],pos);checks.water++;
  }
  t.send({t:'spawn',vid:def.id,at:'air',loadout:0});
  const a=p.ent!;assert(a.alive&&a.s.y>0&&!a.s.onGround);checks.spawn++;
  const count=p.deaths;
  // An old client supplies an invalid below-water state with no crash
  // bit, then repeats it before the next snapshot arrives.
  t.send(packet(-13,F.ground));t.send(packet(-15));
  assert(!a.alive&&a.s.y>=0&&a.s.crashed&&!a.s.onGround);assert.equal(p.deaths,count+1);checks.stale++;
  m.t+=5.25;
  t.send({t:'spawn',vid:def.id,at:'airfield',loadout:0});
  const b=p.ent!;assert(b&&b.id!==a.id&&b.alive&&b.s.onGround&&!b.s.crashed);assert(b.s.y>0);checks.respawn++;m.despawn(b);
  const be=bare.spawnPlayer(bp,def.id,0,'air')!;
  assert(be?.alive);bare.applyState(bp,packet(-.5,0));assert(!be.alive&&be.s.y>=0);bare.t+=5.25;checks.shared++;
 }
 maps.push({id:map.id,airfields:w.airfields.length,wet,bed:w.heightAt(x,z)});
}
console.log(JSON.stringify({checks,maps},null,2));
