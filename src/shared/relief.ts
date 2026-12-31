/** Optional authored fine detail within a single square of a height map. The
 * outside two rows are zero, leaving the original perimeter continuous. */
export const SUBDIV = 16;
export const PITCH = SUBDIV + 1;
export interface ReliefTile {
  ix: number;
  iz: number;
  offset: Float32Array;
  soil: Float32Array;
  shade: Float32Array;
}

/** The same a-d diagonal as both the coarse terrain and the inset mesh.
 * Do not use bilinear interpolation: a wheel would pass through the mesh. */
export function sampleTile(values: Float32Array, fx: number, fz: number) {
  const x = fx * SUBDIV, z = fz * SUBDIV;
  const i = Math.floor(x), j = Math.floor(z);
  const p = j * PITCH + i, u = x - i, v = z - j;
  const a = values[p], b = values[p + 1], c = values[p + PITCH], d = values[p + PITCH + 1];
  return u > v ? a + (b-a)*u + (d-b)*v : a + (c-a)*v + (d-c)*u;
}
