import type * as Three from 'three';
export type F30Id = 'f30-tin-egret' | 'f30-ochre-badger' | 'f30-jade-sturgeon' |
                    'f30-maple-gale' | 'f30-dune-swift' | 'f30-dusk-whale';
export type Level = 'near' | 'far';
export interface Artwork {
  readonly id: F30Id;
  readonly name: string;
  readonly en: string;
  readonly note: string;
  readonly family: string;
  readonly palette: readonly string[];
}
export const catalogue: readonly Artwork[];
export function mesh(id: F30Id, lod?: Level): {
  position: Float32Array;
  color: Uint8ClampedArray;
  gloss: Float32Array;
};
export function createF30(THREE: typeof Three, id: F30Id, lod?: Level): Three.Group;
/** Pass only a group created by createF30, without unrelated children. */
export function disposeF30(group: Three.Group): void;
