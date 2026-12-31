import type * as THREE from 'three'

export const id: 'f32-moonplume'
export type MoonplumeLOD = 'near' | 'far'
export interface Moonplume {
  readonly root: THREE.Group
  setRadiance(amount: number): void
  dispose(): void
}
export function createMoonplume(
  three: typeof THREE,
  options?: { lod?: MoonplumeLOD, radiance?: number }
): Moonplume
