// Types for the plain-JS new-jet exterior builder (see buildJet.js).
import type * as THREE from 'three';
export interface NewJetExterior {
  root: THREE.Group; near: THREE.Group; far: THREE.Group;
  surfaces: { rud: THREE.Object3D[]; [k: string]: unknown };
  gear: THREE.Object3D | null; canopy: THREE.Object3D | null;
}
export function buildJet(spec: any, opts?: { sweep?: number; showFar?: boolean }): NewJetExterior;
export const ki: (rows: number[][]) => any[];
