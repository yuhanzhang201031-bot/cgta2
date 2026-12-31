// Packs load through a fetch-like function (no fs in the bridge code) and give the same terrain as the disk loader.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { LEGACY_DIR, legacyTerrain } from '../../engine-core/tools/packs.ts';
import { loadPacks, terrainFrom } from '../src/load.ts';
import { createLegacyRoom } from '../src/factory.ts';
import type { LegacyOut } from '../src/legacy/protocol.ts';

const get = async (p: string) => new Uint8Array(await readFile(join(LEGACY_DIR, p)));

test('loadPacks: same terrain answers as the disk loader', async () => {
  const packs = await loadPacks(get, ['pacific']);
  const a = terrainFrom(packs, 'pacific'), b = legacyTerrain('pacific');
  for (let i = 0; i < 200; i++) { const x = (i * 97) % 9000 - 4500, z = (i * 53) % 9000 - 4500; assert.equal(a.heightAt(x, z), b.heightAt(x, z)); }
  assert.equal(packs.content.vidList.length, 67);
});

test('createLegacyRoom: a V165-shaped room from loaded packs accepts a join and a spawn', async () => {
  const packs = await loadPacks(get, ['desert']);
  const room = createLegacyRoom('X', { name: 'x', map: 'desert', mode: 'ground', objective: 'capture', isPublic: false, maxPlayers: 4, teamSize: 2, bots: false, difficulty: 'normal', timeLimit: 600 }, packs, { rules: 'classic' });
  const box: LegacyOut[] = [];
  room.join(1, 'p', 't', (m) => box.push(m));
  room.message(1, { t: 'spawn', vid: 'leo2a7', at: 'ground' });
  assert.equal((box.find((m) => m.t === 'spawned') as any)?.ok, true);
});

test('arcade hooks: press can take over an action, deploy and events are seen', async () => {
  const packs = await loadPacks(get, ['pacific']);
  const seen: string[] = [];
  let deployed = -1;
  const room = createLegacyRoom('A', { name: 'a', map: 'pacific', mode: 'air', objective: 'tdm', isPublic: false, maxPlayers: 2, teamSize: 1, bots: false, difficulty: 'normal', timeLimit: 600 }, packs, { rules: 'classic', offline: true }, {
    arcade: { press: (_s, e, a) => { if (a !== 'flare') return false; e.protectUntil = 99; return true; }, onDeploy: (_s, pid) => { deployed = pid; }, onEvent: (_s, ev) => { seen.push(ev.k); } },
  });
  room.join(1, 'p', 't', () => {});
  room.message(1, { t: 'spawn', vid: 'f16c', at: 'air' });
  const e = room.core.state.players.get(1)!.ent!;
  const flares = e.flares;
  room.message(1, { t: 'act', a: 'flare' });
  room.advance(0.05);
  assert.equal(deployed, 1);
  assert.equal(e.flares, flares, 'the rule consumed the action');
  assert.equal(e.protectUntil, 99);
  assert.ok(seen.includes('spawn'));
});
