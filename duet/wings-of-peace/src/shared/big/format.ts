// Tile format and constants of the streamed 200 km map. Shared by the browser, the game server and the tests.
//
// The root square is 409.6 km across: the playable 204.8 km in the middle plus a coarse surround, so the land never
// stops at the edge of the map. x runs east and z south, both in metres from the centre, like the other maps on the
// minimap. Heights are signed 16-bit decimetres on grid nodes shared by neighbouring tiles.
//
//   base.bin          2049 x 2049 nodes, 200 m apart: always in memory, so any point has a height
//   h5/x_z.bin        12.8 km tiles, 50 m cells (whole root where there is land)
//   h6/x_z.bin        6.4 km tiles, 25 m cells (playable square)
//   land/x_z.bin      3.2 km tiles, 6.25 m cells plus surface, canopy, buildings, roads and bridges
//   c/L/x/z.webp      aerial colour, 1024 px a tile; a level-8 tile is 1.6 km, 1.56 m a pixel;
//                     level 9 (0.78 m) only round the front, airfields and towns
//
// Tiles that hold nothing but sea are left out; the manifest lists which exist.

export const ROOT_HALF = 204800;
export const BIG_HALF = 102400;
export const BASE_N = 2048, BASE_CELL = 200;
export const LAND_SIZE = 3200, LAND_N = 512, LAND_CELL = LAND_SIZE / LAND_N, LAND_SIDE = 128;
export const SURF_N = 256, CANOPY_N = 512;
export const MID = { h5: { size: 12800, n: 256, side: 32 }, h6: { size: 6400, n: 256, side: 64 } } as const;
export type MidLevel = keyof typeof MID;
export const COLOUR_MAX = 8;

export interface BigAirfield { name: string; x: number; z: number; y: number; heading: number; length: number; width: number; team: number }
export interface BigManifest {
  version: number; id: string; bytes: number; files: number;
  airfields: BigAirfield[];
  /** existing tiles per layer: a base64 bitmap, row by row (z, then x), `side` tiles a side */
  has: Record<string, { side: number; bits: string }>;
  attribution: string[];
}

/** Which tiles of a layer exist. */
export class TileSet {
  private bits: Uint8Array;
  constructor(public side: number, b64: string) {
    const s = atob(b64); this.bits = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) this.bits[i] = s.charCodeAt(i);
  }
  has(x: number, z: number) {
    if (x < 0 || z < 0 || x >= this.side || z >= this.side) return false;
    const i = z * this.side + x;
    return (this.bits[i >> 3] >> (7 - (i & 7)) & 1) === 1;
  }
}

const MAGIC = 0x54324853; // 'SH2T'
/** The deflate stream and unpacked length of a tile file. Throws on a damaged or wrong file. */
export function openTile(buf: Uint8Array): { body: Uint8Array; raw: number } {
  const v = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  if (buf.byteLength < 9 || v.getUint32(0, true) !== MAGIC) throw new Error('not a map tile');
  return { body: buf.subarray(8), raw: v.getUint32(4, true) };
}

/** Undo the height coding: residuals of a left + up - up-left predictor, zigzag, low bytes then high bytes. */
export function decodeHeights(raw: Uint8Array, at: number, w: number, h: number): Int16Array {
  const n = w * h, out = new Int16Array(n);
  for (let i = 0, z = 0; z < h; z++) for (let x = 0; x < w; x++, i++) {
    const u = raw[at + i] | raw[at + n + i] << 8, r = (u >>> 1) ^ -(u & 1);
    const p = z ? (x ? out[i - 1] + out[i - w] - out[i - w - 1] : out[i - w]) : x ? out[i - 1] : 0;
    out[i] = p + r;
  }
  return out;
}

export const BUILDING_TYPES = ['house', 'shed', 'apartment', 'tower', 'skyscraper', 'warehouse', 'factory', 'tank', 'church', 'hangar', 'control'] as const;

export interface LandData {
  h: Int16Array; surf: Uint8Array; canopy: Uint8Array;
  /** per building: x, z, y (base), w, d, h in metres from the tile's corner; rot; type; colour; 1 = its centre lies in another tile */
  nB: number; bf: Float32Array; bt: Uint8Array; bc: Uint32Array; bd: Uint8Array;
  /** roads: kind, width and points [start, end) into rp (x, z pairs in metres from the tile's corner) */
  roads: { kind: number; width: number; a: number; b: number }[]; rp: Float32Array;
  /** x1, z1, x2, z2, y1, y2, width per bridge, metres from the tile's corner */
  bridges: Float32Array;
}

export function decodeLand(raw: Uint8Array): LandData {
  const v = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
  if (v.getUint16(0, true) !== 1) throw new Error('map tile version');
  const nB = v.getUint32(4, true), nR = v.getUint32(8, true), nP = v.getUint32(12, true), nG = v.getUint32(16, true);
  let o = 20;
  const W = LAND_N + 1, h = decodeHeights(raw, o, W, W); o += W * W * 2;
  const surf = raw.slice(o, o + SURF_N * SURF_N); o += SURF_N * SURF_N;
  const canopy = raw.slice(o, o + CANOPY_N * CANOPY_N); o += CANOPY_N * CANOPY_N;
  const i16 = (k: number) => v.getInt16(o + k * 2, true), u16 = (k: number) => v.getUint16(o + k * 2, true);
  const bf = new Float32Array(nB * 7), bt = new Uint8Array(nB), bc = new Uint32Array(nB), bd = new Uint8Array(nB);
  const col = (f: (k: number) => void) => { for (let k = 0; k < nB; k++) f(k); o += nB * 2; };
  const half = LAND_SIZE / 2;
  col((k) => { bf[k * 7] = i16(k) / 10 + half; }); col((k) => { bf[k * 7 + 1] = i16(k) / 10 + half; }); col((k) => { bf[k * 7 + 2] = i16(k) / 10; });
  col((k) => { bf[k * 7 + 3] = u16(k) / 10; }); col((k) => { bf[k * 7 + 4] = u16(k) / 10; }); col((k) => { bf[k * 7 + 5] = u16(k) / 10; });
  col((k) => { bf[k * 7 + 6] = u16(k) / 65536 * Math.PI * 2; });
  col((k) => { const c = u16(k); bc[k] = ((c >> 11) * 255 / 31 | 0) << 16 | ((c >> 5 & 63) * 255 / 63 | 0) << 8 | ((c & 31) * 255 / 31 | 0); });
  for (let k = 0; k < nB; k++) { bt[k] = raw[o + k] & 63; bd[k] = raw[o + k] >> 7; } o += nB;
  const roads: LandData['roads'] = []; let a = 0;
  for (let k = 0; k < nR; k++) { const n = v.getUint16(o + 2, true); roads.push({ kind: raw[o], width: raw[o + 1] / 4, a, b: a + n }); a += n; o += 4; }
  const rp = new Float32Array(nP * 2);
  for (let k = 0; k < nP * 2; k++) rp[k] = i16(k) / 10 + half; o += nP * 4;
  const bridges = new Float32Array(nG * 7);
  for (let k = 0; k < nG * 7; k++) { const q = i16(k) / 10; bridges[k] = k % 7 < 4 ? q + half : q; }
  return { h, surf, canopy, nB, bf, bt, bc, bd, roads, rp, bridges };
}
