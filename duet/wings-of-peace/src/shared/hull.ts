// Ship hull form shared by the 3D model and the hit tests, so shells strike the hull that is drawn.
// t runs 0 (stern) to 1 (bow) along the waterline length; y is height above the waterline; x is half-breadth.
import { clamp, smoothstep } from './noise';
import { VehicleDef } from './vehicles';

export interface HullForm {
  L: number; B: number; H: number; draft: number;
  /** extra deck height at the bow (sheer) and at the stern */
  bowSheer: number; sternSheer: number;
  /** stern width as a fraction of the beam (0 = pointed cruiser stern, 1 = full transom) */
  transom: number;
  /** rounded cruiser stern: the waterline closes on an ellipse over the stern taper instead of ending square */
  cruiser: boolean;
  /** where the bow taper starts (fraction of length) and how fine the entry is */
  bowStart: number; bowFine: number;
  /** where the stern taper ends */
  sternEnd: number;
  /** topside flare at the bow (fraction of breadth added at deck level) */
  flare: number;
  /** modern hulls: knuckle and bulbous bow */
  modern: boolean;
  /** bulbous bow (every modern hull, and Yamato among the battleships) */
  bulb: boolean;
  /** a wave in the sheer line amidships (Yamato) */
  sheerWave: number;
  /** stem rake: how far the deck-level stem leads the forefoot (fraction of length) */
  rake: number;
  /**
   * Optional sheer line per class: [station t (0 stern .. 1 bow), deck height above the waterline] pairs. When given
   * it replaces H/bowSheer/sternSheer, so a class can have its own freeboard (a low quarterdeck, a raised
   * forecastle, a long sheer run forward). Interpolated with a monotone cubic, so it never overshoots.
   */
  sheer?: [number, number][];
}

/** Monotone cubic (Fritsch-Carlson) through sorted points; flat beyond the ends. */
export function monoCubic(pts: [number, number][], x: number) {
  const n = pts.length;
  if (x <= pts[0][0]) return pts[0][1];
  if (x >= pts[n - 1][0]) return pts[n - 1][1];
  let i = 0; while (i < n - 2 && x > pts[i + 1][0]) i++;
  const sl = (k: number) => (pts[k + 1][1] - pts[k][1]) / (pts[k + 1][0] - pts[k][0]);
  const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], h = x1 - x0, u = (x - x0) / h;
  const m0 = harm(sl, i, n), m1 = harm(sl, i + 1, n);
  const h00 = 2 * u * u * u - 3 * u * u + 1, h10 = u * u * u - 2 * u * u + u, h01 = -2 * u * u * u + 3 * u * u, h11 = u * u * u - u * u;
  return h00 * y0 + h10 * h * m0 + h01 * y1 + h11 * h * m1;
}
/** Tangent at point k: harmonic mean of the neighbouring slopes (0 at a local extremum), one-sided at the ends. */
function harm(sl: (k: number) => number, k: number, n: number) {
  if (k === 0) return sl(0);
  if (k === n - 1) return sl(n - 2);
  const a = sl(k - 1), b = sl(k);
  return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
}

export function hullForm(def: VehicleDef): HullForm {
  const sh = def.shape as Record<string, number | string>;
  const bb = def.cls === 'battleship';
  const n = (k: string, d: number) => (typeof sh[k] === 'number' ? (sh[k] as number) : d);
  return {
    L: sh.L as number, B: sh.B as number, H: sh.H as number, draft: sh.draft as number,
    bowSheer: n('bowSheer', bb ? 4 : 3), sternSheer: n('sternSheer', 0), transom: n('transom', bb ? 0.55 : 0.75), cruiser: !!sh.cruiserStern,
    bowStart: n('bowStart', 0.62), bowFine: n('bowFine', 1.5), sternEnd: n('sternEnd', 0.12), flare: n('flare', 0.16),
    modern: !def.historic, bulb: sh.bulb === undefined ? !def.historic : !!sh.bulb, sheerWave: n('sheerWave', 0), rake: n('rake', def.historic ? 0.04 : 0.03),
    sheer: Array.isArray(sh.sheer) ? (sh.sheer as unknown as [number, number][]) : undefined,
  };
}

/**
 * Bow taper of the waterline: starts tangent to the parallel middle body like a smoothstep, but meets the stem at a
 * finite entrance angle (end slope 0.8 instead of 0). The plain smoothstep closed the last tenth of the length to a
 * needle a few decimetres wide, which read as a spike in plan and from the bow quarter on every hull.
 */
export function bowEntry(start: number, t: number) {
  const u = clamp((t - start) / (1 - start), 0, 1);
  return -2 * u * u * u + 3 * u * u + 0.8 * (u * u * u - u * u);
}
/** Half-breadth at the waterline at station t. */
export function hullHalfBeam(h: HullForm, t: number) {
  const bowF = bowEntry(h.bowStart, t), sternF = smoothstep(h.sternEnd, 0, t);
  const aft = h.cruiser ? Math.max(h.transom, Math.sqrt(1 - Math.pow(clamp((h.sternEnd - t) / h.sternEnd, 0, 1), 2))) : 1 - sternF * (1 - h.transom);
  return Math.max(0.15, (h.B / 2) * (1 - Math.pow(bowF, h.bowFine) * 0.97) * aft);
}
/** Deck (gunwale) height at station t. */
export function hullDeckY(h: HullForm, t: number) {
  if (h.sheer) return monoCubic(h.sheer, t);
  const aft = t < 0.1 ? -0.4 * (1 - t / 0.1) : 0;
  const wave = h.sheerWave ? -h.sheerWave * Math.sin(clamp((t - 0.25) / 0.45, 0, 1) * Math.PI) : 0;
  return h.H + h.bowSheer * Math.pow(Math.max(0, t - 0.55) / 0.45, 2) + h.sternSheer * Math.pow(Math.max(0, 0.25 - t) / 0.25, 2) + aft + wave;
}
/** Keel depth (negative) at station t. */
export function hullKeelY(h: HullForm, t: number) {
  const sternF = smoothstep(h.sternEnd, 0, t);
  return -h.draft * (1 - smoothstep(0.86, 1, t) * 0.85) * (1 - sternF * 0.45);
}
/** Half-breadth of the hull side at station t and height y (between keel and deck). */
export function hullX(h: HullForm, t: number, y: number) {
  const hb = hullHalfBeam(h, t), deckY = hullDeckY(h, t), keelY = hullKeelY(h, t);
  const bowF = smoothstep(h.bowStart, 1, t);
  let x: number;
  if (y < 0) { const d = y / keelY; x = hb * (1 - Math.pow(clamp(d, 0, 1), 3) * 0.9); }
  else x = hb * (1 + h.flare * bowF * Math.pow(clamp(y / deckY, 0, 1), h.modern ? 2.5 : 1.4)) + (h.modern ? bowF * h.B * 0.02 * smoothstep(0.55, 0.75, y / deckY) : 0);
  if (h.bulb && y < 0 && t > 0.9) {
    const bt = smoothstep(0.9, 0.97, t), d = y / keelY;
    x = Math.max(x, h.B * 0.075 * bt * Math.sin(Math.PI * Math.min(1, Math.max(0, (d - 0.25) / 0.75))));
  }
  return t >= 1 ? 0 : x;
}

/**
 * First point where the segment a→b (hull coordinates: x across, y up from the waterline, z forward) enters the
 * hull volume. Returns the segment parameter and whether it came through the deck or the side, or null.
 */
export function segHull(h: HullForm, ax: number, ay: number, az: number, bx: number, by: number, bz: number): { t: number; deck: boolean; side: number } | null {
  const len = Math.hypot(bx - ax, by - ay, bz - az);
  const n = Math.max(2, Math.ceil(len / 0.8));
  const inside = (x: number, y: number, z: number) => {
    const t = (z + h.L / 2) / h.L;
    if (t < 0 || t > 1) return false;
    if (y > hullDeckY(h, t) || y < hullKeelY(h, t)) return false;
    return Math.abs(x) <= hullX(h, t, y);
  };
  let prev = 0;
  for (let i = 1; i <= n; i++) {
    const u = i / n, x = ax + (bx - ax) * u, y = ay + (by - ay) * u, z = az + (bz - az) * u;
    if (!inside(x, y, z)) { prev = u; continue; }
    // refine the entry point between the last outside sample and this one
    let lo = prev, hi = u;
    for (let k = 0; k < 8; k++) {
      const m = (lo + hi) / 2;
      if (inside(ax + (bx - ax) * m, ay + (by - ay) * m, az + (bz - az) * m)) hi = m; else lo = m;
    }
    const ox = ax + (bx - ax) * lo, oy = ay + (by - ay) * lo, oz = az + (bz - az) * lo;
    const t = clamp((oz + h.L / 2) / h.L, 0, 1);
    const deck = oy >= hullDeckY(h, t) - 0.05;
    return { t: hi, deck, side: Math.sign(ox) || 1 };
  }
  return null;
}
