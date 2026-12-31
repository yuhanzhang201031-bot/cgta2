'use strict';
// 替身：只实现共享模拟用到的 Vector3 / Quaternion / Euler，公式照 three.js（r150 以后）写。不是真的 three 库。
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
class Vector3 {
  constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
  get isVector3() { return true; }
  set(x, y, z) { if (z === undefined) z = this.z; this.x = x; this.y = y; this.z = z; return this; }
  setScalar(s) { this.x = this.y = this.z = s; return this; }
  setX(v) { this.x = v; return this; } setY(v) { this.y = v; return this; } setZ(v) { this.z = v; return this; }
  clone() { return new Vector3(this.x, this.y, this.z); }
  copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
  add(v) { this.x += v.x; this.y += v.y; this.z += v.z; return this; }
  addScalar(s) { this.x += s; this.y += s; this.z += s; return this; }
  addVectors(a, b) { this.x = a.x + b.x; this.y = a.y + b.y; this.z = a.z + b.z; return this; }
  addScaledVector(v, s) { this.x += v.x * s; this.y += v.y * s; this.z += v.z * s; return this; }
  sub(v) { this.x -= v.x; this.y -= v.y; this.z -= v.z; return this; }
  subScalar(s) { this.x -= s; this.y -= s; this.z -= s; return this; }
  subVectors(a, b) { this.x = a.x - b.x; this.y = a.y - b.y; this.z = a.z - b.z; return this; }
  multiply(v) { this.x *= v.x; this.y *= v.y; this.z *= v.z; return this; }
  multiplyScalar(s) { this.x *= s; this.y *= s; this.z *= s; return this; }
  divide(v) { this.x /= v.x; this.y /= v.y; this.z /= v.z; return this; }
  divideScalar(s) { return this.multiplyScalar(1 / s); }
  applyEuler(e) { return this.applyQuaternion(_q.setFromEuler(e)); }
  applyAxisAngle(axis, angle) { return this.applyQuaternion(_q.setFromAxisAngle(axis, angle)); }
  applyQuaternion(q) {
    const vx = this.x, vy = this.y, vz = this.z, qx = q.x, qy = q.y, qz = q.z, qw = q.w;
    const tx = 2 * (qy * vz - qz * vy), ty = 2 * (qz * vx - qx * vz), tz = 2 * (qx * vy - qy * vx);
    this.x = vx + qw * tx + qy * tz - qz * ty; this.y = vy + qw * ty + qz * tx - qx * tz; this.z = vz + qw * tz + qx * ty - qy * tx;
    return this;
  }
  min(v) { this.x = Math.min(this.x, v.x); this.y = Math.min(this.y, v.y); this.z = Math.min(this.z, v.z); return this; }
  max(v) { this.x = Math.max(this.x, v.x); this.y = Math.max(this.y, v.y); this.z = Math.max(this.z, v.z); return this; }
  clampScalar(a, b) { this.x = clamp(this.x, a, b); this.y = clamp(this.y, a, b); this.z = clamp(this.z, a, b); return this; }
  clampLength(a, b) { const l = this.length(); return this.divideScalar(l || 1).multiplyScalar(clamp(l, a, b)); }
  floor() { this.x = Math.floor(this.x); this.y = Math.floor(this.y); this.z = Math.floor(this.z); return this; }
  round() { this.x = Math.round(this.x); this.y = Math.round(this.y); this.z = Math.round(this.z); return this; }
  negate() { this.x = -this.x; this.y = -this.y; this.z = -this.z; return this; }
  dot(v) { return this.x * v.x + this.y * v.y + this.z * v.z; }
  lengthSq() { return this.x * this.x + this.y * this.y + this.z * this.z; }
  length() { return Math.sqrt(this.x * this.x + this.y * this.y + this.z * this.z); }
  manhattanLength() { return Math.abs(this.x) + Math.abs(this.y) + Math.abs(this.z); }
  normalize() { return this.divideScalar(this.length() || 1); }
  setLength(l) { return this.normalize().multiplyScalar(l); }
  lerp(v, a) { this.x += (v.x - this.x) * a; this.y += (v.y - this.y) * a; this.z += (v.z - this.z) * a; return this; }
  lerpVectors(a, b, t) { this.x = a.x + (b.x - a.x) * t; this.y = a.y + (b.y - a.y) * t; this.z = a.z + (b.z - a.z) * t; return this; }
  cross(v) { return this.crossVectors(this, v); }
  crossVectors(a, b) { const ax = a.x, ay = a.y, az = a.z, bx = b.x, by = b.y, bz = b.z; this.x = ay * bz - az * by; this.y = az * bx - ax * bz; this.z = ax * by - ay * bx; return this; }
  projectOnVector(v) { const d = v.lengthSq(); if (d === 0) return this.set(0, 0, 0); const s = v.dot(this) / d; return this.copy(v).multiplyScalar(s); }
  projectOnPlane(n) { _v.copy(this).projectOnVector(n); return this.sub(_v); }
  reflect(n) { return this.sub(_v.copy(n).multiplyScalar(2 * this.dot(n))); }
  angleTo(v) { const d = Math.sqrt(this.lengthSq() * v.lengthSq()); if (d === 0) return Math.PI / 2; return Math.acos(clamp(this.dot(v) / d, -1, 1)); }
  distanceTo(v) { return Math.sqrt(this.distanceToSquared(v)); }
  distanceToSquared(v) { const dx = this.x - v.x, dy = this.y - v.y, dz = this.z - v.z; return dx * dx + dy * dy + dz * dz; }
  equals(v) { return v.x === this.x && v.y === this.y && v.z === this.z; }
  fromArray(a, o = 0) { this.x = a[o]; this.y = a[o + 1]; this.z = a[o + 2]; return this; }
  toArray(a = [], o = 0) { a[o] = this.x; a[o + 1] = this.y; a[o + 2] = this.z; return a; }
  *[Symbol.iterator]() { yield this.x; yield this.y; yield this.z; }
}
class Quaternion {
  constructor(x = 0, y = 0, z = 0, w = 1) { this.x = x; this.y = y; this.z = z; this.w = w; }
  get isQuaternion() { return true; }
  set(x, y, z, w) { this.x = x; this.y = y; this.z = z; this.w = w; return this; }
  clone() { return new Quaternion(this.x, this.y, this.z, this.w); }
  copy(q) { this.x = q.x; this.y = q.y; this.z = q.z; this.w = q.w; return this; }
  identity() { return this.set(0, 0, 0, 1); }
  setFromEuler(e) {
    const x = e.x, y = e.y, z = e.z, o = e.order;
    const c1 = Math.cos(x / 2), c2 = Math.cos(y / 2), c3 = Math.cos(z / 2), s1 = Math.sin(x / 2), s2 = Math.sin(y / 2), s3 = Math.sin(z / 2);
    switch (o) {
      case 'XYZ': this.x = s1 * c2 * c3 + c1 * s2 * s3; this.y = c1 * s2 * c3 - s1 * c2 * s3; this.z = c1 * c2 * s3 + s1 * s2 * c3; this.w = c1 * c2 * c3 - s1 * s2 * s3; break;
      case 'YXZ': this.x = s1 * c2 * c3 + c1 * s2 * s3; this.y = c1 * s2 * c3 - s1 * c2 * s3; this.z = c1 * c2 * s3 - s1 * s2 * c3; this.w = c1 * c2 * c3 + s1 * s2 * s3; break;
      case 'ZXY': this.x = s1 * c2 * c3 - c1 * s2 * s3; this.y = c1 * s2 * c3 + s1 * c2 * s3; this.z = c1 * c2 * s3 + s1 * s2 * c3; this.w = c1 * c2 * c3 - s1 * s2 * s3; break;
      case 'ZYX': this.x = s1 * c2 * c3 - c1 * s2 * s3; this.y = c1 * s2 * c3 + s1 * c2 * s3; this.z = c1 * c2 * s3 - s1 * s2 * c3; this.w = c1 * c2 * c3 + s1 * s2 * s3; break;
      case 'YZX': this.x = s1 * c2 * c3 + c1 * s2 * s3; this.y = c1 * s2 * c3 + s1 * c2 * s3; this.z = c1 * c2 * s3 - s1 * s2 * c3; this.w = c1 * c2 * c3 - s1 * s2 * s3; break;
      case 'XZY': this.x = s1 * c2 * c3 - c1 * s2 * s3; this.y = c1 * s2 * c3 - s1 * c2 * s3; this.z = c1 * c2 * s3 + s1 * s2 * c3; this.w = c1 * c2 * c3 + s1 * s2 * s3; break;
      default: throw new Error('shim: Euler order ' + o);
    }
    return this;
  }
  setFromAxisAngle(a, angle) { const h = angle / 2, s = Math.sin(h); this.x = a.x * s; this.y = a.y * s; this.z = a.z * s; this.w = Math.cos(h); return this; }
  setFromUnitVectors(f, t) {
    let r = f.dot(t) + 1;
    if (r < Number.EPSILON) { r = 0; if (Math.abs(f.x) > Math.abs(f.z)) { this.x = -f.y; this.y = f.x; this.z = 0; this.w = r; } else { this.x = 0; this.y = -f.z; this.z = f.y; this.w = r; } }
    else { this.x = f.y * t.z - f.z * t.y; this.y = f.z * t.x - f.x * t.z; this.z = f.x * t.y - f.y * t.x; this.w = r; }
    return this.normalize();
  }
  angleTo(q) { return 2 * Math.acos(Math.abs(clamp(this.dot(q), -1, 1))); }
  rotateTowards(q, step) { const a = this.angleTo(q); if (a === 0) return this; const t = Math.min(1, step / a); this.slerp(q, t); return this; }
  invert() { return this.conjugate(); }
  conjugate() { this.x *= -1; this.y *= -1; this.z *= -1; return this; }
  dot(v) { return this.x * v.x + this.y * v.y + this.z * v.z + this.w * v.w; }
  lengthSq() { return this.x * this.x + this.y * this.y + this.z * this.z + this.w * this.w; }
  length() { return Math.sqrt(this.lengthSq()); }
  normalize() { let l = this.length(); if (l === 0) { this.x = 0; this.y = 0; this.z = 0; this.w = 1; } else { l = 1 / l; this.x *= l; this.y *= l; this.z *= l; this.w *= l; } return this; }
  multiply(q) { return this.multiplyQuaternions(this, q); }
  premultiply(q) { return this.multiplyQuaternions(q, this); }
  multiplyQuaternions(a, b) {
    const qax = a.x, qay = a.y, qaz = a.z, qaw = a.w, qbx = b.x, qby = b.y, qbz = b.z, qbw = b.w;
    this.x = qax * qbw + qaw * qbx + qay * qbz - qaz * qby; this.y = qay * qbw + qaw * qby + qaz * qbx - qax * qbz;
    this.z = qaz * qbw + qaw * qbz + qax * qby - qay * qbx; this.w = qaw * qbw - qax * qbx - qay * qby - qaz * qbz; return this;
  }
  slerp(qb, t) {
    if (t === 0) return this; if (t === 1) return this.copy(qb);
    const x = this.x, y = this.y, z = this.z, w = this.w;
    let cosHalf = w * qb.w + x * qb.x + y * qb.y + z * qb.z;
    if (cosHalf < 0) { this.w = -qb.w; this.x = -qb.x; this.y = -qb.y; this.z = -qb.z; cosHalf = -cosHalf; } else this.copy(qb);
    if (cosHalf >= 1.0) { this.w = w; this.x = x; this.y = y; this.z = z; return this; }
    const sqrSin = 1.0 - cosHalf * cosHalf;
    if (sqrSin <= Number.EPSILON) { const s = 1 - t; this.w = s * w + t * this.w; this.x = s * x + t * this.x; this.y = s * y + t * this.y; this.z = s * z + t * this.z; this.normalize(); return this; }
    const sinHalf = Math.sqrt(sqrSin), half = Math.atan2(sinHalf, cosHalf), ra = Math.sin((1 - t) * half) / sinHalf, rb = Math.sin(t * half) / sinHalf;
    this.w = w * ra + this.w * rb; this.x = x * ra + this.x * rb; this.y = y * ra + this.y * rb; this.z = z * ra + this.z * rb; return this;
  }
  slerpQuaternions(a, b, t) { return this.copy(a).slerp(b, t); }
  equals(q) { return q.x === this.x && q.y === this.y && q.z === this.z && q.w === this.w; }
  fromArray(a, o = 0) { this.x = a[o]; this.y = a[o + 1]; this.z = a[o + 2]; this.w = a[o + 3]; return this; }
  toArray(a = [], o = 0) { a[o] = this.x; a[o + 1] = this.y; a[o + 2] = this.z; a[o + 3] = this.w; return a; }
}
class Euler {
  constructor(x = 0, y = 0, z = 0, order = 'XYZ') { this.x = x; this.y = y; this.z = z; this.order = order; }
  get isEuler() { return true; }
  set(x, y, z, order) { this.x = x; this.y = y; this.z = z; if (order !== undefined) this.order = order; return this; }
  clone() { return new Euler(this.x, this.y, this.z, this.order); }
  copy(e) { this.x = e.x; this.y = e.y; this.z = e.z; this.order = e.order; return this; }
  setFromQuaternion(q, order) {
    const x = q.x, y = q.y, z = q.z, w = q.w, x2 = x + x, y2 = y + y, z2 = z + z;
    const xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2;
    const m11 = 1 - (yy + zz), m12 = xy - wz, m13 = xz + wy, m21 = xy + wz, m22 = 1 - (xx + zz), m23 = yz - wx, m31 = xz - wy, m32 = yz + wx, m33 = 1 - (xx + yy);
    order = order || this.order;
    const E = 0.9999999;
    switch (order) {
      case 'XYZ': this.y = Math.asin(clamp(m13, -1, 1)); if (Math.abs(m13) < E) { this.x = Math.atan2(-m23, m33); this.z = Math.atan2(-m12, m11); } else { this.x = Math.atan2(m32, m22); this.z = 0; } break;
      case 'YXZ': this.x = Math.asin(-clamp(m23, -1, 1)); if (Math.abs(m23) < E) { this.y = Math.atan2(m13, m33); this.z = Math.atan2(m21, m22); } else { this.y = Math.atan2(-m31, m11); this.z = 0; } break;
      case 'ZXY': this.x = Math.asin(clamp(m32, -1, 1)); if (Math.abs(m32) < E) { this.y = Math.atan2(-m31, m33); this.z = Math.atan2(-m12, m22); } else { this.y = 0; this.z = Math.atan2(m21, m11); } break;
      case 'ZYX': this.y = Math.asin(-clamp(m31, -1, 1)); if (Math.abs(m31) < E) { this.x = Math.atan2(m32, m33); this.z = Math.atan2(m21, m11); } else { this.x = 0; this.z = Math.atan2(-m12, m22); } break;
      case 'YZX': this.z = Math.asin(clamp(m21, -1, 1)); if (Math.abs(m21) < E) { this.x = Math.atan2(-m23, m22); this.y = Math.atan2(-m31, m11); } else { this.x = 0; this.y = Math.atan2(m13, m33); } break;
      case 'XZY': this.z = Math.asin(-clamp(m12, -1, 1)); if (Math.abs(m12) < E) { this.x = Math.atan2(m32, m22); this.y = Math.atan2(m13, m11); } else { this.x = Math.atan2(-m23, m33); this.y = 0; } break;
      default: throw new Error('shim: Euler order ' + order);
    }
    this.order = order; return this;
  }
  setFromVector3(v, order) { return this.set(v.x, v.y, v.z, order || this.order); }
  reorder(o) { _q2.setFromEuler(this); return this.setFromQuaternion(_q2, o); }
  equals(e) { return e.x === this.x && e.y === this.y && e.z === this.z && e.order === this.order; }
}
const _q = new Quaternion(), _q2 = new Quaternion(), _v = new Vector3();
const MathUtils = { clamp, lerp: (a, b, t) => (1 - t) * a + t * b, degToRad: (d) => d * Math.PI / 180, radToDeg: (r) => r * 180 / Math.PI, DEG2RAD: Math.PI / 180, RAD2DEG: 180 / Math.PI };
module.exports = { Vector3, Quaternion, Euler, MathUtils };
