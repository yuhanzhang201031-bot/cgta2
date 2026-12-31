// Bridge smoke tests on the real imported V165 content and the pacific map. They check the wiring (commands,
// costs, authority, fog, wire format), not gameplay: the stand-in runner moves nothing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { legacyContent, legacyTerrain } from '../../engine-core/tools/packs.ts';
import { MovementRegistry } from '../../engine-core/src/movement/port.ts';
import { legacyAir } from '../../engine-core/src/movement/legacyAir.ts';
import { legacyGround } from '../../engine-core/src/movement/legacyGround.ts';
import { legacyNaval } from '../../engine-core/src/movement/legacyNaval.ts';
import { CLASSIC, STANDARD } from '../../engine-core/src/rules/presets.ts';
import { kill } from '../../engine-core/src/sim/lifecycle.ts';
import { SimCoreAdapter, type MatchOpts } from '../src/core-port.ts';
import { resolveRules, type BridgeSettings } from '../src/settings.ts';
import { LegacyRoom, type LegacyRoomOpts } from '../src/legacy/room.ts';
import type { LegacyOut } from '../src/legacy/protocol.ts';
import { E } from '../src/legacy/protocol.ts';

const content = legacyContent(), terrain = legacyTerrain('pacific');
const movement = () => new MovementRegistry().register('air', legacyAir).register('ground', legacyGround).register('naval', legacyNaval);

function makeRoom(settings: BridgeSettings, mode: MatchOpts['mode'] = 'combined') {
  const opts: LegacyRoomOpts = { name: 't', map: 'pacific', mode, objective: 'capture', isPublic: false, maxPlayers: 8, teamSize: 4, bots: false, difficulty: 'normal', timeLimit: 900 };
  const core = new SimCoreAdapter({ mode, objective: 'capture', teamSize: 4, timeLimit: 900 }, settings, { content, terrain, movement: movement(), seed: 7 });
  return { room: new LegacyRoom('TEST', opts, core), core };
}
/** V165 Room.advance runs at most 8 ticks per call, so long waits go in 0.2 s steps */
function run(room: LegacyRoom, seconds: number) { for (let t = 0; t < seconds - 1e-9; t += 0.2) room.advance(0.2); }
function inbox() { const box: LegacyOut[] = []; return { box, send: (m: LegacyOut) => box.push(m), last: (t: string) => [...box].reverse().find((m) => m.t === t) as any }; }

test('settings: toggles change only what they name, presets stay as written', () => {
  assert.equal(resolveRules({ rules: 'classic' }).economy, false);
  assert.equal(resolveRules({ rules: 'standard' }).economy, true);
  const r = resolveRules({ rules: 'standard', toggles: { fogOfWar: false, overtime: 0 } });
  assert.equal(r.fogOfWar, false); assert.equal(r.overtime, 0); assert.equal(r.economy, true); assert.equal(r.serverAuthority, true);
  const c = resolveRules({ rules: 'classic', toggles: { spawnCosts: true } });
  assert.equal(c.economy, true); assert.equal(c.cost.jet, STANDARD.cost.jet); assert.equal(c.respawnHuman, CLASSIC.respawnHuman);
  assert.equal(STANDARD.fogOfWar, true, 'preset object untouched');
});

test('classic: V165 spawn message spawns for free and the snapshot uses the V165 layout', () => {
  const { room, core } = makeRoom({ rules: 'classic' });
  const a = inbox();
  room.join(1, 'p1', 'tok', a.send);
  assert.equal(a.box[0].t, 'joined');
  room.message(1, { t: 'spawn', vid: 'm1a2', loadout: 0, at: 'ground' });
  const sp = a.last('spawned');
  assert.equal(sp.ok, true, 'spawned: ' + sp.why);
  run(room, 0.1);
  const snap = a.last('snap');
  const row = snap.e.find((r: unknown[]) => r[E.id] === sp.e);
  assert.ok(row, 'own tank in snapshot');
  assert.equal(row[E.vi], content.vidIndex.get('m1a2'));
  assert.equal(snap.me.ent, sp.e);
  assert.equal(core.state.players.get(1)!.rp, 0);
  assert.ok(a.box.some((m: any) => m.t === 'snap' && m.ev.some((e: any) => e.k === 'spawn' && e.e === sp.e)), 'legacy spawn event');
});

test('standard: requisition costs, reuse multiplier, refusal when short, first ground vehicle free', () => {
  const { room, core } = makeRoom({ rules: 'standard', legacyStateReports: true });
  const a = inbox();
  room.join(1, 'p1', 'tok', a.send);
  run(room, STANDARD.warmup + 0.5);
  const p = core.state.players.get(1)!;
  assert.equal(p.rp, STANDARD.startRp);
  room.message(1, { t: 'spawn', vid: 'm1a2', at: 'ground' });
  assert.equal(a.last('spawned').ok, true);
  assert.equal(p.rp, STANDARD.startRp, 'first ground vehicle free');
  kill(core.state, p.ent!, -1, 'self');
  run(room, STANDARD.respawnHuman + 0.1);
  room.message(1, { t: 'spawn', vid: 'm1a2', at: 'ground' });
  assert.equal(a.last('spawned').ok, true);
  assert.equal(p.rp, STANDARD.startRp - STANDARD.cost.tank * STANDARD.reuseMul, 'second use of the slot costs x1.5');
  kill(core.state, p.ent!, -1, 'self');
  run(room, STANDARD.respawnHuman + 0.1);
  // strike loadout: 250 + 2x15 + 2x15 + 2x5 = 320 > 250 left, and not a reserve aircraft
  room.message(1, { t: 'spawn', vid: 'f16c', loadout: 1, at: 'airfield' });
  const r = a.last('spawned');
  assert.equal(r.ok, false); assert.equal(r.why, 'cost');
  // air-to-air only loadout is the free reserve aircraft when points are short
  room.message(1, { t: 'spawn', vid: 'f16c', loadout: 0, at: 'airfield' });
  assert.equal(a.last('spawned').ok, true, 'reserve aircraft');
  assert.equal(p.rp, STANDARD.startRp - STANDARD.cost.tank * STANDARD.reuseMul, 'reserve spawn is free');
});

test('authority: standard refuses V165 state reports unless allowed; teleports get a correction', () => {
  for (const allow of [false, true]) {
    const { room, core } = makeRoom({ rules: 'standard', legacyStateReports: allow }, 'ground');
    const a = inbox();
    room.join(1, 'p1', 'tok', a.send);
    room.message(1, { t: 'spawn', vid: 'm1a2', at: 'ground' });
    run(room, 2);
    const e = core.state.players.get(1)!.ent!, b = e.body;
    const d = [b.p.x + 1, b.p.y, b.p.z, b.q.x, b.q.y, b.q.z, b.q.w, 2, 0, 0, 0, 0, 0, 0.5, 0, 0, 0, 8];
    room.message(1, { t: 'st', d });
    assert.equal(Math.abs(e.body.p.x - (d[0] - 1)) < 1e-9, !allow, allow ? 'report applied' : 'report ignored');
    if (allow) {
      room.message(1, { t: 'st', d: [b.p.x + 5000, ...d.slice(1)] });
      assert.equal(a.last('corr')?.t, 'corr');
    }
  }
});

test('fog of war: an unspotted enemy is not sent under standard, is sent under classic', () => {
  for (const rules of ['standard', 'classic'] as const) {
    const { room, core } = makeRoom({ rules }, 'ground');
    const a = inbox(), b = inbox();
    room.join(1, 'blue', 't1', a.send); room.join(2, 'red', 't2', b.send);
    assert.notEqual(core.state.players.get(1)!.team, core.state.players.get(2)!.team);
    run(room, STANDARD.warmup + 0.5);
    room.message(1, { t: 'spawn', vid: 'm1a2', at: 'ground' });
    room.message(2, { t: 'spawn', vid: 'm1a2', at: 'ground' });
    run(room, 0.1);
    const enemy = a.last('spawned') && b.last('spawned').e;
    const seen = a.last('snap').e.some((r: unknown[]) => r[E.id] === enemy);
    assert.equal(seen, rules === 'classic');
  }
});
