// Aircraft armory rules: stations, internal bays, payload capacity and which stores fit where.
// Mixed-nationality loadouts are a player choice: no armory rule looks at a store's origin label. A store fits when
// the airframe has a free station of a kind that can carry it, it fits the internal bay (stealth aircraft), the
// payload capacity allows it and the airframe supports its guidance type. This is a game rule, not a claim that every
// combination has been integrated on the real aircraft. What an aircraft starts with (factory presets, AI pilots and
// the offline appearances) uses its own side's stores only: see storeOrigins.
import { EXTRA_AIR_STORES, LEGACY, MissileRole, MissileSpec, StationKind, roleOf, storeInfo } from './missiles';
import { DUEL_STORES } from './duelair';
import { withLookGun } from './lookGuns';
import { AIRCRAFT, Slot, VEHICLES, VehicleDef, air } from './vehicles';

/** Hardpoints as drawn on each airframe (keyed by model kind); x > 0 means a left/right pair. Shared with the 3D model. */
export interface HP { x: number; zf: number; y?: number; kind: 'tip' | 'wing' | 'fus' | 'belly' }
export const AIR_HP: Record<string, HP[]> = {
  f16: [{ x: 4.95, zf: 10.6, kind: 'tip' }, { x: 3.9, zf: 9.7, kind: 'wing' }, { x: 2.9, zf: 9.2, kind: 'wing' }, { x: 1.95, zf: 8.8, kind: 'wing' }, { x: 0, zf: 8.4, kind: 'belly' }],
  f22: [], f35: [], su57: [], j20: [],
  // F-15: wing pylons with side launch rails, four fuselage stations and two conformal-tank stations
  // tandem stations sit 4.4 m apart and the two rows 0.7 m apart, so the longest missiles clear each other (dev/storeshots.ts)
  f15: [{ x: 3.85, zf: 11.0, kind: 'wing' }, { x: 3.0, zf: 11.0, kind: 'wing' }, { x: 1.35, zf: 8.8, y: -.95, kind: 'fus' }, { x: 1.35, zf: 13.2, y: -.95, kind: 'fus' }, { x: 2.05, zf: 9.2, y: -.75, kind: 'fus' }, { x: 2.05, zf: 13.6, y: -.75, kind: 'fus' }, { x: 0, zf: 10.6, kind: 'belly' }],
  f18: [{ x: 6.55, zf: 10.8, kind: 'tip' }, { x: 5.1, zf: 10.4, kind: 'wing' }, { x: 3.8, zf: 10.0, kind: 'wing' }, { x: 2.4, zf: 9.6, kind: 'wing' }, { x: 1.1, zf: 9.0, y: -.9, kind: 'fus' }, { x: 0, zf: 10.0, kind: 'belly' }],
  // F-14: glove pylons with a shoulder launch rail, and the four tunnel (Phoenix pallet) stations
  f14: [{ x: 2.3, zf: 9.0, y: -.55, kind: 'wing' }, { x: 2.85, zf: 9.4, y: -.5, kind: 'wing' }, { x: .6, zf: 7.8, y: -.55, kind: 'fus' }, { x: .6, zf: 12.2, y: -.55, kind: 'fus' }],
  typhoon: [{ x: 5.4, zf: 13.0, kind: 'tip' }, { x: 3.9, zf: 11.4, kind: 'wing' }, { x: 2.9, zf: 10.6, kind: 'wing' }, { x: 2.0, zf: 9.6, kind: 'wing' }, { x: .72, zf: 8.0, y: -.95, kind: 'fus' }, { x: .72, zf: 12.2, y: -.95, kind: 'fus' }],
  rafale: [{ x: 5.25, zf: 12.0, kind: 'tip' }, { x: 3.9, zf: 10.6, kind: 'wing' }, { x: 2.8, zf: 10.0, kind: 'wing' }, { x: 1.9, zf: 9.4, kind: 'wing' }, { x: .7, zf: 9.0, y: -.85, kind: 'fus' }, { x: 0, zf: 9.6, kind: 'belly' }],
  gripen: [{ x: 4.15, zf: 10.4, kind: 'tip' }, { x: 3.2, zf: 9.6, kind: 'wing' }, { x: 2.2, zf: 9.0, kind: 'wing' }, { x: .5, zf: 8.4, y: -.75, kind: 'fus' }, { x: 0, zf: 8.6, kind: 'belly' }],
  m2000: [{ x: 3.4, zf: 10.2, kind: 'wing' }, { x: 2.3, zf: 9.0, kind: 'wing' }, { x: .6, zf: 8.2, y: -.75, kind: 'fus' }, { x: 0, zf: 8.6, kind: 'belly' }],
  su35: [{ x: 7.55, zf: 14.7, kind: 'tip' }, { x: 6.3, zf: 14.0, kind: 'wing' }, { x: 5.1, zf: 13.0, kind: 'wing' }, { x: 3.9, zf: 12.2, kind: 'wing' }, { x: 1.45, zf: 9.8, y: -1.05, kind: 'fus' }, { x: .45, zf: 10.2, y: -.55, kind: 'fus' }, { x: .45, zf: 14.6, y: -.55, kind: 'fus' }],
  mig31: [{ x: .8, zf: 11.0, y: -.62, kind: 'fus' }, { x: .8, zf: 15.4, y: -.62, kind: 'fus' }, { x: 3.6, zf: 15.2, y: .1, kind: 'wing' }, { x: 5.0, zf: 15.9, y: .1, kind: 'wing' }],
  j10c: [{ x: 3.9, zf: 11.2, kind: 'wing' }, { x: 2.9, zf: 10.4, kind: 'wing' }, { x: 2.0, zf: 9.8, kind: 'wing' }, { x: .55, zf: 9.2, y: -1.05, kind: 'fus' }, { x: 0, zf: 10.6, kind: 'belly' }],
  su34: [{ x: 7.2, zf: 15.4, kind: 'tip' }, { x: 6.3, zf: 14.8, kind: 'wing' }, { x: 5.2, zf: 13.8, kind: 'wing' }, { x: 4.0, zf: 13.0, kind: 'wing' }, { x: 1.5, zf: 10.8, y: -1.05, kind: 'fus' }, { x: .45, zf: 11.2, y: -.55, kind: 'fus' }, { x: .45, zf: 15.6, y: -.55, kind: 'fus' }],
  // F-4E: outboard and inboard pylons (the inboard ones with side launch rails), four Sparrow wells and the centreline
  f4e: [{ x: 4.5, zf: 11.6, y: -.45, kind: 'wing' }, { x: 3.3, zf: 11.0, y: -.45, kind: 'wing' }, { x: 2.8, zf: 10.6, y: -.45, kind: 'wing' }, { x: .85, zf: 8.7, y: -.92, kind: 'fus' }, { x: .85, zf: 12.9, y: -.92, kind: 'fus' }, { x: 0, zf: 10.6, kind: 'belly' }],
};
// J-16: Su-35 stations on the shorter standard Flanker wing (tip rails 0.35 m further in)
AIR_HP.j16 = AIR_HP.su35.map((h) => (h.kind === 'tip' ? { ...h, x: 7.2 } : h));
// The offline-only airframes share the stations of the airframe they were drawn from (same wing and fuselage),
// and the heavy and early types get their own pylons where their wings are actually built.
for (const k of ['f16a', 'f16b', 'f16d']) AIR_HP[k] = AIR_HP.f16;
for (const k of ['f15a', 'f15c', 'f15e']) AIR_HP[k] = AIR_HP.f15;
for (const k of ['su27', 'su27ub', 'su30sm', 'su33', 'j11b', 'j15']) AIR_HP[k] = AIR_HP.j16;
AIR_HP.carrier35 = [];
AIR_HP.b1b = []; AIR_HP.b2 = []; AIR_HP.b21 = [];
AIR_HP.mirage3c = [{ x: 2.9, zf: 10.25, kind: 'wing' }, { x: 1.9, zf: 9.2, kind: 'wing' }, { x: 0, zf: 8.4, kind: 'belly' }];
AIR_HP.meteorf8 = [{ x: 4.4, zf: 5.5, kind: 'wing' }, { x: 3.4, zf: 5.4, kind: 'wing' }];
// H-6: three pylons under each outer wing (cruise and anti-ship missiles), the H-6N also a centreline station
AIR_HP.h6k = [{ x: 9.4, zf: 19.6, kind: 'wing' }, { x: 7.2, zf: 18.3, kind: 'wing' }, { x: 5.0, zf: 17.0, kind: 'wing' }];
AIR_HP.h6n = [...AIR_HP.h6k, { x: 0, zf: 15.0, kind: 'belly' }];
// Tu-22M3: glove pylons and the semi-recessed centreline station of the Kh-22
AIR_HP.tu22m = [{ x: 3.2, zf: 18.5, kind: 'wing' }, { x: 0, zf: 19.5, kind: 'belly' }];
// T-4: centreline missile station and a pylon under each delta wing
AIR_HP.t4 = [{ x: 4.5, zf: 24.0, kind: 'wing' }, { x: 0, zf: 22.0, kind: 'belly' }];

/** Internal weapons bays of stealth airframes: main-bay stations, side-bay stations and the bay envelope (len, dia, span m). */
const BAYS: Record<string, { bay: number; side: number; env: [number, number, number] }> = {
  f22: { bay: 6, side: 2, env: [4.2, 0.4, 0.65] },
  f35: { bay: 6, side: 2, env: [4.3, 0.6, 0.75] },
  su57: { bay: 6, side: 2, env: [4.4, 0.6, 0.9] },
  j20: { bay: 4, side: 2, env: [4.4, 0.5, 0.8] },
  carrier35: { bay: 4, side: 2, env: [4.4, 0.5, 0.8] },
  // bombers: big weapons bays that take cruise missiles and heavy bombs
  b1b: { bay: 12, side: 0, env: [7.5, 1.0, 3.2] },
  b2: { bay: 8, side: 0, env: [7.5, 1.0, 3.2] },
  b21: { bay: 6, side: 0, env: [7.5, 1.0, 3.2] },
  tu22m: { bay: 4, side: 0, env: [7.5, 1.0, 3.2] },
  h6n: { bay: 4, side: 0, env: [6.5, 0.9, 3.0] },
};
/** Payload capacity in game units (about one unit per 150-200 kg of stores), at least what the factory presets carry. */
const CAPACITY: Record<string, number> = {
  f22: 12, f35a: 16, f15ex: 30, f16c: 18, fa18e: 22, f14d: 22, typhoon: 22, rafale: 24, gripen: 20, m2000: 15,
  su57: 16, su35: 26, mig31: 24, j20: 14, j16: 30, j10c: 18, su34: 30, f4e: 20,
  j35: 16, f16a: 16, f16b: 16, f16d: 18, f15a: 26, f15c: 28, f15e: 32, su27: 26, su27ub: 24, su30sm: 30, su33: 26, j11b: 26, j15: 28,
  meteorf8: 8, mirage3c: 12, t4: 26, h6k: 44, h6n: 46, tu22m: 52, b1b: 72, b2: 56, b21: 44,
};
/** Guidance types an airframe cannot use in this game, with the reason shown to the player. */
const NO_GUIDANCE: Record<string, { g: string[]; why: string; k: string }> = {
  f22: { g: ['agm'], why: 'no targeting pod for missile guidance', k: 'pod' },
  mig31: { g: ['gbu'], why: 'no bombing system', k: 'bomb' },
  meteorf8: { g: ['radar', 'agm', 'ashm'], why: 'no radar or targeting system', k: 'radar' },
  mirage3c: { g: ['ashm'], why: 'no anti-ship fire control', k: 'ship' },
  t4: { g: ['ir', 'radar'], why: 'no air-to-air fire control', k: 'aam' },
  h6k: { g: ['ir', 'radar'], why: 'no air-to-air fire control', k: 'aam' },
  h6n: { g: ['ir', 'radar'], why: 'no air-to-air fire control', k: 'aam' },
  tu22m: { g: ['ir', 'radar'], why: 'no air-to-air fire control', k: 'aam' },
  b1b: { g: ['ir', 'radar'], why: 'no air-to-air fire control', k: 'aam' },
  b2: { g: ['ir', 'radar'], why: 'no air-to-air fire control', k: 'aam' },
  b21: { g: ['ir', 'radar'], why: 'no air-to-air fire control', k: 'aam' },
};
export const MAX_STORE_TYPES = 6;
/** Most rounds of one store in a loadout (a bomber bay full of small bombs). */
export const MAX_PER_STORE = 48;

/** Store origins of an aircraft's own side, for what it starts with (its own nation, plus partners whose stores it really carries). */
const ORIGINS_BY_NATION: Record<string, string[]> = {
  usa: ['usa'], russia: ['russia'], china: ['china'], france: ['france'], uk: ['uk', 'usa', 'europe'], europe: ['europe', 'uk'],
  // no dogfight missile of their own in the game: they fly with the ones their air forces really bought
  sweden: ['sweden', 'usa'], italy: ['europe', 'usa'], japan: ['japan', 'usa'], korea: ['europe', 'usa'],
};
/** Aircraft whose real counterparts are cleared for stores from more origins than their nation's default. */
const ORIGINS_BY_AIRCRAFT: Record<string, string[]> = {
  typhoon: ['europe', 'uk', 'usa'],              // IRIS-T, Meteor, Paveway IV, and AIM-120 / AIM-9
  rafale: ['france', 'europe'],                  // MICA, AASM, Exocet and Meteor
  gripen: ['sweden', 'europe', 'usa', 'uk'],     // RBS 15, IRIS-T, Meteor, AIM-120 / AIM-9, GBU-49
};
/**
 * Origins of this airframe's own side: its factory presets and AI loadouts use only these (no AIM-120 on a Flanker
 * unless the player hangs one in the armory). nation: an offline appearance flown on a shared flight slot (for example
 * the Su-27S look on the F-16C slot) uses its own nation, not the slot's.
 */
export function storeOrigins(def: VehicleDef, nation?: string): string[] {
  if (nation) return ORIGINS_BY_NATION[nation] ?? [nation];
  return ORIGINS_BY_AIRCRAFT[def.id] ?? ORIGINS_BY_NATION[def.nation] ?? [def.nation];
}
export const ownSide = (def: VehicleDef, sp: MissileSpec, nation?: string) => storeOrigins(def, nation).includes(sp.nation ?? '');

/**
 * Offline formal air battle: each extra appearance flies the F-16C slot (LOOK_BASE) but carries its own weapons
 * instead of the slot's AIM-9X and AIM-120.
 */
export const LOOK_BASE = 'f16c';
interface Look { nation: string; items: Item[] }
const LOOKS: Record<string, Look> = {};
/** items as a network code ('r73:2,r27r:4'; '' = gun only), then the appearances that carry them. nation: whose stores these are. */
const arm = (nation: string, code: string, ids: string) => { const items = code ? code.split(',').map((c) => { const [id, n] = c.split(':'); return [id, Number(n)] as Item; }) : []; for (const id of ids.split(' ')) LOOKS[id] = { nation, items }; };
/**
 * What each appearance carries: the weapons of its own service and time. One that is missing here would go up with the
 * F-16C's own AIM-9X and AIM-120 (that is how a Su-47 came to carry them), so scripts/storecheck.ts fails when an
 * appearance has no entry. Their guns are in lookGuns.ts.
 */
// Soviet and Russian
arm('russia', 'r73:2,r77:4', 'su47 mig144'); arm('russia', 'r73:4,r27r:2', 'mig29'); arm('russia', 'r60:4', 'mig21');
arm('russia', 'r60:4,r24r:2', 'mig23 mig23ml'); arm('russia', 'r40r:4', 'mig25 mig25p'); arm('russia', 'rs2us:4', 'su9 su9fishpot'); arm('russia', 'r8mr:2', 'su11c');
arm('russia', 'r98:2,r60:2', 'su15 su15tm'); arm('russia', 'r4r:4', 'tu128'); arm('russia', 'k9:2', 'ye152a');
arm('russia', 'r60:2,s8:2,fab500:2', 'su25 mig27 su17 su17m4'); arm('russia', 'r60:2,kh29t:2,fab500:2', 'su24'); arm('russia', 'r60:2,s8:2', 'yak38'); arm('russia', 's8:2,fab500:2', 'su7 su7b');
arm('russia', 'fab500:4', 'il28'); arm('russia', 'fab500:6', 'tu16 tu22b');
arm('russia', '', 'mig15 mig15bis mig15uti mig17 mig17f mig19 mig19s yak15 yak17 yak19 yak23 yak25p47 yak30 mig9 la15 la168 la176 i350');
// American (the F-101B's and F-106A's Genies are left out: only the T-4 and the H-6N carry a nuclear weapon in this game)
arm('usa', 'aim9x:2,aim120:4', 'yf23'); arm('usa', 'aim9l:2,aim7:2', 'f20'); arm('usa', 'aim9j:2', 'f5e'); arm('usa', 'aim9b:2', 'f104 f104c f86f40'); arm('usa', 'aim9b:4', 'f11f1 f9f8');
arm('usa', 'aim9d:4', 'f8 f8e'); arm('usa', 'aim9b:2,aim7e:2', 'f3h2'); arm('usa', 'aim9b:2,ffar:2', 'f4d1'); arm('usa', 'aim4d:2,aim4f:2', 'f102 f102a'); arm('usa', 'aim4g:2,aim4f:2', 'f106 f106a'); arm('usa', 'aim4f:2', 'f101'); arm('usa', 'aim47:3', 'yf12');
arm('usa', 'ffar:2', 'f86d f94c'); arm('usa', 'ffar:4', 'f89d');
arm('usa', 'aim9l:2,agm65:4,mk82:4', 'a10'); arm('usa', 'aim9l:2,agm65:2,gbu12:2', 'av8b'); arm('usa', 'aim9b:2,mk82:6', 'f100 f100d f105 f105d'); arm('usa', 'aim9j:2,gbu12:4', 'f111');
arm('usa', 'mk82:6', 'a4 a4e'); arm('usa', 'mk82:10', 'a6'); arm('usa', 'aim9l:2,mk82:8', 'a7 a7e'); arm('usa', 'gbu12:2', 'f117');
arm('usa', 'hydra70:2,mk82:4', 'f84g f84f f80c'); arm('usa', '', 'f86 f86f30 rf86f40 f9f2 f2h2 f3d2 f107a fj1 p59a bellx5 t33a t38a');
// British, French, Swedish and the rest; where a service flew bought weapons, nation is the one whose list covers them
arm('uk', 'aim9l:2,pavewayiv:2,mk82:2', 'tornado'); arm('uk', 'aim9l:2,mk82:6', 'jaguargr1'); arm('uk', 'redtop:2', 'lightningf6'); arm('uk', 'mk82:6', 'canberrab2'); arm('uk', 'hydra70:2', 'strike88 hunterf6');
arm('uk', '', 'e2839 e2839late hawkt1 gnatt1 swiftfr5');
arm('france', 'magic:2,super530:2', 'miragef1c'); arm('france', 'magic:2,exocet:1', 'superetendard'); arm('usa', 'aim9b:2', 'smb2'); arm('france', '', 'md450 mystere4a');
arm('sweden', 'rb27:2,rb28:2', 'j35f'); arm('sweden', 'aim9j:2,agm65:2', 'viggen'); arm('sweden', 'aim9b:2', 'j29f'); arm('sweden', 'hydra70:2', 'a32a');
arm('italy', 'aim9l:2,mk82:6', 'amxa1a'); arm('italy', 'hydra70:2', 'g91r3'); arm('italy', '', 'mb326'); arm('japan', 'aim9l:4', 'mitsuf1'); arm('korea', 'irist:2,meteor:4', 'kf21');
arm('neutral', 'sc500:3', 'ar234b2'); arm('neutral', 't50b:1', 'kikka'); arm('germany', '', 'me262a he162a2 alphajeta'); arm('czech', '', 'l29 l39c');
/** Nation and stores of an offline appearance, or null for an unknown id. */
export function lookLoadout(look: unknown): Look | null {
  if (typeof look !== 'string') return null;
  // an airframe with its own armory: as many of its air-combat missiles as the F-16C slot's stations take
  if (Object.hasOwn(ARMED_ART, look)) { const a = ARMED_ART[look]!; return { nation: a.nation, items: (a.air ?? []).map(([id, n], i) => [id, Math.min(n, i ? 4 : 2)] as Item) }; }
  return Object.hasOwn(LOOKS, look) ? { nation: LOOKS[look]!.nation, items: LOOKS[look]!.items.map(([id, n]) => [id, n] as Item) } : null;
}

export type Item = [string, number]; // [store id, stores hung]
export interface Airframe { stations: Record<StationKind, number>; capacity: number; bay?: [number, number, number]; noGuidance?: { g: string[]; why: string; k: string } }

export function airframe(def: VehicleDef): Airframe {
  const hp = AIR_HP[def.shape.kind as string] ?? [];
  const st: Record<StationKind, number> = { tip: 0, wing: 0, wingIn: 0, fus: 0, belly: 0, bay: 0, side: 0 };
  const wings = hp.filter((h) => h.kind === 'wing');
  const inner = wings.length ? wings.reduce((a, b) => (b.x < a.x ? b : a)) : null;
  for (const h of hp) {
    const n = h.x > 0.01 ? 2 : 1;
    st[h === inner ? 'wingIn' : h.kind] += n;
  }
  const b = BAYS[def.shape.kind as string];
  if (b) { st.bay = b.bay; st.side = b.side; }
  return { stations: st, capacity: CAPACITY[def.id] ?? 16, bay: b?.env, noGuidance: NO_GUIDANCE[def.id] };
}

/** Every aircraft store in the game (from the factory presets of all aircraft, plus the extra catalogue entries). */
export const AIR_STORES: MissileSpec[] = (() => {
  const seen = new Map<string, MissileSpec>();
  for (const v of AIRCRAFT) for (const l of v.loadouts ?? []) for (const s of l.weapons) if ((s.kind === 'missile' || s.kind === 'bomb') && !seen.has(s.missile.id)) seen.set(s.missile.id, s.missile);
  for (const m of [...EXTRA_AIR_STORES, DUEL_STORES.sc500, DUEL_STORES.t50b]) if (!seen.has(m.id)) seen.set(m.id, m);
  return [...seen.values()];
})();
export const STORE_BY_ID = new Map(AIR_STORES.map((m) => [m.id, m]));

/** Station kinds a store may use on this airframe, after the internal-bay envelope check. */
function kindsFor(af: Airframe, sp: MissileSpec): StationKind[] {
  const info = storeInfo(sp);
  return info.mount.filter((k) => {
    if (!af.stations[k]) return false;
    if ((k === 'bay' || k === 'side') && af.bay) { const [L, D, S] = af.bay, [l, d, sp2] = info.env; return l <= L && d <= D && sp2 <= S; }
    return true;
  });
}

/** Assign station demands to station kinds (small max-flow). Returns per-item station kinds, or null when impossible. */
export function assignStations(af: Airframe, items: Item[]): StationKind[][] | null {
  const free = { ...af.stations };
  const need = items.map(([id, n]) => { const sp = STORE_BY_ID.get(id)!; return { kinds: kindsFor(af, sp), count: Math.ceil(n / storeInfo(sp).perStation) }; });
  const units: { item: number; kinds: StationKind[] }[] = [];
  need.forEach((d, i) => { for (let k = 0; k < d.count; k++) units.push({ item: i, kinds: d.kinds }); });
  // most constrained first, then augmenting paths so an earlier choice can move to make room
  const order = units.map((_, i) => i).sort((a, b) => units[a].kinds.length - units[b].kinds.length);
  const slots: { kind: StationKind; owner: number }[] = [];
  for (const k of Object.keys(free) as StationKind[]) for (let i = 0; i < free[k]; i++) slots.push({ kind: k, owner: -1 });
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

export const loadCost = (items: Item[]) => items.reduce((a, [id, n]) => { const sp = STORE_BY_ID.get(id); return a + (sp ? storeInfo(sp).cost * n : 0); }, 0);

/** Most nuclear weapons in one loadout. */
export const MAX_NUKES = 1;
const nukeCount = (items: Item[]) => items.reduce((a, [id, n]) => a + (STORE_BY_ID.get(id)?.nuke ? n : 0), 0);
/** Is this airframe allowed this store at all (stores restricted to named airframes)? */
const allowed = (def: VehicleDef, sp: MissileSpec) => !sp.only || sp.only.includes(def.id);
export type Why = { code: 'unknown' | 'notAir' | 'guidance' | 'bay' | 'station' | 'stationFull' | 'capacity' | 'types' | 'count' | 'only' | 'nukes'; text: string; p?: Record<string, string | number> };

/**
 * Why one more of this store cannot be added, or null. text is the English player-facing sentence; code and p let the
 * client show it in the player's language. The store's origin is never a reason.
 */
export function whyNot(def: VehicleDef, items: Item[], id: string): Why | null {
  const sp = STORE_BY_ID.get(id);
  if (!sp) return { code: 'unknown', text: 'Unknown store.' };
  const af = airframe(def), info = storeInfo(sp);
  if (!info.mount.length) return { code: 'notAir', text: 'Not an aircraft store.' };
  if (!allowed(def, sp)) return { code: 'only', text: 'Only the T-4 and the H-6N can carry it.' };
  if (sp.nuke && nukeCount(items) + 1 > MAX_NUKES) return { code: 'nukes', text: `At most ${MAX_NUKES} nuclear weapon per sortie.`, p: { n: MAX_NUKES } };
  if (af.noGuidance?.g.includes(sp.guidance)) return { code: 'guidance', text: `This aircraft cannot guide it (${af.noGuidance.why}).`, p: { why: af.noGuidance.why, k: af.noGuidance.k } };
  const kinds = kindsFor(af, sp);
  if (!kinds.length) {
    if (af.bay && !(af.stations.tip + af.stations.wing + af.stations.wingIn + af.stations.fus + af.stations.belly)) {
      const [l, d, s] = info.env, [L, D, S] = af.bay;
      const p = { l: l.toFixed(1), d: (d * 100).toFixed(0), s: (s * 100).toFixed(0), L: L.toFixed(1), D: (D * 100).toFixed(0), S: (S * 100).toFixed(0) };
      return { code: 'bay', text: `Too large for the internal bay: ${p.l} m long, ${p.d} cm wide, ${p.s} cm fin span; the bay takes ${p.L} m, ${p.D} cm, ${p.S} cm.`, p };
    }
    const need = info.mount.map(kindName).join(', ');
    return { code: 'station', text: `No station on this aircraft can carry it (it needs ${need}).`, p: { need: info.mount.join(',') } };
  }
  const next = add(items, id, 1);
  if (next.length > MAX_STORE_TYPES) return { code: 'types', text: `At most ${MAX_STORE_TYPES} different stores per loadout.`, p: { n: MAX_STORE_TYPES } };
  if (next.find((x) => x[0] === id)![1] > MAX_PER_STORE) return { code: 'count', text: `At most ${MAX_PER_STORE} of one store.`, p: { n: MAX_PER_STORE } };
  if (!assignStations(af, next)) return { code: 'stationFull', text: `No free ${kinds.map(kindName).join(' / ')} station left for it.`, p: { need: kinds.join(',') } };
  const used = loadCost(items), cost = info.cost;
  if (used + cost > af.capacity + 1e-6) return { code: 'capacity', text: `Over payload capacity: needs ${cost.toFixed(1)}, ${(af.capacity - used).toFixed(1)} of ${af.capacity} left.`, p: { c: cost.toFixed(1), left: (af.capacity - used).toFixed(1), cap: af.capacity } };
  return null;
}
export const kindName = (k: StationKind) => ({ tip: 'wingtip rail', wing: 'wing pylon', wingIn: 'inner wing pylon', fus: 'fuselage station', belly: 'centreline', bay: 'internal bay', side: 'side bay' })[k];

export function add(items: Item[], id: string, d: number): Item[] {
  const out = items.map((x) => [x[0], x[1]] as Item);
  const it = out.find((x) => x[0] === id);
  if (it) it[1] += d; else if (d > 0) out.push([id, d]);
  return out.filter((x) => x[1] > 0);
}

/** Is a whole loadout valid on this airframe? */
export function validLoadout(def: VehicleDef, items: Item[]): boolean {
  if (!Array.isArray(items) || items.length > MAX_STORE_TYPES) return false;
  const af = airframe(def);
  for (const [id, n] of items) {
    const sp = STORE_BY_ID.get(id);
    if (!sp || !allowed(def, sp) ||
      !Number.isInteger(n) || n < 1 || n > MAX_PER_STORE || af.noGuidance?.g.includes(sp.guidance) || !kindsFor(af, sp).length) return false;
  }
  if (new Set(items.map((x) => x[0])).size !== items.length) return false;
  if (nukeCount(items) > MAX_NUKES) return false;
  return loadCost(items) <= af.capacity + 1e-6 && !!assignStations(af, items);
}

/** Clamp an untrusted custom loadout (from the network or storage): valid list, or null. */
export function sanitizeLoadout(def: VehicleDef, raw: unknown): Item[] | null {
  if (!def.loadouts || !Array.isArray(raw)) return null;
  const items: Item[] = [];
  for (const r of raw.slice(0, MAX_STORE_TYPES)) if (Array.isArray(r) && typeof r[0] === 'string' && Number.isInteger(r[1])) items.push([String(r[0]).slice(0, 24), r[1]]);
  // an empty list is a valid choice (gun only)
  return validLoadout(def, items) ? items : null;
}

/** The stores of a factory preset as items. */
export function presetItems(def: VehicleDef, idx: number): Item[] {
  const l = def.loadouts?.[idx] ?? def.loadouts?.[0];
  return (l?.weapons ?? []).filter((s) => s.kind === 'missile' || s.kind === 'bomb').map((s) => [(s as any).missile.id, (s as any).stores ?? (s as any).count] as Item);
}

/** Weapon slots of a custom loadout: the aircraft's gun, then one slot per store type. */
export function customWeapons(def: VehicleDef, items: Item[]): Slot[] {
  const gun = (def.loadouts?.[0]?.weapons ?? def.weapons).filter((s) => s.kind === 'gun');
  return [...gun, ...items.map(([id, n]) => air(n, STORE_BY_ID.get(id)!))];
}

/** Compact codes for network messages: 'aim120:4,pl10:2'; '-' is an empty custom loadout (gun only). */
export const itemsCode = (items: Item[]) => items.map(([id, n]) => `${id}:${n}`).join(',');
export const itemsFromCode = (code: unknown): Item[] => typeof code === 'string' && code && code !== '-' ? code.split(',').slice(0, MAX_STORE_TYPES).map((p) => { const [id, n] = p.split(':'); return [id, Number(n) | 0] as Item; }) : [];

/**
 * A random valid loadout for AI pilots: a dogfight missile, a radar missile and sometimes a strike store, each picked
 * from this airframe's own side (it used to mix origins on purpose, which hung AIM-120s on Flankers). Players can still
 * mix origins in the armory. null when nothing fits.
 */
export function mixedLoadout(def: VehicleDef, rnd: () => number): Item[] | null {
  if (!def.loadouts) return null;
  const groups: [MissileRole[], number][] = [[['srAAM'], 2], [['mrAAM', 'lrAAM'], 2 + Math.floor(rnd() * 3)]];
  if (rnd() < 0.5) groups.push([['pgm', 'glideBomb', 'lightAShM', 'heavyAShM', 'fastAShM'], 2]);
  let items: Item[] = [];
  for (const [roles, want] of groups) {
    const pool = AIR_STORES.filter((s) => roles.includes(roleOf(s)) && !LEGACY.has(s.id) && ownSide(def, s) && !whyNot(def, items, s.id));
    if (!pool.length) continue;
    const sp = pool[Math.floor(rnd() * pool.length) % pool.length];
    for (let k = 0; k < want && !whyNot(def, items, sp.id); k++) items = add(items, sp.id, 1);
  }
  return items.length && validLoadout(def, items) ? items : null;
}

/** Origin labels of a loadout's stores (for the armory's "mixed origin" badge and the tests). */
export const originsOf = (items: Item[]) => [...new Set(items.map(([id]) => STORE_BY_ID.get(id)?.nation ?? '?'))];

// ------------------------------------------------------------------------------------- offline-only airframes
/**
 * The 22 offline-only airframes fly the F-16C arcade slot but carry their own stores: their stations, bays, payload
 * capacity and guidance limits come from the tables above (keyed by their model kind and id). Only a local game
 * accepts them; the network roster is unchanged. air: its real air-combat load. prefer: signature stores, hung first. only: the stores the presets of an
 * older airframe may use, so they match its era (the player can still hang anything that fits).
 */
export const ARMED_ART: Record<string, { kind: string; nation: string; air?: Item[]; prefer?: string[]; only?: string[] }> = {
  j35: { kind: 'carrier35', nation: 'china', air: [['pl10', 2], ['pl15', 4]] },
  f16a: { kind: 'f16a', nation: 'usa', air: [['aim9l', 6]], only: ['aim9l', 'agm65', 'mk82', 'mk84'] }, f16b: { kind: 'f16b', nation: 'usa', air: [['aim9l', 6]], only: ['aim9l', 'agm65', 'mk82', 'mk84'] },
  f16d: { kind: 'f16d', nation: 'usa', air: [['aim9x', 2], ['aim120', 4]] },
  f15a: { kind: 'f15a', nation: 'usa', air: [['aim9l', 4], ['aim7', 4]], only: ['aim9l', 'aim7', 'mk82', 'mk84'] },
  f15c: { kind: 'f15c', nation: 'usa', air: [['aim9x', 4], ['aim120', 4]], only: ['aim9x', 'aim120', 'mk82', 'mk84'] },
  f15e: { kind: 'f15e', nation: 'usa', air: [['aim9x', 4], ['aim120', 4]] },
  su27: { kind: 'su27', nation: 'russia', air: [['r73', 4], ['r27r', 6]], only: ['r73', 'r27r', 's8', 'fab500'] },
  su27ub: { kind: 'su27ub', nation: 'russia', air: [['r73', 4], ['r27r', 6]], only: ['r73', 'r27r', 's8', 'fab500'] },
  su30sm: { kind: 'su30sm', nation: 'russia', air: [['r73', 4], ['r77', 6]], only: ['r73', 'r77', 'kh29t', 'kab500', 'kab500s', 'fab500', 'kh31a', 'kh35'] },
  su33: { kind: 'su33', nation: 'russia', air: [['r73', 4], ['r27r', 6]], only: ['r73', 'r27r', 's8', 'fab500'] },
  j11b: { kind: 'j11b', nation: 'china', air: [['pl8', 4], ['pl12', 6]], only: ['pl8', 'pl12', 'ls6'] }, j15: { kind: 'j15', nation: 'china', air: [['pl8', 4], ['pl12', 4]], only: ['pl8', 'pl12', 'ls6', 'kd88', 'yj83k'] },
  meteorf8: { kind: 'meteorf8', nation: 'uk', only: ['hydra70', 'mk82'] }, mirage3c: { kind: 'mirage3c', nation: 'france', air: [['magic', 2], ['r530', 1]], only: ['magic', 'r530', 'as30l'] },
  t4: { kind: 't4', nation: 'russia', prefer: ['kh31a', 'kh59'] }, h6k: { kind: 'h6k', nation: 'china', prefer: ['kd20', 'yj12'] }, h6n: { kind: 'h6n', nation: 'china', prefer: ['kd20', 'yj12'] },
  tu22m: { kind: 'tu22m', nation: 'russia', prefer: ['kh22', 'kh101'] }, b1b: { kind: 'b1b', nation: 'usa', prefer: ['lrasm', 'jassm', 'gbu31'] }, b2: { kind: 'b2', nation: 'usa', prefer: ['jassm', 'gbu31'] }, b21: { kind: 'b21', nation: 'usa', prefer: ['jassm', 'lrasm'] },
};
/** The arcade slot the offline-only airframes fly. */
export const ART_BASE = 'f16c';
const armedCache = new Map<string, VehicleDef>();
/** Armory definition of an offline-only airframe (the F-16C flight slot with its own stations and presets). */
export function armedDef(id: string): VehicleDef | undefined {
  const a = ARMED_ART[id]; if (!a) return undefined;
  let d = armedCache.get(id);
  if (d) return d;
  const b = VEHICLES[ART_BASE];
  d = { ...b, id, shape: { ...b.shape, kind: a.kind }, nation: a.nation as VehicleDef['nation'], loadouts: b.loadouts!.slice(0, 1), stealth: BAYS[a.kind] && !AIR_HP[a.kind]?.length ? 1 : 0 } as VehicleDef;
  d = withLookGun(d, id);
  const dd = d;
  dd.loadouts = PLAN_ROLES.map((r) => ({ name: PRESET_NAME[r], weapons: customWeapons(dd, r === 'air' && a.air ? a.air : planItems(dd, autoPlan(dd, r))), role: r }))
    // a preset is offered only when it carries something for its job (no "Anti-ship" made of dogfight missiles)
    .filter((l) => l.weapons.some((w) => (w.kind === 'missile' || w.kind === 'bomb') && ROLE_SET[l.role].includes(roleOf(w.missile))))
    .map(({ name, weapons }) => ({ name, weapons }));
  armedCache.set(id, dd);
  return dd;
}

// ------------------------------------------------------------------------------------- station-by-station plans
/** A group of stations the player fills with one store: a left/right pylon pair, a single centreline station or
 * part of an internal bay. hp is the index in AIR_HP (the model's seats carry the same index). */
export interface StationGroup { kind: StationKind; n: number; x: number; hp: number }
export function stationGroups(def: VehicleDef): StationGroup[] {
  const kind = def.shape.kind as string, hp = AIR_HP[kind] ?? [];
  const wings = hp.filter((h) => h.kind === 'wing');
  const inner = wings.length ? wings.reduce((a, b) => (b.x < a.x ? b : a)) : null;
  const out: StationGroup[] = hp.map((h, i) => ({ kind: h === inner ? 'wingIn' : h.kind, n: h.x > 0.01 ? 2 : 1, x: h.x, hp: i }));
  const b = BAYS[kind];
  if (b) {
    for (let left = b.bay; left > 0; left -= 2) out.push({ kind: 'bay', n: Math.min(2, left), x: 0, hp: -1 });
    if (b.side) out.push({ kind: 'side', n: b.side, x: 0, hp: -1 });
  }
  return out;
}
/** A plan: one store id per station group ('' = empty). */
export type Plan = string[];
export function planItems(def: VehicleDef, plan: Plan): Item[] {
  const g = stationGroups(def), out: Item[] = [];
  plan.forEach((id, i) => {
    const sp = id ? STORE_BY_ID.get(id) : undefined;
    if (!sp || !g[i]) return;
    const n = g[i].n * storeInfo(sp).perStation, it = out.find((x) => x[0] === id);
    if (it) it[1] += n; else out.push([id, n]);
  });
  return out;
}
/** Why this store cannot go on station group gi of the plan (replacing what is there), or null. */
export function planWhy(def: VehicleDef, plan: Plan, gi: number, id: string): Why | null {
  const sp = STORE_BY_ID.get(id), grp = stationGroups(def)[gi];
  if (!sp || !grp) return { code: 'unknown', text: 'Unknown store.' };
  const af = airframe(def), info = storeInfo(sp);
  if (!info.mount.length) return { code: 'notAir', text: 'Not an aircraft store.' };
  if (!allowed(def, sp)) return { code: 'only', text: 'Only the T-4 and the H-6N can carry it.' };
  if (af.noGuidance?.g.includes(sp.guidance)) return { code: 'guidance', text: `This aircraft cannot guide it (${af.noGuidance.why}).`, p: { why: af.noGuidance.why, k: af.noGuidance.k } };
  if (!kindsFor(af, sp).includes(grp.kind)) {
    if ((grp.kind === 'bay' || grp.kind === 'side') && af.bay && info.mount.includes(grp.kind)) {
      const [l, d, s2] = info.env, [L, D, S] = af.bay;
      const p = { l: l.toFixed(1), d: (d * 100).toFixed(0), s: (s2 * 100).toFixed(0), L: L.toFixed(1), D: (D * 100).toFixed(0), S: (S * 100).toFixed(0) };
      return { code: 'bay', text: `Too large for the internal bay.`, p };
    }
    return { code: 'station', text: `It cannot hang on this station (it needs ${info.mount.map(kindName).join(', ')}).`, p: { need: info.mount.join(',') } };
  }
  const next = plan.slice(); next[gi] = id;
  const items = planItems(def, next);
  if (items.length > MAX_STORE_TYPES) return { code: 'types', text: `At most ${MAX_STORE_TYPES} different stores per loadout.`, p: { n: MAX_STORE_TYPES } };
  if (items.some((x) => x[1] > MAX_PER_STORE)) return { code: 'count', text: `At most ${MAX_PER_STORE} of one store.`, p: { n: MAX_PER_STORE } };
  if (nukeCount(items) > MAX_NUKES) return { code: 'nukes', text: `At most ${MAX_NUKES} nuclear weapon per sortie.`, p: { n: MAX_NUKES } };
  const cost = loadCost(items);
  if (cost > af.capacity + 1e-6) {
    const used = loadCost(planItems(def, plan.map((x, i) => (i === gi ? '' : x))));
    return { code: 'capacity', text: 'Over payload capacity.', p: { c: (grp.n * info.perStation * info.cost).toFixed(1), left: (af.capacity - used).toFixed(1), cap: af.capacity } };
  }
  return null;
}
/** A plan that fits: the groups exist, every store fits its group, and the whole loadout passes the armory rules. */
export function validPlan(def: VehicleDef, plan: unknown): plan is Plan {
  const g = stationGroups(def);
  if (!Array.isArray(plan) || plan.length !== g.length || !plan.every((x) => typeof x === 'string')) return false;
  for (let i = 0; i < plan.length; i++) if (plan[i] && planWhy(def, plan.map((x, j) => (j < i ? x : '')), i, plan[i])) return false;
  return validLoadout(def, planItems(def, plan));
}
export type PlanRole = 'air' | 'ground' | 'sea';
export const PLAN_ROLES: PlanRole[] = ['air', 'ground', 'sea'];
const PRESET_NAME: Record<PlanRole, string> = { air: 'Air superiority', ground: 'Ground attack', sea: 'Anti-ship' };
/** Store classes tried on each kind of station, in order, for the one-tap presets. */
const PREFS: Record<PlanRole, Partial<Record<StationKind, MissileRole[]>>> = {
  air: { tip: ['srAAM'], wing: ['mrAAM', 'srAAM'], wingIn: ['mrAAM', 'lrAAM', 'srAAM'], fus: ['mrAAM', 'lrAAM'], belly: [], bay: ['mrAAM', 'srAAM'], side: ['srAAM'] },
  ground: { tip: ['srAAM'], wing: ['pgm', 'rocketPod', 'srAAM'], wingIn: ['glideBomb', 'ironBomb', 'cruise'], fus: ['glideBomb', 'mrAAM', 'pgm'], belly: ['cruise', 'glideBomb', 'ironBomb'], bay: ['glideBomb', 'pgm', 'ironBomb'], side: ['srAAM'] },
  sea: { tip: ['srAAM'], wing: ['lightAShM', 'mrAAM', 'srAAM'], wingIn: ['heavyAShM', 'fastAShM', 'lightAShM'], fus: ['mrAAM', 'lightAShM'], belly: ['fastAShM', 'heavyAShM'], bay: ['heavyAShM', 'lightAShM'], side: ['srAAM'] },
};
const ROLE_SET: Record<PlanRole, MissileRole[]> = { air: ['srAAM', 'mrAAM', 'lrAAM'], ground: ['cruise', 'glideBomb', 'ironBomb', 'pgm', 'rocketPod'], sea: ['lightAShM', 'heavyAShM', 'fastAShM'] };
/**
 * The store an automatic loadout hangs, out of those that fit: one it already carries, else one from the aircraft's own
 * factory presets (racks of small bombs aside), else its own side's, nearest origin first. Never another side's: the station stays empty instead.
 */
function pickOwn(def: VehicleDef, plan: Plan, fits: MissileSpec[]): MissileSpec | undefined {
  const art = ARMED_ART[def.id], from = storeOrigins(def), used = new Set(plan.filter(Boolean));
  const own = fits.filter((sp) => ownSide(def, sp) && (art?.only ? art.only.includes(sp.id) : !LEGACY.has(sp.id)));
  const factory = new Set(art ? [] : (def.loadouts ?? []).flatMap((_, i) => presetItems(def, i).map(([id]) => id)));
  return own.find((sp) => used.has(sp.id)) ?? own.find((sp) => factory.has(sp.id) && storeInfo(sp).perStation === 1)
    ?? own.sort((a, b) => from.indexOf(a.nation!) - from.indexOf(b.nation!))[0];
}
/** One-tap preset: fill every station with a sensible store of that role, from the aircraft's own side only. */
export function autoPlan(def: VehicleDef, role: PlanRole): Plan {
  const groups = stationGroups(def), plan: Plan = groups.map(() => '');
  let bayN = 0;
  groups.forEach((g, i) => {
    let roles = PREFS[role][g.kind] ?? [];
    // a bomber's first bay group carries cruise missiles on ground-attack sorties
    if (g.kind === 'bay' && role === 'ground' && bayN++ === 0) roles = ['cruise', ...roles];
    // the airframe's signature stores first (a Backfire's Kh-22, an H-6's KD-20), when they suit the sortie
    const fav = (ARMED_ART[def.id]?.prefer ?? []).find((id) => { const sp = STORE_BY_ID.get(id); return sp && ROLE_SET[role].includes(roleOf(sp)) && !planWhy(def, plan, i, id); });
    if (fav && g.kind !== 'tip' && g.kind !== 'side') { plan[i] = fav; return; }
    for (const r of roles) {
      const cands = AIR_STORES.filter((sp) => roleOf(sp) === r && !planWhy(def, plan, i, sp.id));
      const pick = pickOwn(def, plan, cands);
      if (pick) { plan[i] = pick.id; break; }
    }
  });
  return plan;
}
/** The plan that hangs these items, when there is one (fills groups in order); used to show saved count loadouts. */
export function planFromItems(def: VehicleDef, items: Item[]): Plan | null {
  const groups = stationGroups(def), plan: Plan = groups.map(() => '');
  const left = new Map(items.map(([id, n]) => [id, n]));
  // heaviest stores first so they get the inboard and centre stations
  const order = items.map((x) => x[0]).sort((a, b) => storeInfo(STORE_BY_ID.get(b)!).cost - storeInfo(STORE_BY_ID.get(a)!).cost);
  for (const id of order) {
    const sp = STORE_BY_ID.get(id)!, per = storeInfo(sp).perStation;
    for (let i = 0; i < groups.length && (left.get(id) ?? 0) > 0; i++) {
      if (plan[i] || !kindsFor(airframe(def), sp).includes(groups[i].kind)) continue;
      if (groups[i].n * per > (left.get(id) ?? 0)) continue;
      plan[i] = id; left.set(id, (left.get(id) ?? 0) - groups[i].n * per);
    }
  }
  return [...left.values()].every((n) => n === 0) ? plan : null;
}
/** Player plans per airframe id, so the 3D model hangs each store where the player put it (client side only). */
const PLANS = new Map<string, Plan>();
export const setStationPlan = (id: string, plan: Plan | null) => { if (plan) PLANS.set(id, plan.slice()); else PLANS.delete(id); };
export const stationPlan = (id: string) => PLANS.get(id);

// ------------------------------------------------------------------------------------- airfield strike rules
/** A team may fly a nuclear strike only while it leads by at least this share of the starting victory points. */
export const NUKE_LEAD = 0.25;
/** Victory points a team keeps when its aircraft is shot down with the nuclear weapon still aboard. */
export const NUKE_LOSS_KEEP = 0.4;
/** Conventional bombing runs on an airfield that put it out of action (one nuclear burst is enough). */
export const AIRFIELD_HITS = 2;
export const nukeLeadNeeded = (maxTickets: number) => Math.ceil(maxTickets * NUKE_LEAD);
export const hasNuke = (items: Item[] | null | undefined) => !!items?.some(([id]) => STORE_BY_ID.get(id)?.nuke);

/**
 * Loadout of an AI airfield-strike aircraft: dogfight missiles on the rails, bombs (guided first, then unguided) on
 * every other station that takes one. Null when the airframe cannot carry a bomb.
 */
export function strikeItems(def: VehicleDef): Item[] | null {
  if (!def.loadouts) return null;
  const groups = stationGroups(def), plan: Plan = groups.map(() => '');
  groups.forEach((g, i) => {
    const roles: MissileRole[] = g.kind === 'tip' || g.kind === 'side' ? ['srAAM'] : ['glideBomb', 'ironBomb'];
    for (const r of roles) {
      const pick = pickOwn(def, plan, AIR_STORES.filter((sp) => roleOf(sp) === r && !sp.nuke && !planWhy(def, plan, i, sp.id)));
      if (pick) { plan[i] = pick.id; break; }
    }
  });
  const items = planItems(def, plan);
  return items.some(([id]) => STORE_BY_ID.get(id)!.guidance === 'gbu') && validLoadout(def, items) ? items : null;
}
