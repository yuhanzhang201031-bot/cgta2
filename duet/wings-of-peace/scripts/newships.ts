// Focused checks for the seven added ships: definitions, weapon groups, firing, arcs, missiles, torpedoes,
// air defence, repair, respawn and AI use. Usage: npx tsx scripts/newships.ts
import { Match, TICK_HZ } from '../src/shared/match';
import { VEHICLES, weaponsFor } from '../src/shared/vehicles';
import { sanitizeAd, shipWeapons, slotGroup, adPowerUsed } from '../src/shared/naval';
import { pickBotVehicle } from '../src/shared/ai';
import { MODE_CLASSES } from '../src/shared/protocol';

let fails = 0;
const check = (name: string, ok: boolean, info = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${info ? ' — ' + info : ''}`); if (!ok) fails++; };
const NEW = ['bismarck', 'richelieu', 'kgv', 'sodak', 'kirov', 'atago', 'fremm'];

function arena(vidA: string, vidB: string, adA?: string[], adB?: string[], gap = 6000) {
  const ev: any[] = [];
  const m = new Match({ name: 't', map: 'pacific', mode: 'naval', objective: 'tdm', isPublic: false, maxPlayers: 4, teamSize: 1, bots: false, difficulty: 'normal', timeLimit: 900 }, (_pid, msg) => { if (msg.t === 'snap') ev.push(...msg.ev); });
  const pa = m.addPlayer(1, 'A'), pb = m.addPlayer(2, 'B');
  pa.team = 0; pb.team = 1;
  const w = m.w; let x = 0, z = 0;
  outer: for (let r = 0; r < 9000; r += 400) for (let a = 0; a < 6.28; a += 0.4) { const px = Math.sin(a) * r, pz = Math.cos(a) * r; let ok = true; for (let k = -6; k <= 6; k++) if (w.heightAt(px, pz + k * 600) > -25 || w.heightAt(px + 900, pz + k * 600) > -25) ok = false; if (ok) { x = px; z = pz; break outer; } }
  const a = m.spawnPlayer(pa, vidA, 0, 'naval', adA)!;
  const b = m.spawnPlayer(pb, vidB, 0, 'naval', adB)!;
  a.s.x = x; a.s.z = z - gap / 2; a.s.yaw = 0; a.s.q.set(0, 0, 0, 1);
  b.s.x = x; b.s.z = z + gap / 2; b.s.yaw = Math.PI / 2; b.s.q.setFromAxisAngle({ x: 0, y: 1, z: 0 } as any, Math.PI / 2);
  a.protectUntil = b.protectUntil = 0;
  return { m, a, b, pa, pb, ev };
}
const run = (m: Match, secs: number, each?: () => void) => { for (let i = 0; i < secs * TICK_HZ; i++) { each?.(); m.step(1 / TICK_HZ); } };

// 1. definitions: groups, AD loadout valid and within power, distinct handling
for (const id of NEW) {
  const def = VEHICLES[id];
  check(`${id} exists`, !!def);
  const ws = weaponsFor(def, 0, def.adDefault);
  const groups = ws.map(slotGroup);
  const ad = sanitizeAd(def, def.adDefault);
  check(`${id} default AD loadout is valid`, ad.join() === (def.adDefault ?? []).join() && adPowerUsed(ad) <= (def.power ?? 0), ad.join());
  check(`${id} has main guns and AD`, groups.includes('main') && groups.some((g) => g === 'ciws' || g === 'aa' || g === 'sam'), groups.join(','));
  check(`${id} weapon slots fit the trigger mask`, ws.length <= 31, String(ws.length));
}
const sig = (id: string) => { const d = VEHICLES[id]; return `${d.maxSpeed}/${d.turn}/${d.accel}/${d.hp}`; };
check('handling differs between every new ship', new Set(NEW.map(sig)).size === NEW.length, NEW.map(sig).join(' '));
check('naval and combined modes offer cruisers and frigates', MODE_CLASSES.naval.includes('cruiser') && MODE_CLASSES.naval.includes('frigate') && MODE_CLASSES.combined.includes('frigate'));

// 2. each ship's main battery fires and hits a broadside target
for (const id of NEW) {
  const { m, a, b, pa, ev } = arena(id, 'burke', undefined, ['none', 'none', 'none', 'none'], 7000);
  // target on the beam so every turret (including aft-only mounts such as Kirov's) can bear
  b.s.x = a.s.x + (a.s.x > 0 ? -7000 : 7000); b.s.z = a.s.z; b.s.yaw = 0; b.s.q.set(0, 0, 0, 1);
  const hp0 = b.hp;
  run(m, 90, () => { b.s.speed = 0; a.s.ax = b.s.x; a.s.ay = 4; a.s.az = b.s.z; pa.ws = 0; pa.trig = 1; });
  const hits = ev.filter((e) => e.k === 'hit' && e.tgt === b.id).length;
  check(`${id} main battery fires and hits at 7 km`, hits > 0 && b.hp < hp0, `hits ${hits}, target hp ${Math.round(b.hp)}/${Math.round(hp0)}`);
}

// 3. Richelieu cannot bring its forward turrets to bear astern
{
  const { m, a, pa, ev } = arena('richelieu', 'burke');
  run(m, 3, () => { a.s.ax = a.s.x; a.s.ay = 0; a.s.az = a.s.z - 6000; pa.ws = 0; pa.trig = 1; });
  check('richelieu main battery blocked astern (arc)', ev.some((e) => e.k === 'blk' && e.w === 0 && e.r === 'arc'), JSON.stringify(ev.filter((e) => e.k === 'blk').slice(0, 2)));
}

// 4. Kirov anti-ship missiles launch and hit; Atago / FREMM missiles too
for (const id of ['kirov', 'atago', 'fremm']) {
  const { m, a, b, pa, ev } = arena(id, 'burke', undefined, ['none', 'none', 'none', 'none'], 8000);
  const ashm = a.wpn.findIndex((w) => w.slot.kind === 'missile' && w.slot.missile.targets === 'sea');
  let fired = 0;
  run(m, 60, () => { pa.ws = ashm; a.lockTarget = b.id; a.lockProgress = 1; pa.trig = m.tick % 30 === 0 && fired < 4 ? 1 << ashm : 0; if (pa.trig) fired++; });
  const launched = ev.filter((e) => e.k === 'msl' && e.s === a.id).length;
  const hits = ev.filter((e) => e.k === 'hit' && e.tgt === b.id).length;
  check(`${id} anti-ship missiles launch and hit`, launched > 0 && hits > 0, `launched ${launched}, hits ${hits}`);
}

// 5. torpedoes from the new ships
for (const id of ['kirov', 'atago', 'fremm']) {
  const { m, a, b, pa, ev } = arena(id, 'burke', undefined, ['none', 'none', 'none', 'none']);
  b.s.x = a.s.x + (a.s.x > 0 ? -2200 : 2200); b.s.z = a.s.z;
  const tp = a.wpn.findIndex((w) => w.slot.kind === 'torpedo');
  run(m, 70, () => { b.s.speed = 0; a.s.ax = b.s.x; a.s.ay = 0; a.s.az = b.s.z; a.lockTarget = b.id; pa.ws = tp; pa.trig = m.tick % 60 === 0 && m.tick < 400 ? 1 << tp : 0; });
  const hits = ev.filter((e) => e.k === 'hit' && e.torp && e.tgt === b.id).length;
  check(`${id} torpedoes hit`, tp >= 0 && hits > 0, `slot ${tp}, hits ${hits}`);
}

// 6. default air defence intercepts incoming anti-ship missiles (Kirov AK-630-style guns + VLS, FREMM, Bismarck with a modernisation)
for (const [id, ad] of [['kirov', undefined], ['fremm', undefined], ['bismarck', ['phalanx', 'phalanx', 'goalkeeper', 'goalkeeper', 'msam']]] as [string, string[] | undefined][]) {
  const { m, a, b, pb, ev } = arena(id, 'type055', ad, ['none', 'none', 'none', 'none']);
  const ashm = b.wpn.findIndex((w) => w.slot.kind === 'missile' && w.slot.missile.targets === 'sea');
  let fired = 0;
  run(m, 40, () => { pb.ws = ashm; b.lockTarget = a.id; b.lockProgress = 1; pb.trig = m.tick % 40 === 0 && fired < 4 ? 1 << ashm : 0; if (pb.trig) fired++; });
  const kills = ev.filter((e) => (e.k === 'ciwskill' || e.k === 'laserkill') && e.by === a.id).length;
  check(`${id} air defence intercepts`, kills > 0, `intercepted ${kills} of ${fired}`);
}

// 7. damage control, sinking and respawn with the same ship
{
  const { m, a, pa } = arena('kgv', 'burke');
  a.fire = 30; a.flood = [0.3, 0, 0];
  m.entAction(a, 'repair');
  run(m, 12);
  check('kgv damage control puts out fires', a.fire <= 0, `fire ${a.fire}`);
  a.hp = 0; run(m, 1);
  check('ship destroyed at zero hp', !a.alive);
  run(m, 12);
  const e2 = m.spawnPlayer(pa, 'kgv', 0, 'naval');
  check('respawn in the same ship', !!e2 && e2.def.id === 'kgv');
}

// 8. AI picks the new classes and drives them without errors
{
  const m = new Match({ name: 'ai', map: 'pacific', mode: 'naval', objective: 'capture', isPublic: false, maxPlayers: 1, teamSize: 8, bots: true, difficulty: 'hard', timeLimit: 900 }, () => {});
  const seen = new Set<string>();
  const p = m.addPlayer(99, 'probe');
  for (let i = 0; i < 400; i++) { const v = pickBotVehicle(m, p); if (v) seen.add(v); }
  m.removePlayer?.(99);
  check('bots choose every new ship', NEW.every((v) => seen.has(v)), NEW.filter((v) => !seen.has(v)).join(',') || 'all');
  let err = '';
  try { run(m, 120); } catch (e) { err = String((e as Error).stack); }
  const live = [...m.ents.values()].filter((e) => e.alive && e.kind === 'veh').map((e) => e.def.id);
  check('120 s naval bot battle runs', !err, err.slice(0, 300) || live.join(','));
  const moved = [...m.ents.values()].filter((e) => e.alive && e.kind === 'veh' && Math.abs(e.s.speed) > 2).length;
  check('bot ships are under way', moved > 0, `${moved} moving`);
}

console.log(fails ? `\n${fails} check(s) failed` : '\nall checks passed');
process.exit(fails ? 1 : 0);
