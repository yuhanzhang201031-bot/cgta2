// Near models with moving parts for the GLB aircraft (Codex M1-M8, joined by scripts/build-rigs.py; credits in ext/rigged).
// rigs.json gives the skeleton, so the prototype can be cloned before its file arrives; the file only fills the slots.
import * as THREE from 'three';
import table from '../ext/rigged/rigs.json';
import seatTable from '../ext/rigged/seats.json';
import type { AirAnimIn } from './airanim';

type V3 = [number, number, number];
export interface RigPart { kind: string; side: number; ax: V3; a: number; b: number; t: V3; slide?: V3; hide?: number }
interface RigNode extends Partial<RigPart> { n: string; p: number; t: V3; m: string[] }
const rigs = table as unknown as Record<string, { mats: string[]; nodes: RigNode[] }>;
export const hasRig = (kind: string) => Object.hasOwn(rigs, kind);
const files: Record<string, string> = (() => {
  try { return import.meta.glob(['../ext/rigged/*.glb'], { query: '?url', import: 'default', eager: true }); } catch { return {}; }
})();
export const rigUrl = (kind: string) => files[`../ext/rigged/${kind}.glb`] ?? new URL(/* @vite-ignore */ `../ext/rigged/${kind}.glb`, import.meta.url).href;

/** Builds the empty skeleton in `near`; the returned function fills it from the loaded scene. */
export const rigShell = (kind: string, near: THREE.Group) => skeleton(kind, rigs[kind]!, near);
function skeleton(kind: string, rig: { mats: string[]; nodes: RigNode[] }, near: THREE.Group) {
  const mats = new Map(rig.mats.map(k => [k, new THREE.MeshStandardMaterial({ name: 'glb:rig:' + k })]));
  const groups: THREE.Group[] = [], slots: THREE.Mesh[][] = [];
  for (const n of rig.nodes) {
    const g = new THREE.Group(); g.name = n.n; g.position.fromArray(n.t);
    if (n.kind === 'prop') g.userData = { role: 'fan', strokes: 3, tempo: 26 };
    else if (n.kind) g.userData = { role: 'part', part: { kind: n.kind, side: n.side ?? 0, ax: n.ax, a: n.a ?? 0, b: n.b ?? 0, t: n.t, slide: n.slide, hide: n.hide } };
    slots.push(n.m.map(k => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(9), 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(6), 2)); geo.setIndex([0, 1, 2]);
      const m = new THREE.Mesh(geo, mats.get(k)); m.castShadow = k !== 'glass'; m.receiveShadow = true; g.add(m); return m;
    }));
    groups.push(g); (n.p < 0 ? near : groups[n.p]!).add(g);
  }
  return (scene: THREE.Object3D) => {
    const done = new Set<string>();
    rig.nodes.forEach((n, i) => {
      const from: THREE.Mesh[] = []; scene.getObjectByName('r' + i)?.traverse(o => { if (o instanceof THREE.Mesh) from.push(o); });
      if (from.length !== n.m.length) throw Error(`rig ${kind} ${n.n}: ${from.length} of ${n.m.length} meshes`);
      n.m.forEach((k, j) => {
        const slot = slots[i]![j]!.geometry; slot.dispose(); slot.deleteAttribute('uv'); slot.copy(from[j]!.geometry); slot.computeBoundingBox(); slot.computeBoundingSphere();
        if (done.has(k)) return; done.add(k);
        const m = mats.get(k)!, name = m.name; m.copy(from[j]!.material as THREE.MeshStandardMaterial); m.name = name; if (k !== 'glass') m.side = THREE.DoubleSide; m.needsUpdate = true;
      });
    });
  };
}

const Q = new THREE.Quaternion(), A = new THREE.Vector3(), R = Math.PI / 180;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), smooth = (t: number) => t * t * (3 - 2 * t);
/** `down`, `doors`: eased gear travel; `bay`, `flap`, `brake`, `canopy`: 0..1. Angles in degrees, + is trailing edge down (rudder: to the right). */
export function animateRig(parts: { o: THREE.Object3D; d: RigPart }[], s: AirAnimIn, k: { down: number; doors: number; bay: number; flap: number; brake: number; canopy: number }) {
  for (const { o, d } of parts) {
    if (d.kind === 'hood' || d.kind === 'needle') continue;
    let v = 0, slide = 0; const span = (x: number) => x > 0 ? x * d.b : -x * d.a;
    switch (d.kind) {
      case 'ail': v = span(clamp(-d.side * s.cr, -1, 1)); break;
      case 'stab': v = span(clamp(-s.cp, -1, 1)); break;
      case 'canard': v = span(clamp(s.cp, -1, 1)); break;
      case 'rud': v = span(clamp(s.cy + s.cr * .15, -1, 1)); break;
      case 'flap': case 'slat': v = d.b * k.flap; slide = k.flap; break;
      case 'brake': v = d.b * k.brake; break;
      case 'gdoor': v = d.b * k.doors; break;
      case 'gleg': v = d.a + (d.b - d.a) * k.down; o.visible = k.down > (d.hide ?? -1); break;
      case 'bay': v = d.b * k.bay; break;
      case 'canopy': v = d.b * k.canopy; slide = k.canopy; break;
      // F-35C: only the unpowered canopy display also raises the wing artwork.
      case 'deckFold': v = s.engineOn === false ? d.b * k.canopy : 0; break;
      case 'tip': v = d.b * smooth(clamp((s.speed - 300) / 140, 0, 1)); break;
    }
    o.quaternion.copy(Q.setFromAxisAngle(A.fromArray(d.ax), v * R));
    if (d.slide) o.position.set(d.t[0] + d.slide[0] * slide, d.t[1] + d.slide[1] * slide, d.t[2] + d.slide[2] * slide);
  }
}

// ---- the four aircraft with a cockpit (Codex C1, C2): drawn only for the player in the seat
type Seat = { eye: V3; mats: string[]; nodes: RigNode[] };
const seatRigs = seatTable as unknown as Record<string, Seat>, seatFill = new Map<string, () => void>();
/** Jets that borrow the live panel and interior of a near relative (render/galleryCabin.ts): type and eye point. */
const AS: Record<string, [string, V3]> = { j10a: ['j10c', [0, -.14, 3.92]], tejas: ['gripen', [0, -.22, 2.4]], f35c: ['f35a', [0, .22, 4.45]] };
/** The pilot's eye with the empty interior hung on it, or undefined. The file is fetched when somebody first sits down. */
export function rigSeat(kind: string, root: THREE.Group, load: (url: string) => Promise<THREE.Object3D>): THREE.Group | undefined {
  const s = Object.hasOwn(seatRigs, kind) ? seatRigs[kind]! : undefined;
  if (!s && Object.hasOwn(AS, kind)) {
    const [as, at] = AS[kind]!, eye = new THREE.Group(), gate = new THREE.Mesh(new THREE.PlaneGeometry(.001, .001), new THREE.MeshBasicMaterial());
    eye.position.fromArray(at); eye.userData.seatAs = as; gate.name = 'sh-cabin-screen'; gate.visible = false; eye.add(gate); root.add(eye); return eye; // the name is flightPanel.ts PANEL_ID
  }
  if (!s) return;
  const eye = new THREE.Group(), room = new THREE.Group(); eye.position.fromArray(s.eye); eye.userData.rigSeat = kind; room.name = 'rigRoom'; room.visible = false; eye.add(room); root.add(eye);
  const fill = skeleton(kind + '-seat', s, room);
  seatFill.set(kind, () => { seatFill.delete(kind); load(rigUrl(kind + '-seat')).then(fill).catch(e => console.warn('cockpit did not load:', kind, e)); });
  return eye;
}
/** Shows the interior and takes the canopy skin away while `seated`; needles follow the flight. Rates are for show, not a real panel. */
export function sitIn(seat: THREE.Object3D | undefined, parts: { o: THREE.Object3D; d: RigPart }[] | undefined, seated: boolean, f?: { speed: number; y: number; thr: number; roll: number; pitch: number }) {
  if (!seat) return;
  const kind = seat.userData.rigSeat as string | undefined; if (!kind && !seat.userData.seatAs) return;
  for (const p of parts ?? []) if (p.d.kind === 'hood' || p.d.kind === 'canopy') p.o.visible = !seated;
  if (!kind) return;
  const room = seat.getObjectByName('rigRoom')!; room.visible = seated;
  if (!seated || !f) return;
  seatFill.get(kind)?.();
  const turn = [f.speed / 230 * 300, f.y / 1000 * 360, clamp(f.pitch, -1, 1) * 120, f.thr * 270, f.y / 10000 * 360, clamp(f.roll, -1, 1) * 40, 60 + f.thr * 80, 200 - f.y / 200, 90];
  let i = 0; for (const o of room.children) if (o.name.startsWith('Needle')) o.rotation.z = turn[i++ % turn.length]! * R;
}
