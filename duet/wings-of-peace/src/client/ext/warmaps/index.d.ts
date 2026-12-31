import type { Camera, Group } from 'three';
export interface WarMapInfo { readonly name: string; readonly sky: number; readonly views: Record<'city' | 'coast' | 'region', number[][]> }
export declare const maps: Readonly<Record<'nibuchu' | 'biancheng' | 'weimingwan', WarMapInfo>>;
export declare function loadWarMap(id: string, options?: { quality?: 'low' | 'high'; signal?: AbortSignal; readAsset?(file: string): Promise<Response> }): Promise<{ root: Group; elevation(x: number, z: number): number; update(seconds: number, camera?: Camera): void; dispose(): void }>;
