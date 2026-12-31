// Scripted test pilots: they move only the stick, rudder, throttle and the post-stall switch, like a player would,
// and read back what the aircraft did. Used by the capability matrix and the regression tests.
import { FlightBody, type FlightInput } from '../src/body.ts';
import { LOADS, type LoadName } from '../src/profile.ts';
import { ManeuverWatch, type ManeuverName } from '../src/maneuvers.ts';
import { DEG, eulerYXZ, fromEulerYXZ, clamp, rotate } from '../src/vec.ts';
import { gameAero } from './gameaero.ts';

export interface Trace { t: number[]; x: number[]; y: number[]; z: number[]; alpha: number[]; V: number[]; pitch: number[]; nz: number[]; q: number[][] }
export interface Result {
  id: string; load: LoadName; man: string; ok: boolean; peakAlpha: number; minV: number; turn: number; altLoss: number;
  duration: number; recovered: boolean; seen: ManeuverName[]; maxNz: number; nan: boolean; trace: Trace; note?: string;
}

type Pilot = (s: { t: number; b: FlightBody; ph: { n: number; t0: number; [k: string]: number } }) => FlightInput | null;

export function fly(id: string, load: LoadName, man: string, V0: number, alt: number, pilot: Pilot, tMax = 20, hz = 60): Result {
  const b = new FlightBody(gameAero(id), LOADS[load]);
  b.reset({ x: 0, y: alt, z: 0 }, fromEulerYXZ(0, 0, 0), { x: 0, y: 0, z: V0 }, 0.8);
  // settle into trimmed level flight first (1.5 s, neutral stick)
  for (let i = 0; i < 90; i++) b.step({ pitch: 0, roll: 0, yaw: 0, throttle: 0.85, ab: false, pst: false }, 1 / 60);
  b.pos.x = 0; b.pos.z = 0; b.pos.y = alt;
  const w = new ManeuverWatch();
  const trace: Trace = { t: [], x: [], y: [], z: [], alpha: [], V: [], pitch: [], nz: [], q: [] };
  const ph = { n: 0, t0: 0 } as { n: number; t0: number; [k: string]: number };
  let peak = 0, minV = 1e9, maxNz = 0, nan = false, recoveredAt = -1, track0 = b.out.track, maxTurn = 0, minY = alt;
  const dt = 1 / hz;
  for (let i = 0; i < tMax * hz; i++) {
    const t = i * dt;
    const inp = pilot({ t, b, ph });
    if (!inp) break;
    const o = b.step(inp, dt);
    if (![b.pos.x, b.pos.y, b.pos.z, b.vel.x, b.q.w, o.alpha].every(Number.isFinite)) { nan = true; break; }
    w.update(o, { pitch: b.w.y, yaw: b.w.z }, b.pos.y, dt, b.p.aStall);
    peak = Math.max(peak, Math.abs(o.alpha)); minV = Math.min(minV, o.V); maxNz = Math.max(maxNz, o.nz); minY = Math.min(minY, b.pos.y);
    if (o.V > 8 && peak > b.p.aStall) maxTurn = Math.max(maxTurn, Math.abs(Math.atan2(Math.sin(o.track - track0), Math.cos(o.track - track0))));
    if (peak > b.p.aStall + 10 * DEG && recoveredAt < 0 && Math.abs(o.alpha) < 25 * DEG && Math.abs(b.w.y) < 0.3 && Math.abs(b.w.z) < 0.3) recoveredAt = t;
    if (i % 3 === 0) {
      const e = eulerYXZ(b.q);
      trace.t.push(+t.toFixed(3)); trace.x.push(+b.pos.x.toFixed(2)); trace.y.push(+b.pos.y.toFixed(2)); trace.z.push(+b.pos.z.toFixed(2));
      trace.alpha.push(+(o.alpha / DEG).toFixed(1)); trace.V.push(+o.V.toFixed(1)); trace.pitch.push(+(e.pitch / DEG).toFixed(1)); trace.nz.push(+o.nz.toFixed(2));
      (trace as any).extra ??= []; (trace as any).extra.push(`P${(b.w.x/DEG).toFixed(0)} Q${(b.w.y/DEG).toFixed(0)} R${(b.w.z/DEG).toFixed(0)} b${(o.beta/DEG).toFixed(0)} trk${(o.track/DEG).toFixed(0)} e${o.elev.toFixed(2)} a${o.ail.toFixed(2)} r${o.rud.toFixed(2)} ny${(o.nozY/DEG).toFixed(1)} np${(o.nozP/DEG).toFixed(1)}`);
      trace.q.push([+b.q.x.toFixed(4), +b.q.y.toFixed(4), +b.q.z.toFixed(4), +b.q.w.toFixed(4)]);
    }
    if (b.pos.y < 30) { nan = false; break; }
  }
  return { id, load, man, ok: false, peakAlpha: peak / DEG, minV, turn: maxTurn / DEG, altLoss: alt - minY, duration: 0, recovered: recoveredAt >= 0,
    seen: w.events.map(e => e.name), maxNz, nan, trace };
}

const I = (pitch: number, roll = 0, yaw = 0, throttle = 0.8, ab = false, pst = true): FlightInput => ({ pitch, roll, yaw, throttle, ab, pst });

/** Cobra: from level flight at entry speed, full aft stick until the nose stops rising, then release. */
export function cobra(id: string, load: LoadName) {
  const vs = gameAero(id).stall;
  const r = fly(id, load, 'cobra', Math.min(2.35 * vs, 125), 1500, ({ t, b, ph }) => {
    if (ph.n === 0) { if (t > 0.2) { ph.n = 1; ph.t0 = t; } return I(0, 0, 0, 0.8); }
    if (ph.n === 1) { if ((t - ph.t0 > 0.6 && b.w.y < 0.02) || t - ph.t0 > 3.5) { ph.n = 2; ph.t0 = t; } return I(1, 0, 0, 0.8); }
    if (t - ph.t0 > 8) return null;
    return I(0, 0, 0, 0.9);
  });
  r.ok = r.peakAlpha >= 70 && r.turn < 25 && r.recovered && !r.nan && r.altLoss < 350;
  return r;
}

/** Bell: pull to a near-vertical climb, cut the throttle, let speed die and the tail slide back, then recover. */
export function bell(id: string, load: LoadName) {
  const r = fly(id, load, 'bell', 170, 1500, ({ t, b, ph }) => {
    const e = eulerYXZ(b.q), pitch = e.pitch;
    if (ph.n === 0) { if (pitch > 78 * DEG) { ph.n = 1; ph.t0 = t; } return I(clamp(1.2 * (85 * DEG - pitch) + 0.3, 0, 1), 0, 0, 1, true, false); }
    if (ph.n === 1) { if (b.out.V < 6 || t - ph.t0 > 14) { ph.n = 2; ph.t0 = t; } return I(clamp((84 * DEG - pitch) * 2, -0.4, 0.4), 0, 0, 0.25, false, true); }
    if (ph.n === 2) { if (t - ph.t0 > 4) { ph.n = 3; ph.t0 = t; } return I(0, 0, 0, 0.3, false, true); }
    if (t - ph.t0 > 10) return null;
    return I(pitch < -40 * DEG ? 0.6 : 0, 0, 0, 1, false, false);
  }, 32);
  r.ok = r.minV < 15 && r.peakAlpha > 110 && r.recovered && !r.nan;
  return r;
}

/** Herbst (J-turn): pull to high AoA at low speed, roll around the velocity vector until the nose points back,
 * then unload with afterburner so thrust reverses the flight path. */
export function herbst(id: string, load: LoadName) {
  const vs = gameAero(id).stall;
  const r = fly(id, load, 'herbst', Math.min(2.2 * vs, 118), 1500, ({ t, b, ph }) => {
    const f = rotate(b.q, { x: 0, y: 0, z: 1 });
    const noseTurn = Math.abs(Math.atan2(f.x, f.z));
    if (ph.n === 0) { if (t > 0.2) { ph.n = 1; ph.t0 = t; } return I(0, 0, 0, 1, true); }
    if (ph.n === 1) { if (b.out.alpha > 55 * DEG || t - ph.t0 > 3) { ph.n = 2; ph.t0 = t; } return I(1, 0, 0, 1, true); }
    if (ph.n === 2) {
      // bank the lift / thrust plane to about 80° and hold it there while the high AoA turns the path round
      const L = FlightBody.liftDir(b.q, b.vel);
      const turned = Math.abs(Math.atan2(Math.sin(b.out.track), Math.cos(b.out.track)));
      if (turned > 140 * DEG || t - ph.t0 > 8) { ph.n = 3; ph.t0 = t; }
      return I(0.72, clamp((L.y - 0.17) * 4, -1, 1), 0, 1, true);
    }
    if (t - ph.t0 > 9) return null;
    return I(0.1, 0, 0, 1, true);
  });
  r.ok = r.turn >= 150 && r.peakAlpha > 60 && r.recovered && !r.nan;
  return r;
}

/** Kulbit: full aft stick and afterburner held from slow level flight; the nose should go all the way round. */
export function kulbit(id: string, load: LoadName) {
  let turned = 0;
  const r = fly(id, load, 'kulbit', 105, 1500, ({ t, b, ph }) => {
    if (ph.n === 0) { if (t > 0.2) { ph.n = 1; ph.t0 = t; } return I(0, 0, 0, 1, true); }
    if (ph.n === 1) { turned += b.w.y / 60; if (turned > 345 * DEG || t - ph.t0 > 7) { ph.n = 2; ph.t0 = t; } return I(1, 0, 0, 1, true); }
    if (t - ph.t0 > 8) return null;
    return I(0, 0, 0, 1, true);
  });
  r.note = `pitched ${Math.round(turned / DEG)}°`;
  r.ok = turned > 330 * DEG && r.recovered && !r.nan;
  return r;
}

/** Falling leaf: hold a high AoA with half/three-quarter stick and walk the rudder left/right. */
export function leaf(id: string, load: LoadName) {
  let flips = 0, last = 0, aSum = 0, n = 0, peakR = 0;
  const vs = gameAero(id).stall;
  const r = fly(id, load, 'leaf', 1.6 * vs, 2500, ({ t, b, ph }) => {
    if (t > 11) return null;
    if (t > 1.5) {
      aSum += b.out.alpha; n++; peakR = Math.max(peakR, Math.abs(b.w.z));
      const s = Math.abs(b.w.z) > 12 * DEG ? Math.sign(b.w.z) : 0; if (s && last && s !== last) flips++; if (s) last = s;
    }
    if (t > 9.5) return I(0, 0, 0, 0.7);
    const rud = t < 1.5 ? 0 : Math.floor((t - 1.5) / 1.3) % 2 ? -1 : 1;
    return I(0.62, 0, rud, 0.6);
  }, 12);
  const mean = n ? aSum / n / DEG : 0;
  r.note = `mean α ${mean.toFixed(0)}°, ${flips} yaw reversals, yaw ±${Math.round(peakR / DEG)}°/s`;
  r.ok = mean > 32 && flips >= 3 && !r.nan;
  return r;
}

export const MANEUVERS = { cobra, bell, herbst, kulbit, leaf };
