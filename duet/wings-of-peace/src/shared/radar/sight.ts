// 两架飞机之间有没有被山或楼挡住。地图按 200 米一格记下最高点，视线从格子上面过就不用细查，只有贴近的那几段才逐点看。
// 只用来算雷达和眼睛的视线，不影响子弹和碰撞。
import type { World } from '../world';

const CELL = 200, SEG = 100, GRID = 20, FINE = 12;
export class SightMap {
  private readonly n: number;
  /** 每格的最高点（含周围 50 米），NaN 是还没算 */
  private readonly top: Float64Array | null;
  private warm = 0;
  constructor(readonly w: World) {
    this.n = Math.ceil((w.half * 2) / CELL);
    // 分块加载的大地图不记，免得记下还没加载好的高度
    this.top = w.half <= 20000 ? new Float64Array(this.n * this.n).fill(NaN) : null;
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
  blocked(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
    const dx = bx - ax, dy = by - ay, dz = bz - az, len = Math.sqrt(dx * dx + dy * dy + dz * dz), w = this.w;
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
