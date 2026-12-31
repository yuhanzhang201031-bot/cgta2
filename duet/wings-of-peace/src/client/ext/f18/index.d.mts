import type * as THREE from 'three';
export type F18Id='f18-do335'|'f18-bv222'|'f18-ar232'|'f18-hvii'|'f18-he219'|'f18-me323'|'f18-si204'|'f18-ju352';
export type F18Level='near'|'mid'|'far';
export declare const levels: readonly F18Level[];
export declare const catalogue: readonly Readonly<{
  id:F18Id; model:string; maker:string; zh:string; tag:string; caption:string; palette:readonly number[];
}>[];
export declare function buildF18(three:typeof THREE,id:F18Id,level?:F18Level):THREE.Group;
export declare function disposeF18(group:THREE.Group):void;
