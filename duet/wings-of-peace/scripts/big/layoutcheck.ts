// Where a match on the 200 km map starts and what it fights for: dry level ground, deep enough water, routes that exist.
// Usage: MAPS_DIR=/path/to/maps npx tsx scripts/big/layoutcheck.ts
import { openWorld } from './open';
import { Surf } from '../../src/shared/world';
import { findGroundPath, findShipPath } from '../../src/shared/nav';
let fails = 0;
const check = (ok: boolean, what: string) => { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + what); };
const w = openWorld();
const f1 = (v: number) => v.toFixed(1);
const slope = (x: number, z: number, r: number) => { let a = 1e9, b = -1e9; for (let i = 0; i < 12; i++) { const h = w.heightAt(x + Math.cos(i * .5236) * r, z + Math.sin(i * .5236) * r); a = Math.min(a, h); b = Math.max(b, h); } return b - a; };
for (const a of w.airfields) {
  let lo = 1e9, hi = -1e9, blocked = 0, other = 0; const s = Math.sin(a.heading), c = Math.cos(a.heading);
  for (let u = -a.length / 2; u <= a.length / 2; u += 10) for (const v of [-a.width / 2 + 2, 0, a.width / 2 - 2]) {
    const x = a.x + s * u + c * v, z = a.z + c * u - s * v, h = w.heightAt(x, z); lo = Math.min(lo, h); hi = Math.max(hi, h);
    if (w.buildingTopNear(x, z, 4) > h) blocked++;
    if (w.surfAt(x, z) !== Surf.Runway && w.surfAt(x, z) !== Surf.Concrete) other++;
  }
  check(hi - lo < 0.6 && Math.abs(lo - a.y) < 0.6 && !blocked, `runway ${Math.round(a.x)},${Math.round(a.z)} side ${a.team}: heights ${f1(lo)}..${f1(hi)}, set ${a.y}, buildings on it ${blocked}, other surface ${other}`);
}
w.spawns.forEach((sp, team) => {
  sp.ground.forEach((g, i) => { const h = w.heightAt(g.x, g.z); check(h > 0.4 && slope(g.x, g.z, 6) < 2.2 && w.circleClear(g.x, h, g.z, 4), `side ${team} ground slot ${i}: ${f1(h)} m, unevenness ${f1(slope(g.x, g.z, 6))}, clear ${w.circleClear(g.x, h, g.z, 4)}`); });
  sp.naval.forEach((g, i) => {
    let top = -1e9; for (const r of [0, 60, 150]) for (let k = 0; k < 8; k++) top = Math.max(top, w.heightAt(g.x + Math.cos(k * .785) * r, g.z + Math.sin(k * .785) * r));
    check(top < -14, `side ${team} ship slot ${i}: least depth within 150 m ${f1(-top)} m`);
  });
  sp.air.forEach((g, i) => check(g.y > w.heightAt(g.x, g.z) + 800, `side ${team} air slot ${i}: ${g.y} m, ground ${f1(w.heightAt(g.x, g.z))}`));
  for (const c of w.captures) {
    const go = (g: { x: number; z: number }, i: number, f: () => ArrayLike<number> | null, kind: string) => {
      const t0 = performance.now(), p = f(); check(!!p, `side ${team} ${kind} ${i} to ${c.id} ${c.name}: ${p ? p.length / 2 + ' points' : 'no route'} (${f1(performance.now() - t0)} ms)`);
    };
    if (c.kind === 'land') sp.ground.forEach((g, i) => go(g, i, () => findGroundPath(w, g.x, g.z, c.x, c.z, i ? 400000 : undefined), 'tank'));
    else sp.naval.forEach((g, i) => go(g, i, () => findShipPath(w, g.x, g.z, c.x, c.z), 'ship'));
  }
});
for (const c of w.captures) { const h = w.heightAt(c.x, c.z); check(c.kind === 'land' ? h > 0.3 : h < -14, `${c.id} ${c.name} (${c.kind}): height ${f1(h)}`); }
console.log(fails ? `${fails} failed` : 'all passed'); process.exit(fails ? 1 : 0);
