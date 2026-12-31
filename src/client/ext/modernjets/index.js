// Peace Wings A3 • ES modules • metres, +Y up, nose towards -Z.
// Keep CREDITS.md and licenses/ with these assets.
import { LOD } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const entry = (label, length, span, main, far) =>
  Object.freeze({ label, length, span, main: main.href, far: far.href });

// Literal relative URLs allow asset-aware bundlers to emit each GLB.
export const modernJets = Object.freeze({
  'j-10a': entry('歼-10A', 16.78, 9.76,
    new URL('./j-10a.glb', import.meta.url), new URL('./lod/j-10a.glb', import.meta.url)),
  'tejas': entry('光辉', 13.2, 8.2,
    new URL('./tejas.glb', import.meta.url), new URL('./lod/tejas.glb', import.meta.url)),
  'b-52h': entry('B-52H', 48.5, 56.4,
    new URL('./b-52h.glb', import.meta.url), new URL('./lod/b-52h.glb', import.meta.url)),
  'xb-70': entry('XB-70', 56.4, 32,
    new URL('./xb-70.glb', import.meta.url), new URL('./lod/xb-70.glb', import.meta.url)),
  'f-35c': entry('F-35C', 15.7, 13.1,
    new URL('./f-35c.glb', import.meta.url), new URL('./lod/f-35c.glb', import.meta.url)),
});

/**
 * Loads a single static Object3D or a THREE.LOD with two levels.
 * Units of switchDistance are scene units. auto loads both files up front.
 * To share geometry/materials load once, then use object.clone(true).
 */
export async function loadModernJet(id, { detail = 'main', switchDistance, loader = new GLTFLoader() } = {}) {
  if (!Object.prototype.hasOwnProperty.call(modernJets, id)) throw new RangeError('Unknown aircraft: ' + id);
  if (!['main', 'far', 'auto'].includes(detail)) throw new RangeError('Unknown detail: ' + detail);
  const model = modernJets[id];
  const load = async key => {
    const { scene } = await loader.loadAsync(model[key]);
    scene.name = id + '-' + key;
    scene.userData.aircraft = id;
    return scene;
  };
  if (detail !== 'auto') return load(detail);
  const distance = switchDistance ?? 8 * Math.max(model.length, model.span);
  if (!Number.isFinite(distance) || distance <= 0) throw new RangeError('Expected a positive switchDistance');
  const [main, far] = await Promise.all([load('main'), load('far')]);
  const lod = new LOD();
  lod.name = id;
  lod.userData.aircraft = id;
  lod.addLevel(main, 0);
  lod.addLevel(far, distance, 0.10);
  far.visible = false;
  return lod;
}

