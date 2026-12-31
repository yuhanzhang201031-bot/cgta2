// Bind only the legacy Alpine draw matrices. The D8 layer already samples
// the displayed surface. Leave the original tree/rock arrays and XZ alone.
import * as T from 'three';
import { CELL, GRID, HALF, type World } from '../../shared/world';
import type { Terrain } from './terrain';
import type { Environment3D } from './env';

type TreeBatch = Environment3D['treeBuckets'][number];
type Contact = {
  matrices: T.TypedArray;
  column: number;
  original: number;
  offset: number;
  batch?: TreeBatch;
  mesh?: T.InstancedMesh;
};
type Patch = { level: number; items: Contact[] };

export const alpineContacts = new WeakMap<World, (terrain: Terrain, chunkSize: number) => void>();

export function registerAlpineContacts(env: Environment3D, rockMat: T.Material, refreshTrees: () => void) {
  const w = env.w;
  let patches: Map<number, Patch> | undefined;
  function index(chunkSize: number) {
    const cells = new Map<number, Patch>();
    const span = CELL * chunkSize;
    function collect(matrices: T.TypedArray, batch?: TreeBatch, mesh?: T.InstancedMesh) {
      for (let i = 13; i < matrices.length; i += 16) {
        const x = matrices[i-1], y = matrices[i], z = matrices[i+1];
        if (y < 160) continue;
        const key = Math.floor((x+HALF)/span) + Math.floor((z+HALF)/span)*(GRID/chunkSize);
        let patch = cells.get(key);
        if (!patch) cells.set(key, patch = { level: -1, items: [] });
        patch.items.push({ matrices, column:i, original:y, offset:y-w.heightAt(x,z), batch, mesh });
      }
    }
    for (const batch of env.treeBuckets) collect(batch.mats, batch);
    for (const {obj} of env.tiles) {
      if (obj instanceof T.InstancedMesh && obj.material === rockMat) collect(obj.instanceMatrix.array, undefined, obj);
    }
    return cells;
  }

  const changed = new Set<T.InstancedMesh>();
  function sync(terrain: Terrain, chunkSize: number) {
    patches ??= index(chunkSize);
    let trees = false;
    for (const [key,patch] of patches) {
      const chunk = terrain.chunks[key];
      if (!chunk?.mesh.visible || chunk.level === patch.level) continue;
      patch.level = chunk.level;
      for (const {matrices,column,original,offset,batch,mesh} of patch.items) {
        // Never raise a buried instance. Restore its exact input at full detail.
        const y = chunk.level === 0 ? original : Math.min(original,
          terrain.renderedHeightAt(matrices[column-1],matrices[column+1])+offset);
        if (Math.abs(y-matrices[column]) < .001 && chunk.level !== 0) continue;
        if (y === matrices[column]) continue;
        matrices[column] = y;
        if (mesh) changed.add(mesh);
        if (batch) {
          batch.mode = -1;
          batch.far.dirty = true;
          trees = true;
        }
      }
    }
    for (const mesh of changed) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
    changed.clear();
    if (trees) refreshTrees();
  }
  alpineContacts.set(w,sync);
  rockMat.addEventListener('dispose', () => {
    if (alpineContacts.get(w) === sync) alpineContacts.delete(w);
    patches?.clear();
  });
}
