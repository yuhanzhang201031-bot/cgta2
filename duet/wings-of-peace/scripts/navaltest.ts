// Focused naval checks: air-defence interception, torpedo hits, loadout validation and weapon groups.
import { Match, TICK_HZ } from '../src/shared/match';
import { VEHICLES } from '../src/shared/vehicles';
import { sanitizeAd, shipWeapons, slotGroup, adIncompatibility } from '../src/shared/naval';
import { MAP_BY_ID } from '../src/shared/maps';
import { RNG } from '../src/shared/noise';

let fails = 0;
const check = (name: string, ok: boolean, info = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${info ? ' — ' + info : ''}`); if (!ok) fails++; };

function arena(adA: string[] | undefined, vidA = 'burke', vidB = 'type055', adB?: string[], seed = 1) {
  const ev: any[] = [];
  const m = new Match({ name: 't', map: 'pacific', mode: 'naval', objective: 'tdm', isPublic: false, maxPlayers: 4, teamSize: 1, bots: false, difficulty: 'normal', timeLimit: 900 }, (_pid, msg) => { if (msg.t === 'snap') ev.push(...msg.ev); });
  // fixed seed: the match normally seeds from the clock, which made the interception counts differ run to run
  m.rng = new RNG(seed);
  const pa = m.addPlayer(1, 'A'), pb = m.addPlayer(2, 'B');
  pa.team = 0; pb.team = 1;
  // open water spot
  const w = m.w; let x = 0, z = 0;
  outer: for (let r = 0; r < 9000; r += 400) for (let a = 0; a < 6.28; a += 0.4) { const px = Math.sin(a) * r, pz = Math.cos(a) * r; let ok = true; for (let k = -6; k <= 6; k++) if (w.heightAt(px, pz + k * 600) > -25 || w.heightAt(px + 900, pz + k * 600) > -25) ok = false; if (ok) { x = px; z = pz; break outer; } }
  const a = m.spawnPlayer(pa, vidA, 0, 'naval', adA)!;
  const b = m.spawnPlayer(pb, vidB, 0, 'naval', adB)!;
  a.s.x = x; a.s.z = z - 3000; a.s.yaw = 0; a.s.q.set(0, 0, 0, 1);
  b.s.x = x; b.s.z = z + 3000; b.s.yaw = Math.PI; b.s.q.setFromAxisAngle({ x: 0, y: 1, z: 0 } as any, Math.PI);
  a.protectUntil = b.protectUntil = 0;
  return { m, a, b, pa, pb, ev };
}
const run = (m: Match, secs: number, each?: () => void) => { for (let i = 0; i < secs * TICK_HZ; i++) { each?.(); m.step(1 / TICK_HZ); } };

// 1. weapon groups on each ship
for (const id of ['iowa', 'yamato', 'burke', 'type055', 'type45']) {
  const def = VEHICLES[id];
  const groups = shipWeapons(def, def.adDefault).map(slotGroup);
  check(`groups ${id}`, groups.includes('main'), groups.join(','));
}
// 2. loadout validation
const iowa = VEHICLES.iowa;
check('sanitize keeps a valid loadout', sanitizeAd(iowa, ['searam', 'searam', 'goalkeeper', 'goalkeeper', 'msam']).join() === 'searam,searam,goalkeeper,goalkeeper,msam');
check('sanitize rejects wrong size (goalkeeper in S slot)', sanitizeAd(iowa, ['goalkeeper', 'phalanx', 'phalanx', 'phalanx', 'none'])[0] === 'phalanx');
check('sanitize rejects unknown system', sanitizeAd(iowa, ['railgun', 'phalanx', 'phalanx', 'phalanx', 'none'])[0] === 'phalanx');
check('sanitize rejects two lasers', sanitizeAd(iowa, ['phalanx', 'phalanx', 'laser', 'laser', 'none']).filter((x) => x === 'laser').length <= 1);
check('sanitize rejects garbage', sanitizeAd(iowa, 'x' as any).join() === iowa.adDefault!.join());
check('incompatibility reason size', adIncompatibility(iowa, iowa.adDefault!, 0, 'goalkeeper') === 'size');
check('VLS slot only takes SAMs', adIncompatibility(iowa, iowa.adDefault!, 4, 'phalanx') === 'size' && adIncompatibility(iowa, iowa.adDefault!, 4, 'msam') === null);

// 3. ASHM salvo against a defended ship: interceptions happen. Each system faces the same four 4-missile barrages
// on three fixed seeds, so the counts are reproducible and one unlucky run cannot hide or fake a working defence.
for (const [label, ad] of [['phalanx', ['phalanx', 'phalanx', 'none', 'none']], ['searam', ['searam', 'searam', 'none', 'none']], ['msam', ['none', 'none', 'msam', 'none']], ['laser', ['laser', 'phalanx', 'none', 'none']]] as [string, string[]][]) {
  let launched = 0, kills = 0, hits = 0, misses = 0, sams = 0;
  for (const seed of [1, 2, 3]) {
    const { m, a, b, ev } = arena(ad, 'burke', 'type055', ['none', 'none', 'none', 'none'], seed);
    // keep the defender afloat so every missile of the barrage meets its defence (this checks interception, not survival)
    a.hp = a.maxHp = 1e7; const kill0 = m.kill.bind(m); m.kill = (e, by, c) => { if (e !== a) kill0(e, by, c); };
    const ashm = b.wpn.findIndex((w) => w.slot.kind === 'missile' && w.slot.missile.targets === 'sea');
    b.lockTarget = a.id; b.lockProgress = 1;
    let fired = 0;
    run(m, 40, () => {
      const pb = m.players.get(2)!; pb.ws = ashm;
      b.lockTarget = a.id; b.lockProgress = 1;
      pb.trig = (m.tick % 40 === 0 && fired < 4) ? 1 << ashm : 0; if (pb.trig) fired++;
      a.s.ax = b.s.x; a.s.ay = 0; a.s.az = b.s.z;
    });
    launched += ev.filter((e) => e.k === 'msl' && e.s === b.id).length;
    kills += ev.filter((e) => (e.k === 'ciwskill' || e.k === 'laserkill') && e.by === a.id).length;
    hits += ev.filter((e) => e.k === 'hit' && e.tgt === a.id).length;
    misses += ev.filter((e) => e.k === 'sammiss').length;
    sams += ev.filter((e) => e.k === 'msl' && e.s === a.id).length;
  }
  check(`AD ${label} intercepts`, kills > 0, `3 seeds: launched ${launched}, intercepted ${kills}, hits on ship ${hits}, sam misses ${misses}, sams ${sams}`);
}

// 4. auto defence off: no interceptions
{
  const { m, a, b, ev } = arena(['phalanx', 'phalanx', 'none', 'none'], 'burke', 'type055', ['none', 'none', 'none', 'none']);
  a.adAuto = false;
  const ashm = b.wpn.findIndex((w) => w.slot.kind === 'missile' && w.slot.missile.targets === 'sea');
  let fired = 0;
  run(m, 40, () => { const pb = m.players.get(2)!; pb.ws = ashm; b.lockTarget = a.id; b.lockProgress = 1; pb.trig = (m.tick % 40 === 0 && fired < 3) ? 1 << ashm : 0; if (pb.trig) fired++; });
  const kills = ev.filter((e) => e.k === 'ciwskill' && e.by === a.id).length;
  check('auto defence off holds fire', kills === 0, `intercepted ${kills}`);
}

// 5. torpedoes hit a ship that is broadside
{
  const { m, a, b, ev } = arena(['none', 'none', 'none', 'none'], 'burke', 'burke', ['none', 'none', 'none', 'none']);
  // put B 2.2 km off A's beam, on the side toward the map centre (stay in bounds)
  b.s.x = a.s.x + (a.s.x > 0 ? -2200 : 2200); b.s.z = a.s.z;
  const tp = a.wpn.findIndex((w) => w.slot.kind === 'torpedo');
  const pa = m.players.get(1)!;
  run(m, 70, () => { a.s.ax = b.s.x; a.s.ay = 0; a.s.az = b.s.z; a.lockTarget = b.id; pa.ws = tp; pa.trig = m.tick % 60 === 0 && m.tick < 400 ? 1 << tp : 0; });
  const launched = ev.filter((e) => e.k === 'msl' && e.g === 'torp').length;
  const hits = ev.filter((e) => e.k === 'hit' && e.torp && e.tgt === b.id).length;
  check('torpedoes launch and hit', launched > 0 && hits > 0, `launched ${launched}, hits ${hits}, target hp ${Math.round(b.hp)}`);
  // tube arc: aiming dead ahead is blocked
  const blk: any[] = [];
  a.wpn[tp].ready = 1; a.wpn[tp].reloadUntil = 0; a.wpn[tp].nextFire = 0;
  run(m, 1, () => { a.s.ax = a.s.x; a.s.az = a.s.z + 3000; pa.trig = m.tick % 2 ? 1 << tp : 0; });
  check('torpedo blocked outside tube arc', ev.some((e) => e.k === 'blk' && e.r === 'arc' && e.w === tp));
}

// 6. main battery out of range is blocked with feedback
{
  const { m, a, ev } = arena(undefined, 'burke', 'burke');
  const pa = m.players.get(1)!;
  run(m, 2, () => { a.s.ax = a.s.x; a.s.az = a.s.z + 60000; pa.trig = 1; });
  check('battery out of range reports', ev.some((e) => e.k === 'blk' && e.r === 'range' && e.w === 0));
}
void MAP_BY_ID;
console.log(fails ? `\n${fails} check(s) failed` : '\nall checks passed');
process.exit(fails ? 1 : 0);
