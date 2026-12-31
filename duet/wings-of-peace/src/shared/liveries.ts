// Liveries added in V166: two realistic schemes, three anime (二次元) schemes with original characters, a national
// air-force commemorative scheme and display-team schemes for the teams whose aircraft type is in the game.
//
// Cosmetic only, like every skin: the server validates the id and shares it as an index into skinsFor(), and no
// combat value depends on it. The colour layout of a livery is data (below); the client paints it in the airframe
// shader from the aircraft's own coordinates (render/liveryShader.ts), so a livery needs no texture memory. Numbers,
// lettering and character art are decals (render/liveryArt.ts).
//
// Team schemes are our own drawings of each team's colour layout. They carry no team emblem, logo, crest or name
// lettering, only colours, stripes and a plain aircraft number.

/** Ids, in wire order. Append only: a vehicle's skin index on the network depends on this order. */
export const LIVERY_IDS = ['polar', 'tiger', 'ani-sora', 'ani-sakura', 'ani-yoru', 'commem',
  'tm-thunder', 'tm-blue', 'tm-knights', 'tm-swifts', 'tm-bayi', 'tm-suisse', 'tm-stars',
  // V166 second round: ground and naval patterns (render/camoGen.ts, ported from gocamo, MIT)
  'dig-wood', 'dig-desert', 'woodland81', 'blocks', 'dig-navy',
  // exhibition paints from the GPT airframe pack 005
  'ember09', 'tidal09', 'rally09', 'plume09'] as const;
export type LiveryId = typeof LIVERY_IDS[number];
export const isLivery = (id: string): id is LiveryId => (LIVERY_IDS as readonly string[]).includes(id);
export type LiveryGroup = 'real' | 'anime' | 'commem' | 'team';
export const liveryGroup = (id: LiveryId): LiveryGroup => id.startsWith('ani-') ? 'anime' : id === 'commem' ? 'commem' : id.startsWith('tm-') ? 'team' : 'real';

/**
 * Display teams and the aircraft that wear their colours. Only types that are in the game (or in the ten new jets,
 * which get the livery once they are merged) are listed; `exact` says whether the team flies (or flew) that exact
 * type, `note` says what differs. Facts checked 2026-12-19 (see liveries/说明.md for sources).
 */
export const TEAMS: Record<Extract<LiveryId, `tm-${string}`>, { vehicles: string[]; exact: Record<string, string> }> = {
  // USAF Thunderbirds: F-4E 1969-1973, F-16A/B 1983-1992, F-16C/D since 1992
  'tm-thunder': { vehicles: ['f16c', 'f16a', 'f16b', 'f16d', 'f4e'], exact: { f16c: 'F-16C/D 1992-', f16d: 'F-16C/D 1992-', f16a: 'F-16A/B 1983-1992', f16b: 'F-16A/B 1983-1992', f4e: 'F-4E 1969-1973' } },
  // US Navy Blue Angels: F/A-18E/F since 2021
  'tm-blue': { vehicles: ['fa18e'], exact: { fa18e: 'F/A-18E/F 2021-' } },
  // Russian Knights: Su-27/Su-27UB 1991-, Su-30SM since 2016, Su-35S since 2019
  'tm-knights': { vehicles: ['su35', 'su30sm', 'su27', 'su27ub'], exact: { su35: 'Su-35S 2019-', su30sm: 'Su-30SM 2016-', su27: 'Su-27 1991-', su27ub: 'Su-27UB 1991-' } },
  // Swifts (Strizhi): MiG-29 / MiG-29UB
  'tm-swifts': { vehicles: ['mig29'], exact: { mig29: 'MiG-29/29UB' } },
  // August 1st (Bayi): J-10A 2009-, J-10C since 2023
  'tm-bayi': { vehicles: ['j10c'], exact: { j10c: 'J-10C 2023-' } },
  // Patrouille Suisse: F-5E Tiger II
  'tm-suisse': { vehicles: ['f5e'], exact: { f5e: 'F-5E' } },
  // Turkish Stars: NF-5A/B-2000 (F-5 family); shown on the F-5E, which is the closest type in the game
  'tm-stars': { vehicles: ['f5e'], exact: {} },
};

/** Which air arm each aircraft belongs to for the commemorative livery (fictional and prototype airframes have none). */
const COMMEM_NATION: Record<string, CommemNation> = {};
type CommemNation = 'usa' | 'russia' | 'china' | 'france' | 'sweden' | 'korea' | 'uk' | 'europe';
for (const [n, ids] of Object.entries({
  usa: 'f22 f35a f15ex f16c fa18e f14d f4e f16a f16b f16d f15a f15c f15e b1b b2 b21 a10 av8b f117 f5e f86 f100 f101 f102 f104 f105 f106 f111 f8 a4 a6 a7 f20',
  russia: 'su57 su35 mig31 su34 su27 su27ub su30sm su33 tu22m mig29 mig21 su25 mig15 mig17 mig19 mig23 mig25 mig27 su7 su9 su15 su17 su24 yak38 tu128',
  china: 'j20 j16 j10c j35 j11b j15 h6k h6n',
  france: 'rafale m2000', sweden: 'gripen viggen', korea: 'kf21', uk: 'tornado', europe: 'typhoon',
} as Record<CommemNation, string>)) for (const id of ids.split(' ')) COMMEM_NATION[id] = n as CommemNation;
export const commemNation = (vid: string): CommemNation | undefined => COMMEM_NATION[vid];
/** Founding year shown on the commemorative fin art (none for the multinational Eurofighter). */
export const COMMEM_YEAR: Record<CommemNation, string> = { usa: '1947', russia: '1912', china: '1949', france: '1934', sweden: '1926', korea: '1949', uk: '1918', europe: '' };

/** Texture patterns (painted like the older camouflage schemes, no colour layout). */
export const TEXTURE_LIVERIES: LiveryId[] = ['polar', 'dig-wood', 'dig-desert', 'woodland81', 'blocks', 'dig-navy'];
const ANIME: LiveryId[] = ['ani-sora', 'ani-sakura', 'ani-yoru'];

/** The liveries a vehicle can wear, appended after its standard schemes and themes. */
export function liveriesFor(vid: string, cls: string, moving = true): LiveryId[] {
  // tanks, ATGM carriers and other ground vehicles that drive (not fixed sites), and every warship
  if ((cls === 'tank' || cls === 'atgm' || cls === 'laser') && moving) return ['dig-wood', 'dig-desert', 'woodland81', 'blocks', ...ANIME];
  if (cls === 'battleship' || cls === 'cruiser' || cls === 'destroyer' || cls === 'frigate') return ['dig-navy', 'blocks', ...ANIME];
  // Standard options follow the trainer's original five paints. Never renumber an existing index.
  if (cls !== 'jet') return [];
  const l: LiveryId[] = ['polar', 'tiger', 'ani-sora', 'ani-sakura', 'ani-yoru'];
  if (COMMEM_NATION[vid]) l.push('commem');
  for (const t of Object.keys(TEAMS) as (keyof typeof TEAMS)[]) if (TEAMS[t].vehicles.includes(vid)) l.push(t);
  l.push('ember09', 'tidal09', 'rally09', 'plume09');
  return l;
}

// ------------------------------------------------------------------------------------------------ colour layouts
/**
 * Coordinates are the aircraft's own, divided by its length: Z runs from about +0.5 at the nose to -0.5 at the
 * tail, X is the distance from the centreline (both sides alike), Y is up. `le` is the root of the main wing's
 * leading edge; fin heights are fractions of the fin from its root (0) to its tip (1).
 * Faces: 'top' = upper surfaces and the upper sides, 'bot' = the underside, 'all' = both.
 */
export type Face = 'top' | 'bot' | 'all';
export type Layer =
  /** Span and chord fractions on the local wing trapezoid. */
  | { k: 'wingMotif'; c: number; motif: 'grid' | 'plume'; inset: number }
  /** underside colour (faces turned down past `ny`) */
  | { k: 'belly'; c: number; ny?: number }
  /**
   * Chevron seen from above, `w` wide: two lines meeting on the centreline at Z = apex (measured from the wing root's
   * leading edge) run back to the wing root, then follow the wing's leading edge out to the tip, `off` behind it
   * (negative = further back on the wing). It adapts to each aircraft's wing sweep.
   */
  | { k: 'chev'; c: number; apex: number; off: number; w: number; face?: Face }
  /** ring band across the airframe between two stations */
  | { k: 'zband'; c: number; z0: number; z1: number; face?: Face }
  /** the wing's leading edge, `w` deep (both wing surfaces unless a face is given) */
  | { k: 'le'; c: number; w: number; face?: Face }
  /** the outer part of the wing beyond fraction `f` of the half span */
  | { k: 'tip'; c: number; f: number; face?: Face }
  /** fin band between fractions of the fin height */
  | { k: 'fin'; c: number; f0: number; f1: number }
  /** stripe along the fuselage side between heights y0..y1 (rising by `rise` per unit of Z toward the tail), z0 > z1 */
  | { k: 'side'; c: number; y0: number; y1: number; z0: number; z1: number; rise?: number }
  /** stripe down the back, `w` wide each side of the centreline */
  | { k: 'spine'; c: number; w: number; z0: number; z1: number }
  /** wavy tiger stripes */
  | { k: 'stripes'; c: number; freq: number; duty: number; face?: Face }
  /** small scattered stars or petals */
  | { k: 'sparkle'; c: number; density: number; face?: Face };
export interface Scheme { base: number; layers: Layer[]; rough?: number; metal?: number; line?: number }

/** National colours: base, belly, accent 1, accent 2. Flag colours only, no emblems. */
const NATION_COL: Record<CommemNation, [number, number, number, number]> = {
  usa: [0xf3f4f2, 0x1f2f66, 0xb3213a, 0x1f2f66],
  russia: [0xf4f5f4, 0x1c46a6, 0xd2232c, 0x1c46a6],
  china: [0xd2232c, 0xe9dcc0, 0xf2c33d, 0xf2c33d],
  france: [0xf4f5f4, 0x22348c, 0xe2262f, 0x22348c],
  sweden: [0x1b5fa8, 0x1b5fa8, 0xf6c923, 0xf6c923],
  korea: [0xf4f5f4, 0x1f3e8c, 0xcd2b3a, 0x1f3e8c],
  uk: [0xf4f5f4, 0x1f2a5a, 0xc8202f, 0x1f2a5a],
  europe: [0x22398f, 0x22398f, 0xf3c632, 0xf3c632],
};
function commemScheme(n: CommemNation): Scheme {
  const [base, belly, a, b] = NATION_COL[n];
  return { base, rough: 0.4, line: 0.26, layers: [
    { k: 'belly', c: belly },
    { k: 'chev', c: a, apex: 0.2, off: 0, w: 0.04, face: 'top' },
    { k: 'chev', c: b, apex: 0.13, off: -0.05, w: 0.022, face: 'top' },
    { k: 'side', c: a, y0: -0.004, y1: 0.006, z0: 0.46, z1: -0.42, rise: 0.012 },
    { k: 'fin', c: b, f0: 0.62, f1: 1.01 }, { k: 'fin', c: a, f0: 0.5, f1: 0.6 },
  ] };
}

const WHITE = 0xf4f4f1;
export const SCHEMES: Record<Exclude<LiveryId, 'commem' | 'polar' | 'dig-wood' | 'dig-desert' | 'woodland81' | 'blocks' | 'dig-navy'>, Scheme> = {
  // Original exhibition paints. Position wing stripes in local span units, with the
  // leading edge and fin masks supplied by liveryGeo for each airframe and LOD.
  rally09: { base: 0xb01f38, rough: .36, layers: [
    { k: 'belly', c: 0x461a30 },
    { k: 'spine', c: 0xffefd4, w: .023, z0: .47, z1: -.48 },
    { k: 'spine', c: 0x321e30, w: .006, z0: .46, z1: -.46 },
    { k: 'wingMotif', c: 0xfff0d3, motif: 'grid', inset: 0 },
    { k: 'fin', c: 0xffefd4, f0: .48, f1: .86 },
    { k: 'fin', c: 0x311f2b, f0: .64, f1: .70 },
    { k: 'tip', c: 0x321e30, f: .938 },
  ] },
  plume09: { base: 0x103732, rough: .32, metal: .21, layers: [
    { k: 'belly', c: 0x192e35 },
    { k: 'wingMotif', c: 0xf3c26b, motif: 'plume', inset: 0 },
    { k: 'wingMotif', c: 0x26a389, motif: 'plume', inset: .068 },
    { k: 'le', c: 0xf6cf8b, w: .009 },
    { k: 'side', c: 0xe9bc70, y0: -.011, y1: .006, z0: .42, z1: -.38, rise: .018 },
    { k: 'fin', c: 0x26a389, f0: .18, f1: .83 },
    { k: 'fin', c: 0xf3c26b, f0: .83, f1: 1.01 },
    { k: 'zband', c: 0xe9bc70, z0: .348, z1: .362 },
  ] },
  ember09: { base: 0x192839, rough: 0.38, metal: 0.24, layers: [
    { k: 'belly', c: 0x596977 },
    { k: 'chev', c: 0xff622f, apex: .25, off: .002, w: .039, face: 'top' },
    { k: 'chev', c: 0xffcc78, apex: .16, off: -.052, w: .011, face: 'top' },
    { k: 'spine', c: 0xdf4026, w: .011, z0: .32, z1: -.39 },
    { k: 'fin', c: 0xff592e, f0: .40, f1: 1.01 },
    { k: 'fin', c: 0xffd591, f0: .72, f1: .79 },
    { k: 'tip', c: 0xff6630, f: .89 },
  ] },
  tidal09: { base: 0xe5eee9, rough: 0.46, layers: [
    { k: 'belly', c: 0xa9c8cd },
    { k: 'zband', c: 0x144461, z0: -.32, z1: -.21 },
    { k: 'zband', c: 0x12abae, z0: -.20, z1: -.16 },
    { k: 'side', c: 0x144461, y0: -.012, y1: .008, z0: .43, z1: -.22, rise: .018 },
    { k: 'tip', c: 0x144461, f: .49 },
    { k: 'tip', c: 0x22c5bc, f: .65 },
    { k: 'tip', c: 0xfdfcf0, f: .77 },
    { k: 'tip', c: 0x144461, f: .82 },
    { k: 'fin', c: 0x0e727e, f0: .1, f1: 1.01 },
    { k: 'fin', c: 0xfdfcf0, f0: .52, f1: .65 },
    { k: 'fin', c: 0x144461, f0: .65, f1: 1.01 },
  ] },
  tiger: { base: 0xe2891f, rough: 0.5, layers: [
    { k: 'belly', c: 0xe9e3d3, ny: -0.45 }, { k: 'stripes', c: 0x15130f, freq: 26, duty: 0.34, face: 'top' },
    { k: 'fin', c: 0x15130f, f0: 0.86, f1: 1.01 }, { k: 'zband', c: 0x15130f, z0: 0.47, z1: 0.6 } ] },
  'ani-sora': { base: WHITE, rough: 0.36, line: 0.24, layers: [
    { k: 'belly', c: 0x67b9ec }, { k: 'chev', c: 0x67b9ec, apex: 0.3, off: 0, w: 0.08, face: 'top' },
    { k: 'chev', c: 0xffd34d, apex: 0.21, off: -0.09, w: 0.014, face: 'top' },
    { k: 'sparkle', c: 0xffffff, density: 0.6, face: 'bot' }, { k: 'fin', c: 0x67b9ec, f0: 0.55, f1: 1.01 },
    { k: 'tip', c: 0x67b9ec, f: 0.86 } ] },
  'ani-sakura': { base: 0xf7cfdc, rough: 0.36, line: 0.22, layers: [
    { k: 'belly', c: 0xfbf3f6 }, { k: 'chev', c: 0xe0528a, apex: 0.26, off: 0, w: 0.035, face: 'top' },
    { k: 'chev', c: 0xffffff, apex: 0.2, off: -0.045, w: 0.02, face: 'top' },
    { k: 'sparkle', c: 0xffffff, density: 0.75, face: 'top' }, { k: 'side', c: 0xe0528a, y0: -0.012, y1: -0.002, z0: 0.47, z1: -0.45, rise: 0.01 },
    { k: 'fin', c: 0xe0528a, f0: 0.8, f1: 1.01 } ] },
  'ani-yoru': { base: 0x24205a, rough: 0.33, metal: 0.25, line: 0.2, layers: [
    { k: 'belly', c: 0x3b2f78 }, { k: 'chev', c: 0xe8c45a, apex: 0.24, off: 0, w: 0.012, face: 'top' },
    { k: 'chev', c: 0x8d7ee0, apex: 0.19, off: -0.03, w: 0.025, face: 'top' },
    { k: 'sparkle', c: 0xfff3c4, density: 1, face: 'all' }, { k: 'le', c: 0xe8c45a, w: 0.012, face: 'top' },
    { k: 'fin', c: 0xe8c45a, f0: 0.93, f1: 1.01 } ] },
  // white top, deep blue belly, red-white-blue V from the nose spreading along the wings, blue fin with a red band
  'tm-thunder': { base: WHITE, rough: 0.34, line: 0.24, layers: [
    { k: 'belly', c: 0x1d2b5e },
    { k: 'chev', c: 0xc0202f, apex: 0.34, off: 0, w: 0.03, face: 'top' },
    { k: 'chev', c: 0x1d2b5e, apex: 0.27, off: -0.045, w: 0.03, face: 'top' },
    { k: 'side', c: 0xc0202f, y0: -0.024, y1: -0.016, z0: 0.43, z1: -0.25 },
    { k: 'fin', c: 0x1d2b5e, f0: 0.6, f1: 1.01 }, { k: 'fin', c: 0xc0202f, f0: 0.46, f1: 0.56 } ] },
  // dark blue overall, gold leading edges and a gold stripe along the fuselage
  'tm-blue': { base: 0x1a2c5e, rough: 0.32, line: 0.2, layers: [
    { k: 'le', c: 0xf1c22e, w: 0.026 }, { k: 'side', c: 0xf1c22e, y0: 0.004, y1: 0.016, z0: 0.47, z1: -0.33 },
    { k: 'spine', c: 0xf1c22e, w: 0.006, z0: 0.1, z1: -0.3 }, { k: 'fin', c: 0xf1c22e, f0: 0.9, f1: 1.01 } ] },
  // white top, blue belly, a broad red sweep and a blue sweep behind it, red and blue fins
  'tm-knights': { base: WHITE, rough: 0.36, line: 0.24, layers: [
    { k: 'belly', c: 0x1c4aa3 },
    { k: 'chev', c: 0xd2232c, apex: 0.4, off: 0, w: 0.07, face: 'top' },
    { k: 'chev', c: 0x1c4aa3, apex: 0.28, off: -0.08, w: 0.035, face: 'top' },
    { k: 'side', c: 0xd2232c, y0: -0.006, y1: 0.01, z0: 0.48, z1: 0.05, rise: -0.03 },
    { k: 'fin', c: 0xd2232c, f0: 0.55, f1: 1.01 }, { k: 'fin', c: 0x1c4aa3, f0: 0.3, f1: 0.55 } ] },
  // white, red and dark blue: blue and red swift-wing sweeps on top, dark blue belly, red nose
  'tm-swifts': { base: WHITE, rough: 0.36, line: 0.24, layers: [
    { k: 'belly', c: 0x1e2a58 },
    { k: 'chev', c: 0x1e2a58, apex: 0.44, off: 0, w: 0.06, face: 'top' },
    { k: 'chev', c: 0xcf2330, apex: 0.33, off: -0.07, w: 0.05, face: 'top' },
    { k: 'zband', c: 0xcf2330, z0: 0.43, z1: 0.6, face: 'top' },
    { k: 'fin', c: 0xcf2330, f0: 0.55, f1: 1.01 }, { k: 'fin', c: 0x1e2a58, f0: 0.44, f1: 0.53 } ] },
  // white and red: a red band along each side from nose to tail, red sweep on the wings, red fin
  'tm-bayi': { base: 0xf5f5f2, rough: 0.34, line: 0.24, layers: [
    { k: 'belly', c: 0xeceae4 },
    { k: 'side', c: 0xc8202c, y0: -0.014, y1: 0.012, z0: 0.47, z1: -0.46, rise: -0.02 },
    { k: 'chev', c: 0xc8202c, apex: 0.12, off: -0.03, w: 0.05, face: 'all' },
    { k: 'fin', c: 0xc8202c, f0: 0.38, f1: 1.01 }, { k: 'fin', c: 0xf5f5f2, f0: 0.62, f1: 0.69 } ] },
  // red upper surfaces, white underside (a white cross decal on the belly), white side stripe
  'tm-suisse': { base: 0xd52b1e, rough: 0.34, line: 0.24, layers: [
    { k: 'belly', c: 0xf4f4f1, ny: -0.3 }, { k: 'side', c: 0xf4f4f1, y0: -0.012, y1: -0.004, z0: 0.45, z1: -0.4 },
    { k: 'tip', c: 0xf4f4f1, f: 0.9, face: 'top' } ] },
  // white top, red underside, red sweeps and a red fin carrying white stars, grey trim
  'tm-stars': { base: WHITE, rough: 0.34, line: 0.24, layers: [
    { k: 'belly', c: 0xc81e2c },
    { k: 'chev', c: 0xc81e2c, apex: 0.32, off: 0, w: 0.045, face: 'top' },
    { k: 'chev', c: 0x8c9399, apex: 0.25, off: -0.055, w: 0.014, face: 'top' },
    { k: 'fin', c: 0xc81e2c, f0: 0.3, f1: 1.01 } ] },
};

/** The colour layout of a livery on a vehicle ('polar' is a texture pattern and has none). */
export function schemeFor(id: LiveryId, vid: string): Scheme | null {
  if (TEXTURE_LIVERIES.includes(id)) return null;
  if (id === 'commem') return commemScheme(COMMEM_NATION[vid] ?? 'usa');
  return SCHEMES[id as keyof typeof SCHEMES] ?? null;
}
