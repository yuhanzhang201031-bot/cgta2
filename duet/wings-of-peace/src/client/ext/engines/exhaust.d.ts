// Afterburner flame and shock diamonds (plain JS, see exhaust.js).
import type * as THREE from 'three';
export interface ExhaustState { length: number; intensity: number; [k: string]: any }
export function exhaustState(id: string, s?: { spool?: number; ab?: number; alt?: number; mach?: number }): ExhaustState;
export function buildExhaust(): THREE.Mesh;
export function updateExhaust(mesh: THREE.Mesh, st: ExhaustState, R: number, time: number): void;
