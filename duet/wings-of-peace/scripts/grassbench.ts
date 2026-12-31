// Ground-cover cost: tufts drawn round the camera on each map, time to fill one new 16 m cell, and time per update
// while driving at 20 m/s (camera moving 0.33 m a frame at 60 fps).
// Usage: npx tsx scripts/grassbench.ts
import * as THREE from 'three';
import { MAPS } from '../src/shared/maps';
import { buildWorld } from '../src/shared/world';
import { GroundCover } from '../src/client/render/grass';
import { PRESETS } from '../src/client/settings';
for (const def of MAPS) {
  const w = buildWorld(def, true);
  const W = 513, cols = new Float32Array(W * W * 3).fill(0.3);
  const scene = new THREE.Scene();
  const gc = new GroundCover(w, { preset: 'high', ...PRESETS.high }, scene, cols);
  const sp = w.spawns[0].ground[0];
  const cam = new THREE.Vector3(sp.x, w.heightAt(sp.x, sp.z) + 3, sp.z);
  let t0 = performance.now();
  gc.update(0, cam);
  const first = performance.now() - t0;
  // drive 600 m in a straight line, 0.33 m per frame
  let worst = 0, total = 0, frames = 0;
  for (let i = 0; i < 1800; i++) {
    cam.x += 0.33 * Math.sin(sp.heading); cam.z += 0.33 * Math.cos(sp.heading); cam.y = w.heightAt(cam.x, cam.z) + 3;
    t0 = performance.now(); gc.update(i / 60, cam); const dt = performance.now() - t0;
    worst = Math.max(worst, dt); total += dt; frames++;
  }
  console.log(`${def.id.padEnd(8)} tufts at spawn ${gc.mesh!.count}, first fill ${first.toFixed(1)} ms, driving: mean ${(total / frames).toFixed(3)} ms/frame, worst frame ${worst.toFixed(1)} ms`);
}
