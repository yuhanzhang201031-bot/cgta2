import type * as Three from 'three';

export type F15Id='f15-fabre'|'f15-deperdussin'|'f15-benoist'|'f15-junkers'|'f15-caproni'|'f15-peyret'|'f15-sealion'|'f15-jabiru';
export type F15Detail='near'|'far';
export interface F15Entry{
  readonly id:F15Id;
  readonly year:number;
  readonly zh:string;
  readonly name:string;
  readonly category:string;
  readonly note:string;
}
export declare const catalogue:readonly F15Entry[];
export declare function createF15(T:typeof Three,id:F15Id,detail?:F15Detail):Three.Group;
export declare function createF15LOD(T:typeof Three,id:F15Id,cut?:number):Three.LOD;
export declare function disposeF15(root:Three.Group|Three.LOD):void;
