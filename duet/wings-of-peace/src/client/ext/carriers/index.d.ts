import type { Group } from 'three';
export interface CarrierAsset { readonly name: string; readonly code: string; readonly kind: 'carrier' | 'helicopter'; readonly length?: number; readonly deck?: number; readonly url: URL }
export declare const assets: Readonly<Record<'fujian' | 'shandong' | 'ford' | 'z20' | 'mh60r' | 'ka27', CarrierAsset>>;
export declare function loadAsset(id: string): Promise<{ root: Group; update(dt: number, speed?: number): void; info: CarrierAsset }>;
