// Aircraft whose exterior is a GLB file: ext/modernjets, ext/ww2air and ext/pacificair (credits in each folder).
// The prototype is made at once with empty slots; the file is fetched in the background and fills the slots. Clones
// share geometry and materials with the prototype, so aircraft already on screen fill in too.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { rigSeat, rigShell, rigUrl } from './rigJets';
import { f35cPortrait } from './f35cPortrait';
import { glbProps } from './glbCatalog';

export interface GlbJet {
  file: string; L: number; meshes: number;
  /** meshes of the far file when they differ, and how far the nose sits ahead of the file's origin */
  farMeshes?: number; noseZ?: number;
  /** propellers: hub position in game axes (+Z nose); each takes one of the meshes. `fixed`: the wheels are part of the shell */
  props?: [number, number, number][]; fixed?: boolean; tail?: { y: number; zf: number };
  /** underside height at the wheels, wheel stations (metres from the nose) */
  belly: number; nose: { zf: number; r: number }; main: { x: number; zf: number; r: number };
  /** exhausts that show a plume: side offset, height, station, radius */
  noz: { x: number; y: number; zf: number; r: number }[];
}
export const glbJets: Record<string, GlbJet> = {
  j10a: { file: 'j-10a', L: 16.78, meshes: 3, belly: -1.7, nose: { zf: 5.6, r: .3 }, main: { x: 1.15, zf: 9.7, r: .38 }, noz: [{ x: 0, y: -1.26, zf: 16.45, r: .43 }] },
  tejas: { file: 'tejas', L: 13.2, meshes: 3, belly: -1.45, nose: { zf: 4.2, r: .25 }, main: { x: 1.05, zf: 7.6, r: .33 }, noz: [{ x: 0, y: -1.02, zf: 13.1, r: .34 }] },
  f35c: { file: 'f-35c', L: 15.7, meshes: 2, belly: -1.45, nose: { zf: 4.3, r: .3 }, main: { x: 1.9, zf: 9.3, r: .42 }, noz: [{ x: 0, y: -.69, zf: 14.35, r: .47 }] },
  b52h: { file: 'b-52h', L: 48.5, meshes: 1, belly: -2.8, nose: { zf: 9.5, r: .7 }, main: { x: 1.3, zf: 25, r: .7 }, noz: [] },
  xb70: { file: 'xb-70', L: 56.4, meshes: 3, belly: -3.4, nose: { zf: 26, r: .5 }, main: { x: 3.2, zf: 40, r: .55 }, noz: [-1, 1].flatMap(s => [.75, 2.25, 3.8].map(x => ({ x: s * x, y: -1.7, zf: 53.4, r: .68 }))) },
};
// x, station and underside of the main wheels; propeller hubs (the files' -Z nose turned to +Z)
const prop = (id: string, dir: 'a' | 'p', noseZ: number, main: [number, number, number], props: [number, number, number][], tailY: number, fixed = false): GlbJet => ({
  file: id, L: glbProps[id]!.L, meshes: (dir === 'a' ? 3 : 2) + props.length, farMeshes: (dir === 'a' ? 3 : 1) + props.length, noseZ, props, fixed,
  belly: main[2], nose: { zf: 1, r: .2 }, main: { x: main[0], zf: main[1], r: glbProps[id]!.heavy ? .42 : .33 }, noz: [], tail: { y: tailY, zf: glbProps[id]!.L * .88 },
});
Object.assign(glbJets, {
  spitfire: prop('spitfire', 'a', 3.05, [.85, 2.7, -.53], [[0, 0, 2.65]], -.25), hurricane: prop('hurricane', 'a', 3.44, [1.25, 3.2, -.58], [[0, 0, 3.02]], -.3),
  defiant: prop('defiant', 'a', 3.52, [1.7, 3.4, -.62], [[0, 0, 3.08]], -.25), blenheim: prop('blenheim', 'a', 4.63, [2.71, 3.4, -.5], [[-2.71, .06, 2.96], [2.71, .06, 2.96]], -.1),
  bf109: prop('bf109', 'a', 2.98, [.85, 2.6, -.53], [[0, 0, 2.62]], -.2), bf110: prop('bf110', 'a', 4.65, [2.59, 3.5, -.5], [[-2.59, .01, 2.67], [2.59, .01, 2.67]], 0),
  ju87: prop('ju87', 'a', 3.85, [1.5, 3.8, -.8], [[0, 0, 3.38]], -.4, true), he111: prop('he111', 'a', 6.59, [3.51, 5.7, -.7], [[-3.51, -.11, 3.31], [3.51, -.11, 3.31]], 0),
  p51d: prop('p51d', 'p', 4.91, [1.8, 3.6, -.51], [[0, 0, 4.42]], -.3), f4u1d: prop('f4u1d', 'p', 5.08, [1.9, 3.7, -1], [[0, 0, 4.8]], -.2),
  f6f5: prop('f6f5', 'p', 5.12, [1.7, 3.4, -.76], [[0, 0, 4.83]], -.2), tbm3: prop('tbm3', 'p', 6.24, [2.3, 4.2, -.59], [[0, 0, 5.9]], -.2),
  a6m5: prop('a6m5', 'p', 4.56, [1.75, 2.8, -.45], [[0, 0, 4.12]], -.05), d4y2: prop('d4y2', 'p', 5.11, [1.8, 3.7, -.55], [[0, 0, 4.62]], -.15),
  b6n2: prop('b6n2', 'p', 5.43, [2.2, 3.5, -.64], [[0, 0, 4.99]], -.1), g4m2: prop('g4m2', 'p', 9.98, [3.84, 7.1, -.3], [[-3.84, .43, 6.54], [3.84, .43, 6.54]], 0),
} satisfies Record<string, GlbJet>);
// Vite turns these into file addresses at build time.
const files: Record<string, string> = (() => {
  try { return import.meta.glob(['../ext/ww2air/models/*-low.glb', '../ext/pacificair/lod/*.glb', '../ext/modernjets/lod/*.glb'], { query: '?url', import: 'default', eager: true }); }
  catch { return {}; } // run without Vite (checks): plain file addresses below
})();
/** The far files; the near models are in ext/rigged (the originals they were built from stay in the source only). */
function farFile(j: GlbJet): string {
  const at = (p: string) => files['../ext/' + p] ?? new URL(/* @vite-ignore */ '../ext/' + p, import.meta.url).href;
  return at(!j.farMeshes ? `modernjets/lod/${j.file}.glb` : j.farMeshes === j.meshes ? `ww2air/models/${j.file}-low.glb` : `pacificair/lod/${j.file}.glb`);
}
export const isGlbJet = (kind: string) => Object.hasOwn(glbJets, kind);

const loads = new Map<string, Promise<void>>();
/** Resolves when every aircraft file asked for so far is in (or has failed). For checks and still pictures. */
export const glbJetsReady = () => Promise.all(loads.values()).then(() => undefined);
let read = async (url: string): Promise<THREE.Object3D> => (await new GLTFLoader().loadAsync(url)).scene;
export const loadGlb = (url: string) => read(url);
export const trackLoad = (id: string, p: Promise<unknown>) => { loads.set(id, p.then(() => undefined, e => { console.warn('model file did not load:', id, e); })); };
/** Tests read the files from disk. */
export function setGlbReader(f: typeof read) { read = f; }

/** The last slots are the propellers: each sits in its own turning group at the hub. */
function slots(n: number, into: THREE.Group, props: [number, number, number][] = []) {
  return Array.from({ length: n }, (_, i) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(9), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(6), 2));
    g.setIndex([0, 1, 2]);
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ name: 'glb:' + i }));
    m.castShadow = m.receiveShadow = true;
    const hub = props[i - (n - props.length)];
    if (hub) { const spin = new THREE.Group(); spin.position.set(...hub); spin.userData.role = 'fan'; spin.userData.strokes = 3; spin.userData.tempo = 26; spin.add(m); into.add(spin); }
    else into.add(m);
    return m;
  });
}
function fill(scene: THREE.Object3D, to: THREE.Mesh[], props: [number, number, number][] = []) {
  scene.updateMatrixWorld(true);
  // the files point the nose to -Z; the game's aircraft point to +Z
  const turn = new THREE.Matrix4().makeRotationY(Math.PI);
  let i = 0; const p = new THREE.Vector3(), first = to.length - props.length;
  scene.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return;
    let blades = -1;
    if (props.length) for (let q: THREE.Object3D | null = o; q; q = q.parent) if (/^Prop/.test(q.name)) {
      p.setFromMatrixPosition(q.matrixWorld).applyMatrix4(turn);
      blades = props.findIndex(h => Math.abs(h[0] - p.x) < .5); break;
    }
    const slot = blades >= 0 ? to[first + blades] : to[i++]; if (!slot) { console.warn('glb jet: more meshes than slots'); return; }
    const g = (o.geometry as THREE.BufferGeometry).clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(turn, o.matrixWorld));
    if (blades >= 0) g.translate(-p.x, -p.y, -p.z);
    slot.geometry.copy(g); slot.geometry.computeBoundingSphere(); slot.geometry.computeBoundingBox();
    const mat = slot.material as THREE.MeshStandardMaterial, name = mat.name;
    mat.copy(o.material as THREE.MeshStandardMaterial); mat.name = name; mat.needsUpdate = true;
  });
}
export function glbShell(kind: string, near: THREE.Group, far: THREE.Group) {
  const j = glbJets[kind]!, b = slots(j.farMeshes ?? j.meshes, far, j.props);
  const rig = rigShell(kind, near);
  const art = kind === 'f35c' ? f35cPortrait(near, far, b[0]!) : undefined;
  loads.set(kind, Promise.all([
    read(rigUrl(kind)).then(scene => { rig(scene); art?.closeUp(); }),
    read(farFile(j)).then(scene => { fill(scene, b, j.props); art?.distant(); }),
  ])
    .then(() => undefined, e => { console.warn('aircraft file did not load:', kind, e); }));
}

export const glbSeat = (kind: string, root: THREE.Group) => rigSeat(kind, root, url => read(url));

/** One GLB with a single part as a group that fills in when the file arrives, nose turned to +Z. */
export function glbPart(id: string, url: string): THREE.Group {
  const g = new THREE.Group(), to = slots(1, g);
  trackLoad(id, read(url).then(s => fill(s, to)));
  return g;
}
