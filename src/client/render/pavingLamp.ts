import * as THREE from 'three';

// Shared by the existing instanced batch. Heights are relative to the old
// lens centre so the glass stays aligned with the original night glow.
export function pavingLamp(low: boolean, night: boolean) {
  const steel = night ? 0x30353a : 0x51575a;
  const enamel = night ? 0x865525 : 0xd59332;
  const glass = night ? 0xffefbf : 0xeee4c1;
  const rings: Array<[radius: number, y: number, color: number, bevel?: boolean]> = [
    [.235, -.45, 0x161a1e], [.224, -.392, 0x2b3032],
    [.096, -.365, steel, true], [.08, -.331, enamel],
    [.062, -.174, enamel], [.156, -.139, steel],
    [.148, -.106, steel, true], [.127, -.093, glass],
    [.117, .078, glass], [.124, .099, steel],
    [0, .137, steel],
  ];
  // Drop the small bevels on the low setting. No extra objects, textures
  // or frame updates. The old unlit material carries the fluted highlights.
  const profile = low ? rings.filter(([, , , bevel]) => !bevel) : rings;
  const segments = low ? 6 : 10;
  const geometry = new THREE.LatheGeometry(profile.map(([r,y]) => new THREE.Vector2(r,y)), segments);
  const colors = new Float32Array(geometry.attributes.position.count * 3);
  const color = new THREE.Color();
  for (let i = 0; i <= segments; ++i) {
    const angle = i * Math.PI * 2 / segments;
    const shade = .76 + .23 * Math.cos(angle + .7);
    for (let j = 0; j < profile.length; ++j) {
      const pigment = profile[j][2];
      const light = pigment === glass ? (i % 2 ? .81 : 1.13) : shade;
      color.setHex(pigment).multiplyScalar(light).toArray(colors, 3 * (i * profile.length + j));
    }
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}
