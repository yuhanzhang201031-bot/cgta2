import type { Group } from 'three';
export type F7Key = 'mirage5' | 'mirage4000' | 'mirageiv';
export type F7Level = 'near' | 'mid' | 'far';
export declare const f7Exhibits: readonly Readonly<{
  key: F7Key; label: string; name: string; finish: string; tag: string;
}>[];
export declare function createF7(key?: F7Key, level?: F7Level): Group;
export declare function disposeF7(root: Group): void;
