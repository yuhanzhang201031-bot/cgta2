/** Verifies the generic arrival schedule, not any NPC attack or equipment logic. */
import {strict as A} from 'node:assert';
import {LocalTransport} from '../src/client/net';
import {Room,sanitizeOpts} from '../src/shared/room';
import {TICK_HZ} from '../src/shared/match';
import {openingPreset} from '../src/shared/encounterOpening';
const forbidden=()=>{throw Error('unexpected external transport');};
Object.assign(globalThis,{window:{setInterval},fetch:forbidden,WebSocket:class{constructor(){forbidden();}},__matchSeed:138});
const dt=1/TICK_HZ;
const cases:{mode:string;duration:number;boardingTicks:number;heldTicks:number;unchangedArrivalWindow:number}[]=[];
for(const [mode, map, id, at] of [['ground','desert','m1a2','ground'],['air','desert','f16c','airfield'],['naval','pacific','sh_ternlight','naval'],['combined','metro','m1a2','ground']] as const){
 const opts=sanitizeOpts({name:'Local',mode,map,objective:'capture',teamSize:3,bots:true});
 for(const duration of [15,30]){
  const tr=new LocalTransport(opts,'Local Tester',[],duration);
  await new Promise<void>(res=>setTimeout(res,5));tr.close();
  const m=tr.room.match, p=m.players.get(tr.pid)!;A(p&&!p.bot);
  const bots=[...m.players.values()].filter(p=>p.bot);
  const arrivals=bots.map(b=>b.respawnAt), before=[...m.ents.values()].map(e=>e.id);
  let snapshots=0;tr.room.members.get(tr.pid)!.send=x=>{if(x.t==='snap')snapshots++;};
  const boardingTicks=12*TICK_HZ;
  for(let j=0;j<boardingTicks;j++)m.step(dt);
  A.equal(m.t,0);A(snapshots>0);A.deepEqual([...m.ents.keys()],before);
  A.equal(tr.openingSeconds(),0);
  tr.send({t:'spawn',vid:'nonexistent',loadout:0,at});A(m.localOpening?.waiting);
  tr.send({t:'spawn',vid:id,loadout:0,at});A.equal(p.ent?.def.id,id);
  A.equal(tr.openingSeconds(),duration);
  const fixed=new Map([...m.ents.values()].filter(e=>e.owner!==p.id).map(e=>[e.id,[e.s.x,e.s.y,e.s.z,e.s.yaw]]));
  const scene=JSON.stringify({goals:m.caps.map(c=>[c.owner,c.prog]),droneTick:m.droneTimer,tickets:m.tickets});
  for(let j=0;j<duration*TICK_HZ;j++){
   m.step(dt);
   A(bots.every(b=>!b.ent),'no NPC deployment while waiting');
   A.equal(JSON.stringify({goals:m.caps.map(c=>[c.owner,c.prog]),droneTick:m.droneTimer,tickets:m.tickets}),scene);
   for(const [key,pose] of fixed){const s=m.ents.get(key)!.s;A.deepEqual([s.x,s.y,s.z,s.yaw],pose);}
  }
  A.equal(tr.openingSeconds(),0);
  for(let i=0;i<bots.length;i++)A(Math.abs(bots[i].respawnAt-arrivals[i]-duration)<1e-7);
  const seen=new Map<number,number>();
  for(let j=0;j<4*TICK_HZ+2;j++){
   m.step(dt);
   for(const b of bots)if(b.ent&&!seen.has(b.id))seen.set(b.id,m.t-duration);
  }
  for(const [i,b] of bots.entries()){
   A(seen.has(b.id),'NPCs return to the original arrival schedule');
   A(Math.abs(seen.get(b.id)!-arrivals[i])<=dt+1e-7);
  }
  m.reset();A(m.localOpening?.waiting);A.equal(tr.openingSeconds(),0);
  m.step(dt);A.equal(m.t,0);
  tr.send({t:'spawn',vid:id,loadout:0,at});A.equal(tr.openingSeconds(),duration);
  cases.push({mode,duration,boardingTicks,heldTicks:duration*TICK_HZ,unchangedArrivalWindow:seen.size});
 }
 const standard=new LocalTransport(opts,'Default');
 await new Promise<void>(r=>setTimeout(r,1));standard.close();
 A.equal(standard.room.match.localOpening,undefined);
 standard.room.match.step(dt);A.equal(standard.room.match.t,dt);
 const noBots=new LocalTransport({...opts,bots:false},'No bots',[],30);
 await new Promise<void>(r=>setTimeout(r,1));noBots.close();
 A.equal(noBots.room.match.localOpening,undefined);
}
const online=new Room('TEST1',sanitizeOpts({bots:true}));
A.equal(online.match.localOpening,undefined);online.match.step(dt);A.equal(online.match.t,dt);
for(const v of [-1,1e10,NaN,Infinity,{},undefined,20])A.equal(openingPreset(v),0);
console.log(JSON.stringify({offlineTimedCases:cases,roomWithoutLocalSettingUnchanged:true,noBotSettingBypassed:true,scope:'schedule and scoring only'},null,2));
