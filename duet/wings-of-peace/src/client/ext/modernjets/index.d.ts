import type { Object3D } from 'three';
export interface ModernJetEntry { readonly label: string; readonly length: number; readonly span: number; readonly main: string; readonly far: string }
export declare const modernJets: Readonly<Record<'j-10a' | 'tejas' | 'b-52h' | 'xb-70' | 'f-35c', ModernJetEntry>>;
export declare function loadModernJet(id: string, options?: { detail?: 'main' | 'far' | 'auto'; switchDistance?: number }): Promise<Object3D>;
