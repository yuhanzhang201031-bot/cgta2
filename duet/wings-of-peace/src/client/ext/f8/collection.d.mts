import type { Group } from 'three';

export type F8Id = 'f8-kfir' | 'f8-lavi' | 'f8-gr3' | 'f8-frs1';
export type F8Detail = 'near' | 'far';
export interface F8Shell extends Group {
  dispose(): void;
}
export const f8Catalog: ReadonlyArray<Readonly<{
  id: F8Id;
  name: string;
  en: string;
  code: string;
  palette: string;
  tint: string;
  traits: string;
  related: string;
}>>;
export function createF8Shell(three: typeof import('three'), id: F8Id, lod?: F8Detail): F8Shell;
