// Smooth, believable flight paths: render interpolation between fixed physics steps, a trail of the path actually
// flown (adaptive samples, centripetal Catmull-Rom resampling for drawing), and snapshot interpolation for remote
// aircraft (cubic Hermite on position with velocity, slerp on attitude, bounded dead reckoning).
// No engine dependency: plain {x,y,z} / {x,y,z,w}.

import { add, addScaled, clamp, len, q4, qintegrate, qslerp, sub, v3, type Q4, type V3 } from './vec.ts';

// ------------------------------------------------------------------ fixed-step accumulator with interpolation
/**
 * Runs a simulation at a fixed rate whatever the frame rate is and hands back a blend factor, so the drawn pose
 * moves smoothly even when frames and physics steps do not line up (no stutter at 50, 75 or 144 Hz).
 */
export class FixedStep {
  acc = 0; h: number; maxSteps: number;
  constructor(h = 1 / 120, maxSteps = 24) { this.h = h; this.maxSteps = maxSteps; }
  /** Call once per frame; `step` runs 0..maxSteps times. Returns alpha in [0,1) for blending prev → current. */
  advance(dt: number, step: (h: number) => void) {
    this.acc = Math.min(this.acc + Math.max(0, dt), this.h * this.maxSteps);
    while (this.acc >= this.h) { step(this.h); this.acc -= this.h; }
    return this.acc / this.h;
  }
}

export interface Pose { pos: V3; q: Q4 }
/** Blend two poses (prev physics state → current) for drawing. */
export function blendPose(a: Pose, b: Pose, t: number, out: Pose = { pos: v3(), q: q4() }): Pose {
  out.pos.x = a.pos.x + (b.pos.x - a.pos.x) * t; out.pos.y = a.pos.y + (b.pos.y - a.pos.y) * t; out.pos.z = a.pos.z + (b.pos.z - a.pos.z) * t;
  qslerp(a.q, b.q, t, out.q);
  return out;
}

// ------------------------------------------------------------------ trail of the flown path
export interface TrailPoint { t: number; p: V3; v: V3; alpha: number; g: number }

/**
 * Records where the aircraft actually went. A sample is kept when the path has moved far enough or bent enough,
 * so straight flight costs few points and a cobra or kulbit keeps its shape. `smooth()` returns evenly spaced
 * points along a centripetal Catmull-Rom curve (no overshoot loops at sharp corners) for a ribbon or line.
 */
export class Trail {
  readonly pts: TrailPoint[] = [];
  seconds: number; minDist: number; maxAngle: number; maxPoints: number;
  constructor(seconds = 12, minDist = 6, maxAngle = 4 * Math.PI / 180, maxPoints = 600) { this.seconds = seconds; this.minDist = minDist; this.maxAngle = maxAngle; this.maxPoints = maxPoints; }
  clear() { this.pts.length = 0; this.head = null; }
  /** newest sample, not yet committed (keeps the trail attached to the aircraft between committed points) */
  head: TrailPoint | null = null;
  push(t: number, p: V3, v: V3, alpha = 0, g = 1) {
    const pt = { t, p: { x: p.x, y: p.y, z: p.z }, v: { x: v.x, y: v.y, z: v.z }, alpha, g };
    const last = this.pts[this.pts.length - 1];
    let commit = !last;
    if (last) {
      const d = Math.hypot(p.x - last.p.x, p.y - last.p.y, p.z - last.p.z);
      const lv = len(last.v), cv = len(v);
      const ang = lv > 1 && cv > 1 ? Math.acos(clamp((last.v.x * v.x + last.v.y * v.y + last.v.z * v.z) / (lv * cv), -1, 1)) : 0;
      commit = d >= this.minDist || ang >= this.maxAngle || t - last.t >= 0.5;
    }
    if (commit) { this.pts.push(pt); this.head = null; } else this.head = pt;
    this.trim(t);
  }
  private trim(t: number) {
    while (this.pts.length > 2 && (t - this.pts[0].t > this.seconds || this.pts.length > this.maxPoints)) this.pts.shift();
  }
  /** Evenly spaced points (spacing m) along the smoothed path, oldest first, with age 0..1 (1 = newest). */
  smooth(spacing = 4, out: { p: V3; age: number; alpha: number }[] = []) {
    out.length = 0;
    const P = this.head ? [...this.pts, this.head] : this.pts, n = P.length;
    if (n < 2) return out;
    const t0 = P[0].t, t1 = P[n - 1].t, span = Math.max(1e-6, t1 - t0);
    for (let i = 0; i < n - 1; i++) {
      const p0 = P[Math.max(0, i - 1)].p, p1 = P[i].p, p2 = P[i + 1].p, p3 = P[Math.min(n - 1, i + 2)].p;
      const segLen = Math.hypot(p2.x - p1.x, p2.y - p1.y, p2.z - p1.z);
      const steps = Math.max(1, Math.ceil(segLen / spacing));
      for (let k = 0; k < steps; k++) {
        const u = k / steps;
        out.push({ p: catmullRom(p0, p1, p2, p3, u), age: (P[i].t + (P[i + 1].t - P[i].t) * u - t0) / span, alpha: P[i].alpha + (P[i + 1].alpha - P[i].alpha) * u });
      }
    }
    out.push({ p: { ...P[n - 1].p }, age: 1, alpha: P[n - 1].alpha });
    return out;
  }
}

/** Centripetal Catmull-Rom (alpha = 0.5) between p1 and p2. */
export function catmullRom(p0: V3, p1: V3, p2: V3, p3: V3, u: number): V3 {
  const kt = (a: V3, b: V3) => Math.max(1e-4, Math.sqrt(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z)));
  const t0 = 0, t1 = t0 + kt(p0, p1), t2 = t1 + kt(p1, p2), t3 = t2 + kt(p2, p3);
  const t = t1 + (t2 - t1) * u;
  const L = (a: V3, b: V3, ta: number, tb: number) => {
    const w = (t - ta) / (tb - ta);
    return { x: a.x + (b.x - a.x) * w, y: a.y + (b.y - a.y) * w, z: a.z + (b.z - a.z) * w };
  };
  const A1 = L(p0, p1, t0, t1), A2 = L(p1, p2, t1, t2), A3 = L(p2, p3, t2, t3);
  const B1 = L(A1, A2, t0, t2), B2 = L(A2, A3, t1, t3);
  return L(B1, B2, t1, t2);
}

// ------------------------------------------------------------------ remote aircraft (network snapshots)
export interface Snapshot { t: number; p: V3; v: V3; q: Q4; w?: V3 }

/** Cubic Hermite position between two snapshots that carry velocity: C¹-continuous, follows curved paths. */
export function hermite(a: Snapshot, b: Snapshot, t: number, out: V3 = v3()): V3 {
  const h = Math.max(1e-4, b.t - a.t), s = clamp((t - a.t) / h, 0, 1);
  const s2 = s * s, s3 = s2 * s;
  const h00 = 2 * s3 - 3 * s2 + 1, h10 = s3 - 2 * s2 + s, h01 = -2 * s3 + 3 * s2, h11 = s3 - s2;
  out.x = h00 * a.p.x + h10 * h * a.v.x + h01 * b.p.x + h11 * h * b.v.x;
  out.y = h00 * a.p.y + h10 * h * a.v.y + h01 * b.p.y + h11 * h * b.v.y;
  out.z = h00 * a.p.z + h10 * h * a.v.z + h01 * b.p.z + h11 * h * b.v.z;
  return out;
}

/**
 * Buffer of received snapshots for one remote aircraft, drawn `delay` seconds in the past so there is nearly
 * always a snapshot on each side. When the next one is late, it dead-reckons for at most `maxExtrap` seconds
 * using velocity and body rates, then holds (no runaway). With post-stall flight the nose and the path differ, so
 * the snapshot must carry the velocity vector — the nose alone is not enough.
 */
export class SnapshotInterpolator {
  readonly buf: Snapshot[] = [];
  delay: number; maxExtrap: number; cap: number;
  constructor(delay = 0.1, maxExtrap = 0.25, cap = 32) { this.delay = delay; this.maxExtrap = maxExtrap; this.cap = cap; }
  push(s: Snapshot) {
    const b = this.buf;
    if (b.length && s.t <= b[b.length - 1].t) return; // out of order / duplicate
    b.push(s); if (b.length > this.cap) b.shift();
  }
  sample(now: number, out: Pose = { pos: v3(), q: q4() }): Pose | null {
    const b = this.buf, t = now - this.delay;
    if (!b.length) return null;
    while (b.length > 2 && b[1].t <= t) b.shift();
    const a = b[0], c = b[1];
    if (c && t <= c.t) {
      hermite(a, c, Math.max(t, a.t), out.pos);
      qslerp(a.q, c.q, clamp((t - a.t) / Math.max(1e-4, c.t - a.t), 0, 1), out.q);
      return out;
    }
    const last = c ?? a, dt = clamp(t - last.t, 0, this.maxExtrap);
    addScaled(last.p, last.v, dt, out.pos);
    out.q.x = last.q.x; out.q.y = last.q.y; out.q.z = last.q.z; out.q.w = last.q.w;
    if (last.w) qintegrate(out.q, last.w, dt);
    return out;
  }
}

// ------------------------------------------------------------------ path quality metrics (tests)
/** Largest jerk (m/s³) and angular-rate jump along sampled positions at fixed dt; used to catch steps / jitter. */
export function pathRoughness(ps: V3[], dt: number) {
  let maxJerk = 0;
  for (let i = 3; i < ps.length; i++) {
    const a1 = sub(add(ps[i], ps[i - 2]), add(ps[i - 1], ps[i - 1])), a0 = sub(add(ps[i - 1], ps[i - 3]), add(ps[i - 2], ps[i - 2]));
    const j = len(sub(a1, a0)) / (dt * dt * dt);
    maxJerk = Math.max(maxJerk, j);
  }
  return { maxJerk };
}
