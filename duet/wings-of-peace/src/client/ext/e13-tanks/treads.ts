import * as T from 'three';

/**
 * Finish only the v0 flat-shaded display swatches. A pair of shallow pressed
 * lozenges reads on the outside edge of each instance. Keep the original
 * contact silhouette, UV lookup, transforms and instance colours intact.
 */
export function patinaTreads(geo: T.BufferGeometry, span: number, step: number) {
  const { position, normal, color, uv } = geo.attributes;
  if (geo.index || !position || !normal || !color || !uv ||
      geo.userData.e13Stamped || !(span > 0 && step > 0)) return;
  const p: number[] = [], n: number[] = [], c: number[] = [], uv2: number[] = [];
  const col = new T.Color();
  const write = (point: T.Vector3, norm: T.Vector3, hex: number, sample: number) => {
    p.push(point.x, point.y, point.z);
    n.push(norm.x, norm.y, norm.z);
    col.setHex(hex);
    c.push(col.r, col.g, col.b);
    uv2.push((sample + .5) / 4, .5);
  };
  const pad = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3();
  for (const side of [-1, 1]) {
    const loc = (d: number, y: number, z: number) =>
      new T.Vector3(side * span * d, y, z * step);
    pad.copy(loc(.471, -.003, -.08));
    const rim = [loc(.437, -.019, -.245), loc(.437, -.019, .086),
      loc(.437, .014, .142), loc(.437, .014, -.30)];
    if (side > 0) rim.reverse();
    for (let i = 0; i < 4; i++) {
      const u = rim[i], v = rim[(i + 1) % 4];
      const norm = a.subVectors(u, pad).cross(b.subVectors(v, pad)).normalize();
      const light = norm.y < -.2;
      write(u, norm, 0x443b2c, 2);
      write(v, norm, 0x544a3c, 2);
      write(pad, norm, light ? 0xc0ae8d : 0x97836a, 2);
    }
  }
  // Small, deterministic streaks across the existing rubber and metal facets.
  for (let i = 0; i < color.count; i++) {
    const x = Math.abs(position.getX(i)) / span;
    const y = position.getY(i), z = position.getZ(i) / step;
    const swatch = Math.floor(uv.getX(i) * 4);
    const grit = .5 + .5 * Math.sin(45 * x - 28 * z + 85 * y);
    const dry = (x > .34 ? .032 : .009) * (.4 + grit);
    const bevel = Math.abs(normal.getX(i)) > .5;
    const rub = swatch === 1 ? (bevel ? .056 : .014) : swatch === 3 ? .065 : .012;
    const shine = rub * (y < -.02 ? 1 : .38) * (.3 + grit);
    const occlusion = y > 0 ? .63 : .95;
    color.setXYZ(i, color.getX(i) * occlusion + shine + dry,
      color.getY(i) * occlusion + shine * .95 + dry * .79,
      color.getZ(i) * occlusion + shine * .86 + dry * .54);
  }
  const append = (name: string, values: number[]) => {
    const attr = geo.getAttribute(name);
    const buffer = new Float32Array(attr.array.length + values.length);
    buffer.set(attr.array); buffer.set(values, attr.array.length);
    geo.setAttribute(name, new T.BufferAttribute(buffer, attr.itemSize));
  };
  append('position', p); append('normal', n); append('color', c); append('uv', uv2);
  geo.userData.e13Stamped = true;
  geo.computeBoundingSphere();
}
