import { KURSK } from './kursk';
import { DUEL_AIR } from './duelair';
import { COAST, MERIDIAN, TIDELINE, WORKBOATS } from './fleet';
// Vehicle and weapon definitions. Values are balanced for arcade gameplay, not real-world specifications.
import { AD_SYSTEMS, AdMount, AdPreset, AdSlotDef, shipWeapons, torpSpec } from './naval';
import { BREECH, TANK_GEO, turretExtent } from './tankgeo';
import { SHIP_GUNHOUSE, SHIP_SUPER } from './shipsuper';
import { AAM, AGM, ASHM_AIR, ASHM_SHIP, FAST_AIR, GBU, MissileSpec, SAM, SDB, missile } from './missiles';
import { monoCubic } from './hull';

export type VClass = 'jet' | 'tank' | 'atgm' | 'battleship' | 'cruiser' | 'destroyer' | 'frigate' | 'laser';
export type { Guidance, TargetKind, MissileSpec, PenAids, MissileRole } from './missiles';
export { penAids } from './missiles';

export interface ShellSpec { id: string; name: string; type: 'APFSDS' | 'HEAT' | 'HE' | 'HESH' | 'AP' | 'APDS' | 'bullet' | 'HEI' | 'SAP'; vel: number; pen: number; dmg: number; radius: number; drag: number; tracer?: number }
/**
 * Real gun data for a battery, so every ship gets its own barrels and gun houses rather than one scaled turret.
 * Dimensions are approximate (from published gun data; gun-house sizes estimated from plans and photographs).
 *  - cal: bore in mm; calib: barrel length in calibres (barrel length = cal x calib)
 *  - gap: distance between neighbouring bore axes (m); pair: quadruple mounts built as two twin halves, the
 *    distance between the two halves' centre lines (m)
 *  - tr: trunnion (elevation pivot) ahead of the mount centre (m); th: trunnion height above the gun-house floor (m)
 *  - house: [side margin beyond the outer bore axis, front z, back z, roof height] of the gun house (m)
 */
export interface GunSpec { cal: number; calib: number; gap: number; pair?: number; tr: number; th: number; house: [number, number, number, number] }
/**
 * A gun mount. `cuts` are firing cut-outs: [from, to, minElev] with bearings relative to the mount's facing (radians),
 * the lowest elevation allowed over that sector so the barrels clear the ship's own decks, turrets and superstructure.
 */
export interface TurretMount { x: number; y: number; z: number; facing: number; arc: number; barrels: number; scale: number; cuts?: [number, number, number][] }
export interface TubeMount { x: number; y: number; z: number; facing: number; arc: number }

export type Slot =
  | { kind: 'gun'; name: string; shell: ShellSpec; rof: number; ammo: number; spread: number; auto?: 'ciws' | 'aa'; range?: number; mounts?: [number, number, number][]; /** aircraft: muzzles of fixed guns (body axes) */ muzzles?: [number, number, number][]; /** aircraft gunner's arc (duelGunners.ts) */ turret?: { yaw: number; arc: number; lo: number; hi: number } }
  | { kind: 'cannon'; name: string; shells: ShellSpec[]; reload: number; ammo: number; spread: number }
  | { kind: 'battery'; name: string; shells: ShellSpec[]; reload: number; turrets: TurretMount[]; spread: number; traverse: number; secondary?: boolean; elev?: [number, number]; elevRate?: number; gun?: GunSpec }
  | { kind: 'missile'; name: string; missile: MissileSpec; count: number; ready?: number; reload?: number; at?: [number, number, number]; vls?: boolean; salvo?: number; /** aircraft: stores hung on the airframe */ stores?: number }
  | { kind: 'torpedo'; name: string; spec: MissileSpec; count: number; ready: number; reload: number; tubes: TubeMount[] }
  | { kind: 'ad'; sys: string; name: string; mounts: AdMount[] }
  | { kind: 'bomb'; name: string; missile: MissileSpec; count: number; stores?: number; /** seconds between bombs while the trigger is held (absent: one per press) */ train?: number }
  | { kind: 'laser'; name: string; range: number; dps: number; heatRate: number; coolRate: number; drain: number; recharge: number };

export interface Hitbox { part: string; c: [number, number, number]; s: [number, number, number] }

export interface Armor { front: number; side: number; rear: number; top: number; turretFront: number; turretSide: number }

export interface VehicleDef {
  id: string; name: string; cls: VClass; nation: string; role: string; desc: string;
  hp: number; size: number; hitboxes: Hitbox[];
  // mobility
  maxSpeed: number; reverse?: number; accel: number; turn: number;
  abSpeed?: number;
  /** aircraft: listed top Mach in afterburner at 4 km (TOP_MACH_ALT); wave-drag factor (lower = slipperier through Mach 1); g limit; induced-drag factor */
  mach?: number; wave?: number; gmax?: number; induced?: number;
  /** aircraft: static sea-level thrust-to-weight in afterburner at combat weight (approximate published figures) */
  tw?: number;
  /** aircraft: military (dry) thrust as a share of afterburning thrust, when it differs from the usual (supercruise) */
  dry?: number;
  stall?: number; pitchRate?: number; rollRate?: number; yawRate?: number; stealth?: number; tvc?: boolean;
  climbRate?: number;
  /** aircraft: height of the origin above the ground with the gear down (m); GEAR_H when not given */
  gearH?: number;
  /** aircraft: listed overall height, fin tip above the ground with the gear down (m); reference for dev/dims.ts */
  height?: number;
  /** offline aircraft (duelair.ts): the airframe data its flight model reads, and how easily hits break parts or start fires */
  flightData?: string; fragile?: { module: number; burn: number };
  // turret
  traverse?: number; elevate?: number; minElev?: number; maxElev?: number; /** gun depression limit over the rear deck */ rearMinElev?: number; turretPos?: [number, number, number]; gunLen?: number;
  /** gun trunnion (elevation pivot) relative to the turret pivot at zero traverse; gunLen is then measured from it */
  gunPivot?: [number, number, number];
  armor?: Armor; crew?: number; ammoSafety?: number; frontEngine?: boolean;
  radar?: number; flares?: number; smoke?: number;
  weapons: Slot[];
  // ships: air-defence slots, power budget and presets; `modern` marks fictional modernisation of historical hulls
  adSlots?: AdSlotDef[]; adDefault?: string[]; adPresets?: AdPreset[]; power?: number; maxLasers?: number; historic?: boolean;
  /** a design that was never completed (shown with an 'unbuilt design' tag) */
  unbuilt?: boolean;
  loadouts?: { name: string; weapons: Slot[] }[];
  shape: Record<string, any>;
  camo: string;
}

// ---------------------------------------------------------------- weapons
const sh = (id: string, name: string, type: ShellSpec['type'], vel: number, pen: number, dmg: number, radius = 0, drag = 0.0005, tracer?: number): ShellSpec => ({ id, name, type, vel, pen, dmg, radius, drag, tracer });
// Aircraft guns
const G_M61 = (ammo = 480): Slot => ({ kind: 'gun', name: 'M61A2 20mm', shell: sh('20mm', '20mm HEI', 'HEI', 1050, 12, 9, 1.5, 0.0012, 0xffd27a), rof: 60, ammo, spread: 0.004 });
const G_GAU22 = (): Slot => ({ kind: 'gun', name: 'GAU-22/A 25mm', shell: sh('25mm', '25mm PGU', 'HEI', 1040, 15, 11, 2, 0.0012, 0xffd27a), rof: 50, ammo: 180, spread: 0.004 });
const G_BK27 = (): Slot => ({ kind: 'gun', name: 'BK-27 27mm', shell: sh('27mm', '27mm HE', 'HEI', 1020, 18, 13, 2, 0.0012, 0xffc36a), rof: 28, ammo: 150, spread: 0.004 });
const G_DEFA = (): Slot => ({ kind: 'gun', name: 'GIAT 30M791', shell: sh('30mmF', '30mm HE', 'HEI', 1000, 20, 15, 2.5, 0.0012, 0xffc36a), rof: 36, ammo: 125, spread: 0.0045 });
const G_GSH301 = (ammo = 150): Slot => ({ kind: 'gun', name: 'GSh-30-1 30mm', shell: sh('30mmR', '30mm OFZ', 'HEI', 980, 20, 16, 2.5, 0.0012, 0xffb060), rof: 25, ammo, spread: 0.0045 });
const G_GSH623 = (): Slot => ({ kind: 'gun', name: 'GSh-6-23 23mm', shell: sh('23mm', '23mm HEI', 'HEI', 1000, 14, 10, 1.8, 0.0012, 0xffb060), rof: 70, ammo: 260, spread: 0.006 });
const G_GSH23 = (): Slot => ({ kind: 'gun', name: 'GSh-23 23mm', shell: sh('23mmL', '23mm HEI', 'HEI', 930, 14, 10, 1.8, 0.0012, 0xffb060), rof: 55, ammo: 200, spread: 0.0055 });
const G_DEFA554 = (): Slot => ({ kind: 'gun', name: 'DEFA 554 30mm', shell: sh('30mmD', '30mm HE', 'HEI', 960, 18, 15, 2.5, 0.0012, 0xffc36a), rof: 30, ammo: 250, spread: 0.0045 });

// Air-launched missiles and bombs come from the central catalogue (missiles.ts)
const { AIM9X, AIM9M, IRIST, R74, R73, PL10, MICAIR, MAGIC, AIM120, METEOR, R77, R77M, PL15, MICAEM, AIM54, R37, AIM7 } = AAM;

// anti-ship missiles: three times the old load, rippled all in one pull; AGMs: twice the load (max 6), two per pull
/** An aircraft store slot for n stores on the airframe (game rounds: anti-ship x3 in one ripple, AGMs x2 up to 6). */
export const air = (n: number, m: MissileSpec): Slot => m.guidance === 'gbu' ? { kind: 'bomb', name: m.name, missile: m, count: n, stores: n }
  // rocket pods: all their rockets, two per trigger pull; cruise missiles: one round per store
  : m.role === 'rocketPod' ? { kind: 'missile', name: m.name, missile: m, count: n * (m.rounds ?? 1), salvo: 2, stores: n }
  : m.role === 'cruise' || m.nuke ? { kind: 'missile', name: m.name, missile: m, count: n, stores: n }
  : m.guidance === 'ashm' ? { kind: 'missile', name: m.name, missile: m, count: n * 3, salvo: n * 3, stores: n }
  : m.guidance === 'agm' ? { kind: 'missile', name: m.name, missile: m, count: Math.min(6, n * 2), salvo: 2, stores: n } : { kind: 'missile', name: m.name, missile: m, count: n, stores: n };
const bombs = air;
// Strike stores carried by more than one aircraft: one definition per store id, so a factory preset, the same
// preset picked in the armory, the server and every client agree on the store's name, numbers and size.
const AGM65 = AGM('agm65', 'AGM-65 Maverick');
const GBU12 = GBU('gbu12', 'GBU-12 Paveway II', 420, 20);
const LS6 = GBU('ls6', 'LS-6 glide bomb', 500, 24);
const KH29T = AGM('kh29t', 'Kh-29T', 320, 600);

// Ground weapons
const tankGun = (name: string, pen: number, reload: number, vel = 1650, ammo = 40, hesh = false): Slot => ({
  kind: 'cannon', name, reload, ammo, spread: 0.0006,
  shells: [
    sh('apfsds', 'APFSDS', 'APFSDS', vel, pen, 260, 0, 0.00008, 0xffe6b0),
    hesh ? sh('hesh', 'HESH', 'HESH', 670, 160, 300, 4, 0.00025, 0xffc890) : sh('heat', 'HEAT-MP', 'HEAT', 1050, Math.round(pen * 0.72), 240, 3, 0.00018, 0xffc890),
    sh('he', 'HE-FRAG', 'HE', 850, 45, 230, 9, 0.0002, 0xffa060),
  ],
});
const autocannon = (name: string, cal: number, pen: number, rof: number, ammo: number): Slot => ({ kind: 'gun', name, shell: sh('ac' + cal, cal + 'mm APDS', 'APDS', 1150, pen, 22, 0.6, 0.0006, 0xffd890), rof, ammo, spread: 0.0025 });
const TOW = missile('atgm', 'tow2', 'BGM-71 TOW-2A', { speed: 190, range: 3750 });
const KORNET = missile('atgm', 'kornet', '9M133 Kornet', { speed: 290, turn: 0.9, range: 5500, dmg: 330, pen: 1100 });
const SPIKE = missile('atgm', 'spike', 'Spike-LR2 (top attack)', { guidance: 'lockon', speed: 180, turn: 1.2, range: 4500, dmg: 300, lockTime: 2.2, cone: 0.06, life: 30, cmResist: 0.85, motor: 30, size: 1.1 });

// Naval
const ASHM = (id: string, name: string, speed = 300) => ASHM_SHIP('lightAShM', id, name, { speed });

const nav = (id: string, name: string, cal: number, vel: number, pen: number, dmg: number, he = false): ShellSpec[] => [
  sh(id + 'ap', name + ' AP', 'AP', vel, pen, dmg, cal / 120, 0.00005, 0xffb070),
  sh(id + 'he', name + ' HE', 'HE', vel * 1.05, Math.round(pen * 0.2), Math.round(dmg * (he ? 0.8 : 0.7)), cal / 45, 0.00006, 0xffa050),
];
const fixedAA = (sys: string, mounts: [number, number, number][]): Slot => ({ kind: 'ad', sys, name: AD_SYSTEMS[sys].name, mounts: mounts.map(([x, y, z], i) => ({ x, y, z, facing: x > 0.5 ? Math.PI / 2 : x < -0.5 ? -Math.PI / 2 : z >= 0 ? 0 : Math.PI, arc: Math.abs(x) > 0.5 ? 1.75 : 2.6, slot: -1 - i })) });
// anti-ship launchers: double magazine and ready rounds, one trigger pull ripples a salvo of 2-6
const SHIP_ASHM = (name: string, m: MissileSpec, count: number, ready: number, reload: number, at: [number, number, number], vls = false): Slot => ({ kind: 'missile', name, missile: m, count: count * 2, ready: ready * 2, reload, at, vls, salvo: Math.max(2, Math.min(6, ready)) });
const SHIP_SAM = (name: string, m: MissileSpec, count: number, ready: number, reload: number, at: [number, number, number]): Slot => ({ kind: 'missile', name, missile: m, count, ready, reload, at, vls: true });
const TORP = (name: string, spec: MissileSpec, count: number, perSide: number, reload: number, x: number, y: number, z: number): Slot => ({
  kind: 'torpedo', name, spec, count, ready: perSide * 2, reload,
  tubes: [{ x, y, z, facing: Math.PI / 2, arc: 1.05 }, { x: -x, y, z, facing: -Math.PI / 2, arc: 1.05 }],
});
const slotS = (id: string, x: number, y: number, z: number, facing: number, arc: number): AdSlotDef => ({ id, x, y, z, facing, arc, size: 'S' });
const slotM = (id: string, x: number, y: number, z: number, facing: number, arc: number): AdSlotDef => ({ id, x, y, z, facing, arc, size: 'M' });
const slotV = (id: string, x: number, y: number, z: number): AdSlotDef => ({ id, x, y, z, facing: 0, arc: Math.PI, size: 'V' });
const P = Math.PI, H = Math.PI / 2;
/** Deck height of a hull at z (same sheer curve as the 3D hull loft) so mounts sit on the deck. */
const dk = (L: number, H0: number, sheer: number, z: number) => { const t = (z + L / 2) / L; return H0 + sheer * Math.pow(Math.max(0, t - 0.55) / 0.45, 2); };
/** Deck height at z on a hull that has its own sheer table (hull.ts), so mounts sit on that deck. */
const dkS = (sheer: [number, number][], L: number, z: number) => monoCubic(sheer, (z + L / 2) / L);
/**
 * Bismarck: flush deck. Hull depth above the keel 15 m at the midship frame, rising to 17.91 m at the stem and
 * 16.40 m at the stern (de.wikipedia.org/wiki/Bismarck-Klasse_(1940)); less the 9.3 m draught that gives
 * 5.7 m of freeboard amidships, 8.6 m at the stem and 7.1 m at the stern. The curve between those three
 * points is drawn, not measured.
 */
const BISMARCK_SHEER: [number, number][] = [[0, 7.1], [0.1, 6.55], [0.2, 6.1], [0.32, 5.8], [0.5, 5.7], [0.62, 5.8], [0.72, 6.2], [0.82, 6.9], [0.91, 7.75], [1, 8.6]];
/**
 * Yamato: depth from the keel to the upper deck at the side 18.965 m (ja.wikipedia.org/wiki/大和型戦艦), less the
 * 10.4 m draught: 8.57 m of freeboard amidships. The same source describes the upper deck seen from the side as a
 * wave with its lowest point at No. 1 turret, a large sheer from there to the bow and a forecastle that is still
 * low for the ship's size. The bow (10.5 m), stern (6.8 m) and the depth of the dip (about 0.9 m) are estimates.
 */
/**
 * Richelieu: "a long forecastle that significantly improved seakeeping" and "a long quarterdeck" that "housed a pair of
 * catapults and a 37.5 m long hangar" (en.wikipedia.org, "Richelieu-class battleship"): the forecastle deck ends abaft
 * the aft 152 mm turrets and the quarterdeck is a deck lower. No source opened gives heights, so the forecastle keeps
 * the generic battleship line (9.5 m, 4 m of bow sheer) and the quarterdeck one deck (2.6 m) below it are estimates.
 */
const RICHELIEU_SHEER: [number, number][] = [[0, 6.7], [0.1, 6.9], [0.185, 6.9], [0.2, 9.5], [0.55, 9.5], [0.65, 9.7], [0.75, 10.3], [0.85, 11.3], [0.93, 12.35], [1, 13.5]];
const YAMATO_SHEER: [number, number][] = [[0, 6.8], [0.12, 7.5], [0.28, 8.25], [0.5, 8.57], [0.6, 8.7], [0.68, 8.45], [0.774, 7.8], [0.86, 8.4], [0.93, 9.4], [1, 10.5]];
const LIGHT_TORP = torpSpec('mk54', 'Mk 54-style torpedo', { speed: 50, range: 5000, dmg: 1500, size: 1.1 });
const HEAVY_TORP = (id: string, name: string) => torpSpec(id, name, { speed: 55, range: 7000, dmg: 2600 });

// ---------------------------------------------------------------- hitbox helpers
const jetBoxes = (len: number, span: number, h = 2.6): Hitbox[] => [
  { part: 'fuselage', c: [0, 0.2, 0], s: [2.6, h, len] },
  { part: 'wing', c: [0, 0, -len * 0.12], s: [span, 0.5, len * 0.32] },
  { part: 'tail', c: [0, 1.6, -len * 0.42], s: [span * 0.4, 2.6, len * 0.16] },
];
const tankBoxes = (L: number, W: number, H: number, tL: number, tW: number, tH: number, tz = 0.4): Hitbox[] => [
  { part: 'hull', c: [0, H / 2 + 0.45, 0], s: [W, H, L] },
  { part: 'turret', c: [0, H + 0.45 + tH / 2, tz], s: [tW, tH, tL] },
];

// ---------------------------------------------------------------- aircraft
type JetSpec = Omit<VehicleDef, 'cls' | 'hitboxes' | 'reverse' | 'size' | 'turn' | 'camo' | 'weapons'> & { camo?: string; span: number; len: number; weapons?: Slot[] };
/** Supersonic performance per aircraft: listed top Mach with afterburner at 4 km, wave-drag factor, g limit, induced drag,
 *  afterburner thrust-to-weight. Approximate, from commonly published figures, tuned for play. */
const PERF: Record<string, [number, number, number, number, number]> = {
  f22: [1.8, 0.72, 9, 0.9, 1.25], f35a: [1.45, 1.05, 9, 1, 1.07], f15ex: [1.9, 0.9, 9, 1, 1.12], f16c: [1.6, 1, 9, 0.95, 1.1], fa18e: [1.4, 1.15, 7.5, 0.9, 0.95],
  f14d: [1.75, 0.95, 7.5, 1.05, 0.95], typhoon: [1.7, 0.8, 9, 0.9, 1.18], rafale: [1.6, 0.9, 9, 0.9, 1.1], gripen: [1.5, 0.95, 9, 0.95, 1.0], m2000: [1.7, 0.9, 9, 1.1, 1.0],
  su57: [1.8, 0.75, 9, 0.85, 1.2], su35: [1.8, 0.95, 9, 0.95, 1.12], mig31: [2.2, 0.8, 5, 1.4, 0.88], j20: [1.8, 0.8, 9, 0.95, 1.1], j16: [1.6, 1, 8, 1.05, 1.0],
  j10c: [1.65, 0.95, 9, 0.95, 1.05], su34: [1.3, 1.1, 7, 1.2, 0.78], f4e: [1.7, 1, 7.3, 1.25, 0.86],
};
/**
 * Aircraft on the ground. `h`: listed overall height (fin tip above the ground, gear down). `gear`: height of the
 * airframe's origin above the ground where it is not GEAR_H (1.9 m, which every type used before). A type whose model
 * stood lower than its listed height stands higher on its gear; one that stood higher has shorter fins instead
 * (models_air.ts), as its gear was already short. Within 3% nothing was changed. Sources per type in
 * REBUILD_REPORT.md (aircraft heights).
 */
const STANCE: Record<string, { h: number; gear?: number }> = {
  f22: { h: 5.09, gear: 2.06 }, f35a: { h: 4.38 }, f15ex: { h: 5.69, gear: 2.23 }, f16c: { h: 5.09 }, fa18e: { h: 4.88 },
  f14d: { h: 4.88 }, typhoon: { h: 5.28 }, rafale: { h: 5.34, gear: 2.18 }, gripen: { h: 4.5 }, m2000: { h: 5.2 },
  su57: { h: 4.6, gear: 2.12 }, su35: { h: 5.9, gear: 2.19 }, mig31: { h: 6.1, gear: 2.12 }, j20: { h: 4.69, gear: 2.11 },
  // the two-seat Flankers are listed 0.44 m taller than the single-seat Su-27 (6.36 m against 5.92 m) on the same
  // gear: the J-16 keeps the Su-35's stance and has the taller fins
  j16: { h: 6.36, gear: 2.19 }, j10c: { h: 5.7, gear: 2.24 }, su34: { h: 6.09, gear: 2.38 }, f4e: { h: 5.03 },
};
const jet = (o: JetSpec): VehicleDef => {
  const [mach, wave, gmax, induced, tw] = PERF[o.id] ?? [1.4, 1, 8, 1, 1];
  // abSpeed starts as the listed Mach at 4 km (speed of sound 324.6 m/s); syncAirSpeeds in physics.ts then replaces
  // maxSpeed and abSpeed with the level top speeds the flight model actually gives (dry at sea level, afterburner at 4 km)
  return { cls: 'jet', reverse: 0, turn: 0, size: o.len, camo: o.camo ?? 'grey', hitboxes: jetBoxes(o.len, o.span), weapons: o.loadouts![0].weapons, mach, wave, gmax, induced, tw, height: STANCE[o.id]?.h, gearH: STANCE[o.id]?.gear, ...o, abSpeed: Math.round(mach * 324.6) };
};

export const AIRCRAFT: VehicleDef[] = [
  jet({ id: 'f22', name: 'F-22 Raptor', nation: 'usa', role: 'Stealth air superiority', desc: 'Superb energy retention, thrust vectoring and a small radar signature.', hp: 260, len: 18.9, span: 13.6,
    dry: 0.66, maxSpeed: 265, abSpeed: 330, accel: 28, stall: 52, pitchRate: 0.62, rollRate: 3.7, yawRate: 0.32, stealth: 0.45, tvc: true, radar: 9000, flares: 30,
    loadouts: [{ name: 'Air superiority', weapons: [G_M61(), air(2, AIM9X), air(6, AIM120)] }, { name: 'Strike', weapons: [G_M61(), air(2, AIM9X), air(2, AIM120), bombs(2, GBU('gbu32', 'GBU-32 JDAM', 520, 24))] }],
    shape: { kind: 'f22' }, camo: 'raptor' }),
  jet({ id: 'f35a', name: 'F-35A Lightning II', nation: 'usa', role: 'Stealth multirole', desc: 'Excellent sensors and strike capability; single engine and modest top speed.', hp: 240, len: 15.7, span: 10.7,
    maxSpeed: 245, abSpeed: 300, accel: 23, stall: 50, pitchRate: 0.55, rollRate: 3.3, yawRate: 0.3, stealth: 0.4, radar: 9500, flares: 30,
    loadouts: [{ name: 'Air superiority', weapons: [G_GAU22(), air(2, AIM9X), air(4, AIM120)] }, { name: 'Strike', weapons: [G_GAU22(), air(2, AIM9X), air(2, AIM120), bombs(2, GBU('gbu31', 'GBU-31 JDAM', 640, 28)), air(2, AGM('agm154', 'AGM-154 JSOW', 280, 400))] }],
    shape: { kind: 'f35' }, camo: 'stealthgrey' }),
  jet({ id: 'f15ex', name: 'F-15EX Eagle II', nation: 'usa', role: 'Heavy interceptor / striker', desc: 'Fast, rugged and carries the largest missile load.', hp: 320, len: 19.4, span: 13.05,
    maxSpeed: 270, abSpeed: 345, accel: 27, stall: 56, pitchRate: 0.5, rollRate: 3.3, yawRate: 0.28, radar: 10500, flares: 40,
    loadouts: [{ name: 'Air superiority', weapons: [G_M61(), air(4, AIM9X), air(8, AIM120)] }, { name: 'Strike', weapons: [G_M61(), air(2, AIM9X), air(4, AIM120), bombs(4, SDB), air(2, AGM65)] }],
    shape: { kind: 'f15' }, camo: 'eagle' }),
  jet({ id: 'f16c', name: 'F-16C Fighting Falcon', nation: 'usa', role: 'Agile multirole', desc: 'Best-in-class roll rate and a responsive fly-by-wire feel.', hp: 220, len: 15.0, span: 9.96,
    maxSpeed: 255, abSpeed: 320, accel: 26, stall: 54, pitchRate: 0.64, rollRate: 4.3, yawRate: 0.3, radar: 8000, flares: 30,
    loadouts: [{ name: 'Air superiority', weapons: [G_M61(510), air(2, AIM9X), air(4, AIM120)] }, { name: 'Strike', weapons: [G_M61(510), air(2, AIM9X), air(2, AGM65), bombs(2, GBU12)] }],
    shape: { kind: 'f16' }, camo: 'grey' }),
  jet({ id: 'fa18e', name: 'F/A-18E Super Hornet', nation: 'usa', role: 'Carrier multirole', desc: 'Exceptional low-speed handling and high angle-of-attack authority.', hp: 270, len: 18.3, span: 13.6,
    maxSpeed: 235, abSpeed: 295, accel: 21, stall: 44, pitchRate: 0.6, rollRate: 3.3, yawRate: 0.36, radar: 8500, flares: 40,
    loadouts: [{ name: 'Air superiority', weapons: [G_M61(), air(2, AIM9X), air(6, AIM120)] }, { name: 'Strike', weapons: [G_M61(), air(2, AIM9X), air(4, AGM65), air(2, ASHM_AIR('agm84', 'AGM-84 Harpoon'))] }],
    shape: { kind: 'f18' }, camo: 'navy' }),
  jet({ id: 'f14d', name: 'F-14D Tomcat', nation: 'usa', role: 'Fleet interceptor', desc: 'Variable-sweep wings and the long-range Phoenix missile.', hp: 300, len: 19.1, span: 19.5,
    maxSpeed: 255, abSpeed: 330, accel: 23, stall: 46, pitchRate: 0.5, rollRate: 2.8, yawRate: 0.28, radar: 12000, flares: 30,
    loadouts: [{ name: 'Fleet defence', weapons: [G_M61(675), air(2, AIM9X), air(2, AIM7), air(4, AIM54)] }, { name: 'Bombcat', weapons: [G_M61(675), air(2, AIM9X), air(2, AIM54), bombs(4, GBU12)] }],
    shape: { kind: 'f14' }, camo: 'tomcatGrey' }),
  jet({ id: 'typhoon', name: 'Eurofighter Typhoon', nation: 'europe', role: 'Agile air superiority', desc: 'Canard delta with outstanding climb and supersonic agility.', hp: 250, len: 15.96, span: 10.95,
    maxSpeed: 265, abSpeed: 330, accel: 29, stall: 55, pitchRate: 0.63, rollRate: 3.9, yawRate: 0.3, radar: 9500, flares: 32,
    loadouts: [{ name: 'Air superiority', weapons: [G_BK27(), air(2, IRIST), air(6, METEOR)] }, { name: 'Strike', weapons: [G_BK27(), air(2, IRIST), air(2, METEOR), bombs(4, GBU('pavewayiv', 'Paveway IV', 360, 18))] }],
    shape: { kind: 'typhoon' }, camo: 'grey' }),
  jet({ id: 'rafale', name: 'Rafale M', nation: 'france', role: 'Carrier omnirole', desc: 'Close-coupled canards, strong low-speed control and versatile weapons.', hp: 250, len: 15.27, span: 10.8,
    maxSpeed: 250, abSpeed: 310, accel: 25, stall: 47, pitchRate: 0.62, rollRate: 3.7, yawRate: 0.32, radar: 8500, flares: 32,
    loadouts: [{ name: 'Air superiority', weapons: [G_DEFA(), air(2, MICAIR), air(4, MICAEM), air(2, METEOR)] }, { name: 'Strike', weapons: [G_DEFA(), air(2, MICAIR), air(2, MICAEM), air(4, AGM('aasm', 'AASM Hammer', 300, 450)), air(2, ASHM_AIR('exocet', 'AM39 Exocet'))] }],
    shape: { kind: 'rafale' }, camo: 'rafale' }),
  jet({ id: 'gripen', name: 'JAS 39 Gripen', nation: 'sweden', role: 'Light multirole', desc: 'Small, nimble and hard to hit; carries Meteor and anti-ship missiles.', hp: 200, len: 14.1, span: 8.4,
    maxSpeed: 245, abSpeed: 305, accel: 24, stall: 48, pitchRate: 0.66, rollRate: 4.1, yawRate: 0.33, radar: 8000, flares: 30,
    loadouts: [{ name: 'Air superiority', weapons: [G_BK27(), air(2, IRIST), air(4, METEOR)] }, { name: 'Maritime strike', weapons: [G_BK27(), air(2, IRIST), air(2, missile('heavyAShM', 'rbs15', 'RBS 15F', { speed: 290 })), bombs(2, GBU('gbu49', 'GBU-49', 400, 20))] }],
    shape: { kind: 'gripen' }, camo: 'grey' }),
  jet({ id: 'm2000', name: 'Mirage 2000-5', nation: 'france', role: 'Delta interceptor', desc: 'Classic tailless delta with excellent instantaneous turn and fast climb.', hp: 210, len: 14.36, span: 9.13,
    maxSpeed: 250, abSpeed: 315, accel: 23, stall: 50, pitchRate: 0.6, rollRate: 4.0, yawRate: 0.3, radar: 7500, flares: 28,
    loadouts: [{ name: 'Air superiority', weapons: [G_DEFA554(), air(2, MAGIC), air(4, MICAEM)] }, { name: 'Strike', weapons: [G_DEFA554(), air(2, MAGIC), air(2, AGM('as30l', 'AS-30L', 300, 500)), bombs(2, GBU('bgl', 'BGL-1000', 600, 26))] }],
    shape: { kind: 'm2000' }, camo: 'mirage' }),
  jet({ id: 'su57', name: 'Su-57', nation: 'russia', role: 'Stealth air superiority', desc: 'Thrust-vectoring super-manoeuvrability with internal weapon bays.', hp: 270, len: 20.1, span: 14.1,
    maxSpeed: 265, abSpeed: 330, accel: 27, stall: 48, pitchRate: 0.64, rollRate: 3.8, yawRate: 0.36, stealth: 0.6, tvc: true, radar: 9500, flares: 32,
    loadouts: [{ name: 'Air superiority', weapons: [G_GSH301(), air(2, R74), air(4, R77M)] }, { name: 'Strike', weapons: [G_GSH301(), air(2, R74), air(2, R77M), air(2, AGM('kh59', 'Kh-59MK2', 360, 400)), bombs(2, GBU('kab500s', 'KAB-500S', 560, 25))] }],
    shape: { kind: 'su57' }, camo: 'su57' }),
  jet({ id: 'su35', name: 'Su-35S', nation: 'russia', role: 'Super-manoeuvrable fighter', desc: 'Thrust vectoring, huge internal fuel and a heavy missile load.', hp: 300, len: 21.9, span: 15.3,
    maxSpeed: 260, abSpeed: 325, accel: 25, stall: 48, pitchRate: 0.6, rollRate: 3.4, yawRate: 0.36, tvc: true, radar: 10000, flares: 36,
    loadouts: [{ name: 'Air superiority', weapons: [G_GSH301(), air(2, R73), air(6, R77)] }, { name: 'Strike', weapons: [G_GSH301(), air(2, R73), air(2, R77), air(4, KH29T)] }],
    shape: { kind: 'su35' }, camo: 'flanker' }),
  jet({ id: 'mig31', name: 'MiG-31BM', nation: 'russia', role: 'High-speed interceptor', desc: 'The fastest jet in the hangar with very long-range missiles, but turns poorly.', hp: 340, len: 22.7, span: 13.5,
    maxSpeed: 290, abSpeed: 370, accel: 26, stall: 62, pitchRate: 0.38, rollRate: 2.3, yawRate: 0.24, radar: 13000, flares: 24,
    loadouts: [{ name: 'Interceptor', weapons: [G_GSH623(), air(4, R37), air(4, R77)] }, { name: 'SEAD', weapons: [G_GSH623(), air(2, R37), air(2, R77), air(2, AGM('kh31p', 'Kh-31P', 300, 300))] }],
    shape: { kind: 'mig31' }, camo: 'foxhound' }),
  jet({ id: 'j20', name: 'J-20', nation: 'china', role: 'Stealth long-range fighter', desc: 'Long-coupled canard stealth design with very long-range PL-15 missiles.', hp: 270, len: 21.2, span: 13.0,
    maxSpeed: 265, abSpeed: 330, accel: 26, stall: 54, pitchRate: 0.56, rollRate: 3.3, yawRate: 0.3, stealth: 0.5, radar: 10000, flares: 30,
    loadouts: [{ name: 'Air superiority', weapons: [G_GSH301(), air(2, PL10), air(4, PL15)] }, { name: 'Strike', weapons: [G_GSH301(), air(2, PL10), air(2, PL15), bombs(2, LS6)] }],
    shape: { kind: 'j20' }, camo: 'j20' }),
  jet({ id: 'j16', name: 'J-16', nation: 'china', role: 'Heavy strike fighter', desc: 'Two-seat heavy multirole with a large payload and anti-ship missiles.', hp: 310, len: 21.9, span: 14.7,
    maxSpeed: 255, abSpeed: 320, accel: 24, stall: 52, pitchRate: 0.52, rollRate: 3.1, yawRate: 0.3, radar: 10000, flares: 36,
    loadouts: [{ name: 'Air superiority', weapons: [G_GSH301(), air(4, PL10), air(6, PL15)] }, { name: 'Maritime strike', weapons: [G_GSH301(), air(2, PL10), air(2, PL15), air(2, ASHM_AIR('yj83k', 'YJ-83K')), air(2, AGM('kd88', 'KD-88', 300, 500))] }],
    shape: { kind: 'j16' }, camo: 'pla' }),
  jet({ id: 'j10c', name: 'J-10C', nation: 'china', role: 'Canard delta multirole', desc: 'Single-engine canard delta with a chin intake: quick to turn, light on fuel and payload.', hp: 220, len: 16.9, span: 9.75,
    maxSpeed: 250, abSpeed: 315, accel: 25, stall: 50, pitchRate: 0.66, rollRate: 3.9, yawRate: 0.33, radar: 8500, flares: 30,
    loadouts: [{ name: 'Air superiority', weapons: [G_GSH23(), air(2, PL10), air(4, PL15)] }, { name: 'Strike', weapons: [G_GSH23(), air(2, PL10), air(2, PL15), bombs(2, LS6)] }],
    shape: { kind: 'j10c' }, camo: 'pla' }),
  jet({ id: 'su34', name: 'Su-34', nation: 'russia', role: 'Strike fighter-bomber', desc: 'Side-by-side two-seat armoured cockpit, long range and the heaviest bomb load; slow to roll.', hp: 360, len: 23.3, span: 14.7,
    maxSpeed: 240, abSpeed: 300, accel: 21, stall: 56, pitchRate: 0.44, rollRate: 2.5, yawRate: 0.27, radar: 9500, flares: 40,
    loadouts: [{ name: 'Strike', weapons: [G_GSH301(180), air(2, R73), air(2, R77), air(2, KH29T), bombs(4, GBU('kab500', 'KAB-500Kr', 500, 18))] }, { name: 'Maritime strike', weapons: [G_GSH301(180), air(2, R73), air(2, R77), air(2, ASHM_AIR('kh35', 'Kh-35U')), air(1, FAST_AIR('kh31a', 'Kh-31A', { speed: 600, range: 9000 }))] }],
    shape: { kind: 'su34' }, camo: 'flanker' }),
  jet({ id: 'f4e', name: 'F-4E Phantom II', nation: 'usa', role: 'Cold War multirole', desc: 'Big, fast and loud: strong straight-line speed and a heavy load, but bleeds energy in turns.', hp: 290, len: 19.2, span: 11.7,
    maxSpeed: 250, abSpeed: 325, accel: 23, stall: 60, pitchRate: 0.45, rollRate: 2.7, yawRate: 0.26, radar: 7000, flares: 24,
    loadouts: [{ name: 'Air superiority', weapons: [G_M61(640), air(4, AIM9M), air(4, AIM7)] }, { name: 'Strike', weapons: [G_M61(640), air(2, AIM9M), air(2, AIM7), air(2, AGM('agm65d', 'AGM-65D', 300, 450)), bombs(4, GBU12)] }],
    shape: { kind: 'f4e' }, camo: 'phantom' }),
];

// ---------------------------------------------------------------- tanks
type TankSpec = Omit<VehicleDef, 'cls' | 'hitboxes' | 'size' | 'shape'> & { L: number; W: number; H: number; tL: number; tW: number; tH: number; shape: Record<string, any> };
const tank = (o: TankSpec): VehicleDef => {
  // hull, turret and gun all come from the per-variant geometry (tankgeo.ts), so hitboxes, the turret pivot and the
  // muzzle the simulation fires from match the drawn model
  const g = TANK_GEO[o.id];
  if (!g) throw new Error('no tank geometry for ' + o.id);
  const t = turretExtent(g);
  const hitboxes: Hitbox[] = [
    { part: 'hull', c: [0, (0.12 + g.deck) / 2, 0], s: [g.W, g.deck - 0.12, g.L] },
    { part: 'turret', c: [0, g.deck + t.h / 2, g.ringZ + (t.zf + t.zr) / 2], s: [t.xm * 2, t.h, t.zf - t.zr] },
  ];
  return {
    cls: 'tank', smoke: 2, ...o, size: g.L, hitboxes,
    turretPos: [0, g.deck, g.ringZ], gunPivot: [0, g.gunY, g.gunZ], gunLen: g.barrel - BREECH,
    shape: { ...o.shape, L: g.L, W: g.W, H: g.deck, turretZ: g.ringZ, gunLen: g.barrel - BREECH },
  };
};
const MG = (): Slot => ({ kind: 'gun', name: 'Coaxial MG', shell: sh('mg', '7.62mm', 'bullet', 850, 8, 2.5, 0, 0.0016, 0xffe0a0), rof: 12, ammo: 2000, spread: 0.004 });

export const TANKS: VehicleDef[] = [
  tank({ id: 'm1a2', name: 'M1A2 Abrams', nation: 'usa', role: 'Main battle tank', desc: 'Fast turbine power, strong frontal armour and protected ammunition.', hp: 1000, L: 7.9, W: 3.66, H: 1.45, tL: 5.3, tW: 3.5, tH: 1.0,
    maxSpeed: 19.5, reverse: 11, accel: 4.2, turn: 0.75, traverse: 0.72, elevate: 0.35, minElev: -0.17, maxElev: 0.35, crew: 4, ammoSafety: 0.85,
    armor: { front: 600, side: 80, rear: 40, top: 40, turretFront: 800, turretSide: 120 }, weapons: [tankGun('M256 120mm', 780, 6.0), MG()],
    shape: { kind: 'abrams', wheels: 7, turretZ: -0.2, gunLen: 5.3 }, camo: 'desert' }),
  tank({ id: 'leo2a7', name: 'Leopard 2A7', nation: 'germany', role: 'Main battle tank', desc: 'Wedge turret armour, long L55 gun and excellent all-round mobility.', hp: 1000, L: 7.7, W: 3.75, H: 1.5, tL: 5.6, tW: 3.6, tH: 1.0,
    maxSpeed: 19, reverse: 9, accel: 4.4, turn: 0.8, traverse: 0.75, elevate: 0.38, minElev: -0.16, maxElev: 0.35, crew: 4, ammoSafety: 0.75,
    armor: { front: 620, side: 90, rear: 40, top: 45, turretFront: 820, turretSide: 130 }, weapons: [tankGun('Rh-120 L55A1', 760, 5.6), MG()],
    shape: { kind: 'leopard', wheels: 7, turretZ: 0.1, gunLen: 6.6 }, camo: 'nato3' }),
  tank({ id: 'chally2', name: 'Challenger 2', nation: 'uk', role: 'Heavy main battle tank', desc: 'Toughest armour in the roster and a rifled gun firing HESH; slow.', hp: 1150, L: 8.3, W: 3.5, H: 1.5, tL: 5.6, tW: 3.4, tH: 1.0,
    maxSpeed: 16, reverse: 10, accel: 3.4, turn: 0.65, traverse: 0.6, elevate: 0.33, minElev: -0.17, maxElev: 0.35, crew: 4, ammoSafety: 0.7,
    armor: { front: 700, side: 115, rear: 45, top: 50, turretFront: 860, turretSide: 140 }, weapons: [tankGun('L30A1 120mm rifled', 630, 6.2, 1550, 40, true), MG()],
    shape: { kind: 'challenger', wheels: 6, turretZ: 0.1, gunLen: 6.2 }, camo: 'nato3' }),
  tank({ id: 'leclerc', name: 'Leclerc', nation: 'france', role: 'Autoloaded MBT', desc: 'Rapid autoloader, high power-to-weight and a compact profile.', hp: 920, L: 6.9, W: 3.6, H: 1.4, tL: 5.2, tW: 3.4, tH: 1.0,
    maxSpeed: 20, reverse: 10, accel: 4.6, turn: 0.82, traverse: 0.8, elevate: 0.38, minElev: -0.14, maxElev: 0.35, crew: 3, ammoSafety: 0.8,
    armor: { front: 560, side: 70, rear: 35, top: 40, turretFront: 720, turretSide: 110 }, weapons: [tankGun('CN120-26/52', 700, 4.3), MG()],
    shape: { kind: 'leclerc', wheels: 6, turretZ: 0.0, gunLen: 6.2 }, camo: 'nato3' }),
  tank({ id: 't90m', name: 'T-90M', nation: 'russia', role: 'Main battle tank', desc: 'Low profile, Relikt ERA and gun-launched protection; carousel ammo is vulnerable.', hp: 960, L: 6.9, W: 3.78, H: 1.25, tL: 4.2, tW: 3.4, tH: 0.95,
    maxSpeed: 17.5, reverse: 4.5, accel: 3.8, turn: 0.7, traverse: 0.7, elevate: 0.3, minElev: -0.1, maxElev: 0.24, rearMinElev: 0.0, crew: 3, ammoSafety: 0.4,
    armor: { front: 660, side: 75, rear: 35, top: 40, turretFront: 790, turretSide: 120 }, weapons: [tankGun('2A46M-5 125mm', 650, 7.0, 1700), MG()],
    shape: { kind: 't90', wheels: 6, turretZ: 0.3, gunLen: 6.0, era: true }, camo: 'russian' }),
  tank({ id: 't80bvm', name: 'T-80BVM', nation: 'russia', role: 'Turbine MBT', desc: 'Gas turbine acceleration makes it the quickest Russian tank.', hp: 900, L: 7.0, W: 3.6, H: 1.25, tL: 3.8, tW: 3.2, tH: 0.95,
    maxSpeed: 21.5, reverse: 4.5, accel: 5.0, turn: 0.75, traverse: 0.65, elevate: 0.3, minElev: -0.1, maxElev: 0.24, rearMinElev: 0.0, crew: 3, ammoSafety: 0.4,
    armor: { front: 600, side: 70, rear: 35, top: 40, turretFront: 720, turretSide: 110 }, weapons: [tankGun('2A46M-1 125mm', 650, 7.0, 1700), MG()],
    shape: { kind: 't80', wheels: 6, turretZ: 0.3, gunLen: 6.0, era: true }, camo: 'russian' }),
  tank({ id: 't72b3', name: 'T-72B3', nation: 'russia', role: 'Upgraded MBT', desc: 'Small and cheap; lighter protection and a slower reload.', hp: 880, L: 6.9, W: 3.6, H: 1.22, tL: 3.8, tW: 3.2, tH: 0.95,
    maxSpeed: 16.5, reverse: 4.5, accel: 3.6, turn: 0.7, traverse: 0.6, elevate: 0.3, minElev: -0.1, maxElev: 0.24, rearMinElev: 0.07, crew: 3, ammoSafety: 0.3,
    armor: { front: 520, side: 60, rear: 30, top: 35, turretFront: 640, turretSide: 100 }, weapons: [tankGun('2A46M 125mm', 600, 7.2, 1700), MG()],
    shape: { kind: 't72', wheels: 6, turretZ: 0.3, gunLen: 6.0, era: true }, camo: 'russian' }),
  tank({ id: 'type99a', name: 'Type 99A', nation: 'china', role: 'Main battle tank', desc: 'Powerful 125mm gun and arrowhead turret armour.', hp: 1000, L: 7.6, W: 3.5, H: 1.4, tL: 4.8, tW: 3.4, tH: 0.95,
    maxSpeed: 19.5, reverse: 9, accel: 4.3, turn: 0.75, traverse: 0.7, elevate: 0.33, minElev: -0.1, maxElev: 0.3, crew: 3, ammoSafety: 0.5,
    armor: { front: 680, side: 80, rear: 40, top: 45, turretFront: 800, turretSide: 120 }, weapons: [tankGun('ZPT-98 125mm', 760, 6.2, 1750), MG()],
    shape: { kind: 'type99', wheels: 6, turretZ: 0.3, gunLen: 6.2, era: true }, camo: 'pladigital' }),
  tank({ id: 'type96b', name: 'Type 96B', nation: 'china', role: 'Medium MBT', desc: 'Light and agile with good acceleration; thinner armour.', hp: 860, L: 6.9, W: 3.4, H: 1.3, tL: 4.2, tW: 3.2, tH: 0.95,
    maxSpeed: 19.5, reverse: 7, accel: 4.6, turn: 0.8, traverse: 0.65, elevate: 0.3, minElev: -0.1, maxElev: 0.3, rearMinElev: 0.07, crew: 3, ammoSafety: 0.45,
    armor: { front: 480, side: 55, rear: 30, top: 35, turretFront: 600, turretSide: 100 }, weapons: [tankGun('ZPT-88B 125mm', 580, 6.5, 1700), MG()],
    shape: { kind: 'type96', wheels: 6, turretZ: 0.3, gunLen: 6.0, era: true }, camo: 'pladigital' }),
  tank({ id: 'type10', name: 'Type 10', nation: 'japan', role: 'Light MBT', desc: 'Hydropneumatic suspension gives deep gun depression; fast autoloader.', hp: 880, L: 6.9, W: 3.24, H: 1.4, tL: 5.0, tW: 3.2, tH: 0.95,
    maxSpeed: 19.5, reverse: 19, accel: 4.6, turn: 0.85, traverse: 0.8, elevate: 0.4, minElev: -0.2, maxElev: 0.3, crew: 3, ammoSafety: 0.8,
    armor: { front: 560, side: 60, rear: 30, top: 40, turretFront: 720, turretSide: 110 }, weapons: [tankGun('Type 10 120mm L44', 680, 4.2), MG()],
    shape: { kind: 'type10', wheels: 5, turretZ: 0.0, gunLen: 5.4 }, camo: 'jgsdf' }),
  tank({ id: 'type90', name: 'Type 90', nation: 'japan', role: 'Main battle tank', desc: 'Boxy, fast-firing autoloaded tank with good gun depression.', hp: 900, L: 7.55, W: 3.4, H: 1.45, tL: 5.0, tW: 3.3, tH: 1.0,
    maxSpeed: 19, reverse: 11, accel: 4.2, turn: 0.78, traverse: 0.75, elevate: 0.38, minElev: -0.18, maxElev: 0.3, crew: 3, ammoSafety: 0.75,
    armor: { front: 580, side: 55, rear: 30, top: 40, turretFront: 700, turretSide: 100 }, weapons: [tankGun('Rh-120 L44', 620, 4.2), MG()],
    shape: { kind: 'type90', wheels: 6, turretZ: -0.1, gunLen: 5.3 }, camo: 'jgsdf' }),
  tank({ id: 'k2', name: 'K2 Black Panther', nation: 'korea', role: 'Main battle tank', desc: 'Long 55-calibre gun, autoloader and adjustable suspension.', hp: 980, L: 7.5, W: 3.6, H: 1.4, tL: 5.6, tW: 3.5, tH: 0.95,
    maxSpeed: 19.5, reverse: 11, accel: 4.6, turn: 0.8, traverse: 0.78, elevate: 0.38, minElev: -0.17, maxElev: 0.35, crew: 3, ammoSafety: 0.8,
    armor: { front: 640, side: 80, rear: 40, top: 45, turretFront: 800, turretSide: 120 }, weapons: [tankGun('CN08 120mm L55', 730, 4.3), MG()],
    shape: { kind: 'k2', wheels: 6, turretZ: 0.0, gunLen: 6.6 }, camo: 'korea' }),
  tank({ id: 'merkava4', name: 'Merkava Mk.4', nation: 'israel', role: 'Survivability MBT', desc: 'Front-mounted engine shields the crew; long, sloped wedge turret.', hp: 1200, L: 7.6, W: 3.72, H: 1.5, tL: 6.2, tW: 3.4, tH: 0.9,
    maxSpeed: 17.5, reverse: 9, accel: 3.8, turn: 0.72, traverse: 0.65, elevate: 0.33, minElev: -0.12, maxElev: 0.35, crew: 4, ammoSafety: 0.75, frontEngine: true,
    armor: { front: 600, side: 95, rear: 45, top: 45, turretFront: 820, turretSide: 140 }, weapons: [tankGun('MG253 120mm', 650, 6.5), MG()],
    shape: { kind: 'merkava', wheels: 6, turretZ: -0.6, gunLen: 5.4 }, camo: 'idf' }),
  tank({ id: 'ariete', name: 'Ariete', nation: 'italy', role: 'Main battle tank', desc: 'Balanced Italian MBT with a reliable 120mm gun.', hp: 900, L: 7.6, W: 3.6, H: 1.45, tL: 5.0, tW: 3.4, tH: 1.0,
    maxSpeed: 18.5, reverse: 7, accel: 4.0, turn: 0.75, traverse: 0.7, elevate: 0.35, minElev: -0.16, maxElev: 0.35, crew: 4, ammoSafety: 0.6,
    armor: { front: 480, side: 60, rear: 30, top: 35, turretFront: 620, turretSide: 100 }, weapons: [tankGun('Oto Melara 120/44', 600, 6.0), MG()],
    shape: { kind: 'ariete', wheels: 7, turretZ: 0.0, gunLen: 5.3 }, camo: 'italy' }),
  tank({ id: 'strv122', name: 'Strv 122', nation: 'sweden', role: 'Heavily armoured MBT', desc: 'Leopard 2 derivative with the strongest turret front in the roster.', hp: 1050, L: 7.7, W: 3.75, H: 1.5, tL: 5.4, tW: 3.6, tH: 1.0,
    maxSpeed: 18.5, reverse: 9, accel: 4.1, turn: 0.78, traverse: 0.72, elevate: 0.36, minElev: -0.16, maxElev: 0.35, crew: 4, ammoSafety: 0.75,
    armor: { front: 650, side: 100, rear: 40, top: 55, turretFront: 880, turretSide: 140 }, weapons: [tankGun('Rh-120 L44', 650, 5.6), MG()],
    shape: { kind: 'strv122', wheels: 7, turretZ: 0.1, gunLen: 5.3 }, camo: 'sweden' }),
];

// ---------------------------------------------------------------- ATGM carriers & laser AA
export const LIGHT: VehicleDef[] = [
  { id: 'm3a3', name: 'M3A3 Bradley', cls: 'atgm', nation: 'usa', role: 'ATGM carrier / scout', desc: 'Twin TOW launcher guided by your crosshair plus a 25mm autocannon.', hp: 520, size: 6.5,
    hitboxes: tankBoxes(6.5, 3.6, 1.9, 2.6, 2.5, 0.9, -0.2), turretPos: [0, 2.35, -0.2], gunLen: 2.6, maxSpeed: 18, reverse: 8, accel: 4.2, turn: 0.85, traverse: 0.9, elevate: 0.5, minElev: -0.16, maxElev: 0.9,
    crew: 3, ammoSafety: 0.5, armor: { front: 60, side: 35, rear: 25, top: 20, turretFront: 50, turretSide: 30 }, smoke: 2,
    weapons: [autocannon('M242 25mm', 25, 70, 3.3, 900), { kind: 'missile', name: 'TOW-2A', missile: TOW, count: 12, ready: 2, reload: 8 }, MG()],
    shape: { kind: 'bradley' }, camo: 'desert' },
  { id: 'bmp2m', name: 'BMP-2M Berezhok', cls: 'atgm', nation: 'russia', role: 'ATGM carrier / IFV', desc: 'Four Kornet launchers with long range and high penetration.', hp: 480, size: 6.7,
    hitboxes: tankBoxes(6.7, 3.15, 1.4, 2.2, 2.4, 0.8, 0.4), turretPos: [0, 1.85, 0.4], gunLen: 3.0, maxSpeed: 18.5, reverse: 5, accel: 4.5, turn: 0.9, traverse: 1.0, elevate: 0.6, minElev: -0.09, maxElev: 1.0,
    crew: 3, ammoSafety: 0.5, armor: { front: 45, side: 25, rear: 20, top: 15, turretFront: 40, turretSide: 25 }, smoke: 2,
    weapons: [autocannon('2A42 30mm', 30, 65, 5, 500), { kind: 'missile', name: '9M133 Kornet', missile: KORNET, count: 12, ready: 4, reload: 10, salvo: 2 }, MG()],
    shape: { kind: 'bmp2m' }, camo: 'russian' },
  { id: 'wheeled_atgm', name: 'Skorpion 8x8 ATGM Carrier', cls: 'atgm', nation: 'europe', role: 'Wheeled tank destroyer', desc: 'Fast 8x8 with a lock-on, top-attack missile launcher. Hold the target in the box to lock.', hp: 420, size: 7.6,
    hitboxes: tankBoxes(7.6, 2.9, 1.7, 2.0, 2.0, 1.0, -1.6), turretPos: [0, 2.15, -1.6], gunLen: 1.8, maxSpeed: 26, reverse: 8, accel: 4.8, turn: 0.55, traverse: 1.1, elevate: 0.6, minElev: -0.1, maxElev: 0.7,
    crew: 3, ammoSafety: 0.5, armor: { front: 35, side: 25, rear: 20, top: 12, turretFront: 20, turretSide: 15 }, smoke: 2,
    weapons: [{ kind: 'missile', name: 'Spike-LR2', missile: SPIKE, count: 18, ready: 4, reload: 6, salvo: 2 }, { kind: 'gun', name: '12.7mm RWS', shell: sh('hmg', '12.7mm API', 'bullet', 900, 22, 5, 0, 0.0012, 0xffe0a0), rof: 10, ammo: 800, spread: 0.004 }],
    shape: { kind: 'wheeled8', wheeled: true }, camo: 'nato3' },
  { id: 'laser_aa', name: 'HELIOS-M Laser Air Defense', cls: 'laser', nation: 'europe', role: 'Mobile directed-energy air defense', desc: 'Near-future high-energy laser. Keep the beam on target; watch heat and power.', hp: 450, size: 8,
    hitboxes: tankBoxes(8, 2.9, 1.8, 2.2, 2.0, 1.3, -1.2), turretPos: [0, 2.25, -1.2], gunLen: 1.0, maxSpeed: 23, reverse: 8, accel: 4.2, turn: 0.55, traverse: 1.6, elevate: 1.2, minElev: -0.1, maxElev: 1.45,
    crew: 3, ammoSafety: 1, armor: { front: 30, side: 20, rear: 15, top: 12, turretFront: 15, turretSide: 12 }, radar: 6000, smoke: 2,
    weapons: [{ kind: 'laser', name: '50 kW-class HEL', range: 3600, dps: 34, heatRate: 0.2, coolRate: 0.11, drain: 0.12, recharge: 0.06 }, { kind: 'gun', name: '12.7mm RWS', shell: sh('hmg', '12.7mm API', 'bullet', 900, 22, 5, 0, 0.0012, 0xffe0a0), rof: 10, ammo: 600, spread: 0.004 }],
    shape: { kind: 'laser8', wheeled: true }, camo: 'grey' },
];

// ---------------------------------------------------------------- ships
const shipBoxes = (L: number, B: number, H: number, draft: number, sup: number): Hitbox[] => [
  { part: 'bow', c: [0, (H - draft) / 2, L * 0.33], s: [B * 0.8, H + draft, L * 0.34] },
  { part: 'mid', c: [0, (H - draft) / 2, 0], s: [B, H + draft, L * 0.32] },
  { part: 'stern', c: [0, (H - draft) / 2, -L * 0.33], s: [B * 0.9, H + draft, L * 0.34] },
  { part: 'superstructure', c: [0, H + sup / 2, L * 0.05], s: [B * 0.55, sup, L * 0.25] },
];
const tur = (x: number, y: number, z: number, facing: number, arc: number, barrels: number, scale: number): TurretMount => ({ x, y, z, facing, arc, barrels, scale });
/** A mount with firing cut-outs ([from, to, minElev], bearings relative to its facing), from dev/gunsweep.ts. */
const cut = (t: TurretMount, ...cuts: [number, number, number][]): TurretMount => ({ ...t, cuts });

export const SHIPS: VehicleDef[] = [
  { id: 'iowa', name: 'Iowa-class Battleship', cls: 'battleship', nation: 'usa', role: 'Fast battleship', desc: 'Nine 16-inch guns, strong belt armour and good speed for a battleship. Phalanx and Harpoon reflect its 1980s refit.', hp: 26000, size: 270,
    hitboxes: shipBoxes(270, 33, 7.2, 11, 24), maxSpeed: 16.5, reverse: 5, accel: 0.55, turn: 0.032, radar: 12000, crew: 2700, smoke: 0, historic: true,
    armor: { front: 300, side: 310, rear: 300, top: 150, turretFront: 430, turretSide: 250 },
    weapons: [
      { kind: 'battery', name: '16"/50 Mk 7 main battery', gun: { cal: 406, calib: 50, gap: 3.1, tr: 4.6, th: 2.0, house: [3.5, 6.8, -7.8, 3.9] }, shells: nav('16in', '16"', 406, 760, 720, 2600), reload: 18, spread: 0.0055, traverse: 0.07,
        turrets: [tur(0, 12.3, 70, 0, 2.6, 3, 1), tur(0, 16.3, 47, 0, 2.6, 3, 1), tur(0, 9.6, -62, P, 2.46, 3, 1)] },
      { kind: 'battery', name: '5"/38 secondary battery', gun: { cal: 127, calib: 38, gap: 1.85, tr: 1.45, th: 1.35, house: [1.25, 2.4, -3.1, 2.55] }, shells: nav('5in', '5"', 127, 800, 90, 260, true), reload: 3.2, spread: 0.008, traverse: 0.25, secondary: true,
        turrets: [tur(9.5, 14.8, 18, H, 1.4, 2, 0.4), tur(-9.5, 14.8, 18, -H, 1.4, 2, 0.4), tur(10.5, 11.8, 2, H, 1.4, 2, 0.4), tur(-10.5, 11.8, 2, -H, 1.4, 2, 0.4), tur(9.5, 14.8, -14, H, 1.4, 2, 0.4), tur(-9.5, 14.8, -14, -H, 1.4, 2, 0.4)] },
      SHIP_ASHM('RGM-84 Harpoon (1980s refit)', ASHM('rgm84', 'RGM-84 Harpoon'), 16, 4, 20, [0, 12.6, -30]),
      fixedAA('bofors', [[12, 11.8, 30], [-12, 11.8, 30], [12, 11.8, -30], [-12, 11.8, -30], [0, 30, -17.5]]),
    ],
    adSlots: [slotS('p1', 6.6, 23, -9, H, 1.9), slotS('p2', -6.6, 23, -9, -H, 1.9), slotM('f1', 0, 31, 28, 0, 2.3), slotM('a1', 0, 17.8, -38, P, 2.3), slotV('v1', 0, 6.7, -46)],
    adDefault: ['phalanx', 'phalanx', 'phalanx', 'phalanx', 'none'], power: 6, maxLasers: 1,
    adPresets: [{ id: 'historic', sys: ['phalanx', 'phalanx', 'phalanx', 'phalanx', 'none'] }, { id: 'layered', sys: ['searam', 'searam', 'goalkeeper', 'goalkeeper', 'msam'] }, { id: 'energy', sys: ['phalanx', 'phalanx', 'laser', 'goalkeeper', 'none'] }],
    // freeboard: low quarterdeck (about 6 m), main deck rising from abreast turret 2 to a high, flared forecastle
    shape: { kind: 'iowa', L: 270, B: 33, H: 7, draft: 11, sheer: [[0, 6.2], [0.12, 5.9], [0.3, 6.0], [0.45, 6.3], [0.58, 6.9], [0.64, 7.3], [0.68, 7.8], [0.78, 9.3], [0.88, 10.6], [0.96, 11.4], [1, 11.8]] }, camo: 'navygrey' },
  { id: 'yamato', name: 'Yamato-class Battleship', cls: 'battleship', nation: 'japan', role: 'Super battleship', desc: 'The heaviest guns and armour afloat; slow reload and sluggish handling.', hp: 31000, size: 263,
    hitboxes: shipBoxes(263, 38.9, 8.6, 10.4, 26), maxSpeed: 14, reverse: 4, accel: 0.45, turn: 0.028, radar: 10000, crew: 2800, smoke: 0, historic: true,
    armor: { front: 380, side: 410, rear: 380, top: 200, turretFront: 650, turretSide: 250 },
    weapons: [
      { kind: 'battery', name: '46cm Type 94 main battery', gun: { cal: 460, calib: 45, gap: 3.05, tr: 5.0, th: 2.1, house: [4.3, 7.6, -8.6, 4.1] }, shells: nav('46cm', '46cm', 460, 740, 820, 3300), reload: 23, spread: 0.0058, traverse: 0.055,
        turrets: [tur(0, dkS(YAMATO_SHEER, 263, 72) + 2.0, 72, 0, 2.6, 3, 1.12), tur(0, dkS(YAMATO_SHEER, 263, 48) + 7.15, 48, 0, 2.6, 3, 1.12), cut(tur(0, dkS(YAMATO_SHEER, 263, -58) + 3.0, -58, P, 2.6, 3, 1.12), [-2.63, -2.22, 0.19], [2.22, 2.63, 0.19])] },
      { kind: 'battery', name: '15.5cm secondary battery', gun: { cal: 155, calib: 60, gap: 1.65, tr: 1.9, th: 1.45, house: [1.9, 3.8, -5.4, 2.9] }, shells: nav('155', '15.5cm', 155, 840, 140, 420, true), reload: 5.5, spread: 0.007, traverse: 0.2, secondary: true,
        turrets: [tur(0, 20.5, 30, 0, 1.93, 3, 0.5), tur(0, 15.5, -36, P, 2.4, 3, 0.5)] },
      fixedAA('type96', [[13, 13.5, 20], [-13, 13.5, 20], [13, 13.5, -20], [-13, 13.5, -20], [0, 30.5, -14]]),
    ],
    adSlots: [slotS('p1', 10, 24.5, 12, H, 1.9), slotS('p2', -10, 24.5, 12, -H, 1.9), slotM('f1', 0, 25.7, 25, 0, 2.2), slotM('a1', 0, 13.5, -30, P, 2.2), slotV('v1', 0, 8.9, -42)],
    adDefault: ['none', 'none', 'none', 'none', 'none'], power: 6, maxLasers: 1,
    adPresets: [{ id: 'historic', sys: ['none', 'none', 'none', 'none', 'none'] }, { id: 'pointdef', sys: ['phalanx', 'phalanx', 'goalkeeper', 'goalkeeper', 'none'] }, { id: 'layered', sys: ['searam', 'searam', 't1130', 't1130', 'msam'] }],
    shape: { kind: 'yamato', L: 263, B: 38.9, H: 8.6, draft: 10.4, flare: 0.24, bulb: true, sheer: YAMATO_SHEER }, camo: 'ijngrey' },
  { id: 'burke', name: 'Arleigh Burke-class Destroyer', cls: 'destroyer', nation: 'usa', role: 'Guided-missile destroyer', desc: 'Aegis radar, SM-2 air defence, Harpoon anti-ship missiles and torpedoes.', hp: 7800, size: 155,
    hitboxes: shipBoxes(155, 20, 7, 6.3, 16), maxSpeed: 19, reverse: 6, accel: 0.9, turn: 0.055, radar: 14000, crew: 300, smoke: 1,
    armor: { front: 25, side: 25, rear: 25, top: 15, turretFront: 25, turretSide: 15 },
    weapons: [
      { kind: 'battery', name: 'Mk 45 5"/62 gun', gun: { cal: 127, calib: 62, gap: 0, tr: 1.2, th: 1.25, house: [1.45, 2.2, -3.1, 2.3] }, shells: nav('mk45', '5"', 127, 820, 70, 320, true), reload: 1.6, spread: 0.0045, traverse: 0.5, turrets: [cut(tur(0, 9, 52, 0, 2.5, 1, 0.42), [-0.92, 0.92, 0.03])] },
      SHIP_SAM('SM-2 Block IIIC', SAM('sm2', 'SM-2', 9500), 24, 8, 12, [0, 8, 40]),
      SHIP_ASHM('RGM-84 Harpoon', ASHM('rgm84', 'RGM-84 Harpoon'), 8, 4, 20, [0, 9, -22]),
      TORP('Mk 32 torpedo tubes', LIGHT_TORP, 6, 1, 14, 7, 8, -14),
    ],
    adSlots: [slotM('f1', 0, 16, 30, 0, 2.4), slotM('a1', 0, 16, -45, P, 2.4), slotV('v1', 0, 7.6, 43), slotV('v2', 0, 7.6, -37)],
    adDefault: ['phalanx', 'phalanx', 'msam', 'none'], power: 5, maxLasers: 1,
    adPresets: [{ id: 'standard', sys: ['phalanx', 'phalanx', 'msam', 'none'] }, { id: 'layered', sys: ['searam', 'phalanx', 'msam', 'msam'] }, { id: 'energy', sys: ['laser', 'phalanx', 'msam', 'none'] }],
    shape: { kind: 'burke', L: 155, B: 20, H: 7, draft: 6.3 }, camo: 'navygrey' },
  { id: 'type055', name: 'Type 055 Destroyer', cls: 'destroyer', nation: 'china', role: 'Large guided-missile destroyer', desc: 'Huge VLS magazine with HHQ-9 and supersonic YJ-18 missiles.', hp: 9500, size: 180,
    hitboxes: shipBoxes(180, 22, 8, 6.6, 20), maxSpeed: 18, reverse: 6, accel: 0.8, turn: 0.05, radar: 15000, crew: 300, smoke: 1,
    armor: { front: 25, side: 25, rear: 25, top: 15, turretFront: 25, turretSide: 15 },
    weapons: [
      { kind: 'battery', name: 'H/PJ-38 130mm gun', gun: { cal: 130, calib: 70, gap: 0, tr: 1.3, th: 1.35, house: [1.8, 2.6, -3.4, 2.6] }, shells: nav('130', '130mm', 130, 840, 75, 330, true), reload: 1.8, spread: 0.0045, traverse: 0.5, turrets: [cut(tur(0, 10, 62, 0, 2.5, 1, 0.45), [-0.92, 0.92, 0.015])] },
      SHIP_SAM('HHQ-9B', SAM('hhq9', 'HHQ-9B', 10000), 28, 8, 12, [0, 8.5, 52]),
      SHIP_ASHM('YJ-18A', ASHM_SHIP('fastAShM', 'yj18', 'YJ-18A', { speed: 360 }), 12, 4, 20, [0, 8.5, -50], true),
      TORP('324mm torpedo tubes', LIGHT_TORP, 6, 1, 14, 8, 8.5, -24),
    ],
    adSlots: [slotM('f1', 0, 18, 34, 0, 2.4), slotS('a1', 0, 17, -57, P, 2.4), slotV('v1', 0, 8.6, 54.5), slotM('m1', 0, 19, -36, P, 2.2)],
    adDefault: ['t1130', 'searam', 'msam', 'none'], power: 5.5, maxLasers: 1,
    adPresets: [{ id: 'standard', sys: ['t1130', 'searam', 'msam', 'none'] }, { id: 'guns', sys: ['t1130', 'phalanx', 'msam', 't1130'] }, { id: 'energy', sys: ['t1130', 'searam', 'none', 'laser'] }],
    shape: { kind: 'type055', L: 180, B: 22, H: 8, draft: 6.6 }, camo: 'plangrey' },
  { id: 'type45', name: 'Type 45 Destroyer', cls: 'destroyer', nation: 'uk', role: 'Air-defence destroyer', desc: 'Sampson radar and Aster 30 give the best area air defence; weaker anti-ship punch.', hp: 7200, size: 152,
    hitboxes: shipBoxes(152, 21, 7, 5.7, 18), maxSpeed: 19.5, reverse: 6, accel: 0.95, turn: 0.056, radar: 16000, crew: 190, smoke: 1,
    armor: { front: 25, side: 25, rear: 25, top: 15, turretFront: 25, turretSide: 15 },
    weapons: [
      { kind: 'battery', name: '4.5" Mk 8 Mod 1', gun: { cal: 114, calib: 55, gap: 0, tr: 1.2, th: 1.3, house: [1.6, 2.4, -3.0, 2.4] }, shells: nav('45in', '4.5"', 114, 800, 60, 280, true), reload: 2.4, spread: 0.0045, traverse: 0.45, turrets: [cut(tur(0, 9, 50, 0, 2.5, 1, 0.4), [-0.18, 0.18, -0.1])] },
      SHIP_SAM('Aster 30', { ...SAM('aster30', 'Aster 30', 11000, 1000), turn: 0.7, cmResist: 0.65 }, 32, 8, 10, [0, 8, 40]),
      SHIP_ASHM('RGM-84 Harpoon', ASHM('rgm84', 'RGM-84 Harpoon'), 6, 3, 22, [0, 9, -18]),
    ],
    adSlots: [slotS('p1', 6, 15, -10, H, 1.8), slotS('p2', -6, 15, -10, -H, 1.8), slotV('v1', 0, 7.6, 43), slotM('f1', 0, 15.5, 30, 0, 2.0)],
    adDefault: ['phalanx', 'phalanx', 'msam', 'none'], power: 5, maxLasers: 1,
    adPresets: [{ id: 'standard', sys: ['phalanx', 'phalanx', 'msam', 'none'] }, { id: 'energy', sys: ['phalanx', 'phalanx', 'msam', 'laser'] }, { id: 'missiles', sys: ['searam', 'searam', 'msam', 'goalkeeper'] }],
    shape: { kind: 'type45', L: 152, B: 21, H: 7, draft: 5.7 }, camo: 'navygrey' },
  // ---- WWII battleships (historical fits; modern air defence from the editor is a fictional modernisation)
  { id: 'bismarck', name: 'Bismarck-class Battleship', cls: 'battleship', nation: 'germany', role: 'Battleship', desc: 'Eight 38 cm guns in four twin turrets, a very stable hull and dense secondary and flak batteries. Steady gun platform, average agility.', hp: 27000, size: 251,
    hitboxes: shipBoxes(251, 36, 5.9, 9.3, 22), maxSpeed: 15.5, reverse: 5, accel: 0.5, turn: 0.031, radar: 10000, crew: 2200, smoke: 1, historic: true,
    armor: { front: 300, side: 320, rear: 300, top: 120, turretFront: 360, turretSide: 220 },
    weapons: [
      { kind: 'battery', name: '38 cm SK C/34 main battery', gun: { cal: 380, calib: 52, gap: 3.6, tr: 4.2, th: 1.9, house: [3.5, 6.0, -7.5, 3.6] }, shells: nav('38cm', '38 cm', 380, 820, 640, 2300), reload: 16, spread: 0.0052, traverse: 0.075,
        turrets: [tur(0, dkS(BISMARCK_SHEER, 251, 82) + 2.4, 82, 0, 2.6, 2, 0.95), tur(0, dkS(BISMARCK_SHEER, 251, 62) + 6.4, 62, 0, 2.6, 2, 0.95), tur(0, dkS(BISMARCK_SHEER, 251, -58) + 6.4, -58, P, 2.6, 2, 0.95), tur(0, dkS(BISMARCK_SHEER, 251, -78) + 2.4, -78, P, 2.6, 2, 0.95)] },
      { kind: 'battery', name: '15 cm SK C/28 secondary battery', gun: { cal: 150, calib: 55, gap: 2.0, tr: 1.7, th: 1.45, house: [1.65, 3.2, -4.0, 2.8] }, shells: nav('15cmG', '15 cm', 150, 875, 130, 400, true), reload: 5, spread: 0.007, traverse: 0.2, secondary: true,
        turrets: [tur(12.5, 9.7, 26, H, 1.5, 2, 0.48), tur(-12.5, 9.7, 26, -H, 1.5, 2, 0.48), tur(13, 9.7, 4, H, 1.5, 2, 0.48), tur(-13, 9.7, 4, -H, 1.5, 2, 0.48), tur(12.5, 9.7, -26, H, 1.5, 2, 0.48), tur(-12.5, 9.7, -26, -H, 1.5, 2, 0.48)] },
      fixedAA('flak37', [[11, 13.2, 14], [-11, 13.2, 14], [11, 13.2, -12], [-11, 13.2, -12], [7, 18.2, -2], [-7, 18.2, -2]]),
    ],
    adSlots: [slotS('p1', 9, 20.2, 18, H, 1.9), slotS('p2', -9, 20.2, 18, -H, 1.9), slotM('f1', 0, 23.4, 35.3, 0, 2.2), slotM('a1', 0, 18.2, -37, P, 2.3), slotV('v1', 0, 6.7, -44)],
    adDefault: ['none', 'none', 'none', 'none', 'none'], power: 6, maxLasers: 1,
    adPresets: [{ id: 'historic', sys: ['none', 'none', 'none', 'none', 'none'] }, { id: 'pointdef', sys: ['phalanx', 'phalanx', 'goalkeeper', 'goalkeeper', 'none'] }, { id: 'layered', sys: ['searam', 'searam', 'goalkeeper', 'goalkeeper', 'msam'] }, { id: 'energy', sys: ['phalanx', 'phalanx', 'laser', 'goalkeeper', 'none'] }],
    shape: { kind: 'bismarck', L: 251, B: 36, H: 5.7, draft: 9.3, sheer: BISMARCK_SHEER }, camo: 'baltic' },
  { id: 'richelieu', name: 'Richelieu-class Battleship', cls: 'battleship', nation: 'france', role: 'Fast battleship', desc: 'Both quadruple 380 mm turrets face forward: a crushing bow-on broadside but a blind arc astern. Fast, with aft 152 mm triples covering the stern.', hp: 25000, size: 248,
    hitboxes: shipBoxes(248, 33, 9.5, 9.6, 22), maxSpeed: 16.2, reverse: 5, accel: 0.55, turn: 0.033, radar: 10000, crew: 1700, smoke: 1, historic: true,
    armor: { front: 280, side: 330, rear: 260, top: 170, turretFront: 430, turretSide: 240 },
    weapons: [
      { kind: 'battery', name: '380 mm/45 Mle 1935 main battery', gun: { cal: 380, calib: 45, gap: 1.95, pair: 4.9, tr: 4.4, th: 1.9, house: [3.0, 6.4, -7.4, 3.7] }, shells: nav('380F', '380 mm', 380, 830, 650, 2250), reload: 17, spread: 0.0062, traverse: 0.07,
        turrets: [tur(0, dkS(RICHELIEU_SHEER, 248, 66) + 2.6, 66, 0, 2.25, 4, 0.92), cut(tur(0, dkS(RICHELIEU_SHEER, 248, 44) + 6.8, 44, 0, 2.25, 4, 0.92), [-0.66, 0.66, -0.02])] },
      { kind: 'battery', name: '152 mm/55 Mle 1930 secondary battery', gun: { cal: 152, calib: 55, gap: 1.6, tr: 1.8, th: 1.4, house: [1.9, 3.6, -4.8, 2.9] }, shells: nav('152F', '152 mm', 152, 870, 130, 400, true), reload: 5.5, spread: 0.007, traverse: 0.22, secondary: true,
        turrets: [tur(0, dkS(RICHELIEU_SHEER, 248, -66) + 2.0, -66, P, 2.5, 3, 0.55), tur(9, dkS(RICHELIEU_SHEER, 248, -50) + 5.0, -50, P - 0.75, 2.0, 3, 0.55), tur(-9, dkS(RICHELIEU_SHEER, 248, -50) + 5.0, -50, -P + 0.75, 2.0, 3, 0.55)] },
      fixedAA('aa37fr', [[11, 15, 16], [-11, 15, 16], [11, 15, -18], [-11, 15, -18], [0, 24, -30]]),
    ],
    adSlots: [slotS('p1', 9, 23, 6, H, 1.9), slotS('p2', -9, 23, 6, -H, 1.9), slotM('f1', 0, 32, 24, 0, 2.2), slotM('a1', 0, 21, -39, P, 2.3), slotV('v1', 0, 7.8, -78)],
    adDefault: ['none', 'none', 'none', 'none', 'none'], power: 6, maxLasers: 1,
    adPresets: [{ id: 'historic', sys: ['none', 'none', 'none', 'none', 'none'] }, { id: 'pointdef', sys: ['searam', 'searam', 'goalkeeper', 'goalkeeper', 'none'] }, { id: 'layered', sys: ['phalanx', 'phalanx', 'searam', 'goalkeeper', 'msam'] }, { id: 'energy', sys: ['phalanx', 'phalanx', 'goalkeeper', 'laser', 'none'] }],
    shape: { kind: 'richelieu', L: 248, B: 33, H: 9.5, draft: 9.6, sheer: RICHELIEU_SHEER }, camo: 'frgrey' },
  { id: 'kgv', name: 'King George V-class Battleship', cls: 'battleship', nation: 'uk', role: 'Armoured battleship', desc: 'Ten 14-inch guns in two quadruple and one twin turret behind the thickest belt of the fleet. Slow but very hard to sink; dual-purpose 5.25-inch secondaries.', hp: 28000, size: 227,
    hitboxes: shipBoxes(227, 31.4, 9, 9.9, 20), maxSpeed: 14.6, reverse: 4.5, accel: 0.48, turn: 0.03, radar: 11000, crew: 1600, smoke: 1, historic: true,
    armor: { front: 320, side: 375, rear: 300, top: 150, turretFront: 324, turretSide: 225 },
    weapons: [
      { kind: 'battery', name: '14"/45 Mk VII main battery', gun: { cal: 356, calib: 45, gap: 2.35, tr: 4.0, th: 1.85, house: [3.1, 6.2, -7.4, 3.6] }, shells: nav('14in', '14"', 356, 757, 600, 2150), reload: 17.5, spread: 0.0056, traverse: 0.065,
        turrets: [tur(0, dk(227, 9, 1.5, 64) + 2.4, 64, 0, 2.6, 4, 0.9), cut(tur(0, dk(227, 9, 1.5, 45) + 6.2, 45, 0, 2.6, 2, 0.9), [-2.63, -2.48, 0.13], [-0.36, 0.36, -0.025], [2.48, 2.63, 0.13]), tur(0, dk(227, 9, 1.5, -60) + 2.4, -60, P, 2.6, 4, 0.9)] },
      { kind: 'battery', name: '5.25"/50 dual-purpose battery', gun: { cal: 133, calib: 50, gap: 1.85, tr: 1.55, th: 1.4, house: [1.35, 2.6, -3.4, 2.7] }, shells: nav('525in', '5.25"', 133, 810, 95, 280, true), reload: 3.6, spread: 0.0075, traverse: 0.28, secondary: true,
        turrets: [tur(11, 13, 26, H, 1.5, 2, 0.4), tur(-11, 13, 26, -H, 1.5, 2, 0.4), tur(11.5, 13, 16, H, 1.5, 2, 0.4), tur(-11.5, 13, 16, -H, 1.5, 2, 0.4), tur(11.5, 13, -18, H, 1.5, 2, 0.4), tur(-11.5, 13, -18, -H, 1.5, 2, 0.4), tur(11, 13, -28, H, 1.5, 2, 0.4), tur(-11, 13, -28, -H, 1.5, 2, 0.4)] },
      fixedAA('pompom', [[6, 21, 8], [-6, 21, 8], [6, 19, -24], [-6, 19, -24]]),
    ],
    adSlots: [slotS('p1', 8, 22, -4, H, 1.9), slotS('p2', -8, 22, -4, -H, 1.9), slotM('f1', 0, 30, 28, 0, 2.2), slotM('a1', 0, 20, -38, P, 2.3), slotV('v1', 0, 9.9, -76)],
    adDefault: ['none', 'none', 'none', 'none', 'none'], power: 5.5, maxLasers: 1,
    adPresets: [{ id: 'historic', sys: ['none', 'none', 'none', 'none', 'none'] }, { id: 'pointdef', sys: ['phalanx', 'phalanx', 'goalkeeper', 'goalkeeper', 'none'] }, { id: 'layered', sys: ['searam', 'phalanx', 'goalkeeper', 'searam', 'msam'] }],
    // rounded cruiser stern: Vanguard was "the only British battleship built with a transom stern" (en.wikipedia.org, "HMS Vanguard (23)")
    shape: { kind: 'kgv', L: 227, B: 31.4, H: 9, draft: 9.9, bowSheer: 1.5, transom: 0.1, cruiserStern: true }, camo: 'rngrey' },
  { id: 'sodak', name: 'South Dakota-class Battleship', cls: 'battleship', nation: 'usa', role: 'Compact battleship', desc: 'Nine 16-inch guns on a short, tightly armoured hull. Turns sharply for a battleship but is slower than the Iowa.', hp: 24500, size: 207,
    hitboxes: shipBoxes(207, 33, 9, 10.7, 22), maxSpeed: 14, reverse: 4.5, accel: 0.55, turn: 0.04, radar: 11000, crew: 2300, smoke: 0, historic: true,
    armor: { front: 290, side: 310, rear: 290, top: 150, turretFront: 457, turretSide: 240 },
    weapons: [
      { kind: 'battery', name: '16"/45 Mk 6 main battery', gun: { cal: 406, calib: 45, gap: 2.85, tr: 4.3, th: 2.0, house: [3.4, 6.4, -7.4, 3.8] }, shells: nav('16in45', '16"', 406, 701, 680, 2550), reload: 19, spread: 0.006, traverse: 0.068,
        turrets: [tur(0, dk(207, 9, 4, 54) + 2.6, 54, 0, 2.6, 3, 0.95), tur(0, dk(207, 9, 4, 35) + 6.6, 35, 0, 2.31, 3, 0.95), tur(0, dk(207, 9, 4, -52) + 2.6, -52, P, 2.6, 3, 0.95)] },
      { kind: 'battery', name: '5"/38 secondary battery', gun: { cal: 127, calib: 38, gap: 1.85, tr: 1.45, th: 1.35, house: [1.25, 2.4, -3.1, 2.55] }, shells: nav('5in', '5"', 127, 800, 90, 260, true), reload: 3.2, spread: 0.008, traverse: 0.25, secondary: true,
        turrets: [tur(10, 15, 18, H, 1.4, 2, 0.4), tur(-10, 15, 18, -H, 1.4, 2, 0.4), tur(10.5, 15, 6, H, 1.4, 2, 0.4), tur(-10.5, 15, 6, -H, 1.4, 2, 0.4), tur(10.5, 15, -6, H, 1.4, 2, 0.4), tur(-10.5, 15, -6, -H, 1.4, 2, 0.4), tur(10, 15, -18, H, 1.4, 2, 0.4), tur(-10, 15, -18, -H, 1.4, 2, 0.4)] },
      fixedAA('bofors', [[11, 14, 28], [-11, 14, 28], [11, 14, -28], [-11, 14, -28], [0, 26, -10]]),
    ],
    adSlots: [slotS('p1', 8, 23, 0, H, 1.9), slotS('p2', -8, 23, 0, -H, 1.9), slotM('f1', 0, 29, 22, 0, 2.2), slotM('a1', 0, 19, -30, P, 2.3), slotV('v1', 0, 10, -72)],
    adDefault: ['none', 'none', 'none', 'none', 'none'], power: 5.5, maxLasers: 1,
    adPresets: [{ id: 'historic', sys: ['none', 'none', 'none', 'none', 'none'] }, { id: 'pointdef', sys: ['phalanx', 'phalanx', 'phalanx', 'phalanx', 'none'] }, { id: 'layered', sys: ['searam', 'searam', 'goalkeeper', 'goalkeeper', 'msam'] }, { id: 'energy', sys: ['phalanx', 'phalanx', 'laser', 'goalkeeper', 'none'] }],
    // "The hull featured a bulbous bow" (en.wikipedia.org, "South Dakota-class battleship (1939)")
    shape: { kind: 'sodak', L: 207, B: 33, H: 9, draft: 10.7, bulb: true }, camo: 'ms21' },
  // ---- late and unbuilt battleships
  { id: 'vanguard', name: 'HMS Vanguard', cls: 'battleship', nation: 'uk', role: 'Fast battleship', desc: 'The last battleship launched: eight 15-inch guns in four twin turrets on a dry, fast hull with a high flared bow. Steady in a seaway, with a dense late-war Bofors fit.', hp: 27500, size: 248,
    hitboxes: shipBoxes(248, 32.9, 9.5, 10.9, 20), maxSpeed: 15.4, reverse: 5, accel: 0.52, turn: 0.031, radar: 11500, crew: 1900, smoke: 1, historic: true,
    armor: { front: 300, side: 356, rear: 300, top: 150, turretFront: 330, turretSide: 230 },
    weapons: [
      { kind: 'battery', name: '15"/42 Mk I main battery', gun: { cal: 381, calib: 42, gap: 2.6, tr: 3.8, th: 1.8, house: [3.45, 5.6, -6.8, 3.4] }, shells: nav('15in', '15"', 381, 752, 610, 2250), reload: 17, spread: 0.0053, traverse: 0.07,
        turrets: [tur(0, dk(248, 9.5, 6, 66) + 2.4, 66, 0, 2.6, 2, 0.95), cut(tur(0, dk(248, 9.5, 6, 47) + 6.2, 47, 0, 2.6, 2, 0.95), [-2.63, -2.53, 0.015], [-0.27, 0.27, -0.02], [2.53, 2.63, 0.015]), tur(0, dk(248, 9.5, 6, -50) + 6.2, -50, P, 2.6, 2, 0.95), tur(0, dk(248, 9.5, 6, -69) + 2.4, -69, P, 2.6, 2, 0.95)] },
      { kind: 'battery', name: '5.25"/50 dual-purpose battery', gun: { cal: 133, calib: 50, gap: 1.85, tr: 1.55, th: 1.4, house: [1.35, 2.6, -3.4, 2.7] }, shells: nav('525in', '5.25"', 133, 810, 95, 280, true), reload: 3.6, spread: 0.0075, traverse: 0.28, secondary: true,
        turrets: [tur(11, 13.2, 28, H, 1.5, 2, 0.4), tur(-11, 13.2, 28, -H, 1.5, 2, 0.4), tur(11.5, 13.2, 18, H, 1.5, 2, 0.4), tur(-11.5, 13.2, 18, -H, 1.5, 2, 0.4), tur(11.5, 13.2, -18, H, 1.5, 2, 0.4), tur(-11.5, 13.2, -18, -H, 1.5, 2, 0.4), tur(11, 13.2, -28, H, 1.5, 2, 0.4), tur(-11, 13.2, -28, -H, 1.5, 2, 0.4)] },
      fixedAA('bofors', [[7, 20.4, 6], [-7, 20.4, 6], [6.5, 19.4, -24], [-6.5, 19.4, -24]]),
    ],
    adSlots: [slotS('p1', 8, 22.4, -6, H, 1.9), slotS('p2', -8, 22.4, -6, -H, 1.9), slotM('f1', 0, 31, 28.4, 0, 2.2), slotM('a1', 0, 20.4, -38, P, 2.3), slotV('v1', 0, 10.1, -86)],
    adDefault: ['none', 'none', 'none', 'none', 'none'], power: 5.5, maxLasers: 1,
    adPresets: [{ id: 'historic', sys: ['none', 'none', 'none', 'none', 'none'] }, { id: 'pointdef', sys: ['phalanx', 'phalanx', 'goalkeeper', 'goalkeeper', 'none'] }, { id: 'layered', sys: ['searam', 'searam', 'goalkeeper', 'goalkeeper', 'msam'] }],
    shape: { kind: 'vanguard', L: 248, B: 32.9, H: 9.5, draft: 10.9, bowSheer: 6, flare: 0.24, bowFine: 1.4 }, camo: 'rngrey' },
  { id: 'littorio', name: 'Littorio-class Battleship', cls: 'battleship', nation: 'italy', role: 'Fast battleship', desc: 'Nine very high-velocity 381 mm guns with flat trajectories and deep penetration, but a wide salvo spread. Fast, with the Pugliese underwater protection and 152 mm triples at the corners of the superstructure.', hp: 25500, size: 238,
    hitboxes: shipBoxes(238, 32.8, 9.5, 9.6, 21), maxSpeed: 15.6, reverse: 5, accel: 0.56, turn: 0.033, radar: 10000, crew: 1900, smoke: 1, historic: true,
    armor: { front: 280, side: 350, rear: 260, top: 162, turretFront: 380, turretSide: 200 },
    weapons: [
      { kind: 'battery', name: '381 mm/50 Model 1934 main battery', gun: { cal: 381, calib: 50, gap: 2.4, tr: 4.3, th: 1.9, house: [3.2, 6.2, -7.8, 3.7] }, shells: nav('381I', '381 mm', 381, 870, 700, 2300), reload: 18, spread: 0.0068, traverse: 0.07,
        turrets: [tur(0, dk(238, 9.5, 4, 62) + 2.6, 62, 0, 2.6, 3, 0.95), cut(tur(0, dk(238, 9.5, 4, 42) + 6.8, 42, 0, 2.3, 3, 0.95), [-0.63, -0.26, -0.03], [0.26, 0.63, -0.03]), tur(0, dk(238, 9.5, 4, -58) + 6.2, -58, P, 2.6, 3, 0.95)] },
      { kind: 'battery', name: '152 mm/55 Model 1934 secondary battery', gun: { cal: 152, calib: 55, gap: 1.5, tr: 1.8, th: 1.4, house: [1.9, 3.6, -4.8, 2.9] }, shells: nav('152I', '152 mm', 152, 910, 135, 400, true), reload: 5.5, spread: 0.007, traverse: 0.22, secondary: true,
        turrets: [cut(tur(10.5, 14.4, 24, H - 0.55, 1.7, 3, 0.55), [-1.73, -1.45, 0.63]), cut(tur(-10.5, 14.4, 24, -H + 0.55, 1.7, 3, 0.55), [1.45, 1.73, 0.63]), cut(tur(10.5, 14.4, -26, H + 0.55, 1.7, 3, 0.55), [1.32, 1.73, 0.63]), cut(tur(-10.5, 14.4, -26, -H - 0.55, 1.7, 3, 0.55), [-1.73, -1.32, 0.63])] },
      fixedAA('breda', [[12, 14.6, 10], [-12, 14.6, 10], [12, 14.6, -8], [-12, 14.6, -8], [0, 23.4, -34]]),
    ],
    adSlots: [slotS('p1', 7.5, 23, 0, H, 1.9), slotS('p2', -7.5, 23, 0, -H, 1.9), slotM('f1', 0, 32.4, 24, 0, 2.2), slotM('a1', 0, 20, -40, P, 2.3), slotV('v1', 0, 10.1, -80)],
    adDefault: ['none', 'none', 'none', 'none', 'none'], power: 5.5, maxLasers: 1,
    adPresets: [{ id: 'historic', sys: ['none', 'none', 'none', 'none', 'none'] }, { id: 'pointdef', sys: ['phalanx', 'phalanx', 'goalkeeper', 'goalkeeper', 'none'] }, { id: 'layered', sys: ['searam', 'searam', 'goalkeeper', 'goalkeeper', 'msam'] }],
    // "As built, the ships were fitted with bulbous bows" (en.wikipedia.org, "Littorio-class battleship"; later modified)
    shape: { kind: 'littorio', L: 238, B: 32.8, H: 9.5, draft: 9.6, bowFine: 1.6, bulb: true }, camo: 'itgrey' },
  { id: 'montana', name: 'Montana-class Battleship', cls: 'battleship', nation: 'usa', role: 'Super battleship', unbuilt: true, desc: 'Unbuilt design, cancelled in 1943. Twelve 16-inch guns in four triple turrets and twenty 5-inch/54 guns on the largest American battleship hull. Very tough and heavily armed, but slow and ponderous.', hp: 31000, size: 281,
    hitboxes: shipBoxes(281, 36.9, 10, 11.3, 24), maxSpeed: 14, reverse: 4.5, accel: 0.44, turn: 0.027, radar: 12000, crew: 2350, smoke: 0, historic: true,
    armor: { front: 330, side: 410, rear: 330, top: 180, turretFront: 457, turretSide: 250 },
    weapons: [
      { kind: 'battery', name: '16"/50 Mk 7 main battery', gun: { cal: 406, calib: 50, gap: 3.1, tr: 4.6, th: 2.0, house: [3.5, 6.8, -7.8, 3.9] }, shells: nav('16in', '16"', 406, 760, 720, 2600), reload: 18.5, spread: 0.0055, traverse: 0.065,
        turrets: [tur(0, dk(281, 10, 4, 88) + 2.6, 88, 0, 2.6, 3, 1), tur(0, dk(281, 10, 4, 66) + 6.6, 66, 0, 2.6, 3, 1), tur(0, dk(281, 10, 4, -58) + 6.6, -58, P, 2.6, 3, 1), tur(0, dk(281, 10, 4, -80) + 2.6, -80, P, 2.6, 3, 1)] },
      { kind: 'battery', name: '5"/54 Mk 16 secondary battery', gun: { cal: 127, calib: 54, gap: 1.9, tr: 1.6, th: 1.4, house: [1.4, 2.8, -3.6, 2.8] }, shells: nav('5in54', '5"', 127, 808, 95, 275, true), reload: 3.4, spread: 0.0075, traverse: 0.25, secondary: true,
        turrets: [tur(10, 18.6, 32, H, 1.4, 2, 0.4), tur(-10, 18.6, 32, -H, 1.4, 2, 0.4), tur(12.5, 15.2, 20, H, 1.4, 2, 0.4), tur(-12.5, 15.2, 20, -H, 1.4, 2, 0.4), tur(13, 15.2, 4, H, 1.4, 2, 0.4), tur(-13, 15.2, 4, -H, 1.4, 2, 0.4),
          tur(12.5, 15.2, -12, H, 1.4, 2, 0.4), tur(-12.5, 15.2, -12, -H, 1.4, 2, 0.4), tur(10, 18.6, -24, H, 1.4, 2, 0.4), tur(-10, 18.6, -24, -H, 1.4, 2, 0.4)] },
      fixedAA('bofors', [[14, 15.8, 44], [-14, 15.8, 44], [14, 15.8, -36], [-14, 15.8, -36], [0, 30, -20]]),
    ],
    adSlots: [slotS('p1', 7.5, 26, -2, H, 1.9), slotS('p2', -7.5, 26, -2, -H, 1.9), slotM('f1', 0, 31.4, 38, 0, 2.3), slotM('a1', 0, 21.6, -38, P, 2.3), slotV('v1', 0, 10.6, -98)],
    adDefault: ['none', 'none', 'none', 'none', 'none'], power: 6.5, maxLasers: 1,
    adPresets: [{ id: 'historic', sys: ['none', 'none', 'none', 'none', 'none'] }, { id: 'pointdef', sys: ['phalanx', 'phalanx', 'phalanx', 'phalanx', 'none'] }, { id: 'layered', sys: ['searam', 'searam', 'goalkeeper', 'goalkeeper', 'msam'] }, { id: 'energy', sys: ['phalanx', 'phalanx', 'laser', 'goalkeeper', 'none'] }],
    shape: { kind: 'montana', L: 281, B: 36.9, H: 10, draft: 11.3 }, camo: 'navygrey' },
  { id: 'h39', name: 'H-39 Battleship', cls: 'battleship', nation: 'germany', role: 'Super battleship', unbuilt: true, desc: 'Unbuilt design, laid down in 1939 and cancelled. Eight 40.6 cm guns on an enlarged Bismarck layout with long-range diesels. Accurate and stable, with a thinner deck than its size suggests.', hp: 29500, size: 277,
    hitboxes: shipBoxes(277, 37, 10, 10.2, 24), maxSpeed: 15, reverse: 5, accel: 0.48, turn: 0.029, radar: 10500, crew: 2600, smoke: 1, historic: true,
    armor: { front: 300, side: 300, rear: 300, top: 120, turretFront: 385, turretSide: 220 },
    weapons: [
      { kind: 'battery', name: '40.6 cm SK C/34 main battery', gun: { cal: 406, calib: 52, gap: 3.8, tr: 4.5, th: 2.0, house: [3.7, 6.4, -8.0, 3.8] }, shells: nav('406G', '40.6 cm', 406, 810, 720, 2600), reload: 18, spread: 0.0051, traverse: 0.07,
        turrets: [cut(tur(0, dk(277, 10, 4.5, 90) + 2.4, 90, 0, 2.6, 2, 1), [-0.22, 0.22, -0.015]), cut(tur(0, dk(277, 10, 4.5, 69) + 6.4, 69, 0, 2.6, 2, 1), [-0.27, 0.27, -0.03]), tur(0, dk(277, 10, 4.5, -62) + 6.4, -62, P, 2.6, 2, 1), tur(0, dk(277, 10, 4.5, -83) + 2.4, -83, P, 2.6, 2, 1)] },
      { kind: 'battery', name: '15 cm SK C/28 secondary battery', gun: { cal: 150, calib: 55, gap: 2.0, tr: 1.7, th: 1.45, house: [1.65, 3.2, -4.0, 2.8] }, shells: nav('15cmG', '15 cm', 150, 875, 130, 400, true), reload: 5, spread: 0.007, traverse: 0.2, secondary: true,
        turrets: [tur(13, 14, 30, H, 1.5, 2, 0.48), tur(-13, 14, 30, -H, 1.5, 2, 0.48), tur(13.5, 14, 6, H, 1.5, 2, 0.48), tur(-13.5, 14, 6, -H, 1.5, 2, 0.48), tur(13, 14, -28, H, 1.5, 2, 0.48), tur(-13, 14, -28, -H, 1.5, 2, 0.48)] },
      fixedAA('flak37', [[11.5, 18.2, 18], [-11.5, 18.2, 18], [11.5, 18.2, -16], [-11.5, 18.2, -16], [7, 23.2, -4], [-7, 23.2, -4]]),
    ],
    adSlots: [slotS('p1', 9, 25, 24, H, 1.9), slotS('p2', -9, 25, 24, -H, 1.9), slotM('f1', 0, 28.6, 40, 0, 2.2), slotM('a1', 0, 23.2, -40, P, 2.3), slotV('v1', 0, 14, -47)],
    adDefault: ['none', 'none', 'none', 'none', 'none'], power: 6, maxLasers: 1,
    adPresets: [{ id: 'historic', sys: ['none', 'none', 'none', 'none', 'none'] }, { id: 'pointdef', sys: ['phalanx', 'phalanx', 'goalkeeper', 'goalkeeper', 'none'] }, { id: 'layered', sys: ['searam', 'searam', 'goalkeeper', 'goalkeeper', 'msam'] }, { id: 'energy', sys: ['phalanx', 'phalanx', 'laser', 'goalkeeper', 'none'] }],
    shape: { kind: 'h39', L: 277, B: 37, H: 10, draft: 10.2, bowSheer: 4.5 }, camo: 'baltic' },
  // ---- modern surface combatants
  { id: 'kirov', name: 'Kirov-class Battlecruiser', cls: 'cruiser', nation: 'russia', role: 'Nuclear missile battlecruiser', desc: 'Twenty heavy supersonic anti-ship missiles, forty-eight long-range SAMs and a twin 130 mm gun. Huge, fast and well defended, but a large target.', hp: 15500, size: 252,
    hitboxes: shipBoxes(252, 28.5, 10, 9.1, 24), maxSpeed: 16, reverse: 5.5, accel: 0.7, turn: 0.04, radar: 16000, crew: 710, smoke: 1,
    armor: { front: 76, side: 100, rear: 76, top: 50, turretFront: 40, turretSide: 25 },
    weapons: [
      { kind: 'battery', name: 'AK-130 twin 130 mm gun', gun: { cal: 130, calib: 70, gap: 1.0, tr: 1.6, th: 1.5, house: [2.1, 3.0, -3.6, 2.9] }, shells: nav('ak130', '130 mm', 130, 850, 80, 340, true), reload: 1.5, spread: 0.0045, traverse: 0.45, turrets: [tur(0, dk(252, 10, 3, -96) + 1.2, -96, P, 2.6, 2, 0.48)] },
      SHIP_ASHM('P-700 Granit', ASHM_SHIP('heavyAShM', 'p700', 'P-700 Granit', { speed: 560, dmg: 2300, radius: 22, range: 12000, cmResist: 0.75, size: 2.6, aids: { sprint: 1.15, weave: 14, ecm: 0.15, hard: 1 } }), 20, 10, 24, [0, 10.6, 42], true),
      SHIP_SAM('S-300F Fort', SAM('s300f', 'S-300F Fort', 11500, 950), 48, 8, 12, [0, 11, 66]),
      TORP('533 mm torpedo tubes', HEAVY_TORP('t53', 'Type 53-style torpedo'), 10, 1, 18, 10, 10.4, -60),
    ],
    adSlots: [slotM('f1', 7, 21, 24, 0.5, 2.3), slotM('f2', -7, 21, 24, -0.5, 2.3), slotM('a1', 8, 18, -48, P - 0.5, 2.3), slotM('a2', -8, 18, -48, -P + 0.5, 2.3), slotV('v1', 0, 10.6, 86), slotV('v2', 0, 10.6, -72)],
    adDefault: ['t1130', 't1130', 't1130', 't1130', 'msam', 'msam'], power: 7, maxLasers: 1,
    adPresets: [{ id: 'standard', sys: ['t1130', 't1130', 't1130', 't1130', 'msam', 'msam'] }, { id: 'missiles', sys: ['searam', 'searam', 'searam', 'searam', 'msam', 'msam'] }, { id: 'energy', sys: ['t1130', 't1130', 'laser', 'goalkeeper', 'msam', 'none'] }],
    shape: { kind: 'kirov', L: 252, B: 28.5, H: 10, draft: 9.1 }, camo: 'rusgrey' },
  { id: 'atago', name: 'Atago-class Destroyer', cls: 'destroyer', nation: 'japan', role: 'Aegis destroyer', desc: 'Large Aegis destroyer with 96 launch cells: strong SM-2 area defence, Type 90 anti-ship missiles and a 5-inch gun. Steady and well balanced.', hp: 8400, size: 165,
    hitboxes: shipBoxes(165, 21, 7.2, 6.2, 17), maxSpeed: 18.5, reverse: 6, accel: 0.85, turn: 0.051, radar: 14500, crew: 310, smoke: 1,
    armor: { front: 25, side: 25, rear: 25, top: 15, turretFront: 25, turretSide: 15 },
    weapons: [
      { kind: 'battery', name: 'Mk 45 5"/62 gun', gun: { cal: 127, calib: 62, gap: 0, tr: 1.2, th: 1.25, house: [1.45, 2.2, -3.1, 2.3] }, shells: nav('mk45', '5"', 127, 820, 70, 320, true), reload: 1.6, spread: 0.0045, traverse: 0.5, turrets: [cut(tur(0, 9.6, 58, 0, 2.5, 1, 0.42), [-1.22, -0.3, -0.025], [0.3, 1.22, -0.025])] },
      SHIP_SAM('SM-2 Block IIIB', SAM('sm2j', 'SM-2', 9800), 32, 8, 11, [0, 8, 46]),
      SHIP_ASHM('Type 90 SSM', ASHM_SHIP('lightAShM', 'ssm1b', 'Type 90 SSM', { speed: 320, range: 10500 }), 8, 4, 20, [0, 9.5, -16]),
      TORP('HOS-302 torpedo tubes', LIGHT_TORP, 6, 1, 14, 7.5, 8, -22),
    ],
    adSlots: [slotM('f1', 0, 17, 32, 0, 2.4), slotM('a1', 0, 17, -42, P, 2.4), slotV('v1', 0, 7.6, 46), slotV('v2', 0, 7.6, -58)],
    adDefault: ['phalanx', 'phalanx', 'msam', 'msam'], power: 5, maxLasers: 1,
    adPresets: [{ id: 'standard', sys: ['phalanx', 'phalanx', 'msam', 'msam'] }, { id: 'guns', sys: ['goalkeeper', 'goalkeeper', 'msam', 'none'] }, { id: 'energy', sys: ['laser', 'phalanx', 'msam', 'msam'] }],
    shape: { kind: 'atago', L: 165, B: 21, H: 7.2, draft: 6.2 }, camo: 'jmsdf' },
  { id: 'fremm', name: 'FREMM-class Frigate', cls: 'frigate', nation: 'europe', role: 'Multi-mission frigate', desc: 'Small, quiet and stealthy. A fast-firing 76 mm gun, Aster missiles, Exocet anti-ship missiles and MU90 torpedoes. The most agile ship in the fleet but lightly built.', hp: 5600, size: 142,
    hitboxes: shipBoxes(142, 19.7, 6.5, 5, 15), maxSpeed: 15.2, reverse: 6, accel: 1.05, turn: 0.066, radar: 13000, crew: 145, smoke: 2, stealth: 0.2,
    armor: { front: 20, side: 20, rear: 20, top: 12, turretFront: 15, turretSide: 10 },
    weapons: [
      { kind: 'battery', name: '76 mm Super Rapid', gun: { cal: 76, calib: 62, gap: 0, tr: 0.9, th: 1.0, house: [1.3, 1.6, -2.0, 1.8] }, shells: nav('76sr', '76 mm', 76, 900, 40, 150, true), reload: 0.6, spread: 0.004, traverse: 0.7, turrets: [tur(0, 8.2, 47, 0, 2.6, 1, 0.32)] },
      SHIP_SAM('Aster 15/30', { ...SAM('aster15', 'Aster 15/30', 9500, 1000), turn: 0.68, cmResist: 0.62 }, 16, 8, 10, [0, 7.4, 38]),
      SHIP_ASHM('MM40 Exocet Block 3', ASHM_SHIP('lightAShM', 'mm40', 'MM40 Exocet', { speed: 310, range: 9500 }), 8, 4, 18, [0, 8.5, -4]),
      TORP('MU90 torpedo tubes', torpSpec('mu90', 'MU90-style torpedo', { speed: 55, range: 5500, dmg: 1500, size: 1 }), 4, 1, 14, 7, 7.6, -18),
    ],
    adSlots: [slotS('f1', 0, 15.5, 22, 0, 2.2), slotS('a1', 0, 13, -30, P, 2.3), slotV('v1', 0, 7.0, 38)],
    adDefault: ['phalanx', 'none', 'msam'], power: 4, maxLasers: 1,
    adPresets: [{ id: 'standard', sys: ['phalanx', 'none', 'msam'] }, { id: 'pointdef', sys: ['searam', 'phalanx', 'msam'] }, { id: 'missiles', sys: ['searam', 'searam', 'msam'] }],
    shape: { kind: 'fremm', L: 142, B: 19.7, H: 6.5, draft: 5 }, camo: 'fremm' },
];

// superstructure: boxes measured from the drawn model (deckhouses, towers and funnels) in place of the one generic
// box, plus the main gun houses
/** The generic superstructure box each ship had before (kept for scripts/superhit.ts). */
export const GENERIC_SUPER: Record<string, Hitbox> = {};
for (const d of SHIPS) {
  const sup = SHIP_SUPER[d.id], g = d.hitboxes.find((h) => h.part === 'superstructure');
  if (g) GENERIC_SUPER[d.id] = g;
  const box = (part: string) => ([x, y, z, sx, sy, sz]: number[]): Hitbox => ({ part, c: [x, y, z], s: [sx, sy, sz] });
  if (sup?.length) d.hitboxes = [...d.hitboxes.filter((h) => h.part !== 'superstructure'), ...sup.map(box('superstructure')), ...(SHIP_GUNHOUSE[d.id] ?? []).map(box('gunhouse'))];
}
// Create variants only after the shared hulls have been finalized.
for (const { parent, ...variant } of MERIDIAN) {
  const template = SHIPS.find(d => d.id === parent)!;
  SHIPS.push({ ...template, ...variant, nation: 'meridian', shape: { ...template.shape } });
}
for (const { parent, ...variant } of COAST) {
  const template = SHIPS.find(d => d.id === parent)!;
  SHIPS.push({ ...template, ...variant, shape: { ...template.shape } });
}
for (const { parent,...variant } of TIDELINE) {
  const template=SHIPS.find(d=>d.id===parent)!;
  SHIPS.push({...template,...variant,nation:'meridian',shape:{...template.shape}});
}
for (const {form,...v} of WORKBOATS) {
  const {L,B,H,draft}=form;
  SHIPS.push({...v,nation:'meridian',hp:1500,size:L*.48,hitboxes:[{part:'hull',c:[0,0,0],s:[B*.7,H+draft,L*.68]}],
    maxSpeed:15,reverse:5,accel:1.1,turn:.075, weapons:[],shape:{kind:'workboat',bulb:false,...form}});
}
export const ALL_VEHICLES: VehicleDef[] = [...AIRCRAFT, ...TANKS, ...LIGHT, ...SHIPS];
export const VEHICLES: Record<string, VehicleDef> = Object.fromEntries([...ALL_VEHICLES, ...KURSK, ...DUEL_AIR].map((v) => [v.id, v]));

/** Non-playable entities driven by the server. */
// induced drag now charges part of the 1 g term in level flight too, so the drone's factor is a little lower to keep
// the same margin in its slow orbit over a target; static thrust (accel) lets it out-climb alpine ridges
export const DRONE: VehicleDef = { id: 'drone', name: 'Strike drone', cls: 'jet', nation: '-', role: 'AI drone', desc: '', hp: 40, size: 4,
  hitboxes: [{ part: 'fuselage', c: [0, 0, 0], s: [5, 0.8, 3.5] }], maxSpeed: 55, accel: 13, turn: 0, stall: 22, gmax: 2, induced: 0.2, pitchRate: 0.6, rollRate: 2, yawRate: 0.4, weapons: [], shape: { kind: 'drone' }, camo: 'grey' };
export const LASER_SITE: VehicleDef = { id: 'laser_site', name: 'Fixed laser installation', cls: 'laser', nation: '-', role: 'Static air defense', desc: '', hp: 900, size: 8,
  hitboxes: [{ part: 'hull', c: [0, 2, 0], s: [8, 4, 8] }, { part: 'turret', c: [0, 5.2, 0], s: [3, 2.4, 3] }], turretPos: [0, 4.6, 0], gunLen: 1, maxSpeed: 0, accel: 0, turn: 0, traverse: 1.4, elevate: 1.2, minElev: -0.05, maxElev: 1.5,
  armor: { front: 40, side: 40, rear: 40, top: 20, turretFront: 20, turretSide: 20 }, radar: 5000,
  weapons: [{ kind: 'laser', name: 'Fixed HEL', range: 3300, dps: 26, heatRate: 0.18, coolRate: 0.1, drain: 0.1, recharge: 0.06 }], shape: { kind: 'laserSite' }, camo: 'grey' };
VEHICLES.drone = DRONE;
VEHICLES.laser_site = LASER_SITE;

export const CLASS_LABEL: Record<VClass, string> = { jet: 'Aircraft', tank: 'Tanks', atgm: 'Anti-tank missile vehicles', battleship: 'Battleships', cruiser: 'Cruisers', destroyer: 'Destroyers', frigate: 'Frigates', laser: 'Laser air defense' };
export const isGround = (c: VClass) => c === 'tank' || c === 'atgm' || c === 'laser';
export const isNaval = (c: VClass) => c === 'battleship' || c === 'cruiser' || c === 'destroyer' || c === 'frigate';
export const isAir = (c: VClass) => c === 'jet';

export function weaponsFor(def: VehicleDef, loadout = 0, ad?: string[]): Slot[] {
  if (isNaval(def.cls)) return shipWeapons(def, ad);
  if (def.loadouts && def.loadouts[loadout]) return def.loadouts[loadout].weapons;
  return def.weapons;
}
