// 飞机撞楼用的形状：按画面里楼的样子（src/client/render/env.ts 的 building()、terminalArt.ts 的 craneFinish()）
// 拆成几个盒子和圆柱，比 world.ts 里“一栋楼一个盒子”更贴近看到的样子。只给飞机用（physics.ts airContact），
// 只在离线房间开（shapedWorlds，Room 和 game.ts 在离线时登记），联机房间和改之前一样。
//
// 读码对出来的差别（scripts/mapplay/building-sweep.ts 量）：
//   塔吊：原来没有碰撞（world.ts 跳过 crane），画面上有四条腿、平台和往后伸出 1.5 倍长的吊臂。
//   工厂：画面上的烟囱高到楼高的 2.2 倍，在盒子外面一角；原来只到楼顶。
//   高楼（80 米以上，市区中心以外）：上面 38% 缩成 74% 宽，原来整块盒子一直到顶，上段四周有看不见的墙。
//   塔台：旁边还有一栋 2 倍宽的平房、塔顶的玻璃房比塔身宽，都在盒子外面。
//   圆顶：旁边的尖塔在盒子外面，高到 1.4 倍楼高。
//   教堂：尖顶到 1.45 倍楼高。
//   烟囱、灯塔：上细下粗的圆柱，原来是方盒子，四角有看不见的墙。
//   油罐：圆柱加圆顶，原来是方盒子。
//   房子、山间小屋：坡屋顶在盒子上面，按屋顶一半高补上。
//   商业街：都市图离市中心最近的 110 块房屋地画的是店铺（V180），比原来的坡屋顶低约 10 米，形状在 metroShops.ts。
// 市区中心的高楼用 street/metroArt.ts 的 metroBuilding() 画（放样的外壳），这里没法照抄，还用原来的盒子；
// GPT 换了模型以后，用 building-sweep.ts 量一遍，再按新模型改这张表。
import { isShopLot, shopSolids } from './metroShops';
import type { Building, World } from './world';

/** 在这些世界里飞机按形状撞楼（离线房间） */
export const shapedWorlds = new WeakSet<World>();

/** 楼自己坐标里的一块实心：盒子（中心 lx,lz，半宽 hw,hd）或圆柱（半径 r），从 y0 到 y1（离楼底） */
export type Solid = { lx: number; lz: number; y0: number; y1: number } & ({ hw: number; hd: number; r?: undefined } | { r: number; hw?: undefined; hd?: undefined });

const box = (lx: number, lz: number, w: number, d: number, y0: number, y1: number): Solid => ({ lx, lz, hw: w / 2, hd: d / 2, y0, y1 });
const cyl = (lx: number, lz: number, r: number, y0: number, y1: number): Solid => ({ lx, lz, r, y0, y1 });

const cache = new WeakMap<Building, Solid[]>();
/** 画面里这栋楼的实心部分 */
export function solidsOf(w: World, b: Building): Solid[] {
  let s = cache.get(b);
  if (s) return s;
  s = make(w, b);
  cache.set(b, s);
  return s;
}

function make(world: World, b: Building): Solid[] {
  const { w, d, h } = b;
  const metro = world.def.id === 'metro' && (b.type === 'tower' || b.type === 'skyscraper' || (b.type === 'apartment' && Math.hypot(b.x - 450, b.z - 100) < 1000));
  if (metro) return [box(0, 0, w, d, 0, h)];
  switch (b.type) {
    case 'house': case 'shed': case 'chalet': {
      // 都市图市中心的商业街：这些房屋地画的是两排店铺，不是坡屋顶的房子（metroShops.ts，和画质无关）
      if (isShopLot(world, b)) return shopSolids(b);
      const rh = Math.min(w, d) * (b.type === 'chalet' ? 0.55 : 0.45);
      return [box(0, 0, w, d, 0, h), box(0, 0, w < d ? w * 0.5 : w, w < d ? d : d * 0.5, h, h + rh * 0.75)];
    }
    case 'tower': case 'skyscraper': {
      if (h <= 80) return [box(0, 0, w + 0.4, d + 0.4, 0, h + 1), box(w * 0.2, 0, 3, 3, h, h + 2.5)];
      const h1 = h * 0.62;
      return [box(0, 0, w + 1, d + 1, 0, 4), box(0, 0, w, d, 0, h1 + 0.6), box(0, 0, w * 0.74, d * 0.74, h1, h), box(0, 0, w * 0.4, d * 0.4, h, h + 4), cyl(0, 0, 0.6, h + 4, h + 18)];
    }
    case 'factory':
      return [box(0, 0, w, d, 0, h), cyl(w * 0.35, -d * 0.35, 2, 0, h * 2.2), cyl(-w * 0.3, d / 2 + 4, 2.5, 0, h * 0.8)];
    case 'control':
      return [box(0, 0, w * 0.55, d * 0.55, 0, h * 0.8), box(0, 0, w * 1.3, d * 1.3, h * 0.8, h * 0.8 + 1), cyl(0, 0, w * 0.62, h * 0.8 + 1, h * 0.94 + 1.8), cyl(0, 0, 0.3, h, h + 7), box(w * 1.2, 0, w * 2, d * 1.3, 0, 5)];
    case 'tank':
      return [cyl(0, 0, w / 2, 0, h + w * 0.11)];
    case 'dome':
      return [cyl(0, 0, w / 2, 0, h * 0.5), cyl(0, 0, w * 0.36, h * 0.5, h * 0.5 + w * 0.36), cyl(w * 0.7, 0, 1.1, 0, h * 1.4 + 3)];
    case 'lighthouse': case 'chimney':
      return [cyl(0, 0, w / 2, 0, h * 0.5), cyl(0, 0, w / 2 * 0.75, h * 0.5, h), ...(b.type === 'lighthouse' ? [cyl(0, 0, w * 0.25, h, h + 3)] : [])];
    case 'church':
      return [box(0, 0, w, d, 0, h * 0.55), box(0, 0, w * 0.5, d, h * 0.55, h * 0.55 + w * 0.35), box(0, d / 2 - w * 0.2, w * 0.4, w * 0.4, 0, h * 0.95), cyl(0, d / 2 - w * 0.2, w * 0.16, h * 0.95, h * 1.45)];
    case 'crane': {
      // terminalArt.ts craneFinish：四条腿、平台、两根吊臂（往后伸到 1.48 倍长，变体 1 是 0.75 倍）、机房
      const zz = Math.abs(Math.round(b.x / 115 + b.z / 58)) % 4 === 1 ? -0.75 : -1.48;
      const legs: Solid[] = [];
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) legs.push(box(sx * w * 0.4, sz * d * 0.35, 1.4, 1.8, 0, h * 0.69));
      const boomLen = d * (0.44 - zz), boomZ = d * (zz + 0.44) / 2;
      return [...legs, box(0, 0, w * 0.86, d * 0.83, h * 0.66, h * 0.72), box(0, boomZ, w * 0.3 + 0.8, boomLen, h * 0.79, h * 0.99), box(0, d * 0.3, w * 0.24, d * 0.13, h * 0.69, h * 0.92)];
    }
    default:
      return [box(0, 0, w, d, 0, h)];
  }
}

/** 这栋楼伸出原来盒子多远（米），找附近的楼时要放宽这么多 */
export const REACH = 50;

/** 点 (x,y,z) 在哪栋楼的实心里（按画面形状），没有就是 null */
export function shapeHit(world: World, x: number, y: number, z: number): Building | null {
  for (let gx = Math.floor((x - REACH) / 100); gx <= Math.floor((x + REACH) / 100); gx++) {
    for (let gz = Math.floor((z - REACH) / 100); gz <= Math.floor((z + REACH) / 100); gz++) {
      const arr = world.buildingsNear(gx * 100 + 50, gz * 100 + 50);
      for (const b of arr) {
        if (y < b.y - 2) continue;
        const dx = x - b.x, dz = z - b.z;
        if (dx * dx + dz * dz > (Math.hypot(b.w, b.d) / 2 + REACH) ** 2) continue;
        const lx = dx * b.cos - dz * b.sin, lz = dx * b.sin + dz * b.cos, ly = y - b.y;
        for (const s of solidsOf(world, b)) {
          if (ly < s.y0 || ly > s.y1) continue;
          if (s.r !== undefined) { if ((lx - s.lx) ** 2 + (lz - s.lz) ** 2 < s.r * s.r) return b; }
          else if (Math.abs(lx - s.lx) < s.hw && Math.abs(lz - s.lz) < s.hd) return b;
        }
      }
    }
  }
  return null;
}

/** 画面形状里最高的地方（离楼底），给“这附近有没有楼会挡路”的快速判断用 */
export function shapeTop(world: World, b: Building) { let t = 0; for (const s of solidsOf(world, b)) t = Math.max(t, s.y1); return t; }

/**
 * 一段直线（这一步飞过的路）第一次碰到哪栋楼的形状：返回 0..1 之间的位置，没碰到返回 -1。
 * 按段精确算，不再每 3 米取一个点，所以塔台顶上的细天线（0.6 米粗）、塔吊的细吊臂也撞得上。
 */
export function shapeSegHit(world: World, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): number {
  const ex = x1 - x0, ey = y1 - y0, ez = z1 - z0, len = Math.hypot(ex, ey, ez);
  if (len < 1e-6) return shapeHit(world, x1, y1, z1) ? 1 : -1;
  const seen = new Set<Building>();
  let best = -1;
  const lo = Math.min(y0, y1);
  for (let gx = Math.floor((Math.min(x0, x1) - REACH) / 100); gx <= Math.floor((Math.max(x0, x1) + REACH) / 100); gx++) {
    for (let gz = Math.floor((Math.min(z0, z1) - REACH) / 100); gz <= Math.floor((Math.max(z0, z1) + REACH) / 100); gz++) {
      for (const b of world.buildingsNear(gx * 100 + 50, gz * 100 + 50)) {
        if (seen.has(b)) continue;
        seen.add(b);
        if (lo > b.y + shapeTop(world, b)) continue;
        // 楼自己的坐标
        const ox = x0 - b.x, oz = z0 - b.z;
        const lx = ox * b.cos - oz * b.sin, lz = ox * b.sin + oz * b.cos, ly = y0 - b.y;
        const dx = ex * b.cos - ez * b.sin, dz = ex * b.sin + ez * b.cos, dy = ey;
        for (const s of solidsOf(world, b)) {
          let t0 = 0, t1 = best >= 0 ? best : 1;
          const slab = (p: number, v: number, a: number, c: number) => {
            if (Math.abs(v) < 1e-12) { if (p < a || p > c) { t0 = 1; t1 = 0; } return; }
            let u = (a - p) / v, w = (c - p) / v; if (u > w) [u, w] = [w, u];
            if (u > t0) t0 = u; if (w < t1) t1 = w;
          };
          slab(ly, dy, s.y0, s.y1);
          if (s.r === undefined) { slab(lx, dx, s.lx - s.hw, s.lx + s.hw); slab(lz, dz, s.lz - s.hd, s.lz + s.hd); }
          else {
            const px = lx - s.lx, pz = lz - s.lz, A = dx * dx + dz * dz, B = 2 * (px * dx + pz * dz), C = px * px + pz * pz - s.r * s.r;
            if (A < 1e-12) { if (C > 0) { t0 = 1; t1 = 0; } }
            else { const D = B * B - 4 * A * C; if (D < 0) { t0 = 1; t1 = 0; } else { const q = Math.sqrt(D); t0 = Math.max(t0, (-B - q) / (2 * A)); t1 = Math.min(t1, (-B + q) / (2 * A)); } }
          }
          if (t0 <= t1) best = t0;
        }
      }
    }
  }
  return best;
}
