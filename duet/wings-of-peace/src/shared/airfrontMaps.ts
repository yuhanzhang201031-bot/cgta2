// The two maps of the 1940 and 1945 air battles (airfront.ts). Playable 10 km sketches of the Dover strait and of
// Iwo Jima, squeezed and simplified: no survey data, built with the game's own map tools. They are registered by id only
// (MAP_BY_ID), so no other menu and no online room ever offers them.
// On the overview map +x is right and +z is down.
import { clamp, lerp, smoothstep } from './noise';
import { Surf, type MapDef, type WorldGen } from './world';

const gauss = (d: number, r: number) => Math.exp(-(d * d) / (r * r));
const S = Math.SQRT1_2;

/**
 * `flip` hands the two ends of the map to the other team, so whichever army the player picked (always team 0) starts
 * from its own coast. The ground is the same either way.
 */
interface Ends { a: 0 | 1; b: 0 | 1 }
const ends = (flip: boolean): Ends => (flip ? { a: 1, b: 0 } : { a: 0, b: 1 });

/** Aircraft that start in the air: a loose line abreast behind their own coast, heading for the other side. */
function airStart(g: WorldGen, team: 0 | 1, x: number, z: number, heading: number, y: number) {
  const px = Math.cos(heading), pz = -Math.sin(heading);
  for (const [o, up] of [[-900, 0], [0, 250], [900, 100]] as const) g.w.spawns[team].air.push({ x: x + px * o, z: z + pz * o, y: y + up, heading });
}

// ------------------------------------------------------------------------------------------------ the Channel
// u runs from the English side (upper left) to the French side (lower right), v along the strait.
const U = (x: number, z: number) => (x + z) * S, V = (x: number, z: number) => (x - z) * S;
const at = (u: number, v: number): [number, number] => [(u + v) * S, (u - v) * S];

function channel(g: WorldGen, e: Ends) {
  const n = g.n;
  // distance inland from each coast
  const kent = (u: number, v: number) => -1500 + n.fbm(v * 0.0007, 3.1, 3) * 420 - u;
  const calais = (u: number, v: number) => u - (1750 + n.fbm(v * 0.0006, 8.7, 3) * 380 - 520 * gauss(v + 3000, 900));
  g.heightField((x, z) => {
    const u = U(x, z), v = V(x, z);
    const floor = -34 + n.fbm(x * 0.0011, z * 0.0011, 3) * 12;
    let h = floor;
    const k = kent(u, v);
    if (k > -500) {
      // downland above white cliffs, broken by two valleys that run down to the sea
      const gap = Math.max(gauss(v - 250, 330), 0.85 * gauss(v + 2600, 260));
      const down = 62 + n.fbm(x * 0.0005, z * 0.0005, 4) * 55 + smoothstep(600, 3400, k) * 46;
      const top = lerp(down, 5, gap * (1 - smoothstep(500, 2400, k)));
      h = lerp(floor * smoothstep(0, -420, k), top, smoothstep(-14, 46, k));
    }
    const c = calais(u, v);
    if (c > -900) {
      // the far shore: dunes and flat fields, with one grey-white cape in the south-west
      const cape = gauss(v + 3000, 900);
      const land = 7 + n.fbm(x * 0.0009, z * 0.0009, 4) * 9 + smoothstep(900, 3600, c) * 26 + cape * 46 * (1 - smoothstep(1100, 2600, c));
      const beach = lerp(floor * smoothstep(0, -800, c), 2.5, smoothstep(-60, 40, c));
      h = Math.max(h, lerp(beach, land, smoothstep(lerp(60, -8, cape), lerp(320, 30, cape), c)));
    }
    // two sand banks in mid-channel stay just under water
    h = Math.max(h, floor + 30 * gauss((u - 260) / 1.0, 260) * gauss(v - 2300, 1500));
    return Math.min(h, h > -3 && k < -40 && c < -40 ? -3 : h);
  });
  const [ax, az] = at(-4000, 500), [bx, bz] = at(4150, 350);
  const along = Math.PI * 0.75; // both runways lie along the strait
  g.airfield(e.a, ax, az, along + 0.12, undefined, 1300, 260);
  g.airfield(e.b, bx, bz, along - 0.08, undefined, 1300, 200);
  // the English port sits in the larger valley mouth, the French one on the flat shore
  const [px, pz] = at(-1680, 250), [qx, qz] = at(2020, 900);
  g.harbor(px, pz, Math.PI * 0.75, 2, 3.5);
  g.harbor(qx, qz, -Math.PI * 0.25, 3, 3.5);
  // quays of the time: no container stacks, and small dockside cranes
  g.w.buildings = g.w.buildings.filter((b) => b.type !== 'container');
  for (const b of g.w.buildings) if (b.type === 'crane') { b.h = 20; b.w = 7; b.d = 14; }
  const towns: [number, number, number, number, number][] = [
    // u, v, radius, block, ground level (0: as found)
    [-2350, 250, 300, 75, 9], [-3300, -2300, 230, 75, 0], [-3000, 2700, 210, 72, 0], [-5200, -700, 190, 70, 0],
    [2650, 1150, 330, 80, 7], [3300, -1900, 220, 75, 0], [3100, 3300, 210, 72, 0], [5300, 1500, 200, 70, 0],
  ];
  for (const [u, v, r, b, y] of towns) { const [x, z] = at(u, v); g.town(x, z, r, u < 0 ? 0.7 : 0.86, b, 'village', y || undefined); }
  const road = (p: [number, number][], kind: 'road' | 'dirt' = 'road') => g.road(p.map(([u, v]) => at(u, v)), kind === 'road' ? 10 : 8, kind, 2, { maxGrade: 0.16 });
  road([[-2350, 520], [-2900, 900], [-3500, 1150]]);
  road([[-2350, -20], [-2700, -1000], [-3150, -2080]]);
  road([[-2550, 480], [-2800, 1500], [-2950, 2500]]);
  road([[-3420, -2100], [-4300, -1500], [-5050, -850]], 'dirt');
  road([[2800, 860], [3200, 700], [3600, 520]]);
  road([[2620, 830], [2900, -300], [3200, -1700]]);
  road([[2850, 1450], [3000, 2300], [3080, 3100]]);
  road([[4600, 700], [5000, 1100], [5150, 1400]], 'dirt');
  // the watch on the cliffs: low huts here, the tall lattice masts are drawn by airfrontScenery.ts
  const [mx, mz] = at(-2150, 1500);
  for (let i = 0; i < 3; i++) { const [x, z] = at(-2270, 1390 + i * 110); g.building(x, z, 16, 9, 5, Math.PI / 4, 'bunker', 0x6f7468); }
  { const [x, z] = at(-1840, 2050); g.building(x, z, 9, 9, 22, 0, 'lighthouse', 0xf2efe6); }
  { const [x, z] = at(1500, -2900); g.building(x, z, 9, 9, 28, 0, 'lighthouse', 0xe9e6dc); }
  for (let i = 0; i < 5; i++) { const [x, z] = at(1950 + (i % 2) * 70, -2400 + i * 150); g.building(x, z, 15, 12, 6, 0.6 + i * 0.2, 'bunker', 0x74766a); }
  const mark = (id: string, name: string, u: number, v: number, r = 200) => { const [x, z] = at(u, v); g.addCapture(id, name, x, z, r); };
  mark('A', 'Dover Harbour', -1850, 250); mark('B', 'Radar Station', -2200, 1950);
  mark('C', 'Mid-Channel', 130, -350); mark('D', 'Cap Gris-Nez', 1850, -2700); mark('E', 'Calais', 2300, 1050);
  { const [x, z] = at(-3500, -900); g.spawnZone(e.a, x, z, Math.PI / 4); }
  { const [x, z] = at(3600, -800); g.spawnZone(e.b, x, z, -Math.PI * 0.75); }
  airStart(g, e.a, ...at(-5000, 0), Math.PI / 4, 1500);
  airStart(g, e.b, ...at(5000, 0), -Math.PI * 0.75, 1500);
  g.w.landmarks.push({ x: mx, z: mz, name: 'Radar Station' });
  // small fields under hedges on both sides: each block is one crop
  const field = (x: number, z: number) => {
    const a = U(x, z) + n.noise(x * 0.0011, z * 0.0011) * 160, b = V(x, z) + n.noise(z * 0.0012, x * 0.0012) * 160;
    const i = Math.floor(a / 300), j = Math.floor(b / 210 + i * 0.37);
    const q = Math.sin(i * 127.1 + j * 311.7) * 43758.5453, r = q - Math.floor(q);
    return r < 0.24 ? Surf.Dirt : r < 0.33 ? Surf.Forest : Surf.Grass;
  };
  g.finalize({ beach: 3.2, base: (x, z, h, s) => (s > 0.5 ? Surf.Rock : field(x, z)) });
  // the cliff face is chalk down to the water, not beach
  g.scatterTrees(27000, (x, z, h, s) => {
    if (h < 6 || s > 0.25) return 0;
    const a = U(x, z) + n.noise(x * 0.0011, z * 0.0011) * 160, b = V(x, z) + n.noise(z * 0.0012, x * 0.0012) * 160;
    const i = Math.floor(a / 300), j = b / 210 + i * 0.37;
    const edge = Math.min(a / 300 - i, i + 1 - a / 300) * 300 < 9 || Math.min(j - Math.floor(j), Math.floor(j) + 1 - j) * 210 < 9;
    return edge ? 1 : field(x, z) === Surf.Forest ? 0.42 : 0.012;
  }, () => (g.rng.chance(0.25) ? 3 : 1), [0.55, 1.05]);
  g.scatterRocks(260, (x, z, h, s) => (h < 6 && h > -1 && s > 0.12 ? 0.7 : 0));
}

const channelDef = (id: string, flip: boolean): MapDef => ({
  id, name: 'The Channel 1940', seed: 1940,
  description: 'White cliffs, a narrow strait and the low far shore, with a fighter field on each side.',
  env: { sunElevation: 44, sunAzimuth: 205, turbidity: 4.2, rayleigh: 1.7, fogColor: 0xb7c9d8, fogDensity: 0.00007, exposure: 0.6, cloudCover: 0.42, laserWeather: 0.8, weatherName: 'Fair summer sky', rain: 0 },
  palette: { grass: 0x6d8a3f, grass2: 0x55753a, forest: 0x3b5a2a, sand: 0xcfc09a, rock: 0xe9e5d8, snow: 0xffffff, dirt: 0xb79f58, urban: 0x8f897e, seabed: 0xa79f86, water: 0x2f6f7f, waterDeep: 0x123c52 },
  generate: (g) => channel(g, ends(flip)),
});

// ------------------------------------------------------------------------------------------------ Iwo Jima
// p runs along the island from the mountain at its south-western tip (lower left) to the north-eastern plateau.
const P = (x: number, z: number) => (x - z) * S, Q = (x: number, z: number) => (x + z) * S;
const on = (p: number, q: number): [number, number] => [(p + q) * S, (q - p) * S];

function sulphur(g: WorldGen, e: Ends) {
  const n = g.n;
  /** half width of the island at p, wide in the north-east and pinched before the mountain */
  const half = (p: number) => {
    const body = 400 + 1480 * smoothstep(-2700, 1000, p);
    const cone = 570 * Math.sqrt(clamp(1 - ((p + 3750) / 590) ** 2, 0, 1));
    const cap = Math.sqrt(clamp(1 - (Math.max(0, p - 1300) / 2350) ** 2, 0, 1));
    return Math.max(p > -3900 ? body * cap * smoothstep(-3900, -3300, p) : 0, cone);
  };
  g.heightField((x, z) => {
    const p = P(x, z), q = Q(x, z) - 130 * Math.sin(p * 0.0011);
    const wob = n.fbm(x * 0.0011, z * 0.0011, 4) * 150;
    const d = half(p) + wob * smoothstep(-3400, -2200, p) - Math.abs(q) - Math.max(0, p - 3500, -4300 - p) * 1.6; // metres inland (rough)
    const floor = -70 + n.fbm(x * 0.0009, z * 0.0009, 3) * 22;
    let h: number;
    if (d <= 0) h = Math.max(floor, -2 + d * 0.11);
    else {
      // terraces of ash step up from the beaches to a broken plateau in the north-east
      const step = 11 * smoothstep(20, 70, d) + 9 * smoothstep(150, 230, d) + 10 * smoothstep(330, 430, d);
      const plateau = smoothstep(-900, 1500, p) * smoothstep(200, 900, d);
      h = 1 + Math.min(d, 60) * 0.03 + step + plateau * (44 + n.fbm(x * 0.0014, z * 0.0014, 4) * 34);
      h += plateau * smoothstep(0.35, 0.8, n.ridged(x * 0.0032, z * 0.0032, 3)) * -20;
    }
    // the mountain: a steep cone with a crater
    const m = Math.hypot(p + 3750, q);
    const gully = 1 + 0.1 * Math.sin(Math.atan2(q, p + 3750) * 13 + n.noise(x * 0.006, z * 0.006) * 2.2);
    const cone = 285 * Math.pow(clamp(1 - m / 600, 0, 1), 0.92) * (m > 170 ? gully : 1);
    h = Math.max(h, cone > 3 ? cone : -999) - 100 * gauss(m, 120);
    return h;
  });
  const lie = Math.PI * 0.75; // along the island
  const [ax, az] = on(-1750, 40), [bx, bz] = on(1550, 180);
  g.airfield(e.a, ax, az, lie, 27, 1150, 210);
  g.airfield(e.b, bx, bz, lie + 0.5, undefined, 1150, 230);
  const road = (p: [number, number][], w = 8) => g.road(p.map(([a, b]) => on(a, b)), w, 'dirt', 2, { maxGrade: 0.18 });
  road([[-3050, -40], [-2700, -150], [-2350, -230], [-1700, -330], [-900, -420], [-100, -500], [600, -420]]);
  road([[-900, -420], [-650, 200], [-300, 700], [400, 950]]);
  road([[-100, -500], [300, -1000], [1100, -1200], [2000, -1000]]);
  road([[2350, -300], [2900, -200], [3100, 300]]);
  const hut = (p: number, q: number, r: number) => { const [x, z] = on(p, q); g.town(x, z, r, 0.7, 62, 'village'); };
  hut(450, 1000, 150); hut(2050, -1050, 140);
  // concrete shelters and gun pits, thicker toward the north-east
  const r = g.rng;
  for (let i = 0; i < 46; i++) {
    const p = r.range(-2600, 3000), q = r.range(-0.75, 0.75) * half(p), [x, z] = on(p, q);
    g.building(x, z, r.range(7, 13), r.range(6, 10), r.range(3, 5), r.range(0, 3.1), 'bunker', r.pick([0x5c574e, 0x676157, 0x4f4b44]));
  }
  { const [x, z] = on(1450, -900); g.building(x, z, 34, 20, 11, 0.7, 'factory', 0x77694f); }
  const mark = (id: string, name: string, p: number, q: number, rad = 200) => { const [x, z] = on(p, q); g.addCapture(id, name, x, z, rad); };
  mark('A', 'Mount Suribachi', -3500, 0); mark('B', 'Black Sand Beach', -1500, 640);
  mark('C', 'Sulphur Flats', 80, 0); mark('D', 'Motoyama Plateau', 1900, 1000); mark('E', 'Quarry', 1450, -1250);
  { const [x, z] = on(-900, 120); g.spawnZone(e.a, x, z, lie); }
  { const [x, z] = on(2650, 350); g.spawnZone(e.b, x, z, lie + Math.PI); }
  // both air groups come in from the sea, from opposite quarters
  airStart(g, e.a, ...on(-5200, 500), lie, 1500);
  airStart(g, e.b, ...on(5200, -500), lie + Math.PI, 1500);
  { const [x, z] = on(-3750, 0); g.w.landmarks.push({ x, z, name: 'Mount Suribachi' }); }
  g.finalize({
    beach: 9, base: (x, z, h, s) => {
      if (s > 0.42) return Surf.Rock;
      const p = P(x, z), v = n.fbm(x * 0.0016 + 5, z * 0.0016, 4);
      if (Math.abs(p - 80) < 900 && v > 0.12) return Surf.Dirt; // yellow crust round the vents
      return p < -2200 || h < 17 ? Surf.Sand : v < -0.2 ? Surf.Sand : v > 0.22 ? Surf.Forest : Surf.Grass;
    },
  });
  g.scatterTrees(5200, (x, z, h, s) => (h < 14 || s > 0.4 ? 0 : P(x, z) > -900 ? 0.5 + 0.5 * n.noise(x * 0.004, z * 0.004) : 0.06), () => (g.rng.chance(0.16) ? 0 : g.rng.chance(0.3) ? 1 : 3), [0.45, 0.95]);
  g.scatterRocks(1300, (x, z, h, s) => (h < -2 ? 0 : s > 0.4 ? 0.85 : P(x, z) < -2900 ? 0.25 : 0.05));
}

const sulphurDef = (id: string, flip: boolean): MapDef => ({
  id, name: 'Iwo Jima 1945', seed: 1945,
  description: 'A bare volcanic island of black sand, with a mountain at one end and two rough airstrips.',
  env: { sunElevation: 33, sunAzimuth: 118, turbidity: 6.5, rayleigh: 1.7, fogColor: 0xb4c0c8, fogDensity: 0.00008, exposure: 0.6, cloudCover: 0.5, laserWeather: 0.8, weatherName: 'Warm sea haze', rain: 0 },
  palette: { grass: 0x6f7446, grass2: 0x5b6340, forest: 0x47522f, sand: 0x4b4743, rock: 0x5d534a, snow: 0xffffff, dirt: 0xa1935a, urban: 0x77726a, seabed: 0x4d5250, water: 0x1f7088, waterDeep: 0x0a3048 },
  generate: (g) => sulphur(g, ends(flip)),
});

/** Second id of each map: the same ground with the ends exchanged, for a player of the second army. */
export const FRONT_MAPS: MapDef[] = [
  channelDef('channel40', false), channelDef('channel40b', true), sulphurDef('iwo45', false), sulphurDef('iwo45b', true),
];
