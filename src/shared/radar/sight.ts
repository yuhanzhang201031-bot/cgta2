// 两架飞机之间有没有被山或楼挡住。地图按 200 米一格记下最高点，视线从格子上面过就不用细查，只有贴近的那几段才逐点看。
// 只用来算雷达和眼睛的视线，不影响子弹和碰撞。
import type { World } from '../world';
import type { BigStore } from '../big/store';
import { BASE_CELL, BASE_N, ROOT_HALF } from '../big/format';

const CELL = 200, SEG = 100, GRID = 20, FINE = 12;
/** 大地图：FAR_CELL 米一格记最高点；粗地形 200 米才一个点，中间可能更高，所以加 FAR_PAD。两头 NEAR 米以内细看（含楼），中间每 FAR_STEP 米看一次地形 */
const FAR_CELL = 1600, FAR_PAD = 200, NEAR = 3000, NEAR_STEP = 18, FAR_STEP = 60;
/** 每张大地图只算一次 */
const farTops = new WeakMap<Int16Array, Float32Array>();
function farTop(base: Int16Array): Float32Array {
  let t = farTops.get(base); if (t) return t;
  const k = FAR_CELL / BASE_CELL, n = BASE_N / k, w = BASE_N + 1; t = new Float32Array(n * n);
  for (let cz = 0; cz < n; cz++) for (let cx = 0; cx < n; cx++) {
    let m = -32768; for (let z = cz * k; z <= cz * k + k; z++) for (let x = cx * k, i = z * w + x; x <= cx * k + k; x++, i++) if (base[i]! > m) m = base[i]!;
    t[cz * n + cx] = m * 0.1 + FAR_PAD;
  }
  farTops.set(base, t); return t;
}
export class SightMap {
  private readonly n: number;
  /** 每格的最高点（含周围 50 米），NaN 是还没算 */
  private readonly top: Float64Array | null;
  private warm = 0;
  /** 分块大地图的粗格最高点。小地图是 null */
  private readonly far: Float32Array | null;
  constructor(readonly w: World) {
    this.n = Math.ceil((w.half * 2) / CELL);
    // 分块加载的大地图不记，免得记下还没加载好的高度
    this.top = w.half <= 20000 ? new Float64Array(this.n * this.n).fill(NaN) : null;
    const base = this.top ? undefined : (w as unknown as { store?: BigStore }).store?.base;
    this.far = base && base.length === (BASE_N + 1) * (BASE_N + 1) ? farTop(base) : null;
  }
  private cell(i: number): number {
    const v = this.top![i]!; if (v === v) return v;
    const w = this.w, x0 = -w.half + (i % this.n) * CELL, z0 = -w.half + Math.floor(i / this.n) * CELL; let m = -1e9;
    for (let x = x0 - 50; x <= x0 + CELL + 50; x += GRID) for (let z = z0 - 50; z <= z0 + CELL + 50; z += GRID) { const h = w.heightAt(x, z); if (h > m) m = h; }
    m += 10; // 采样点之间可能还有一点起伏
    for (let gx = Math.floor((x0 - 50) / 100); gx <= Math.floor((x0 + CELL + 50) / 100); gx++) for (let gz = Math.floor((z0 - 50) / 100); gz <= Math.floor((z0 + CELL + 50) / 100); gz++) for (const b of w.buildingsNear(gx * 100 + 50, gz * 100 + 50)) if (b.y + b.h > m) m = b.y + b.h;
    return (this.top![i] = m);
  }
  /** 每步先算几格，开局几秒内把整张图备好，免得打起来才算 */
  prepare(cells = 12) { if (this.top) for (; cells > 0 && this.warm < this.top.length; cells--) this.cell(this.warm++); }
  /** 大地图：雷达能看几十公里，逐点查太慢。先看粗格，视线从上面过的段跳过，剩下的再查 */
  private farBlocked(ax: number, ay: number, az: number, bx: number, by: number, bz: number, len: number): boolean {
    const dx = bx - ax, dy = by - ay, dz = bz - az, w = this.w, far = this.far!, n = BASE_N * BASE_CELL / FAR_CELL;
    const cut = (s: number, e: number, step: number, bare: boolean) => w.raycast(ax + dx * s, ay + dy * s, az + dz * s, ax + dx * e, ay + dy * e, az + dz * e, step, bare) >= 0;
    const k = Math.max(1, Math.ceil(len / (FAR_CELL / 2))), edge = Math.min(0.5, NEAR / len);
    for (let i = 0; i < k; i++) {
      const s = i / k, e = (i + 1) / k, low = Math.min(ay + dy * s, ay + dy * e); let top = -1e9;
      for (const t of [s, (s + e) / 2, e]) { const cx = Math.floor((ax + dx * t + ROOT_HALF) / FAR_CELL), cz = Math.floor((az + dz * t + ROOT_HALF) / FAR_CELL); if (cx >= 0 && cz >= 0 && cx < n && cz < n) { const h = far[cz * n + cx]!; if (h > top) top = h; } }
      if (low >= top) continue;
      const near = s < edge || e > 1 - edge;
      if (cut(s, e, near ? NEAR_STEP : FAR_STEP, !near)) return true;
    }
    return false;
  }
  blocked(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
    const dx = bx - ax, dy = by - ay, dz = bz - az, len = Math.sqrt(dx * dx + dy * dy + dz * dz), w = this.w;
    if (this.far) return this.farBlocked(ax, ay, az, bx, by, bz, len);
    if (!this.top) return w.raycast(ax, ay, az, bx, by, bz, Math.max(18, len / 250)) >= 0;
    const k = Math.max(1, Math.ceil(len / SEG)); let from = -1;
    for (let i = 0; i <= k; i++) {
      let near = false;
      if (i < k) {
        const t = (i + 0.5) / k, cx = Math.floor((ax + dx * t + w.half) / CELL), cz = Math.floor((az + dz * t + w.half) / CELL), low = Math.min(ay + dy * (i / k), ay + dy * ((i + 1) / k));
        near = cx >= 0 && cz >= 0 && cx < this.n && cz < this.n ? low < this.cell(cz * this.n + cx) : low < 200;
      }
      if (near) { if (from < 0) from = i; continue; }
      if (from >= 0) { const s = from / k, e = i / k; if (w.raycast(ax + dx * s, ay + dy * s, az + dz * s, ax + dx * e, ay + dy * e, az + dz * e, FINE) >= 0) return true; from = -1; }
    }
    return false;
  }
}
