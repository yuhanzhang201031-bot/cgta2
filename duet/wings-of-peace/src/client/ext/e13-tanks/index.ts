/**
 * E13 — static exhibition trim in the hull's local +Y up, +Z forward frame.
 * Inputs are existing render anchors. No catalog, simulation or update hooks.
 */
import type * as T from 'three';
import { box, tr, type Part } from '../../render/kit';
import { Brushwork, dot, type Brush } from '../../render/studioBrush';
import { parcel, shade, type Trim, type Bundle } from './canvas';
import { Prints, paintSeed } from './prints';
export { patinaTreads } from './treads';

type Surface = {
  L: number; W: number; deck: number; trackW: number; nose: number;
  upper: number; skirtBot: number; rearDrop: number; skirt: string;
};
type Anchor = {tx: number; trackTop: number};
type Cut = 'square' | 'rake' | 'low' | 'wrap' | 'cloth';
type Finish = Trim & { cut: Cut; edge: number; stripe: number };

const trim = (salt: number, cut: Cut, edge: number, dye: number, binding: number,
    accent: number, stripe: number, a: Bundle, b: Bundle): Finish =>
  ({ salt, cut, edge, dye, binding, accent, stripe, parcels: [a, b] });

// Exhibition colours, not national or unit markings. The existing panel
// numerals and selectable skin stay visible under the translucent dirt pass.
const finishes = new Map<string, Finish>([
  ['m1a2',     trim(12, 'square', 0xb39c73, 0x918765, 0x564f38, 0xf0d29a, 0xba6932, 'pillow', 'round')],
  ['leo2a7',   trim(27, 'rake',   0x565a48, 0x797d62, 0x403e30, 0xe2dcb3, 0xa95929, 'round', 'folded')],
  ['strv122',  trim(22, 'rake',   0x515c4e, 0x59604c, 0x393e37, 0xdbc975, 0xb49944, 'folded', 'pillow')],
  ['chally2',  trim( 2, 'square', 0x756f57, 0x8a8163, 0x514a37, 0xd7c9a2, 0x9a462a, 'folded', 'round')],
  ['leclerc',  trim(48, 'square', 0x696b50, 0x766448, 0x32372b, 0xc8cdbd, 0x537575, 'pillow', 'folded')],
  ['ariete',   trim(41, 'rake',   0x666347, 0x706c50, 0x494637, 0xe7d09c, 0xb5673a, 'round', 'round')],
  ['t90m',     trim(90, 'cloth',  0x5e654a, 0x6e7151, 0x3b3a2a, 0xded9bc, 0x9f5c37, 'folded', 'pillow')],
  ['t80bvm',   trim(80, 'cloth',  0x596347, 0x817e62, 0x424131, 0xe6dcb2, 0x997e3d, 'round', 'pillow')],
  ['t72b3',    trim(72, 'cloth',  0x555b48, 0x6b614a, 0x3d3c31, 0xc3c3ad, 0x805444, 'pillow', 'round')],
  ['type99a',  trim(99, 'square', 0x686c4c, 0x6e704e, 0x3a3e30, 0xead9a7, 0xac6735, 'round', 'folded')],
  ['type96b',  trim(96, 'cloth',  0x60694e, 0x76745c, 0x463d2f, 0xd6cca2, 0x9c5436, 'round', 'round')],
  ['type10',   trim(10, 'low',    0x605c45, 0x74705c, 0x433e2f, 0xd8cc9f, 0xa46838, 'folded', 'folded')],
  ['type90',   trim( 7, 'low',    0x64674c, 0x615d49, 0x373c31, 0xdac89a, 0x9d6a41, 'pillow', 'folded')],
  ['k2',       trim(32, 'low',    0x545642, 0x857957, 0x3c3d33, 0xdcc697, 0x87663f, 'round', 'pillow')],
  ['merkava4', trim( 4, 'wrap',   0x8e7f62, 0x867656, 0x504a37, 0xe1d2ac, 0xc47a38, 'folded', 'round')],
]);

const soot = 0x24241e, pewter = 0x9e9885, grey = 0x514f45;
const pairs = [-1, 1];

function hems(g: Surface, gear: Anchor, f: Finish, side: number, b: Brushwork,
    coarse: Brushwork, prints: Prints) {
  const loose = g.skirt === 'rubber';
  const n = loose ? 8 : 6, run = g.L - (loose ? 1.1 : .55), span = run / n;
  const start = -run / 2 - (loose ? .1 : .12);
  const bot = g.skirtBot;
  const rake = f.cut === 'low' || f.cut === 'rake';
  const bevel = f.cut === 'wrap' ? .076 : rake ? .105 : .050;
  const down = (z: number) => Math.max(0, z - (g.L / 2 - g.upper)) / g.upper
      * (g.deck - Math.max(g.nose, bot + .25));
  const top = (z: number) => g.deck - .03 - down(z);
  const r = paintSeed(7247 * f.salt + 71 * side);
  for (let i = 0; i < n; i++) {
    const z = start + i * span;
    const h = (loose ? gear.trackTop + .06 : top(z + span)) - bot;
    const atZ = (u: number) => z + span * (side > 0 ? 1 - u : u);
    const local = (d: number, y: number, u: number) => dot(side * (g.W / 2 + d), y, atZ(u));
    const tile = (f.salt + i * 5 + (side === 1 ? 2 : 0)) % 6;
    if (loose) {
      // Follow the flared lower lip, including the stagger on every third panel.
      const flap = (d: number): Brush => (u, v) => local(.061 + d - .063 * v,
        bot + h * .692 * v - (i % 3 === 1 ? .031 : 0), .025 + .95 * u);
      prints.add((u, v) => flap(.006)(.018 + u * .965, .036 + .927 * v), tile, 1, 1, i % 2 === 0);
      b.patch(flap(.009), .025, .04, .977, .076, 0x75644e, 1, 1, 0x473d30);
      b.patch(flap(.009), .028, .083, .963, .094, 0x3f352c);
      for (const u of [.092, .871]) {
        b.patch(flap(.008), u, .765, u + .047, .969, 0x282925);
        b.patch(flap(.01), u + .014, .846, u + .033, .953, pewter);
      }
      if (i === 0 || i === n - 1)
        b.patch(flap(.012), .405, .73, .601, .795, f.stripe);
    } else if (i < n - 1) {
      const panel = (d: number): Brush => (u, v) => local(bevel + d,
        bot + .063 + (rake && i % 2 === 1 ? .043 : 0) + h * .69 * v, u);
      prints.add((u, v) => panel(.021)(.134 + .732 * u, .017 + .96 * v), tile, 1, 1, i % 2 === 0);
      b.patch(panel(.003), .135, .004, .866, .024, 0x534734, 1, 1, 0x877658);
      // Unequal lateral chips interrupt the bevel without replacing the livery.
      for (let j = 0; j < 9; j++) {
        const u = .14 + .684 * r(), v = .016 + r() * .094, size = .005 + .021 * r();
        b.tri(panel(.023)(u, v), panel(.023)(u + size, v + .004),
              panel(.023)(u + size * .43, v + .018 * r()), grey, 0xb09c77, pewter);
      }
    }
    if (loose && i === n - 1) continue;
    // Folded fabric binding along the shoulder, tapered at each corner.
    const height = loose ? .132 : .105;
    const limit = loose ? Math.min(1, (g.L / 2 - g.upper - z) / span) : 1;
    if (limit < .51) continue;
    const frame = (d: number): Brush => (u, v) => {
      const uf = .025 + (limit - .05) * u;
      const uu = side > 0 ? 1 - uf : uf;
      const level = top(atZ(uu)) + (loose ? -.02 : .016);
      return local(d, level + (v - 1) * height, uu);
    };
    for (const draw of [b, coarse]) {
      const high = frame(.034), low = frame(.027), inset = frame(-.073);
      draw.quad(inset(0, 1), inset(1, 1), high(1, 1), high(0, 1), shade(f.edge, .89), f.edge);
      draw.quad(high(0, 1), high(1, 1), low(.981, .13), low(.019, .13),
        shade(f.edge, 1.09), shade(f.edge, .78));
      draw.quad(low(.019, .13), low(.981, .13), inset(.981, .13), inset(.019, .13), soot);
      for (const u of [0, 1]) {
        const a = u === 0 ? .019 : .981;
        draw.quad(inset(u, 1), high(u, 1), low(a, .13), inset(a, .13), grey);
      }
      if (i === 0 || i === n - 1)
        draw.patch(frame(.039), .31, .33, .71, .72, f.stripe, 1, 1, shade(f.stripe, 1.35));
    }
    b.patch(frame(.037), .018, .869, .982, .938, shade(f.edge, 1.29));
    b.patch(frame(.037), .025, .144, .973, .221, soot);
    for (const startU of [.093, .828]) {
      const u = startU + r() * .022;
      b.patch(frame(.039), u, .245, u + .069, .891, soot);
      b.patch(frame(.042), u + .005, .365, u + .064, .88, grey, 1, 1, shade(f.edge, 1.34));
      b.patch(frame(.044), u + .016, .527, u + .05, .73, 0x2d3029);
      b.patch(frame(.047), u + .013, .317, u + .055, .404, pewter);
    }
    for (let j = 0; j < 7; j++) {
      const u = .06 + .85 * r();
      b.patch(frame(.042), u, .86, u + .01 + .026 * r(), .96, j % 2 ? pewter : grey);
    }
    if (i === 2) {
      const tag = frame(.04);
      b.patch(tag, .314, .284, .649, .786, soot);
      for (let j = 0; j < 9; j++) {
        const x = .329 + .032 * j;
        b.patch(frame(.043), x, .427, x + (j % 3 ? .016 : .026), .63, f.accent);
      }
    }
  }
}

/** Mount the pre-existing blue decorative discs in a painted surround.
 * The rear of the fascia meets the shell even where the v0 apron floats.
 */
function fascia(g: Surface, gear: Anchor, side: number, f: Finish, b: Brushwork,
    coarse: Brushwork, prints: Prints) {
  const slope = (g.deck - g.nose) / g.upper;
  const y = gear.trackTop + .04;
  const setback = .25 + Math.max(0, y - g.nose) / slope;
  const lip = g.L * .5;
  const loose = g.skirt === 'rubber';
  const px = side * (g.W / 2 - (loose ? .33 : .38));
  const py = y + .12;
  const pz = lip - setback;
  const bezel = (a: number, radius: number, depth: number) =>
    dot(px + Math.cos(a) * radius, py + Math.sin(a) * radius, pz + depth);
  const ring = (r: number, z: number, r1: number, z1: number, a: number, c: number) => {
    for (let j = 0; j < 16; j++) {
      const lo = Math.PI * j / 8, hi = Math.PI * (j + 1) / 8;
      b.quad(bezel(lo, r, z), bezel(hi, r, z),
        bezel(hi, r1, z1), bezel(lo, r1, z1), a, c);
    }
  };
  ring(.108, -.105, .105, .016, shade(f.edge, .6), f.edge);
  ring(.105, .016, .094, .048, f.edge, shade(f.edge, 1.22));
  ring(.094, .048, .079, .054, shade(f.edge, .88), soot);
  ring(.079, .054, .069, .049, pewter, grey);
  ring(.069, .049, .065, .035, soot, 0x515554);
  const glint: Brush = (u, v) => dot(px + .084 * (u - .5), py + .012 + .022 * v, pz + .0415);
  b.patch(glint, .12, 0, .43, .54, 0x7293a2, 1, 1, 0xc0cad0);
  b.patch(glint, .48, .12, .86, .43, 0x557887);
  const frontZ = lip + (loose ? .119 : -.012);
  const rearZ = pz - .177;
  const h = (z: number) => Math.max(y + .041, g.nose + (lip - z) * slope + .036);
  const skirt = (u: number, v: number) => {
    const z = frontZ + (rearZ - frontZ) * v;
    const w = (g.trackW + (loose ? .093 : .054)) * (.908 + Math.min(1, v * 6) * .092);
    const height = h(z) - Math.max(0, 1 - v * 5) * (loose ? .082 : .015);
    return dot(side * gear.tx + w * (u - .5), height, z);
  };
  const at = (d: number): Brush => (u, v) => {
    const p = skirt(u, v); p.y += d; return p;
  };
  for (const brush of [b, coarse]) {
    const divisions = brush === b ? 8 : 4;
    brush.patch(skirt, 0, 0, 1, 1, shade(f.edge, .86), 1, divisions, f.edge);
    for (const u of [0, 1]) {
      for (let j = 0; j < divisions; j++) {
        const a = j / divisions, d = (j + 1) / divisions;
        brush.quad(skirt(u, a), skirt(u, d), at(-.057)(u, d),
          at(-.057)(u, a), f.edge, shade(f.edge, .52));
      }
    }
    brush.quad(skirt(0, 0), skirt(1, 0), at(-.067)(1, 0), at(-.067)(0, 0), f.edge, grey);
    brush.quad(skirt(0, 1), skirt(1, 1), at(-.063)(1, 1), at(-.063)(0, 1), f.edge, grey);
  }
  for (const u of [.036, .933]) {
    b.patch(at(.004), u, .03, u + .024, .943, shade(f.edge, 1.33), 1, 8);
    b.patch(at(.005), u, .075, u + .024, .254, f.stripe, 1, 4);
  }
  const fraction = (frontZ - pz) / (frontZ - rearZ);
  for (const v of [.17, .23, .29]) {
    if (v + .06 < fraction)
      b.patch(at(.004), .136, v, .864, v + .027, shade(f.edge, .55));
  }
  prints.add((u, v) => at(.008)(u, v * .69), (f.salt + side + 2) % 6, 1, 8);
}

function valance(g: Surface, f: Finish, b: Brushwork, coarse: Brushwork, prints: Prints) {
  const width = g.W - 2 * (g.trackW + .14);
  const at = (d: number): Brush => (u, v) =>
    dot(width * (u - .5), g.nose + .03 + .096 * v + d,
      g.L * .5 - .105 * v + d);
  for (const brush of [b, coarse]) {
    brush.patch(at(.013), .005, 0, .995, .38, shade(f.edge, .45), 1, 1, f.edge);
    brush.patch(at(.014), .005, .38, .995, .60, shade(f.edge, 1.14));
    brush.patch(at(.01), .005, .61, .995, .96, f.edge, 1, 1, shade(f.edge, .81));
    const lo = at(-.071), hi = at(.01);
    for (const v of [0, .96]) brush.quad(lo(.005, v), lo(.995, v), hi(.995, v), hi(.005, v), shade(f.edge, .58));
    for (const u of [.005, .995]) brush.quad(lo(u, 0), hi(u, 0), hi(u, .96), lo(u, .96), grey);
  }
  for (let j = 0; j < 8; j++) {
    const u = .05 + j * .124;
    b.patch(at(.019), u, .11, u + .025, .84, grey, 1, 1, pewter);
    b.patch(at(.022), u + .004, .24, u + .021, .49, soot);
  }
  for (const side of pairs) {
    const slope = (g.deck - g.nose) / g.upper;
    if (f.cut === 'wrap') {
      // Seat the v0 raised black strips against the slanted deck.
      const bridge: Brush = (u, v) => {
        const dz = g.upper * .45 + .11 * 5 * v;
        return dot(side * (g.W / 2 - .58 + (u - .5) * .649),
          g.nose + (g.deck - g.nose) * .55 + .175 * v - .024,
          g.L / 2 - dz);
      };
      const footing: Brush = (u, v) => {
        const p = bridge(u, v);
        p.y = g.nose + slope * (g.L / 2 - p.z) - .014;
        return p;
      };
      for (const brush of [b, coarse]) {
        brush.patch(bridge, 0, -.095, 1, 1.095, shade(f.edge, .73), 1, 1, f.edge);
        for (const edge of [0, 1]) {
          brush.quad(bridge(edge, -.095), bridge(edge, 1.095),
            footing(edge, 1.095), footing(edge, -.095), shade(f.edge, .65));
        }
        for (const v of [-.095, 1.095])
          brush.quad(bridge(0, v), bridge(1, v), footing(1, v), footing(0, v), shade(f.edge, .57));
      }
    }
    const face = (d: number): Brush => (u, v) => {
      const dz = (.14 + .63 * v) * g.upper;
      return dot(side * width * (f.cut === 'wrap' ? .197 + .119 * u : .29 + .178 * u), g.nose + dz * slope + d, g.L / 2 - dz);
    };
    b.patch(face(.035), .03, .061, .97, .959, shade(f.edge, .62));
    b.patch(face(.037), .07, .076, .93, .95, shade(f.edge, .95));
    const n = f.cut === 'low' ? 5 : f.cut === 'cloth' ? 9 : 7;
    for (let j = 0; j < n; j++) {
      const v = .12 + j * .81 / n;
      b.patch(face(.04), .12, v, .881, v + .034, shade(f.edge, .4));
      b.patch(face(.043), .12, v + .034, .881, v + .046, shade(f.edge, 1.3));
    }
    prints.add((u, v) => face(.048)(.05 + u * .9, .063 + v * .897), (f.salt + side + 1) % 6);
  }
}

function luggage(g: Surface, f: Finish, side: number, b: Brushwork, coarse: Brushwork,
    prints: Prints, near: Part, far: Part, paint: T.Material) {
  const rear = -g.L / 2, length = 1.14 + (f.salt % 4) * .049;
  const width = g.W * .177, x = side * g.W * .405, z = rear + length * .5 + .054;
  const y = g.deck + .058;
  for (const [part, brush] of [[near, b], [far, coarse]] as const) {
    const fill = g.rearDrop + .093;
    part.add(paint, tr(box(width, fill, length), x, y - fill / 2, z), 0xd1cfc8);
    // Bridge the dark v0 walkway down to the sloping rear deck.
    if (f.cut !== 'wrap') {
      const inner = .122, outer = g.W * .312;
      part.add(paint, tr(box(outer - inner, fill, .659),
        side * (outer + inner) / 2, g.deck + .057 - fill / 2, rear + .442), 0xa39f92);
    }
    const face = (d: number): Brush => (u, v) =>
      dot(x + (u - .5) * width, y - fill * (1 - v), rear + .054 - d);
    brush.patch(face(.006), .028, .126, .972, .924, shade(f.edge, .71), 1, 1, f.edge);
    brush.patch(face(.009), .044, .77, .956, .86, soot);
    for (const u of [.107, .823])
      brush.patch(face(.013), u, .28, u + .07, .818, grey, 1, 1, pewter);
    if (part === near) {
      brush.patch(face(.015), .273, .32, .744, .681, 0x302c22);
      for (let j = 0; j < 3; j++) {
        const u = .29 + .147 * j;
        brush.patch(face(.018), u, .372, u + .133, .62, j === 1 ? f.accent : f.stripe);
      }
      const mat: Brush = (u, v) => dot(x + width * (u - .5), y + .003, z + length * (v - .5));
      brush.patch(mat, .013, .013, .987, .987, 0x37382c);
    }
    parcel(brush, prints, part === near, f, side, x, y - .021, z, width * .857, length * .93);
  }
}

function apron(g: Surface, gear: Anchor, f: Finish, side: number,
    b: Brushwork, coarse: Brushwork, prints: Prints) {
  const loose = g.skirt === 'rubber';
  const y = gear.trackTop + (loose ? -.026 : .033);
  const z = g.L / 2 + (loose ? .14 : .008);
  const face = (d: number): Brush => (u, v) =>
    dot(side * gear.tx + (u - .5) * g.trackW * .986,
      y - (1 - v) * (loose ? .274 : .21) + .018 * (2 * u - 1) ** 2,
      z + .088 * (1 - v) + .032 * Math.sin(Math.PI * u) + d);
  for (const brush of [b, coarse]) {
    const out = face(.022), back = face(-.073);
    const n = brush === b ? 8 : 4;
    brush.patch(out, .017, .023, .983, .769, 0x675845, n, 1, 0x30322e);
    brush.patch(face(.025), .017, .769, .983, .831, 0x26251d, n);
    brush.patch(face(.029), .009, .831, .991, .979, f.edge, n, 1, shade(f.edge, 1.25));
    for (let i = 0; i < n; i++) {
      const a = i / n, e = (i + 1) / n;
      brush.quad(out(a, .97), out(e, .97), back(e, 1), back(a, 1), f.edge);
    }
    for (const u of [.017, .983]) {
      brush.quad(out(u, .023), out(u, .98), back(u, 1), face(.002)(u, .035), 0x484638);
    }
  }
  for (let i = 0; i < 4; i++) {
    const u = .068 + i * .265;
    b.patch(face(.032), u, .75, u + .064, .956, grey, 1, 1, pewter);
    b.patch(face(.035), u + .019, .819, u + .044, .883, 0x38382d);
  }
  b.patch(face(.029), .075, .57, .316, .648, f.stripe, 2);
  b.patch(face(.03), .333, .57, .442, .648, f.accent);
  prints.add((u, v) => face(.037)(.02 + u * .96, .04 + v * .69),
    (f.salt + 2 * side + 6) % 6, 8, 1);
}

function coachwork(g: Surface, f: Finish, b: Brushwork, coarse: Brushwork, prints: Prints) {
  // Short painted sweeps along the two shoulders. Leave the centre open.
  const bend = g.L / 2 - g.upper;
  const slope = (g.deck - g.nose) / g.upper;
  const end = Math.min(.95, g.upper * .43);
  for (const side of pairs) {
    const along = (d: number): Brush => (u, v) =>
      dot(side * (g.W * .5 - .165 - v * .318),
        g.deck + d - end * u * slope, bend + end * u);
    if (f.cut !== 'wrap') {
      for (const brush of [b, coarse]) {
        brush.patch(along(.046), .026, .02, .826, .089, shade(f.edge, .52));
        brush.patch(along(.047), .054, .105, .752, .154, f.accent);
        brush.patch(along(.048), .763, .098, .881, .157, f.stripe);
      }
      for (let j = 0; j < 6; j++)
        b.patch(along(.049), .09 + j * .09, .202, .141 + j * .09, .254, shade(f.edge, .66));
    }
  }
  {
    const plaque: Brush = (u, v) => {
      const dz = g.upper * .43 + (.5 - v) * .305;
      return dot((u - .5) * .61, g.deck + .044 - dz * slope, bend + dz);
    };
    prints.add(plaque, 6);
  }
}

export function dressHull(id: string, g: Surface, gear: Anchor, near: Part, far: Part,
    paint: T.Material, nearNode: T.Group) {
  const f = finishes.get(id);
  if (!f) return;
  const b = new Brushwork(), coarse = new Brushwork(), prints = new Prints();
  for (const side of pairs) {
    hems(g, gear, f, side, b, coarse, prints);
    apron(g, gear, f, side, b, coarse, prints);
    fascia(g, gear, side, f, b, coarse, prints);
    luggage(g, f, side, b, coarse, prints, near, far, paint);
  }
  coachwork(g, f, b, coarse, prints);
  valance(g, f, b, coarse, prints);
  b.bake(near);
  coarse.bake(far);
  prints.attach(nearNode);
}
