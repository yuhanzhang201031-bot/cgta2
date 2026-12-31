import type { Camera, Group } from 'three';

export type FieldDetail = 0 | 1 | 2 | 'auto';
export interface FieldOptions {
  detail?: FieldDetail;
  light?: 'day' | 'dusk';
  rig?: boolean;
}
export const fieldArt: Readonly<{
  id: 'f34.swallow-vale';
  name: '燕草坡';
  alias: 'Swallow Vale';
  category: 'rural-scenery';
}>;
export interface FieldArt {
  readonly root: Group;
  readonly landscape: Group;
  readonly display: Group;
  readonly level: 0 | 1 | 2;
  setDetail(detail: FieldDetail): void;
  update(camera: Camera): void;
  dispose(): void;
}
export function createFieldArt(options?: FieldOptions): FieldArt;
