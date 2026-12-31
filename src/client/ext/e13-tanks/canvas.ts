import { Brushwork, dot, type Brush } from '../../render/studioBrush';
import { Prints } from './prints';

export type Bundle = 'round' | 'folded' | 'pillow';
export type Trim = {
  dye: number;
  binding: number;
  accent: number;
  parcels: [Bundle, Bundle];
  salt: number;
};

export function shade(t: number, factor: number) {
  const channel = (d: number) => Math.min(255, Math.round(((t >>> d) & 255) * factor));
  return channel(16) * 65536 + channel(8) * 256 + channel(0);
}

/** A continuous cloth shell and its canvas cuff, parameterised along +Z. */
export function parcel(b: Brushwork, prints: Prints, fine: boolean, style: Trim,
    side: number, x: number, y: number, z: number, span: number, length: number) {
  const shape = style.parcels[side > 0 ? 0 : 1];
  const angle = Math.PI * 2;
  const width = span * (shape === 'round' ? .40 : .47);
  const height = shape === 'folded' ? .136 : shape === 'pillow' ? .171 : .151;
  const dye = side > 0 ? style.dye : shade(style.dye, .84);
  const strap = style.binding;
  const power = shape === 'round' ? .94 : shape === 'pillow' ? .71 : .42;
  const wave = (t: number) => Math.sign(t) * Math.pow(Math.abs(t), power);
  const bands = [.209, .785];
  const sweep = (extra: number): Brush => (u, v) => {
    const a = v * angle, va = Math.sin(a), ha = Math.cos(a);
    const neck = Math.min(Math.abs(u - bands[0]), Math.abs(u - bands[1]));
    const gather = Math.min(1, Math.min(u, 1 - u) * 11);
    const crease = fine ? .045 * Math.sin(a * 4 + u * 11 + style.salt)
        + .024 * Math.sin(a * 3 - u * 33) : 0;
    const f = .83 + gather * .17 + crease - .096 * Math.exp(-neck * neck * 225);
    const tilt = shape === 'pillow' ? .031 * (u - .46) : 0;
    return dot(x + side * wave(ha) * (width * f + extra),
      y + height + wave(va) * (height * f + extra) + tilt,
      z + length * (u - .5) + .012 * Math.sin(a * 2.0 + style.salt) * (1 - 2 * u));
  };
  const surface = sweep(0), n = fine ? 16 : 8;
  const knots = fine ? [0, .054, .162, .209, .252, .393, .52, .672, .747, .785, .824, .938, 1]
                     : [0, .205, .5, .79, 1];
  for (let j = 0; j < n; j++) {
    const v = j / n, w = (j + 1) / n;
    const lighting = (a: number) => .86 + .19 * Math.sin(a * angle);
    for (let i = 1; i < knots.length; i++) {
      const fade = (i === 1 || i === knots.length - 1) ? .86 : 1;
      b.patch(surface, knots[i - 1], v, knots[i], w, shade(dye, lighting(v) * fade),
        1, 1, shade(dye, lighting(w) * fade));
    }
  }
  for (const u of [0, 1]) {
    const center = dot(x, y + height, z + length * (u - .5));
    for (let j = 0; j < n; j++) {
      const v = j / n, w = (j + 1) / n;
      b.tri(center, surface(u, v), surface(u, w), shade(dye, .48),
        shade(dye, .83), shade(dye, .93));
    }
    if (fine) {
      const seam = (v: number, f: number) => surface(u, v).lerp(center, f)
        .add(dot(0, 0, (2 * u - 1) * .004));
      const steps = shape === 'round' ? 38 : 16;
      for (let j = 0; j < steps; j++) {
        const a = j / 16, d = (j + 1) / 16;
        const f = shape === 'round' ? .09 + a * .315 : .13;
        const k = shape === 'round' ? .09 + d * .315 : .13;
        b.quad(seam(a, f), seam(d, k), seam(d, k + .066), seam(a, f + .066),
          shade(dye, .42), shade(dye, 1.1));
      }
    }
  }

  if (fine) {
    const textile = sweep(.009);
    prints.add((u, v) => textile(u, -.125 + v * .5), 7, 18, 8);
    b.patch(sweep(.013), .01, .035, .99, .048, shade(dye, .52), 20);
    b.patch(sweep(.014), .01, .048, .99, .058, shade(dye, 1.25), 20);
    for (let j = 0; j < 28; j++) {
      const u = .024 + j * .034;
      b.patch(sweep(.016), u, .05, u + .015, .055, 0xb8aa86);
    }
    for (const u of [.041, .945])
      b.patch(sweep(.014), u, 0, u + .014, 1, shade(dye, 1.21), 1, n);
  }
  for (const u of bands) {
    b.patch(sweep(.018), u - .034, 0, u + .034, 1, strap, fine ? 2 : 1, n);
    if (!fine) continue;
    for (const d of [-.029, .026])
      b.patch(sweep(.024), u + d, -.13, u + d + .004, .384, shade(strap, 1.47), 1, 9);
    const buckle = sweep(.035);
    b.patch(buckle, u - .047, -.048, u + .047, .029, 0x272a25, 3, 4);
    b.patch(sweep(.043), u - .039, -.039, u + .039, .024, 0xaaa58e, 3, 4);
    b.patch(sweep(.049), u - .029, -.029, u + .029, .011, 0x363a34, 3, 4);
    b.patch(sweep(.053), u - .012, -.027, u + .012, .021, 0xc4b695, 2, 4);
  }
  if (fine) {
    const ticket = sweep(.025);
    b.patch(ticket, .299, -.048, .425, .012, shade(dye, .46), 2);
    b.patch(sweep(.028), .305, -.042, .418, .006, style.accent, 2);
    for (let i = 0; i < 5; i++) {
      const u = .318 + i * .018;
      b.patch(sweep(.03), u, -.032, u + (i % 3 ? .007 : .012), -.003, 0x31302a);
    }
  }
}
