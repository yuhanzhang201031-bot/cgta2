/** A2-001. Exterior art on the existing M17 F-22. All points are in model space. */
import * as T from 'three';
import { pfPoint, ringPoint, sampleStation, type Planform } from './airkit';
import { M, MAT, Part } from './kit';
import type { Ctx } from './models_air';
import { Brushwork, dot, finish, type Brush } from './studioBrush';

const { clamp, smoothstep, lerp } = T.MathUtils;
const ink = 0x354453, rim = 0x93a5b3, graphite = 0x24313f;

// Tint the original skin in its neutral pose. Shared edges sample the same colour,
// including the separate flap meshes. The game's surface detail stays on top.
function paintShell(c: Ctx) {
  // M17's second, slightly larger nose intersects the independently sampled hull.
  // Keep the continuous underlying hull and paint its tip directly at both LODs.
  const overlay = c.near.children.find(o => o instanceof T.Mesh && o.material === MAT.radome());
  if (overlay) overlay.visible = false;
  const point = new T.Vector3();
  c.root.updateMatrixWorld(true);
  for (const group of [c.near, c.far]) group.traverse(o => {
    if (!(o instanceof T.Mesh) || o.material !== c.paint) return;
    const {position, color} = o.geometry.attributes;
    if (!color) return;
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i).applyMatrix4(o.matrixWorld);
      const x = Math.abs(point.x), f = (c.zN - point.z) / c.Lb;
      const nose = 1 - smoothstep(f, .068, .082);
      const top = smoothstep(point.y, -.34, .12);
      const shoulder = Math.abs(x - .86 - .35 * Math.sin(f * 11));
      const spine = (1 - smoothstep(shoulder, .28, .88)) * smoothstep(f, .26, .5);
      const sweep = Math.abs(point.z + .61 * x - .84);
      const wing = smoothstep(x, 1.7, 2.7) * (1 - smoothstep(sweep, .66, 1.6));
      const shade = top * Math.max(spine, wing);
      const light = lerp(1.06, .65, shade) + .38 * nose;
      color.setXYZ(i, color.getX(i) * (light - .075 * top),
        color.getY(i) * (light + .015), color.getZ(i) * (light + .1 * top - .08 * nose));
    }
  });
}

// A continuous lip masks the coarse cut edge when the canopy lifts. The outer
// strip stays on the hull. The coloured glass and edge stripe travel on the lid.
function canopy(c: Ctx, fixed: Brushwork) {
  const hinge = c.near.getObjectByName('canopy')?.children.find(o => o.userData.role === 'canopyHinge');
  const glass = hinge?.children.find(o => o instanceof T.Mesh && o.material.transparent);
  if (!hinge || !(glass instanceof T.Mesh)) return;
  const cs = c.s.canopy;
  const skin: Brush = (u, x) => {
    const f = lerp(cs.zf0, cs.zf1, u) / c.L;
    const st = sampleStation(c.s.body, f);
    const a = Math.acos(Math.pow(clamp(Math.abs(x) / st.w, 0, 1), (st.n ?? 2.2) / 2));
    const q = ringPoint(st, a);
    return dot(x, q.y + .016, c.zN - c.Lb * f);
  };
  for (const side of [-1, 1]) {
    const edge: Brush = (u, v) => {
      const taper = smoothstep(u, .12, .295) * (1 - smoothstep(u, .69, .93));
      const inside = .325 * taper;
      const outside = .45 + .17 * Math.sin(Math.PI * u);
      return skin(u, side * lerp(inside, outside, v));
    };
    fixed.patch(edge, .12, 0, .944, .21, graphite, 26, 1, ink);
    fixed.patch(edge, .12, .21, .944, .3, rim, 26);
    fixed.patch(edge, .12, .3, .944, 1, 0x596978, 26, 4, 0x74818c);
  }
  const {position, color} = glass.geometry.attributes;
  const z0 = c.zN - cs.zf0 * c.k;
  for (let i = 0; i < position.count; i++) {
    const u = (z0 - position.getZ(i) - hinge.position.z) / ((cs.zf1 - cs.zf0) * c.k);
    const x = Math.abs(position.getX(i)) / cs.w;
    const y = clamp((position.getY(i) + hinge.position.y - .41) / cs.h, 0, 1);
    const sky = Math.exp(-65 * (x - .49 + .19 * u) ** 2 - 8 * (u - .42) ** 2);
    const amber = (.16 + .66 * y) * (.6 + .4 * Math.sin(Math.PI * u));
    color.setXYZ(i, amber + .52 * sky, amber * .72 + .63 * sky, amber * .38 + .72 * sky + .055);
  }
  glass.material = M('f22-exterior-canopy', () => {
    const film = glass.material.clone() as T.MeshPhysicalMaterial;
    film.color.setHex(0xe4d9c3);
    film.roughness = .145;
    film.opacity = .79;
    film.side = T.DoubleSide;
    film.forceSinglePass = true;
    return film;
  });

  // The existing opaque distance proxy shares the lid's footprint. Restrict
  // the tint to that isolated brush mesh before M17 batches its static paint.
  const z1 = c.zN - cs.zf1 * c.k;
  for (const mesh of c.far.children) {
    if (!(mesh instanceof T.Mesh) || mesh.material !== finish()) continue;
    mesh.geometry.computeBoundingBox();
    const box = mesh.geometry.boundingBox!;
    if (Math.abs(box.max.z - z0) > .01 || Math.abs(box.min.z - z1) > .01 ||
        box.min.y < 0 || box.max.x > cs.w + .01) continue;
    const p = mesh.geometry.attributes.position, tone = mesh.geometry.attributes.color;
    const base = new T.Color(0x3d3938), glint = new T.Color(0xbc9f76), tint = new T.Color();
    for (let i = 0; i < p.count; i++) {
      tint.lerpColors(base, glint, smoothstep(p.getY(i), .44, 1.04));
      tone.setXYZ(i, tint.r, tint.g, tint.b);
    }
  }
}

// Only hairline accents need their own middle-distance cutoff. Original
// moving geometry and the game's near/far visibility remain authoritative.
function detail(parent: T.Object3D, art: Brushwork) {
  if (!art.p.length) return;
  const fine = new T.Mesh(art.geometry(), finish());
  const middle = new T.Group();
  middle.visible = false;
  const lod = new T.LOD();
  lod.name = 'f22-edge-detail';
  lod.addLevel(fine, 0);
  lod.addLevel(middle, 76, .1);
  parent.add(lod);
}

// Trace only the clipped outer paint on each existing wheel door. Work in the
// leaf's own coordinates so the seam stays attached throughout the display pose.
function wheelDoor(leaf: T.Object3D, paint: T.Material) {
  const trim = new Brushwork();
  for (const mesh of leaf.children) {
    if (!(mesh instanceof T.Mesh) || mesh.material !== paint) continue;
    const g = mesh.geometry;
    g.computeBoundingBox();
    const {min, max} = g.boundingBox!;
    const p = g.attributes.position;
    const vertex = (i: number) => new T.Vector3().fromBufferAttribute(p, g.index ? g.index.getX(i) : i);
    for (let i = 0; i < (g.index?.count ?? p.count); i += 3) {
      const tri = [vertex(i), vertex(i + 1), vertex(i + 2)];
      for (let j = 0; j < 3; j++) {
        const a = tri[j], b = tri[(j + 1) % 3];
        for (const axis of ['x', 'z'] as const) {
          if (Math.abs(a[axis] - b[axis]) > .00001) continue;
          const lower = Math.abs(a[axis] - min[axis]) < .00001;
          if (!lower && Math.abs(a[axis] - max[axis]) > .00001) continue;
          const offset = dot(0, 0, 0);
          offset[axis] = lower ? .014 : -.014;
          const start = a.clone(), end = b.clone();
          start.y -= .013;
          end.y -= .013;
          trim.quad(start, end, end.clone().add(offset), start.clone().add(offset), 0x263343, 0x647889);
        }
      }
    }
  }
  detail(leaf, trim);
}

function wings(c: Ctx, wing: Planform, near: Brushwork, far: Brushwork) {
  const moving = new Map<string, T.Object3D>();
  c.near.traverse(o => {
    if (o.userData.role?.startsWith('cs:')) moving.set(o.userData.role, o);
  });
  for (const side of [-1, 1]) {
    const face: Brush = (u, v) => {
      const q = pfPoint(wing, u, v, 1);
      q.x *= side;
      q.y += .017;
      return q;
    };
    // An angular border to the factory grey, ending before the moving panels.
    near.edge(face, [[.2,.18],[.43,.18],[.49,.24],[.57,.24],[.64,.17],[.82,.17]],
      .012, 0x8496a7, 3);
    near.patch(face, .214, .701, .935, .721, 0x7e91a1, 9);
    near.patch(face, .214, .724, .935, .734, ink, 9);
    for (const u of [.28, .31, .34]) near.patch(face, u, .739, u + .016, .751, 0xbcc2bf);
    far.patch((u, v) => {
      const q = face(u, v);
      q.y += .013;
      return q;
    }, .16, .936, .942, .988, 0x8599a9, 3);
    const spec = c.s.wings[0];
    for (const kind of ['ail', 'flap'] as const) {
      const panel = moving.get('cs:' + kind + ':' + side);
      const cut = spec[kind];
      if (!panel || !cut || !cut.length) continue;
      const [start, end, hinge] = cut;
      const inv = panel.matrixWorld.clone().invert();
      const stripe: Brush = (u, v) => face(lerp(start + .005, end - .005, u), lerp(hinge, 1, v)).applyMatrix4(inv);
      const brush = new Brushwork();
      brush.patch(stripe, 0, .025, 1, .083, ink, 5);
      brush.patch(stripe, 0, .77, 1, .89, 0x758a99, 5, 1, 0x8798a6);
      brush.patch(stripe, .027, .12, .044, .74, 0x485868, 1, 4);
      detail(panel, brush);
    }
    // The stock distant fins lose their dark crown and light dividing band.
    const fin = c.s.fins[0];
    const crown: Brush = (u, v) => {
      const z = lerp(fin.le0, fin.le1, v) + u * lerp(fin.c0, fin.c1, v);
      return dot(side * (fin.x + fin.h * v * Math.sin(fin.cant) + .057),
        fin.y + fin.h * v * Math.cos(fin.cant), c.zN - c.k * z);
    };
    far.patch(crown, .018, .884, .98, .916, rim, 2);
    far.patch(crown, .018, .916, .98, .99, ink, 2);
  }
}

// Graphic edging on the fixed exterior cheeks only. Match the two separate
// silhouettes on the distant flat tail graphic with a light centre break.
function tail(c: Ctx, near: Brushwork, far: Brushwork) {
  const outline = c.s.noz[0];
  for (const side of [-1, 1]) {
    // A flush painted surround replaces the intermittent little corners
    // that peek through the curved aft underside in the stock display.
    for (const centre of [.761, .817]) {
      const x = sampleStation(c.s.body, centre).w * .34;
      const tile: Brush = (u, v) => {
        const f = centre + (u - .5) * .028;
        const st = sampleStation(c.s.body, f);
        const px = x + (v - .5) * .365;
        const a = -Math.acos((px / st.w) ** ((st.nb ?? st.n ?? 2.2) / 2));
        const q = ringPoint(st, a);
        return dot(side * px, q.y - .032, c.zN - f * c.Lb);
      };
      near.patch(tile, 0, 0, 1, 1, 0x556473, 4, 3, 0x6d7883);
      const line: Brush = (u, v) => {
        const q = tile(u, v);
        q.y -= .005;
        return q;
      };
      near.edge(line, [[0,0],[1,0],[1,1],[0,1],[0,0]], .046, ink, 3);
      near.patch(line, .195, .22, .25, .78, rim);
    }
    const shell = c.near.getObjectByName('nozzle2d:' + side);
    if (!shell) continue;
    const o = shell.position;
    for (const sign of [-1, 1]) {
      const cheek: Brush = (u, v) => dot(o.x + sign * (.573 + .006 * v),
        o.y + v - .5, o.z - .475 - .515 * v + u);
      near.patch(cheek, .022, .012, .084, .99, 0x82919d, 1, 1, 0xabb3ba);
      near.patch(cheek, .084, .012, .125, .99, ink);
      near.patch(cheek, .13, .17, .35, .91, 0x53606c, 1, 1, 0x75828b);
      const lip: Brush = (u, v) => dot(o.x + sign * (.517 + .063 * u), o.y + v - .5,
        o.z - .49 - .515 * v);
      near.patch(lip, 0, 0, .64, 1, 0x53606d, 1, 1, rim);
      near.patch(lip, .64, 0, 1, 1, 0x303e4a);
      const edge: Brush = (u, v) => dot(o.x + u, o.y + sign * v, o.z - .038 - u * u * .04);
      near.patch(edge, -.51, .432, .51, .496, 0x677580, 6, 1, rim);
    }
    const border: Brush = (u, v) => dot(side * outline.x + u * .603, outline.y + .226 * v,
      c.zN - c.k * outline.zf - .795);
    far.patch(border, -1, -1, -.89, 1, 0x75838e);
    far.patch(border, .89, -1, 1, 1, 0x75838e);
    far.patch(border, -.89, .75, .89, 1, 0x9aa6ae);
    far.patch(border, -.89, -1, .89, -.8, 0x5f707f);
  }
}

export function finishF22(c: Ctx, wing: Planform) {
  paintShell(c);
  const near = new Brushwork(), far = new Brushwork();
  canopy(c, near);
  for (const leaf of c.near.children) {
    if (leaf.userData.role === 'wellLeaf') wheelDoor(leaf, c.paint);
  }
  wings(c, wing, near, far);
  tail(c, near, far);
  for (const [art, group] of [[near, c.near], [far, c.far]] as const) {
    const part = new Part();
    art.bake(part);
    part.build(group, false);
  }
}
