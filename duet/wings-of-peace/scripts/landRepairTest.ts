// Landing repair checks: the pure state machine, then the real V165 Match with a human jet on the ground.
// Run: npx tsx scripts/landRepairTest.ts
import { LandRepair, gradeDamage, REPAIR_SECONDS, RF, crewGradeFromFlags, onOwnAirfield, type Damageable } from '../src/shared/landRepair';
import { Match, TICK_HZ } from '../src/shared/match';
import { F } from '../src/shared/protocol';
import { Surf } from '../src/shared/world';

let fails = 0, passes = 0;
const ok = (cond: unknown, what: string) => { if (cond) passes++; else { fails++; console.log('FAIL', what); } };
const near = (a: number, b: number, tol: number) => Math.abs(a - b) <= tol;
const jet = (hpShare = 1, mods: Partial<Record<string, number>> = {}, fire = 0): Damageable => ({ hp: 300 * hpShare, maxHp: 300, mods: { engine: 1, control: 1, wing: 1, ...mods } as Record<string, number>, fire });

// ------------------------------------------------------------------ grading
ok(gradeDamage(jet()) === 'none', 'undamaged -> none');
ok(gradeDamage(jet(0.997)) === 'none', 'scratch under 0.5% -> none');
ok(gradeDamage(jet(0.9)) === 'minor', '90% hp -> minor');
ok(gradeDamage(jet(0.81)) === 'minor', '81% hp -> minor');
ok(gradeDamage(jet(0.79)) === 'medium', '79% hp -> medium');
ok(gradeDamage(jet(1, { wing: 0.5 })) === 'medium', 'one module hit -> medium');
ok(gradeDamage(jet(0.95, {}, 3)) === 'medium', 'on fire -> medium');
ok(gradeDamage(jet(0.39)) === 'major', '39% hp -> major');
ok(gradeDamage(jet(1, { engine: 0 })) === 'major', 'module broken -> major');
ok(gradeDamage(jet(1, { engine: 0.5, control: 0.5 })) === 'major', 'two modules hit -> major');
ok(REPAIR_SECONDS.minor === 0 && REPAIR_SECONDS.medium === 5 && REPAIR_SECONDS.major === 10, 'times 0 / 5 / 10');

// ------------------------------------------------------------------ timing with the game tick
const DT = 1 / TICK_HZ;
function run(d: Damageable, opts: { thrAt?: number; liftAt?: number; rollAt?: number; hitAt?: [number, () => void]; secs?: number } = {}) {
  const c = new LandRepair();
  const evs: { t: number; type: string; grade?: string }[] = [];
  for (let i = 0, t = 0; i < (opts.secs ?? 14) * TICK_HZ; i++, t += DT) {
    if (opts.hitAt && Math.abs(t - opts.hitAt[0]) < DT / 2) opts.hitAt[1]();
    const thr = opts.thrAt !== undefined && t >= opts.thrAt ? 0.6 : 0;
    const onGround = !(opts.liftAt !== undefined && t >= opts.liftAt);
    const speed = opts.rollAt !== undefined && t >= opts.rollAt ? 4 : 0;
    const ev = c.update({ damage: d, onGround, speed, throttle: thr, dt: DT });
    if (ev) evs.push({ t: (i + 1) * DT, type: ev.type, grade: (ev as any).grade });
  }
  return { evs, c };
}
{
  const d = jet(0.9); const { evs } = run(d);
  ok(evs[0]?.type === 'minor' && evs[0].t <= DT + 1e-9, 'minor applied on the first stopped tick');
  ok(d.hp === d.maxHp, 'minor restores hp');
  const end = evs.find((e) => e.type === 'crewEnd');
  ok(end && near(end.t, 2.5 + DT, DT * 1.5), 'minor crew leaves after about 2.5 s');
}
{
  const d = jet(0.7, { wing: 0.5 }); const { evs } = run(d);
  const done = evs.find((e) => e.type === 'done');
  ok(evs[0]?.type === 'start' && evs[0].grade === 'medium', 'medium starts');
  ok(done && near(done.t, 5 + DT, DT * 1.01), `medium done at 5 s (got ${done?.t.toFixed(3)})`);
  ok(d.hp === 300 && d.mods.wing === 1 && d.fire === 0, 'medium restores hp, modules and fire');
}
{
  const d = jet(0.3, { engine: 0 }, 5); const { evs } = run(d);
  const done = evs.find((e) => e.type === 'done');
  ok(evs[0]?.grade === 'major', 'major starts');
  ok(done && near(done.t, 10 + DT, DT * 1.01), `major done at 10 s (got ${done?.t.toFixed(3)})`);
  ok(d.hp === 300 && d.mods.engine === 1 && d.fire === 0, 'major restores everything');
}
{
  const d = jet(0.5); const { evs } = run(d, { thrAt: 3 });
  ok(evs.some((e) => e.type === 'cancel') && !evs.some((e) => e.type === 'done'), 'throttle up cancels');
  ok(d.hp === 150, 'cancelled repair restores nothing');
}
{ const d = jet(0.5); const { evs } = run(d, { rollAt: 2 }); ok(evs.some((e) => e.type === 'cancel') && d.hp === 150, 'rolling away cancels'); }
{ const d = jet(0.5); const { evs } = run(d, { liftAt: 2 }); ok(evs.some((e) => e.type === 'cancel') && d.hp === 150, 'lifting off cancels'); }
{
  // stop -> cancel at 3 s -> stop again at 3.5 s: starts over and needs the full 5 s again
  const d = jet(0.5), c = new LandRepair(); let doneT = -1;
  for (let i = 0, t = 0; i < 12 * TICK_HZ; i++, t += DT) {
    const thr = t >= 3 && t < 3.5 ? 0.6 : 0;
    const ev = c.update({ damage: d, onGround: true, speed: 0, throttle: thr, dt: DT });
    if (ev?.type === 'done') doneT = (i + 1) * DT;
  }
  ok(near(doneT, 3.5 + 5 + DT, DT * 1.5), `restart after cancel takes the full time again (got ${doneT.toFixed(3)})`);
}
{
  // hit again during a medium repair at 2 s -> becomes major, total 10 s from the start
  const d = jet(0.7); const { evs } = run(d, { hitAt: [2, () => { d.mods.engine = 0; }] });
  ok(evs.some((e) => e.type === 'upgrade' && e.grade === 'major'), 'new damage upgrades the grade');
  const done = evs.find((e) => e.type === 'done');
  ok(done && near(done.t, 10 + DT, DT * 1.5), 'upgraded repair ends 10 s after it started');
}
{
  const c = new LandRepair(); const d = jet(0.5);
  c.update({ damage: d, onGround: true, speed: 0, throttle: 0, dt: DT });
  ok((c.flags() & RF.repair) && (c.flags() & RF.major) === 0 && (c.flags() & RF.medium), 'medium flags');
  ok(crewGradeFromFlags(c.flags()) === 'medium', 'flags read back as medium');
  const ev = c.update({ damage: d, onGround: true, crashed: true, speed: 0, throttle: 0, dt: DT });
  ok(ev?.type === 'cancel' && c.flags() === 0, 'crash cancels and clears flags');
  ok(RF.medium !== F.smoke && RF.major !== F.smoke && RF.medium !== 32768 && RF.major !== 32768 && RF.repair === F.repair, 'flag bits do not collide');
}
{ const d = jet(); const { evs } = run(d); ok(evs.length === 0, 'undamaged jet on the ground: no crew, no repair'); }
{
  const d = jet(0.5), c = new LandRepair();
  const ev = c.update({ damage: d, onGround: true, speed: 1.5, throttle: 0, dt: DT });
  ok(ev === null, 'still rolling at 1.5 m/s: not started yet');
}

{
  // stopped damaged away from an own airfield: no repair, one hint per stop
  const d = jet(0.5), c = new LandRepair(); const evs: string[] = [];
  for (let i = 0, t = 0; i < 8 * TICK_HZ; i++, t += DT) {
    const thr = t >= 3 && t < 3.3 ? 0.6 : 0;
    const ev = c.update({ damage: d, onGround: true, speed: 0, throttle: thr, dt: DT, atAirfield: false });
    if (ev) evs.push(ev.type);
  }
  ok(d.hp === 150 && !evs.includes('start') && !evs.includes('done'), 'off the airfield: no repair');
  ok(evs.filter((e) => e === 'noField').length === 2, `off the airfield: one hint per stop (${evs.join(',')})`);
  ok(c.flags() === 0, 'off the airfield: no crew flags');
}
{
  const f = [{ team: 0, x: 0, z: 0, heading: 0, length: 1500, width: 45 }];
  ok(onOwnAirfield(f, 0, 0, 700), 'runway far end counts');
  ok(onOwnAirfield(f, 0, 140, 0), 'apron counts');
  ok(!onOwnAirfield(f, 0, 300, 0), 'beside the apron does not count');
  ok(!onOwnAirfield(f, 0, 0, 900), 'past the runway end does not count');
  ok(!onOwnAirfield(f, 1, 0, 0), 'the other team\'s airfield does not count');
}

// ------------------------------------------------------------------ the real Match
type Ev = { t: number; k: string; a?: string; g?: string; e?: number };
function matchCase(label: string, damage: (e: any) => void, opts: { thrAt?: number; secs?: number; grass?: boolean; place?: 'runwayEnd' | 'enemyField' } = {}) {
  const evs: Ev[] = []; let lastMe: any = null; let lastFlags = 0;
  const m: any = new Match({ name: 't', map: 'pacific', mode: 'air', objective: 'tdm', isPublic: false, maxPlayers: 2, teamSize: 1, bots: false, difficulty: 'normal', timeLimit: 900 }, (_pid, msg: any) => {
    if (msg.t !== 'snap') return;
    for (const ev of msg.ev) if (ev.k === 'lrep') evs.push({ t: m.t, ...ev });
    lastMe = msg.me;
    const mine = msg.e.find((x: any[]) => x[0] === msg.me?.ent); if (mine) lastFlags = mine[20];
  });
  m.addPlayer(1, 'Tester');
  m.onMessage(1, { t: 'spawn', vid: 'f16c', loadout: 0, at: 'airfield' });
  const p = m.players.get(1); const e = p?.ent;
  if (!e) { ok(false, label + ': spawn'); return; }
  ok(e.s.onGround, label + ': spawned on the ground');
  // settle a moment, undamaged: nothing must happen
  const send = (thr: number) => {
    const s = e.s; m.onMessage(1, { t: 'st', trig: 0, ws: 0, d: [s.x, s.y, s.z, s.q.x, s.q.y, s.q.z, s.q.w, 0, 0, 0, 0, 0, 0, thr, 0, 0, 0, F.ground | F.gear] });
  };
  for (let i = 0; i < TICK_HZ; i++) { send(0); m.step(DT); }
  ok(evs.length === 0, label + ': undamaged parked jet gets no repair');
  if (opts.grass) {
    // move the parked jet onto open grass away from every service circle (a field landing)
    const w = m.w; let spot: [number, number] | null = null;
    for (let r = 600; r < 4000 && !spot; r += 150) for (let a = 0; a < 24 && !spot; a++) {
      const x = e.s.x + Math.cos(a / 24 * 6.283) * r, z = e.s.z + Math.sin(a / 24 * 6.283) * r;
      if (w.surfAt(x, z) !== Surf.Grass || w.groundAt(x, z) < 1) continue;
      if (w.service.some((sv: any) => Math.hypot(x - sv.x, z - sv.z) < sv.r + 50)) continue;
      spot = [x, z];
    }
    ok(!!spot, label + ': found open grass');
    if (spot) { e.s.x = spot[0]; e.s.z = spot[1]; e.s.y = w.groundAt(spot[0], spot[1]) + 2; e.spawnTime = m.t; }
  }
  if (opts.place) {
    const w = m.w;
    const f = opts.place === 'runwayEnd' ? w.airfields.find((a: any) => a.team === e.team) : w.airfields.find((a: any) => a.team !== e.team);
    // runway end: 0.45 of the length from the centre along the runway, outside every service circle
    const k = opts.place === 'runwayEnd' ? 0.45 : 0;
    const x = f.x + Math.sin(f.heading) * f.length * k, z = f.z + Math.cos(f.heading) * f.length * k;
    ok(opts.place !== 'runwayEnd' || !w.service.some((sv: any) => sv.team === e.team && Math.hypot(x - sv.x, z - sv.z) < sv.r), label + ': spot is outside the service circle');
    e.s.x = x; e.s.z = z; e.s.y = w.groundAt(x, z) + 2; e.spawnTime = m.t;
  }
  damage(e);
  const t0 = m.t;
  for (let i = 0; i < (opts.secs ?? 12) * TICK_HZ; i++) { send(opts.thrAt !== undefined && m.t - t0 >= opts.thrAt ? 0.7 : 0); m.step(DT); if (i === 2 * TICK_HZ) (matchCase as any).mid = { me: lastMe, flags: lastFlags }; }
  return { evs: evs.map((x) => ({ ...x, t: x.t - t0 })), e, mid: (matchCase as any).mid, lastMe, lastFlags };
}
{
  const r = matchCase('match medium', (e) => { e.hp = e.maxHp * 0.7; e.mods.wing = 0.5; })!;
  const done = r.evs.find((x) => x.a === 'done');
  ok(r.evs[0]?.a === 'start' && r.evs[0].g === 'medium', 'match: medium start event');
  ok(done && near(done.t, 5, 0.12), `match: medium done after 5 s (got ${done?.t.toFixed(2)})`);
  ok(r.e.hp === r.e.maxHp && r.e.mods.wing === 1, 'match: hp and wing restored');
  ok(r.mid.me?.lr?.[0] === 2 && r.mid.me.lr[1] > 2.5 && r.mid.me.lr[1] < 3.2, `match: HUD snapshot counts down (${JSON.stringify(r.mid.me?.lr)})`);
  ok((r.mid.flags & F.repair) && (r.mid.flags & F.repMed) && !(r.mid.flags & F.repMaj), 'match: snapshot flags say medium');
  ok(!(r.lastFlags & (F.repMed | F.repMaj)), 'match: grade flags cleared after the repair');
}
{
  const r = matchCase('match major', (e) => { e.hp = e.maxHp * 0.35; e.mods.engine = 0; e.fire = 6; }, { secs: 13 })!;
  const done = r.evs.find((x) => x.a === 'done');
  ok(done && near(done.t, 10, 0.12), `match: major done after 10 s (got ${done?.t.toFixed(2)})`);
  ok(r.e.alive && r.e.hp === r.e.maxHp && r.e.mods.engine === 1 && r.e.fire === 0, 'match: major restores, fire out');
}
{
  const r = matchCase('match minor', (e) => { e.hp = e.maxHp * 0.92; }, { secs: 1 })!;
  ok(r.evs[0]?.a === 'minor' && r.evs[0].t <= 0.06, `match: minor applied at once (t=${r.evs[0]?.t.toFixed(3)})`);
  ok(r.e.hp === r.e.maxHp, 'match: minor restored');
}
{
  const r = matchCase('match cancel', (e) => { e.hp = e.maxHp * 0.6; }, { thrAt: 2, secs: 8 })!;
  ok(r.evs.some((x) => x.a === 'cancel') && !r.evs.some((x) => x.a === 'done'), 'match: throttle up cancels');
}
{
  const r = matchCase('match grass', (e) => { e.hp = e.maxHp * 0.7; e.mods.control = 0.5; }, { grass: true })!;
  ok(!r.evs.some((x) => x.a === 'start' || x.a === 'done') && r.e.hp < r.e.maxHp, 'match: landed on open grass: no repair');
  ok(r.evs.filter((x) => x.a === 'noField').length === 1, 'match: grass stop sends the no-repair hint once');
  ok(r.e.alive, 'match: the grass landing spot itself is still fine (jet alive)');
}
{
  const r = matchCase('match runway end', (e) => { e.hp = e.maxHp * 0.7; e.mods.control = 0.5; }, { place: 'runwayEnd' })!;
  const done = r.evs.find((x) => x.a === 'done');
  ok(done && near(done.t, 5, 0.12), `match: stopped at the far end of the own runway: repaired in 5 s (got ${done?.t.toFixed(2)})`);
}
{
  const r = matchCase('match enemy field', (e) => { e.hp = e.maxHp * 0.7; }, { place: 'enemyField' })!;
  ok(!r.evs.some((x) => x.a === 'start' || x.a === 'done') && r.evs.some((x) => x.a === 'noField'), 'match: enemy airfield: no repair');
}

console.log(`${passes} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
