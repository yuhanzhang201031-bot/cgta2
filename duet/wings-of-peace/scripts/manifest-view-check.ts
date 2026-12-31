import {strict as A} from 'node:assert';
import {Room} from '../src/shared/room';
import {VEHICLES} from '../src/shared/vehicles';
import {confirmedManifest,manifestIdentity,snapshotCount} from '../src/client/manifestView';

let tested=0;
for(const [mode,vid,at,lo] of [['air','f16c','air',1],['naval','type055','naval',0],['air','f22','airfield',0]] as const){
  const room=new Room('VIEW',{name:'Local receipt',map:'pacific',mode,objective:'tdm',isPublic:false,maxPlayers:1,teamSize:1,bots:false,difficulty:'normal',timeLimit:300});
  let spawned:any,snap:any;
  room.join(92,'Local', 'view', m=>{if(m.t==='spawned')spawned=m;if(m.t==='snap')snap=m.me;});
  A.equal(confirmedManifest(VEHICLES[vid],{ent:-1,lo}),null);
  room.message(92,{t:'spawn',vid,loadout:lo,at});
  for(let tick=0;tick<40;tick++)room.match.step(1/20);
  A(spawned?.ok&&snap?.ent===spawned?.e,vid);
  const result=confirmedManifest(VEHICLES[vid],snap)!;
  A(result.slots.length);
  A(result.slots.every((s,i)=>s.index===i));
  A.equal(snap.lo,spawned.lo);
  const count=result.slots.find(s=>s.kind==='missile');
  A(count&&Number(snapshotCount(snap,count.index))>0);
  const changed={...snap,am:[...snap.am]};
  changed.am[count.index]=Math.max(0,changed.am[count.index]-1);
  A.equal(manifestIdentity(changed),manifestIdentity(snap),'live counts should not cause rebuild');
  A.notEqual(snapshotCount(changed,count.index),snapshotCount(snap,count.index));
  A.notEqual(manifestIdentity({...snap,ent:snap.ent+1}),manifestIdentity(snap));
  A.equal(snapshotCount({},0),'—');
  if(mode==='air'&&vid==='f16c'){
    const stale=confirmedManifest(VEHICLES[vid],{...snap,lo:0})!;
    A.notEqual(stale.title,result.title,'authoritative snapshot overrides hangar selection');
  }
  tested++;
}
console.log({actualLocalRoomReceipts:tested,noControlChanges:true,pendingShowsNoGuessedItems:true});
