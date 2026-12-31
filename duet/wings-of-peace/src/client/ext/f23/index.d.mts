import type * as Three from 'three'

export type F23Id = 'f23-gorshkov' | 'f23-kuznetsov' | 'f23-slava'
export type F23Level = 'near' | 'far'
export interface F23Item {
  readonly id: F23Id
  readonly title: string
  readonly english: string
  readonly kind: string
  readonly number: string
}
export interface F23Batch {
  position: Float32Array
  color: Float32Array
  name: 'paint' | 'trim' | 'glazing'
  roughness: number
  metalness: number
}
export declare const catalog: readonly F23Item[]
export declare function createGeometry(id: F23Id, level?: F23Level): F23Batch[]
export declare function createShip(T: typeof Three, id: F23Id, level?: F23Level): Three.Group
export declare function createShipLOD(T: typeof Three, id: F23Id, switchAt?: number): Three.LOD
export declare function disposeShip(group: Three.Group | Three.LOD): void
