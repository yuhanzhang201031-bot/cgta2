// Lattice steel tower, adapted from nojaja/browsermulti_sample (Apache License 2.0, see SOURCES.md and
// LICENSE-Apache-2.0.txt beside this file), commit a09e4b52bfdc8656d7075223e6fc113d3affffc7:
//   src/domain/placement/latticeTower.ts  (nodes of a face, cross braces, quarter turns, decks)
//   src/map/LatticeTowerMesh.ts           (steel members and decks as triangles)
// Changed here: the outline is a straight-sided radar mast in plain grey instead of the original's flared red and white
// tower, with platforms at three heights; y is up; colliders, shadow casters and the see-through hull are left out.
import * as THREE from 'three';

type Vec3 = [number, number, number];
type Local = readonly [u: number, v: number, t: number];
type Kind = 'chord' | 'beam' | 'brace';
interface LocalMember { from: Local; to: Local; kind: Kind }
interface Sink { pos: number[]; col: number[] }

/** Height share, and half width as a share of the half width at the foot. */
const PROFILE: ReadonlyArray<readonly [number, number]> = [[0, 1], [0.1, 0.9], [0.2, 0.8], [0.3, 0.71], [0.4, 0.62], [0.5, 0.54], [0.6, 0.46], [0.7, 0.385], [0.8, 0.31], [0.9, 0.25], [1, 0.2]];
const RATIO: Readonly<Record<Kind, number>> = { chord: 0.05, beam: 0.027, brace: 0.02 };
const COLOR: Readonly<Record<Kind, number>> = { chord: 0x747d80, beam: 0x6a7376, brace: 0x5f686b };
/** Platforms: height share and half width (m); the arms stick out from the body to carry the aerials. */
const DECKS: ReadonlyArray<readonly [number, number]> = [[0.5, 6.4], [0.8, 6], [1, 5.6]];

/** A point turned about the centre by quarter turns. */
function turn(p: readonly [number, number], q: number): readonly [number, number] { return q === 0 ? p : turn([-p[1], p[0]], q - 1); }

function crossBraces(low: readonly [Local, Local], high: readonly [Local, Local]): LocalMember[] {
  return [{ from: low[0], to: high[1], kind: 'brace' }, { from: low[1], to: high[0], kind: 'brace' }];
}

/** The joints side by side on one face at a level. */
function faceNodes(level: number, bays: number): Local[] {
  const [t, half] = PROFILE[level]!;
  return Array.from({ length: bays + 1 }, (_, i): Local => [half, half * ((2 * i) / bays - 1), t]);
}

/** Members of one face (the corner post on one side only). */
const FACE: readonly LocalMember[] = Array.from({ length: PROFILE.length - 1 }, (_, level) => {
  const low = faceNodes(level, 1), high = faceNodes(level + 1, 1);
  return [{ from: low[0]!, to: high[0]!, kind: 'chord' }, { from: high[0]!, to: high[1]!, kind: 'beam' }, ...crossBraces([low[0]!, low[1]!], [high[0]!, high[1]!])] as LocalMember[];
}).flat();

function quad(s: Sink, a: Vec3, b: Vec3, c: Vec3, d: Vec3, k: THREE.Color) {
  for (const p of [a, b, c, a, c, d]) { s.pos.push(...p); s.col.push(k.r, k.g, k.b); }
}

/** One steel member as a square bar. */
function pushMember(s: Sink, from: THREE.Vector3, to: THREE.Vector3, width: number, k: THREE.Color) {
  const axis = to.clone().sub(from).normalize();
  const side = (Math.abs(axis.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).cross(axis).setLength(width / 2);
  const up = axis.clone().cross(side).setLength(width / 2);
  const corners = (e: THREE.Vector3): Vec3[] => ([[1, 1], [-1, 1], [-1, -1], [1, -1]] as const).map(([a, b]) => [e.x + side.x * a + up.x * b, e.y + side.y * a + up.y * b, e.z + side.z * a + up.z * b]);
  const A = corners(from), B = corners(to);
  for (let i = 0; i < 4; i++) { const n = (i + 1) % 4; quad(s, A[i]!, A[n]!, B[n]!, B[i]!, k); }
}

/** A flat box: the platforms and the footings. */
function pushDeck(s: Sink, x: number, z: number, hx: number, hz: number, y0: number, y1: number, k: THREE.Color) {
  const c = (y: number): Vec3[] => [[x - hx, y, z - hz], [x - hx, y, z + hz], [x + hx, y, z + hz], [x + hx, y, z - hz]];
  const L = c(y0), H = c(y1);
  for (let i = 0; i < 4; i++) { const n = (i + 1) % 4; quad(s, L[i]!, L[n]!, H[n]!, H[i]!, k); }
  quad(s, H[0]!, H[1]!, H[2]!, H[3]!, k); quad(s, L[3]!, L[2]!, L[1]!, L[0]!, k);
}

export interface LatticeTower { x: number; z: number; /** ground */ y: number; height: number; /** width at the foot */ size: number }

/** Any number of towers as one mesh. */
export function latticeTowers(towers: readonly LatticeTower[]): THREE.Mesh {
  const s: Sink = { pos: [], col: [] }, col = (h: number) => new THREE.Color(h);
  for (const w of towers) {
    const half = w.size / 2;
    const place = ([u, v, t]: Local, q: number) => { const [a, b] = turn([u, v], q); return new THREE.Vector3(w.x + a * half, w.y + t * w.height, w.z + b * half); };
    for (let q = 0; q < 4; q++) {
      for (const m of FACE) pushMember(s, place(m.from, q), place(m.to, q), Math.max(0.2, w.size * RATIO[m.kind] * (1 - 0.5 * m.from[2])), col(COLOR[m.kind]));
      const [a, b] = turn([half, half], q);
      pushDeck(s, w.x + a, w.z + b, 1, 1, w.y - 3, w.y + 0.9, col(0x9b9a92));
    }
    for (const [t, r] of DECKS) {
      const y = w.y + t * w.height;
      pushDeck(s, w.x, w.z, r, 0.55, y - 0.25, y + 0.25, col(0x7d8688)); pushDeck(s, w.x, w.z, 0.55, r, y - 0.25, y + 0.25, col(0x7d8688));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(s.pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(s.col, 3)); g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.3, side: THREE.DoubleSide }));
}
