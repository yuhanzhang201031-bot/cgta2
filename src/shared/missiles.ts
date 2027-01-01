// Missile configurations: the one place where game missile classes and every named missile are defined.
// A named missile = its class (role) defaults + a few per-missile overrides + its origin label.
// All numbers are game balance values for this arcade game, not claims about real weapon performance.

export type Guidance = 'ir' | 'radar' | 'agm' | 'gbu' | 'ashm' | 'sam' | 'saclos' | 'lockon' | 'torp' | 'none';
export type TargetKind = 'air' | 'ground' | 'sea' | 'surface' | 'any';

/**
 * Penetration aids of strike missiles against air defence:
 *  - sprint: terminal speed multiplier, reached inside sprintAt metres of the target (capped at 950 m/s)
 *  - weave: lateral evasive manoeuvre amplitude in metres during the terminal run (fades out near impact)
 *  - ecm: onboard jamming, 0..1; lowers CIWS hit chance, interceptor kill chance and laser dwell
 *  - skim: sea-skimming height in metres; low flyers stay under the defender's radar horizon until about 5 km
 *  - hard: hardening multiplier on the missile's hit points
 */
export interface PenAids { sprint: number; sprintAt: number; weave: number; ecm: number; skim: number; hard: number }

/** The game's missile classes. The first eight are the configurations the design brief asks for. */
export type MissileRole =
  | 'srAAM' | 'mrAAM' | 'lrAAM' | 'lightAShM' | 'heavyAShM' | 'fastAShM' | 'pgm' | 'sam'
  | 'glideBomb' | 'pointDef' | 'atgm' | 'torpedo'
  // added with the station-by-station armory: unguided rocket pods, unguided (iron) bombs and land-attack cruise missiles
  | 'rocketPod' | 'ironBomb' | 'cruise'
  // game-only strategic weapon: T-4 and H-6N only, one per sortie
  | 'nuke';

export interface MissileSpec {
  id: string; name: string; guidance: Guidance; speed: number; turn: number; range: number; dmg: number; radius: number; pen: number;
  lockTime: number; cone: number; life: number; targets: TargetKind; cmResist: number; motor: number; size: number;
  /** penetration aids override (merged over the class aids, see penAids) */
  aids?: Partial<PenAids>;
  /** game class; drives defaults, aircraft station rules, capacity cost and the 3D look */
  role?: MissileRole;
  /** origin label shown in the armory (any aircraft may carry any nation's stores; see armory.ts) */
  nation?: string;
  /** armory overrides for this store: capacity cost per round, stores per station, size envelope (len, dia, span m) */
  cost?: number; perStation?: number; env?: [number, number, number];
  /** station kinds that can carry it, when they differ from its class (a long missile keeps off the tandem fuselage stations) */
  mount?: StationKind[];
  /** unguided: never takes a lock or steers (rockets, iron bombs) */
  dumb?: boolean;
  /** rounds fired per store carried (rocket pods hold several rockets); 1 when absent */
  rounds?: number;
  /** nuclear: air-bursts near the ground and its blast hurts every side, the launcher's team included */
  nuke?: boolean;
  /** only these airframe ids may carry it (absent: any aircraft with a fitting station) */
  only?: string[];
  /** a ship's or vehicle's smoke and decoys can pull it off the target (softKill.ts); the odds follow cmResist */
  soft?: boolean;
}

/** Aircraft station kinds a store can hang from. wingIn = the innermost (heavy) wing station of each side. */
export type StationKind = 'tip' | 'wing' | 'wingIn' | 'fus' | 'belly' | 'bay' | 'side';

/** Visual description used by the client for pylon stores and missiles in flight. Lengths in metres at size 1. */
export interface MissileLook {
  len: number; dia: number;
  nose: 'ir' | 'radome' | 'ogive' | 'blunt' | 'facet' | 'seeker' | 'kit' | 'round';
  fins: 'canard-tail' | 'strake-tail' | 'big-tail' | 'wing-tail' | 'facet-wing' | 'ramjet' | 'delta' | 'glide-kit' | 'booster' | 'roll' | 'popout' | 'torpedo' | 'pod' | 'box-tail';
  intake?: 'ventral' | 'side4';
  paint: number; band: number;
  /** exhaust colour, plume length (m) and smoke amount 0..1; flameLen 0 = unpowered */
  flame: number; flameLen: number; smoke: number;
}

type Stats = Pick<MissileSpec, 'speed' | 'turn' | 'range' | 'dmg' | 'radius' | 'pen' | 'lockTime' | 'cone' | 'life' | 'cmResist' | 'motor' | 'size'>;
export interface RoleDef {
  /** player-facing name of the configuration */
  label: string;
  guidance: Guidance; targets: TargetKind;
  stats: Stats;
  aids?: PenAids;
  /** aircraft stations that can carry it (empty: not an aircraft store) */
  mount: StationKind[];
  /** size envelope for internal-bay checks: length, diameter, fin/wing span (m) */
  env: [number, number, number];
  /** payload capacity units per store, stores per station */
  cost: number; perStation: number;
  /** launcher reload between salvos for ship and ground launchers (s); aircraft rearm at an airfield */
  reload: number;
  /** how it reacts to countermeasures (player-facing summary) */
  cm: string;
  look: MissileLook;
}

export const ROLES: Record<MissileRole, RoleDef> = {
  srAAM: {
    label: 'Short-range dogfight AAM', guidance: 'ir', targets: 'air',
    stats: { speed: 640, turn: 0.95, range: 3800, dmg: 95, radius: 11, pen: 100, lockTime: 0.5, cone: 0.3, life: 9, cmResist: 0.65, motor: 2.4, size: 0.9 },
    mount: ['tip', 'wing', 'wingIn', 'side', 'bay'], env: [2.9, 0.13, 0.45], cost: 1, perStation: 1, reload: 4, cm: 'flares',
    look: { len: 2.9, dia: 0.127, nose: 'ir', fins: 'canard-tail', paint: 0xdedcd4, band: 0xd8b040, flame: 0xffd27a, flameLen: 1.6, smoke: 0.9 },
  },
  mrAAM: {
    label: 'Medium-range AAM', guidance: 'radar', targets: 'air',
    stats: { speed: 760, turn: 0.5, range: 8500, dmg: 110, radius: 14, pen: 100, lockTime: 1.4, cone: 0.9, life: 18, cmResist: 0.5, motor: 5, size: 1.1 },
    mount: ['tip', 'wing', 'wingIn', 'fus', 'bay'], env: [3.66, 0.18, 0.53], cost: 1.5, perStation: 1, reload: 6, cm: 'chaff, notching',
    look: { len: 3.65, dia: 0.178, nose: 'radome', fins: 'strake-tail', paint: 0xd2d4d4, band: 0xc8a040, flame: 0xfff0c0, flameLen: 2.4, smoke: 0.45 },
  },
  lrAAM: {
    label: 'Long-range heavy AAM', guidance: 'radar', targets: 'air',
    stats: { speed: 850, turn: 0.34, range: 12500, dmg: 140, radius: 18, pen: 100, lockTime: 2.0, cone: 1.0, life: 26, cmResist: 0.42, motor: 7, size: 1.4 },
    mount: ['wingIn', 'fus', 'belly'], env: [4.0, 0.38, 0.92], cost: 4, perStation: 1, reload: 10, cm: 'chaff, notching (weak against agile targets)',
    look: { len: 4.0, dia: 0.38, nose: 'radome', fins: 'big-tail', paint: 0xe8e6de, band: 0xc8a040, flame: 0xffe0a0, flameLen: 3.0, smoke: 0.7 },
  },
  lightAShM: {
    label: 'Light anti-ship missile', guidance: 'ashm', targets: 'sea',
    stats: { speed: 300, turn: 0.4, range: 9500, dmg: 1400, radius: 18, pen: 200, lockTime: 1.5, cone: 0.5, life: 42, cmResist: 0.7, motor: 42, size: 1.8 },
    // tuned with scripts/missilebench.ts (medium defence): was ecm 0.3, skim 5, hard 1.15
    aids: { sprint: 1.5, sprintAt: 3000, weave: 26, ecm: 0.35, skim: 4, hard: 1.65 },
    mount: ['wing', 'wingIn', 'fus', 'belly', 'bay'], env: [3.9, 0.34, 0.9], cost: 3.5, perStation: 1, reload: 20, cm: 'decoys at the ship; weaves in the terminal run',
    look: { len: 3.9, dia: 0.34, nose: 'blunt', fins: 'wing-tail', intake: 'ventral', paint: 0xc6c8c4, band: 0x3f6fae, flame: 0xffb060, flameLen: 0.9, smoke: 0.2 },
  },
  heavyAShM: {
    label: 'Heavy anti-ship missile', guidance: 'ashm', targets: 'sea',
    stats: { speed: 270, turn: 0.32, range: 11000, dmg: 2100, radius: 22, pen: 260, lockTime: 1.8, cone: 0.5, life: 50, cmResist: 0.8, motor: 50, size: 2.4 },
    aids: { sprint: 1.3, sprintAt: 3000, weave: 16, ecm: 0.6, skim: 6, hard: 3 },
    mount: ['wingIn', 'fus', 'belly', 'bay'], env: [4.3, 0.55, 2.4], cost: 6.5, perStation: 1, reload: 28, cm: 'strong jamming and hardening; slow',
    look: { len: 4.3, dia: 0.55, nose: 'facet', fins: 'facet-wing', paint: 0x4a4f55, band: 0x8a2e2e, flame: 0xffa050, flameLen: 0.7, smoke: 0.1 },
  },
  fastAShM: {
    label: 'High-speed anti-ship missile', guidance: 'ashm', targets: 'sea',
    stats: { speed: 560, turn: 0.36, range: 10500, dmg: 1500, radius: 18, pen: 230, lockTime: 1.6, cone: 0.5, life: 30, cmResist: 0.75, motor: 30, size: 2.1 },
    aids: { sprint: 1.7, sprintAt: 5000, weave: 10, ecm: 0.3, skim: 8, hard: 1.3 },
    mount: ['wingIn', 'fus', 'belly', 'bay'], env: [4.7, 0.38, 0.9], cost: 6, perStation: 1, reload: 24, cm: 'outruns defences; little weave',
    look: { len: 4.7, dia: 0.36, nose: 'ogive', fins: 'ramjet', intake: 'side4', paint: 0xc8ccc8, band: 0xb03030, flame: 0x9fd0ff, flameLen: 3.2, smoke: 0.15 },
  },
  pgm: {
    label: 'Precision air-to-ground missile', guidance: 'agm', targets: 'surface',
    stats: { speed: 340, turn: 0.7, range: 6000, dmg: 260, radius: 9, pen: 700, lockTime: 1.2, cone: 0.16, life: 26, cmResist: 1, motor: 4, size: 1.3 },
    aids: { sprint: 1.4, sprintAt: 2500, weave: 12, ecm: 0.2, skim: 0, hard: 1.6 },
    mount: ['wing', 'wingIn', 'fus', 'belly', 'bay'], env: [2.5, 0.31, 0.72], cost: 2, perStation: 1, reload: 8, cm: 'unaffected by flares or chaff',
    look: { len: 2.5, dia: 0.3, nose: 'seeker', fins: 'delta', paint: 0x9aa08a, band: 0xd8b040, flame: 0xffc060, flameLen: 1.2, smoke: 0.8 },
  },
  sam: {
    label: 'Surface-to-air missile', guidance: 'sam', targets: 'air',
    stats: { speed: 900, turn: 0.55, range: 9000, dmg: 140, radius: 18, pen: 100, lockTime: 1.2, cone: 3.2, life: 20, cmResist: 0.55, motor: 6, size: 1.6 },
    mount: [], env: [4.7, 0.34, 0.9], cost: 0, perStation: 1, reload: 12, cm: 'chaff, notching',
    look: { len: 4.7, dia: 0.34, nose: 'ogive', fins: 'booster', paint: 0xf0f0ea, band: 0xd8b040, flame: 0xffe0b0, flameLen: 4, smoke: 1 },
  },
  glideBomb: {
    label: 'Guided bomb', guidance: 'gbu', targets: 'surface',
    stats: { speed: 0, turn: 0.35, range: 8000, dmg: 600, radius: 26, pen: 300, lockTime: 0.2, cone: 1.2, life: 60, cmResist: 1, motor: 0, size: 1.6 },
    mount: ['wing', 'wingIn', 'fus', 'belly', 'bay'], env: [3.3, 0.37, 0.6], cost: 2.5, perStation: 1, reload: 0, cm: 'unaffected by flares or chaff',
    look: { len: 3.3, dia: 0.37, nose: 'kit', fins: 'glide-kit', paint: 0x5a5f55, band: 0xd8b040, flame: 0, flameLen: 0, smoke: 0 },
  },
  pointDef: {
    label: 'Point-defence missile', guidance: 'sam', targets: 'air',
    stats: { speed: 760, turn: 2.2, range: 6000, dmg: 70, radius: 10, pen: 50, lockTime: 0.3, cone: 3.2, life: 11, cmResist: 0.75, motor: 3.5, size: 0.8 },
    mount: [], env: [2.8, 0.127, 0.43], cost: 0, perStation: 1, reload: 0, cm: 'dual-mode seeker',
    look: { len: 2.8, dia: 0.127, nose: 'ir', fins: 'roll', paint: 0xf2f2ee, band: 0xd8b040, flame: 0xffe0b0, flameLen: 1.5, smoke: 0.8 },
  },
  atgm: {
    label: 'Anti-tank guided missile', guidance: 'saclos', targets: 'surface',
    stats: { speed: 200, turn: 1.0, range: 4000, dmg: 320, radius: 3, pen: 900, lockTime: 0, cone: 0.2, life: 22, cmResist: 1, motor: 22, size: 1.2 },
    mount: [], env: [1.2, 0.15, 0.4], cost: 0, perStation: 1, reload: 8, cm: 'smoke breaks the guidance line',
    look: { len: 1.2, dia: 0.152, nose: 'round', fins: 'popout', paint: 0x6a7058, band: 0xd8b040, flame: 0xffc070, flameLen: 0.6, smoke: 0.6 },
  },
  torpedo: {
    label: 'Torpedo', guidance: 'torp', targets: 'sea',
    stats: { speed: 52, turn: 0.22, range: 6000, dmg: 2600, radius: 10, pen: 400, lockTime: 0, cone: 0.7, life: 130, cmResist: 1, motor: 999, size: 1.5 },
    mount: [], env: [6, 0.53, 0.6], cost: 0, perStation: 1, reload: 14, cm: 'none',
    look: { len: 2.9, dia: 0.32, nose: 'round', fins: 'torpedo', paint: 0x2a3036, band: 0x2a3036, flame: 0, flameLen: 0, smoke: 0 },
  },
  rocketPod: {
    label: 'Unguided rocket pod', guidance: 'none', targets: 'surface',
    stats: { speed: 700, turn: 0, range: 4000, dmg: 150, radius: 9, pen: 120, lockTime: 0, cone: 0, life: 6, cmResist: 1, motor: 1.4, size: 0.4 },
    mount: ['wing', 'wingIn', 'fus', 'belly'], env: [2.4, 0.42, 0.42], cost: 1.5, perStation: 1, reload: 0, cm: 'nothing to decoy; aim with the gun sight',
    look: { len: 2.4, dia: 0.42, nose: 'round', fins: 'pod', paint: 0x7d8478, band: 0x3c4038, flame: 0xffc070, flameLen: 1.0, smoke: 0.7 },
  },
  ironBomb: {
    label: 'Unguided bomb', guidance: 'gbu', targets: 'surface',
    stats: { speed: 0, turn: 0, range: 3000, dmg: 520, radius: 24, pen: 220, lockTime: 0, cone: 0, life: 50, cmResist: 1, motor: 0, size: 1.4 },
    mount: ['wing', 'wingIn', 'fus', 'belly', 'bay'], env: [2.2, 0.36, 0.5], cost: 1.5, perStation: 1, reload: 0, cm: 'nothing to decoy; falls where it is released',
    look: { len: 2.2, dia: 0.36, nose: 'round', fins: 'box-tail', paint: 0x5d6152, band: 0xd8b040, flame: 0, flameLen: 0, smoke: 0 },
  },
  cruise: {
    label: 'Land-attack cruise missile', guidance: 'agm', targets: 'surface',
    stats: { speed: 280, turn: 0.38, range: 12000, dmg: 1100, radius: 30, pen: 450, lockTime: 1.8, cone: 0.5, life: 60, cmResist: 0.9, motor: 60, size: 2.2 },
    aids: { sprint: 1.25, sprintAt: 2500, weave: 14, ecm: 0.5, skim: 0, hard: 2.6 },
    mount: ['wing', 'wingIn', 'fus', 'belly', 'bay'], env: [4.3, 0.55, 2.4], cost: 6, perStation: 1, reload: 0, cm: 'stealthy airframe and jamming; slow',
    look: { len: 4.3, dia: 0.55, nose: 'facet', fins: 'facet-wing', paint: 0x5a5e52, band: 0x8a6a2e, flame: 0xffa050, flameLen: 0.6, smoke: 0.1 },
  },
  nuke: {
    label: 'Nuclear weapon', guidance: 'gbu', targets: 'surface',
    stats: { speed: 0, turn: 0.3, range: 9000, dmg: 9000, radius: 1200, pen: 800, lockTime: 0.2, cone: 1.2, life: 90, cmResist: 1, motor: 0, size: 2 },
    mount: ['wingIn', 'fus', 'belly', 'bay'], env: [3.7, 0.62, 0.9], cost: 8, perStation: 1, reload: 0, cm: 'cannot be decoyed; can be shot down in flight',
    look: { len: 3.7, dia: 0.62, nose: 'round', fins: 'box-tail', paint: 0xe9e7df, band: 0xd8b040, flame: 0, flameLen: 0, smoke: 0 },
  },
};

/** Origin labels for the armory. Purely informational: compatibility never depends on them. */
export const ORIGIN: Record<string, string> = {
  aim9x: 'usa', aim9m: 'usa', aim120: 'usa', aim7: 'usa', aim54: 'usa', agm65: 'usa', agm154: 'usa', agm84: 'usa', lrasm: 'usa',
  agm65d: 'usa', gbu12: 'usa', gbu31: 'usa', gbu32: 'usa', gbu39: 'usa', rgm84: 'usa', sm2: 'usa', sm2j: 'japan', tow2: 'usa', mk54: 'usa', essm: 'usa', ram: 'usa',
  irist: 'europe', meteor: 'europe', pavewayiv: 'uk', aster30: 'europe', aster15: 'europe',
  micair: 'france', micaem: 'france', magic: 'france', aasm: 'france', exocet: 'france', as30l: 'france', bgl: 'france', mm40: 'france',
  rbs15: 'sweden', gbu49: 'usa',
  r74: 'russia', r73: 'russia', r77: 'russia', r77m: 'russia', r37: 'russia', kh59: 'russia', kh29t: 'russia', kh31p: 'russia', kh31a: 'russia', kh35: 'russia',
  kab500: 'russia', kab500s: 'russia', p700: 'russia', s300f: 'russia', kornet: 'russia',
  pl10: 'china', pl15: 'china', ls6: 'china', yj83k: 'china', kd88: 'china', yj12: 'china', yj18: 'china', hhq9: 'china',
  ssm1b: 'japan', spike: 'israel',
  hydra70: 'usa', s8: 'russia', mk82: 'usa', mk84: 'usa', fab500: 'russia', jassm: 'usa', kh101: 'russia', kd20: 'china', kh22: 'russia',
  aim9b: 'usa', aim9d: 'usa', aim9j: 'usa', aim9l: 'usa', aim4d: 'usa', aim4f: 'usa', aim4g: 'usa', aim7e: 'usa', aim47: 'usa', ffar: 'usa', redtop: 'uk', rb27: 'sweden', rb28: 'sweden', r530: 'france', super530: 'france',
  r3s: 'russia', r60: 'russia', rs2us: 'russia', r8mr: 'russia', r98: 'russia', r4r: 'russia', k9: 'russia', r24r: 'russia', r40r: 'russia', r27r: 'russia',
  yj62: 'china', yj8: 'china', rgm109c: 'usa', stormshadow: 'europe',
};

/** Build a named missile from its class defaults. */
export function missile(role: MissileRole, id: string, name: string, o: Partial<MissileSpec> = {}): MissileSpec {
  const R = ROLES[role];
  return { id, name, guidance: R.guidance, targets: R.targets, ...R.stats, role, nation: ORIGIN[id], ...o };
}

/** Penetration aids of a missile (its class aids with its own overrides), or null for missiles without them. */
export function penAids(sp: MissileSpec): PenAids | null {
  const base = sp.role ? ROLES[sp.role].aids : sp.guidance === 'ashm' ? ROLES.lightAShM.aids : sp.guidance === 'agm' ? ROLES.pgm.aids : undefined;
  return base ? { ...base, ...sp.aids } : null;
}

/** The class of a missile (its role, or a class inferred from its guidance for older entries). */
export const roleOf = (sp: MissileSpec): MissileRole => sp.role ?? (sp.guidance === 'gbu' ? 'glideBomb' : sp.guidance === 'ir' ? 'srAAM' : sp.guidance === 'radar' ? 'mrAAM' : sp.guidance === 'ashm' ? 'lightAShM'
  : sp.guidance === 'sam' ? 'sam' : sp.guidance === 'torp' ? 'torpedo' : sp.guidance === 'saclos' || sp.guidance === 'lockon' ? 'atgm' : 'pgm');

/** Armory numbers for a store (class defaults with its own overrides). */
export function storeInfo(sp: MissileSpec) {
  const R = ROLES[roleOf(sp)];
  return { role: R, mount: sp.mount ?? R.mount, env: sp.env ?? R.env, cost: sp.cost ?? R.cost, perStation: sp.perStation ?? R.perStation, look: R.look };
}

// ------------------------------------------------------------------------------------------ catalogue
// Air-to-air
const IR = (id: string, name: string, cmResist: number, turn = 0.95, range = 3800) => missile('srAAM', id, name, { cmResist, turn, range });
const RAD = (id: string, name: string, range = 8500, speed = 760, turn = 0.5, cmResist = 0.5) => missile('mrAAM', id, name, { range, speed, turn, cmResist });
const LR = (id: string, name: string, range: number, speed: number, turn: number, cmResist: number) => missile('lrAAM', id, name, { range, speed, turn, cmResist });
export const AAM = {
  AIM9X: IR('aim9x', 'AIM-9X', 0.72), AIM9M: IR('aim9m', 'AIM-9M', 0.55, 0.85, 3500), IRIST: IR('irist', 'IRIS-T', 0.7), R74: IR('r74', 'R-74M2', 0.68),
  R73: IR('r73', 'R-73', 0.55, 0.9), PL10: IR('pl10', 'PL-10', 0.7), MICAIR: IR('micair', 'MICA IR', 0.65, 0.9), MAGIC: IR('magic', 'Magic II', 0.45, 0.85, 3200),
  AIM120: RAD('aim120', 'AIM-120D'), METEOR: RAD('meteor', 'Meteor', 9500, 820, 0.48, 0.6), R77: RAD('r77', 'R-77-1', 8000, 740), R77M: RAD('r77m', 'R-77M', 9000, 780, 0.5, 0.58),
  PL15: RAD('pl15', 'PL-15', 9500, 800, 0.47, 0.55), MICAEM: RAD('micaem', 'MICA EM', 7000, 720, 0.6, 0.5), AIM7: RAD('aim7', 'AIM-7M', 6500, 700, 0.45, 0.3),
  AIM54: LR('aim54', 'AIM-54C Phoenix', 12000, 820, 0.35, 0.4), R37: LR('r37', 'R-37M', 13000, 880, 0.32, 0.45),
};
// Air-to-ground and anti-ship stores
export const AGM = (id: string, name: string, dmg = 260, pen = 700) => missile('pgm', id, name, { dmg, pen });
export const GBU = (id: string, name: string, dmg = 600, radius = 26, o: Partial<MissileSpec> = {}) => missile('glideBomb', id, name, { dmg, radius, ...o });
/** Air-launched light anti-ship missiles keep the stronger aids they were given for air launch (bigger, faster salvos). */
export const ASHM_AIR = (id: string, name: string, o: Partial<MissileSpec> = {}) => missile('lightAShM', id, name, { range: 9000, dmg: 1400, life: 40, motor: 40, aids: { ecm: 0.55, sprintAt: 4500, hard: 3, weave: 34 }, ...o });
export const HEAVY_AIR = (id: string, name: string, o: Partial<MissileSpec> = {}) => missile('heavyAShM', id, name, o);
export const FAST_AIR = (id: string, name: string, o: Partial<MissileSpec> = {}) => missile('fastAShM', id, name, o);
/** Ship-launched anti-ship missiles: bigger booster and the ship's own fire control (wide launch cone). */
export const ASHM_SHIP = (role: 'lightAShM' | 'heavyAShM' | 'fastAShM', id: string, name: string, o: Partial<MissileSpec> = {}) =>
  missile(role, id, name, { range: 10000, dmg: 1500, cone: 3.2, life: 45, motor: 45, size: 2, ...o });
export const SAM = (id: string, name: string, range = 9000, speed = 900) => missile('sam', id, name, { range, speed });

/** Small diameter bomb: light, four to a rack. The F-15EX preset carries this same definition. */
export const SDB = GBU('gbu39', 'GBU-39 SDB', 300, 14, { cost: 0.7, perStation: 4, env: [1.8, 0.19, 0.2] });
/** Stores that no factory preset carries but the armory offers (so every configuration has an aircraft store). */
/**
 * The missiles of the older airframes. They are in the armory for everybody, but automatic loadouts hang one only where
 * the airframe's own table names it (LEGACY), so a Su-57 flown by the AI never turns up with an R-3S.
 */
const PERIOD_AAM: MissileSpec[] = [
  IR('aim9b', 'AIM-9B', 0.2, 0.6, 2400), IR('aim9d', 'AIM-9D', 0.3, 0.7, 2900), IR('aim9j', 'AIM-9J', 0.35, 0.75, 2800), IR('aim9l', 'AIM-9L', 0.48, 0.85, 3400),
  IR('aim4d', 'AIM-4D Falcon', 0.28, 0.65, 2600), IR('aim4g', 'AIM-4G Falcon', 0.3, 0.65, 2900), IR('rb28', 'Rb 28 Falcon', 0.28, 0.65, 2600), IR('redtop', 'Red Top', 0.4, 0.7, 3300),
  IR('r3s', 'R-3S', 0.2, 0.6, 2400), IR('r60', 'R-60M', 0.45, 0.92, 2500),
  RAD('aim4f', 'AIM-4F Falcon', 3800, 720, 0.45, 0.25), RAD('rb27', 'Rb 27 Falcon', 3800, 720, 0.45, 0.25), RAD('aim7e', 'AIM-7E', 5500, 700, 0.38, 0.22),
  // one on the centreline, as the Mirage III carried it
  missile('mrAAM', 'r530', 'R.530', { range: 5200, speed: 700, turn: 0.36, cmResist: 0.25, mount: ['belly', 'fus'] }), RAD('super530', 'Super 530F', 7000, 800, 0.42, 0.38),
  RAD('rs2us', 'RS-2US', 3000, 640, 0.35, 0.3), RAD('r8mr', 'R-8MR', 4200, 680, 0.34, 0.22), RAD('r98', 'R-98MR', 5000, 700, 0.36, 0.25), RAD('k9', 'K-9-155', 4200, 720, 0.34, 0.22),
  RAD('r4r', 'R-4R', 6000, 660, 0.3, 0.25), RAD('r24r', 'R-24R', 7000, 760, 0.42, 0.35), RAD('r27r', 'R-27R', 8000, 780, 0.47, 0.42), RAD('r40r', 'R-40RD', 8500, 860, 0.3, 0.32),
  LR('aim47', 'AIM-47A Falcon', 11500, 880, 0.3, 0.3),
  // the unguided rockets of the all-weather interceptors: used against aircraft, a near burst counts
  missile('rocketPod', 'ffar', 'Mk 4 FFAR 70mm', { dumb: true, rounds: 12, targets: 'any', dmg: 70, radius: 10, pen: 60, range: 2500, mount: ['tip', 'wing', 'wingIn', 'fus'] }),
  // the same missiles as the J-10A's (duelair.ts)
  missile('srAAM', 'pl8', 'PL-8', { cmResist: 0.55, turn: 0.9, range: 3600, nation: 'china' }), missile('mrAAM', 'pl12', 'PL-12', { range: 8200, speed: 750, turn: 0.5, cmResist: 0.5, nation: 'china' }),
];
export const LEGACY: ReadonlySet<string> = new Set(PERIOD_AAM.map((m) => m.id));
export const EXTRA_AIR_STORES: MissileSpec[] = [
  ...PERIOD_AAM,
  HEAVY_AIR('lrasm', 'AGM-158C LRASM'),
  FAST_AIR('yj12', 'YJ-12'),
  // unguided rocket pods: each pod fires its rockets two at a time
  missile('rocketPod', 'hydra70', 'LAU-61 Hydra 70', { dumb: true, rounds: 8 }),
  missile('rocketPod', 's8', 'B-8M1 S-8', { dumb: true, rounds: 8, dmg: 170, radius: 10, env: [2.7, 0.52, 0.52], cost: 2 }),
  // unguided bombs: two to a rack; the heavy ones one per station
  missile('ironBomb', 'mk82', 'Mk 82', { dumb: true, perStation: 2, cost: 1.2 }),
  missile('ironBomb', 'mk84', 'Mk 84', { dumb: true, dmg: 980, radius: 34, pen: 320, env: [3.3, 0.46, 0.64], cost: 3 }),
  missile('ironBomb', 'fab500', 'FAB-500 M-62', { dumb: true, dmg: 700, radius: 28, pen: 260, env: [2.5, 0.4, 0.6], cost: 2 }),
  // land-attack cruise missiles
  missile('cruise', 'jassm', 'AGM-158B JASSM-ER'),
  missile('cruise', 'kh101', 'Kh-101', { dmg: 1300, radius: 34, range: 13000, env: [7.4, 0.74, 3.1], cost: 8 }),
  missile('cruise', 'kd20', 'KD-20', { dmg: 1200, radius: 32, env: [6.4, 0.68, 2.8], cost: 7 }),
  // strategic weapons (game rules): only the T-4 and the H-6N carry them, one per sortie
  missile('nuke', 'nukebomb', 'Nuclear gravity bomb', { nuke: true, dumb: true, only: ['t4', 'h6n'], nation: 'neutral' }),
  missile('nuke', 'nukecm', 'Nuclear cruise missile', { nuke: true, only: ['t4', 'h6n'], nation: 'neutral', guidance: 'agm', speed: 300, motor: 70, life: 70, range: 12000, lockTime: 1.8, cone: 0.5, cmResist: 0.95, env: [6.0, 0.7, 2.2], cost: 10 }),
  // the Backfire's heavy supersonic anti-ship missile
  FAST_AIR('kh22', 'Kh-22', { dmg: 2300, radius: 26, speed: 640, env: [11.3, 0.92, 3.0], cost: 10 }),
  // four strike missiles, too long for the tandem fuselage stations, that smoke and decoys can also pull off target (their outside shapes: ext/strikemissiles)
  HEAVY_AIR('yj62', 'YJ-62', { soft: true, mount: ['wingIn', 'belly', 'bay'], speed: 265, dmg: 2000, cmResist: 0.65, env: [6.1, 0.54, 2.9], cost: 7, aids: { ecm: 0.52 } }),
  ASHM_AIR('yj8', 'YJ-8', { soft: true, mount: ['wing', 'wingIn', 'belly', 'bay'], speed: 290, range: 8000, dmg: 1250, cmResist: 0.45, env: [5.8, 0.36, 1.22], aids: { ecm: 0.35, sprintAt: 3500, hard: 2.2, weave: 28 } }),
  missile('cruise', 'rgm109c', 'RGM-109C', { soft: true, mount: ['wing', 'wingIn', 'belly', 'bay'], speed: 260, range: 12500, dmg: 1250, radius: 32, pen: 800, cmResist: 0.55, env: [5.56, 0.53, 2.62], cost: 7, aids: { ecm: 0.35, hard: 2.4 } }),
  missile('cruise', 'stormshadow', 'Storm Shadow', { soft: true, mount: ['wing', 'wingIn', 'belly', 'bay'], speed: 290, range: 11000, dmg: 1200, radius: 28, pen: 800, cmResist: 0.7, env: [5.1, 0.55, 3.0], cost: 6.5, aids: { ecm: 0.6 } }),
];
