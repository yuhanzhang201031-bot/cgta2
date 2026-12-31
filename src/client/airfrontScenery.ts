// Scenery of the period air battles that the map's building kit has no shape for: the lattice masts of the radar
// station on the cliffs, and the wooden and tin hangars and tents of 1940 (Codex A1, CC0 sources in airfront/a1). Looks only (nothing collides with them); one merged mesh. Shape: airfront/latticeTower.ts.
import * as THREE from 'three';
import type { Building, World } from '../shared/world';
import { loadGlb, trackLoad } from './render/glbJets';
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

const A1 = {
  uk: [new URL('./airfront/a1/UK_Hangar_near.glb', import.meta.url).href, new URL('./airfront/a1/UK_Hangar_far.glb', import.meta.url).href, new URL('./airfront/a1/UK_Tent_near.glb', import.meta.url).href],
  de: [new URL('./airfront/a1/DE_Hangar_near.glb', import.meta.url).href, new URL('./airfront/a1/DE_Hangar_far.glb', import.meta.url).href, new URL('./airfront/a1/DE_Tent_near.glb', import.meta.url).href],
} as const;
/** Channel map: period hangars over the modern vaults (same 50 x 40 m lots, so collisions and damage stay), tents between them. */
export function airFrontHangars(w: World, group: THREE.Group, reskin: (b: Building) => void) {
  const station = w.landmarks.find((l) => l.name === 'Radar Station'); if (!station) return;
  const fields = [...w.airfields].sort((a, b) => Math.hypot(a.x - station.x, a.z - station.z) - Math.hypot(b.x - station.x, b.z - station.z));
  fields.forEach((f, side) => {
    const lots = w.buildings.filter((b) => b.type === 'hangar' && fields.every((q) => Math.hypot(q.x - b.x, q.z - b.z) >= Math.hypot(f.x - b.x, f.z - b.z)));
    const files = side ? A1.de : A1.uk;
    trackLoad('a1:' + side, Promise.all(files.map((u) => loadGlb(u))).then(([near, far, tent]) => {
      for (const s of [near!, far!, tent!]) s.traverse((o) => { if (o instanceof THREE.Mesh) { o.castShadow = s !== far; o.receiveShadow = true; } });
      // the files' doors face -Z: turn them to the runway
      const facing = (b: Building) => b.rot + (-Math.sin(b.rot) * (f.x - b.x) - Math.cos(b.rot) * (f.z - b.z) < 0 ? Math.PI : 0);
      for (const b of lots) {
        const lod = new THREE.LOD(); lod.addLevel(near!.clone(), 0); lod.addLevel(far!.clone(), 650);
        lod.position.set(b.x, b.y + .3, b.z); lod.rotation.y = facing(b); lod.updateMatrixWorld(true); group.add(lod); reskin(b);
      }
      for (let i = 1; i < lots.length; i++) {
        const a = lots[i - 1]!, b = lots[i]!, x = (a.x + b.x) / 2, z = (a.z + b.z) / 2; if (Math.hypot(a.x - b.x, a.z - b.z) > 90) continue;
        const o = new THREE.LOD(); o.addLevel(tent!.clone(), 0); o.addLevel(new THREE.Object3D(), 900); o.position.set(x, w.heightAt(x, z), z); o.rotation.y = facing(b); group.add(o);
      }
    }));
  });
}
