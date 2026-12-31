// Client/room compatibility: no sockets, no external delivery.
import { strict as assert } from 'node:assert';
import { Room, sanitizeOpts } from '../src/shared/room';
import { VID_LIST } from '../src/shared/match';
import { offlineHull } from '../src/shared/fleet';
import { distantShip } from '../src/client/render/horizon';
const old = ["f22", "f35a", "f15ex", "f16c", "fa18e", "f14d", "typhoon", "rafale", "gripen", "m2000", "su57", "su35", "mig31", "j20", "j16", "j10c", "su34", "f4e", "m1a2", "leo2a7", "chally2", "leclerc", "t90m", "t80bvm", "t72b3", "type99a", "type96b", "type10", "type90", "k2", "merkava4", "ariete", "strv122", "m3a3", "bmp2m", "wheeled_atgm", "laser_aa", "iowa", "yamato", "burke", "type055", "type45", "bismarck", "richelieu", "kgv", "sodak", "vanguard", "littorio", "montana", "h39", "kirov", "atago", "fremm", "drone", "laser_site"];
assert.deepEqual(VID_LIST.slice(0,old.length),old);
assert(VID_LIST.slice(old.length).every(offlineHull));
assert.equal(new Set(VID_LIST).size,VID_LIST.length);
for (const mode of ['naval','air','ground','combined']){
  const opts=sanitizeOpts({mode,map:'pacific',bots:false,teamSize:2,maxPlayers:2});
  const room=new Room('QA',opts);
  const inbox:any[][]=[[],[]];
  for(const id of [1,2])room.join(id,'player'+id,'dummy'+id,m=>inbox[id-1].push(m));
  assert(inbox.every(a=>a.some(m=>m.t==='joined'&&m.opts.mode===mode)));
  assert.equal(room.match.localFleet.size,0);
  assert.equal(room.humanCount(),2);
}
for(const q of ['low','medium','high'] as const){
  assert(!distantShip(q,12000,true,false));
  assert(!distantShip(q,300,false,true));
  assert(distantShip(q,6000,false,false));
  assert(!distantShip(q,6000/6,false,true));
}
console.log('Legacy indices, two-player room initialization in four modes and display LOD guards passed');
