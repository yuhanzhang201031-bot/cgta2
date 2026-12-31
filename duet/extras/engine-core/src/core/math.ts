// Allocation-free vector and quaternion math with the same conventions as three.js (and V165):
// +Y up, +Z forward (nose), -X right; quaternions rotate vectors as q·v·q*; q.mul(r) applies r in q's local frame.
// Functions write into an `out` argument and return it, so hot loops never allocate.

export interface Vec3 { x: number; y: number; z: number }
export interface Quat { x: number; y: number; z: number; w: number }

export const v3 = (x = 0, y = 0, z = 0): Vec3 => ({ x, y, z });
export const quat = (x = 0, y = 0, z = 0, w = 1): Quat => ({ x, y, z, w });

export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smoothstep = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const wrapAngle = (a: number) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
export const approach = (cur: number, target: number, maxDelta: number) => (cur < target ? Math.min(cur + maxDelta, target) : Math.max(cur - maxDelta, target));
export const approachAngle = (cur: number, target: number, maxDelta: number) => wrapAngle(cur + clamp(wrapAngle(target - cur), -maxDelta, maxDelta));

// ------------------------------------------------------------------ Vec3
export function vset(o: Vec3, x: number, y: number, z: number): Vec3 { o.x = x; o.y = y; o.z = z; return o; }
export function vcopy(o: Vec3, a: Vec3): Vec3 { o.x = a.x; o.y = a.y; o.z = a.z; return o; }
export const vclone = (a: Vec3): Vec3 => ({ x: a.x, y: a.y, z: a.z });
export function vadd(o: Vec3, a: Vec3, b: Vec3): Vec3 { o.x = a.x + b.x; o.y = a.y + b.y; o.z = a.z + b.z; return o; }
export function vsub(o: Vec3, a: Vec3, b: Vec3): Vec3 { o.x = a.x - b.x; o.y = a.y - b.y; o.z = a.z - b.z; return o; }
export function vscale(o: Vec3, a: Vec3, s: number): Vec3 { o.x = a.x * s; o.y = a.y * s; o.z = a.z * s; return o; }
/** o = a + b·s */
export function vaddScaled(o: Vec3, a: Vec3, b: Vec3, s: number): Vec3 { o.x = a.x + b.x * s; o.y = a.y + b.y * s; o.z = a.z + b.z * s; return o; }
export const vdot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;
export function vcross(o: Vec3, a: Vec3, b: Vec3): Vec3 {
  const x = a.y * b.z - a.z * b.y, y = a.z * b.x - a.x * b.z, z = a.x * b.y - a.y * b.x;
  o.x = x; o.y = y; o.z = z; return o;
}
/** length with three.js Vector3.length arithmetic (sqrt of the sum of squares) */
export const vlen = (a: Vec3) => Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z);
export const vlen2 = (a: Vec3) => a.x * a.x + a.y * a.y + a.z * a.z;
export const vdist = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
export const vdist2 = (a: Vec3, b: Vec3) => { const x = a.x - b.x, y = a.y - b.y, z = a.z - b.z; return x * x + y * y + z * z; };
export const vdistXZ = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.z - b.z);
/** normalise (three.js Vector3.normalize arithmetic: a zero vector stays zero) */
export function vnorm(o: Vec3, a: Vec3): Vec3 { const l = Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z) || 1; return vscale(o, a, 1 / l); }
export function vlerp(o: Vec3, a: Vec3, b: Vec3, t: number): Vec3 { o.x = a.x + (b.x - a.x) * t; o.y = a.y + (b.y - a.y) * t; o.z = a.z + (b.z - a.z) * t; return o; }

/** Rotate v by q (three.js Vector3.applyQuaternion). */
export function vrot(o: Vec3, v: Vec3, q: Quat): Vec3 {
  const vx = v.x, vy = v.y, vz = v.z, qx = q.x, qy = q.y, qz = q.z, qw = q.w;
  const tx = 2 * (qy * vz - qz * vy), ty = 2 * (qz * vx - qx * vz), tz = 2 * (qx * vy - qy * vx);
  o.x = vx + qw * tx + qy * tz - qz * ty;
  o.y = vy + qw * ty + qz * tx - qx * tz;
  o.z = vz + qw * tz + qx * ty - qy * tx;
  return o;
}
/** Rotate v by the inverse of q (world → local for a unit quaternion). */
export function vrotInv(o: Vec3, v: Vec3, q: Quat): Vec3 {
  _qi.x = -q.x; _qi.y = -q.y; _qi.z = -q.z; _qi.w = q.w;
  return vrot(o, v, _qi);
}
const _qi: Quat = { x: 0, y: 0, z: 0, w: 1 };

/** Local axes of an orientation: forward (+Z), up (+Y), right (-X). Same arithmetic as three.js applyQuaternion
 *  on the unit vectors, so results match V165 bit for bit. */
const _ax: Vec3 = { x: 0, y: 0, z: 0 };
export function forwardOf(q: Quat, o: Vec3 = v3()): Vec3 { return vrot(o, vset(_ax, 0, 0, 1), q); }
export function upOf(q: Quat, o: Vec3 = v3()): Vec3 { return vrot(o, vset(_ax, 0, 1, 0), q); }
export function rightOf(q: Quat, o: Vec3 = v3()): Vec3 { return vrot(o, vset(_ax, -1, 0, 0), q); }

// ------------------------------------------------------------------ Quat
export function qset(o: Quat, x: number, y: number, z: number, w: number): Quat { o.x = x; o.y = y; o.z = z; o.w = w; return o; }
export function qcopy(o: Quat, a: Quat): Quat { o.x = a.x; o.y = a.y; o.z = a.z; o.w = a.w; return o; }
export const qclone = (a: Quat): Quat => ({ x: a.x, y: a.y, z: a.z, w: a.w });
/** normalise (three.js Quaternion.normalize arithmetic) */
export function qnorm(o: Quat, a: Quat = o): Quat {
  let l = Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z + a.w * a.w);
  if (l === 0) { o.x = 0; o.y = 0; o.z = 0; o.w = 1; return o; }
  l = 1 / l;
  o.x = a.x * l; o.y = a.y * l; o.z = a.z * l; o.w = a.w * l; return o;
}
/** o = a·b (three.js multiplyQuaternions). */
export function qmul(o: Quat, a: Quat, b: Quat): Quat {
  const ax = a.x, ay = a.y, az = a.z, aw = a.w, bx = b.x, by = b.y, bz = b.z, bw = b.w;
  o.x = ax * bw + aw * bx + ay * bz - az * by;
  o.y = ay * bw + aw * by + az * bx - ax * bz;
  o.z = az * bw + aw * bz + ax * by - ay * bx;
  o.w = aw * bw - ax * bx - ay * by - az * bz;
  return o;
}
export function qaxisAngle(o: Quat, ax: number, ay: number, az: number, angle: number): Quat {
  const h = angle / 2, s = Math.sin(h);
  o.x = ax * s; o.y = ay * s; o.z = az * s; o.w = Math.cos(h); return o;
}
const _qr: Quat = { x: 0, y: 0, z: 0, w: 1 };
/** Rotate q about one of its own local axes (q = q·R(axis, angle)). */
export function qrotLocal(q: Quat, ax: number, ay: number, az: number, angle: number): Quat {
  qaxisAngle(_qr, ax, ay, az, angle);
  return qmul(q, q, _qr);
}
/** Orientation from Euler angles in YXZ order (three.js setFromEuler with order 'YXZ'). */
export function qfromEulerYXZ(o: Quat, x: number, y: number, z: number): Quat {
  const c1 = Math.cos(x / 2), c2 = Math.cos(y / 2), c3 = Math.cos(z / 2);
  const s1 = Math.sin(x / 2), s2 = Math.sin(y / 2), s3 = Math.sin(z / 2);
  o.x = s1 * c2 * c3 + c1 * s2 * s3;
  o.y = c1 * s2 * c3 - s1 * c2 * s3;
  o.z = c1 * c2 * s3 - s1 * s2 * c3;
  o.w = c1 * c2 * c3 + s1 * s2 * s3;
  return o;
}
export interface Euler { x: number; y: number; z: number }
/** YXZ Euler angles of an orientation (three.js Euler.setFromQuaternion(q, 'YXZ')). */
export function qtoEulerYXZ(q: Quat, o: Euler = { x: 0, y: 0, z: 0 }): Euler {
  const { x, y, z, w } = q;
  const m11 = 1 - 2 * (y * y + z * z), m13 = 2 * (x * z + w * y);
  const m21 = 2 * (x * y + w * z), m22 = 1 - 2 * (x * x + z * z), m23 = 2 * (y * z - w * x);
  const m31 = 2 * (x * z - w * y), m33 = 1 - 2 * (x * x + y * y);
  o.x = Math.asin(-clamp(m23, -1, 1));
  if (Math.abs(m23) < 0.9999999) { o.y = Math.atan2(m13, m33); o.z = Math.atan2(m21, m22); }
  else { o.y = Math.atan2(-m31, m11); o.z = 0; }
  return o;
}
/** Heading of a direction in the horizontal plane (0 = +Z, positive toward +X), as V165's atan2(fx, fz). */
export const headingOf = (dx: number, dz: number) => Math.atan2(dx, dz);
