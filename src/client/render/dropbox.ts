// Bomb drop box: with a bomb selected, the predicted fall of the bomb from the aircraft is drawn as a dotted arc
// ending in a box on the ground (for a nuclear weapon also the burst point and a ring of its blast radius). The box
// turns green when the bomb would land on the enemy airfield, which is outlined on the ground during an airfield
// strike. The fall uses the same steps as the server's bomb (shared/match.ts): gravity bending the path and drag.
import * as THREE from 'three';
import type { World, Airfield } from '../../shared/world';
import type { MissileSpec } from '../../shared/missiles';
import { onAirfieldBox, predictFall } from '../../shared/bombfall';

const RED = 0xff4a3a, GREEN = 0x4dff7a, AMBER = 0xffc040;
const mat = (c: number, o = 0.95) => new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: o, depthTest: false, fog: false });

export interface DropInfo { x: number; y: number; z: number; t: number; dist: number; onTarget: boolean; burstY?: number }

export class DropBox {
  readonly group = new THREE.Group();
  private arc: THREE.Line; private box: THREE.LineLoop; private cross: THREE.LineSegments; private blast: THREE.LineLoop; private burst: THREE.LineLoop;
  private fields = new Map<Airfield, THREE.LineLoop>();
  private pts = new Float32Array(3 * 240);
  constructor(private world: World, scene: THREE.Scene) {
    scene.add(this.group); this.group.renderOrder = 999;
    const arcG = new THREE.BufferGeometry(); arcG.setAttribute('position', new THREE.BufferAttribute(this.pts, 3));
    this.arc = new THREE.Line(arcG, new THREE.LineDashedMaterial({ color: AMBER, dashSize: 14, gapSize: 10, transparent: true, opacity: 0.85, depthTest: false, fog: false }));
    const sq = new THREE.BufferGeometry().setFromPoints([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => new THREE.Vector3(x, 0, z)));
    this.box = new THREE.LineLoop(sq, mat(RED));
    this.cross = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([[-1.6, 0], [-0.5, 0], [0.5, 0], [1.6, 0], [0, -1.6], [0, -0.5], [0, 0.5], [0, 1.6]].map(([x, z]) => new THREE.Vector3(x, 0, z))), mat(RED));
    const circle = (n: number) => new THREE.BufferGeometry().setFromPoints(Array.from({ length: n }, (_, i) => new THREE.Vector3(Math.cos((i / n) * 6.283), 0, Math.sin((i / n) * 6.283))));
    this.blast = new THREE.LineLoop(circle(96), mat(AMBER, 0.8));
    this.burst = new THREE.LineLoop(circle(32), mat(AMBER, 0.9));
    for (const o of [this.arc, this.box, this.cross, this.blast, this.burst]) { o.frustumCulled = false; o.renderOrder = 999; this.group.add(o); }
    this.group.visible = false;
  }

  /** Outline the enemy airfields (runway, apron and hangars) during an airfield strike. */
  setTargets(team: number, on: boolean) {
    for (const af of this.world.airfields) {
      let l = this.fields.get(af);
      const want = on && af.team !== team;
      if (!want) { if (l) l.visible = false; continue; }
      if (!l) {
        const ux = Math.sin(af.heading), uz = Math.cos(af.heading), L = af.length / 2 + 60;
        // corners in runway frame: along ±L, across -80..300 (right of the runway: apron and hangars)
        const c = [[-L, -80], [L, -80], [L, 300], [-L, 300]].map(([a, c2]) => { const x = af.x + ux * a + uz * c2, z = af.z + uz * a - ux * c2; return new THREE.Vector3(x, Math.max(af.y, this.world.heightAt(x, z)) + 4, z); });
        l = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(c), mat(RED, 0.75)); (l.material as THREE.LineBasicMaterial).depthTest = true; l.frustumCulled = false; l.renderOrder = 998;
        this.scene().add(l); this.fields.set(af, l);
      }
      l.visible = true;
    }
  }
  private scene() { return this.group.parent!; }

  /** Inside the enemy airfield box (same rule as the server's airfield hit). */
  onAirfield(x: number, z: number, team: number) { return this.world.airfields.some((af) => af.team !== team && onAirfieldBox(af, x, z)); }

  hide() { this.group.visible = false; }

  /**
   * Predict and draw the fall of `sp` released now from position p with velocity v (m/s). camDist sizes the box so
   * it stays readable from the cockpit. Returns the impact (or burst) point, or null when it would not land.
   */
  update(sp: MissileSpec, p: THREE.Vector3, v: THREE.Vector3, team: number, camDist: number): DropInfo | null {
    let n = 0;
    const f = predictFall((x, z) => this.world.heightAt(x, z), p.x, p.y, p.z, v.x, v.y, v.z, sp.nuke ? 420 : 0, (x, y, z) => { if (n < 239) { this.pts.set([x, y, z], n * 3); n++; } });
    if (!f.hit) { this.hide(); return null; }
    const { x, y, z, t } = f, gy = Math.max(0, this.world.heightAt(x, z));
    this.pts.set([x, y, z], n * 3); n++;
    const arcG = this.arc.geometry; (arcG.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true; arcG.setDrawRange(0, n); arcG.computeBoundingSphere(); this.arc.computeLineDistances();
    const onTarget = this.onAirfield(x, z, team);
    const col = onTarget ? GREEN : RED, size = Math.max(28, camDist * 0.025);
    for (const o of [this.box, this.cross]) { o.position.set(x, gy + 3, z); o.scale.setScalar(size); (o.material as THREE.LineBasicMaterial).color.setHex(col); }
    this.blast.visible = this.burst.visible = !!sp.nuke;
    if (sp.nuke) {
      this.blast.position.set(x, gy + 6, z); this.blast.scale.setScalar(sp.radius); (this.blast.material as THREE.LineBasicMaterial).color.setHex(onTarget ? GREEN : AMBER);
      this.burst.position.set(x, y, z); this.burst.scale.setScalar(Math.max(40, camDist * 0.02));
    }
    this.group.visible = true;
    return { x, y: gy, z, t, dist: Math.hypot(x - p.x, z - p.z), onTarget, burstY: sp.nuke ? y : undefined };
  }
}
