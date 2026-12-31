// Missile models, plumes and smoke trails (plain JS, see index.js). Visual only.
import type * as THREE from 'three';
export type Quality = 'low' | 'medium' | 'high';
export const MISSILES: Record<string, any>;
export interface MissileVisual { g: THREE.Group; flame: null; smoke: number; scale: number; model: THREE.Object3D; plume: any; id: string; [k: string]: any }
export function createMissileVisual(gameSpec: any, o?: { quality?: Quality }): MissileVisual;
export function carriedMissile(gameSpec: any, o?: { quality?: Quality }): THREE.Object3D;
/** Paint large missile skins a slice per frame while a battle runs (see missileModels.js); off paints the rest now. */
export function setSkinBaking(on: boolean): void;
/** Paint queued skins for up to budgetMs; returns how many are still waiting. */
export function pumpSkinBakes(budgetMs?: number): number;
export function prewarmMissiles(ids: string[], o?: { quality?: Quality }): void;
export class MissileFX {
  constructor(scene: THREE.Scene, o?: { quality?: Quality; wind?: unknown });
  setQuality(q: Quality): void;
  updateMissile(rec: { id: number; pos: THREE.Vector3; dir: THREE.Vector3; age: number; spec?: any; vis?: MissileVisual }, dt: number, camera?: THREE.Camera): void;
  removeMissile(rec: { id: number; vis?: MissileVisual }): void;
  frame(dt: number, scene?: THREE.Scene, sun?: unknown): void;
  dispose(): void;
}
