import * as T from 'three';
import { Paint, type Point, type Surface, styleFor } from './paint';

interface Wall {
  x: number;
  z0: number;
  z1: number;
  w: number;
  base: number;
  top: number;
  cf: number;
  cb: number;
  lean: number;
}

type Face = (u: number, v: number, depth: number) => Point;
const panes = new T.MeshStandardMaterial({
  vertexColors: true, roughness: .22, metalness: .14, envMapIntensity: .86,
});

/** Runs only on walls already nominated for windows by the host. Return false
 * to retain the old brush for unknown ids, very short walls or invalid spans. */
export function fitGlazing(c: Surface, wall: Wall, y: number, ph: number, corners: boolean) {
  const style = styleFor(c.def.id);
  if (!style) return false;
  const { x, w, z0, z1, base, top, lean, cf, cb } = wall;
  const inset = (y - base) * lean;
  const width = w / 2 - inset, front = z1 - inset;
  const h = Math.min(ph, 1.48 * (top - y), 1.48 * (y - base));
  const span = width - cf, back = z0 + inset + cb;
  if (!(h > .23 && span > .35 && front - cf > back)) return false;
  const { edge, pane, frost, bevel } = style;
  const glass = new Paint(), metal = new Paint();
  const trim = new Paint(), broad = new Paint();

  function row(at: Face, length: number, cells: number, side = false) {
    const pitch = length / cells;
    const a = length / 2 - .012;
    const panel = (brush: Paint, u: number, v: number, r: number, t: number,
                   d: number, low: number, high = low) =>
      brush.quad(at(u, v, d), at(r, v, d), at(r, t, d), at(u, t, d), low, high);

    // In the reduced form a shadow and one smooth, dark ribbon read as glazing.
    panel(broad, -a, -.49*h, a, .49*h, .068, pane, 0x112939);
    panel(broad, -a, .50*h, a, .62*h, .084, 0xbac7cd);
    panel(trim, -a, -.52*h, a, .52*h, .024, 0x737e87, 0x536372);
    // A cantilevered upper lip and sill retain the silhouette between detail cuts.
    for (const sign of [-1, 1]) {
      const v = sign * h * .52;
      const reach = sign > 0 ? (side ? .21 : .28) : .143;
      const p = at(-a, v, .006), q = at(a, v, .006);
      const r = at(a, v + .024, reach), s = at(-a, v + .024, reach);
      trim.quad(p, q, r, s, 0x3d4a56, 0x70808c);
      const b = v + .086;
      trim.quad(s, r, at(a, b, reach), at(-a, b, reach), 0x788892, 0xe3ecec);
      trim.quad(at(-a, b, reach), at(a, b, reach), at(a, b, .006), at(-a, b, .006),
        0xbac8ce, 0x8c9da5);
    }
    // Pressed trim folds around the lower glass belt. Constrain the apron to
    // the nominated wall even when a short upper room is perched on another.
    const low = Math.max(base - y + .09, -h * 1.26);
    const high = -.55*h;
    if (high - low > .22) {
      const h0 = low + .074, h1 = high - .093;
      panel(trim, -a, low, a, high, .019, 0x7e929c, 0x4d626e);
      panel(trim, -a, low, a, h0, .027, 0x657885, 0xbdc7cb);
      for (let j=0; j<cells; j+=2) {
        const l = -a + .022 + j * pitch;
        const r = Math.min(a-.022, l + 2*pitch-.07);
        if (r-l < .22) continue;
        metal.quad(at(l,h0,.023),at(r,h0,.023),at(r-.057,h1,.065),at(l+.057,h1,.065),
          j%4 ? 0x8e9ea6 : 0x93a3ab, 0x657882);
        metal.quad(at(l+.057,h1,.065),at(r-.057,h1,.065),at(r-.1,h1+.039,.026),
          at(l+.1,h1+.039,.026),0xa6b6ba);
        if (j===0 || j+2>=cells)
          panel(metal,l+.095,h0+.014,l+.19,h0+.072,.058,edge);
      }
    }
    for (let k = 0; k < cells; k++) {
      const mid = -length / 2 + (k + .5) * pitch;
      const half = Math.min(.45 * pitch, pitch/2 - .048);
      const x0 = mid - half, x1 = mid + half, bottom = -.42*h, cap = .44*h;
      // Independent four-corner shading per pane keeps the glint legible with no environment map.
      const glint = ((k + (side ? 1 : 0)) % 4 === 1) ? 0x7396a8 : 0x587f91;
      panel(glass, x0, bottom, x1, -.12*h, .054, 0x172d3b, pane);
      panel(glass, x0, -.12*h, x1, .16*h, .054, pane, glint);
      panel(glass, x0, .16*h, x1, cap, .054, glint, 0x102938);
      panel(glass, x0, bottom, x1, bottom + .035, .059, frost, 0x477083);
      if (k % 3 !== 0) {
        glass.quad(at(x0+.025, .095*h, .060), at(x1-.025, .20*h, .060),
          at(x1-.025, .26*h, .060), at(x0+.025, .17*h, .060), glint, frost);
      }

      // Each corner steps from the pressed rim through a shadowed seal to the glass.
      const ring = (pad: number, lift: number) => {
        const l = x0 - pad, r = x1 + pad, b = bottom - pad, t = cap + pad;
        const d = Math.min(half * .38, h * bevel + pad * .18);
        return [at(l+d,b,lift), at(r-d,b,lift), at(r,b+d,lift), at(r,t-d,lift),
          at(r-d,t,lift), at(l+d,t,lift), at(l,t-d,lift), at(l,b+d,lift)];
      };
      const outer = ring(.038,.039), ridge = ring(.01,.113), seat = ring(-.025,.062);
      for (let i = 0; i < 8; i++) {
        const j = (i + 1) % 8;
        const lower = i === 7 || i <= 1;
        metal.quad(outer[i],outer[j],ridge[j],ridge[i],
          lower ? 0x54616a : 0x89969f, lower ? 0x82909a : 0xd1dadd);
        metal.quad(ridge[i],ridge[j],seat[j],seat[i], 0x26313a, lower ? 0x495e68 : 0x141f29);
      }
      if (cells > 2 && (k === 0 || k === cells - 1))
        panel(metal, mid-.11, .562*h, mid+.11, .562*h+.038, side ? .217 : .287, edge);
    }
  }

  // Local horizontal always runs left-to-right when viewed from outside.
  const n = Math.max(1, Math.floor((span * 2) / 1.1));
  row((u,v,d) => [x+u, y+v, front-v*lean+d], 2*span - .09, n);
  for (const s of [-1,1]) {
    if (corners && cf > .9) {
      row((u,v,d) => {
        const along = s * u * Math.SQRT1_2;
        const shift = d * Math.SQRT1_2 - v*lean;
        return [x+s*(width-cf/2+along+shift), y+v, front-cf/2-along+shift];
      }, cf * Math.SQRT2 - .09, Math.max(1, Math.floor(cf * Math.SQRT2 / 1.1)));
    }
    const len = front - cf - back - 1.08;
    const count = Math.min(10, Math.floor(len / 1.24));
    if (count >= 2)
      row((u,v,d) => [x+s*(width-v*lean+d), y+v, (front-cf+back)/2-s*u], len, count, true);
  }
  glass.add(c.p, panes, new Paint());
  trim.add(c.p, undefined, broad);
  metal.add(c.dp);
  return true;
}
