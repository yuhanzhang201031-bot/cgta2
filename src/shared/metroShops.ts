// The city map's shopping streets: which house lots become shops, where each shop stands on its lot, and how high it is.
// Drawn by src/client/render/metroBlocks.ts and flown into by buildingShape.ts, both from here, so what an aircraft hits
// is where the shops are drawn. Nothing here knows about graphics settings: the 110 lots are shops for collisions on
// every device, also where low graphics draws fewer of them.
import type { Building, World } from './world';

export type ShopId = 'aster' | 'harbor' | 'loom' | 'rill';
export const SHOP_IDS: ShopId[] = ['aster', 'rill', 'harbor', 'loom'];
/** the house lots nearest to the centre of the city are shopping streets */
export const SHOP_LOTS = 110;

/** Solid part of a shop model, metres in the model's own frame (x across the front, z from back to front): x0, x1, z0, z1, top. */
type Part = [number, number, number, number, number];
/**
 * Outer size (width, height, depth) of each model in metroModels/models.json, and its solid parts read off the close
 * model from above. The front 2.2 m of a lot is an open forecourt; railings, lamps and planters are left out. After a
 * model changes, `npx tsx scripts/mapplay/shop-shapes-check.ts` compares both with the model files.
 */
export const SHOP_MODEL: Record<ShopId, { size: [number, number, number]; parts: Part[] }> = {
  // flat roof, a stair house on it, a flue at the back
  aster: { size: [6.8, 9.43, 10.8855], parts: [[-3.4, 3.4, -5.44, 2.72, 8.05], [-1.75, 1.75, -3.05, -.35, 9.4], [-2.65, -1.95, -4.65, -3.5, 9.4], [-3, 3, 2.72, 3.27, 3.1]] },
  // low gable across the shop, stepped here
  rill: { size: [6.8, 9.11, 10.8855], parts: [[-3.4, 3.4, -5.44, 2.72, 7.75], [-3.4, 3.4, -3.9, 1.1, 8.15], [-3.4, 3.4, -2.5, -.3, 8.55], [-2.65, -1.95, -4.65, -3.5, 9.1], [-3, 3, 2.72, 3.27, 3.1]] },
  // flat roof with a skylight
  harbor: { size: [6.8, 9.61, 10.8855], parts: [[-3.4, 3.4, -5.44, 2.72, 8.35], [-.75, 1.75, -2.2, -.35, 8.8], [-2.65, -1.95, -4.65, -3.5, 9.6], [-3, 3, 2.72, 3.27, 3.2]] },
  // steeper gable with a lantern on the ridge
  loom: { size: [6.8, 10.58, 10.8855], parts: [[-3.4, 3.4, -5.44, 2.72, 8.5], [-3.4, 3.4, -4.1, 1.35, 8.9], [-3.4, 3.4, -2.9, .1, 9.35], [-1.05, 1.05, -1.5, -.4, 10.55], [-2.65, -1.95, -4.65, -3.5, 9.9], [-3.4, 3.2, 2.72, 3.27, 3.4]] },
};

/** The lots with shops, nearest to the centre first. */
export function shopLots(all: readonly Building[], n = SHOP_LOTS) {
  const d = (b: Building) => Math.hypot(b.x - 450, b.z - 100);
  return all.filter((b) => b.type === 'house').sort((a, b) => d(a) - d(b)).slice(0, n);
}
const lotsOf = new WeakMap<World, Set<Building>>();
/** Is this building a lot with shops? */
export function isShopLot(w: World, b: Building) {
  if (w.def.id !== 'metro' || b.type !== 'house') return false;
  let s = lotsOf.get(w);
  if (!s) lotsOf.set(w, (s = new Set(shopLots(w.buildings))));
  return s.has(b);
}

export const lotSeed = (b: Building) => Math.abs(Math.floor(b.x * 13 + b.z * 7 + b.h * 43));

/** One shop on a lot: its middle in the lot's own frame, its turn (quarter turns) and how much the model is stretched. */
export interface ShopPlace { id: ShopId; x: number; z: number; turn: number; sx: number; sy: number; sz: number }
/** Two rows of narrow shops, back to back. */
export function shopRow(b: Building): ShopPlace[] {
  const seed = lotSeed(b), out: ShopPlace[] = [];
  const along = b.w >= b.d, L = along ? b.w : b.d, K = along ? b.d : b.w, n = Math.max(3, Math.round(L / 7.4)), cw = L / n, two = K >= 19;
  for (let i = 0; i < n; i++) for (const side of two ? [1, -1] : [1]) {
    const id = SHOP_IDS[(seed + i * (side > 0 ? 1 : 3) + (side > 0 ? 0 : 2)) % 4], [w, h, d] = SHOP_MODEL[id].size;
    const sz = Math.min(1.2, (two ? K / 2 : K) / d), u = (i + .5) * cw - L / 2, v = side * (K / 2 - d * sz / 2);
    const turn = (side < 0 ? Math.PI : 0) + (along ? 0 : Math.PI / 2), sy = Math.min(1.15, Math.max(.75, b.h / h * 1.02));
    out.push({ id, ...(along ? { x: u, z: v } : { x: v, z: -u }), turn, sx: cw / w, sy, sz });
  }
  return out;
}

/** The solid parts of every shop on a lot, in the lot's own frame; `y1` is the height above the foot of the building. */
export function shopSolids(b: Building) {
  const out: { lx: number; lz: number; hw: number; hd: number; y0: number; y1: number }[] = [];
  for (const p of shopRow(b)) {
    const c = Math.round(Math.cos(p.turn)), s = Math.round(Math.sin(p.turn));
    for (const [x0, x1, z0, z1, top] of SHOP_MODEL[p.id].parts) {
      // 2 cm wider, so neighbours in a row leave no crack between them
      const mx = (x0 + x1) / 2 * p.sx, mz = (z0 + z1) / 2 * p.sz, hx = (x1 - x0) / 2 * p.sx + .02, hz = (z1 - z0) / 2 * p.sz;
      out.push({ lx: p.x + mx * c + mz * s, lz: p.z - mx * s + mz * c, hw: c ? hx : hz, hd: c ? hz : hx, y0: 0, y1: top * p.sy });
    }
  }
  return out;
}
