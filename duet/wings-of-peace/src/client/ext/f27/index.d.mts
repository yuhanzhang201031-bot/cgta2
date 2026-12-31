import type * as Three from 'three';

export declare const catalogItem: Readonly<{
  id: 'f27-ztq15';
  title: '15 式';
  group: 'f27';
  aliases: readonly string[];
  category: 'static-art';
}>;

type DisplayMesh = Three.Mesh<Three.BufferGeometry, Three.MeshStandardMaterial>;
export declare function createType15(
  T: typeof Three,
  options?: { switchAt?: number }
): { root: Three.LOD; near: DisplayMesh; far: DisplayMesh; dispose(): void };
