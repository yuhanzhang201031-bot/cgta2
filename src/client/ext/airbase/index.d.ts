import type { LOD } from 'three'

export type Collection = 'gb' | 'jp' | 'ma' | 'br'
export type Detail = 'auto' | 0 | 1 | 2
export type AssetKind = 'hangar' | 'tower' | 'service' | 'warehouse' | 'windsock' | 'marker' | 'beacon' | 'trolley' | 'canopy'
export const collections: Readonly<Record<Collection,Readonly<{name:string,town:string,id:string}>>>
export const assetKinds: readonly AssetKind[]
export interface AirbaseOptions { style?: Collection; detail?: Detail }
export interface VisualAsset {
  root: LOD
  setDetail(level: Detail): void
  dispose(): void
}
export interface CanopyArtwork extends VisualAsset {
  /** Interpolates two authored shapes. 0 = gathered, 1 = open. */
  setPose(open: number): void
}
export function createAirbaseAsset(kind: 'canopy', options?: AirbaseOptions): CanopyArtwork
export function createAirbaseAsset(kind: AssetKind, options?: AirbaseOptions): VisualAsset
