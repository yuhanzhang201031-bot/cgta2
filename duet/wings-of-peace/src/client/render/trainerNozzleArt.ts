import type {Object3D,Vector3} from 'three';
import type {VModel} from './models';

interface PaintLink { tail:Object3D; trail:Object3D; shimmer:Object3D|undefined; offset:Vector3 }
const links=new WeakMap<VModel,PaintLink>();
// This trainer has one centreline painted tail. The VFX live under the model
// root, while the moving shell is in its identity-transformed near-LOD group.
// Keep the untouched paint offset once; never accumulate a pose frame-to-frame.
function paintLink(plane:VModel,tail:Object3D) {
  let link=links.get(plane);
  const trail=plane.flames[0];
  if(!link&&trail&&plane.flames.length===1) {
    link={tail,trail,shimmer:plane.hazes[0],offset:trail.position.clone().sub(tail.position)};
    links.set(plane,link);
  }
  return link;
}
/** Deliberate fictional Kestrel trainer art. A pointer cue for the visible
 * tail petals only: no effect on thrust, acceleration, or flying. */
export function poseTrainerNozzleArt(id:string, plane:VModel,pitchCue:number,yawCue:number,active:boolean) {
  if(id!=='kestrel')return false;
  const cap=(n:number)=>Number.isFinite(n)?Math.max(-1,Math.min(1,n)):0;
  let found=false;
  for(const item of plane.noz){
    if(item.kind!=='cd')continue;
    found=true;
    item.o.rotation.x=active?-.42*cap(pitchCue):0;
    item.o.rotation.y=active?.27*cap(yawCue):0;
    const link=paintLink(plane,item.o);
    if(!link)continue;
    // Pose only the transparent art, preserving scale, visibility, shader
    // uniforms and the aircraft root (the flight controller owns the latter).
    link.trail.quaternion.copy(link.tail.quaternion);
    link.trail.position.copy(link.offset).applyQuaternion(link.tail.quaternion).add(link.tail.position);
    if(link.shimmer) {
      link.shimmer.position.copy(link.trail.position);
      link.shimmer.quaternion.copy(link.trail.quaternion);
    }
  }
  return found;
}
