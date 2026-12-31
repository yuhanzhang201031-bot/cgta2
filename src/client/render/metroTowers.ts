import * as THREE from 'three';
import type { Building } from '../../shared/world';
import { officeGeometry, offices } from './big/g4Office';
import type { Tier } from './big/g4Fabric';
import { G4Finishes } from './big/g4Finishes';

/**
 * The twelve modelled office towers (G4, big/g4Office.ts) on the city map's high-rise lots. A lot there is up to 100 m wide
 * and often lower than it is wide, so one tower stretched over it would have squashed windows: the lot gets a row or a
 * block of towers instead, each close to its drawn proportions. All towers of one design are drawn as instances, in two
 * levels of detail. The lot's box in the shared world (collisions, damage) is not touched.
 */
const WIDE = 48, DEEP = 45, NEAR = 260, STEP = 12;
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

interface Tower { lot: Lot; id: number; x: number; z: number; sx: number; sz: number; sy: number; near: boolean }
interface Lot { b: Building; y: number; h: number; keep: number }
interface Sheet { near: THREE.InstancedMesh[]; far: THREE.InstancedMesh[]; list: Tower[] }

/** Lots that take modelled towers. Low broad halls keep their old look. */
export function towerLot(b: Pick<Building, 'type' | 'h' | 'w' | 'd'>) {
  return (b.type === 'tower' || b.type === 'skyscraper') && b.h >= 50 && Math.min(b.w, b.d) >= 22;
}

/** How many towers stand along each side of a lot. */
export function towerGrid(b: Pick<Building, 'h' | 'w' | 'd'>, low = false): [number, number] {
  const ideal = Math.min(58, Math.max(34, b.h * 0.46)), most = low ? 2 : 3;
  const n = (v: number) => Math.min(most, Math.max(1, Math.round(v / ideal)));
  let a = n(b.w), c = n(b.d);
  if (low && a * c > 2) { if (b.w >= b.d) c = 1; else a = 1; }
  return [a, c];
}

export class MetroTowers {
  readonly group = new THREE.Group();
  readonly finishes: G4Finishes;
  readonly stats = { lots: 0, towers: 0 };
  private lots = new Map<Building, Lot>();
  private sheets: Sheet[] = offices.map(() => ({ near: [], far: [], list: [] }));
  private at = new THREE.Vector3(1e9, 0, 0);
  private dirty = true;

  constructor(night: boolean, private low: boolean, private close: boolean, private shadows: boolean) {
    this.finishes = new G4Finishes(night, low);
    this.group.name = 'metro-towers';
  }

  /** Take over a lot. False: the caller draws the building as before. */
  claim(b: Building) {
    if (!towerLot(b)) return false;
    const [a, c] = towerGrid(b, this.low), lot: Lot = { b, y: b.y, h: b.h, keep: 1 };
    const seed = Math.abs(Math.floor(b.x * 13 + b.z * 7 + b.h * 43)), cos = Math.cos(b.rot), sin = Math.sin(b.rot);
    const cw = b.w / a, cd = b.d / c, main = seed % (a * c);
    for (let i = 0; i < a; i++) for (let k = 0; k < c; k++) {
      const n = i * c + k, x = (i + .5) * cw - b.w / 2, z = (k + .5) * cd - b.d / 2;
      // neighbours in a lot are always different designs; one reaches the full height of the lot
      const id = (seed * 5 + n * 5) % offices.length;
      const t: Tower = { lot, id, x: b.x + x * cos + z * sin, z: b.z - x * sin + z * cos,
        sx: cw / (WIDE + 5), sz: cd / (DEEP + 5), sy: n === main ? 1 : .8 + ((seed >> (n + 2)) % 5) * .045, near: false };
      this.sheets[id].list.push(t); this.stats.towers++;
    }
    this.lots.set(b, lot); this.stats.lots++;
    return true;
  }

  /** Geometry of the designs that are in use. Call once, after the last claim. */
  build() {
    this.sheets.forEach((s, id) => {
      if (!s.list.length) return;
      for (const tier of (this.close ? ['far', 'near'] : ['far']) as Tier[]) {
        let top = 0; const parts = officeGeometry(id, tier);
        for (const p of parts) top = Math.max(top, p.geometry.boundingBox!.max.y);
        for (const { finish, geometry } of parts) {
          geometry.scale(1, 1 / top, 1); // one unit high: an instance's y scale is its height in metres
          const m = new THREE.InstancedMesh(geometry, this.finishes.materials[finish], s.list.length);
          m.name = `G4-${id + 1}-${tier}-${finish}`; m.count = 0; m.visible = false; m.frustumCulled = false;
          m.castShadow = this.shadows && finish !== 'lamp' && finish !== 'paving'; m.receiveShadow = true;
          m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
          s[tier].push(m); this.group.add(m);
        }
      }
    });
  }

  /** The part of the lot that still stands (1 whole, 0 gone): the collapse draws the rest. */
  stand(b: Building, part: number) {
    const lot = this.lots.get(b);
    if (lot && lot.keep !== part) { lot.keep = part; this.dirty = true; }
  }

  update(cam: THREE.Vector3, range: number) {
    if (!this.dirty && this.at.distanceToSquared(cam) < STEP * STEP) return;
    this.dirty = false; this.at.copy(cam);
    for (const s of this.sheets) {
      let near = 0, far = 0;
      for (const t of s.list) {
        const { lot } = t; if (lot.keep <= 0) continue;
        const h = lot.h * t.sy, flat = Math.hypot(cam.x - t.x, cam.z - t.z);
        if (flat > range + 80) continue;
        const d = Math.hypot(flat, Math.max(0, cam.y - lot.y - h, lot.y - cam.y));
        t.near = this.close && d < (t.near ? NEAR + 45 : NEAR);
        M.compose(P.set(t.x, lot.y, t.z), Q.setFromAxisAngle(UP, lot.b.rot), S.set(t.sx, h * lot.keep, t.sz));
        if (t.near) { for (const m of s.near) m.setMatrixAt(near, M); near++; } else { for (const m of s.far) m.setMatrixAt(far, M); far++; }
      }
      for (const [list, n] of [[s.near, near], [s.far, far]] as const) for (const m of list) {
        m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true;
      }
    }
  }

  dispose() {
    for (const s of this.sheets) for (const m of [...s.near, ...s.far]) { m.geometry.dispose(); m.dispose(); }
    this.finishes.dispose(); this.group.clear();
  }
}
