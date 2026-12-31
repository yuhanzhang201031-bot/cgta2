// Offline menu / allied crew / roster regression. No network or external assets.
import { strict as assert } from 'node:assert';
import { COAST, MERIDIAN, TIDELINE, fleetPlans, roster } from '../src/shared/fleet';
import { VEHICLES, SHIPS } from '../src/shared/vehicles';
import { sanitizeOpts } from '../src/shared/room';
import { LocalTransport } from '../src/client/net';
import { setLang, td, t } from '../src/client/i18n';

Object.assign(globalThis, { window: globalThis, document: {documentElement: {dataset:{}}} });
assert.equal(SHIPS.length, 28);
assert.equal(new Set(SHIPS.map(d => d.id)).size, SHIPS.length);
assert.equal(roster('auto', 5).length, 0);
for (const lang of ['zh-CN','ja','en'] as const) {
  setLang(lang, false);
  for (const key of ['title', 'mixed', 'heavy','sprint','crew','auto','coast','survey','local']) assert.notEqual(t('fleet.'+key),'fleet.'+key);
  for (const d of [...MERIDIAN, ...COAST,...TIDELINE]) {
    assert.equal(VEHICLES[d.id].cls, 'cls' in d ? d.cls : VEHICLES[d.parent].cls);
    if (lang !== 'en') for (const label of [d.name,d.role,d.desc]) assert.notEqual(td(label), label);
  }
}
for (const key in fleetPlans) for (const count of [1,3,5,7,9,11]) {
  const plan = roster(key, count);
  assert.equal(plan.length, count);
  assert(plan.every(v => SHIPS.some(d => d.id===v)));
}
async function check(mode:string, bots:boolean, key:string) {
  const opts = sanitizeOpts({ mode, map:'pacific', bots, teamSize:6 });
  const ids=roster(key,5);
  const game = new LocalTransport(opts,'local test',ids);
  await new Promise(r=>setTimeout(r,8));
  game.close();
  const m=game.room.match, me=m.players.get(game.pid)!;
  const fixed = bots && mode==='naval' ? ids : [];
  assert.deepEqual([...m.localFleet.values()],fixed);
  for(const id of m.localFleet.keys()) {
    const p=m.players.get(id)!;
    assert(p.bot && p.team===me.team);
    p.respawnAt=0;
  }
  if(fixed.length) {
    m.step(1/60);
    for(const [id, vid] of m.localFleet) assert.equal(m.players.get(id)?.vid,vid);
  }
  console.log(mode,bots,key,'allied assignments:',fixed);
}
for(const key of ['auto','coast','survey','mixed','sprint','heavy']) await check('naval',true,key);
await check('combined',true,'mixed');
await check('naval',false,'heavy');
console.log('Meridian fleet checks passed');
