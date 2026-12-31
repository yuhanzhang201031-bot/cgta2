// Display-team formation for solo flight practice. When the player flies a team livery (shared/liveries.ts TEAMS),
// three wingmen in the same paint, numbered 2 to 4, hold a diamond on the player's aircraft: #2 off the left wing,
// #3 off the right wing and #4 in the slot behind and below. They are scenery: no physics, no collisions, no AI.
// Each one replays the leader's path a moment later in the leader's own frame, so the diamond stays rigid relative
// to the leader and swings through rolls and loops the way a close formation does. Shown only in the air.
import * as THREE from 'three';
import { liveryGroup, isLivery } from '../shared/liveries';
import type { VehicleDef } from '../shared/vehicles';
import { createModel, disposeModel, type VModel } from './render/models';
import { animateAir, type AirAnimIn } from './render/airanim';

interface Sample { t: number; p: THREE.Vector3; q: THREE.Quaternion }
/** Slot offsets: x right, y up, z forward, in metres scaled by span (x) and length (y, z); lag in seconds. */
const DIAMOND: { x: number; y: number; z: number; lag: number }[] = [
  { x: -0.82, y: -0.04, z: -0.62, lag: 0.12 },
  { x: 0.82, y: -0.04, z: -0.62, lag: 0.12 },
  { x: 0, y: -0.1, z: -1.3, lag: 0.24 },
];

export class DisplayFormation {
  readonly group = new THREE.Group();
  private wing: VModel[] = [];
  private hist: Sample[] = [];
  private spare?: Sample;
  private span = 10; private len = 15;
  private tmp = new THREE.Vector3(); private q = new THREE.Quaternion();

  /** A formation for this aircraft and paint, or null when the paint is not a display-team livery. */
  static create(def: VehicleDef, skin: string | undefined, scene: THREE.Object3D): DisplayFormation | null {
    if (!skin || !isLivery(skin) || liveryGroup(skin) !== 'team') return null;
    const f = new DisplayFormation(def, skin);
    scene.add(f.group);
    return f;
  }
  private constructor(def: VehicleDef, skin: string) {
    DIAMOND.forEach((_, i) => { const m = createModel(def.id, skin, true, false, i + 2); this.wing.push(m); this.group.add(m.root); });
    // the slots are spaced by the airframe's own span and length (measured on the built model)
    const box = new THREE.Box3().setFromObject(this.wing[0].root), size = box.getSize(new THREE.Vector3());
    this.span = Math.max(4, Math.min(size.x, 60)); this.len = Math.max(6, Math.min(size.z, 60));
    this.group.visible = false;
  }

  /** Call once per frame after the leader is posed. `show` false hides the wingmen (on the ground, crashed, menus). */
  frame(t: number, p: THREE.Vector3, q: THREE.Quaternion, show: boolean, anim: AirAnimIn, dt: number) {
    const hist=this.hist,last=hist[hist.length-1];
    // A frozen practice clock must not accumulate identical-time poses.
    // Keep a single anchor while hidden or if the practice clock rewinds.
    let next:Sample|undefined;
    if(!show || (last&&t<last.t)){
      next=last;hist.length=0;
    }else if(last&&t===last.t){
      next=hist.pop(); // replace the pose at this time rather than adding it twice
    }else{
      // Preserve the old interpolation window including its leading anchor.
      // Reuse a retired pose instead of allocating two math objects per frame.
      while(hist.length>1&&hist[1].t<t-.6){
        // At a fractional frame interval two samples sometimes expire
        // together. Retain one extra for the following frame.
        if(next&&!this.spare)this.spare=next;
        next=hist.shift();
      }
    }
    if(!next&&this.spare){next=this.spare;this.spare=undefined;}
    if(next){next.t=t;next.p.copy(p);next.q.copy(q);}
    else next={t,p:p.clone(),q:q.clone()};
    hist.push(next);
    if (!show) { this.group.visible = false; return; }
    this.group.visible = true;
    DIAMOND.forEach((s, i) => {
      const m = this.wing[i], at = t - s.lag;
      // leader's pose `lag` seconds ago (interpolated)
      let a = this.hist[0], b = this.hist[this.hist.length - 1];
      for (let k = this.hist.length - 1; k > 0; k--) if (this.hist[k - 1].t <= at) { a = this.hist[k - 1]; b = this.hist[k]; break; }
      const u = b.t > a.t ? Math.min(1, Math.max(0, (at - a.t) / (b.t - a.t))) : 1;
      this.q.slerpQuaternions(a.q, b.q, u);
      this.tmp.set(s.x * this.span, s.y * this.len, s.z * this.len).applyQuaternion(this.q);
      m.root.position.lerpVectors(a.p, b.p, u).add(this.tmp);
      m.root.quaternion.copy(this.q);
      animateAir(m, anim, dt);
    });
  }

  dispose() {
    this.group.removeFromParent();
    for (const m of this.wing) disposeModel(m);
    this.wing = [];
    this.hist.length=0;
    this.spare=undefined;
  }
}
