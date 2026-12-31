// Streaming in a player's browser, played through on the real tiles with a slow line in between: is the ground under a
// tank, a low jet and a jet at full speed there when it is needed, and does memory stay bounded?
// Usage: MAPS_DIR=/path/to/maps npx tsx scripts/big/streamcheck.mts [Mbit/s=50] [latency ms=80]
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { inflateRawSync } from 'node:zlib';
import { BigStore } from '../../src/shared/big/store';
import { BASE_N, BigManifest, decodeHeights, openTile } from '../../src/shared/big/format';
import { MAPS_DIR, openWorld } from './open';
const mbit = Number(process.argv[2] ?? 50), lat = Number(process.argv[3] ?? 80), dir = join(MAPS_DIR, 'map200');
const truth = openWorld(400).store, manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8')) as BigManifest;
const unpack = (b: Uint8Array) => { const { body } = openTile(b); return new Uint8Array(inflateRawSync(body)); };
let fails = 0;
// simulated clock: a request is answered when latency plus its share of the line has passed
async function run(name: string, speed: number, cap: number, r: number, path: (s: number) => [number, number], secs: number, tick = 0.25, lose = 0) {
  let now = 0, free = 0, asked = 0; const wait: { at: number; go: () => void }[] = []; let sent = 0;
  const s = new BigStore(manifest, decodeHeights(unpack(readFileSync(join(dir, 'base.bin'))), 0, BASE_N + 1, BASE_N + 1), { load: (p) => new Promise((ok, no) => { if (lose && ++asked % lose === 0) { wait.push({ at: now + 1, go: () => no(new Error('lost')) }); return; } const b = readFileSync(join(dir, p)); sent += b.length; free = Math.max(free, now) + b.length * 8 / (mbit * 1e6); wait.push({ at: free + lat / 1000, go: () => ok(unpack(b)) }); }) }, cap, 8);
  s.now = () => now;
  const [x0, z0] = path(0); let need = 0, miss = 0, worst = 0, peak = 0, ready0 = -1;
  const step = async () => { wait.sort((a, b) => a.at - b.at); while (wait.length && wait[0].at <= now) { wait.shift()!.go(); await new Promise((q) => setImmediate(q)); } };
  while (now < 30 && !s.ready(x0, z0)) { s.focus([{ x: x0, z: z0, r }]); now += 0.05; await step(); } ready0 = now;
  const t0 = now;
  for (; now - t0 < secs; now += tick) {
    const d = (now - t0) * speed, [x, z] = path(d), [ax, az] = path(d + speed * 6);
    s.focus([{ x, z, r }, { x: ax, z: az, r: 1600 }]); await step();
    need++; if (!s.ready(x, z)) miss++; worst = Math.max(worst, Math.abs(s.height(x, z) - truth.height(x, z))); peak = Math.max(peak, s.land.size);
  }
  // with a failing line the ground may come late, but must keep answering from the coarser level
  const ok = (lose ? miss < need * 0.05 && Number.isFinite(worst) : miss === 0) && peak <= cap + 30; if (!ok) fails++;
  console.log(`${ok ? 'ok   ' : 'FAIL '}${name}: first ground after ${ready0.toFixed(1)} s, ground missing ${miss}/${need} looks, height error at worst ${worst.toFixed(1)} m, tiles held at most ${peak}, ${(sent / 1e6).toFixed(1)} MB sent, ${(sent * 8 / 1e6 / (now)).toFixed(1)} Mbit/s`);
}
const line = (x: number, z: number, h: number) => (d: number): [number, number] => [x + Math.sin(h) * d, z + Math.cos(h) * d];
await run('tank, 18 m/s', 18, 56, 6400, line(-42600, 43800, 1.6), 120);
await run('helicopter, 90 m/s', 90, 56, 6400, line(-44866, 44861, 2.6), 120);
await run('jet, 340 m/s', 340, 56, 6400, line(33814, 25009, -2.9), 150);
await run('jet at top speed, 650 m/s', 650, 56, 6400, line(85685, -98270, -2.4), 120);
await run('phone settings, jet 340 m/s', 340, 20, 2600, line(-44866, 44861, -2.9), 120);
await run('every third request fails, jet 340 m/s', 340, 56, 6400, line(33814, 25009, -2.9), 90, 0.25, 3);
console.log(fails ? `${fails} failed` : 'all passed'); process.exit(fails ? 1 : 0);
