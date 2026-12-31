import { distantShip } from './horizon';
import type {VModel} from './models';
type Quality='low'|'medium'|'high';
// Thresholds are *after* optical zoom. Use different entry/exit thresholds
// around each boundary, and never switch the local player's ship at distance.
const medium={low:810,medium:1350,high:1900};
const detail={low:540,medium:930,high:1340};
const past=(value:number,limit:number,was:boolean)=>value>limit*(was?.906:1.021);
export function updateShipLod(m:VModel,quality:Quality,distance:number,own=false) {
  const h=m.horizon, f=m.far;
  const sky=!!h&&distantShip(quality,distance,own,h.proxy.visible);
  const mid=!!f&&!own&&(sky||past(distance,medium[quality],f.on));
  const fine=own||(!mid&&!past(distance,detail[quality],m.lod[0]?.visible===false));
  if(h && h.proxy.visible!==sky){
    h.detail.visible=!sky;h.proxy.visible=sky;
  }
  if(f&&f.on!==mid){
    f.on=mid;f.body.visible=mid;
    for(const t of f.turrets)t.f.visible=mid;
    for(const o of f.hide)o.visible=!mid;
  }
  for(const o of m.lod)o.visible=fine;
  for(const o of m.lodFar)o.visible=!fine;
  // The merged distant form retains the existing game's moving pieces. Skip
  // updating these duplicate visual nodes entirely when the proxy is visible.
  if(f&&mid&&!sky)for(const t of f.turrets) {
    const mt=m.mounts[t.wi]?.[t.mi];
    if(mt?.yaw)t.f.rotation.copy(mt.yaw.rotation);
    if(mt?.pitch&&t.p)t.p.rotation.copy(mt.pitch.rotation);
  }
  return sky?'horizon':mid?'medium':fine?'detail':'near';
}
