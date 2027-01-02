import * as THREE from 'three';
import { createCivicCatalog, type CivicAsset } from './catalog';

type Attach = (geometry: THREE.BufferGeometry, material: THREE.Material, name: string) => THREE.InstancedMesh;

// Only these existing civilian art slots have a compatible front and silhouette.
function facade(id: string): CivicAsset | undefined {
  if (id === 'loom') return 'bakery';
  if (id === 'meridian') return 'arcade';
  if (id === 'aster') return 'brick-house';
}

/** Optional close-up appearance. No scene placement or instance state lives here. */
export async function loadCivicSkin(id: string, size: readonly number[], gone: () => boolean, attach: Attach) {
  const asset = facade(id);
  if (!asset || size.length !== 3 || !size.every(n => Number.isFinite(n) && n > 0)) return;

  const manager = new THREE.LoadingManager();
  let failed = false;
  // A failed embedded image can resolve as a missing texture in GLTFLoader.
  manager.onError = () => { failed = true; };
  const catalog = createCivicCatalog(manager);
  const batches: THREE.InstancedMesh[] = [];
  try {
    const root = await catalog.load(asset, 'near');
    if (failed || gone()) return;

    const extent = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());
    if (!extent.toArray().every(n => Number.isFinite(n) && n > 0)) return;
    const fit = new THREE.Matrix4().makeScale(size[0] / extent.x, size[1] / extent.y, size[2] / extent.z);
    const parts: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[] = [];
    root.traverse(node => {
      if (!(node instanceof THREE.Mesh)) return;
      if (!(node.material instanceof THREE.MeshStandardMaterial) || !node.geometry.index) {
        throw new Error('Invalid civilian facade primitive');
      }
      parts.push(node);
    });
    if (!parts.length) return;

    // Fit the bottom-centred design in model space only. Each host batch owns
    // its geometry, while the catalog owns shared materials and image bitmaps.
    for (const part of parts) {
      const geometry = part.geometry.clone().applyMatrix4(part.matrixWorld).applyMatrix4(fit);
      batches.push(attach(geometry, part.material, id + '-near-' + asset));
    }
    batches[0].addEventListener('dispose', () => { void catalog.dispose(); });
    return batches;
  } catch (error) {
    for (const batch of batches) {
      batch.removeFromParent();
      batch.geometry.dispose();
      batch.dispose();
    }
    batches.length = 0;
    throw error;
  } finally {
    if (!batches.length) await catalog.dispose();
  }
}
