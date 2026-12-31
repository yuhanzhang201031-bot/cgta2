import type { LOD } from 'three';

export type F33Level = 0 | 1 | 2 | 'auto';
export interface F33Options {
  night?: boolean;
  lod?: F33Level;
  /** Comparison fixture for the art preview. Only level 0 or auto is available. */
  comparison?: boolean;
}
export interface F33District {
  readonly root: LOD;
  setNight(enabled: boolean): void;
  setLOD(level: F33Level): void;
  dispose(): void;
}
export const F33_ID: 'f33/yaowan';
export const F33_STYLES: readonly string[];
export const F33_DISTANCES: readonly number[];
export function createF33District(options?: F33Options): F33District;
