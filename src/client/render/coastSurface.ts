import type { MeshStandardMaterial } from 'three';
import type { World } from '../../shared/world';

// Terrain and Water are constructed in that order, once per scene.
// Keep the link local to the renderers without adding fields to the world.
export const coastSurfaces = new WeakMap<World, MeshStandardMaterial>();
