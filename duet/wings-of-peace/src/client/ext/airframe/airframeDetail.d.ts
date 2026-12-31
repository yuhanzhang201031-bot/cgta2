// Procedural rivet / seam detail for aircraft paint (plain JS, see airframeDetail.js).
import type * as THREE from 'three';
export interface DetailParams { [k: string]: unknown }
export function detailParams(spec: any): DetailParams;
export function makeDetailMaterial(base: THREE.Material, P: DetailParams): THREE.Material;
export function applyAirframeDetail(root: THREE.Object3D, spec: any, opts?: { near?: THREE.Object3D; materialTest?: (m: THREE.Material) => boolean }): any;
export function setDetailStrength(root: THREE.Object3D, s: number): void;
