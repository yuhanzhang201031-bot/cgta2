// Minimal vector / quaternion maths with no engine dependency, so the flight model runs the same in the V165
// client, the server, a future engine core, Node tests and a worker. Structural types: a three.js Vector3 or
// Quaternion can be passed wherever V3 / Q4 is read.
//
// Axes follow the game: world +Y up. Body +Z = nose, +Y = canopy (up), +X = LEFT wing.

export interface V3 { x: number; y: number; z: number }
export interface Q4 { x: number; y: number; z: number; w: number }

export const v3 = (x = 0, y = 0, z = 0): V3 => ({ x, y, z });
export const q4 = (x = 0, y = 0, z = 0, w = 1): Q4 => ({ x, y, z, w });
export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export function smoothstep(a: number, b: number, x: number) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}
export const approach = (v: number, target: number, step: number) =>
  v < target ? Math.min(target, v + step) : Math.max(target, v - step);
export const DEG = Math.PI / 180;

export const dot = (a: V3, b: V3) => a.x * b.x + a.y * b.y + a.z * b.z;
export const len = (a: V3) => Math.hypot(a.x, a.y, a.z);
export function cross(a: V3, b: V3, o: V3 = v3()): V3 {
  const x = a.y * b.z - a.z * b.y, y = a.z * b.x - a.x * b.z, z = a.x * b.y - a.y * b.x;
  o.x = x; o.y = y; o.z = z; return o;
}
export function scale(a: V3, s: number, o: V3 = v3()): V3 { o.x = a.x * s; o.y = a.y * s; o.z = a.z * s; return o; }
export function add(a: V3, b: V3, o: V3 = v3()): V3 { o.x = a.x + b.x; o.y = a.y + b.y; o.z = a.z + b.z; return o; }
export function addScaled(a: V3, b: V3, s: number, o: V3 = v3()): V3 { o.x = a.x + b.x * s; o.y = a.y + b.y * s; o.z = a.z + b.z * s; return o; }
export function sub(a: V3, b: V3, o: V3 = v3()): V3 { o.x = a.x - b.x; o.y = a.y - b.y; o.z = a.z - b.z; return o; }
export function copy3(a: V3, o: V3): V3 { o.x = a.x; o.y = a.y; o.z = a.z; return o; }
export function norm(a: V3, o: V3 = v3()): V3 { const l = len(a); return l > 1e-12 ? scale(a, 1 / l, o) : copy3(a, o); }

export function qcopy(a: Q4, o: Q4): Q4 { o.x = a.x; o.y = a.y; o.z = a.z; o.w = a.w; return o; }
export function qmul(a: Q4, b: Q4, o: Q4 = q4()): Q4 {
  const x = a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y;
  const y = a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x;
  const z = a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w;
  const w = a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z;
  o.x = x; o.y = y; o.z = z; o.w = w; return o;
}
export function qnormalize(q: Q4): Q4 {
  const l = Math.hypot(q.x, q.y, q.z, q.w) || 1;
  q.x /= l; q.y /= l; q.z /= l; q.w /= l; return q;
}
export function qfromAxisAngle(ax: V3, angle: number, o: Q4 = q4()): Q4 {
  const s = Math.sin(angle / 2);
  o.x = ax.x * s; o.y = ax.y * s; o.z = ax.z * s; o.w = Math.cos(angle / 2); return o;
}
/** v rotated by q (body to world when q is the attitude). */
export function rotate(q: Q4, v: V3, o: V3 = v3()): V3 {
  const { x, y, z, w } = q;
  const ix = w * v.x + y * v.z - z * v.y, iy = w * v.y + z * v.x - x * v.z;
  const iz = w * v.z + x * v.y - y * v.x, iw = -x * v.x - y * v.y - z * v.z;
  o.x = ix * w + iw * -x + iy * -z - iz * -y;
  o.y = iy * w + iw * -y + iz * -x - ix * -z;
  o.z = iz * w + iw * -z + ix * -y - iy * -x;
  return o;
}
/** v rotated by the inverse of q (world to body). */
export function rotateInv(q: Q4, v: V3, o: V3 = v3()): V3 {
  const c = { x: -q.x, y: -q.y, z: -q.z, w: q.w };
  return rotate(c, v, o);
}
/** Integrate attitude by body angular velocity w (rad/s, body axes) over dt: q ← q · exp(w dt / 2). */
export function qintegrate(q: Q4, w: V3, dt: number): Q4 {
  const a = len(w) * dt;
  if (a < 1e-12) return q;
  const s = Math.sin(a / 2) / (len(w));
  const d = { x: w.x * s, y: w.y * s, z: w.z * s, w: Math.cos(a / 2) };
  qmul(q, d, q);
  return qnormalize(q);
}
export function qdot(a: Q4, b: Q4) { return a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w; }
/** Spherical interpolation along the shorter arc. */
export function qslerp(a: Q4, b: Q4, t: number, o: Q4 = q4()): Q4 {
  let bx = b.x, by = b.y, bz = b.z, bw = b.w, c = qdot(a, b);
  if (c < 0) { c = -c; bx = -bx; by = -by; bz = -bz; bw = -bw; }
  let k0 = 1 - t, k1 = t;
  if (c < 0.9995) {
    const th = Math.acos(c), s = Math.sin(th);
    k0 = Math.sin((1 - t) * th) / s; k1 = Math.sin(t * th) / s;
  }
  o.x = a.x * k0 + bx * k1; o.y = a.y * k0 + by * k1; o.z = a.z * k0 + bz * k1; o.w = a.w * k0 + bw * k1;
  return qnormalize(o);
}
export const qangle = (a: Q4, b: Q4) => 2 * Math.acos(clamp(Math.abs(qdot(a, b)), 0, 1));

/** Game Euler convention (order YXZ): yaw about world Y, then pitch (nose up positive), then roll (right wing down +). */
export function eulerYXZ(q: Q4) {
  const { x, y, z, w } = q;
  const m13 = 2 * (x * z + w * y), m23 = 2 * (y * z - w * x), m33 = 1 - 2 * (x * x + y * y);
  const m21 = 2 * (x * y + w * z), m22 = 1 - 2 * (x * x + z * z), m11 = 1 - 2 * (y * y + z * z), m31 = 2 * (x * z - w * y);
  const ex = Math.asin(-clamp(m23, -1, 1));
  let ey: number, ez: number;
  if (Math.abs(m23) < 0.9999999) { ey = Math.atan2(m13, m33); ez = Math.atan2(m21, m22); }
  else { ey = Math.atan2(-m31, m11); ez = 0; }
  return { yaw: ey, pitch: -ex, roll: ez };
}
export function fromEulerYXZ(yaw: number, pitch: number, roll: number, o: Q4 = q4()): Q4 {
  // three.js Euler(-pitch, yaw, roll, 'YXZ')
  const ex = -pitch, c1 = Math.cos(ex / 2), c2 = Math.cos(yaw / 2), c3 = Math.cos(roll / 2);
  const s1 = Math.sin(ex / 2), s2 = Math.sin(yaw / 2), s3 = Math.sin(roll / 2);
  o.x = s1 * c2 * c3 + c1 * s2 * s3;
  o.y = c1 * s2 * c3 - s1 * c2 * s3;
  o.z = c1 * c2 * s3 - s1 * s2 * c3;
  o.w = c1 * c2 * c3 + s1 * s2 * s3;
  return o;
}
