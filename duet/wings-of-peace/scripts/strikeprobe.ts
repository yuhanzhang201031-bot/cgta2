// Trace one air-to-surface store against a stopped, undefended destroyer: speed, height, range and damage per second.
// usage: npx tsx scripts/strikeprobe.ts <aircraft> <store id> <range m> <altitude m> [aircraft speed m/s]
import { Match, TICK_HZ } from '../src/shared/match';
import { RNG } from '../src/shared/noise';
import { VEHICLES } from '../src/shared/vehicles';
const [vid = 'f16c', store = 'gbu12', R = '2500', ALT = '1500', SPD = '230'] = process.argv.slice(2);
const ev: any[] = [];
const m = new Match({ name: 'probe', map: 'pacific', mode: 'combined', objective: 'tdm', isPublic: false, maxPlayers: 4, teamSize: 1, bots: false, difficulty: 'normal', timeLimit: 900 } as any, (pid: number, msg: any) => { if (msg.t === 'snap' && pid === 1) ev.push(...msg.ev); });
for (const e of [...m.ents.values()]) if (e.kind === 'site') m.ents.delete(e.id);
(m as any).rng = new RNG(7);
const pa = m.addPlayer(1, 'D'), pb = m.addPlayer(2, 'A'); pa.team = 0; pb.team = 1;
let x = 0, z = 0;
outer: for (let r = 0; r < 30000; r += 500) for (let a = 0; a < 6.28; a += 0.25) { const px = Math.sin(a) * r, pz = Math.cos(a) * r; let ok = true; for (let k = -10; k <= 2; k++) if (m.w.heightAt(px, pz + k * 600) > -20) ok = false; if (ok) { x = px; z = pz; break outer; } }
const ship = m.spawnPlayer(pa, 'burke', 0, 'naval' as any, ['none', 'none', 'none', 'none'])!;
const def = VEHICLES[vid];
const lo = Math.max(0, (def.loadouts ?? []).findIndex((l) => l.weapons.some((s: any) => s.missile?.id === store)));
const jet = m.spawnPlayer(pb, vid, lo, 'air' as any)!;
const SY = +(process.env.SHIPYAW ?? 0); ship.s.x = x; ship.s.z = z; ship.s.yaw = SY; ship.s.q.setFromAxisAngle({ x: 0, y: 1, z: 0 } as any, SY); ship.s.speed = 0;
jet.s.x = x; jet.s.z = z - +R; jet.s.y = +ALT; jet.s.yaw = 0; jet.s.q.set(0, 0, 0, 1); jet.s.speed = +SPD;
ship.protectUntil = jet.protectUntil = 0;
const wi = jet.wpn.findIndex((w: any) => (w.slot as any).missile?.id === store);
if (wi < 0) throw new Error('no ' + store + ' on ' + vid);
const hp0 = ship.hp;
let fired = false, mid = -1;
for (let i = 0; i < 60 * TICK_HZ; i++) {
  jet.lockTarget = ship.id; jet.lockProgress = 1; pb.ws = wi;
  jet.s.ax = ship.s.x; jet.s.ay = ship.s.y + 5; jet.s.az = ship.s.z; jet.s.y = +ALT; jet.s.vx = 0; jet.s.vy = 0; jet.s.vz = +SPD;
  pb.trig = !fired && i > TICK_HZ ? 1 << wi : 0;
  if (pb.trig) fired = true;
  m.step(1 / TICK_HZ);
  const ms = (m as any).miss.find((q: any) => q.shooter === jet.id && q.spec.id === store);
  if (ms && mid < 0) { mid = ms.id; console.log(`launch: jet speed ${jet.s.speed.toFixed(0)} v (${jet.s.vx.toFixed(0)}, ${jet.s.vy.toFixed(0)}, ${jet.s.vz.toFixed(0)}) store speed ${ms.speed.toFixed(0)}`); }
  if (ms && i % TICK_HZ === 0) console.log(`t ${m.t.toFixed(1)} age ${ms.age.toFixed(1)} speed ${ms.speed.toFixed(0)} y ${ms.y.toFixed(0)} range ${Math.hypot(ms.x - ship.s.x, ms.z - ship.s.z).toFixed(0)} dy ${ms.dy.toFixed(2)}`);
  if (fired && mid >= 0 && !ms) { for (let k = 0; k < 4; k++) m.step(1 / TICK_HZ); break; }
}
const hits = ev.filter((e) => e.k === 'hit' && e.tgt === ship.id);
console.log(`store ${store} from ${vid}: launched ${mid >= 0}, hits ${hits.length}, damage ${hits.map((h) => h.d).join('+') || 0}, ship hp ${Math.round(hp0)} -> ${Math.round(ship.hp)}`);
