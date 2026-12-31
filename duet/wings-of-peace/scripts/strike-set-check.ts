// The four strike missiles YJ-62, YJ-8, RGM-109C and Storm Shadow as weapons (headless): the armory hangs them, they
// launch, hit, are shot down, and smoke at the target pulls them off it. usage: npx tsx scripts/strike-set-check.ts [runs] [one id]
import { AIR_STORES, ARMED_ART, STORE_BY_ID, armedDef, autoPlan, customWeapons, planItems, planWhy, sanitizeLoadout, stationGroups, validPlan, whyNot } from '../src/shared/armory';
import { Match, TICK_HZ } from '../src/shared/match';
import { RNG } from '../src/shared/noise';
import { softChance } from '../src/shared/softKill';
import { AIRCRAFT, VEHICLES, VehicleDef, isNaval } from '../src/shared/vehicles';

let n = 0; const bad: string[] = [];
const ok = (c: unknown, m: string) => { n++; if (!c) { bad.push(m); console.log('FAIL ' + m); } };
const IDS = ['yj62', 'yj8', 'rgm109c', 'stormshadow'];
const SEA = new Set(['yj62', 'yj8']);

// ---- armory
for (const id of IDS) {
  const sp = STORE_BY_ID.get(id)!;
  ok(sp && sp.soft && sp.nation, `${id} is in the armory`);
  ok(AIR_STORES.filter((s) => s.id === id).length === 1, `${id} is listed once`);
  const fits: string[] = [];
  const all: VehicleDef[] = [...AIRCRAFT, ...Object.keys(ARMED_ART).map((a) => armedDef(a)!)];
  for (const d of all) {
    if (!d.loadouts || whyNot(d, [], id)) continue;
    fits.push(d.id);
    // hung alone on the first station group that takes it: the plan is legal and the server accepts the same list
    const g = stationGroups(d), empty = g.map(() => ''), gi = g.findIndex((_, i) => !planWhy(d, empty, i, id));
    if (gi < 0) continue; // fits by weight for one, not for a pair
    const plan = empty.slice(); plan[gi] = id;
    const items = planItems(d, plan);
    ok(validPlan(d, plan) && sanitizeLoadout(d, items), `${id} on ${d.id}`);
    const w = customWeapons(d, items).find((s) => s.kind === 'missile' && s.missile.id === id) as any;
    ok(w && w.count >= items[0][1], `${id} on ${d.id} gives rounds`);
  }
  ok(fits.length >= 8, `${id} fits several aircraft`);
  for (const no of ['f22', 'j20']) ok(whyNot(VEHICLES[no], [], id), `${id} is too long for the bay of ${no}`);
  console.log(`${id.padEnd(12)} fits ${fits.length}: ${fits.join(' ')}`);
}
ok(planItems(VEHICLES.j16, autoPlan(VEHICLES.j16, 'sea')).length > 0, 'one-tap anti-ship load still builds');

// ---- in a match
const LOOSE = ['none', 'none', 'none', 'none'];
interface Shot { id: string; hit: boolean; soft: boolean; shot: boolean; dmg: number; miss: number; first: boolean }
/** One aircraft fires one of these at one target. smoke: distance at which the defender presses its smoke key (0: never) */
function fly(id: string, vs: string, dist: number, seed: number, smoke = 0, defended = false, map = 'pacific', at?: [number, number]): Shot[] {
  const ev: any[] = [];
  const m = new Match({ name: 't', map, mode: 'combined', objective: 'tdm', isPublic: false, maxPlayers: 4, teamSize: 1, bots: false, difficulty: 'normal', timeLimit: 900 } as any, (_p: number, msg: any) => { if (msg.t === 'snap' && _p === 1) ev.push(...msg.ev); });
  for (const e of [...m.ents.values()]) if (e.kind === 'site') m.ents.delete(e.id);
  (m as any).rng = new RNG(seed * 7919 + 13);
  const pa = m.addPlayer(1, 'D'), pb = m.addPlayer(2, 'A'); pa.team = 0; pb.team = 1;
  const sea = isNaval(VEHICLES[vs].cls), spot = at ?? place(m, sea);
  const d = m.spawnPlayer(pa, vs, 0, (sea ? 'naval' : 'ground') as any, defended ? undefined : LOOSE)!;
  const jet = m.spawnPlayer(pb, 'j16', -1, 'air' as any, undefined, undefined, [[id, 2]])!;
  const wi = jet.wpn.findIndex((w) => w.slot.kind === 'missile' && w.slot.missile.id === id);
  ok(wi > 0, `${id}: the custom loadout spawned`);
  const g = new RNG(seed * 104729 + 7), brg = heading(m, spot, dist, g);
  d.s.x = spot[0]; d.s.z = spot[1]; d.s.y = sea ? 0 : m.w.heightAt(spot[0], spot[1]); d.s.yaw = 0; d.s.q.set(0, 0, 0, 1);
  jet.s.x = spot[0] + Math.sin(brg) * dist; jet.s.z = spot[1] + Math.cos(brg) * dist; jet.s.y = 1100; jet.s.speed = 230;
  jet.s.yaw = brg + Math.PI; jet.s.q.setFromAxisAngle({ x: 0, y: 1, z: 0 } as any, brg + Math.PI);
  d.protectUntil = jet.protectUntil = 0; d.maxHp = d.hp = 1e7;
  const kill = m.kill.bind(m); m.kill = (e, by, cause) => { if (e !== d) kill(e, by, cause); }; // the target stays for every round
  const ids = new Set<number>(), hits = new Map<number, number>(), near = new Map<number, number>(), soft = new Set<number>(), shot = new Set<number>();
  let fired = false, pressed = false, after = 0;
  for (let i = 0; i < 100 * TICK_HZ; i++) {
    jet.s.ax = d.s.x; jet.s.ay = d.s.y + 2; jet.s.az = d.s.z;
    d.mods = { engine: 1, turret: 1, radar: 1 } as any; d.hp = 1e7; d.s.speed = 0; d.fire = 0;
    pb.ws = wi; jet.lockTarget = d.id;
    if (!fired && jet.lockProgress >= 1) { m.fireSlot(jet, wi, true, true, 1 / TICK_HZ); fired = jet.wpn[wi].ammo < (jet.wpn[wi].slot as any).count; }
    if (fired) { jet.s.y = 1800; jet.hp = 1e7; }
    const was = m.miss.filter((x) => x.shooter === jet.id);
    m.step(1 / TICK_HZ);
    // damage this step belongs to the missile that went off in it (blast included)
    if (d.hp < 1e7) for (const x of was) if (!m.miss.includes(x)) hits.set(x.id, 1e7 - d.hp);
    let any = false;
    for (const x of m.miss) if (x.shooter === jet.id) {
      ids.add(x.id); any = true;
      const q = Math.hypot(x.x - d.s.x, x.z - d.s.z); near.set(x.id, Math.min(near.get(x.id) ?? 1e9, q));
      if (smoke && !pressed && q < smoke) { pressed = true; m.onMessage(1, { t: 'act', a: 'smoke' }); }
    }
    for (const e of ev.splice(0)) {
      if (e.k === 'soft' && e.ok) soft.add(e.mid);
      if (e.k === 'ciwskill' || e.k === 'laserkill') shot.add(e.mid);
      if (e.k === 'msl') ok(e.s !== jet.id || e.sp === id, `${id}: launch event names the missile`);
    }
    if (fired && !any && ids.size && !jet.wpn[wi].rip && ++after > TICK_HZ / 2) break; // the last events come with the next snapshot
  }
  ok(fired, `${id} vs ${vs}: locked and launched`);
  return [...ids].map((k) => ({ id, hit: hits.has(k), soft: soft.has(k), shot: shot.has(k), dmg: hits.get(k) ?? 0, miss: near.get(k) ?? 1e9, first: k === Math.min(...ids) }));
}
/** a bearing from which the aircraft starts inside the map with nothing but open water or land between it and the target */
function heading(m: Match, at: [number, number], dist: number, g: RNG): number {
  for (let k = 0; k < 400; k++) { const b = g.range(-Math.PI, Math.PI), x = at[0] + Math.sin(b) * dist, z = at[1] + Math.cos(b) * dist; if (m.w.inBounds(x, z, 700) && !m.losBlocked(x, 900, z, at[0], Math.max(0, m.w.heightAt(...at)) + 3, at[1])) return b; }
  throw new Error('no heading');
}
const places = new Map<string, [number, number]>();
function place(m: Match, sea: boolean): [number, number] {
  const k = m.w.def.id + sea, had = places.get(k); if (had) return had;
  for (let r = 0; r < 30000; r += 250) for (let a = 0; a < 6.28; a += 0.15) {
    const x = Math.sin(a) * r, z = Math.cos(a) * r; let good = m.w.inBounds(x, z, 900);
    const y = m.w.heightAt(x, z);
    if (sea) { for (let q = 0; q <= 1400 && good; q += 200) for (let b = 0; b < 6.28 && good; b += 0.2) if (m.w.heightAt(x + Math.sin(b) * q, z + Math.cos(b) * q) > -8) good = false; }
    else { if (y < 3 || m.w.pointInBuilding(x, y + 2, z)) good = false; for (let q = 40; q <= 480 && good; q += 40) for (let b = 0; b < 6.28 && good; b += 0.4) if (m.w.heightAt(x + Math.sin(b) * q, z + Math.cos(b) * q) > y + 5) good = false; }
    if (good) { places.set(k, [x, z]); return [x, z]; }
  }
  throw new Error('no place on ' + k);
}
const RUNS = Number(process.argv[2] ?? 8), ONLY = process.argv[3], pct = (a: number, b: number) => `${Math.round(a / Math.max(1, b) * 100)}%`;
for (const id of IDS) if (!ONLY || ONLY === id) {
  const ships: [string, string, number][] = [[id, 'burke', 5200]];
  const land: [string, string, number][] = SEA.has(id) ? [] : [[id, 'm1a2', 4500]];
  for (const [mid, vs, dist] of [...ships, ...land]) {
    const naval = isNaval(VEHICLES[vs].cls), when = naval ? 2300 : 1100;
    const run = (smoke: number, def = false) => { const a: Shot[] = []; for (let s = 1; s <= RUNS; s++) a.push(...fly(mid, vs, dist, s, smoke, def)); return a; };
    const clean = run(0), smoked = run(when), late = run(naval ? 600 : 180);
    const soft = smoked.filter((s) => s.soft), p = softChance({ spec: STORE_BY_ID.get(mid)! } as any);
    ok(clean.length && clean.every((s) => s.hit && s.dmg > 0), `${mid} vs ${vs}: every undefended shot hits (${clean.filter((s) => s.hit).length}/${clean.length})`);
    ok(soft.length > 0 && Math.abs(soft.length / smoked.length - p) < 1.4 / Math.sqrt(smoked.length) + 0.02, `${mid} vs ${vs}: smoke works about as often as the table says (${pct(soft.length, smoked.length)} for ${pct(p, 1)})`);
    ok(soft.every((s) => !s.hit), `${mid} vs ${vs}: a decoyed missile misses`);
    ok(smoked.filter((s) => !s.soft).every((s) => s.hit), `${mid} vs ${vs}: the others still hit`);
    ok(late.filter((s) => s.first).every((s) => !s.soft && s.hit), `${mid} vs ${vs}: smoke pressed too late does nothing`);
    let line = `${mid.padEnd(12)} vs ${vs.padEnd(6)} clean ${pct(clean.filter((s) => s.hit).length, clean.length)} hit; smoke ${pct(soft.length, smoked.length)} decoyed`;
    if (naval) { const def = run(0, true); ok(def.some((s) => s.shot), `${mid}: a ship's defences can shoot it down`); line += `; full defence ${pct(def.filter((s) => s.shot).length, def.length)} shot down, ${pct(def.filter((s) => s.hit).length, def.length)} hit (${def.length} rounds)`; }
    console.log(line);
  }
}
// ---- bot crews answer with their own smoke
{
  let used = 0, runs = 0;
  for (let s = 1; s <= 12; s++) {
    const m = new Match({ name: 't', map: 'pacific', mode: 'combined', objective: 'tdm', isPublic: false, maxPlayers: 4, teamSize: 1, bots: false, difficulty: 'hard', timeLimit: 900 } as any, () => {});
    (m as any).rng = new RNG(s * 31);
    const pa = m.addPlayer(1, 'D'), pb = m.addPlayer(2, 'A'); pa.team = 0; pb.team = 1; pa.bot = true;
    const [x, z] = place(m, true);
    const d = m.spawnPlayer(pa, 'burke', 0, 'naval' as any, LOOSE)!, jet = m.spawnPlayer(pb, 'j16', -1, 'air' as any, undefined, undefined, [['yj8', 2]])!;
    d.s.x = x; d.s.z = z; jet.s.x = x; jet.s.z = z - 6000; jet.s.y = 900; d.protectUntil = 0; d.hp = d.maxHp = 1e7; const had = d.smoke;
    m.launchMissile(jet, STORE_BY_ID.get('yj8')!, d.id, false);
    const q = m.miss[m.miss.length - 1]; q.dx = 0; q.dy = 0; q.dz = 1;
    for (let i = 0; i < 40 * TICK_HZ && m.miss.includes(q); i++) { jet.hp = 1e7; m.step(1 / TICK_HZ); }
    runs++; if (d.smoke < had) used++;
  }
  ok(used >= 5, `bot ships lay smoke against them (${used}/${runs})`);
  console.log(`bot ships laid smoke in ${used} of ${runs} attacks`);
}
console.log(`${n - bad.length}/${n} checks passed`);
if (bad.length) process.exit(1);
