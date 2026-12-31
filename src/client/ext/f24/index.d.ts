import type {Group,LOD} from 'three';
export type F24Id = 'f24_izumo'|'f24_queen_elizabeth'|'f24_horizon';
export type F24Detail = 'near'|'far';
export declare const f24Catalog: readonly Readonly<{
  id:F24Id; name:string; label:string; key:'izumo'|'queen'|'horizon'; mark:string;
}>[];
export declare function createF24(id:F24Id,detail?:F24Detail):Group;
export declare function createF24LOD(id:F24Id,threshold?:number):LOD;
export declare function disposeF24(root:Group|LOD):void;
