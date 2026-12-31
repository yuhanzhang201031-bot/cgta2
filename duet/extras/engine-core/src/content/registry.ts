// Content registry: one loaded content pack with lookups and the loadout rules that depend on it
// (ship air-defence loadouts and the aircraft armory, ported from V165 naval.ts and armory.ts).
import type { AdMount, Airframe, ContentPack, Item, MissileRole, MissileSpec, PenAids, Slot, StationKind, VehicleDef } from './schema.ts';
import { syncAirSpeeds } from '../movement/airperf.ts';

export const AD_NONE = 'none';

export class Content {
  readonly vehicles = new Map<string, VehicleDef>();
  readonly stores = new Map<string, MissileSpec>();
  readonly vidIndex = new Map<string, number>();
  private wcache = new Map<string, Slot[]>();
  readonly pack: ContentPack;
  constructor(pack: ContentPack) {
    this.pack = pack;
    // copy so the pack can be reused for another match
    const defs: VehicleDef[] = JSON.parse(JSON.stringify(pack.vehicles));
    syncAirSpeeds(defs);
    for (const d of defs) this.vehicles.set(d.id, d);
    for (const s of pack.airStores) this.stores.set(s.id, s);
    pack.vidList.forEach((id, i) => this.vidIndex.set(id, i));
  }

  def(id: string): VehicleDef | undefined { return this.vehicles.get(id); }
  must(id: string): VehicleDef { const d = this.vehicles.get(id); if (!d) throw new Error('unknown vehicle ' + id); return d; }
  /** selectable vehicles (no drones, sites; offline-only hulls only when asked) */
  selectable(offline = false): VehicleDef[] { return [...this.vehicles.values()].filter((d) => (d.kind ?? 'veh') === 'veh' && (offline || !d.offline)); }

  // ------------------------------------------------------------------ missiles
  role(sp: MissileSpec): MissileRole {
    return sp.role ?? (sp.guidance === 'gbu' ? 'glideBomb' : sp.guidance === 'ir' ? 'srAAM' : sp.guidance === 'radar' ? 'mrAAM' : sp.guidance === 'ashm' ? 'lightAShM'
      : sp.guidance === 'sam' ? 'sam' : sp.guidance === 'torp' ? 'torpedo' : sp.guidance === 'saclos' || sp.guidance === 'lockon' ? 'atgm' : 'pgm');
  }
  private aidsCache = new WeakMap<MissileSpec, PenAids | null>();
  /** penetration aids of a strike missile (class aids with its own overrides), or null */
  penAids(sp: MissileSpec): PenAids | null {
    let a = this.aidsCache.get(sp);
    if (a === undefined) {
      const R = this.pack.roles;
      const base = sp.role ? R[sp.role].aids : sp.guidance === 'ashm' ? R.lightAShM.aids : sp.guidance === 'agm' ? R.pgm.aids : undefined;
      a = base ? { ...base, ...sp.aids } : null;
      this.aidsCache.set(sp, a);
    }
    return a;
  }
  storeInfo(sp: MissileSpec) {
    const R = this.pack.roles[this.role(sp)];
    return { mount: R.mount, env: sp.env ?? R.env, cost: sp.cost ?? R.cost, perStation: sp.perStation ?? R.perStation };
  }

  // ------------------------------------------------------------------ weapons of an entity
  /** Aircraft store slot for n stores (V165 vehicles.ts `air`). */
  airSlot(n: number, m: MissileSpec): Slot {
    return m.guidance === 'gbu' ? { kind: 'bomb', name: m.name, missile: m, count: n, stores: n }
      : m.guidance === 'ashm' ? { kind: 'missile', name: m.name, missile: m, count: n * 3, salvo: n * 3, stores: n }
      : m.guidance === 'agm' ? { kind: 'missile', name: m.name, missile: m, count: Math.min(6, n * 2), salvo: 2, stores: n }
      : { kind: 'missile', name: m.name, missile: m, count: n, stores: n };
  }
  /** Weapon slots for a vehicle with a factory loadout index, a ship AD loadout or a custom aircraft loadout. */
  weaponsFor(def: VehicleDef, loadout = 0, ad?: string[], custom?: Item[] | null): Slot[] {
    if (custom) {
      const key = def.id + '#' + custom.map(([i, n]) => i + ':' + n).join(',');
      let w = this.wcache.get(key);
      if (!w) {
        const gun = (def.loadouts?.[0]?.weapons ?? def.weapons).filter((s) => s.kind === 'gun');
        w = [...gun, ...custom.map(([id, n]) => this.airSlot(n, this.stores.get(id)!))];
        this.wcache.set(key, w);
      }
      return w;
    }
    if (def.loadouts?.length) return def.loadouts[Math.min(Math.max(0, loadout | 0), def.loadouts.length - 1)].weapons;
    if (def.adSlots?.length) return this.shipWeapons(def, ad);
    return def.weapons;
  }

  // ------------------------------------------------------------------ ship air defence (naval.ts)
  adPowerUsed(ids: string[]) { return ids.reduce((a, id) => a + (this.pack.adSystems[id]?.power ?? 0), 0); }
  adIncompatibility(def: VehicleDef, ids: string[], slotIdx: number, sys: string): string | null {
    const slot = def.adSlots?.[slotIdx];
    if (!slot) return 'unknown';
    if (sys === AD_NONE) return null;
    const s = this.pack.adSystems[sys];
    if (!s || s.fixed) return 'unknown';
    if (!s.fits.includes(slot.size)) return 'size';
    const next = ids.slice(); next[slotIdx] = sys;
    if (this.adPowerUsed(next) > (def.power ?? 0) + 1e-6) return 'power';
    if (s.type === 'laser' && next.filter((x) => x === 'laser').length > (def.maxLasers ?? 1)) return 'lasers';
    return null;
  }
  sanitizeAd(def: VehicleDef, raw: unknown): string[] {
    const slots = def.adSlots ?? [];
    const base = (def.adDefault ?? []).slice(0, slots.length);
    if (!Array.isArray(raw)) return base;
    const out: string[] = [];
    for (let i = 0; i < slots.length; i++) {
      const want = typeof raw[i] === 'string' ? (raw[i] as string) : base[i];
      const ok = (want === AD_NONE || this.pack.adChoices.includes(want)) && this.adIncompatibility(def, [...out, ...base.slice(out.length)], i, want) === null;
      out.push(ok ? want : base[i]);
    }
    if (this.adPowerUsed(out) > (def.power ?? 0) + 1e-6) return base;
    return out;
  }
  shipWeapons(def: VehicleDef, ad: string[] | undefined): Slot[] {
    const slots = def.adSlots ?? [];
    const ids = ad && ad.length === slots.length ? ad : (def.adDefault ?? []);
    const key = def.id + '|' + ids.join(',');
    let w = this.wcache.get(key);
    if (w) return w;
    const bySys = new Map<string, AdMount[]>();
    ids.forEach((id, i) => {
      const sd = slots[i]; if (!sd || !this.pack.adSystems[id]) return;
      let l = bySys.get(id); if (!l) bySys.set(id, (l = []));
      l.push({ x: sd.x, y: sd.y, z: sd.z, facing: sd.facing, arc: sd.arc, slot: i });
    });
    const extra: Slot[] = [];
    for (const id of this.pack.adChoices) {
      const m = bySys.get(id); if (!m) continue;
      extra.push({ kind: 'ad', sys: id, name: this.pack.adSystems[id].name, mounts: m });
    }
    w = [...def.weapons, ...extra];
    this.wcache.set(key, w);
    return w;
  }

  // ------------------------------------------------------------------ aircraft armory (armory.ts)
  airframe(def: VehicleDef): Airframe {
    return this.pack.armory.airframes[def.id] ?? { stations: { tip: 0, wing: 0, wingIn: 0, fus: 0, belly: 0, bay: 0, side: 0 }, capacity: 16 };
  }
  storeOrigins(def: VehicleDef, nation?: string): string[] {
    const a = this.pack.armory;
    if (nation) return a.originsByNation[nation] ?? [nation];
    return a.originsByAircraft[def.id] ?? a.originsByNation[def.nation] ?? [def.nation];
  }
  private kindsFor(af: Airframe, sp: MissileSpec): StationKind[] {
    const info = this.storeInfo(sp);
    return info.mount.filter((k) => {
      if (!af.stations[k]) return false;
      if ((k === 'bay' || k === 'side') && af.bay) { const [L, D, S] = af.bay, [l, d, s2] = info.env; return l <= L && d <= D && s2 <= S; }
      return true;
    });
  }
  assignStations(af: Airframe, items: Item[]): StationKind[][] | null {
    const need = items.map(([id, n]) => { const sp = this.stores.get(id)!; return { kinds: this.kindsFor(af, sp), count: Math.ceil(n / this.storeInfo(sp).perStation) }; });
    const units: { item: number; kinds: StationKind[] }[] = [];
    need.forEach((d, i) => { for (let k = 0; k < d.count; k++) units.push({ item: i, kinds: d.kinds }); });
    const order = units.map((_, i) => i).sort((a, b) => units[a].kinds.length - units[b].kinds.length);
    const slots: { kind: StationKind; owner: number }[] = [];
    for (const k of Object.keys(af.stations) as StationKind[]) for (let i = 0; i < af.stations[k]; i++) slots.push({ kind: k, owner: -1 });
    const tryUnit = (u: number, seen: Set<number>): boolean => {
      for (let s = 0; s < slots.length; s++) {
        if (seen.has(s) || !units[u].kinds.includes(slots[s].kind)) continue;
        seen.add(s);
        if (slots[s].owner < 0 || tryUnit(slots[s].owner, seen)) { slots[s].owner = u; return true; }
      }
      return false;
    };
    for (const u of order) if (!tryUnit(u, new Set())) return null;
    const out: StationKind[][] = items.map(() => []);
    for (const s of slots) if (s.owner >= 0) out[units[s.owner].item].push(s.kind);
    return out;
  }
  loadCost(items: Item[]) { return items.reduce((a, [id, n]) => { const sp = this.stores.get(id); return a + (sp ? this.storeInfo(sp).cost * n : 0); }, 0); }
  validLoadout(def: VehicleDef, items: Item[]): boolean {
    const max = this.pack.armory.maxStoreTypes;
    if (!Array.isArray(items) || items.length > max) return false;
    const af = this.airframe(def);
    for (const [id, n] of items) {
      const sp = this.stores.get(id);
      if (!sp || !Number.isInteger(n) || n < 1 || n > 8 || af.noGuidance?.g.includes(sp.guidance) || !this.kindsFor(af, sp).length) return false;
    }
    if (new Set(items.map((x) => x[0])).size !== items.length) return false;
    return this.loadCost(items) <= af.capacity + 1e-6 && !!this.assignStations(af, items);
  }
  /** untrusted custom loadout → valid list or null */
  sanitizeLoadout(def: VehicleDef, raw: unknown): Item[] | null {
    if (!def.loadouts || !Array.isArray(raw)) return null;
    const items: Item[] = [];
    for (const r of raw.slice(0, this.pack.armory.maxStoreTypes)) if (Array.isArray(r) && typeof r[0] === 'string' && Number.isInteger(r[1])) items.push([String(r[0]).slice(0, 24), r[1]]);
    return this.validLoadout(def, items) ? items : null;
  }
  presetItems(def: VehicleDef, idx: number): Item[] {
    const l = def.loadouts?.[idx] ?? def.loadouts?.[0];
    return (l?.weapons ?? []).flatMap((s) => (s.kind === 'missile' || s.kind === 'bomb' ? [[s.missile.id, s.stores ?? s.count] as Item] : []));
  }
  /** A random valid own-side loadout for AI pilots (V165 mixedLoadout). */
  mixedLoadout(def: VehicleDef, rnd: () => number): Item[] | null {
    if (!def.loadouts) return null;
    const groups: [MissileRole[], number][] = [[['srAAM'], 2], [['mrAAM', 'lrAAM'], 2 + Math.floor(rnd() * 3)]];
    if (rnd() < 0.5) groups.push([['pgm', 'glideBomb', 'lightAShM', 'heavyAShM', 'fastAShM'], 2]);
    const origins = this.storeOrigins(def);
    let items: Item[] = [];
    for (const [roles, want] of groups) {
      const plus = (id: string): Item[] => { const o = items.map(([i, n]) => [i, n] as Item); const it = o.find((x) => x[0] === id); if (it) it[1]++; else o.push([id, 1]); return o; };
      const pool = [...this.stores.values()].filter((s) => roles.includes(this.role(s)) && origins.includes(s.nation ?? '') && this.validLoadout(def, plus(s.id)));
      if (!pool.length) continue;
      const pick = pool[Math.floor(rnd() * pool.length) % pool.length];
      for (let k = 0; k < want && this.validLoadout(def, plus(pick.id)); k++) items = plus(pick.id);
    }
    return items.length && this.validLoadout(def, items) ? items : null;
  }
  lookLoadout(look: unknown): { nation: string; items: Item[] } | null {
    return typeof look === 'string' && Object.prototype.hasOwnProperty.call(this.pack.armory.looks, look) ? this.pack.armory.looks[look] : null;
  }

  // ------------------------------------------------------------------ skins
  sanitizeSkin(def: VehicleDef, id: unknown): string {
    const l = this.pack.skins[def.id] ?? ['factory'];
    return typeof id === 'string' && l.includes(id) ? id : l[0];
  }
  skinIndex(def: VehicleDef, id: string) { return Math.max(0, (this.pack.skins[def.id] ?? []).indexOf(id)); }
}
