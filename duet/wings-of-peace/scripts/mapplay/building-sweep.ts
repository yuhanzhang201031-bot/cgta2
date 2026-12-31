// 沿每栋楼四面飞过去，看“碰撞”和“外形”差多少。
//
// 碰撞：用游戏自己的 airContact()（physics.ts，服务器和离线都走它），让一架喷气机以 200 米/秒直线飞，每步 1/40 秒，
//       和对局里一模一样；撞上就记下撞在哪。量两遍：原来的碰撞（联机房间现在用的），和离线房间的新碰撞
//       （src/shared/buildingShape.ts，按画面形状、整段都查）。
// 外形：楼在画面里的样子，两种来源：
//   默认：src/client/render/env.ts 的 building()（市区中心的高楼走 street/metroArt.ts），在 Node 里直接生成三角形，
//         用 three 的射线去量。要装了 three（npm ci）才能跑。GPT 换了模型以后，改 visualMesh() 让它返回新模型
//         在世界坐标里的几何体即可，脚本其余部分不用动。
//   --shapes：用 buildingShape.ts 里照 env.ts 抄的盒子和圆柱当外形（不用 three）。拿它量“新碰撞”只能看出采样误差，
//         量“原来的碰撞”能看出原来差在哪；这个来源是我照代码抄的，不是画面本身，结论要用默认来源再核一遍。
//
// 每栋楼四个面，每面三种飞法：
//   穿：垂直对着这面飞进去（三个高度 × 三个左右位置；外形高出数据盒子的那段再加一个高度）。看撞的点比外形表面
//       早了多少米（看不见的墙）、晚了多少米，或者根本没撞（穿模）。
//   擦外：贴着这面、离外形 3 米平行飞过，不该撞。撞了 = 看不见的墙。
//   擦内：离外形 3 米、在里面平行飞过，该撞。没撞 = 穿模。
//
// 用法：npx tsx scripts/mapplay/building-sweep.ts [地图,地图|all] [输出.json] [--shapes] [--old-only]
// 新地图：在 maps.ts 里登记以后，把地图 id 写在第一个参数里即可。
import { writeFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { MAP_BY_ID, MAPS } from '../../src/shared/maps';
import { FRONT_MAPS } from '../../src/shared/airfrontMaps';
import { buildWorld, type Building, type World } from '../../src/shared/world';
import { VEHICLES } from '../../src/shared/vehicles';
import { airContact, newState } from '../../src/shared/physics';
import { shapeHit, shapedWorlds, solidsOf, type Solid } from '../../src/shared/buildingShape';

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
    const env: any = await import('../../src/client/render/env');
    const noise: any = await import('../../src/shared/noise');
    const Cls = Object.values(env).find((v: any) => typeof v === 'function' && v.prototype && typeof v.prototype.building === 'function') as any;
    if (!Cls) throw new Error('env.ts 里找不到画楼的 building()');
    const ray = new THREE.Raycaster();
    meshOf = (w, b) => {
      const parts: any[] = [];
      const self = { w, gfx: { effects: 'high', shadows: 1 }, night: false };
      const add = (bb: Building, _mk: string, g: any) => { const c = g.index ? g.toNonIndexed() : g; c.rotateY(bb.rot); c.translate(bb.x, bb.y, bb.z); parts.push(c); };
      try { Cls.prototype.building.call(self, b, add, new noise.RNG(w.def.seed + 17)); } catch { return null; }
      if (!parts.length) return null;
      const pos: number[] = [];
      for (const g of parts) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) pos.push(p.getX(i), p.getY(i), p.getZ(i)); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
      return (o, d, far) => { ray.set(new THREE.Vector3(o.x, o.y, o.z), new THREE.Vector3(d.x, d.y, d.z)); ray.far = far; const h = ray.intersectObject(mesh, false); return h.length ? h[0].distance : Infinity; };
    };
    visualSource = 'src/client/render/env.ts building()（游戏画面同一段代码）';
  } catch (e: any) {
    console.log(`画面代码载不进来（${String(e?.message ?? e).split('\n')[0]}），改用 --shapes`);
    visualSource = 'buildingShape.ts 里照 env.ts 抄的盒子和圆柱（画面代码载不进来时的替代，不是画面本身）';
  }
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
interface Tally { through: number; early: number; late: number; ghost: number; wall: number; ghostSkim: number; worstEarly: number; worstLate: number }
const tally = (): Tally => ({ through: 0, early: 0, late: 0, ghost: 0, wall: 0, ghostSkim: 0, worstEarly: 0, worstLate: 0 });
const bad = (t: Tally) => t.early + t.late + t.ghost + t.wall + t.ghostSkim > 0;

/** 一栋楼四面飞一遍，返回 [原来的碰撞, 新碰撞] 的统计 */
function sweep(wOld: World, wNew: World | null, b: Building, vis: Hit, visTop: number): Tally[] {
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
          const c = flyHit(w, b, o, d, span * 2), t = res[k];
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
          const c = flyHit(w, b, o, side, (sideHalf + 25) * 2), t = res[k];
          if (c < 0) return;
          const near = isFinite(c);
          if (off > 0 && near) t.wall++;
          if (off < 0 && !isFinite(c)) t.ghostSkim++;
        });
      }
    }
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
      const [o, nw] = sweep(wOld, wNew, b, vis, visTop);
      n++;
      const T = (byType[b.type] ??= { n: 0, old: { ...tally(), bad: 0 }, neu: { ...tally(), bad: 0 } });
      T.n++;
      for (const [src, dst] of [[o, T.old], [nw, T.neu]] as const) {
        for (const k of ['through', 'early', 'late', 'ghost', 'wall', 'ghostSkim'] as const) dst[k] += src[k];
        dst.worstEarly = Math.min(dst.worstEarly, src.worstEarly); dst.worstLate = Math.max(dst.worstLate, src.worstLate);
      }
      if (bad(o)) { badOld++; T.old.bad++; }
      if (wNew && bad(nw)) { badNew++; T.neu.bad++; if (worst.length < 20) worst.push({ type: b.type, x: Math.round(b.x), z: Math.round(b.z), h: b.h, ...nw }); }
    }
    if (badNew) anyBadNew = true;
    const sec = ((performance.now() - t0) / 1000).toFixed(0);
    console.log(`\n== ${id}：${n} 栋。对不上的：原来的碰撞 ${badOld} 栋${wNew ? `，新碰撞 ${badNew} 栋` : ''}（${sec} 秒）`);
    const line = (t: Tally & { bad: number }) => `${t.bad} 栋（早撞 ${t.early}，最多早 ${-t.worstEarly} 米；晚撞 ${t.late}，最多晚 ${t.worstLate} 米；穿过去 ${t.ghost}；贴边看不见的墙 ${t.wall}；贴里面穿模 ${t.ghostSkim}）`;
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
