// New wing numbers for a published wing area, as used in pass 31. Two ways, both keeping the centroid of the wing's
// area (carried in to the axis) at the same station, so the wing stays where it was along the fuselage:
//  - with "le" and "te" (published sweep angles, degrees, positive swept back): a straight panel with those edges;
//  - without: every chord scaled about its quarter-chord point, then the panel slid back to the old centroid.
// Prints spec values (metres, before the airframe's length scale) to copy into models_air.ts. A spec built through
// stretchZ (the J-20) needs them divided by its stretch factor.
// usage: npx tsx scripts/wingfit.ts '[{"kind":"f22","A":78.04,"le":42,"te":-17},{"kind":"gripen","A":25.54}]'
import { airSpec, lengthScale } from '../src/client/render/models_air';
const D = Math.PI / 180;
type W = { x0: number; x1: number; le0: number; le1: number; c0: number; c1: number; kinks?: [number, number, number][] };
/** Both sides' area with the root segment carried in to the axis, and the centroid of mid-chord stations; model units. */
const area = (w: W, k: number) => {
  const p: [number, number, number][] = [[w.x0, w.le0, w.c0], ...(w.kinks ?? []).map(([s, le, c]) => [w.x0 + s * (w.x1 - w.x0), le, c] as [number, number, number]), [w.x1, w.le1, w.c1]];
  const at = (x: number) => { let i = 0; while (i < p.length - 2 && x > p[i + 1][0]) i++; const t = (x - p[i][0]) / (p[i + 1][0] - p[i][0]); return [p[i][1] + t * (p[i + 1][1] - p[i][1]), p[i][2] + t * (p[i + 1][2] - p[i][2])]; };
  const N = 4000; let a = 0, m = 0;
  for (let j = 0; j < N; j++) { const x = (j + 0.5) * w.x1 / N, [le, c] = at(x); a += c * w.x1 / N; m += c * (le + c / 2) * w.x1 / N; }
  return { A: 2 * k * a, zc: k * m / a };
};
const r = (x: number) => +x.toFixed(3);
for (const job of JSON.parse(process.argv[2])) {
  const s = airSpec(job.kind) as unknown as { wings: (W & { crank?: number })[] }, k = lengthScale(airSpec(job.kind)), w: W = s.wings.find((x) => !x.crank)!;
  const before = area(w, k);
  let out: W;
  if (job.le !== undefined) {
    const tl = Math.tan(job.le * D), tt = Math.tan(job.te * D), g = tl - tt, x1 = w.x1;
    const C = (job.A / 2 + g * x1 * x1 / 2) / x1; // chord at the axis, model units
    const N = 400; let num = 0, den = 0;
    for (let i = 0; i < N; i++) { const x = (i + 0.5) * x1 / N, c = C - g * x; num += c * (x * tl + c / 2); den += c; }
    const a = before.zc - num / den; // leading edge at the axis
    const LE = (x: number) => a + x * tl, CH = (x: number) => C - g * x;
    out = { x0: w.x0, x1, le0: LE(w.x0) / k, le1: LE(x1) / k, c0: CH(w.x0) / k, c1: CH(x1) / k };
  } else {
    const f = job.A / before.A;
    const q = (le: number, c: number) => [le + (1 - f) * c / 4, f * c];
    const [le0, c0] = q(w.le0, w.c0), [le1, c1] = q(w.le1, w.c1);
    out = { ...w, le0, c0, le1, c1, kinks: w.kinks?.map(([s, le, c]) => [s, ...q(le, c)] as [number, number, number]) };
    const d = (before.zc - area(out, k).zc) / k;
    out = { ...out, le0: out.le0 + d, le1: out.le1 + d, kinks: out.kinks?.map(([s, le, c]) => [s, le + d, c] as [number, number, number]) };
  }
  const after = area(out, k);
  console.log(job.kind, 'k', r(k), 'area', r(before.A), '->', r(after.A), 'centroid', r(before.zc), '->', r(after.zc), JSON.stringify({ le0: r(out.le0), le1: r(out.le1), c0: r(out.c0), c1: r(out.c1), kinks: out.kinks?.map((x) => x.map(r)) }));
}
