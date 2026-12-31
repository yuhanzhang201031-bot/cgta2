import * as T from 'three';
import { HALF } from '../../shared/world';

// Outside the normal draw distance, the water and perimeter scenery still
// render. Fill the missing land using exactly the same geometry that would
// be drawn at the last LOD, not another noisy or flat height approximation.
// Each chunk's vertex data is copied once on demand. On camera movement
// only the active index list needs to change. No per-chunk distant draws.
const layout = { position: 3, normal: 3, color: 3, uv: 2 } as const;
const channels = Object.keys(layout) as (keyof typeof layout)[];
const capacity = (n: number) => 2 ** Math.ceil(Math.log2(Math.max(n, 1024)));

export class DistantLand {
  private mesh?: T.Mesh<T.BufferGeometry, T.Material>;
  private offsets = new Map<T.BufferGeometry, number>();
  private vertices = 0;
  private active: T.BufferGeometry[] = [];

  constructor(private parent: T.Group, private material: T.Material) {}

  update(parts: T.BufferGeometry[]) {
    if (!parts.length) {
      if (this.mesh) this.mesh.visible = false;
      return;
    }
    if (!this.mesh) {
      this.mesh = new T.Mesh(new T.BufferGeometry(), this.material);
      this.mesh.name = 'Distant land';
      this.mesh.matrixAutoUpdate = false;
      // The individual chunk bounds have already been culled against this
      // frame's frustum. Distant scenery does not cast or receive shadows.
      this.mesh.frustumCulled = false;
      this.parent.add(this.mesh);
    }
    this.mesh.visible = true;
    if (parts.length === this.active.length && parts.every((p, i) => p === this.active[i])) return;

    let count = 0;
    const base = this.vertices;
    for (const p of parts) {
      if (!this.offsets.has(p)) {
        this.offsets.set(p, this.vertices);
        this.vertices += p.attributes.position.count;
      }
      count += p.index!.count;
    }

    let g = this.mesh.geometry;
    if (!g.index || g.index.count < count || g.attributes.position.count < this.vertices) {
      const vCap = capacity(this.vertices);
      const iCap = capacity(Math.max(count, g.index?.count ?? 0));
      const next = new T.BufferGeometry();
      for (const name of channels) {
        const size = layout[name], data = new Float32Array(size * vCap);
        if (base) data.set(g.attributes[name].array.subarray(0, base * size));
        next.setAttribute(name, new T.BufferAttribute(data, size).setUsage(T.DynamicDrawUsage));
      }
      const indices = vCap <= 65535 ? new Uint16Array(iCap) : new Uint32Array(iCap);
      next.setIndex(new T.BufferAttribute(indices, 1).setUsage(T.DynamicDrawUsage));
      next.boundingSphere = new T.Sphere(new T.Vector3(), 2 * HALF);
      g.dispose();
      this.mesh.geometry = g = next;
    }

    const ix = g.index!;
    let cursor = 0;
    for (const p of parts) {
      const first = this.offsets.get(p)!;
      if (first >= base) for (const name of channels) {
        const attr = g.attributes[name] as T.BufferAttribute;
        attr.array.set(p.attributes[name].array, first * attr.itemSize);
      }
      const src = p.index!.array;
      for (let i = 0; i < src.length; i++) ix.array[cursor++] = src[i] + first;
    }
    if (base !== this.vertices) for (const name of channels) {
      const attr = g.attributes[name] as T.BufferAttribute;
      // Multiple updates may run before the next render. Keep any ranges
      // already queued (Three merges and clears them after upload).
      attr.addUpdateRange(base * attr.itemSize, (this.vertices - base) * attr.itemSize);
      attr.needsUpdate = true;
    }
    ix.clearUpdateRanges();
    ix.addUpdateRange(0, cursor);
    ix.needsUpdate = true;
    g.setDrawRange(0, cursor);
    this.active.length = 0;
    this.active.push(...parts);
  }

  dispose() {
    if (this.mesh) {
      this.parent.remove(this.mesh);
      this.mesh.geometry.dispose();
    }
    this.offsets.clear();
    this.active.length = 0;
  }
}
