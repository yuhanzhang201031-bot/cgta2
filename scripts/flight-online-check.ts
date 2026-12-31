/** Online post-stall flight: a client flies a cobra with the physics model and sends its state (now with the
 * velocity vector) every tick, as the browser does. Checks that the server keeps the real flight path (not the nose),
 * puts it in the snapshot other players receive, still accepts older 18-field clients, and caps a forged velocity.
 * Run: npx tsx scripts/flight-online-check.ts */
import { Vector3 } from 'three';
import { Match, TICK_HZ } from '../src/shared/match';
import { VEHICLES } from '../src/shared/vehicles';
import { F } from '../src/shared/protocol';
import { newInput, forwardOf } from '../src/shared/physics';
import { PhysicsFlight } from '../src/shared/flight/v165';
let fails = 0;
const check = (name: string, ok: boolean, info = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${info ? ' - ' + info : ''}`); if (!ok) fails++; };
const opts = { name: 't', map: 'pacific', mode: 'air', objective: 'tdm', isPublic: false, maxPlayers: 2, teamSize: 1, bots: false, difficulty: 'normal', timeLimit: 900 } as any;
const snaps: any[] = [];
const m = new Match(opts, (pid: number, msg: any) => { if (pid === 2 && msg?.t === 'snap') snaps.push(msg); });
const pa = m.addPlayer(1, 'A'); pa.team = 0;
const pb = m.addPlayer(2, 'B'); pb.team = 1;
const e = m.spawnPlayer(pa, 'su35', 0, 'air' as any)!; e.protectUntil = 0;
const def = VEHICLES.su35, s: any = JSON.parse(JSON.stringify({ ...e.s, q: undefined })); s.q = e.s.q.clone();
s.y = 1500; s.gear = false; s.onGround = false; s.thr = .8; s.speed = 112;
const f0 = forwardOf(s.q, new Vector3()); s.vx = f0.x * s.speed; s.vy = f0.y * s.speed; s.vz = f0.z * s.speed;
const pf = new PhysicsFlight(def, 'half'); pf.pst = true;
const inp = newInput(); inp.throttle = .8;
const dt = 1 / TICK_HZ;
let worstDir = 0, maxNoseOff = 0, snapV = 0, maxNoz = 0, snapNoz = 0, maxSnapNoz = 0;
for (let i = 0; i < 7 * TICK_HZ; i++) {
  const t = i * dt; inp.pitch = t > 0.5 && t < 2.5 ? 1 : 0;
  pf.step(s, inp, dt, m.w);
  const fl = (s.gear ? F.gear : 0) | (s.ab ? F.ab : 0);
  m.applyState(pa, { t: 'st', trig: 0, ws: 0, d: [s.x, s.y, s.z, s.q.x, s.q.y, s.q.z, s.q.w, s.speed, 0, 0, s.ax, s.ay, s.az, s.thr, s.cp, s.cr, s.cy, fl, s.vx, s.vy, s.vz, s.nzp ?? 0, s.nzy ?? 0] });
  maxNoz = Math.max(maxNoz, Math.abs(s.nzp ?? 0));
  m.step(dt);
  // the server's flight path vs the client's, and how far the nose is off that path
  const cv = new Vector3(s.vx, s.vy, s.vz), sv = new Vector3(e.s.vx, e.s.vy, e.s.vz);
  if (cv.length() > 5) worstDir = Math.max(worstDir, cv.angleTo(sv));
  maxNoseOff = Math.max(maxNoseOff, forwardOf(s.q, new Vector3()).angleTo(cv));
}
check('server keeps the flown path during a cobra', worstDir < 0.03, `nose up to ${(maxNoseOff * 57.3).toFixed(0)}° off the path, server path error ${(worstDir * 57.3).toFixed(2)}°`);
for (const sn of snaps) for (const row of sn.e) if (row[0] === e.id && Array.isArray(row[28])) snapV++;
check('other players receive the velocity in the snapshot', snapV > 0 && snaps.length > 0, `${snapV} of ${snaps.length} snapshots`);
for (const sn of snaps) for (const row of sn.e) if (row[0] === e.id && Array.isArray(row[29])) { snapNoz++; maxSnapNoz = Math.max(maxSnapNoz, Math.abs(row[29][0])); }
check('other players receive the nozzle angles (thrust vectoring art)', snapNoz > 0 && maxNoz > 0.1 && Math.abs(maxSnapNoz - maxNoz) < 0.02, `${snapNoz} snapshots, client nozzle up to ${(maxNoz * 57.3).toFixed(1)}°, snapshot up to ${(maxSnapNoz * 57.3).toFixed(1)}°`);
// an older client (18 fields) still works: velocity rebuilt from the nose
{
  const f = forwardOf(e.s.q, new Vector3());
  m.applyState(pa, { t: 'st', trig: 0, ws: 0, d: [e.s.x, e.s.y, e.s.z, e.s.q.x, e.s.q.y, e.s.q.z, e.s.q.w, 150, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0] });
  const v = new Vector3(e.s.vx, e.s.vy, e.s.vz);
  check('older 18-field client still accepted', Math.abs(v.length() - 150) < 0.01 && v.angleTo(f) < 1e-4);
}
// a forged velocity is capped like the speed
{
  m.applyState(pa, { t: 'st', trig: 0, ws: 0, d: [e.s.x, e.s.y, e.s.z, e.s.q.x, e.s.q.y, e.s.q.z, e.s.q.w, 150, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 99999, 0] });
  const maxV = (def.abSpeed ?? def.maxSpeed) * 1.5 + 40;
  check('forged velocity capped', Math.hypot(e.s.vx, e.s.vy, e.s.vz) <= maxV + 1e-6 && e.s.speed <= maxV + 1e-6, `${Math.hypot(e.s.vx, e.s.vy, e.s.vz).toFixed(0)} m/s ≤ ${maxV.toFixed(0)}`);
}
console.log(fails ? `${fails} FAIL` : 'all checks passed'); if (fails) process.exitCode = 1;
