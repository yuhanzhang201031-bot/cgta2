// 都市图商业街：飞机的碰撞和画出来的店铺是不是一样高。
//
// 外形直接读模型文件（src/client/render/metroModels/*.bin，近处看到的那一档；models.json 是远处那一档），从上往下
// 量每 10 厘米一格的高度，再按 src/shared/metroShops.ts 摆到 110 块地上（画面 metroBlocks.ts 用的是同一份摆法）。
//   一、metroShops.ts 里的形状表对不对得上模型：哪里比模型高（空气墙）、哪里比模型低（穿模）。
//   二、用游戏自己的 airContact() 真飞，110 块地全查（低画质只画前 40 块，碰撞仍是 110 块，不看画质）：
//       掠过：在这条线上看得见的最高处再高 1.5 米平飞过去，不许撞到这块地。
//       撞上：在店铺一半高、贴近屋檐的高度平飞进去，必须坠毁，而且撞的位置离看得见的墙不超过 1 米。
// 不用 three 的射线，也不用显卡。用法：npx tsx scripts/mapplay/shop-shapes-check.ts
import { readFileSync } from 'node:fs';
import { MAP_BY_ID } from '../../src/shared/maps';
import { buildWorld, type Building } from '../../src/shared/world';
import { VEHICLES } from '../../src/shared/vehicles';
import { airContact, newState } from '../../src/shared/physics';
import { shapeHit, shapedWorlds, solidsOf } from '../../src/shared/buildingShape';
import { SHOP_IDS, SHOP_LOTS, SHOP_MODEL, shopLots, shopRow, type ShopId } from '../../src/shared/metroShops';

const DIR = 'src/client/render/metroModels/';
const table = JSON.parse(readFileSync(DIR + 'models.json', 'utf8'));
let failed = 0;
const check = (ok: boolean, what: string, got: string) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}（${got}）`); };

// ---------------------------------------------------------------------------------------------------- 模型从上往下看
const S = 0.1;
interface Top { nx: number; nz: number; w: number; d: number; h: Float32Array }
/** 一堆三角形（x, y, z 连着放）从上往下看的高度 */
function seen(tris: Float32Array | number[], w: number, d: number): Top {
  const nx = Math.ceil(w / S), nz = Math.ceil(d / S), h = new Float32Array(nx * nz);
  for (let i = 0; i < tris.length; i += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = tris.slice(i, i + 9) as unknown as number[];
    const den = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(den) < 1e-9) continue;
    const gx0 = Math.max(0, Math.ceil((Math.min(ax, bx, cx) + w / 2) / S - 0.5)), gx1 = Math.min(nx - 1, Math.floor((Math.max(ax, bx, cx) + w / 2) / S - 0.5));
    const gz0 = Math.max(0, Math.ceil((Math.min(az, bz, cz) + d / 2) / S - 0.5)), gz1 = Math.min(nz - 1, Math.floor((Math.max(az, bz, cz) + d / 2) / S - 0.5));
    for (let gz = gz0; gz <= gz1; gz++) for (let gx = gx0; gx <= gx1; gx++) {
      const x = (gx + 0.5) * S - w / 2, z = (gz + 0.5) * S - d / 2;
      const l1 = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / den, l2 = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / den, l3 = 1 - l1 - l2;
      if (l1 < -1e-6 || l2 < -1e-6 || l3 < -1e-6) continue;
      h[gz * nx + gx] = Math.max(h[gz * nx + gx], l1 * ay + l2 * by + l3 * cy);
    }
  }
  return { nx, nz, w, d, h };
}
function near(id: ShopId): Top {
  const { head } = table[id], f = readFileSync(DIR + id + '.bin'), buf = f.buffer.slice(f.byteOffset, f.byteOffset + f.byteLength) as ArrayBuffer, k = head.scale, out: number[] = [];
  for (const m of head.meshes) {
    const p = new Int16Array(buf, m.p, m.n * 4), ix = m.w === 4 ? new Uint32Array(buf, m.x, m.i) : new Uint16Array(buf, m.x, m.i);
    for (let i = 0; i < m.i; i++) { const j = ix[i] * 4; out.push(p[j] * k, p[j + 1] * k, p[j + 2] * k); }
  }
  return seen(out, head.size[0], head.size[2]);
}
function far(id: ShopId): Top {
  const f = table[id].far, out: number[] = [];
  for (const j of f.i) out.push(f.p[j * 3], f.p[j * 3 + 1], f.p[j * 3 + 2]);
  return seen(out, table[id].head.size[0], table[id].head.size[2]);
}
const NEAR = Object.fromEntries(SHOP_IDS.map((id) => [id, near(id)])) as Record<ShopId, Top>;

console.log('一、形状表对模型');
for (const id of SHOP_IDS) {
  const size = table[id].head.size as number[], parts = SHOP_MODEL[id].parts;
  const same = SHOP_MODEL[id].size.every((v, i) => Math.abs(v - size[i]) < 0.002);
  const worst = (t: Top) => {
    let over = 0, under = 0, n = 0, low = 0;
    for (let gz = 0; gz < t.nz; gz++) for (let gx = 0; gx < t.nx; gx++) {
      const x = (gx + 0.5) * S - t.w / 2, z = (gz + 0.5) * S - t.d / 2;
      // 边上 20 厘米以内的差别是格子和墙的位置对不齐，不是高度
      if (parts.some((p) => Math.min(Math.abs(x - p[0]), Math.abs(x - p[1]), Math.abs(z - p[2]), Math.abs(z - p[3])) < 0.2)) continue;
      const mine = Math.max(0, ...parts.filter((p) => x > p[0] && x < p[1] && z > p[2] && z < p[3]).map((p) => p[4])), h = t.h[gz * t.nx + gx];
      n++; over = Math.max(over, mine - h); if (h > 1.3) { under = Math.max(under, h - mine); if (h - mine > 0.6) low++; }
    }
    return { over, under, low: low / n };
  };
  const a = worst(NEAR[id]), b = worst(far(id));
  check(same && a.over <= 0.5 && a.low <= 0.02, `${id}：近处的模型`, `最多比模型高 ${a.over.toFixed(2)} 米，低 ${a.under.toFixed(2)} 米（低过 0.6 米的面积 ${(a.low * 100).toFixed(1)}%）；远处那一档最多高 ${b.over.toFixed(2)}、低 ${b.under.toFixed(2)} 米${same ? '' : '；尺寸和 models.json 不一样'}`);
}

// ---------------------------------------------------------------------------------------------------- 真飞
const w = buildWorld(MAP_BY_ID.metro, true); shapedWorlds.add(w);
const lots = shopLots(w.buildings), jet = VEHICLES['f16c'], SPEED = 200, DT = 1 / 40;
/** 这块地上某点（地自己的坐标）看得见的最高处，离楼底 */
function visible(b: Building, lx: number, lz: number) {
  let top = 0;
  for (const p of shopRow(b)) {
    const c = Math.cos(p.turn), s = Math.sin(p.turn), dx = lx - p.x, dz = lz - p.z, mx = (dx * c - dz * s) / p.sx, mz = (dx * s + dz * c) / p.sz, t = NEAR[p.id];
    const gx = Math.floor((mx + t.w / 2) / S), gz = Math.floor((mz + t.d / 2) / S);
    if (gx >= 0 && gz >= 0 && gx < t.nx && gz < t.nz) top = Math.max(top, t.h[gz * t.nx + gx] * p.sy);
  }
  return top;
}
/** 从地自己的坐标 (x0,z0) 平飞到 (x1,z1)，离楼底 y：撞上这块地返回飞了多远，没撞 Infinity，先撞了别的 -1 */
function fly(b: Building, x0: number, z0: number, x1: number, z1: number, y: number) {
  const at = (lx: number, lz: number) => [b.x + lx * b.cos + lz * b.sin, b.z - lx * b.sin + lz * b.cos];
  const [ax, az] = at(x0, z0), [bx, bz] = at(x1, z1), len = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len;
  const s = newState(jet, ax, b.y + y, az, Math.atan2(ux, uz)); s.gear = false; s.onGround = false;
  for (let d = 0; d < len; d += SPEED * DT) {
    const px = s.x, py = s.y, pz = s.z;
    s.vx = ux * SPEED; s.vy = 0; s.vz = uz * SPEED; s.speed = SPEED; s.x += s.vx * DT; s.z += s.vz * DT;
    airContact(s, jet, w, DT, px, py, pz);
    if (s.crashed) { const who = shapeHit(w, s.x, s.y, s.z) ?? shapeHit(w, s.x + ux * 0.05, s.y, s.z + uz * 0.05) ?? shapeHit(w, s.x, s.y + 1, s.z); return who === b ? Math.hypot(s.x - ax, s.z - az) : -1; }
    if (s.onGround) return -1;
  }
  return Infinity;
}
let skim = 0, wall = 0, hit = 0, ghost = 0, early = 0, late = 0, skipped = 0, grazed = 0, wallLots = new Set<Building>(), cut = 0;
for (const b of lots) {
  for (const axis of [0, 1]) for (const lat of [-0.75, -0.4, 0.05, 0.4, 0.75]) for (const dir of [1, -1]) {
    const L = (axis ? b.d : b.w) / 2 + 12, o = lat * (axis ? b.w : b.d) / 2;
    const p = (t: number): [number, number] => axis ? [o, t * dir] : [t * dir, o];
    let top = 0, eave = Infinity, wallAt = Infinity;
    const line: [number, number][] = []; for (let t = -L; t <= L; t += 0.1) { const v = visible(b, ...p(t)); line.push([t + L, v]); top = Math.max(top, v); }
    if (top < 4) continue; // 这条线上没有店铺（两排中间的后巷）
    for (const [, v] of line) if (v > 6) eave = Math.min(eave, v);
    // 掠过：看得见的最高处再高 1.5 米
    const over = fly(b, ...p(-L), ...p(L), top + 1.5);
    if (over === -1) skipped++; else { skim++; if (isFinite(over)) { wall++; wallLots.add(b); } }
    for (const y of [Math.min(eave, 9) * 0.5, eave - 0.7]) {
      wallAt = line.find(([, v]) => v > y)?.[0] ?? Infinity; if (!isFinite(wallAt)) continue;
      // 只算真的迎面撞上的：左右 30 厘米也是墙、至少 1 米厚。正好贴着墙面平行擦过、只碰到一条 30 厘米宽的檐口，不算
      const solid = (side: number) => { let n = 0; for (let t = -L; t <= L; t += 0.1) { const [x, z] = p(t); if (visible(b, x + (axis ? side : 0), z + (axis ? 0 : side)) > y) n++; } return n * 0.1; };
      if (Math.min(solid(-0.3), solid(0), solid(0.3)) < 1) { grazed++; continue; }
      const c = fly(b, ...p(-L), ...p(L), y);
      if (c === -1) { skipped++; continue; }
      hit++; if (!isFinite(c)) { ghost++; continue; }
      early = Math.max(early, wallAt - c); late = Math.max(late, c - wallAt); if (Math.abs(c - wallAt) > 1) cut++;
    }
  }
}
const tops = lots.map((b) => Math.max(...solidsOf(w, b).map((s) => s.y1))), vis = lots.map((b) => { let t = 0; for (const p of shopRow(b)) t = Math.max(t, SHOP_MODEL[p.id].size[1] * p.sy); return t; });
const mid = (a: number[]) => [...a].sort((p, q) => p - q)[a.length >> 1];
console.log(`\n二、真飞（${lots.length} 块地；碰撞最高处中位 ${mid(tops).toFixed(1)} 米，画出来的最高处中位 ${mid(vis).toFixed(1)} 米；先撞到别的楼或地面、不算的 ${skipped} 次，只贴着墙皮或檐口擦过、不算的 ${grazed} 次）`);
check(lots.length === SHOP_LOTS && skim > 500 && wall === 0, '从店铺屋顶上方 1.5 米掠过不会撞到空气', `${skim} 次里撞了 ${wall} 次，${wallLots.size} 块地`);
check(hit > 500 && ghost === 0, '飞进店铺一定坠毁', `${hit} 次里穿过去 ${ghost} 次`);
check(cut <= hit * 0.01, '撞的位置就是看得见的墙', `最多早 ${early.toFixed(1)} 米、晚 ${late.toFixed(1)} 米；差 1 米以上 ${cut} 次`);
console.log(failed ? `\n${failed} 项不过` : '\n全部通过');
process.exit(failed ? 1 : 0);
