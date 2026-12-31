import type {Group,LOD} from "three";
export type F5Id = 'f15j' | 'f2a' | 'f4ej';
export interface F5Entry { id: F5Id; name: string; subtitle: string; source: string }
export const F5: readonly F5Entry[];
export interface F5Exhibit {
  root: LOD;
  near: Group;
  far: Group;
  /** Dispose this instance and unlink it from its parent. */
  dispose(): void;
}
export function buildF5Exhibit(id: F5Id, options?: {plain?: boolean; farDistance?: number}): F5Exhibit;
