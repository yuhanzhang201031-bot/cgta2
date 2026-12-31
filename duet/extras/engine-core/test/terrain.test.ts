// The reference terrain must answer exactly as V165's World does (samples recorded by tools/import-legacy.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { LEGACY_DIR, MAP_IDS, legacyTerrain } from '../tools/packs.ts';

const samples = JSON.parse(readFileSync(join(LEGACY_DIR, 'terrain-samples.json'), 'utf8'));
const SURF = ['grass', 'sand', 'rock', 'snow', 'road', 'urban', 'runway', 'forest', 'dirt', 'seabed'];

for (const id of MAP_IDS) {
  test(`terrain parity with V165: ${id}`, () => {
    const t = legacyTerrain(id);
    const s = samples[id];
    let n = 0;
    for (const [x, z, y, h, g, vg, surf, inB, clear] of s.points) {
      assert.equal(t.heightAt(x, z), h, `heightAt ${x},${z}`);
      assert.equal(t.groundAt(x, z, y), g, `groundAt ${x},${z},${y}`);
      assert.equal(t.vehicleGroundAt(x, z, y), vg, `vehicleGroundAt ${x},${z},${y}`);
      assert.equal(t.surfAt(x, z), SURF[surf], `surfAt ${x},${z}`);
      assert.equal(t.structureAt(x, y, z) >= 0 ? 1 : 0, inB, `structureAt ${x},${y},${z}`);
      assert.equal(t.circleClear(x, t.groundAt(x, z, y) + 0.3, z, 3) ? 1 : 0, clear, `circleClear ${x},${z}`);
      n++;
    }
    for (const [ax, ay, az, bx, by, bz, r] of s.rays) assert.equal(t.raycast(ax, ay, az, bx, by, bz, 12), r);
    assert.ok(n > 400);
  });
}

test('collapsed structures stop blocking sight', () => {
  const t = legacyTerrain('metro');
  const b = t.structures().find((s) => s.h > 20 && s.type !== 'crane')!;
  const r = Math.max(b.w, b.d) / 2 + 3;
  const y = b.y + b.h * 0.6;
  const ray = () => t.raycast(b.x - r, y, b.z, b.x + r, y, b.z, 1);
  const before = ray();
  t.setCollapsed(b.id, true);
  const after = ray();
  t.setCollapsed(b.id, false);
  assert.ok(before >= 0, 'tall building blocks a ray through its middle');
  assert.equal(after, -1, 'after collapse the ray passes the building');
  assert.equal(ray(), before);
});
