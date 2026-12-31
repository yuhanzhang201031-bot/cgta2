// Ship cameras: framing fitted to each ship's size and the screen shape, clearance over the ship's own
// superstructure, an outboard gun sight, and screen-space fading of only those parts of the player's own ship
// that cross the aiming area.
import * as THREE from 'three';
import type { VModel } from './render/models';
import type { VehicleDef } from '../shared/vehicles';

/** Measured size of a ship model: length, beam, top of the solid superstructure and of the masts (all m). */
export interface ShipFrame { L: number; B: number; top: number; mast: number }

const frames = new Map<string, ShipFrame>();
/**
 * Bounding size of the drawn ship, taken from the model itself so every hull gets its own framing. `top` leaves
 * out the thin detail group (masts, yards, wires) and rotating radars, which the aim ray may pass close to.
 */
export function shipFrame(def: VehicleDef, model: VModel): ShipFrame {
  const hit = frames.get(def.id);
  if (hit) return hit;
  const root = model.root;
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const solid = new THREE.Box3(), all = new THREE.Box3(), b = new THREE.Box3(), mtx = new THREE.Matrix4();
  const skip = new Set<THREE.Object3D>(model.radars);
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    let thin = false, hidden = false;
    for (let p: THREE.Object3D | null = o; p && p !== root; p = p.parent) {
      if (p.userData.role === 'lod' || skip.has(p)) thin = true;
      if (!p.visible || String(p.userData.role ?? '').startsWith('adv:') || p.userData.role === 'lodFar') hidden = true;
    }
    if (hidden) return;
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    b.copy(mesh.geometry.boundingBox!).applyMatrix4(mtx.multiplyMatrices(inv, mesh.matrixWorld));
    all.union(b);
    if (!thin) solid.union(b);
  });
  const f: ShipFrame = {
    L: Math.max(20, solid.max.z - solid.min.z), B: Math.max(6, solid.max.x - solid.min.x),
    top: Math.max(8, solid.max.y), mast: Math.max(solid.max.y, all.max.y),
  };
  frames.set(def.id, f);
  return f;
}

/** Half the ship's silhouette width seen along a horizontal bearing `rel` (radians from the bow). */
export const shipExtent = (f: ShipFrame, rel: number) => Math.abs(Math.sin(rel)) * f.L * 0.5 + Math.abs(Math.cos(rel)) * f.B * 0.5;

/**
 * Chase camera for a ship. The camera sits back along the view direction from a focus point raised above the
 * ship's superstructure, so the screen-centre aim ray always passes clear over the player's own ship and the
 * ship sits in the lower part of the screen with the horizon and targets above it.
 *  - distance grows with the ship's length and, when the screen is narrow (portrait or a small tablet), with how
 *    wide the ship looks from the current bearing, so the whole hull stays on screen;
 *  - looking down raises the focus so the aim ray still clears the bow or stern beyond the centre;
 *  - `elevated` is a higher, further chase view for situational awareness.
 * Returns the wanted camera position (not yet smoothed) and the distance used.
 */
export function shipChase(out: THREE.Vector3, P: THREE.Vector3, yaw: number, dir: THREE.Vector3, f: ShipFrame, aspect: number, vfovDeg: number, user: number, elevated: boolean) {
  const vh = THREE.MathUtils.degToRad(vfovDeg) / 2, hh = Math.atan(Math.tan(vh) * aspect);
  const flat = Math.hypot(dir.x, dir.z) || 1, rel = Math.atan2(dir.x / flat, dir.z / flat) - yaw;
  const ext = shipExtent(f, rel);
  let D = (f.L * 0.68 + 30) * (elevated ? 1.15 : 1);
  // keep the visible silhouette within about 70% of the half-width of a narrow screen
  D = Math.max(D, ext / Math.tan(hh * 0.7));
  D = Math.min(D, f.L * 2.6 + 60) * user;
  // never closer than the hull's own extent along the view, so the camera cannot end up over or inside the ship
  const along = Math.abs(Math.cos(rel)) * f.L * 0.5 + Math.abs(Math.sin(rel)) * f.B * 0.5;
  D = Math.max(D, along + 25);
  const down = Math.max(0, -dir.y);
  const lift = f.top + 6 + down * along * 1.1 + (elevated ? f.L * 0.26 : 0);
  const rise = 0.055;
  // At the default zoom, keep both waterline ends above the bottom 12% (readouts).
  // Project the two endpoints onto the lower view plane. Since H = lift + rise * D,
  // solving for D directly includes the extra height of the elevated view.
  const slope = 0.76 * Math.tan(vh);
  const vertical = flat + dir.y * slope;
  const reach = along * Math.abs(flat * slope - dir.y);
  const room = slope - rise * vertical, fit = room > 0.1 ? (lift * vertical + reach) / room : 0;
  D = Math.max(D, fit * user);
  const H = lift + D * rise;
  out.set(P.x - dir.x * D, P.y + H - dir.y * D, P.z - dir.z * D);
  return D;
}

/**
 * Outboard gun sight: on the side of the ship facing the target, just beyond the hull along the line of sight,
 * at about bridge height. Nothing of the player's own ship lies ahead of it, so the zoomed view is never blocked.
 */
export function shipSight(out: THREE.Vector3, P: THREE.Vector3, yaw: number, dir: THREE.Vector3, f: ShipFrame) {
  const flat = Math.hypot(dir.x, dir.z) || 1, dx = dir.x / flat, dz = dir.z / flat;
  const rel = Math.atan2(dx, dz) - yaw;
  // the hull's reach along the line of sight, plus a few metres
  const along = Math.abs(Math.cos(rel)) * f.L * 0.5 + Math.abs(Math.sin(rel)) * f.B * 0.5 + 6;
  return out.set(P.x + dx * along, P.y + Math.max(f.top * 0.75, 14), P.z + dz * along);
}

/**
 * Screen-space fade of the player's own ship inside the aiming area: fragments within a circle round the
 * reticle (and round the gun's impact marker) are dithered out, up to `max`, so a mast, funnel or raised barrel
 * crossing the aim point stays visible as a ghost but never hides the target. The rest of the ship is untouched.
 */
export class OwnShipFade {
  readonly u = {
    uFadeA: { value: new THREE.Vector3(0, 0, 0) }, // x, y in device pixels, radius
    uFadeB: { value: new THREE.Vector3(0, 0, 0) },
    uFadeK: { value: 0 },
  };
  private swapped = new Map<THREE.Mesh, { orig: THREE.Material | THREE.Material[]; mine: THREE.Material | THREE.Material[] }>();
  private clones = new Map<THREE.Material, THREE.Material>();
  private model: VModel | null = null;

  attach(model: VModel) {
    if (this.model === model) return;
    this.detach();
    this.model = model;
    model.root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const orig = m.material, mine = Array.isArray(orig) ? orig.map((x) => this.clone(x)) : this.clone(orig);
      this.swapped.set(m, { orig, mine });
      m.material = mine;
    });
  }

  detach() {
    // put the shared materials back, unless something else (the burnt-out look of a wreck) has replaced ours since
    for (const [m, sw] of this.swapped) if (m.material === sw.mine) m.material = sw.orig;
    this.swapped.clear();
    this.clones.clear();
    this.model = null;
  }

  private clone(src: THREE.Material) {
    let c = this.clones.get(src);
    if (c) return c;
    c = src.clone();
    c.userData = src.userData;
    const prev = src.onBeforeCompile, key = src.customProgramCacheKey?.() ?? '';
    const u = this.u;
    c.onBeforeCompile = (sh, r) => {
      prev?.call(src, sh, r);
      Object.assign(sh.uniforms, u);
      sh.fragmentShader = sh.fragmentShader.replace('void main() {', `uniform vec3 uFadeA, uFadeB; uniform float uFadeK;
float shFadeBayer(vec2 p) { vec2 q = mod(floor(p), 4.0); float a = mod(q.x + q.y * 2.0, 4.0); float b = mod(q.x * 2.0 + q.y * 3.0, 4.0); return (a * 4.0 + b + 0.5) / 16.0; }
void main() {
  if (uFadeK > 0.001) {
    float ra = uFadeA.z > 0.0 ? length(gl_FragCoord.xy - uFadeA.xy) / uFadeA.z : 9.0;
    float rb = uFadeB.z > 0.0 ? length(gl_FragCoord.xy - uFadeB.xy) / uFadeB.z : 9.0;
    float k = uFadeK * (1.0 - smoothstep(0.55, 1.0, min(ra, rb)));
    if (k > shFadeBayer(gl_FragCoord.xy)) discard;
  }`);
    };
    c.customProgramCacheKey = () => key + '|ownfade';
    this.clones.set(src, c);
    return c;
  }
}
