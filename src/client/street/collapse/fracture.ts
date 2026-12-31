/**
 * Pre-fracture of one building lot into structural pieces, done once, on the first hit.
 *
 * The lot record (x, z, y, w, d, h, rot, type, colour) is the only input, so this works for every map without new
 * map data. Pieces are laid out the way the building would stand up: exterior wall panels per storey (with or without
 * a window opening), interior columns on a grid, a floor slab per storey split into tiles, and roof tiles (gabled
 * roofs as two pitched planes). Each piece is a box in lot coordinates (x along w, z along d, y up from the lot base)
 * and adjacent pieces share a bond. Tall or large buildings are coarsened so the piece count stays inside the
 * quality budget: wide panels first, then panels spanning several storeys.
 */
import type {Building} from '../../../shared/world';

export type PieceKind = 'wall' | 'window' | 'column' | 'slab' | 'roof' | 'plinth';
export interface Piece {
  id: number;
  kind: PieceKind;
  /** centre in lot coordinates (m) */
  c: [number, number, number];
  /** half extents (m), before the piece's own rotation */
  h: [number, number, number];
  /** rotation about the lot x axis (pitched roof planes), radians */
  pitch: number;
  /** rotation about the lot y axis: 0 for faces along x, PI/2 for faces along z */
  yaw: number;
  storey: number;
  /** plan zone index (for the zone load check) */
  zone: number;
  mass: number;
  /** damage it takes to break, in the same units as Blast.energy */
  strength: number;
  /** vertical member: carries the load of the storeys above */
  bearing: boolean;
  /** load-bearing cross-section (m^2) when bearing */
  area: number;
  color: number;
}
export interface Bond { a: number; b: number; /** contact area m^2 */ area: number; vertical: boolean }
export interface Fracture {
  pieces: Piece[];
  bonds: Bond[];
  storeys: number;
  storeyH: number;
  /** plan zones: nx * nz cells over the footprint */
  nx: number; nz: number;
  w: number; d: number; h: number;
}

/** Building types the physics collapse handles; the rest keep their static mesh (cranes, tanks, domes...). */
export const DESTRUCTIBLE = new Set(['apartment', 'house', 'chalet', 'skyscraper', 'tower', 'mudhouse', 'shed', 'factory', 'warehouse']);

interface Material { wallT: number; wallRho: number; wallS: number; colS: number; slabS: number; rho: number; windows: boolean }
const MATS: Record<string, Material> = {
  // wall thickness (m), wall density (kg/m^3), strengths per m^2 of face (walls/slabs) or per piece (columns)
  masonry: { wallT: .3, wallRho: 1800, wallS: 1.0, colS: 3.2, slabS: 1.6, rho: 2400, windows: true },
  concrete: { wallT: .25, wallRho: 2300, wallS: 1.4, colS: 4.5, slabS: 2.0, rho: 2400, windows: true },
  mud: { wallT: .45, wallRho: 1600, wallS: .55, colS: 1.2, slabS: .8, rho: 1500, windows: false },
  timber: { wallT: .18, wallRho: 650, wallS: .55, colS: 1.4, slabS: .7, rho: 700, windows: true },
  shed: { wallT: .12, wallRho: 450, wallS: .35, colS: 1.6, slabS: .5, rho: 600, windows: false },
};
const matOf = (t: string): Material =>
  t === 'skyscraper' || t === 'tower' || t === 'apartment' ? MATS.concrete
    : t === 'mudhouse' ? MATS.mud
    : t === 'chalet' ? MATS.timber
    : t === 'warehouse' || t === 'factory' || t === 'shed' ? MATS.shed
    : MATS.masonry;

const SLAB = 0xa7a39a, COLUMN = 0x9c978d, ROOF_DARK = 0x5f5448, PLINTH = 0x777370;

const darken = (hex: number, k: number) => {
  const r = (hex >> 16) & 255, g = (hex >> 8) & 255, b = hex & 255;
  return (Math.round(r * k) << 16) | (Math.round(g * k) << 8) | Math.round(b * k);
};

/** Storey height used for a building type. Industrial sheds have one tall bay. */
export function storeyHeight(b: Pick<Building, 'type' | 'h'>) {
  if (b.type === 'warehouse' || b.type === 'factory') return Math.max(4, b.h);
  if (b.type === 'shed') return Math.max(2.4, b.h);
  return b.type === 'skyscraper' || b.type === 'tower' ? 3.6 : 3.2;
}

/**
 * Lay out the pieces. `budget` is the maximum number of pieces; layouts that would exceed it are coarsened.
 * `base` is the lot's floor level relative to b.y (0 when the lot is settled on flat ground).
 */
export function fracture(b: Building, budget: number, base = 0): Fracture {
  // city-block sized lots get twice the budget so their storeys stay readable
  if (b.w * b.d > 1500) budget *= 2;
  const mat = matOf(b.type);
  const gable = b.type === 'house' || b.type === 'chalet' || b.type === 'shed' || b.type === 'warehouse';
  const W = b.w, D = b.d;
  // roof rise above the wall top (the static mesh puts gable roofs above b.h)
  const sh0 = storeyHeight(b);
  const realStoreys = Math.max(1, Math.round((b.h - base) / sh0));
  const H = b.h - base;
  // Coarsening to the piece budget. `per` real storeys are merged into one structural storey (walls, columns and
  // slabs all follow it), panels widen and the column grid opens up, in turn, until the estimate fits.
  let panel = W * D < 120 ? 2.4 : 3.2, per = 1, colStep = 6;
  const estimate = () => {
    const rows = Math.ceil(realStoreys / per), perim = 2 * (Math.ceil(W / panel) + Math.ceil(D / panel));
    const tiles = Math.ceil(W / Math.max(panel * 1.5, 3.5)) * Math.ceil(D / Math.max(panel * 1.5, 3.5));
    const cols = W > 9 && D > 9 ? Math.max(0, Math.floor(W / colStep) - 1) * Math.max(0, Math.floor(D / colStep) - 1) : 0;
    return rows * (perim + tiles + cols) + tiles;
  };
  for (let guard = 0; estimate() > budget && guard < 80; guard++) {
    const turn = guard % 3;
    if (turn === 0 && panel < 9) panel *= 1.2;
    else if (turn === 1 && colStep < 30) colStep *= 1.3;
    else if (per < 8) per++;
    else { panel *= 1.15; colStep *= 1.15; }
  }
  const storeys = Math.ceil(realStoreys / per);
  const sh = H / storeys;
  const nx = Math.max(1, Math.round(W / 7)), nz = Math.max(1, Math.round(D / 7));
  const zoneOf = (x: number, z: number) => {
    const i = Math.min(nx - 1, Math.max(0, Math.floor((x / W + .5) * nx)));
    const j = Math.min(nz - 1, Math.max(0, Math.floor((z / D + .5) * nz)));
    return i + j * nx;
  };
  const pieces: Piece[] = [];
  const add = (p: Omit<Piece, 'id' | 'zone'>) => { const q = { ...p, id: pieces.length, zone: zoneOf(p.c[0], p.c[2]) }; pieces.push(q); return q; };
  const T = mat.wallT;
  const wallColor = b.color;
  // exterior walls: four faces, panels per storey group
  const faces: { len: number; place: (s: number, half: number) => [number, number, number, number] }[] = [
    { len: W, place: (s, hw) => [s, 0, D / 2 - T / 2, 0] },          // front (+z): runs along x
    { len: W, place: (s, hw) => [s, 0, -D / 2 + T / 2, Math.PI] },   // back
    { len: D - 2 * T, place: (s, hw) => [W / 2 - T / 2, 0, s, Math.PI / 2] },   // +x side: runs along z
    { len: D - 2 * T, place: (s, hw) => [-W / 2 + T / 2, 0, s, -Math.PI / 2] },
  ];
  for (let s0 = 0; s0 < storeys; s0++) {
    const y0 = base + s0 * sh, ph = sh;
    for (const f of faces) {
      const cnt = Math.max(1, Math.round(f.len / panel)), pw = f.len / cnt;
      for (let k = 0; k < cnt; k++) {
        const s = -f.len / 2 + (k + .5) * pw;
        const [x, , z, yaw] = f.place(s, pw / 2);
        // window panels: not on the ground floor of industrial sheds, not on corner panels of small houses
        const win = mat.windows && per === 1 && pw >= 1.6 && !(cnt > 2 && (k === 0 || k === cnt - 1) && W * D < 150);
        const vol = pw * ph * T * (win ? .72 : 1);
        add({
          kind: win ? 'window' : 'wall', c: [x, y0 + ph / 2, z], h: [pw / 2, ph / 2, T / 2], pitch: 0, yaw, storey: s0,
          mass: vol * mat.wallRho, strength: mat.wallS * pw * ph * (win ? .75 : 1), bearing: true, area: pw * T * (win ? .55 : 1),
          color: s0 === 0 && b.type !== 'mudhouse' ? darken(wallColor, .93) : wallColor,
        });
      }
    }
  }
  // interior columns and floor slabs
  const tileW = Math.max(panel * 1.5, 3.5);
  const tx = Math.max(1, Math.ceil((W - 2 * T) / tileW)), tz = Math.max(1, Math.ceil((D - 2 * T) / tileW));
  const iw = (W - 2 * T) / tx, id = (D - 2 * T) / tz;
  const cxN = W > 9 && D > 9 ? Math.max(0, Math.floor(W / colStep)) : 0, czN = W > 9 && D > 9 ? Math.max(0, Math.floor(D / colStep)) : 0;
  const slabT = b.type === 'warehouse' || b.type === 'factory' || b.type === 'shed' ? .18 : .28;
  for (let s = 0; s < storeys; s++) {
    const y0 = base + s * sh;
    if (cxN > 0 && czN > 0) {
      for (let i = 1; i < cxN; i++) for (let j = 1; j < czN; j++) {
        const x = -W / 2 + i * W / cxN, z = -D / 2 + j * D / czN;
        const cs = (b.type === 'skyscraper' || b.type === 'tower' ? .45 + .25 * Math.min(1, realStoreys / 30) : .35) * Math.sqrt(Math.max(1, colStep / 6));
        add({ kind: 'column', c: [x, y0 + (sh - slabT) / 2, z], h: [cs / 2, (sh - slabT) / 2, cs / 2], pitch: 0, yaw: 0, storey: s,
          mass: cs * cs * (sh - slabT) * mat.rho, strength: mat.colS * (1 + Math.min(2, realStoreys / 15)) * cs / .35, bearing: true, area: cs * cs * 2.2, color: COLUMN });
      }
    }
    // a slab at the top of every storey (the top one is the flat roof); merged for very tall towers

    const flatRoof = s === storeys - 1 && !gable;
    if (s === storeys - 1 && gable) continue;
    for (let i = 0; i < tx; i++) for (let j = 0; j < tz; j++) {
      add({ kind: flatRoof ? 'roof' : 'slab', c: [-W / 2 + T + (i + .5) * iw, y0 + sh - slabT / 2, -D / 2 + T + (j + .5) * id], h: [iw / 2, slabT / 2, id / 2],
        pitch: 0, yaw: 0, storey: s, mass: iw * id * slabT * mat.rho, strength: mat.slabS * iw * id, bearing: false, area: 0,
        color: flatRoof ? darken(SLAB, .78) : SLAB });
    }
  }
  // pitched roof planes for gabled types (ridge along the longer side, as the static mesh does)
  if (gable) {
    const along = W >= D, span = along ? D : W, len = along ? W : D;
    const rise = b.type === 'warehouse' ? span * .12 : b.type === 'chalet' ? span * .55 : span * .45;
    const ang = Math.atan2(rise, span / 2), slope = Math.hypot(rise, span / 2) + .3;
    const cnt = Math.max(1, Math.round(len / Math.max(panel, 3))), pl = len / cnt, rt = b.type === 'chalet' ? .22 : .16;
    for (const side of [-1, 1]) for (let k = 0; k < cnt; k++) {
      const u = -len / 2 + (k + .5) * pl, off = side * span / 4;
      const c: [number, number, number] = along ? [u, base + H + rise / 2, off] : [off, base + H + rise / 2, u];
      add({ kind: 'roof', c, h: [pl / 2, rt / 2, slope / 2], pitch: side * ang, yaw: along ? 0 : Math.PI / 2, storey: storeys - 1,
        mass: pl * slope * rt * (b.type === 'warehouse' ? 300 : 900), strength: .45 * pl * slope, bearing: false, area: 0, color: ROOF_DARK });
    }
  }
  // plinth: the ground course stays on the ground; it anchors the bond graph
  const pl = Math.max(1, Math.round(Math.max(W, D) / 8));
  for (let k = 0; k < pl; k++) {
    const along = W >= D, len = along ? W : D, seg = len / pl, u = -len / 2 + (k + .5) * seg;
    add({ kind: 'plinth', c: along ? [u, base - .2, 0] : [0, base - .2, u], h: along ? [seg / 2, .2, D / 2] : [W / 2, .2, seg / 2], pitch: 0, yaw: 0,
      storey: -1, mass: 1e9, strength: 1e9, bearing: false, area: 0, color: PLINTH });
  }
  return { pieces, bonds: bondsOf(pieces), storeys, storeyH: sh, nx, nz, w: W, d: D, h: H };
}

/** Axis-aligned extent of a piece in lot coordinates (roof planes use their rotated bounds). */
export function pieceBounds(p: Piece): [number, number, number, number, number, number] {
  let [hx, hy, hz] = p.h;
  if (p.pitch) { const c = Math.abs(Math.cos(p.pitch)), s = Math.abs(Math.sin(p.pitch)); const y = hy * c + hz * s, z = hy * s + hz * c; hy = y; hz = z; }
  if (Math.abs(Math.sin(p.yaw)) > .5) [hx, hz] = [hz, hx];
  return [p.c[0] - hx, p.c[1] - hy, p.c[2] - hz, p.c[0] + hx, p.c[1] + hy, p.c[2] + hz];
}

/** Bonds between pieces whose bounds touch or overlap within 6 cm. A spatial hash keeps this linear. */
function bondsOf(pieces: Piece[]): Bond[] {
  const eps = .06, cell = 4, grid = new Map<string, number[]>(), B = pieces.map(pieceBounds), bonds: Bond[] = [];
  pieces.forEach((p, i) => {
    const b = B[i];
    for (let x = Math.floor(b[0] / cell); x <= Math.floor(b[3] / cell); x++)
      for (let y = Math.floor(b[1] / cell); y <= Math.floor(b[4] / cell); y++)
        for (let z = Math.floor(b[2] / cell); z <= Math.floor(b[5] / cell); z++) {
          const k = x + ',' + y + ',' + z; let a = grid.get(k); if (!a) grid.set(k, (a = [])); a.push(i);
        }
  });
  const seen = new Set<number>();
  for (const list of grid.values()) for (let u = 0; u < list.length; u++) for (let v = u + 1; v < list.length; v++) {
    const i = Math.min(list[u], list[v]), j = Math.max(list[u], list[v]), key = i * 100003 + j;
    if (seen.has(key)) continue; seen.add(key);
    const a = B[i], b = B[j];
    const ox = Math.min(a[3], b[3]) - Math.max(a[0], b[0]), oy = Math.min(a[4], b[4]) - Math.max(a[1], b[1]), oz = Math.min(a[5], b[5]) - Math.max(a[2], b[2]);
    if (ox < -eps || oy < -eps || oz < -eps) continue;
    // contact area: the two largest overlaps (the smallest is the touching direction)
    const o = [Math.max(ox, .05), Math.max(oy, .05), Math.max(oz, .05)].sort((p, q) => p - q);
    const vertical = oy <= Math.min(ox, oz) + 1e-6;
    bonds.push({ a: i, b: j, area: o[1] * o[2], vertical });
  }
  return bonds;
}
