// Missile penetration against air defence: full salvos of anti-ship missiles fired at defended ships (each with its
// default air-defence fit), air-launched anti-ship missiles and AGMs, measured over several seeds.
// Prints launched / intercepted / hits and the share that got through. Usage: npx tsx scripts/penetrationtest.ts [--quick]
import { Match, TICK_HZ } from '../src/shared/match';
import { VEHICLES } from '../src/shared/vehicles';

const quick = process.argv.includes('--quick');
let fails = 0;
const check = (name: string, ok: boolean, info = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${info ? ' — ' + info : ''}`); if (!ok) fails++; };

function arena(vidA: string, vidB: string, dist: number, seed: number, modeB: 'naval' | 'air' = 'naval') {
  const ev: any[] = [];
  // Match seeds its random numbers from the clock unless a fixed seed is set: without this the 'seeds' below did not
  // repeat and the asserted shares changed from run to run (one matchup sits close to its threshold)
  (globalThis as { __matchSeed?: number }).__matchSeed = seed * 7919 + 13;
  const m = new Match({ name: 't' + seed, map: 'pacific', mode: 'combined', objective: 'tdm', isPublic: false, maxPlayers: 4, teamSize: 1, bots: false, difficulty: 'normal', timeLimit: 900 }, (pid, msg) => { if (msg.t === 'snap' && pid === 1) ev.push(...msg.ev); });
  for (let i = 0; i < seed * 7; i++) m.rnd();
  for (const e of [...m.ents.values()]) if (e.kind === 'site') m.ents.delete(e.id); // fixed laser sites would join in
  const pa = m.addPlayer(1, 'A'), pb = m.addPlayer(2, 'B');
  pa.team = 0; pb.team = 1;
  const w = m.w; let x = 0, z = 0;
  outer: for (let r = 0; r < 9000; r += 400) for (let a = 0; a < 6.28; a += 0.4) { const px = Math.sin(a) * r, pz = Math.cos(a) * r; let ok = true; for (let k = -6; k <= 6; k++) if (w.heightAt(px, pz + k * 600) > -25 || w.heightAt(px + 900, pz + k * 600) > -25) ok = false; if (ok) { x = px; z = pz; break outer; } }
  const a = m.spawnPlayer(pa, vidA, 0, 'naval', VEHICLES[vidA].adDefault)!;
  const lo = Math.max(0, (VEHICLES[vidB].loadouts ?? []).findIndex((l) => l.weapons.some((w: any) => w.kind === 'missile' && w.missile.targets === 'sea')));
  const b = m.spawnPlayer(pb, vidB, lo, modeB)!;
  a.s.x = x; a.s.z = z - dist / 2; a.s.yaw = 0; a.s.q.set(0, 0, 0, 1);
  b.s.x = x; b.s.z = z + dist / 2; b.s.yaw = Math.PI; b.s.q.setFromAxisAngle({ x: 0, y: 1, z: 0 } as any, Math.PI);
  if (modeB === 'air') { b.s.y = 900; b.s.speed = 230; }
  a.protectUntil = b.protectUntil = 0;
  a.hp = a.maxHp = 1e7; // keep the target alive and its defences intact so every missile meets the same defence
  const kill0 = m.kill.bind(m);
  m.kill = (e, by, cause) => { if (e !== a) kill0(e, by, cause); };
  const step0 = m.step.bind(m);
  m.step = (dt: number) => { a.mods = { engine: 1, turret: 1, radar: 1 }; a.hp = 1e7; return step0(dt); };
  return { m, a, b, pb, ev };
}

function salvo(def: string, atk: string, seed: number, maxShots = 99, air = false) {
  const { m, a, b, pb, ev } = arena(def, atk, air ? 7000 : 8000, seed, air ? 'air' : 'naval');
  let wi = b.wpn.findIndex((w) => w.slot.kind === 'missile' && w.slot.missile.targets === 'sea');
  if (wi < 0) wi = b.wpn.findIndex((w) => w.slot.kind === 'missile' && w.slot.missile.targets === 'surface');
  if (wi < 0) return null;
  if (maxShots === 1) b.wpn[wi] = { ...b.wpn[wi], slot: { ...b.wpn[wi].slot, salvo: 1 } as any };
  let presses = 0;
  for (let i = 0; i < 60 * TICK_HZ; i++) {
    b.lockTarget = a.id; b.lockProgress = 1; pb.ws = wi;
    if (air) { b.s.y = 900; }
    const can = b.wpn[wi].ready > 0 && !b.wpn[wi].reloadUntil && presses < maxShots;
    pb.trig = can && m.tick % 20 === 0 ? 1 << wi : 0;
    if (pb.trig) presses++;
    if (b.wpn[wi].reloadUntil || presses >= maxShots) { /* one magazine only */ }
    m.step(1 / TICK_HZ);
  }
  // let every missile already in the air finish its run
  pb.trig = 0;
  for (let i = 0; i < 60 * TICK_HZ && (m as any).miss.some((x: any) => x.shooter === b.id); i++) { b.lockTarget = a.id; b.lockProgress = 1; if (air) b.s.y = 900; m.step(1 / TICK_HZ); }
  const launched = ev.filter((e) => e.k === 'msl' && e.s === b.id).length;
  const kills = ev.filter((e) => (e.k === 'ciwskill' || e.k === 'laserkill') && e.by === a.id).length;
  const hits = ev.filter((e) => e.k === 'hit' && e.tgt === a.id && e.s === 1 && e.by === b.id).length;
  return { launched, kills, hits, spec: (b.wpn[wi].slot as any).missile.id };
}

const pairs: [string, string, boolean][] = [
  ['burke', 'type055', false], ['type055', 'burke', false], ['type45', 'kirov', false], ['atago', 'type055', false], ['kirov', 'burke', false], ['fremm', 'atago', false],
  ['burke', 'j16', true], ['type055', 'fa18e', true], ['atago', 'rafale', true], ['type45', 'gripen', true], ['kirov', 'su34', true],
];
const seeds = quick ? [1] : [1, 2, 3];
const rows: string[] = [];
const totals = { l: 0, h: 0 };
for (const [def, atk, air] of pairs) {
  if (!VEHICLES[def] || !VEHICLES[atk]) { console.log('skip', def, atk); continue; }
  let L = 0, K = 0, Hh = 0, spec = '';
  for (const s of seeds) { const r = salvo(def, atk, s, 99, air); if (!r) continue; L += r.launched; K += r.kills; Hh += r.hits; spec = r.spec; }
  totals.l += L; totals.h += Hh;
  rows.push(`${(atk + ' ' + spec).padEnd(22)} -> ${def.padEnd(8)} launched ${String(L).padStart(3)}  intercepted ${String(K).padStart(3)}  hits ${String(Hh).padStart(3)}  through ${(L ? Hh / L * 100 : 0).toFixed(0).padStart(3)}%`);
}
console.log(rows.join('\n'));
// a lone missile (no salvo) should still be stopped most of the time by a defended ship
let sl = 0, sh = 0;
for (const [def, atk, air] of pairs) for (const s of seeds) { if (air) continue; const r = salvo(def, atk, s + 10, 1, air); if (r) { sl += r.launched; sh += r.hits; } }
console.log(`single missiles ${sh}/${sl} = ${(sh / Math.max(1, sl) * 100).toFixed(0)}% through`);
console.log(`overall ${totals.h}/${totals.l} = ${(totals.h / Math.max(1, totals.l) * 100).toFixed(0)}%`);
if (process.argv.includes('--assert')) {
  check('every attacker gets a reliable share through', rows.every((r) => +r.match(/through\s+(\d+)%/)![1] >= 25), '');
  check('defence still intercepts a real share', totals.h / Math.max(1, totals.l) <= 0.8, '');
  check('a lone missile is usually stopped', sh / Math.max(1, sl) <= 0.5, '');
  console.log(fails ? `\n${fails} check(s) failed` : '\nall checks passed');
}
