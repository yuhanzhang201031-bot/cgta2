// Repair and service through the bridge: V165 event codes (lrep / rep / svc), HUD fields (lr, rep, rcd, svc) and
// the snapshot's crew flag bits. Uses the real pacific map (own airfield, own service circles).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { legacyContent, legacyTerrain } from '../../engine-core/tools/packs.ts';
import { MovementRegistry } from '../../engine-core/src/movement/port.ts';
import { legacyAir } from '../../engine-core/src/movement/legacyAir.ts';
import { legacyGround } from '../../engine-core/src/movement/legacyGround.ts';
import { legacyNaval } from '../../engine-core/src/movement/legacyNaval.ts';
import { SimCoreAdapter, type MatchOpts } from '../src/core-port.ts';
import { LegacyRoom, type LegacyRoomOpts } from '../src/legacy/room.ts';
import { E, F, type LegacyOut } from '../src/legacy/protocol.ts';

const content = legacyContent(), terrain = legacyTerrain('pacific');
function setup(mode: MatchOpts['mode']) {
  const mv = new MovementRegistry().register('air', legacyAir).register('ground', legacyGround).register('naval', legacyNaval);
  const opts: LegacyRoomOpts = { name: 't', map: 'pacific', mode, objective: 'tdm', isPublic: false, maxPlayers: 8, teamSize: 4, bots: false, difficulty: 'normal', timeLimit: 900 };
  const core = new SimCoreAdapter({ mode, objective: 'tdm', teamSize: 4, timeLimit: 900 }, { rules: 'classic' }, { content, terrain, movement: mv, seed: 3 });
  const room = new LegacyRoom('T', opts, core);
  const box: LegacyOut[] = [];
  room.join(1, 'p', 't', (m) => box.push(m));
  const run = (sec: number) => { for (let t = 0; t < sec - 1e-9; t += 0.2) room.advance(0.2); };
  const evs = (k: string) => box.flatMap((m: any) => (m.t === 'snap' ? m.ev : [])).filter((e: any) => e.k === k);
  const snap = () => [...box].reverse().find((m) => m.t === 'snap') as any;
  return { room, core, box, run, evs, snap };
}

test('landing repair on the own airfield: medium grade takes 5 s, V165 lrep events and HUD tuple', () => {
  const { room, core, run, evs, snap } = setup('air');
  room.message(1, { t: 'spawn', vid: 'f16c', loadout: 0, at: 'airfield' });
  const e = core.state.players.get(1)!.ent!;
  assert.ok(e.body.onGround);
  e.hp = e.maxHp * 0.6;
  run(0.4);
  const start = evs('lrep').find((x: any) => x.e === e.id && x.a === 'start');
  assert.ok(start, 'lrep start');
  assert.equal(start.g, 'medium');
  const s1 = snap();
  assert.equal(s1.me.lr[0], 2, 'HUD grade code medium');
  assert.equal(s1.me.lr[2], 5, 'HUD total 5 s');
  const row = s1.e.find((r: any[]) => r[E.id] === e.id);
  assert.ok(row[E.flags] & F.repair && row[E.flags] & F.repMed, 'crew flags medium');
  run(5.2);
  assert.ok(evs('lrep').some((x: any) => x.e === e.id && x.a === 'done'), 'lrep done');
  assert.equal(e.hp, e.maxHp);
  assert.equal(snap().me.lr, 0);
});

test('ground crew repair: act repair -> 10 s -> V165 rep event, cooldown shown', () => {
  const { room, core, run, evs, snap } = setup('ground');
  room.message(1, { t: 'spawn', vid: 'm1a2', at: 'ground' });
  const e = core.state.players.get(1)!.ent!;
  e.mods.tracks = 0;
  room.message(1, { t: 'act', a: 'repair' });
  run(0.2);
  assert.ok(snap().me.rep > 9, 'repair seconds left on HUD');
  assert.ok(snap().me.rcd > 19, 'cooldown on HUD');
  run(10.2);
  assert.ok(evs('rep').some((x: any) => x.e === e.id), 'rep event');
  assert.ok(e.mods.tracks > 0, 'tracks fixed enough to move');
});

test('service circle: full repair and rearm after 8 s, V165 svc event', () => {
  const { room, core, run, evs, snap } = setup('ground');
  room.message(1, { t: 'spawn', vid: 'm1a2', at: 'ground' });
  const e = core.state.players.get(1)!.ent!;
  const sv = terrain.service().find((c) => c.team === e.team && c.kind === 'ground');
  assert.ok(sv, 'map has a ground service circle for this team');
  e.body.p.x = sv!.x; e.body.p.z = sv!.z; e.body.speed = 0;
  e.hp = e.maxHp * 0.5;
  for (const w of e.wpn) w.ammo = 0;
  run(4);
  assert.ok(snap().me.svc > 0.3 && snap().me.svc < 0.7, 'service progress on HUD');
  run(4.4);
  assert.ok(evs('svc').some((x: any) => x.e === e.id), 'svc event');
  assert.equal(e.hp, e.maxHp);
  assert.ok(e.wpn.some((w) => w.ammo > 0), 'rearmed');
});

test('ship air-defence HUD summary has one entry per weapon, filled for AD mounts', () => {
  const { room, run, snap } = setup('naval');
  room.message(1, { t: 'spawn', vid: 'burke', at: 'naval' });
  run(0.2);
  const ad = snap().me.ad as unknown[];
  assert.ok(Array.isArray(ad) && ad.length > 0);
  const filled = ad.filter((x) => Array.isArray(x)) as number[][];
  assert.ok(filled.length > 0, 'at least one AD weapon summarised');
  for (const f of filled) { assert.equal(f.length, 6); assert.ok(f[2] >= 0 && f[2] <= 1.0001, 'magazine fraction'); }
});
