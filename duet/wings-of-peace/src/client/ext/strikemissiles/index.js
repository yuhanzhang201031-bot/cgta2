// All assets use metres. Mesh origin = midpoint on the body axis, nose = -Z, up = +Y.
import { LOD } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { catalog } from './catalog.js';
export { catalog };

const lookup = new Map(catalog.map(item => [item.id, item]));

export function getMissile(id) {
  const item = lookup.get(id);
  if (!item) throw new RangeError('Unknown strike missile: ' + id);
  return item;
}

/** One shared cache per library. Dispose only after removing its instances from the scene. */
export function createStrikeLibrary({ loader = new GLTFLoader(), baseUrl } = {}) {
  const cache = new Map();
  let closed = false;

  async function create(id, level = 'near') {
    if (closed) throw new Error('Strike library disposed');
    const item = getMissile(id);
    if (level !== 'near' && level !== 'far') throw new RangeError('Expected near or far');
    const key = id + '/' + level;
    if (!cache.has(key)) {
      const spec = item[level];
      const href = baseUrl == null ? spec.url : new URL(spec.file, baseUrl).href;
      const ready = loader.loadAsync(href).then(({ scene }) => {
        const mesh = scene.children[0];
        if (scene.children.length !== 1 || !mesh?.isMesh) throw new Error('Expected one Mesh for ' + key);
        mesh.userData.strikeId = id;
        return mesh;
      }).catch(error => {
        cache.delete(key);
        throw error;
      });
      cache.set(key, ready);
    }
    const mesh = await cache.get(key);
    if (closed) throw new Error('Strike library disposed');
    return mesh.clone(false);
  }

  async function createLOD(id, distance = getMissile(id).lengthM * 16, hysteresis = 0.12) {
    if (!Number.isFinite(distance) || distance <= 0) throw new RangeError('Invalid LOD distance');
    if (!(hysteresis >= 0 && hysteresis < 1)) throw new RangeError('Invalid LOD hysteresis');
    const [near, far] = await Promise.all([create(id), create(id, 'far')]);
    const group = new LOD();
    group.name = id;
    group.userData.strikeId = id;
    group.addLevel(near, 0);
    group.addLevel(far, distance, hysteresis);
    return group;
  }

  async function dispose() {
    closed = true;
    const pending = [...cache.values()];
    cache.clear();
    for (const result of await Promise.allSettled(pending)) {
      if (result.status !== 'fulfilled') continue;
      const mesh = result.value;
      mesh.geometry.dispose();
      const maps = new Set(Object.values(mesh.material).filter(t => t?.isTexture));
      const pictures = new Set();
      for (const texture of maps) {
        pictures.add(texture.image);
        texture.dispose();
      }
      for (const image of pictures) image?.close?.();
      mesh.material.dispose();
    }
  }
  return { create, createLOD, dispose };
}

