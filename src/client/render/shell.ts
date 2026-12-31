import type { VehicleDef } from '../../shared/vehicles';
import { hullForm, type HullForm } from '../../shared/hull';
import { VESSELS } from './register';
import * as T from 'three';

/** Art-only outlines; never passed back to the game world. Heights are interpreted
 * by eye from the public broadside photographs, not quoted design data. */
export type VisualForm=HullForm & {transomSlope?:number};
export function visibleForm(def:VehicleDef):VisualForm {
  const h=hullForm(def);
  // Visual derivatives have their own breadth curve, transom and stem.
  // These are not new collision forms or physics profiles.
  switch(def.id){
    case 'sh_sundog':return {...h,rake:.038,transom:.846,transomSlope:.013,bowStart:.671,bowFine:1.29,sternEnd:.205,flare:.121};
    case 'sh_petrel':return {...h,rake:.081,transom:.612,transomSlope:.029,bowStart:.586,bowFine:1.64,sternEnd:.226,flare:.091};
    case 'sh_solace':return {...h,rake:.054,transom:.777,transomSlope:.006,bowStart:.643,bowFine:1.28,sternEnd:.192,flare:.12};
    case 'sh_vesper':return {...h,rake:.064,transom:.692,transomSlope:.021,bowStart:.571,bowFine:1.59,sternEnd:.23,flare:.099};
    case 'sh_auriga':return {...h,rake:.066,transom:.736,transomSlope:.018,bowStart:.602,bowFine:1.43,sternEnd:.153,flare:.095};
    case 'sh_headland':return {...h,rake:.032,transom:.893,transomSlope:.011,bowStart:.677,bowFine:1.27,sternEnd:.249,flare:.141};
    case 'sh_tico':return {...h,rake:.065,bowStart:.633,bowFine:1.42,sternEnd:.176,transom:.811,flare:.111, H:6.17,
      sheer:[[0,3.85],[.116,3.93],[.139,5.91],[.176,6.03],[.61,6.17],[.81,6.66],[1,9.05]]};
    case 'sh_sejong':return {...h,transomSlope:.026,rake:.075,bowStart:.618,bowFine:1.46,sternEnd:.191,transom:.796,flare:.088,H:7.36,
      sheer:[[0,5.93],[.124,5.89],[.141,7.27],[.48,7.36],[.66,7.51],[.82,9.18],[1,10.54]]};
    case 'sh_sachsen':return {...h,transomSlope:.019,rake:.06,bowStart:.647,bowFine:1.365,sternEnd:.164,transom:.78,flare:.135,H:6.84,
      sheer:[[0,4.36],[.157,4.48],[.167,6.58],[.52,6.84],[.765,7.58],[1,8.17]]};
    // Broadside impression: a solid, nearly continuous sheer with an unmistakable raised stem.
    case 'type055':return {...h,transomSlope:.015,rake:.073,transom:.765,bowStart:.652,bowFine:1.31,sternEnd:.168,flare:.102,H:7.21,
      sheer:[[0,6.15],[.12,6.32],[.153,6.85],[.41,7.06],[.681,7.21],[.84,7.89],[.93,8.52],[1,9.04]]};
    case 'fremm':return {...h,transomSlope:.014,rake:.078,transom:.71,flare:.128,H:7.07,
      sheer:[[0,5.63],[.146,5.68],[.166,6.73],[.365,7.05],[.64,7.07],[.733,7.93],[1,8.41]]};
    default:return h;
  }
}
export type PaintedShell={length:number;beam:number;center:number;min:number;max:number};
export function shellSize(g:T.BufferGeometry):PaintedShell {
  if(!g.boundingBox)g.computeBoundingBox();
  const b=g.boundingBox!;
  return {length:b.max.z-b.min.z,beam:b.max.x-b.min.x,center:(b.max.z+b.min.z)*.5,min:b.min.z,max:b.max.z};
}
export function fitToProfile(def:VehicleDef,original:PaintedShell,target:T.Object3D){
  const p=VESSELS[def.id]; if(!p||!original)return;
  // The design length in gameplay is NOT the rendered overall length:
  // the raked stem extends past the final waterline station. Fit the actual
  // extents of the painted shell instead. The pivot remains the game's own.
  target.scale.set(p.beam/original.beam,1,p.length/original.length);
  target.position.z=-original.center*target.scale.z;
}
