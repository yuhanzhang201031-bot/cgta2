// Scenery of the period air battles that the map's building kit has no shape for: the lattice masts of the radar
// station on the cliffs. Looks only (nothing collides with them); one merged mesh. Shape: airfront/latticeTower.ts.
import type * as THREE from 'three';
import type { World } from '../shared/world';
import { latticeTowers } from './airfront/latticeTower';

export function airFrontScenery(w: World): THREE.Object3D | null {
  const station = w.landmarks.find((l) => l.name === 'Radar Station');
  if (!station) return null;
  const m = latticeTowers([-1.5, -0.5, 0.5, 1.5].map((k) => {
    const o = k * 112 * Math.SQRT1_2, x = station.x + o, z = station.z - o;
    return { x, z, y: w.heightAt(x, z), height: 104, size: 13 };
  }));
  m.name = 'airfront-masts'; m.matrixAutoUpdate = false; m.castShadow = true;
  return m;
}
