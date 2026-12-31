// Per-variant tank geometry, the single source for the rendered model, the hitboxes, the turret pivot and the
// gun trunnion/muzzle used by the simulation. Units are metres; z forward, y up, x to the vehicle's LEFT
// (three.js right-handed frame seen from behind the vehicle), so the vehicle's right side is -x.
//
// Dimensions are approximate, commonly published figures (hull length, width over skirts, height to the turret
// roof, ground clearance, track width, road wheel count and diameter, barrel length). Turret plan outlines and hull
// profiles are game-art estimates from general knowledge of each vehicle, not measured engineering data. `ref`
// names the kind of public source such figures usually come from; none of these sources, drawings or photographs
// was opened while the models were built (2026-11-07), so silhouettes still need checking against references.

export type WheelPattern = 'dish' | 'holes' | 'ribbed' | 'rubber' | 'spoked';
export type TrackKind = 'pads' | 'steel';
export type TurretBody = 'faceted' | 'cast';
export type Exhaust = 'rearGrille' | 'rearLouvre' | 'leftFender' | 'turbineRear' | 'sideLouvre';

/** One horizontal ring of a turret loft: height above the hull deck and the right-hand half outline. */
export interface Ring { y: number; half: [number, number][] }
/** A wedge-shaped armour module on one side of the gun, mirrored to the other side (lofted triangle/quad rings). */
export interface Module { rings: Ring[]; mirror?: boolean }

export interface TankGeo {
  variant: string;
  ref: string;
  /** published figures used as targets: hull length, width over skirts, height to turret roof, length gun forward */
  pub: { L: number; W: number; H: number; overall: number };
  // hull
  L: number; W: number; clear: number; deck: number;
  /** side profile: height of the nose (upper/lower glacis joint), z-length of the upper and lower glacis */
  nose: number; upper: number; lower: number;
  /** rear plate: drop of its top edge below the deck and inward rake of its foot */
  rearDrop: number; rearRake: number;
  frontEngine?: boolean;
  // running gear
  trackW: number; wheels: number; wheelR: number; rollers: number; track: TrackKind; wheel: WheelPattern;
  /** wheel spacing: even, or in bogie pairs (Merkava) */
  spacing?: 'even' | 'pairs';
  /** sprocket and idler: [distance of the centre from the hull end, centre height, radius] */
  sprocket: [number, number, number]; idler: [number, number, number];
  /** skirt: armoured panels or Soviet-style rubber flaps; bottom edge height */
  skirt: 'armour' | 'rubber'; skirtBot: number;
  // turret
  ringZ: number; ringR: number;
  body: TurretBody;
  rings: Ring[];
  modules?: Module[];
  // gun: trunnion above the deck and ahead of the ring centre, barrel length from the breech face, calibre
  gunY: number; gunZ: number; barrel: number; cal: number;
  /** bore evacuator: centre as a share of the exposed barrel (0 = none) and its length; thermal sleeve sections; muzzle reference sensor */
  evac: number; evacLen: number; sleeve: number; mrs: boolean;
  mantlet: 'slot' | 'block' | 'round' | 'narrow';
  // identifying equipment (turret coordinates)
  cupola: { x: number; z: number; kind: 'cw' | 'peri' | 'ru' | 'low' };
  loader?: { x: number; z: number };
  gps: { x: number; z: number; kind: 'doghouse' | 'box' | 'ru' | 'flush' };
  cps?: { x: number; z: number; kind: 'mast' | 'drum' | 'ball' };
  smoke: { kind: 'west' | 'ru' | 'side'; n: number; z: number };
  exhaust: Exhaust;
  extras: string[];
}

const R = (y: number, ...half: [number, number][]): Ring => ({ y, half });

// Breech face to trunnion is taken as 0.9 m for every gun, so the muzzle sits barrel - 0.9 ahead of the trunnion.
export const BREECH = 0.9;

export const TANK_GEO: Record<string, TankGeo> = {
  // ------------------------------------------------------------------------------------------- United States
  m1a2: {
    variant: 'M1A2 SEP v2 Abrams', ref: 'US Army M1A2 fact data; TACOM drawings; army.mil/article/229437 turret photos',
    pub: { L: 7.93, W: 3.66, H: 2.44, overall: 9.83 },
    L: 7.93, W: 3.66, clear: 0.48, deck: 1.55, nose: 1.12, upper: 1.55, lower: 0.62, rearDrop: 0.06, rearRake: 0.18,
    trackW: 0.635, wheels: 7, wheelR: 0.318, rollers: 2, track: 'pads', wheel: 'holes',
    sprocket: [0.42, 0.66, 0.33], idler: [0.5, 0.52, 0.3], skirt: 'armour', skirtBot: 0.6,
    ringZ: 0.0, ringR: 1.08, body: 'faceted',
    // flat-faced special-armour turret: shallow-V front cheeks, sides leaning in, long bustle
    rings: [
      R(0.02, [0, 1.98], [0.42, 1.98], [1.72, 1.72], [1.86, 0.9], [1.84, -1.3], [1.66, -2.9], [0, -2.98]),
      R(0.89, [0, 1.74], [0.4, 1.74], [1.52, 1.5], [1.66, 0.85], [1.66, -1.3], [1.5, -2.84], [0, -2.92]),
    ],
    gunY: 0.44, gunZ: 1.5, barrel: 5.28, cal: 120, evac: 0.48, evacLen: 0.62, sleeve: 4, mrs: true, mantlet: 'slot',
    cupola: { x: -0.68, z: 0.0, kind: 'cw' }, loader: { x: 0.68, z: 0.1 }, gps: { x: -0.95, z: 1.25, kind: 'doghouse' }, cps: { x: 0.55, z: -0.75, kind: 'drum' },
    smoke: { kind: 'west', n: 6, z: 1.15 }, exhaust: 'rearGrille', extras: ['bustleRack', 'sideBoxes', 'trophyless', 'tusk'],
  },
  // ------------------------------------------------------------------------------------------- Germany / Sweden
  leo2a7: {
    variant: 'Leopard 2A7 (L55A1)', ref: 'KMW published data; Bundeswehr 2A7 photo sets; 2A5/2A6 turret drawings',
    pub: { L: 7.72, W: 3.75, H: 2.48, overall: 10.97 },
    L: 7.72, W: 3.75, clear: 0.54, deck: 1.58, nose: 1.18, upper: 1.05, lower: 0.72, rearDrop: 0.05, rearRake: 0.05,
    trackW: 0.635, wheels: 7, wheelR: 0.35, rollers: 4, track: 'pads', wheel: 'dish',
    sprocket: [0.4, 0.7, 0.33], idler: [0.42, 0.72, 0.3], skirt: 'armour', skirtBot: 0.62,
    ringZ: 0.15, ringR: 1.1, body: 'faceted',
    rings: [
      R(0.02, [0, 1.76], [0.44, 1.76], [1.62, 1.66], [1.78, 0.9], [1.76, -1.55], [1.6, -2.62], [0, -2.66]),
      R(0.86, [0, 1.7], [0.42, 1.7], [1.52, 1.6], [1.68, 0.9], [1.66, -1.55], [1.5, -2.56], [0, -2.6]),
    ],
    // spaced wedge armour over each cheek: sharp in plan and sloping back from the base to the roof
    modules: [{ mirror: true, rings: [
      R(0.05, [-0.47, 2.72], [-1.72, 1.7], [-0.47, 1.78]),
      R(0.84, [-0.47, 2.0], [-1.62, 1.62], [-0.47, 1.72]),
    ] }],
    gunY: 0.46, gunZ: 1.32, barrel: 6.6, cal: 120, evac: 0.38, evacLen: 0.66, sleeve: 5, mrs: true, mantlet: 'block',
    cupola: { x: -0.7, z: -0.35, kind: 'peri' }, loader: { x: 0.72, z: -0.15 }, gps: { x: -0.95, z: 1.25, kind: 'box' }, cps: { x: -0.45, z: -0.05, kind: 'mast' },
    smoke: { kind: 'side', n: 8, z: -0.4 }, exhaust: 'rearLouvre', extras: ['rws', 'sideModules', 'bustleRack', 'ac'],
  },
  strv122: {
    variant: 'Stridsvagn 122 (Leopard 2A5 derivative, L44)', ref: 'Swedish Army Strv 122 data; Leopard 2A5 drawings; Strv 122 roof-armour photographs',
    pub: { L: 7.72, W: 3.75, H: 2.5, overall: 9.97 },
    L: 7.72, W: 3.75, clear: 0.54, deck: 1.58, nose: 1.18, upper: 1.05, lower: 0.72, rearDrop: 0.05, rearRake: 0.05,
    trackW: 0.635, wheels: 7, wheelR: 0.35, rollers: 4, track: 'pads', wheel: 'dish',
    sprocket: [0.4, 0.7, 0.33], idler: [0.42, 0.72, 0.3], skirt: 'armour', skirtBot: 0.6,
    ringZ: 0.15, ringR: 1.1, body: 'faceted',
    rings: [
      R(0.02, [0, 1.76], [0.44, 1.76], [1.62, 1.66], [1.78, 0.9], [1.76, -1.55], [1.6, -2.62], [0, -2.66]),
      R(0.86, [0, 1.7], [0.42, 1.7], [1.52, 1.6], [1.68, 0.9], [1.66, -1.55], [1.5, -2.56], [0, -2.6]),
    ],
    modules: [{ mirror: true, rings: [
      R(0.05, [-0.47, 2.7], [-1.72, 1.7], [-0.47, 1.78]),
      R(0.84, [-0.47, 1.98], [-1.62, 1.62], [-0.47, 1.72]),
    ] }],
    gunY: 0.46, gunZ: 1.32, barrel: 5.28, cal: 120, evac: 0.46, evacLen: 0.6, sleeve: 4, mrs: true, mantlet: 'block',
    cupola: { x: -0.7, z: -0.35, kind: 'peri' }, loader: { x: 0.72, z: -0.15 }, gps: { x: -0.95, z: 1.25, kind: 'box' }, cps: { x: -0.45, z: -0.05, kind: 'mast' },
    smoke: { kind: 'side', n: 8, z: -0.4 }, exhaust: 'rearLouvre', extras: ['roofArmour', 'bustleRack', 'heavySkirt'],
  },
  // ------------------------------------------------------------------------------------------- United Kingdom
  chally2: {
    variant: 'Challenger 2 (L30A1 rifled gun)', ref: 'British Army Challenger 2 data; Tank Museum CR2 photographs',
    pub: { L: 8.33, W: 3.52, H: 2.49, overall: 11.55 },
    L: 8.33, W: 3.52, clear: 0.5, deck: 1.62, nose: 1.2, upper: 1.25, lower: 0.62, rearDrop: 0.08, rearRake: 0.1,
    trackW: 0.635, wheels: 6, wheelR: 0.35, rollers: 4, track: 'pads', wheel: 'dish',
    sprocket: [0.42, 0.7, 0.33], idler: [0.5, 0.66, 0.3], skirt: 'armour', skirtBot: 0.62,
    ringZ: 0.05, ringR: 1.08, body: 'faceted',
    // Chobham turret: near-vertical lower front, steeply raked upper front, flat sides
    rings: [
      R(0.02, [0, 1.95], [0.36, 1.95], [1.52, 1.82], [1.68, 0.85], [1.68, -1.3], [1.58, -2.42], [0, -2.48]),
      R(0.4, [0, 2.0], [0.36, 2.0], [1.56, 1.86], [1.7, 0.85], [1.7, -1.3], [1.6, -2.42], [0, -2.48]),
      R(0.88, [0, 1.42], [0.36, 1.42], [1.4, 1.32], [1.56, 0.7], [1.6, -1.3], [1.5, -2.38], [0, -2.44]),
    ],
    gunY: 0.46, gunZ: 1.55, barrel: 6.6, cal: 120, evac: 0.36, evacLen: 0.62, sleeve: 4, mrs: true, mantlet: 'narrow',
    cupola: { x: -0.66, z: -0.1, kind: 'peri' }, loader: { x: 0.68, z: 0.0 }, gps: { x: -0.9, z: 1.05, kind: 'box' }, cps: { x: -0.38, z: 0.7, kind: 'drum' },
    smoke: { kind: 'west', n: 5, z: 1.0 }, exhaust: 'rearGrille', extras: ['togs', 'bustleRack', 'sideBoxes', 'fuelRear'],
  },
  // ------------------------------------------------------------------------------------------- France / Italy
  leclerc: {
    variant: 'Leclerc (CN120-26/52)', ref: 'Nexter Leclerc data sheet; French Army photo library',
    pub: { L: 6.88, W: 3.71, H: 2.53, overall: 9.87 },
    L: 6.88, W: 3.71, clear: 0.5, deck: 1.56, nose: 1.15, upper: 1.1, lower: 0.6, rearDrop: 0.06, rearRake: 0.08,
    trackW: 0.635, wheels: 6, wheelR: 0.33, rollers: 4, track: 'pads', wheel: 'dish',
    sprocket: [0.38, 0.68, 0.31], idler: [0.44, 0.66, 0.29], skirt: 'armour', skirtBot: 0.58,
    ringZ: 0.35, ringR: 1.05, body: 'faceted',
    // compact modular-armour front, vertical sides and the long autoloader bustle
    rings: [
      R(0.02, [0, 1.48], [0.4, 1.48], [1.48, 1.42], [1.72, 0.85], [1.7, -1.85], [1.56, -3.02], [0, -3.06]),
      R(0.97, [0, 1.32], [0.4, 1.32], [1.38, 1.26], [1.6, 0.8], [1.6, -1.85], [1.46, -2.96], [0, -3.0]),
    ],
    modules: [{ mirror: true, rings: [
      R(0.08, [-0.42, 1.78], [-1.5, 1.52], [-1.5, 1.38], [-0.42, 1.44]),
      R(0.9, [-0.42, 1.62], [-1.42, 1.4], [-1.42, 1.26], [-0.42, 1.3]),
    ] }],
    gunY: 0.5, gunZ: 0.78, barrel: 6.24, cal: 120, evac: 0, evacLen: 0, sleeve: 5, mrs: true, mantlet: 'block',
    cupola: { x: -0.62, z: -0.25, kind: 'peri' }, gps: { x: 0.85, z: 0.95, kind: 'box' }, cps: { x: -0.7, z: 0.55, kind: 'ball' },
    smoke: { kind: 'side', n: 9, z: -0.2 }, exhaust: 'rearGrille', extras: ['bustleRack', 'galix'],
  },
  ariete: {
    variant: 'C1 Ariete', ref: 'Esercito Italiano Ariete data; Oto Melara/Iveco publicity photographs',
    pub: { L: 7.59, W: 3.61, H: 2.5, overall: 9.67 },
    L: 7.59, W: 3.61, clear: 0.44, deck: 1.6, nose: 1.15, upper: 1.15, lower: 0.62, rearDrop: 0.06, rearRake: 0.1,
    trackW: 0.62, wheels: 7, wheelR: 0.34, rollers: 4, track: 'pads', wheel: 'dish',
    sprocket: [0.4, 0.68, 0.32], idler: [0.44, 0.66, 0.3], skirt: 'armour', skirtBot: 0.58,
    ringZ: 0.05, ringR: 1.07, body: 'faceted',
    rings: [
      R(0.02, [0, 1.95], [0.46, 1.95], [1.55, 1.85], [1.72, 1.3], [1.72, -1.5], [1.6, -2.5], [0, -2.55]),
      R(0.9, [0, 1.74], [0.44, 1.74], [1.45, 1.64], [1.6, 1.24], [1.62, -1.5], [1.5, -2.45], [0, -2.5]),
    ],
    gunY: 0.45, gunZ: 1.5, barrel: 5.28, cal: 120, evac: 0.5, evacLen: 0.6, sleeve: 4, mrs: true, mantlet: 'slot',
    cupola: { x: -0.66, z: -0.2, kind: 'peri' }, loader: { x: 0.68, z: 0.0 }, gps: { x: -0.95, z: 1.15, kind: 'box' }, cps: { x: -0.4, z: 0.55, kind: 'drum' },
    smoke: { kind: 'west', n: 4, z: 1.0 }, exhaust: 'rearLouvre', extras: ['bustleRack'],
  },
  // ------------------------------------------------------------------------------------------- Russia
  t90m: {
    variant: 'T-90M Proryv', ref: 'UVZ published data; 2020+ T-90M photographs (welded turret, Relikt, new bustle)',
    pub: { L: 6.86, W: 3.78, H: 2.23, overall: 9.63 },
    L: 6.86, W: 3.78, clear: 0.49, deck: 1.43, nose: 0.88, upper: 1.75, lower: 0.5, rearDrop: 0.08, rearRake: 0.12,
    trackW: 0.58, wheels: 6, wheelR: 0.375, rollers: 3, track: 'steel', wheel: 'ribbed',
    sprocket: [0.36, 0.62, 0.32], idler: [0.4, 0.56, 0.3], skirt: 'rubber', skirtBot: 0.5,
    ringZ: 0.32, ringR: 1.0, body: 'faceted',
    // welded turret: steep, angled front cheeks, low roof and the large welded bustle of the M upgrade
    rings: [
      R(0.02, [0, 1.42], [0.36, 1.42], [1.24, 1.08], [1.58, 0.3], [1.55, -0.95], [1.3, -2.1], [0, -2.16]),
      R(0.45, [0, 1.25], [0.36, 1.25], [1.16, 0.98], [1.5, 0.28], [1.48, -0.95], [1.26, -2.08], [0, -2.14]),
      R(0.76, [0, 0.82], [0.34, 0.82], [1.0, 0.66], [1.26, 0.18], [1.26, -0.95], [1.1, -2.02], [0, -2.06]),
    ],
    // Relikt cassettes on the front arc, forming the chevron that points forward
    modules: [{ mirror: true, rings: [
      R(0.08, [-0.4, 2.12], [-1.62, 0.95], [-1.56, 0.45], [-0.4, 1.38]),
      R(0.62, [-0.4, 1.7], [-1.48, 0.8], [-1.44, 0.4], [-0.4, 1.22]),
    ] }],
    gunY: 0.4, gunZ: 0.95, barrel: 6.0, cal: 125, evac: 0.62, evacLen: 0.55, sleeve: 4, mrs: true, mantlet: 'round',
    cupola: { x: -0.62, z: -0.1, kind: 'ru' }, loader: { x: 0.55, z: -0.25 }, gps: { x: 0.85, z: 0.55, kind: 'ru' }, cps: { x: -0.4, z: 0.45, kind: 'ball' },
    smoke: { kind: 'ru', n: 6, z: 0.6 }, exhaust: 'leftFender', extras: ['hullEra', 'roofEra', 'bustleRack', 'log', 'slatRear'],
  },
  t80bvm: {
    variant: 'T-80BVM (2017)', ref: 'Omsktransmash data; T-80BVM parade photographs (Relikt, rubber-tyred wheels)',
    pub: { L: 7.01, W: 3.58, H: 2.2, overall: 9.65 },
    L: 7.01, W: 3.58, clear: 0.45, deck: 1.42, nose: 0.88, upper: 1.8, lower: 0.5, rearDrop: 0.05, rearRake: 0.08,
    trackW: 0.58, wheels: 6, wheelR: 0.335, rollers: 5, track: 'pads', wheel: 'rubber',
    sprocket: [0.36, 0.6, 0.31], idler: [0.42, 0.54, 0.3], skirt: 'rubber', skirtBot: 0.48,
    ringZ: 0.3, ringR: 0.98, body: 'cast',
    // cast dome (front radius, side radius, rear radius per ring)
    rings: [
      R(0.02, [1.32, 0], [1.56, 0], [1.42, 0]),
      R(0.32, [1.25, 0], [1.48, 0], [1.36, 0]),
      R(0.56, [1.02, 0], [1.28, 0], [1.2, 0]),
      R(0.72, [0.68, 0], [0.92, 0], [0.9, 0]),
      R(0.78, [0.3, 0], [0.45, 0], [0.45, 0]),
    ],
    gunY: 0.38, gunZ: 0.75, barrel: 6.0, cal: 125, evac: 0.62, evacLen: 0.55, sleeve: 4, mrs: false, mantlet: 'round',
    cupola: { x: -0.58, z: -0.15, kind: 'ru' }, loader: { x: 0.55, z: -0.3 }, gps: { x: 0.82, z: 0.42, kind: 'ru' }, cps: { x: -0.25, z: 0.4, kind: 'ball' },
    smoke: { kind: 'ru', n: 8, z: 0.5 }, exhaust: 'turbineRear', extras: ['horseshoeEra', 'hullEra', 'roofEra', 'bustleRack', 'log', 'skirtEra'],
  },
  t72b3: {
    variant: 'T-72B3 (2016 model, Kontakt-5)', ref: 'UVZ T-72B3 data; Army-2016/2018 photographs',
    pub: { L: 6.86, W: 3.59, H: 2.19, overall: 9.53 },
    L: 6.86, W: 3.59, clear: 0.47, deck: 1.42, nose: 0.86, upper: 1.75, lower: 0.5, rearDrop: 0.08, rearRake: 0.12,
    trackW: 0.58, wheels: 6, wheelR: 0.375, rollers: 3, track: 'steel', wheel: 'ribbed',
    sprocket: [0.36, 0.62, 0.32], idler: [0.4, 0.56, 0.3], skirt: 'rubber', skirtBot: 0.52,
    ringZ: 0.3, ringR: 1.0, body: 'cast',
    rings: [
      R(0.02, [1.28, 0], [1.6, 0], [1.38, 0]),
      R(0.32, [1.22, 0], [1.52, 0], [1.3, 0]),
      R(0.56, [1.0, 0], [1.3, 0], [1.12, 0]),
      R(0.72, [0.66, 0], [0.94, 0], [0.82, 0]),
      R(0.78, [0.3, 0], [0.45, 0], [0.4, 0]),
    ],
    gunY: 0.38, gunZ: 0.72, barrel: 6.0, cal: 125, evac: 0.62, evacLen: 0.55, sleeve: 4, mrs: false, mantlet: 'round',
    cupola: { x: -0.58, z: -0.15, kind: 'ru' }, loader: { x: 0.55, z: -0.3 }, gps: { x: 0.82, z: 0.45, kind: 'ru' }, cps: { x: -0.2, z: 0.45, kind: 'ball' },
    smoke: { kind: 'ru', n: 8, z: 0.5 }, exhaust: 'leftFender', extras: ['horseshoeEra', 'hullEra', 'roofEra', 'drums', 'log'],
  },
  // ------------------------------------------------------------------------------------------- China
  type99a: {
    variant: 'ZTZ-99A', ref: 'PLA Daily / CCTV ZTZ-99A photographs; 2015 parade imagery (arrowhead ERA, dazzler)',
    pub: { L: 7.6, W: 3.5, H: 2.37, overall: 11.0 },
    L: 7.6, W: 3.5, clear: 0.5, deck: 1.5, nose: 0.95, upper: 1.75, lower: 0.55, rearDrop: 0.06, rearRake: 0.1,
    trackW: 0.6, wheels: 6, wheelR: 0.36, rollers: 3, track: 'pads', wheel: 'dish',
    sprocket: [0.38, 0.66, 0.32], idler: [0.42, 0.62, 0.3], skirt: 'armour', skirtBot: 0.6,
    ringZ: 0.35, ringR: 1.0, body: 'faceted',
    rings: [
      R(0.02, [0, 1.58], [0.42, 1.58], [1.42, 1.32], [1.68, 0.6], [1.64, -1.5], [1.4, -2.6], [0, -2.64]),
      R(0.88, [0, 1.42], [0.4, 1.42], [1.32, 1.2], [1.54, 0.58], [1.52, -1.5], [1.3, -2.54], [0, -2.58]),
    ],
    // arrowhead: very sharp modules forward of each cheek
    modules: [{ mirror: true, rings: [
      R(0.05, [-0.44, 2.82], [-1.66, 1.02], [-0.44, 1.6]),
      R(0.84, [-0.44, 2.05], [-1.5, 0.98], [-0.44, 1.45]),
    ] }],
    gunY: 0.44, gunZ: 1.18, barrel: 6.25, cal: 125, evac: 0.58, evacLen: 0.58, sleeve: 4, mrs: true, mantlet: 'block',
    cupola: { x: -0.66, z: -0.2, kind: 'low' }, loader: { x: 0.66, z: -0.1 }, gps: { x: 0.9, z: 0.95, kind: 'box' }, cps: { x: -0.55, z: 0.6, kind: 'ball' },
    smoke: { kind: 'side', n: 10, z: 0.2 }, exhaust: 'leftFender', extras: ['dazzler', 'hullEra', 'bustleRack', 'sideTurretEra'],
  },
  type96b: {
    variant: 'ZTZ-96B', ref: 'PLA ZTZ-96B photographs (Tank Biathlon 2016-2019)',
    pub: { L: 6.6, W: 3.37, H: 2.3, overall: 9.9 },
    L: 6.6, W: 3.37, clear: 0.48, deck: 1.45, nose: 0.88, upper: 1.65, lower: 0.5, rearDrop: 0.08, rearRake: 0.12,
    trackW: 0.58, wheels: 6, wheelR: 0.375, rollers: 3, track: 'steel', wheel: 'ribbed',
    sprocket: [0.36, 0.62, 0.32], idler: [0.4, 0.56, 0.3], skirt: 'rubber', skirtBot: 0.52,
    ringZ: 0.25, ringR: 0.98, body: 'faceted',
    rings: [
      R(0.02, [0, 1.35], [0.38, 1.35], [1.28, 1.05], [1.54, 0.3], [1.5, -1.2], [1.2, -2.0], [0, -2.05]),
      R(0.82, [0, 1.08], [0.36, 1.08], [1.12, 0.84], [1.34, 0.28], [1.3, -1.2], [1.04, -1.95], [0, -2.0]),
    ],
    // FY ERA 'ears' on the turret front
    modules: [{ mirror: true, rings: [
      R(0.1, [-0.4, 2.0], [-1.36, 1.06], [-0.4, 1.35]),
      R(0.64, [-0.4, 1.55], [-1.22, 0.95], [-0.4, 1.22]),
    ] }],
    gunY: 0.42, gunZ: 1.05, barrel: 6.0, cal: 125, evac: 0.6, evacLen: 0.55, sleeve: 4, mrs: false, mantlet: 'round',
    cupola: { x: -0.58, z: -0.25, kind: 'low' }, loader: { x: 0.56, z: -0.3 }, gps: { x: 0.8, z: 0.6, kind: 'box' },
    smoke: { kind: 'side', n: 8, z: 0.1 }, exhaust: 'leftFender', extras: ['hullEra', 'bustleRack', 'drums', 'log'],
  },
  // ------------------------------------------------------------------------------------------- Japan / Korea
  type10: {
    variant: 'Type 10', ref: 'JGSDF / MHI Type 10 data and photographs',
    pub: { L: 6.91, W: 3.24, H: 2.3, overall: 9.42 },
    L: 6.91, W: 3.24, clear: 0.45, deck: 1.45, nose: 1.08, upper: 1.15, lower: 0.62, rearDrop: 0.05, rearRake: 0.08,
    trackW: 0.55, wheels: 5, wheelR: 0.33, rollers: 2, track: 'pads', wheel: 'dish',
    sprocket: [0.38, 0.64, 0.3], idler: [0.44, 0.62, 0.28], skirt: 'armour', skirtBot: 0.56,
    ringZ: 0.15, ringR: 0.98, body: 'faceted',
    // modular armour: slight V in plan, faceted side modules, long bustle
    rings: [
      R(0.02, [0, 1.95], [0.42, 1.95], [1.4, 1.72], [1.56, 1.15], [1.55, -1.55], [1.4, -2.5], [0, -2.55]),
      R(0.86, [0, 1.74], [0.42, 1.74], [1.3, 1.54], [1.46, 1.12], [1.45, -1.55], [1.3, -2.45], [0, -2.5]),
    ],
    gunY: 0.44, gunZ: 1.5, barrel: 5.28, cal: 120, evac: 0.5, evacLen: 0.55, sleeve: 4, mrs: true, mantlet: 'slot',
    cupola: { x: -0.6, z: -0.3, kind: 'peri' }, loader: { x: 0.6, z: -0.3 }, gps: { x: -0.85, z: 1.2, kind: 'box' }, cps: { x: 0.55, z: 0.75, kind: 'drum' },
    smoke: { kind: 'side', n: 8, z: -0.1 }, exhaust: 'sideLouvre', extras: ['bustleRack', 'sideModules'],
  },
  type90: {
    variant: 'Type 90', ref: 'JGSDF / MHI Type 90 data and photographs',
    pub: { L: 7.5, W: 3.4, H: 2.34, overall: 9.8 },
    L: 7.5, W: 3.4, clear: 0.45, deck: 1.45, nose: 1.1, upper: 1.2, lower: 0.62, rearDrop: 0.05, rearRake: 0.08,
    trackW: 0.6, wheels: 6, wheelR: 0.33, rollers: 3, track: 'pads', wheel: 'dish',
    sprocket: [0.4, 0.66, 0.31], idler: [0.44, 0.64, 0.29], skirt: 'armour', skirtBot: 0.56,
    ringZ: 0.05, ringR: 1.02, body: 'faceted',
    // very boxy: vertical front and sides, square bustle
    rings: [
      R(0.02, [0, 2.0], [0.48, 2.0], [1.58, 2.0], [1.7, 1.82], [1.7, -1.6], [1.6, -2.56], [0, -2.6]),
      R(0.9, [0, 1.92], [0.48, 1.92], [1.54, 1.92], [1.66, 1.76], [1.66, -1.6], [1.56, -2.52], [0, -2.56]),
    ],
    gunY: 0.46, gunZ: 1.58, barrel: 5.28, cal: 120, evac: 0.5, evacLen: 0.6, sleeve: 4, mrs: true, mantlet: 'slot',
    cupola: { x: -0.66, z: -0.2, kind: 'peri' }, loader: { x: 0.66, z: -0.1 }, gps: { x: -0.98, z: 1.3, kind: 'box' }, cps: { x: 0.55, z: 0.85, kind: 'drum' },
    smoke: { kind: 'side', n: 6, z: -0.1 }, exhaust: 'sideLouvre', extras: ['bustleRack', 'lrf'],
  },
  k2: {
    variant: 'K2 Black Panther (CN08 L55)', ref: 'Hyundai Rotem K2 data; ROK Army photographs',
    pub: { L: 7.5, W: 3.6, H: 2.4, overall: 10.8 },
    L: 7.5, W: 3.6, clear: 0.46, deck: 1.52, nose: 1.12, upper: 1.2, lower: 0.62, rearDrop: 0.05, rearRake: 0.08,
    trackW: 0.6, wheels: 6, wheelR: 0.34, rollers: 3, track: 'pads', wheel: 'dish',
    sprocket: [0.4, 0.68, 0.32], idler: [0.44, 0.66, 0.3], skirt: 'armour', skirtBot: 0.58,
    ringZ: 0.15, ringR: 1.05, body: 'faceted',
    // pointed wedge front faces and sloped sides, very long bustle
    rings: [
      R(0.02, [0, 2.15], [0.44, 2.12], [1.56, 1.42], [1.76, 0.75], [1.72, -1.7], [1.55, -2.92], [0, -2.96]),
      R(0.88, [0, 1.75], [0.42, 1.72], [1.44, 1.28], [1.6, 0.75], [1.58, -1.7], [1.45, -2.86], [0, -2.9]),
    ],
    gunY: 0.44, gunZ: 1.38, barrel: 6.6, cal: 120, evac: 0.38, evacLen: 0.62, sleeve: 5, mrs: true, mantlet: 'slot',
    cupola: { x: -0.68, z: -0.3, kind: 'peri' }, loader: { x: 0.68, z: -0.2 }, gps: { x: -0.98, z: 1.1, kind: 'box' }, cps: { x: 0.5, z: 0.6, kind: 'mast' },
    smoke: { kind: 'side', n: 8, z: -0.2 }, exhaust: 'rearLouvre', extras: ['radar', 'bustleRack', 'mws'],
  },
  // ------------------------------------------------------------------------------------------- Israel
  merkava4: {
    variant: 'Merkava Mk 4', ref: 'IDF / MANTAK Merkava 4 data; Yad La-Shiryon photographs',
    pub: { L: 7.6, W: 3.72, H: 2.66, overall: 9.04 },
    L: 7.6, W: 3.72, clear: 0.53, deck: 1.7, nose: 0.98, upper: 2.75, lower: 0.62, rearDrop: 0.35, rearRake: 0.25, frontEngine: true,
    trackW: 0.66, wheels: 6, wheelR: 0.395, rollers: 4, track: 'pads', wheel: 'spoked', spacing: 'pairs',
    sprocket: [0.38, 0.72, 0.33], idler: [0.4, 0.7, 0.31], skirt: 'armour', skirtBot: 0.66,
    ringZ: -0.85, ringR: 1.05, body: 'faceted',
    // long, low wedge with a sharp nose, flat sloped roof, bustle with ball-and-chain curtain
    rings: [
      R(0.04, [0, 3.2], [0.36, 3.12], [1.52, 1.0], [1.7, -0.5], [1.66, -1.85], [1.4, -2.36], [0, -2.4]),
      R(0.38, [0, 2.86], [0.36, 2.8], [1.55, 0.95], [1.72, -0.5], [1.68, -1.85], [1.42, -2.36], [0, -2.4]),
      // roof at 0.96 m above the deck: 2.66 m to the turret roof, the published height (was 0.78, 6.8% low)
      R(0.96, [0, 1.6], [0.36, 1.58], [1.36, 0.55], [1.54, -0.5], [1.5, -1.82], [1.26, -2.3], [0, -2.34]),
    ],
    gunY: 0.46, gunZ: 1.75, barrel: 5.28, cal: 120, evac: 0.5, evacLen: 0.6, sleeve: 4, mrs: true, mantlet: 'narrow',
    cupola: { x: -0.66, z: -0.6, kind: 'peri' }, loader: { x: 0.66, z: -0.5 }, gps: { x: -0.95, z: 0.55, kind: 'flush' }, cps: { x: -0.55, z: 0.1, kind: 'mast' },
    smoke: { kind: 'side', n: 6, z: -0.6 }, exhaust: 'sideLouvre', extras: ['chains', 'bustleRack', 'rearDoor', 'trophy'],
  },
};

/** Dome outline at one ring of a cast turret: [front, side, rear] radii -> closed loop (right half first). */
export function domeHalf(r: [number, number][], n = 12): [number, number][] {
  const [rf, rs, rr] = [r[0][0], r[1][0], r[2][0]];
  const out: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI; // 0 = front, PI = rear, right-hand half (x <= 0)
    const c = Math.cos(a), s = Math.sin(a);
    // superellipse-ish blend: blunt at the sides, rounder at the front
    const rz = c >= 0 ? rf : rr;
    out.push([-rs * Math.sign(s) * Math.pow(Math.abs(s), 0.85), rz * Math.sign(c) * Math.pow(Math.abs(c), 0.9)]);
  }
  return out;
}

/** Half outline of a ring as drawn (cast domes expand their three radii). */
export function ringHalf(g: TankGeo, r: Ring): [number, number][] {
  if (g.body === 'cast') return domeHalf(r.half);
  // faceted outlines are written with +x; the vehicle's right side is -x
  return r.half.map(([x, z]) => [-Math.abs(x), z] as [number, number]);
}

/** Turret extents in turret coordinates (x half width, z front, z rear, height). */
export function turretExtent(g: TankGeo) {
  let xm = 0, zf = -99, zr = 99, h = 0;
  for (const r of g.rings) {
    for (const [x, z] of ringHalf(g, r)) { xm = Math.max(xm, Math.abs(x)); zf = Math.max(zf, z); zr = Math.min(zr, z); }
    h = Math.max(h, r.y);
  }
  return { xm, zf, zr, h };
}

/** Height of the top of the track run (the sponson/fender line sits just above it). */
export function trackTop(g: TankGeo, th = 0.09) {
  return Math.max(g.sprocket[1] + g.sprocket[2], g.idler[1] + g.idler[2], 2 * g.wheelR + th) + th;
}
