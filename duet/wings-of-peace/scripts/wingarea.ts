// Drawn wing area of every aircraft model, from its spec planform as built (chords scaled with the airframe's length
// scale), against a published wing area. Prints, per type: the exposed area of both wing panels (outer folding
// panels included), the same panels' trapezoid carried in to the centreline (the usual reference area: leading and
// trailing edges of the root segment extended to the aircraft's axis), and the leading-edge extensions or gloves;
// `diff` compares the published figure with the basis named for that type.
// usage: npx tsx scripts/wingarea.ts [scripts/wingarea-ref.json]   (published areas: { "<spec kind>": { "area": m2, "src": "..." } })
import { readFileSync } from 'node:fs';
import { airSpec, lengthScale } from '../src/client/render/models_air';
import { ALL_VEHICLES } from '../src/shared/vehicles';

type Surf = { x0: number; x1: number; le0: number; le1: number; c0: number; c1: number; kinks?: [number, number, number][]; swing?: { px: number }; crank?: number };
/** Spanwise stations [x, le, chord] of a panel, root to tip (kinks are fractions of the span). */
const stations = (w: Surf): [number, number, number][] => [[w.x0, w.le0, w.c0], ...(w.kinks ?? []).map(([s, le, c]) => [w.x0 + s * (w.x1 - w.x0), le, c] as [number, number, number]), [w.x1, w.le1, w.c1]];
/** One side's area between root and tip (trapezoids between stations). */
const panel = (w: Surf) => { const p = stations(w); let a = 0; for (let i = 1; i < p.length; i++) a += ((p[i][2] + p[i - 1][2]) / 2) * (p[i][0] - p[i - 1][0]); return a; };
/** One side's area with the root segment's chord carried linearly in to the axis (x = 0). */
const toAxis = (w: Surf, x0: number) => {
  const p = stations(w); const [a, b] = [p[0], p[1]];
  const cAxis = a[2] + (a[2] - b[2]) * (a[0] - x0) / (b[0] - a[0]);
  return panel(w) + ((cAxis + a[2]) / 2) * (a[0] - x0);
};

const ref: Record<string, { area: number; src: string }> = process.argv[2] ? JSON.parse(readFileSync(process.argv[2], 'utf8')) : {};
const kinds = [...new Set(ALL_VEHICLES.filter((v) => v.cls === 'jet').map((v) => (v.shape as { kind: string }).kind))];
const rows: Record<string, unknown>[] = [];
for (const kind of kinds) {
  const s = airSpec(kind) as unknown as { wings: Surf[]; lex?: Surf; L: number };
  const k = lengthScale(airSpec(kind));
  const main = s.wings.find((w) => !w.crank)!;
  // a swing wing's panel starts at its pivot; the area inboard of the pivot is the glove (lex)
  const rootX = main.swing ? main.swing.px : main.x0;
  const shift = main.swing ? { ...main, x0: main.x0 + rootX, x1: main.x1 + rootX, kinks: main.kinks } : main;
  const outer = s.wings.filter((w) => w.crank).reduce((a, w) => a + panel(w), 0);
  const exposed = 2 * k * (panel(shift) + outer);
  const axis = main.swing ? NaN : 2 * k * (toAxis(main, 0) + outer);
  const lex = s.lex ? 2 * k * panel(s.lex) : 0;
  const r = ref[kind];
  // where the extensions run out to the wing root (Flankers, the F-14's glove) the published figure matches the
  // exposed panels plus the extensions; elsewhere the panels carried in to the axis
  const blended = !!s.lex && (Math.abs(s.lex.x1 - rootX) < 0.05);
  const best = blended || Number.isNaN(axis) ? exposed + lex : axis;
  // sweep of the main panel's edges (outermost segment for a kinked panel), degrees, positive swept back
  const st = stations(main), [p0, p1] = [st[st.length - 2], st[st.length - 1]];
  // (stations along the length are drawn k times their spec value, spans as given)
  const leSweep = Math.atan2(k * (p1[1] - p0[1]), p1[0] - p0[0]) * 180 / Math.PI, teSweep = Math.atan2(k * (p1[1] + p1[2] - p0[1] - p0[2]), p1[0] - p0[0]) * 180 / Math.PI;
  rows.push({ kind, k: +k.toFixed(3), le: +leSweep.toFixed(1), te: +teSweep.toFixed(1), exposed: +exposed.toFixed(1), toAxis: Number.isNaN(axis) ? null : +axis.toFixed(1), lex: +lex.toFixed(1), basis: blended || Number.isNaN(axis) ? 'exposed+lex' : 'toAxis', published: r?.area ?? null, diff: r ? `${((best / r.area - 1) * 100).toFixed(1)}%` : null, src: r?.src ?? null });
}
console.table(rows.map(({ src, ...x }) => x));
if (process.env.JSON) console.log(JSON.stringify(rows));
