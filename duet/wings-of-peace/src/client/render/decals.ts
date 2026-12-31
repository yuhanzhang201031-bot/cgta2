// Theme markings: numbers, fin art, commemorative text and wing graphics projected onto each vehicle's own surfaces.
// Anchor points are found by casting rays at the model (the fin, fuselage side, nose, wing top, turret side or bow
// actually built on that vehicle), and the art is projected with DecalGeometry so it follows curved surfaces.
// Text faces outward on both sides (never mirrored); only faces pointing at the projector receive it, so a thin fin
// does not get a reversed copy on its far side. Built once per vehicle and theme, then shared by every copy.
import * as THREE from 'three';
import { DecalGeometry } from 'three/examples/jsm/geometries/DecalGeometry.js';
import { ThemeId, isTheme } from '../../shared/skins';
import { isLivery, liveryGroup, commemNation, COMMEM_YEAR, type LiveryId } from '../../shared/liveries';
import { drawLiveryArt } from './liveryArt';
import { VehicleDef, isAir, isNaval } from '../../shared/vehicles';

type Face = 'side' | 'top' | 'bot';
/** Where and what: z and y are fractions of the model's length (tail 0 .. nose 1) and height; w, h in metres. */
interface Spec { face: Face; z: number[]; y: number[]; x?: number; w: number; h: number; art: string; part?: 'turret'; minN?: number; depth?: number; mirror?: boolean; /** search this height band (fractions) for the tallest flat panel instead of fixed heights */ scan?: [number, number] }

// ------------------------------------------------------------------------------------------- artwork
const artCache = new Map<string, THREE.MeshStandardMaterial>();
function artMat(key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D, W: number, H: number) => void) {
  let m = artCache.get(key);
  if (m) return m;
  const W = 512, H = Math.max(32, Math.round((512 * h) / w));
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, W, H);
  draw(g, W, H);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  m = new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, roughness: 0.45, metalness: 0.1 });
  m.userData.decal = key;
  artCache.set(key, m);
  return m;
}
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", Arial, sans-serif';
function text(g: CanvasRenderingContext2D, s: string, x: number, y: number, px: number, fill: string, stroke?: string, lw = 0, weight = 800, align: CanvasTextAlign = 'center', italic = false) {
  g.font = `${italic ? 'italic ' : ''}${weight} ${px}px ${FONT}`; g.textAlign = align; g.textBaseline = 'middle';
  if (stroke) { g.lineJoin = 'round'; g.strokeStyle = stroke; g.lineWidth = lw; g.strokeText(s, x, y); }
  g.fillStyle = fill; g.fillText(s, x, y);
}
function fitText(g: CanvasRenderingContext2D, s: string, maxW: number, px: number, weight = 800, italic = false) {
  g.font = `${italic ? 'italic ' : ''}${weight} ${px}px ${FONT}`;
  const w = g.measureText(s).width;
  return w > maxW ? Math.floor((px * maxW) / w) : px;
}
const GOLD = '#d9ad45', GOLD2 = '#f2d27a', NAVY = '#16264c';
function laurel(g: CanvasRenderingContext2D, cx: number, cy: number, R: number, col: string) {
  g.fillStyle = col;
  for (const sd of [-1, 1]) for (let i = 0; i < 9; i++) {
    const a = Math.PI / 2 + sd * (0.35 + i * 0.27), x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R;
    g.save(); g.translate(x, y); g.rotate(a + sd * 0.9); g.beginPath(); g.ellipse(0, 0, R * 0.16, R * 0.06, 0, 0, Math.PI * 2); g.fill(); g.restore();
  }
}

/** Artwork by id; w and h are the decal size in metres (keeps the canvas aspect ratio). */
function art(id: string, w: number, h: number): THREE.MeshStandardMaterial {
  return artMat(id + ':' + (w / h).toFixed(2), w, h, (g, W, H) => {
    switch (id) {
      case 'anniv-fin': {
        // gold laurel ring around a large '80', 'YEARS' below, gold sweep behind
        g.fillStyle = 'rgba(217,173,69,0.95)'; g.beginPath(); g.moveTo(0, H * 0.95); g.quadraticCurveTo(W * 0.5, H * 0.55, W, H * 0.05); g.lineTo(W, H * 0.22); g.quadraticCurveTo(W * 0.55, H * 0.68, 0, H); g.closePath(); g.fill();
        const R = Math.min(W, H) * 0.36, cx = W * 0.5, cy = H * 0.46;
        g.fillStyle = NAVY; g.beginPath(); g.arc(cx, cy, R * 1.05, 0, Math.PI * 2); g.fill();
        g.strokeStyle = GOLD; g.lineWidth = R * 0.08; g.beginPath(); g.arc(cx, cy, R * 0.98, 0, Math.PI * 2); g.stroke();
        laurel(g, cx, cy, R * 0.8, GOLD2);
        text(g, '80', cx, cy - R * 0.08, Math.round(R * 0.95), '#ffffff', GOLD, R * 0.05, 900);
        text(g, 'YEARS', cx, cy + R * 0.55, Math.round(R * 0.24), GOLD2, undefined, 0, 800);
        break;
      }
      case 'anniv-side': {
        const px = fitText(g, '80 YEARS · AIR ARM ANNIVERSARY', W * 0.94, H * 0.5, 800);
        g.fillStyle = GOLD; g.fillRect(W * 0.02, H * 0.84, W * 0.96, H * 0.08);
        text(g, '80 YEARS · AIR ARM ANNIVERSARY', W / 2, H * 0.42, px, GOLD2, NAVY, px * 0.12, 800);
        break;
      }
      case 'anniv-nose': text(g, '80-001', W / 2, H / 2, fitText(g, '80-001', W * 0.92, H * 0.8, 900), '#ffffff', GOLD, H * 0.06, 900); break;
      case 'anniv-wing': {
        // two gold chevrons pointing at the nose (top of the art), '80' between them
        g.fillStyle = GOLD;
        for (const k of [0.18, 0.62]) { g.beginPath(); g.moveTo(W * 0.5, H * k); g.lineTo(W, H * (k + 0.2)); g.lineTo(W, H * (k + 0.32)); g.lineTo(W * 0.5, H * (k + 0.12)); g.lineTo(0, H * (k + 0.32)); g.lineTo(0, H * (k + 0.2)); g.closePath(); g.fill(); }
        text(g, '80', W / 2, H * 0.5, Math.round(H * 0.16), '#ffffff', NAVY, H * 0.015, 900);
        break;
      }
      case 'display-fin': {
        // white star burst and the team number
        const cx = W / 2, cy = H / 2, R = Math.min(W, H) * 0.46;
        g.fillStyle = '#ffffff'; g.beginPath();
        for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, rr = i % 2 ? R * 0.55 : R; g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
        g.closePath(); g.fill();
        text(g, '7', cx, cy + R * 0.04, Math.round(R * 1.05), '#b3202b', '#ffffff', R * 0.04, 900, 'center', true);
        break;
      }
      case 'display-side': {
        const px = fitText(g, 'DISPLAY TEAM', W * 0.78, H * 0.62, 900, true);
        g.fillStyle = '#ffffff'; for (let i = 0; i < 3; i++) g.fillRect(W * (0.02 + i * 0.03), H * (0.32 + i * 0.14), W * 0.08, H * 0.06);
        text(g, 'DISPLAY TEAM', W * 0.58, H * 0.5, px, '#ffffff', '#5a0d12', px * 0.08, 900, 'center', true);
        break;
      }
      case 'display-wing': {
        // white sweep from the wing root to the tip, pointing at the nose
        g.fillStyle = '#ffffff';
        g.beginPath(); g.moveTo(0, H); g.quadraticCurveTo(W * 0.45, H * 0.35, W, 0); g.lineTo(W, H * 0.22); g.quadraticCurveTo(W * 0.5, H * 0.58, W * 0.18, H); g.closePath(); g.fill();
        g.beginPath(); g.moveTo(W * 0.28, H); g.quadraticCurveTo(W * 0.62, H * 0.62, W, H * 0.38); g.lineTo(W, H * 0.5); g.quadraticCurveTo(W * 0.66, H * 0.76, W * 0.42, H); g.closePath(); g.fill();
        break;
      }
      case 'ocean-fin': {
        g.fillStyle = 'rgba(16,40,70,0.92)'; g.fillRect(0, H * 0.18, W, H * 0.64);
        g.strokeStyle = '#ffffff'; g.lineWidth = H * 0.05;
        for (let k = 0; k < 2; k++) { g.beginPath(); for (let x = 0; x <= W; x += 8) g.lineTo(x, H * (0.32 + k * 0.12) + Math.sin(x / W * Math.PI * 4) * H * 0.04); g.stroke(); }
        const px = fitText(g, 'OCEAN PATROL', W * 0.92, H * 0.2, 800);
        text(g, 'OCEAN PATROL', W / 2, H * 0.66, px, '#ffffff', undefined, 0, 800);
        break;
      }
      case 'ocean-nose': text(g, '202', W / 2, H / 2, fitText(g, '202', W * 0.9, H * 0.85, 900), '#f2f4f6', '#1b2d44', H * 0.06, 900); break;
      case 'fleet-bow': text(g, '80', W / 2, H * 0.5, fitText(g, '80', W * 0.9, H * 0.9, 900), '#ffffff', '#1c232a', H * 0.07, 900); break;
      case 'fleet-side': {
        // commemorative ribbon: navy band with gold edges and white lettering
        g.fillStyle = '#1b2a4a'; g.fillRect(0, H * 0.2, W, H * 0.6);
        g.fillStyle = GOLD; g.fillRect(0, H * 0.14, W, H * 0.07); g.fillRect(0, H * 0.79, W, H * 0.07);
        const px = fitText(g, 'NAVAL COMMEMORATION · FLEET REVIEW', W * 0.9, H * 0.36, 800);
        text(g, 'NAVAL COMMEMORATION · FLEET REVIEW', W / 2, H * 0.5, px, '#ffffff', undefined, 0, 800);
        break;
      }
      case 'arctic-turret': text(g, '214', W / 2, H / 2, fitText(g, '214', W * 0.9, H * 0.85, 900), '#16191b', '#ffffff', H * 0.06, 900); break;
      case 'arctic-hull': {
        // red square with a white snowflake: the brigade sign
        const s = Math.min(W, H) * 0.92, x0 = (W - s) / 2, y0 = (H - s) / 2;
        g.fillStyle = '#b3202b'; g.fillRect(x0, y0, s, s);
        g.strokeStyle = '#ffffff'; g.lineWidth = s * 0.07; g.lineCap = 'round';
        const cx = W / 2, cy = H / 2, R = s * 0.36;
        for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); g.stroke();
          for (const sd of [-1, 1]) { const bx = cx + Math.cos(a) * R * 0.62, by = cy + Math.sin(a) * R * 0.62; g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + Math.cos(a + sd * 0.8) * R * 0.3, by + Math.sin(a + sd * 0.8) * R * 0.3); g.stroke(); } }
        break;
      }
      case 'dune-turret': text(g, 'C31', W / 2, H / 2, fitText(g, 'C31', W * 0.9, H * 0.85, 900), '#1d1a14', '#efe6cf', H * 0.07, 900); break;
      default: drawLiveryArt(id, g, W, H); break;
      case 'dune-hull': {
        const cx = W / 2, cy = H / 2, R = Math.min(W, H) * 0.47;
        g.fillStyle = '#e8c23a'; g.strokeStyle = '#1d1a14'; g.lineWidth = R * 0.08;
        g.beginPath(); g.moveTo(cx, cy - R); g.lineTo(cx + R, cy); g.lineTo(cx, cy + R); g.lineTo(cx - R, cy); g.closePath(); g.fill(); g.stroke();
        text(g, '3', cx, cy + R * 0.04, Math.round(R * 0.9), '#1d1a14', undefined, 0, 900);
        break;
      }
    }
  });
}

// ------------------------------------------------------------------------------------------- layouts
/** The private skin (privateSkin.ts): the picture on both wings, a round badge on the fins. Art is supplied at run time. */
function privateLayout(L: number): Spec[] {
  return [
    { face: 'top', x: 0.58, z: [0.3, 0.34, 0.26, 0.38, 0.22, 0.42, 0.46], y: [], w: L * 0.2, h: L * 0.2, art: 'private-wing', minN: 0.8 },
    { face: 'side', z: [0.11, 0.14, 0.08, 0.17, 0.2], y: [0.8, 0.74, 0.86, 0.68], w: L * 0.1, h: L * 0.1, art: 'private-fin', minN: 0.55 },
  ];
}

/** Decal layout of a V166 livery on an aircraft: character art, commemorative fin art or the team number. */
function liveryLayout(id: LiveryId, def: VehicleDef, L: number, num: number, Hh = 3): Spec[] {
  // tanks and ships wear only the anime art: the character badge on the turret, her portrait on a ship's hull side
  if (!isAir(def.cls)) {
    if (liveryGroup(id) !== 'anime') return [];
    const k = id.slice(4);
    if (isNaval(def.cls)) {
      const fb = Math.min(Hh, (def.shape.H as number) ?? Hh);
      return [
        { face: 'side', z: [0.42, 0.38, 0.46, 0.34, 0.5], y: [fb * 0.5, fb * 0.42, fb * 0.58], w: Math.min(L * 0.12, fb * 1.1), h: Math.min(L * 0.12, fb * 1.1), art: `ani-${k}-wing`, minN: 0.6, depth: 3 },
        { face: 'side', z: [0.8, 0.77, 0.83], y: [fb * 0.62, fb * 0.5, fb * 0.72], w: L * 0.1, h: L * 0.1 * 0.19, art: `ani-${k}-side`, minN: 0.6, depth: 3 },
      ];
    }
    return [
      { face: 'side', z: [], y: [], w: 0.95, h: 0.95, art: `ani-${k}-fin`, part: 'turret', minN: 0.45 },
      { face: 'side', z: [0.5, 0.45, 0.55, 0.4, 0.6, 0.35], y: [0.42, 0.36, 0.48, 0.3], w: 2.0, h: 0.38, art: `ani-${k}-side`, minN: 0.55 },
    ];
  }
  const fin: Spec = { face: 'side', z: [0.11, 0.14, 0.08, 0.17, 0.2], y: [0.8, 0.74, 0.86, 0.68], w: L * 0.1, h: L * 0.1, art: '', minN: 0.55 };
  const side: Spec = { face: 'side', z: [0.42, 0.38, 0.46, 0.34, 0.5, 0.3], y: [], scan: [0.08, 0.7], w: L * 0.22, h: L * 0.032, art: '', minN: 0.6 };
  const nose: Spec = { face: 'side', z: [0.82, 0.79, 0.85, 0.76, 0.88], y: [], scan: [0.08, 0.75], w: L * 0.05, h: L * 0.04, art: '', minN: 0.6 };
  const wing: Spec = { face: 'top', x: 0.58, z: [0.3, 0.34, 0.26, 0.38, 0.22, 0.42, 0.46], y: [], w: L * 0.19, h: L * 0.19, art: '', minN: 0.8 };
  const g = liveryGroup(id);
  if (g === 'anime') {
    const k = id.slice(4);
    return [{ ...fin, art: `ani-${k}-fin` }, { ...side, art: `ani-${k}-side` }, { ...nose, w: L * 0.045, h: L * 0.045, art: `ani-${k}-nose` }, { ...wing, art: `ani-${k}-wing` }];
  }
  if (g === 'commem') {
    const n = commemNation(def.id) ?? 'usa', y = COMMEM_YEAR[n];
    return [{ ...fin, art: `commem-fin-${n}-${y}` }, { ...side, art: `commem-side-${n}-${y}` }];
  }
  if (g === 'team') {
    const finArt: Spec = id === 'tm-stars' ? { ...fin, art: 'stars-fin' } : { ...fin, w: L * 0.07, h: L * 0.07, art: `num-${id}-${num}` };
    const l = [finArt, { ...nose, art: `nose-${id}-${num}` }];
    if (id === 'tm-suisse') l.push({ face: 'bot', x: 0, z: [0.5, 0.45, 0.55, 0.4, 0.6], y: [], w: L * 0.2, h: L * 0.2, art: 'cross-belly', minN: 0.55 });
    return l;
  }
  return [];
}

/** Decal layout of each theme by vehicle class (fractions of the model's bounding box; sizes in metres). */
function layout(theme: ThemeId, def: VehicleDef, L: number, Hh: number): Spec[] {
  if (isAir(def.cls)) {
    const fin: Spec = { face: 'side', z: [0.11, 0.14, 0.08, 0.17, 0.2], y: [0.8, 0.74, 0.86, 0.68], w: L * 0.13, h: L * 0.1, art: theme + '-fin', minN: 0.55 };
    const side: Spec = { face: 'side', z: [0.42, 0.38, 0.46, 0.34, 0.5, 0.3], y: [], scan: [0.08, 0.7], w: L * 0.24, h: L * 0.035, art: theme + '-side', minN: 0.6 };
    const nose: Spec = { face: 'side', z: [0.82, 0.79, 0.85, 0.76, 0.88], y: [], scan: [0.08, 0.75], w: L * 0.085, h: L * 0.032, art: theme + '-nose', minN: 0.6 };
    const wing: Spec = { face: 'top', x: 0.58, z: [0.3, 0.34, 0.26, 0.38, 0.22, 0.42, 0.46], y: [], w: L * 0.2, h: L * 0.2, art: theme + '-wing', minN: 0.8 };
    if (theme === 'anniv') return [fin, side, nose, wing];
    // the sweep has no lettering, so the right wing gets the mirror image and the pair stays symmetric
    if (theme === 'display') return [{ ...fin, art: 'display-fin', w: L * 0.1, h: L * 0.1 }, side, { ...wing, art: 'display-wing', w: L * 0.22, h: L * 0.14, mirror: true }];
    if (theme === 'ocean') return [{ ...fin, art: 'ocean-fin', w: L * 0.14, h: L * 0.06, y: [0.72, 0.78, 0.66, 0.84] }, { ...nose, art: 'ocean-nose' }];
  }
  if (isNaval(def.cls)) {
    // hull sides: number near the bow, ribbon amidships (heights from the hull's freeboard, not the masts)
    const fb = Math.min(Hh, (def.shape.H as number) ?? Hh);
    return [
      { face: 'side', z: [0.88, 0.86, 0.9], y: [fb * 0.62, fb * 0.5, fb * 0.72], w: L * 0.06, h: fb * 0.55, art: 'fleet-bow', minN: 0.6, depth: 3 },
      { face: 'side', z: [0.5, 0.46, 0.54], y: [fb * 0.45, fb * 0.35, fb * 0.55], w: L * 0.22, h: fb * 0.28, art: 'fleet-side', minN: 0.6, depth: 3 },
    ];
  }
  // tanks and other ground vehicles: turret number on both turret sides, unit sign on the hull sides
  return [
    { face: 'side', z: [], y: [], w: 1.0, h: 0.42, art: theme + '-turret', part: 'turret', minN: 0.45 },
    { face: 'side', z: [0.72, 0.68, 0.64, 0.6, 0.56, 0.52, 0.76, 0.4, 0.34, 0.28], y: [0.42, 0.36, 0.48, 0.3, 0.54], w: 0.5, h: 0.5, art: theme + '-hull', minN: 0.55 },
  ];
}

// ------------------------------------------------------------------------------------------- projection
interface Piece { parent: number; geo: THREE.BufferGeometry; mat: THREE.Material; face: Face; art: string; side: number; mirror: boolean; w: number; h: number }
const pieceCache = new Map<string, Piece[]>();
/** Absolute heights for ships (metres above the waterline); fractions for everything else. */
const absY = (def: VehicleDef) => isNaval(def.cls);

/** Keep only triangles that face the projector (no reversed art on the far side of a thin fin). */
function facing(g: THREE.BufferGeometry, dir: THREE.Vector3, minN: number) {
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  const keep: number[] = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), fn = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    fn.subVectors(c, b).cross(a.clone().sub(b)).normalize();
    // the lathe and loft surfaces wind both ways; trust the stored vertex normals, fall back to the face normal
    const vn = n ? new THREE.Vector3().fromBufferAttribute(n, i).add(new THREE.Vector3().fromBufferAttribute(n, i + 1)).add(new THREE.Vector3().fromBufferAttribute(n, i + 2)).normalize() : fn;
    // the vertex normals pick the near side; the face itself must also be turned towards the projector, or the
    // art smears along edges seen side-on (rounded fin edges keep outward vertex normals)
    if (vn.dot(dir) >= minN * 0.7 && Math.abs(fn.dot(dir)) >= 0.42) keep.push(i, i + 1, i + 2);
  }
  const out = new THREE.BufferGeometry();
  const pick = (attr: THREE.BufferAttribute, k: number) => { const arr = new Float32Array(keep.length * k); keep.forEach((v, j) => { for (let q = 0; q < k; q++) arr[j * k + q] = attr.array[v * k + q]; }); return new THREE.BufferAttribute(arr, k); };
  out.setAttribute('position', pick(p as THREE.BufferAttribute, 3));
  if (n) out.setAttribute('normal', pick(n as THREE.BufferAttribute, 3));
  out.setAttribute('uv', pick(uv as THREE.BufferAttribute, 2));
  g.dispose();
  return out;
}


/**
 * Exact stand-in for raycaster.intersectObjects(meshes, false) for rays along a world axis (all the rays the decal
 * placement casts). Each mesh's triangles are binned by their world-space bounds on the plane across the ray; a ray
 * is then tested, with three's own Mesh.raycast, against a proxy mesh that shares the mesh's attributes, material and
 * transform but indexes only the triangles in the ray's cell (in their original order). A triangle outside the cell
 * cannot be hit, so the hits, their order and every value in them are the ones the full test returns; it only skips
 * the misses (the full test cost a few hundred milliseconds per aircraft and skin on first use, up to 1.4 s).
 */
class AxisRays {
  private bins = new Map<string, { lo0: number; lo1: number; inv: number; n0: number; n1: number; cells: Map<number, THREE.Mesh | null>; tris: Int32Array[] } | null>();
  private ray = new THREE.Raycaster();
  constructor(private meshes: THREE.Mesh[]) {}
  private static readonly CELL = 0.2;
  private grid(m: THREE.Mesh, mi: number, axis: number) {
    const key = mi + ':' + axis;
    if (this.bins.has(key)) return this.bins.get(key)!;
    const g = m.geometry, pos = g.attributes.position as THREE.BufferAttribute, idx = g.index;
    const morph = g.morphAttributes.position as THREE.BufferAttribute[] | undefined;
    const a0 = axis === 0 ? 1 : 0, a1 = 2; // plane across the ray: (y, z) for x rays, (x, z) for y rays
    const start = Math.max(0, g.drawRange.start), end = Math.min(idx ? idx.count : pos.count, g.drawRange.start + g.drawRange.count);
    const triCount = Math.max(0, Math.floor((end - start) / 3));
    if (!pos || triCount === 0) { this.bins.set(key, null); return null; }
    const e = m.matrixWorld.elements, v = new Float64Array(3);
    const world = (vi: number, out: number[], k: number) => {
      // base position and, for morph targets, every target fully applied (a conservative box around any blend)
      const sets: [number, number, number][] = [[pos.getX(vi), pos.getY(vi), pos.getZ(vi)]];
      if (morph) for (const t of morph) { const r = g.morphTargetsRelative; sets.push(r ? [sets[0][0] + t.getX(vi), sets[0][1] + t.getY(vi), sets[0][2] + t.getZ(vi)] : [t.getX(vi), t.getY(vi), t.getZ(vi)]); }
      for (const [x, y, z] of sets) {
        v[0] = e[0] * x + e[4] * y + e[8] * z + e[12]; v[1] = e[1] * x + e[5] * y + e[9] * z + e[13]; v[2] = e[2] * x + e[6] * y + e[10] * z + e[14];
        out[k] = Math.min(out[k], v[a0]); out[k + 1] = Math.max(out[k + 1], v[a0]); out[k + 2] = Math.min(out[k + 2], v[a1]); out[k + 3] = Math.max(out[k + 3], v[a1]);
      }
    };
    const box = new Float64Array(triCount * 4);
    let lo0 = Infinity, hi0 = -Infinity, lo1 = Infinity, hi1 = -Infinity;
    const b = [0, 0, 0, 0];
    for (let t = 0; t < triCount; t++) {
      b[0] = b[2] = Infinity; b[1] = b[3] = -Infinity;
      for (let j = 0; j < 3; j++) { const p = start + t * 3 + j; world(idx ? idx.getX(p) : p, b, 0); }
      const pad = 1e-4 * (1 + Math.max(Math.abs(b[0]), Math.abs(b[1]), Math.abs(b[2]), Math.abs(b[3])));
      box[t * 4] = b[0] - pad; box[t * 4 + 1] = b[1] + pad; box[t * 4 + 2] = b[2] - pad; box[t * 4 + 3] = b[3] + pad;
      lo0 = Math.min(lo0, box[t * 4]); hi0 = Math.max(hi0, box[t * 4 + 1]); lo1 = Math.min(lo1, box[t * 4 + 2]); hi1 = Math.max(hi1, box[t * 4 + 3]);
    }
    const inv = 1 / AxisRays.CELL, n0 = Math.max(1, Math.ceil((hi0 - lo0) * inv) + 1), n1 = Math.max(1, Math.ceil((hi1 - lo1) * inv) + 1);
    const lists: number[][] = Array.from({ length: n0 * n1 }, () => []);
    for (let t = 0; t < triCount; t++) {
      const c0a = Math.floor((box[t * 4] - lo0) * inv), c0b = Math.floor((box[t * 4 + 1] - lo0) * inv), c1a = Math.floor((box[t * 4 + 2] - lo1) * inv), c1b = Math.floor((box[t * 4 + 3] - lo1) * inv);
      for (let i = c0a; i <= c0b; i++) for (let k = c1a; k <= c1b; k++) lists[i * n1 + k].push(t);
    }
    const out = { lo0, lo1, inv, n0, n1, cells: new Map<number, THREE.Mesh | null>(), tris: lists.map((l) => Int32Array.from(l)) };
    this.bins.set(key, out);
    return out;
  }
  private proxy(m: THREE.Mesh, grid: NonNullable<ReturnType<AxisRays['grid']>>, cell: number) {
    let p = grid.cells.get(cell);
    if (p !== undefined) return p;
    const tris = grid.tris[cell];
    if (!tris.length) { grid.cells.set(cell, null); return null; }
    const g = m.geometry, idx = g.index, start = Math.max(0, g.drawRange.start), ix = new Uint32Array(tris.length * 3);
    for (let i = 0; i < tris.length; i++) for (let j = 0; j < 3; j++) { const q = start + tris[i] * 3 + j; ix[i * 3 + j] = idx ? idx.getX(q) : q; }
    const pg = new THREE.BufferGeometry();
    for (const k in g.attributes) pg.setAttribute(k, g.attributes[k]);
    pg.morphAttributes = g.morphAttributes; pg.morphTargetsRelative = g.morphTargetsRelative;
    pg.setIndex(new THREE.BufferAttribute(ix, 1));
    if (!g.boundingSphere) g.computeBoundingSphere(); if (!g.boundingBox) g.computeBoundingBox();
    pg.boundingSphere = g.boundingSphere; pg.boundingBox = g.boundingBox;
    p = new THREE.Mesh(pg, m.material);
    p.matrixWorld.copy(m.matrixWorld); p.matrixAutoUpdate = false; p.matrixWorldAutoUpdate = false;
    p.morphTargetInfluences = m.morphTargetInfluences; p.morphTargetDictionary = m.morphTargetDictionary;
    p.layers.mask = m.layers.mask;
    grid.cells.set(cell, p);
    return p;
  }
  /** The same list raycaster.intersectObjects(meshes, false) gives for this ray (with far = `far`, near = 0). */
  intersect(o: THREE.Vector3, d: THREE.Vector3, far: number, fallback: THREE.Raycaster): THREE.Intersection[] {
    const axis = d.y === 0 && d.z === 0 && d.x !== 0 ? 0 : d.x === 0 && d.z === 0 && d.y !== 0 ? 1 : -1;
    if (axis < 0) { fallback.set(o, d); fallback.far = far; return fallback.intersectObjects(this.meshes, false); }
    const r = this.ray; r.set(o, d); r.near = 0; r.far = far; r.layers.mask = fallback.layers.mask;
    const c0 = axis === 0 ? o.y : o.x, c1 = o.z, hits: THREE.Intersection[] = [];
    this.meshes.forEach((m, mi) => {
      if (!m.layers.test(r.layers)) return;
      const gr = this.grid(m, mi, axis); if (!gr) return;
      const i = Math.floor((c0 - gr.lo0) * gr.inv), k = Math.floor((c1 - gr.lo1) * gr.inv);
      if (i < 0 || k < 0 || i >= gr.n0 || k >= gr.n1) return;
      const p = this.proxy(m, gr, i * gr.n1 + k); if (!p) return;
      const before = hits.length;
      p.raycast(r, hits);
      for (let j = before; j < hits.length; j++) hits[j].object = m;
    });
    return hits.sort((a, b) => a.distance - b.distance);
  }
  dispose() { for (const g of this.bins.values()) if (g) for (const p of g.cells.values()) p?.geometry.setIndex(null); }
}

/**
 * DecalGeometry projects every triangle of a mesh, though only the few under the marking survive its clipping. Give
 * it a proxy that indexes only the triangles whose world bounds reach the projector's bounding sphere (in their
 * original order, sharing the mesh's attributes and transform): a triangle outside it cannot reach the projector box,
 * so it would have been clipped away to nothing. Same decal, a fraction of the work.
 */
const triBoxCache = new WeakMap<THREE.Mesh, Float64Array>();
function decalOn(mesh: THREE.Mesh, point: THREE.Vector3, euler: THREE.Euler, size: THREE.Vector3) {
  const g = mesh.geometry, pos = g.attributes.position as THREE.BufferAttribute, idx = g.index;
  if (!pos) return new DecalGeometry(mesh, point, euler, size);
  const n = idx ? idx.count : pos.count, tris = Math.floor(n / 3);
  let bx = triBoxCache.get(mesh);
  if (!bx) {
    bx = new Float64Array(tris * 6); const e = mesh.matrixWorld.elements;
    for (let t = 0; t < tris; t++) {
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (let j = 0; j < 3; j++) {
        const vi = idx ? idx.getX(t * 3 + j) : t * 3 + j, x = pos.getX(vi), y = pos.getY(vi), z = pos.getZ(vi);
        const wx = e[0] * x + e[4] * y + e[8] * z + e[12], wy = e[1] * x + e[5] * y + e[9] * z + e[13], wz = e[2] * x + e[6] * y + e[10] * z + e[14];
        x0 = Math.min(x0, wx); x1 = Math.max(x1, wx); y0 = Math.min(y0, wy); y1 = Math.max(y1, wy); z0 = Math.min(z0, wz); z1 = Math.max(z1, wz);
      }
      bx.set([x0, x1, y0, y1, z0, z1], t * 6);
    }
    triBoxCache.set(mesh, bx);
  }
  const r = 0.5 * Math.hypot(size.x, size.y, size.z) * 1.02 + 1e-3;
  const keep: number[] = [];
  for (let t = 0; t < tris; t++) {
    const o = t * 6;
    if (bx[o] > point.x + r || bx[o + 1] < point.x - r || bx[o + 2] > point.y + r || bx[o + 3] < point.y - r || bx[o + 4] > point.z + r || bx[o + 5] < point.z - r) continue;
    for (let j = 0; j < 3; j++) keep.push(idx ? idx.getX(t * 3 + j) : t * 3 + j);
  }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', pos); if (g.attributes.normal) pg.setAttribute('normal', g.attributes.normal);
  pg.setIndex(new THREE.BufferAttribute(new Uint32Array(keep), 1));
  const proxy = new THREE.Mesh(pg, mesh.material); proxy.matrixWorld.copy(mesh.matrixWorld);
  // DecalGeometry reads only the geometry and matrixWorld of the mesh it is given
  return new DecalGeometry(proxy, point, euler, size);
}

function buildPieces(root: THREE.Object3D, def: VehicleDef, theme: ThemeId | LiveryId, num = 1): Piece[] {
  root.updateMatrixWorld(true);
  const nodes: THREE.Object3D[] = []; root.traverse((o) => nodes.push(o));
  // painted surfaces only (no glass, flames, running gear or the far-LOD stand-ins)
  const paint: THREE.Mesh[] = [], solid: THREE.Mesh[] = [];
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || Array.isArray(m.material)) return;
    let p: THREE.Object3D | null = o; while (p) { if (p.userData.role === 'lodfar' || p.userData.role === 'stores' || p.userData.role === 'flame') return; p = p.parent; }
    const mt = m.material as THREE.Material;
    if (mt.userData?.skinSlot || mt.name?.startsWith('jet:paint')) paint.push(m);
    // anything else solid can hide a marking (tracks, wheels, gear, pods): the marking must be the first thing a ray meets
    if (!mt.transparent && (mt as THREE.MeshStandardMaterial).isMeshStandardMaterial && !(m as unknown as THREE.InstancedMesh).isInstancedMesh) solid.push(m);
  });
  if (!paint.length) return [];
  const box = new THREE.Box3(); paint.forEach((m) => box.expandByObject(m));
  const sz = box.getSize(new THREE.Vector3());
  const L = sz.z, Hh = sz.y;
  const ray = new THREE.Raycaster();
  const axisRays = new AxisRays(solid);
  const pieces: Piece[] = [];
  // fuselage datum: the height of the nose tip. Side lettering is centred near it, which keeps it on the flat
  // fuselage side above the wing roots and the stores rather than on an intake or the belly
  let datumY = box.min.y + Hh * 0.45, maxZ = -Infinity;
  const vtx = new THREE.Vector3();
  for (const m of paint) { const pos = m.geometry.attributes.position; for (let i = 0; i < pos.count; i += 3) { vtx.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld); if (vtx.z > maxZ) { maxZ = vtx.z; datumY = vtx.y; } } }
  const turretNode = (() => { let t: THREE.Object3D | undefined; root.traverse((o) => { if (o.userData.role === 'turret') t = o; }); return t; })();
  for (const sp of theme === ('private' as string) ? privateLayout(L) : isLivery(theme) ? liveryLayout(theme, def, L, num, Hh) : layout(theme, def, L, Hh)) {
    for (const sd of [1, -1]) {
      if (sp.face === 'bot' && sp.x === 0 && sd < 0) continue; // one centred marking under the belly
      let hit: THREE.Intersection | null = null;
      const tryRay = (o: THREE.Vector3, d: THREE.Vector3) => {
        const hs = axisRays.intersect(o, d, 400, ray);
        const h = hs[0];
        if (!h || !h.face || !paint.includes(h.object as THREE.Mesh)) return null;
        const nrm = h.face.normal.clone().transformDirection(h.object.matrixWorld);
        if (nrm.dot(d) > 0) nrm.negate();
        return -nrm.dot(d) >= (sp.minN ?? 0.5) ? { h, nrm } : null;
      };
      let res: { h: THREE.Intersection; nrm: THREE.Vector3 } | null = null, scale = 1;
      // a marking must sit on one flat panel: rays at its corners meet the same side within a few centimetres
      const fits = (r: { h: THREE.Intersection; nrm: THREE.Vector3 } | null, w: number, hh: number) => {
        if (!r) return null;
        const p = r.h.point;
        for (const [dz, dy] of [[-0.45, 0], [0.45, 0], [0, -0.38], [0, 0.38], [-0.4, -0.3], [0.4, 0.3]]) {
          const q = tryRay(new THREE.Vector3(sd * (box.max.x + 2), p.y + dy * hh, p.z + dz * w), new THREE.Vector3(-sd, 0, 0));
          if (!q || Math.abs(q.h.point.x - p.x) > Math.max(0.12, w * 0.08)) return null;
        }
        return r;
      };
      if (sp.part === 'turret' && turretNode) {
        const tb = new THREE.Box3().setFromObject(turretNode), tc = tb.getCenter(new THREE.Vector3()), ts = tb.getSize(new THREE.Vector3());
        for (const fz of [0, -0.12, 0.12, -0.25, -0.35, 0.22, 0.3]) for (const fy of [0.5, 0.4, 0.6, 0.3, 0.2]) {
          if (res) break;
          res = fits(tryRay(new THREE.Vector3(sd * (box.max.x + 2), tb.min.y + ts.y * fy, tc.z + fz * ts.z), new THREE.Vector3(-sd, 0, 0)), sp.w, sp.h);
        }
        // turret sides covered in reactive armour or stowage: the number goes on the front of the side skirt
        for (const fz of [0.6, 0.55, 0.66, 0.5]) for (const fy of [0.42, 0.36, 0.48]) {
          if (res) break;
          res = fits(tryRay(new THREE.Vector3(sd * (box.max.x + 2), box.min.y + fy * Hh, box.min.z + fz * L), new THREE.Vector3(-sd, 0, 0)), sp.w, sp.h);
        }
      } else if (sp.face === 'side' && sp.scan) {
        // at each station scan up the side for the tallest run of smooth panel facing this way (no wing roots,
        // intakes or gear doors in it) and centre the marking on that run, scaled down if the panel is shorter
        const B: { best: { r: { h: THREE.Intersection; nrm: THREE.Vector3 }; len: number } | null } = { best: null };
        for (const fz of sp.z) {
          const z = box.min.z + fz * L, step = Math.max(0.05, Hh / 90);
          let run: { h: THREE.Intersection; nrm: THREE.Vector3 }[] = [];
          const close = () => {
            if (run.length > 1) {
              const len = (run.length - 1) * step, mid = run[Math.floor(run.length / 2)];
              if (Math.abs(mid.h.point.y - datumY) < Hh * 0.16 && (!B.best || len > B.best.len)) B.best = { r: mid, len };
            }
            run = [];
          };
          for (let y = Math.max(box.min.y + sp.scan[0] * Hh, datumY - Hh * 0.26); y <= Math.min(box.min.y + sp.scan[1] * Hh, datumY + Hh * 0.26); y += step) {
            const r = tryRay(new THREE.Vector3(sd * (box.max.x + 2), y, z), new THREE.Vector3(-sd, 0, 0));
            if (r && run.length && Math.abs(r.h.point.x - run[run.length - 1].h.point.x) > step * 2.5) close();
            if (r) run.push(r); else close();
          }
          close();
          if (B.best && B.best.len >= sp.h * 1.05) break;
        }
        const best = B.best;
        if (best && best.len >= sp.h * 0.45) { res = best.r; scale = Math.min(1, best.len / (sp.h * 1.05)); }
      } else if (sp.face === 'side') {
        for (const fz of sp.z) for (const fy of sp.y) {
          if (res) break;
          const y = absY(def) ? fy : box.min.y + fy * Hh;
          const r = tryRay(new THREE.Vector3(sd * (box.max.x + 2), y, box.min.z + fz * L), new THREE.Vector3(-sd, 0, 0));
          // aircraft fins are one flat plate and ship hulls curve smoothly; tank hulls and turrets carry hatches,
          // boxes and skirts that a marking must not straddle
          res = isAir(def.cls) || isNaval(def.cls) ? r : fits(r, sp.w, sp.h);
        }
      } else if (sp.face === 'bot') {
        for (const fz of sp.z) {
          if (res) break;
          res = tryRay(new THREE.Vector3(sd * sp.x! * sz.x * 0.5, box.min.y - 2, box.min.z + fz * L), new THREE.Vector3(0, 1, 0));
        }
      } else {
        for (const fz of sp.z) {
          if (res) break;
          res = tryRay(new THREE.Vector3(sd * sp.x! * sz.x * 0.5, box.max.y + 2, box.min.z + fz * L), new THREE.Vector3(0, -1, 0));
        }
      }
      if (!res) continue;
      hit = res.h;
      // projector: +z along the outward normal, x to the viewer's right, text upright (side) or nose-up (top)
      const up = sp.face !== 'side' ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
      const n = res.nrm.clone(); if (sp.face === 'side') { n.y *= 0.5; n.normalize(); }
      const mtx = new THREE.Matrix4().lookAt(hit.point.clone().add(n), hit.point, up);
      const euler = new THREE.Euler().setFromRotationMatrix(mtx);
      // wing art on the right wing is the mirror layout of the left: flip it so the sweep runs root to tip on both
      const flip = !!sp.mirror && sd < 0;
      const size = new THREE.Vector3(sp.w * scale, sp.h * scale, sp.depth ?? Math.min(0.9, Math.max(0.3, sp.h * 0.6)));
      const mat = art(sp.art, sp.w, sp.h);
      for (const mesh of paint) {
        const mb = new THREE.Box3().setFromObject(mesh);
        if (mb.distanceToPoint(hit.point) > Math.hypot(size.x, size.y)) continue;
        let g: THREE.BufferGeometry = decalOn(mesh, hit.point, euler, size);
        if (!g.attributes.position || g.attributes.position.count === 0) { g.dispose(); continue; }
        if (flip) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i)); }
        g = facing(g, n, sp.minN ?? 0.5);
        if (!g.attributes.position.count) { g.dispose(); continue; }
        // into the space of the part that carries the surface (turrets turn, control surfaces move)
        const parent = mesh.parent ?? root;
        g.applyMatrix4(new THREE.Matrix4().copy(parent.matrixWorld).invert());
        g.computeBoundingSphere();
        pieces.push({ parent: nodes.indexOf(parent), geo: g, mat, face: sp.face, art: sp.art, side: sd, mirror: flip, w: size.x, h: size.y });
      }
    }
  }
  return pieces;
}

/**
 * Add a theme's markings to a freshly cloned model. `root` must still have the prototype's node order (call before
 * anything else is added to the clone). Returns the number of decal meshes added.
 */
export function applyThemeDecals(root: THREE.Object3D, proto: THREE.Object3D, def: VehicleDef, skin: string, num = 1): number {
  const priv = skin === 'private' && isAir(def.cls);
  const lv = priv || isLivery(skin) && (isAir(def.cls) ? !['polar', 'tiger', 'dig-wood', 'dig-desert', 'woodland81', 'blocks', 'dig-navy'].includes(skin) : liveryGroup(skin) === 'anime');
  if (!isTheme(skin) && !lv) return 0;
  // team liveries carry an aircraft number (formation wingmen 2, 3, ...); the number is part of the art
  const n = lv && !priv && liveryGroup(skin as LiveryId) === 'team' ? Math.max(1, Math.min(9, num | 0)) : 1;
  const key = def.id + ':' + skin + ':' + n;
  let pieces = pieceCache.get(key);
  if (!pieces) { pieces = buildPieces(proto, def, skin as ThemeId | LiveryId, n); pieceCache.set(key, pieces); }
  const nodes: THREE.Object3D[] = []; root.traverse((o) => nodes.push(o));
  for (const pc of pieces) {
    const parent = nodes[pc.parent]; if (!parent) continue;
    const m = new THREE.Mesh(pc.geo, pc.mat); m.castShadow = false; m.receiveShadow = true; m.renderOrder = 2;
    m.userData.decal = { face: pc.face, art: pc.art, side: pc.side, mirror: pc.mirror, w: pc.w, h: pc.h };
    parent.add(m);
  }
  return pieces.length;
}
