// 雷达核心用的数学。只用加减乘除、开方和整数运算：这些在所有 JS 引擎里结果逐位相同。
// Math.sin、atan2、hypot、pow 等允许各家引擎自己近似，手机浏览器和 Node 服务器可能差最后一位，所以这里不用。

/** 长度 */
export const len3 = (x: number, y: number, z: number) => Math.sqrt(x * x + y * y + z * z);

const DEG = 57.29577951308232, TAN_22_5 = 0.41421356237309503;
/** 0 到 1 的反正切，度。先折到 22.5 度以内再用级数，误差小于 0.00001 度。 */
function atanUnit(z: number): number {
  let base = 0;
  if (z > TAN_22_5) { z = (z - 1) / (z + 1); base = 45; }
  const s = z * z;
  return base + DEG * z * (1 + s * (-1 / 3 + s * (1 / 5 + s * (-1 / 7 + s * (1 / 9 + s * (-1 / 11 + s * (1 / 13 - s / 15)))))));
}
/** atan2，返回度，-180 到 180 */
export function atan2Deg(y: number, x: number): number {
  const ax = Math.abs(x), ay = Math.abs(y);
  if (ax === 0 && ay === 0) return 0;
  let a = ay <= ax ? atanUnit(ay / ax) : 90 - atanUnit(ax / ay);
  if (x < 0) a = 180 - a;
  return y < 0 ? -a : a;
}

/** 正弦、余弦，参数是度，用在正负 180 度以内。级数算到第 15、14 次，误差小于百万分之一 */
export function sinDeg(a: number): number {
  if (a > 90) a = 180 - a; else if (a < -90) a = -180 - a;
  const x = a / DEG, s = x * x;
  return x * (1 + s * (-1 / 6 + s * (1 / 120 + s * (-1 / 5040 + s * (1 / 362880 + s * (-1 / 39916800 + s / 6227020800))))));
}
export const cosDeg = (a: number) => sinDeg(a < 0 ? a + 90 : 90 - a);

/** 由种子、时刻和两架飞机的编号直接算出 0 到 1 的数。不占用对局的随机数，也和计算先后无关。 */
export function roll(seed: number, tick: number, a: number, b: number, salt: number): number {
  let h = seed | 0;
  for (const v of [tick, a, b, salt]) { h = Math.imul(h ^ (v | 0), 0x9e3779b1); h ^= h >>> 15; }
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** 把一串数按 64 位逐位混成一个指纹，用来比较两边算得是否完全一样。 */
export class Digest {
  private a = 0x811c9dc5; private b = 0x1b873593;
  private readonly f = new Float64Array(1); private readonly u = new Uint32Array(this.f.buffer);
  add(v: number) {
    this.f[0] = v;
    this.a = Math.imul(this.a ^ this.u[0], 0x01000193); this.a = Math.imul(this.a ^ this.u[1], 0x01000193);
    this.b = Math.imul(this.b ^ this.u[1], 0x5bd1e995) ^ (this.a >>> 13); this.b = Math.imul(this.b ^ this.u[0], 0x5bd1e995);
  }
  hex() { return (this.a >>> 0).toString(16).padStart(8, '0') + (this.b >>> 0).toString(16).padStart(8, '0'); }
}
