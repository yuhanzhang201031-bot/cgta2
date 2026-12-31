import type { Group, LOD } from 'three';
export type F28Id = 'puma' | 'cv90' | 'zbd04a' | 'warrior' | 'k21' | 'vbci' | 'freccia' | 'ratel';
export interface ShellSpec {
  readonly id: F28Id;
  readonly name: string;
  readonly origin: string;
  readonly kind: '履带式' | '轮式';
  readonly form: string;
  readonly paint: string;
  readonly pattern: string;
  readonly seed: number;
  readonly palette: readonly string[];
  readonly accent: string;
}
export declare const F28: readonly ShellSpec[];
export declare function createShell(id: F28Id, level?: 'near' | 'far'): Group;
export declare function createShellLOD(id: F28Id, threshold?: number): LOD;
export declare function disposeShell(object: Group | LOD): void;
