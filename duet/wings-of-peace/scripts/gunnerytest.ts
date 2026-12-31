// Naval gunnery checks: the fast elevation table agrees with the exact solver, mounts lay within their limits,
// and a shell fired from barrelMuzzle() along the barrel lands on the aim point (no dispersion applied).
// Usage: npx tsx scripts/gunnerytest.ts
import { Vector3 } from 'three';
import { SHIPS } from '../src/shared/vehicles';
import { aimMounts, barrelMuzzle, mountCanFire, mountGeom, newInput, newState, shellPitchFast, shellStep, shellSubsteps, solveShellPitch, SIM_DT } from '../src/shared/physics';
let fails = 0;
const check = (n: string, ok: boolean, info: unknown = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${n}${info !== '' ? ' — ' + JSON.stringify(info) : ''}`); if (!ok) fails++; };
void newInput;

// 1. table solver vs exact solver
for (const ship of SHIPS.filter((s) => s.cls === 'battleship')) {
  const w = ship.weapons.find((x) => x.kind === 'battery')!;
  if (w.kind !== 'battery') continue;
  let worst = 0;
  for (const sh of w.shells) for (const d of [2000, 8000, 15000, 22000]) for (const dy of [-20, 0, 30]) {
    const a = solveShellPitch(sh, d, dy, 0.785, 90), b = shellPitchFast(sh, d, dy, 0.785);
    if (a === null || b === null) { if ((a === null) !== (b === null)) worst = Math.max(worst, 1); continue; }
    worst = Math.max(worst, Math.abs(a - b));
  }
  check(`${ship.id}: table elevation within 0.3 mrad of the exact solver`, worst < 0.0003, { worst: +worst.toFixed(6) });
}

// 2. lay the guns and fire: impact lands on the aim point
function fly(o: Vector3, d: Vector3, vel: number, drag: number) {
  const p = { x: o.x, y: o.y, z: o.z, vx: d.x * vel, vy: d.y * vel, vz: d.z * vel };
  for (let t = 0; t < 4000; t++) {
    const sub = shellSubsteps(Math.hypot(p.vx, p.vy, p.vz)), h = SIM_DT / sub;
    for (let k = 0; k < sub; k++) { const y0 = p.y, x0 = p.x, z0 = p.z; shellStep(p, drag, h); if (p.y <= 0 && p.vy < 0) { const f = y0 / (y0 - p.y); return new Vector3(x0 + (p.x - x0) * f, 0, z0 + (p.z - z0) * f); } }
  }
  return null;
}
for (const ship of SHIPS.filter((s) => s.cls === 'battleship')) {
  const s = newState(ship, 0, 0, 0, 0.3);
  const target = new Vector3(Math.sin(1.2) * 14000, 0, Math.cos(1.2) * 14000);
  s.ax = target.x; s.ay = 0; s.az = target.z;
  for (let i = 0; i < 40 * 60; i++) aimMounts(s, ship, SIM_DT);
  const w = ship.weapons[0]; if (w.kind !== 'battery') continue;
  let worst = 0, fired = 0, limitsOk = true;
  w.turrets.forEach((m, mi) => {
    const g = mountGeom(ship, w, m), el = s.mountsP![0][mi];
    if (el < g.lo - 1e-6 || el > g.hi + 1e-6) limitsOk = false;
    if (!mountCanFire(s, ship, 0, mi)) return;
    for (let b = 0; b < m.barrels; b++) {
      const d = new Vector3(), o = barrelMuzzle(s, ship, 0, mi, b, new Vector3(), d);
      const hit = fly(o, d, w.shells[0].vel, w.shells[0].drag);
      if (hit) { fired++; worst = Math.max(worst, Math.hypot(hit.x - target.x, hit.z - target.z)); }
    }
  });
  check(`${ship.id}: laid guns land within 60 m of a 14 km aim point (${fired} barrels)`, fired > 0 && worst < 60, { worst: Math.round(worst), fired });
  check(`${ship.id}: elevations inside the mount limits`, limitsOk);
}
console.log(fails ? `\n${fails} check(s) failed` : '\nall checks passed');
process.exit(fails ? 1 : 0);
