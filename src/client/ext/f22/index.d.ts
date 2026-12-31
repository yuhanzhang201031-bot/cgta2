import type {Group,LOD} from 'three';
export type F22Id='zumwalt'|'america'|'independence';
export type F22Level='near'|'mid'|'far';
export const vessels: readonly Readonly<{
  id:F22Id; name:string; en:string; motif:string;
}>[];
export const levels:readonly F22Level[];
/** Independent static surface. Nominal length 12 art units. */
export function makeF22(id:F22Id,level?:F22Level):Group;
export function makeF22LOD(id:F22Id,midDistance?:number,farDistance?:number):LOD;
export function disposeF22(root:Group|LOD):void;
