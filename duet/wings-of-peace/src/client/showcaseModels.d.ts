import type * as Three from 'three';
import type { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
export declare const rows: readonly (readonly [group: string, module: string, id: string, zh: string, en: string, note: string])[];
export declare const makers: Record<string, (T: typeof Three, id: string, loader: GLTFLoader) => Promise<{ root: Three.Object3D; free(): void }>>;
