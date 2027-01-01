import { LOD, type Group } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Local, static assets. No registration, network activity or scene edits on import.
// Y up, ground at y=0, +Z toward the display windows, units in metres.
export const civicAssets = {
  bakery: {
    near: new URL('./bakery.near.glb', import.meta.url).href,
    far: new URL('./bakery.far.glb', import.meta.url).href,
  },
  arcade: {
    near: new URL('./arcade.near.glb', import.meta.url).href,
    far: new URL('./arcade.far.glb', import.meta.url).href,
  },
  'brick-house': {
    near: new URL('./brick-house.near.glb', import.meta.url).href,
    far: new URL('./brick-house.far.glb', import.meta.url).href,
  },
} as const;
export type CivicAsset = keyof typeof civicAssets;
export type Detail = 'near' | 'far';

// Repeated placements share GPU resources. Release the catalog after removing
// all its placements. Clone a material first if a single copy needs a tint.
export function createCivicCatalog(manager?: ConstructorParameters<typeof GLTFLoader>[0]) {
  const loader = new GLTFLoader(manager);
  const templates = new Map<string, Promise<Group>>();
  let closed = false;
  async function load(id: CivicAsset, level: Detail) {
    if (closed) throw new Error('Catalog is disposed');
    const url = civicAssets[id][level];
    let entry = templates.get(url);
    if (!entry) {
      entry = loader.loadAsync(url).then(asset => asset.scene);
      templates.set(url, entry);
      entry.catch(() => templates.delete(url));
    }
    const template = await entry;
    if (closed) throw new Error('Catalog is disposed');
    return template.clone(true);
  }
  async function pair(id: CivicAsset, switchDistance: number) {
    if (!Number.isFinite(switchDistance) || switchDistance <= 0) throw new RangeError('Invalid LOD distance');
    const [near, far] = await Promise.all([load(id, 'near'), load(id, 'far')]);
    const lod = new LOD();
    lod.name = id;
    lod.addLevel(near, 0);
    lod.addLevel(far, switchDistance, 0.09);
    return lod;
  }
  async function dispose() {
    if (closed) return;
    closed = true;
    const results = await Promise.allSettled(templates.values());
    templates.clear();
    const resources = new Set<{dispose(): void}>();
    const images = new Set<ImageBitmap>();
    for (const result of results) if (result.status === 'fulfilled') {
      result.value.traverse(object => {
        if (!('isMesh' in object)) return;
        const mesh = object as import('three').Mesh;
        resources.add(mesh.geometry);
        for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
          resources.add(m);
          for (const map of Object.values(m)) if (map?.isTexture) {
            resources.add(map);
            if (map.image?.close) images.add(map.image);
          }
        }
      });
    }
    resources.forEach(r => r.dispose());
    images.forEach(i => i.close());
  }
  return { load, pair, dispose };
}
