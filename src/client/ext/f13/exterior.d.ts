import type { Group, LOD } from 'three';
export type F13Id = 'kj500' | 'a50';
export type F13Detail = 'auto' | 'near' | 'far';
export declare const f13Catalog: readonly Readonly<{
  id: F13Id; name: string; edition: string; code: string;
}>[];
export declare function createF13Model(id: F13Id, detail?: 'auto'): LOD;
export declare function createF13Model(id: F13Id, detail: 'near' | 'far'): Group;
export declare function createF13Model(id: F13Id, detail: F13Detail): Group | LOD;
export declare function disposeF13Model(root: Group | LOD): void;
