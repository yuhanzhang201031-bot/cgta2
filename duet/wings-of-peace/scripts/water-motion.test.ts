import { strict as A } from 'node:assert';
import { createRequire } from 'node:module';
import * as T from 'three';
import { MAPS } from '../src/shared/maps';
import { GRID, type World } from '../src/shared/world';
import { Water, swellHeight } from '../src/client/render/water';

const {createCanvas} = createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis, {document: {createElement: () => createCanvas(1, 1)}});
const world = {def: MAPS[0], heights: new Float32Array((GRID + 1) ** 2).fill(-60)} as World;
const sky = {sunDir:new T.Vector3(0,1,0), sun:new T.DirectionalLight(), horizon:new T.Color(), zenith:new T.Color(), lightLevel:1};
const eye = new T.Vector3();
let checks = 0;
for (const [preset, step, side, gain] of [['low', 0, 5, 0], ['medium', 28, 83, .83], ['high', 20, 113, 1]] as const) {
  const water = new Water(world, sky, false, 0, preset);
  const g = water.mesh.geometry;
  A.equal(g.attributes.position.count, side * side, 'same grid budget');
  A.equal(water.material.fragmentShader.match(/texture2D\(normalMap,/g)?.length, 6, 'same fetch budget');
  const sample = () => water.heightAt(121, -163);
  // Move by sub-cell amounts through negative and positive tile boundaries.
  for (let k=-100; k<=100; ++k) {
    eye.set(k*3.125, 70, -k*3.75);
    water.update(13, eye);
    const origin = water.mesh.position;
    if (step) {
      for(const axis of ['x', 'z'] as const) {
        A.equal(origin[axis] / step, Math.round(eye[axis] / step));
        A(Math.abs(origin[axis] - eye[axis]) <= step/2);
      }
      // A snap must never introduce a new nonzero displacement at the edge.
      const edge = g.attributes.position.getX(side - 5);
      A.equal(water.heightAt(origin.x + edge, eye.z), 0);
      A.equal(water.heightAt(origin.x - edge, eye.z), 0);
    }
    A(Math.abs(sample() - gain*swellHeight(121, -163, 13, .9)) < 1e-8);
    const fadeSample = water.heightAt(eye.x + 830, eye.z);
    A(Math.abs(fadeSample - gain*swellHeight(eye.x + 830, eye.z,13,.9)*(1-T.MathUtils.smoothstep(830,630,1020))) < 1e-8);
    checks++;
  }
  const before = sample();
  water.update(13.25, eye);
  A.equal(before !== sample(), !!step, 'swell continues while camera is still');
  water.dispose();
}
console.log({checks, presets:3, geometry:'world-locked', waveSamples:6});
