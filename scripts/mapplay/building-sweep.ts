// 沿每栋楼四面飞过去，看“碰撞”和“外形”差多少。
//
// 碰撞：用游戏自己的 airContact()（physics.ts，服务器和离线都走它），让一架喷气机以 200 米/秒直线飞，每步 1/40 秒，
//       和对局里一模一样；撞上就记下撞在哪。量两遍：原来的碰撞（联机房间现在用的），和离线房间的新碰撞
//       （src/shared/buildingShape.ts，按画面形状、整段都查）。
// 外形：楼在画面里的样子，两种来源：
//   默认：src/client/render/env.ts 的 building()（市区中心的高楼走 street/metroArt.ts），在 Node 里直接生成三角形，
//         再用射线去量。要装了 three（npm ci）才能跑。
//         都市图的商业街和公寓楼从 V180 起画的是 GPT 的模型：由 metroBlocks.ts 自己认领地块、摆位置（和画面同一段代码），
//         店铺用近处那一档模型（metroModels/*.bin），公寓楼用远处那一档（models.json）。办公楼群（metroTowers.ts）还没接进来，
//         这里量的仍是换模型以前的样子。以后再换模型，改 modelled() 即可，脚本其余部分不用动。
//   --shapes：用 buildingShape.ts 里照 env.ts 抄的盒子和圆柱当外形（不用 three）。拿它量“新碰撞”只能看出采样误差，
//         量“原来的碰撞”能看出原来差在哪；这个来源是我照代码抄的，不是画面本身，结论要用默认来源再核一遍。
//
// 每栋楼四个面，每面三种飞法：
//   穿：垂直对着这面飞进去（三个高度 × 三个左右位置；外形高出数据盒子的那段再加一个高度）。看撞的点比外形表面
//       早了多少米（看不见的墙）、晚了多少米，或者根本没撞（穿模）。
//   擦外：贴着这面、离外形 3 米平行飞过，不该撞。撞了 = 看不见的墙。
//   擦内：离外形 3 米、在里面平行飞过，该撞。没撞 = 穿模。
// 再加一种：
//   掠顶：从楼顶上方 3 米平飞过去（这条线上看得见的最高处再高 3 米），不该撞。撞了 = 楼顶上看不见的墙。
//
// 用法：npx tsx scripts/mapplay/building-sweep.ts [地图,地图|all] [输出.json] [--shapes] [--old-only]
// 新地图：在 maps.ts 里登记以后，把地图 id 写在第一个参数里即可。
import { readFileSync, writeFileSync } from 'node:fs';
import * as nodeModule from 'node:module';
import { Vector3 } from 'three';
import { MAP_BY_ID, MAPS } from '../../src/shared/maps';
import { FRONT_MAPS } from '../../src/shared/airfrontMaps';
import { buildWorld, type Building, type World } from '../../src/shared/world';
import { VEHICLES } from '../../src/shared/vehicles';
import { airContact, newState } from '../../src/shared/physics';
import { shapeHit, shapedWorlds, solidsOf, type Solid } from '../../src/shared/buildingShape';
import { isShopLot } from '../../src/shared/metroShops';

const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const useShapes = process.argv.includes('--shapes'), oldOnly = process.argv.includes('--old-only');
const mapIds = !args[0] || args[0] === 'all' ? [...MAPS, ...FRONT_MAPS.filter((m) => !m.id.endsWith('b'))].map((m) => m.id) : args[0].split(',');
const outPath = args[1];

/** 判定线：差多少米以内算对得上。一步 1/40 秒飞 5 米，physics.ts 里 3 米一采样，4 米以内看不出来。 */
export const TOL = { early: 4, late: 4, skim: 3 };
const SPEED = 200, DT = 1 / 40;
const jet = VEHICLES['f16c'];

// ---------------------------------------------------------------------------------------------------------------
// 外形
type Hit = (o: Vector3, d: Vector3, far: number) => number;
let visualSource = '';
let meshOf: ((w: World, b: Building) => Hit | null) | null = null;
async function loadVisual() {
  if (useShapes) { visualSource = 'buildingShape.ts 里照 env.ts 抄的盒子和圆柱（不是画面本身）'; return; }
  try {
    const THREE: any = await import('three');
    if (!THREE.Raycaster) throw new Error('three 不全（可能是替身），用 --shapes');
    // 画面代码会引用图片、.bin 和 Vite 的 import.meta.glob，Node 不认识；这里只要几何体，图片给空地址，glob 给空表
    (nodeModule as any).registerHooks?.({ load(url: string, ctx: any, next: any) {
      if (/\.(css|webp|png|jpg|svg|bin)(\?url)?$/.test(url)) return { format: 'module', source: 'export default "";', shortCircuit: true };
      const r = next(url, ctx);
      return r.source && /\/src\/client\/.*\.ts/.test(url) && String(r.source).includes('import.meta.glob') ? { ...r, source: String(r.source).replaceAll('import.meta.glob', '(()=>({}))') } : r;
    } });
    const env: any = await import('../../src/client/render/env');
    const noise: any = await import('../../src/shared/noise');
    const Cls = Object.values(env).find((v: any) => typeof v === 'function' && v.prototype && typeof v.prototype.building === 'function') as any;
    if (!Cls) throw new Error('env.ts 里找不到画楼的 building()');
    const { MetroBlocks }: any = await import('../../src/client/render/metroBlocks');
    const models = JSON.parse(readFileSync('src/client/render/metroModels/models.json', 'utf8'));
    const shape = new Map<string, any>();
    /** 一种模型的三角形（模型自己的坐标） */
    const model = (id: string, close: boolean) => {
      let g = shape.get(id); if (g) return g;
      const pos: number[] = [], { head, far } = models[id];
      if (close) {
        const f = readFileSync(`src/client/render/metroModels/${id}.bin`), buf = f.buffer.slice(f.byteOffset, f.byteOffset + f.byteLength) as ArrayBuffer;
        for (const m of head.meshes) {
          const p = new Int16Array(buf, m.p, m.n * 4), ix = m.w === 4 ? new Uint32Array(buf, m.x, m.i) : new Uint16Array(buf, m.x, m.i);
          for (let i = 0; i < m.i; i++) for (let k = 0; k < 3; k++) pos.push(p[ix[i] * 4 + k] * head.scale);
        }
      } else for (const j of far.i) pos.push(far.p[j * 3], far.p[j * 3 + 1], far.p[j * 3 + 2]);
      g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); shape.set(id, g);
      return g;
    };
    const blocks = new WeakMap<World, any>();
    /** 这块地画的是模型：返回摆好的几何体。不是就返回 null */
    const modelled = (w: World, b: Building): any[] | null => {
      if (w.def.id !== 'metro') return null;
      let mb = blocks.get(w); if (!mb) blocks.set(w, (mb = new MetroBlocks(w.buildings, false, true, true, false)));
      const count = () => Object.entries(mb.sheets).map(([id, s]: any) => [id, s.list.length] as const), before = Object.fromEntries(count());
      if (!mb.claim(b)) return null;
      const out: any[] = [], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
      for (const [id, n] of count()) for (const t of mb.sheets[id].list.slice(before[id], n)) {
        M.compose(new THREE.Vector3(t.x, t.y, t.z), Q.setFromAxisAngle(up, t.turn), new THREE.Vector3(t.sx, t.sy, t.sz));
        out.push(model(id, isShopLot(w, b)).clone().applyMatrix4(M));
      }
      return out;
    };
    meshOf = (w, b) => {
      const parts: any[] = modelled(w, b) ?? [];
      const self = { w, gfx: { effects: 'high', shadows: 1 }, night: false };
      const add = (bb: Building, _mk: string, g: any) => { const c = g.index ? g.toNonIndexed() : g; c.rotateY(bb.rot); c.translate(bb.x, bb.y, bb.z); parts.push(c); };
      if (!parts.length) try { Cls.prototype.building.call(self, b, add, new noise.RNG(w.def.seed + 17)); } catch { return null; }
      if (!parts.length) return null;
      const pos: number[] = [];
      for (const g of parts) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) pos.push(p.getX(i), p.getY(i), p.getZ(i)); }
      return trisHit(pos);
    };
    visualSource = 'src/client/render/env.ts building()（游戏画面同一段代码）';
  } catch (e: any) {
    console.log(`画面代码载不进来（${String(e?.message ?? e).split('\n')[0]}），改用 --shapes`);
    visualSource = 'buildingShape.ts 里照 env.ts 抄的盒子和圆柱（画面代码载不进来时的替代，不是画面本身）';
  }
}
/**
 * 射线打三角形（两面都算），返回最近的距离。近处的店铺模型一块地有十来万个三角形，three 自带的逐个试太慢：
 * 竖直往下的射线只看脚下那一格（1 米）里的，其余先用包围盒筛掉。
 */
function trisHit(pos: number[]): Hit {
  const n = pos.length / 9, P = Float64Array.from(pos), B = new Float64Array(n * 6), cells = new Map<number, number[]>(), key = (x: number, z: number) => x * 100003 + z;
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) { const a = P[i * 9 + k], b = P[i * 9 + 3 + k], c = P[i * 9 + 6 + k]; B[i * 6 + k] = Math.min(a, b, c) - 1e-6; B[i * 6 + 3 + k] = Math.max(a, b, c) + 1e-6; }
    for (let x = Math.floor(B[i * 6]); x <= Math.floor(B[i * 6 + 3]); x++) for (let z = Math.floor(B[i * 6 + 2]); z <= Math.floor(B[i * 6 + 5]); z++) { const k = key(x, z), a = cells.get(k); if (a) a.push(i); else cells.set(k, [i]); }
  }
  return (o, d, far) => {
    let best = Infinity;
    const x0 = Math.min(o.x, o.x + d.x * far), x1 = Math.max(o.x, o.x + d.x * far), y0 = Math.min(o.y, o.y + d.y * far), y1 = Math.max(o.y, o.y + d.y * far), z0 = Math.min(o.z, o.z + d.z * far), z1 = Math.max(o.z, o.z + d.z * far);
    const one = (i: number) => {
      const b = i * 6, a = i * 9;
      if (B[b] > x1 || B[b + 3] < x0 || B[b + 1] > y1 || B[b + 4] < y0 || B[b + 2] > z1 || B[b + 5] < z0) return;
      const e1x = P[a + 3] - P[a], e1y = P[a + 4] - P[a + 1], e1z = P[a + 5] - P[a + 2], e2x = P[a + 6] - P[a], e2y = P[a + 7] - P[a + 1], e2z = P[a + 8] - P[a + 2];
      const px = d.y * e2z - d.z * e2y, py = d.z * e2x - d.x * e2z, pz = d.x * e2y - d.y * e2x, det = e1x * px + e1y * py + e1z * pz;
      if (Math.abs(det) < 1e-12) return;
      const tx = o.x - P[a], ty = o.y - P[a + 1], tz = o.z - P[a + 2], u = (tx * px + ty * py + tz * pz) / det; if (u < 0 || u > 1) return;
      const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (d.x * qx + d.y * qy + d.z * qz) / det; if (v < 0 || u + v > 1) return;
      const t = (e2x * qx + e2y * qy + e2z * qz) / det; if (t >= 0 && t <= far && t < best) best = t;
    };
    if (d.x === 0 && d.z === 0) for (const i of cells.get(key(Math.floor(o.x), Math.floor(o.z))) ?? []) one(i);
    else for (let i = 0; i < n; i++) one(i);
    return best;
  };
}
/** 射线打盒子和圆柱（楼自己的坐标），返回最近的距离 */
function solidsHit(b: Building, solids: Solid[]): Hit {
  return (o, d, far) => {
    // 世界 → 楼自己的坐标
    const ox = o.x - b.x, oz = o.z - b.z, lx = ox * b.cos - oz * b.sin, lz = ox * b.sin + oz * b.cos, ly = o.y - b.y;
    const dx = d.x * b.cos - d.z * b.sin, dz = d.x * b.sin + d.z * b.cos, dy = d.y;
    let best = Infinity;
    for (const s of solids) {
      let t0 = 0, t1 = far;
      const slab = (p: number, v: number, lo: number, hi: number) => { if (Math.abs(v) < 1e-9) { if (p < lo || p > hi) { t0 = 1; t1 = 0; } return; } let a = (lo - p) / v, c = (hi - p) / v; if (a > c) [a, c] = [c, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, c); };
      slab(ly, dy, s.y0, s.y1);
      if (s.r === undefined) { slab(lx, dx, s.lx - s.hw, s.lx + s.hw); slab(lz, dz, s.lz - s.hd, s.lz + s.hd); }
      else {
        const px = lx - s.lx, pz = lz - s.lz, A = dx * dx + dz * dz, B = 2 * (px * dx + pz * dz), C = px * px + pz * pz - s.r * s.r;
        if (A < 1e-12) { if (C > 0) { t0 = 1; t1 = 0; } }
        else { const D = B * B - 4 * A * C; if (D < 0) { t0 = 1; t1 = 0; } else { const q = Math.sqrt(D); t0 = Math.max(t0, (-B - q) / (2 * A)); t1 = Math.min(t1, (-B + q) / (2 * A)); } }
      }
      if (t0 <= t1 && t0 < best) best = t0;
    }
    return best;
  };
}

// ---------------------------------------------------------------------------------------------------------------
// 碰撞：真的飞
/** 从 o 沿 d 飞 far 米：撞上这栋楼返回距离，没撞返回 Infinity；撞的是别的楼或地面返回 -1（这一趟不算） */
function flyHit(w: World, b: Building, o: Vector3, d: Vector3, far: number) {
  const s = newState(jet, o.x, o.y, o.z, Math.atan2(d.x, d.z));
  s.gear = false; s.onGround = false; s.speed = SPEED;
  for (let t = 0; t * SPEED * DT < far; t++) {
    const x0 = s.x, y0 = s.y, z0 = s.z;
    s.vx = d.x * SPEED; s.vy = d.y * SPEED; s.vz = d.z * SPEED; s.speed = SPEED; // 只看碰撞，不让它掉高度
    s.x += s.vx * DT; s.y += s.vy * DT; s.z += s.vz * DT;
    airContact(s, jet, w, DT, x0, y0, z0);
    if (s.crashed) {
      const who = shapedWorlds.has(w) ? shapeHit(w, s.x, s.y, s.z) ?? shapeHit(w, s.x, s.y + 1, s.z) : w.pointInBuilding(s.x, s.y, s.z) ?? w.pointInBuilding(s.x, s.y + 1, s.z);
      return who === b ? Math.hypot(s.x - o.x, s.y - o.y, s.z - o.z) : -1;
    }
    if (s.onGround) return -1; // 落到地上了（楼下面是坡），这次不算
  }
  return Infinity;
}

// ---------------------------------------------------------------------------------------------------------------
interface Tally { through: number; early: number; late: number; ghost: number; wall: number; ghostSkim: number; roof: number; worstEarly: number; worstLate: number }
const tally = (): Tally => ({ through: 0, early: 0, late: 0, ghost: 0, wall: 0, ghostSkim: 0, roof: 0, worstEarly: 0, worstLate: 0 });
const bad = (t: Tally) => t.early + t.late + t.ghost + t.wall + t.ghostSkim + t.roof > 0;

/** 一栋楼四面飞一遍，返回 [原来的碰撞, 新碰撞] 的统计 */
function sweep(wOld: World, wNew: World | null, b: Building, bNew: Building | null, vis: Hit, visTop: number): Tally[] {
  // 两个世界各有各的楼对象：撞到的是不是这栋，要和那个世界里的同一栋比（以前都和旧世界的比，新碰撞撞上的全被当成“撞了别的楼”跳过了）
  const own = [b, bNew ?? b];
  const res = [tally(), tally()];
  const ax = new Vector3(b.cos, 0, -b.sin), az = new Vector3(b.sin, 0, b.cos); // 楼自己的 x、z 轴在世界里的方向
  const ctr = new Vector3(b.x, 0, b.z);
  const ground = wOld.heightAt(b.x, b.z);
  const span = Math.hypot(b.w, b.d) / 2 + 20; // 起点离楼近一点，免得先撞上旁边的楼
  const heights = [0.2, 0.5, 0.85].map((f) => b.y + Math.max(3, (visTop - b.y) * f));
  if (visTop > b.y + b.h + 2) heights.push(b.y + b.h + (visTop - b.y - b.h) * 0.5);
  const faces: [Vector3, Vector3, number][] = [[ax, az, b.d / 2], [ax.clone().negate(), az, b.d / 2], [az, ax, b.w / 2], [az.clone().negate(), ax, b.w / 2]];
  for (const [n, side, sideHalf] of faces) {
    for (const hy of heights) {
      if (hy < ground + 2) continue;
      for (const lat of [-0.6, 0, 0.6]) {
        const o = ctr.clone().addScaledVector(n, span).addScaledVector(side, lat * sideHalf); o.y = hy;
        const d = n.clone().negate();
        const v = vis(o, d, span * 2);
        if (!isFinite(v)) continue; // 这条线上外形是空的，不算
        [wOld, wNew].forEach((w, k) => {
          if (!w) return;
          const c = flyHit(w, own[k], o, d, span * 2), t = res[k];
          if (c < 0) return;
          t.through++;
          if (!isFinite(c)) { t.ghost++; return; }
          const diff = c - v; // 负：还没碰到外形就撞了；正：钻进外形里才撞
          if (diff < -TOL.early) { t.early++; t.worstEarly = Math.min(t.worstEarly, +diff.toFixed(1)); }
          if (diff > TOL.late) { t.late++; t.worstLate = Math.max(t.worstLate, +diff.toFixed(1)); }
        });
      }
      // 擦：平行于这面飞
      const probe = ctr.clone().addScaledVector(n, span); probe.y = hy;
      const surf = vis(probe, n.clone().negate(), span * 2);
      if (!isFinite(surf)) continue;
      const faceOff = span - surf;
      const o0 = ctr.clone().addScaledVector(side, -(sideHalf + 25)); o0.y = hy;
      for (const off of [TOL.skim, -TOL.skim]) {
        if (off < 0 && faceOff < TOL.skim * 2 + 1) continue; // 太薄，里面放不下
        const o = o0.clone().addScaledVector(n, faceOff + off);
        // 这条线上外形里面是不是真的实心（凹进去的地方不算）
        if (off < 0 && !isFinite(vis(o, side, (sideHalf + 25) * 2))) continue;
        [wOld, wNew].forEach((w, k) => {
          if (!w) return;
          const c = flyHit(w, own[k], o, side, (sideHalf + 25) * 2), t = res[k];
          if (c < 0) return;
          const near = isFinite(c);
          if (off > 0 && near) t.wall++;
          if (off < 0 && !isFinite(c)) t.ghostSkim++;
        });
      }
    }
  }
  // 掠顶：先从上往下量这条线上看得见的最高处
  const down = new Vector3(0, -1, 0);
  for (const [along, half, side, sideHalf] of [[ax, b.w / 2, az, b.d / 2], [az, b.d / 2, ax, b.w / 2]] as const) for (const lat of [-0.6, 0, 0.6]) {
    const reach = half + 15, sky = visTop + 60;
    let top = -Infinity;
    for (let t = -reach; t <= reach; t += 1) for (const e of [-0.5, 0, 0.5]) {
      const o = ctr.clone().addScaledVector(along, t).addScaledVector(side, lat * sideHalf + e); o.y = sky;
      const v = vis(o, down, sky - b.y); if (isFinite(v)) top = Math.max(top, sky - v);
    }
    if (top < ground + 3) continue; // 这条线上没有楼
    const o = ctr.clone().addScaledVector(along, -reach).addScaledVector(side, lat * sideHalf); o.y = top + TOL.skim;
    [wOld, wNew].forEach((w, k) => { if (!w) return; const c = flyHit(w, own[k], o, along, reach * 2); if (c >= 0 && isFinite(c)) res[k].roof++; });
  }
  return res;
}

async function main() {
  await loadVisual();
  const perMap: any[] = [];
  let anyBadNew = false;
  for (const id of mapIds) {
    const def = MAP_BY_ID[id];
    if (!def) { console.log(`跳过 ${id}：maps.ts 里没有`); continue; }
    if (def.tiles) { console.log(`跳过 ${id}：大地图的楼来自数据块（47 万栋），另做抽样`); continue; }
    const t0 = performance.now();
    const wOld = buildWorld(def, true);
    const wNew = oldOnly ? null : buildWorld(def, true);
    if (wNew) shapedWorlds.add(wNew);
    const byType: Record<string, { n: number; old: Tally & { bad: number }; neu: Tally & { bad: number } }> = {};
    const worst: any[] = [];
    let badOld = 0, badNew = 0, n = 0;
    for (const b of wOld.buildings) {
      const vis = (meshOf ? meshOf(wOld, b) : null) ?? solidsHit(b, solidsOf(wOld, b));
      const visTop = b.y + Math.max(...solidsOf(wOld, b).map((s) => s.y1));
      const [o, nw] = sweep(wOld, wNew, b, wNew ? wNew.buildings[n] : null, vis, visTop);
      n++;
      const T = (byType[isShopLot(wOld, b) ? '商业街' : b.type] ??= { n: 0, old: { ...tally(), bad: 0 }, neu: { ...tally(), bad: 0 } });
      T.n++;
      for (const [src, dst] of [[o, T.old], [nw, T.neu]] as const) {
        for (const k of ['through', 'early', 'late', 'ghost', 'wall', 'ghostSkim', 'roof'] as const) dst[k] += src[k];
        dst.worstEarly = Math.min(dst.worstEarly, src.worstEarly); dst.worstLate = Math.max(dst.worstLate, src.worstLate);
      }
      if (bad(o)) { badOld++; T.old.bad++; }
      if (wNew && bad(nw)) { badNew++; T.neu.bad++; if (worst.length < 20) worst.push({ type: isShopLot(wOld, b) ? '商业街' : b.type, x: Math.round(b.x), z: Math.round(b.z), h: b.h, ...nw }); }
    }
    if (badNew) anyBadNew = true;
    const sec = ((performance.now() - t0) / 1000).toFixed(0);
    console.log(`\n== ${id}：${n} 栋。对不上的：原来的碰撞 ${badOld} 栋${wNew ? `，新碰撞 ${badNew} 栋` : ''}（${sec} 秒）`);
    const line = (t: Tally & { bad: number }) => `${t.bad} 栋（早撞 ${t.early}，最多早 ${-t.worstEarly} 米；晚撞 ${t.late}，最多晚 ${t.worstLate} 米；穿过去 ${t.ghost}；贴边看不见的墙 ${t.wall}；贴里面穿模 ${t.ghostSkim}；楼顶上看不见的墙 ${t.roof}）`;
    for (const [t, v] of Object.entries(byType).sort((a, b) => b[1].old.bad - a[1].old.bad)) {
      if (!v.old.bad && !v.neu.bad) continue;
      console.log(`  ${t.padEnd(11)} 共 ${v.n}：原来 ${line(v.old)}${wNew ? `\n  ${''.padEnd(11)}         改后 ${line(v.neu)}` : ''}`);
    }
    perMap.push({ map: id, buildings: n, badOld, badNew, byType, worstNew: worst });
  }
  console.log(`\n外形来自：${visualSource}`);
  if (outPath) writeFileSync(outPath, JSON.stringify({ visualSource, speed: SPEED, dt: DT, tol: TOL, maps: perMap }, null, 1));
  process.exit(anyBadNew ? 1 : 0);
}
main();
