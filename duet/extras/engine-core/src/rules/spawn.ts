// Decks, spawn costs and spawn placement. Placement is V165's (airfield queue, air spawns, clear ground spots,
// deep-water ship spots); costs and decks are new (requisition points, see presets.ts).
import type { Item, VClass, VehicleDef } from '../content/schema.ts';
import { isAir, isGround, isNaval } from '../content/schema.ts';
import type { DeckSlot, PlayerRT, SimState } from '../sim/state.ts';
import type { Entity } from '../sim/entity.ts';
import { rearm } from '../combat/weapons.ts';
import { gearHeight } from '../movement/legacyAir.ts';
import { hullCapsule } from '../movement/legacyGround.ts';
import { qfromEulerYXZ } from '../core/math.ts';

export type Mode = 'air' | 'ground' | 'naval' | 'combined';
export type SpawnAt = 'ground' | 'airfield' | 'air' | 'naval';
export const MODE_CLASSES: Record<Mode, VClass[]> = {
  air: ['jet'],
  ground: ['tank', 'atgm', 'laser'],
  naval: ['battleship', 'cruiser', 'destroyer', 'frigate'],
  combined: ['jet', 'tank', 'atgm', 'laser', 'battleship', 'cruiser', 'destroyer', 'frigate'],
};
const AA_ROLES = new Set(['srAAM', 'mrAAM', 'lrAAM']);

/** Clamp an untrusted deck into valid slots for this match (unknown or disallowed vehicles dropped). */
export function sanitizeDeck(s: SimState, allowed: VClass[], raw: unknown, offline = false): DeckSlot[] {
  if (!Array.isArray(raw)) return [];
  const out: DeckSlot[] = [];
  for (const r of raw.slice(0, s.rules.deckSize)) {
    const def = s.content.def(String(r?.vid ?? ''));
    if (!def || (def.kind ?? 'veh') !== 'veh' || !allowed.includes(def.cls) || (def.offline && !offline) || def.workboat) continue;
    const n = def.loadouts?.length ?? 1;
    const loadout = Number.isInteger(r.loadout) && r.loadout >= 0 && r.loadout < n ? r.loadout : 0;
    const custom = r.custom !== undefined && isAir(def.cls) ? s.content.sanitizeLoadout(def, r.custom) : null;
    const ad = isNaval(def.cls) ? s.content.sanitizeAd(def, r.ad) : undefined;
    out.push({ vid: def.id, loadout, custom, ad, skin: s.content.sanitizeSkin(def, r.skin), look: typeof r.look === 'string' ? r.look.slice(0, 24) : undefined, uses: 0 });
  }
  return out;
}

export function slotItems(s: SimState, def: VehicleDef, slot: DeckSlot): Item[] {
  if (slot.custom) return slot.custom;
  return s.content.presetItems(def, slot.loadout);
}

/** Requisition cost of spawning a deck slot now (0 when the economy is off or the spawn is free). */
export function spawnCost(s: SimState, p: PlayerRT, slot: DeckSlot): { cost: number; free?: 'first' | 'reserve' } {
  const R = s.rules, def = s.content.must(slot.vid);
  if (!R.economy) return { cost: 0 };
  let stores = 0;
  for (const [id, n] of slotItems(s, def, slot)) {
    const sp = s.content.stores.get(id);
    if (sp) stores += n * (AA_ROLES.has(s.content.role(sp)) ? R.storeCost.aa : R.storeCost.strike);
  }
  const reuse = Math.min(R.reuseCap, R.reuseMul ** slot.uses);
  const cost = Math.round(R.cost[def.cls] * reuse + stores);
  if (R.firstGroundFree && isGround(def.cls) && !p.freeGroundUsed) return { cost: 0, free: 'first' };
  if (R.reserve && p.rp < cost && isReserve(s, def, slot)) return { cost: 0, free: 'reserve' };
  return { cost };
}

/** Reserve vehicles: a ground vehicle of the cheapest class, or an aircraft carrying only air-to-air stores. */
function isReserve(s: SimState, def: VehicleDef, slot: DeckSlot): boolean {
  if (isGround(def.cls)) return s.rules.cost[def.cls] <= Math.min(s.rules.cost.tank, s.rules.cost.atgm, s.rules.cost.laser);
  if (isAir(def.cls)) return slotItems(s, def, slot).every(([id]) => { const sp = s.content.stores.get(id); return !sp || AA_ROLES.has(s.content.role(sp)); });
  if (isNaval(def.cls)) return def.cls === 'frigate';
  return false;
}

/** Is a ground vehicle's footprint clear here (V165 groundSpotClear)? */
export function groundSpotClear(s: SimState, def: VehicleDef, x: number, z: number, heading: number): boolean {
  const W = s.terrain;
  if (!W.inBounds(x, z, 40)) return false;
  const { half, r } = hullCapsule(def);
  const fx = Math.sin(heading), fz = Math.cos(heading);
  let lo = Infinity, hi = -Infinity;
  for (const k of [-1, 0, 1]) {
    const px = x + fx * half * k, pz = z + fz * half * k, h = W.groundAt(px, pz);
    lo = Math.min(lo, h); hi = Math.max(hi, h);
    if (h < -1 || !W.circleClear(px, h + 0.3, pz, r + 1)) return false;
  }
  if (hi - lo > half * 0.9 + 1) return false;
  for (const e of s.list) {
    if (!e.isGround && !(e.isAir && e.body.onGround)) continue;
    const o = hullCapsule(e.def);
    if (Math.hypot(e.body.p.x - x, e.body.p.z - z) < half + r + o.half + o.r + 2) return false;
  }
  return true;
}
export function shipSpotClear(s: SimState, def: VehicleDef, x: number, z: number, heading: number): boolean {
  const L = def.shape.L as number, B = def.shape.B as number, draft = def.shape.draft as number, W = s.terrain;
  if (!W.inBounds(x, z, 250 + L / 2)) return false;
  const fx = Math.sin(heading), fz = Math.cos(heading), rx = Math.cos(heading), rz = -Math.sin(heading);
  for (const [lx, lz] of [[0, 0.6], [0, -0.6], [0.8, 0], [-0.8, 0]]) {
    const px = x + rx * lx * B + fx * lz * L, pz = z + rz * lx * B + fz * lz * L;
    if (W.heightAt(px, pz) > -(draft + 4) || W.pierAt(px, pz, 10)) return false;
  }
  return true;
}
function groundSpawnSpot(s: SimState, def: VehicleDef, slots: readonly { x: number; z: number; heading: number }[]) {
  const r = s.rnd('spawn');
  const order = slots.map((g) => ({ g, k: r.next() })).sort((a, b) => a.k - b.k).map((o) => o.g);
  for (const g of order) if (groundSpotClear(s, def, g.x, g.z, g.heading)) return g;
  for (let ring = 1; ring <= 12; ring++) for (const g of order) for (let a = 0; a < 8; a++) {
    const ang = (a / 8) * Math.PI * 2 + ring * 0.37, d = ring * 11;
    const x = g.x + Math.cos(ang) * d, z = g.z + Math.sin(ang) * d;
    if (groundSpotClear(s, def, x, z, g.heading)) return { x, z, heading: g.heading };
  }
  return order[0];
}

/** Place and create the entity for a deck slot (no cost or phase checks: rules/flow.ts does those). */
export function placeVehicle(s: SimState, team: number, owner: number, def: VehicleDef, at: SpawnAt): Entity {
  const sp = s.terrain.spawns(team), W = s.terrain, r = s.rnd('spawn');
  let x = 0, y = 0, z = 0, heading = 0, air = false;
  if (isAir(def.cls)) {
    const af = W.airfields()[sp.airfield];
    if (at === 'airfield' && af) {
      const busy = s.list.filter((e) => e.alive && e.isAir && e.body.onGround && Math.hypot(e.body.p.x - af.x, e.body.p.z - af.z) < af.length).length;
      const back = af.length * 0.42 - (busy % 4) * 60, side = ((busy % 2) - 0.5) * 18;
      x = af.x - Math.sin(af.heading) * back + Math.cos(af.heading) * side;
      z = af.z - Math.cos(af.heading) * back - Math.sin(af.heading) * side;
      y = af.y + gearHeight(def); heading = af.heading;
    } else {
      const a = sp.air[r.int(0, sp.air.length - 1)];
      x = a.x + r.range(-200, 200); z = a.z + r.range(-200, 200);
      y = Math.max(a.y ?? 1500, W.heightAt(x, z) + 400); heading = a.heading; air = true;
    }
  } else if (isGround(def.cls)) {
    const g = groundSpawnSpot(s, def, sp.ground);
    x = g.x; z = g.z; heading = g.heading; y = W.groundAt(x, z);
  } else {
    const n = sp.naval[r.int(0, sp.naval.length - 1)];
    x = n.x; z = n.z; heading = n.heading;
    for (let k = 0; k < 12; k++) {
      if (!s.list.some((e) => e.alive && e.isNaval && Math.hypot(e.body.p.x - x, e.body.p.z - z) < 260)) break;
      const tx = n.x + r.range(-500, 500), tz = n.z + r.range(-500, 500);
      if (shipSpotClear(s, def, tx, tz, heading)) { x = tx; z = tz; }
    }
    y = 0;
  }
  const e = s.addEntity(def, 'veh', team, owner, x, y, z, heading);
  qfromEulerYXZ(e.body.q, 0, heading, 0);
  if (isAir(def.cls)) {
    if (air) { e.body.speed = (def.maxSpeed ?? 250) * 0.75; e.drive.gear = e.ctl.gear = false; (e.mv as { thr: number }).thr = 0.85; e.drive.thr = 0.85; e.ctl.throttle = 0.85; e.body.onGround = false; }
    else { e.body.onGround = true; e.drive.gear = e.ctl.gear = true; }
    const f = e.body.speed; e.body.v.x = Math.sin(heading) * f; e.body.v.z = Math.cos(heading) * f;
  } else e.model.settle?.(e.body, e.mv, def, W);
  return e;
}

/** Spawn a player's deck slot: placement, loadout, arming, protection; emits 'spawn'. */
export function spawnSlot(s: SimState, p: PlayerRT, slotIdx: number, at: SpawnAt): Entity | null {
  const slot = p.deck[slotIdx];
  if (!slot) return null;
  const def = s.content.must(slot.vid);
  const e = placeVehicle(s, p.team, p.id, def, at);
  e.loadout = slot.loadout; e.ad = slot.ad ?? []; e.skin = slot.skin ?? 'factory'; e.deckSlot = slotIdx;
  const look = def.id === s.content.pack.armory.lookBase ? s.content.lookLoadout(slot.look) : null;
  e.custom = slot.custom ?? look?.items ?? null;
  rearm(s, e, true);
  e.protectUntil = s.t + (e.isAir ? s.rules.protect.air : e.isGround ? s.rules.protect.ground : s.rules.protect.naval);
  p.ent = e;
  s.emit({ k: 'spawn', e: e.id, def: def.id, team: e.team, owner: p.id, kind: 'veh', lo: e.loadout, ad: e.ad.length ? e.ad : undefined, cl: e.custom ? e.custom.map(([i, n]) => i + ':' + n).join(',') : undefined, skin: e.skin });
  return e;
}
