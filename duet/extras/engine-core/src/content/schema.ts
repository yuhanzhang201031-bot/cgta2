// Content data model. Field names follow V165 (src/shared/vehicles.ts, missiles.ts, naval.ts, armory.ts) so
// imported data and existing tools read the same; render-only fields are kept in `shape` untouched.
// All numbers are game balance values, not real-world specifications.

export type VClass = 'jet' | 'tank' | 'atgm' | 'battleship' | 'cruiser' | 'destroyer' | 'frigate' | 'laser';
export type Domain = 'air' | 'ground' | 'naval';
export const domainOf = (c: VClass): Domain => (c === 'jet' ? 'air' : c === 'battleship' || c === 'cruiser' || c === 'destroyer' || c === 'frigate' ? 'naval' : 'ground');
export const isAir = (c: VClass) => c === 'jet';
export const isGround = (c: VClass) => c === 'tank' || c === 'atgm' || c === 'laser';
export const isNaval = (c: VClass) => c === 'battleship' || c === 'cruiser' || c === 'destroyer' || c === 'frigate';

export type ShellType = 'APFSDS' | 'HEAT' | 'HE' | 'HESH' | 'AP' | 'APDS' | 'bullet' | 'HEI' | 'SAP';
export interface ShellSpec { id: string; name: string; type: ShellType; vel: number; pen: number; dmg: number; radius: number; drag: number; tracer?: number }

export type Guidance = 'ir' | 'radar' | 'agm' | 'gbu' | 'ashm' | 'sam' | 'saclos' | 'lockon' | 'torp' | 'none';
export type TargetKind = 'air' | 'ground' | 'sea' | 'surface' | 'any';
export type MissileRole = 'srAAM' | 'mrAAM' | 'lrAAM' | 'lightAShM' | 'heavyAShM' | 'fastAShM' | 'pgm' | 'sam' | 'glideBomb' | 'pointDef' | 'atgm' | 'torpedo';
export type StationKind = 'tip' | 'wing' | 'wingIn' | 'fus' | 'belly' | 'bay' | 'side';

/** Penetration aids of strike missiles against air defence (V165 missiles.ts). */
export interface PenAids { sprint: number; sprintAt: number; weave: number; ecm: number; skim: number; hard: number }

export interface MissileSpec {
  id: string; name: string; guidance: Guidance; speed: number; turn: number; range: number; dmg: number; radius: number; pen: number;
  lockTime: number; cone: number; life: number; targets: TargetKind; cmResist: number; motor: number; size: number;
  aids?: Partial<PenAids>; role?: MissileRole; nation?: string; cost?: number; perStation?: number; env?: [number, number, number];
}

export interface RoleDef {
  label: string; guidance: Guidance; targets: TargetKind;
  aids?: PenAids; mount: StationKind[]; env: [number, number, number]; cost: number; perStation: number; reload: number;
}

export interface GunSpec { cal: number; calib: number; gap: number; pair?: number; tr: number; th: number; house: [number, number, number, number] }
export interface TurretMount { x: number; y: number; z: number; facing: number; arc: number; barrels: number; scale: number; cuts?: [number, number, number][] }
export interface TubeMount { x: number; y: number; z: number; facing: number; arc: number }
export interface AdMount { x: number; y: number; z: number; facing: number; arc: number; slot: number }

export type Slot =
  | { kind: 'gun'; name: string; shell: ShellSpec; rof: number; ammo: number; spread: number; auto?: 'ciws' | 'aa'; range?: number; mounts?: [number, number, number][] }
  | { kind: 'cannon'; name: string; shells: ShellSpec[]; reload: number; ammo: number; spread: number }
  | { kind: 'battery'; name: string; shells: ShellSpec[]; reload: number; turrets: TurretMount[]; spread: number; traverse: number; secondary?: boolean; elev?: [number, number]; elevRate?: number; gun?: GunSpec }
  | { kind: 'missile'; name: string; missile: MissileSpec; count: number; ready?: number; reload?: number; at?: [number, number, number]; vls?: boolean; salvo?: number; stores?: number }
  | { kind: 'torpedo'; name: string; spec: MissileSpec; count: number; ready: number; reload: number; tubes: TubeMount[] }
  | { kind: 'ad'; sys: string; name: string; mounts: AdMount[] }
  | { kind: 'bomb'; name: string; missile: MissileSpec; count: number; stores?: number }
  | { kind: 'laser'; name: string; range: number; dps: number; heatRate: number; coolRate: number; drain: number; recharge: number };
export type SlotKind = Slot['kind'];
export type SlotOf<K extends SlotKind> = Extract<Slot, { kind: K }>;

export interface Hitbox { part: string; c: [number, number, number]; s: [number, number, number] }
export interface Armor { front: number; side: number; rear: number; top: number; turretFront: number; turretSide: number }

export type AdSize = 'S' | 'M' | 'V';
export interface AdSystem {
  id: string; name: string; type: 'gun' | 'missile' | 'laser'; group: 'ciws' | 'sam' | 'laser' | 'aa'; fits: AdSize[];
  power: number; range: number; minRange: number; track: number; accuracy: number; vsAir: number;
  rof?: number; mag?: number; magReload?: number; reserve?: number; heatRate?: number; coolRate?: number; dmg?: number; cal?: number; tracer?: number;
  missile?: MissileSpec; cells?: number; reloadAll?: number; gap?: number;
  dps?: number; drain?: number; recharge?: number; fixed?: boolean;
}
export interface AdSlotDef { id: string; x: number; y: number; z: number; facing: number; arc: number; size: AdSize }
export interface AdPreset { id: string; sys: string[] }

/** Sensors (new). When absent, defaults by class are used (see detect/detection.ts). */
export interface SensorDef {
  /** radar range against a non-stealthy target (m); 0 = none */
  radar?: number;
  /** radar half-cone (rad) around the nose; Math.PI = all round */
  radarCone?: number;
  /** extra visual acuity multiplier */
  eyes?: number;
}

export interface VehicleDef {
  id: string; name: string; cls: VClass; nation: string; role: string; desc: string;
  hp: number; size: number; hitboxes: Hitbox[];
  maxSpeed: number; reverse?: number; accel: number; turn: number; abSpeed?: number;
  mach?: number; wave?: number; gmax?: number; induced?: number; tw?: number; dry?: number;
  stall?: number; pitchRate?: number; rollRate?: number; yawRate?: number; stealth?: number; tvc?: boolean; climbRate?: number;
  gearH?: number; height?: number;
  traverse?: number; elevate?: number; minElev?: number; maxElev?: number; rearMinElev?: number; turretPos?: [number, number, number]; gunLen?: number;
  gunPivot?: [number, number, number];
  armor?: Armor; crew?: number; ammoSafety?: number; frontEngine?: boolean;
  radar?: number; flares?: number; smoke?: number;
  weapons: Slot[];
  adSlots?: AdSlotDef[]; adDefault?: string[]; adPresets?: AdPreset[]; power?: number; maxLasers?: number; historic?: boolean; unbuilt?: boolean;
  loadouts?: { name: string; weapons: Slot[] }[];
  /** geometry parameters (hull form for ships, model kind for aircraft); render-only fields pass through */
  shape: Record<string, any>;
  camo: string;
  // ---- new in engine-core
  /** spawn cost override in requisition points (otherwise rules decide by class) */
  cost?: number;
  /** movement model id override (otherwise by domain: 'air' | 'ground' | 'naval') */
  movement?: string;
  sensors?: SensorDef;
  /** 'veh' (selectable), 'drone' or 'site' (AI-only / fixed) */
  kind?: 'veh' | 'drone' | 'site';
  /** offline-only hull (V165 fleet.ts offlineHull) */
  offline?: boolean;
  /** workboat (V165 fleet.ts isWorkboat) */
  workboat?: boolean;
}

/** Aircraft hardpoint as drawn (armory). */
export interface Hardpoint { x: number; zf: number; y?: number; kind: 'tip' | 'wing' | 'fus' | 'belly' }
export interface Airframe { stations: Record<StationKind, number>; capacity: number; bay?: [number, number, number]; noGuidance?: { g: string[]; why: string; k: string } }
export type Item = [string, number];

export interface ArmoryData {
  maxStoreTypes: number;
  airframes: Record<string, Airframe>;
  originsByNation: Record<string, string[]>;
  originsByAircraft: Record<string, string[]>;
  /** offline appearances on the shared look-base slot: nation and starting stores */
  lookBase: string;
  looks: Record<string, { nation: string; items: Item[] }>;
}

/** A complete content pack (built in or produced by tools/import-legacy.ts). */
export interface ContentPack {
  format: 'sh-content@1';
  source: string;
  vehicles: VehicleDef[];
  /** V165 VID_LIST order (wire index of each vehicle id for the legacy protocol) */
  vidList: string[];
  roles: Record<MissileRole, RoleDef>;
  adSystems: Record<string, AdSystem>;
  adChoices: string[];
  airStores: MissileSpec[];
  armory: ArmoryData;
  /** selectable paint schemes per vehicle (first is the default) */
  skins: Record<string, string[]>;
}
