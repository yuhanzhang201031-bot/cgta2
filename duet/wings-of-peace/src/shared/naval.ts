// Naval weapon systems: the air-defence catalogue used by ship loadouts, torpedo specs, weapon groups
// and loadout validation. Shared by the server, offline mode and the client so all agree on the rules.
// Statistics are balanced for gameplay and are not real specifications.
import type { Slot, VehicleDef } from './vehicles';
import { MissileSpec, missile } from './missiles';

export type WGroup = 'main' | 'secondary' | 'ashm' | 'sam' | 'ciws' | 'laser' | 'torpedo' | 'aa';
export const GROUP_ORDER: WGroup[] = ['main', 'secondary', 'ashm', 'sam', 'ciws', 'aa', 'laser', 'torpedo'];

/** Slot sizes: S small deck position, M medium position (needs deck space and a magazine below), V missile launcher bay. */
export type AdSize = 'S' | 'M' | 'V';

export interface AdSystem {
  id: string;
  name: string;
  type: 'gun' | 'missile' | 'laser';
  group: 'ciws' | 'sam' | 'laser' | 'aa';
  fits: AdSize[];
  power: number;        // ship power units drawn
  range: number; minRange: number;
  track: number;        // mount slew rate (rad/s)
  accuracy: number;     // 0..1 base hit quality
  vsAir: number;        // effectiveness multiplier against aircraft
  // guns
  rof?: number; mag?: number; magReload?: number; reserve?: number; heatRate?: number; coolRate?: number; dmg?: number; cal?: number; tracer?: number;
  // missiles
  missile?: MissileSpec; cells?: number; reloadAll?: number; gap?: number;
  // lasers
  dps?: number; drain?: number; recharge?: number;
  fixed?: boolean;      // historical guns that are part of the hull, not editable
}

export const AD_SYSTEMS: Record<string, AdSystem> = {
  phalanx: { id: 'phalanx', name: 'Mk 15 Phalanx-style 20mm CIWS', type: 'gun', group: 'ciws', fits: ['S', 'M'], power: 0.5,
    range: 1800, minRange: 0, track: 2.2, accuracy: 0.55, vsAir: 0.8, rof: 75, mag: 1550, magReload: 22, reserve: 3, heatRate: 0.1, coolRate: 0.14, dmg: 1.4, cal: 20, tracer: 0xfff0c0 },
  goalkeeper: { id: 'goalkeeper', name: 'Goalkeeper-style 30mm CIWS', type: 'gun', group: 'ciws', fits: ['M'], power: 1,
    range: 2200, minRange: 0, track: 1.6, accuracy: 0.62, vsAir: 1.1, rof: 70, mag: 1190, magReload: 30, reserve: 3, heatRate: 0.08, coolRate: 0.12, dmg: 1.7, cal: 30, tracer: 0xffd890 },
  t1130: { id: 't1130', name: 'Type 1130-style 30mm CIWS', type: 'gun', group: 'ciws', fits: ['M'], power: 1,
    range: 2600, minRange: 0, track: 1.9, accuracy: 0.5, vsAir: 1.2, rof: 160, mag: 640, magReload: 26, reserve: 4, heatRate: 0.26, coolRate: 0.09, dmg: 1.6, cal: 30, tracer: 0xffc070 },
  searam: { id: 'searam', name: 'SeaRAM-style short-range missile defence', type: 'missile', group: 'ciws', fits: ['S', 'M'], power: 0.5,
    range: 6000, minRange: 250, track: 2.6, accuracy: 0.9, vsAir: 1, cells: 11, reloadAll: 0, gap: 0.7,
    missile: missile('pointDef', 'ram', 'RAM Block 2-style') },
  msam: { id: 'msam', name: 'Medium-range naval SAM (ESSM-style VLS)', type: 'missile', group: 'sam', fits: ['V'], power: 1,
    range: 9000, minRange: 600, track: 99, accuracy: 0.85, vsAir: 1, cells: 16, reloadAll: 0, gap: 0.9,
    missile: missile('sam', 'essm', 'ESSM-style SAM', { speed: 950, turn: 1.2, range: 9000, dmg: 110, radius: 14, pen: 50, lockTime: 0.3, life: 16, motor: 5, size: 1.2, cmResist: 0.6 }) },
  laser: { id: 'laser', name: 'Naval laser defence (150 kW-class)', type: 'laser', group: 'laser', fits: ['M'], power: 3,
    range: 3800, minRange: 0, track: 3, accuracy: 1, vsAir: 1, dps: 30, heatRate: 0.14, coolRate: 0.09, drain: 0.1, recharge: 0.055 },
  // historical light anti-aircraft guns that come with the WWII hulls (not editable)
  bofors: { id: 'bofors', name: '40mm Bofors quad AA', type: 'gun', group: 'aa', fits: [], power: 0, fixed: true,
    range: 2400, minRange: 0, track: 1.2, accuracy: 0.32, vsAir: 1, rof: 10, mag: 400, magReload: 4, reserve: 12, heatRate: 0.04, coolRate: 0.1, dmg: 2.4, cal: 40, tracer: 0xffc890 },
  type96: { id: 'type96', name: '25mm Type 96 triple AA', type: 'gun', group: 'aa', fits: [], power: 0, fixed: true,
    range: 1800, minRange: 0, track: 1.3, accuracy: 0.28, vsAir: 0.85, rof: 14, mag: 450, magReload: 5, reserve: 10, heatRate: 0.05, coolRate: 0.1, dmg: 1.6, cal: 25, tracer: 0xffb060 },
  flak37: { id: 'flak37', name: '3.7cm SK C/30 and 2cm Flak AA', type: 'gun', group: 'aa', fits: [], power: 0, fixed: true,
    range: 2000, minRange: 0, track: 1.3, accuracy: 0.28, vsAir: 0.9, rof: 12, mag: 400, magReload: 5, reserve: 10, heatRate: 0.05, coolRate: 0.1, dmg: 1.8, cal: 37, tracer: 0xffc070 },
  pompom: { id: 'pompom', name: '2-pdr "pom-pom" octuple AA', type: 'gun', group: 'aa', fits: [], power: 0, fixed: true,
    range: 2000, minRange: 0, track: 1.1, accuracy: 0.3, vsAir: 0.9, rof: 12, mag: 400, magReload: 5, reserve: 10, heatRate: 0.05, coolRate: 0.1, dmg: 2, cal: 40, tracer: 0xffc890 },
  breda: { id: 'breda', name: '90mm/50 and 37mm Breda AA', type: 'gun', group: 'aa', fits: [], power: 0, fixed: true,
    range: 2600, minRange: 0, track: 1.1, accuracy: 0.3, vsAir: 0.95, rof: 9, mag: 360, magReload: 5, reserve: 10, heatRate: 0.05, coolRate: 0.1, dmg: 2.6, cal: 90, tracer: 0xffc070 },
  aa37fr: { id: 'aa37fr', name: '37mm and 13.2mm AA', type: 'gun', group: 'aa', fits: [], power: 0, fixed: true,
    range: 1900, minRange: 0, track: 1.3, accuracy: 0.27, vsAir: 0.85, rof: 11, mag: 400, magReload: 5, reserve: 10, heatRate: 0.05, coolRate: 0.1, dmg: 1.8, cal: 37, tracer: 0xffc070 },
};

/** Editable systems in display order. 'none' leaves a slot empty. */
export const AD_CHOICES = ['phalanx', 'goalkeeper', 't1130', 'searam', 'msam', 'laser'];
export const AD_NONE = 'none';

export interface AdSlotDef { id: string; x: number; y: number; z: number; facing: number; arc: number; size: AdSize }
export interface AdPreset { id: string; sys: string[] }

export interface AdMount { x: number; y: number; z: number; facing: number; arc: number; slot: number }
export type AdSlot = Extract<Slot, { kind: 'ad' }>;

// ------------------------------------------------------------------------------------- torpedoes
export const torpSpec = (id: string, name: string, o: Partial<MissileSpec> = {}): MissileSpec => missile('torpedo', id, name, o);

// ------------------------------------------------------------------------------------- groups
export function slotGroup(s: Slot): WGroup | null {
  switch (s.kind) {
    case 'battery': return s.secondary ? 'secondary' : 'main';
    case 'missile': return s.missile.targets === 'air' ? 'sam' : 'ashm';
    case 'torpedo': return 'torpedo';
    case 'ad': return AD_SYSTEMS[s.sys]?.group ?? 'ciws';
    default: return null;
  }
}

/** Can this weapon be aimed at aircraft / missiles (true) or at ships and land (false)? */
export const groupVsAir = (g: WGroup | null) => g === 'sam' || g === 'ciws' || g === 'aa' || g === 'laser';

// ------------------------------------------------------------------------------------- loadouts
export function adPowerUsed(ids: string[]) { return ids.reduce((a, id) => a + (AD_SYSTEMS[id]?.power ?? 0), 0); }

/** Explains why a system cannot go into a slot, or null when it can. */
export function adIncompatibility(def: VehicleDef, ids: string[], slotIdx: number, sys: string): string | null {
  const slot = def.adSlots?.[slotIdx];
  if (!slot) return 'unknown';
  if (sys === AD_NONE) return null;
  const s = AD_SYSTEMS[sys];
  if (!s || s.fixed) return 'unknown';
  if (!s.fits.includes(slot.size)) return 'size';
  const next = ids.slice(); next[slotIdx] = sys;
  if (adPowerUsed(next) > (def.power ?? 0) + 1e-6) return 'power';
  if (s.type === 'laser' && next.filter((x) => x === 'laser').length > (def.maxLasers ?? 1)) return 'lasers';
  return null;
}

/** Clamp an untrusted loadout into a valid one for this ship (server-side validation). */
export function sanitizeAd(def: VehicleDef, raw: unknown): string[] {
  const slots = def.adSlots ?? [];
  const base = (def.adDefault ?? []).slice(0, slots.length);
  if (!Array.isArray(raw)) return base;
  const out: string[] = [];
  for (let i = 0; i < slots.length; i++) {
    const want = typeof raw[i] === 'string' ? (raw[i] as string) : base[i];
    const ok = (want === AD_NONE || AD_CHOICES.includes(want)) && adIncompatibility(def, [...out, ...base.slice(out.length)], i, want) === null;
    out.push(ok ? want : base[i]);
  }
  // the defaults themselves must pass; if a mix still overflows, fall back to the default loadout
  if (adPowerUsed(out) > (def.power ?? 0) + 1e-6) return base;
  return out;
}

const cache = new Map<string, Slot[]>();

/** Ship weapons: the hull's own weapons followed by one slot per equipped air-defence system. */
export function shipWeapons(def: VehicleDef, ad: string[] | undefined): Slot[] {
  const slots = def.adSlots ?? [];
  const ids = ad && ad.length === slots.length ? ad : (def.adDefault ?? []);
  const key = def.id + '|' + ids.join(',');
  let w = cache.get(key);
  if (w) return w;
  const bySys = new Map<string, AdMount[]>();
  ids.forEach((id, i) => {
    const sd = slots[i]; if (!sd || !AD_SYSTEMS[id]) return;
    let l = bySys.get(id); if (!l) bySys.set(id, (l = []));
    l.push({ x: sd.x, y: sd.y, z: sd.z, facing: sd.facing, arc: sd.arc, slot: i });
  });
  const extra: Slot[] = [];
  for (const id of AD_CHOICES) {
    const m = bySys.get(id); if (!m) continue;
    extra.push({ kind: 'ad', sys: id, name: AD_SYSTEMS[id].name, mounts: m });
  }
  w = [...def.weapons, ...extra];
  cache.set(key, w);
  return w;
}

/** Compact loadout code for snapshots: one character per slot. */
const CODE = 'abcdefghij';
export function adCode(ids: string[]) { return ids.map((id) => CODE[AD_CHOICES.indexOf(id)] ?? '-').join(''); }
export function adFromCode(code: string): string[] { return [...code].map((c) => AD_CHOICES[CODE.indexOf(c)] ?? AD_NONE); }

/** Static summary of a loadout for the editor: what it adds against missiles and aircraft. */
export function adSummary(def: VehicleDef, ids: string[]) {
  let antiMissile = 0, antiAir = 0, maxRange = 0, sustained = 0, missiles = 0;
  const slots = def.adSlots ?? [];
  const add = (s: AdSystem, mounts: number) => {
    maxRange = Math.max(maxRange, s.range);
    if (s.type === 'gun') {
      const rate = (s.rof ?? 0) * (s.dmg ?? 1) * s.accuracy * mounts;
      antiMissile += rate; antiAir += rate * s.vsAir * 0.6;
      sustained += mounts * ((s.mag ?? 0) / Math.max(1, s.rof ?? 1)) / Math.max(0.05, (s.heatRate ?? 0.1) * 10);
    } else if (s.type === 'missile') {
      const k = (s.cells ?? 0) * mounts; missiles += k;
      antiMissile += k * 3.2 * s.accuracy; antiAir += k * 3 * s.accuracy;
      sustained += k * 0.4;
    } else {
      antiMissile += (s.dps ?? 0) * 1.8 * mounts; antiAir += (s.dps ?? 0) * 1.2 * mounts;
      sustained += mounts * 8;
    }
  };
  for (const w of def.weapons) if (w.kind === 'ad') add(AD_SYSTEMS[w.sys], w.mounts.length);
  ids.forEach((id, i) => { if (slots[i] && AD_SYSTEMS[id]) add(AD_SYSTEMS[id], 1); });
  return { antiMissile, antiAir, maxRange, sustained, missiles, power: adPowerUsed(ids), powerMax: def.power ?? 0 };
}
