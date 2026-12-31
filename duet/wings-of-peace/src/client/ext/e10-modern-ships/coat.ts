import type * as T from 'three';
import { Paint, styleFor, type Surface, type Point } from './paint';

/** Make a shallow salt fade in existing opaque vertex colours only. Sample by
 * local coordinates so a different tessellation still gets the same gradient. */
function wash(g: T.BufferGeometry, c: Surface, sweep: number) {
  const { position: p, color: rgb } = g.attributes;
  if (!p || !rgb || rgb.itemSize < 3 || p.count !== rgb.count) return;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    if (y <= .36) continue;
    const z = p.getZ(i), f = Math.min(1, y / Math.max(c.dy(z), .1));
    const tone = 1 - (1-f)**2 * .25 - .055 * f**9;
    const fade = .031 * Math.sin(z / c.L * 41 + sweep * 19 + .3 * f);
    const v = tone + fade;
    rgb.setXYZ(i, Math.min(1, rgb.getX(i) * (v-.065*(1-f))),
      Math.min(1, rgb.getY(i) * v), Math.min(1, rgb.getZ(i) * (v+.055)));
  }
  rgb.needsUpdate = true;
}

/** Add after v0 samples the outer surface and before Part builds its batches. */
export function coatShell(c: Surface, full: T.BufferGeometry, reduced: T.BufferGeometry, bowStart: number, endZ: number) {
  const style = styleFor(c.def.id);
  if (!style || !(c.L > 0 && c.B > 0)) return;
  const { edge, cuts, sweep } = style;
  wash(full, c, sweep);
  if (reduced !== full) wash(reduced, c, sweep);
  const outline = new Paint(), far = new Paint(), relief = new Paint();
  const { dy, hb, L, B } = c;
  const lip = Math.min(.22, B * .011);
  for (const s of [-1,1]) {
    // Positive offset stands outboard, height is relative to the drawn deck.
    const rim = (u: number, offset: number, h: number): Point => {
      const z = u * L, y = dy(z);
      const half = hb(z, y);
      const scale = offset < 0 ? Math.min(1, half / 1.55) : 1;
      return [s * (half + offset * scale), y + h, z];
    };
    const flank = (u: number, level: number, lift: number): Point => {
      const z = u * L, y = Math.max(.44, dy(z) * level);
      return [s * (hb(z, y) + lift), y, z];
    };
    const band = (b: Paint, a: number, w: number, r: number, y: number,
                  t: number, h: number, lo: number, hi = lo) => {
      // The finish material is double sided. Reverse the run to keep the normals
      // alike on both sides and to let the specular lobe follow the bend.
      if (s > 0) [a,w] = [w,a];
      b.quad(rim(a,r,y), rim(w,r,y), rim(w,t,h), rim(a,t,h), lo, hi);
    };
    // Close the exposed lip over the v0 bow wall. End before the two sides meet.
    // The endpoints and base heights come from its existing visual builder.
    const bowEnd = Math.min(.487 * L, endZ - 1.4);
    if (Number.isFinite(bowStart) && bowEnd > bowStart + .5 && bowStart < L*.5) {
      const crown = (z: number, offset: number, lift: number) => {
        const rise = .25 * Math.max(0,(z-bowStart)/(L*.5-bowStart));
        return rim(z/L, offset, 1+rise+lift);
      };
      for (let i=0; i<24; i++) {
        const z0 = bowStart + (bowEnd-bowStart)*i/24;
        const z1 = bowStart + (bowEnd-bowStart)*(i+1)/24;
        const strip = (r:number,a:number,t:number,b:number,ink:number,light=ink) =>
          relief.quad(crown(z0,r,a),crown(z1,r,a),crown(z1,t,b),crown(z0,t,b),ink,light);
        strip(.076,-.20,.091,-.065,0x43535d,0x263542);
        strip(.091,-.065,.121,.044,0x788993,0xb7c4c7);
        strip(.121,.044,-.103,.044,0xc6d1cf,0xa0aeb5);
        strip(-.103,.044,-.076,-.08,0x556772);
        if (i===2 || i===3 || i===18) strip(.126,-.041,.136,.023,edge);
      }
    }
    for (const simple of [false,true]) {
      const n = simple ? 32 : 94, brush = simple ? far : outline;
      for (let i=0; i<n; i++) {
        const a = -.477 + .925*i/n, b = -.477 + .925*(i+1)/n;
        // Curled cap with a dark return. The same silhouette survives the cut.
        band(brush,a,b, .01,-.105, lip,.023, 0x354650,0x708087);
        band(brush,a,b, lip,.023, lip*.70,.144, 0x718691,0xcad7db);
        band(brush,a,b, lip*.70,.144, -.15,.144, 0xc7d4d8,0x9caeb7);
        if (!simple) {
          band(brush,a,b, -.15,.144, -.21,.025, 0x5a6c76,0x36434d);
          // A thin graphite walk border and pale return. No deck equipment.
          band(relief,a,b,-.20,.037,-.49,.037,0x28353b,0x4c595e);
          band(relief,a,b,-.49,.039,-.59,.039,0xbdc7c5);
          band(relief,a,b,-.59,.033,-1.26,.033,i%2 ? 0x44585f : 0x475c65,0x4e616a);
          band(relief,a,b,-1.26,.035,-1.35,.035,0x364a55);
          if (i%8 === 1 || i%8 === 2) band(relief,a,b,-1.07,.047,-1.151,.047,0xb0babb);
          if (i%4 === 2) {
            band(relief,a,b-.27*(b-a),-.247,.052,-.345,.052,edge);
            band(relief,a,a+.048*(b-a),-.19,.055,-1.35,.055,0x303f47);
          }
          if (i%3 === 0) {
            band(relief,a,a+.055*(b-a),lip+.009,.024,lip*.70+.009,.147,0x47565d);
            band(relief,a,a+.055*(b-a),lip*.70,.150,-.15,.150,0x87979e);
          }
        }
      }

      // A low, split-colour brushstroke, clear of the v0 bow numbers.
      // Both edges are sampled individually to follow the flare of the mesh.
      const count = simple ? 18 : 52;
      for (let i=0; i<count; i++) {
        const p = i/count, q = (i+1)/count;
        const u = (t:number) => -.481 + .902*t;
        const base = (t:number) => .103 + .039*(1-t)**2 + .044*t**4;
        const top = (t:number) => base(t) + .003 + .074 * Math.sin(t*Math.PI) + .074 * Math.sin(t*Math.PI)**2;
        const f = (t:number, upper:boolean) => flank(u(t),upper ? top(t) : base(t), simple ? .102 : .064);
        brush.quad(f(p,false),f(q,false),f(q,true),f(p,true),0x273e50,0x526676);
        if (!simple)
          relief.quad(f(p,true),f(q,true),flank(u(q),top(q)+.016,.066),
            flank(u(p),top(p)+.016,.066),0xadc0c2);
      }
      // The angular motif is a folded paper feather. No lights or moving parts.
      for (let j=0; j<cuts; j++) {
        const u = -.373 + j*.014, t = (cuts-j)/cuts;
        const r = .104 + sweep * (.28 + .72*t);
        const point = (du:number,v:number) => flank(u+du,v,simple ? .183 : .132);
        const end = -.013 - sweep*.054*t;
        brush.quad(point(0,.132),point(.008,.132),point(end+.006,r+.142),point(end,r+.154),
          j === 0 ? edge : 0x475f6e, j === 0 ? edge : 0x67808a);
        if (!simple)
          relief.quad(point(end,r+.154),point(end+.006,r+.142),point(end+.002,r+.174),
            point(end-.003,r+.181),0xcbd6d5,0x859ca5);
      }
    }
  }
  outline.add(c.p, undefined, far);
  relief.add(c.dp);
}
