import * as T from 'three';
import { loftBody, pfPoint, ringPoint, sampleStation, type Planform } from './airkit';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MAT, M, Part, projectUV } from './kit';
import { Brushwork, finish, type Brush } from './studioBrush';
import type { Ctx } from './models_air';

// Model-space artwork for the F-35A only. Baked once, before fixed paint is grouped.
function forebody(c: Ctx, near: Brushwork, far: Brushwork) {
  const nose = c.near.children.find((o): o is T.Mesh => o instanceof T.Mesh && o.material === MAT.radome());
  if (nose) {
    // The generic light cap follows only the first two stations. Carry the
    // existing contour to the painted break without leaving a white step.
    const profile = c.s.body.map(p => ({ ...p, w: p.w + .008, t: p.t + .008, b: p.b + .008 }));
    nose.geometry.dispose();
    nose.geometry = loftBody(profile, c.Lb, c.zN, 36, 9, { to: .075, openTail: true });
    nose.material = M('f35a-slate-tip', () => new T.MeshStandardMaterial({
      color: 0x636c75, metalness: .16, roughness: .61,
    }));
  }
  const cap: Brush = (f, a) => {
    const q = ringPoint(sampleStation(c.s.body, f), a);
    q.z = c.zN - f * c.Lb;
    q.x += .021 * Math.cos(a);
    q.y += .021 * Math.sin(a);
    return q;
  };
  far.patch(cap, .002, 0, .078, Math.PI * 2, 0x636c75, 2, 12);
  near.patch(cap, .072, 0, .074, Math.PI * 2, 0x434d55, 1, 36);
  for (const side of [-1, 1]) {
    const cheek: Brush = (f, a) => {
      const p = cap(f, a);
      p.x *= side;
      return p;
    };
    near.edge(cheek, [[.085,.12],[.134,.12],[.143,.22],[.164,.22],[.17,.13]], .0022, 0x87919b, 4);
    near.patch(cheek, .125, -.21, .155, -.17, 0x313b46, 4);
    near.patch(cheek, .128, -.197, .153, -.18, 0xb2b7ae, 4);
  }
}

// A rounded painted surround hides the cut triangles exposed by the open lid.
// Sample the actual body surface so the rim still follows the sloping shoulders.
function sill(c: Ctx, art: Brushwork) {
  const cs = c.s.canopy;
  const rail: Brush = (u, x) => {
    const f = (cs.zf0 + u * (cs.zf1 - cs.zf0)) / c.L;
    const st = sampleStation(c.s.body, f);
    const n = st.n ?? 2.2;
    const h = Math.max(0, 1 - Math.abs(x / st.w) ** n) ** (1 / n);
    return new T.Vector3(x, (st.y ?? 0) + h * st.t + .016, c.zN - f * c.Lb);
  };
  for (const side of [-1, 1]) {
    const band: Brush = (u, v) => {
      const taper = Math.min(1, (u - .08) / .17, (.974 - u) / .17);
      const x = side * (.34 + .065 * taper + v * (.13 + .09 * taper));
      const q = rail(u, x);
      q.y += .016 * (1 - v);
      return q;
    };
    art.patch(band,.1,0,.955,.24,0x1c2630,23,1,0x39434e);
    art.patch(band,.1,.24,.955,.79,0x505d68,23,2,0x414c56);
    art.patch(band,.1,.79,.955,.87,0x818e98,23);
    art.patch(band,.1,.87,.955,1,0x424c55,23,1,0x616b76);
    const inner: Brush = (u,v) => {
      const q = band(u,0);
      q.y -= v*.18;
      return q;
    };
    art.patch(inner,.15,0,.91,1,0x232d35,21,1,0x101920);
  }
  art.patch(rail,.122,-.43,.245,.43,0x3e4953,4,12,0x4a5560);
  art.patch(rail,.797,-.46,.95,.46,0x46525c,5,12,0x535e69);
  art.patch((u,x) => {
    const p = rail(u,x);
    p.y += .004;
    return p;
  },.814,-.42,.827,.42,0x25323b,1,12);
  const hinge = c.near.getObjectByName('canopy')?.children.find(o => o.userData.role === 'canopyHinge');
  const pane = hinge?.children.find((o): o is T.Mesh<T.BufferGeometry,T.MeshPhysicalMaterial> =>
    o instanceof T.Mesh && o.material instanceof T.MeshPhysicalMaterial && o.material.transparent);
  if (!pane) return;
  pane.material = M('f35a-smoke-glass', () => {
    const glass = pane.material.clone();
    glass.color.setHex(0x9e9686);
    glass.roughness = .143;
    glass.metalness = .19;
    glass.opacity = .79;
    glass.clearcoatRoughness = .17;
    return glass;
  }) as T.MeshPhysicalMaterial;
  const { position, color } = pane.geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const crown = T.MathUtils.smoothstep(position.getY(i), -.08, .53);
    const glint = Math.exp(-((position.getZ(i) + 1.25) ** 2) * 1.55);
    const shade = color.getY(i) * (.58 + .42 * crown);
    color.setXYZ(i, shade * (1.12 - .23 * crown), shade * (.94 + .07 * glint),
      shade * (.75 + .61 * crown * glint));
  }
}

function shoulder(c: Ctx, near: Brushwork, far: Brushwork) {
  for (const side of [-1, 1]) {
    const skin: Brush = (f, angle) => {
      const a = Math.PI / 2 - angle;
      const q = ringPoint(sampleStation(c.s.body, f), a);
      q.x = (q.x + .015 * Math.cos(a)) * side;
      q.y += .015 * Math.sin(a);
      q.z = c.zN - f * c.Lb;
      return q;
    };
    near.patch(skin,.414,.553,.718,.593,0x737f8b,18,1,0x535e68);
    near.patch(skin,.42,.593,.716,.605,0x39434e,18);
    for (const f of [.442,.513,.607,.678]) {
      near.patch(skin,f,.283,f+.0013,.551,0x424d58,1,6);
    }
    near.edge(skin,[[.731,.23],[.769,.23],[.783,.36],[.799,.23],[.846,.23]],.0024,0x808b92,4);
    near.patch(skin,.835,.46,.921,.5,0x6d7881,9,1,0x444d57);
    near.patch(skin,.921,.45,.924,.9,0x4d5761,1,9);
    near.patch(skin,.939,.17,.942,.95,0x747f87,1,12);
    // Fine registration marks, kept clear of the original two spine seams.
    for (const f of [.548,.557,.566,.575]) {
      near.patch(skin,f,.293,f+.002,.398,0x3b4752,1,3,0x687582);
    }
    far.patch(skin,.423,.54,.715,.622,0x747f89,5);
  }
}

// Reuse the skin and its existing draw call on each moving panel. Winding
// depends on which side of the aircraft was mirrored. The colour values
// here are multipliers under the selected livery rather than fixed decals.
function bakeOnSkin(mesh: T.Mesh<T.BufferGeometry>, art: Brushwork, up: 1 | -1, gain: number) {
  if (!art.p.length) return;
  const trim = art.geometry();
  const { position, normal, color } = trim.attributes;
  for (let i=0; i<position.count; i+=3) {
    if (normal.getY(i)*up < 0) {
      for (const a of [position, color]) {
        const x = a.getX(i), y = a.getY(i), z = a.getZ(i);
        a.setXYZ(i,a.getX(i+1),a.getY(i+1),a.getZ(i+1));
        a.setXYZ(i+1,x,y,z);
      }
    }
    for (let j=i; j<i+3; j++) {
      color.setXYZ(j, color.getX(j)*gain, color.getY(j)*gain, color.getZ(j)*gain);
    }
  }
  trim.computeVertexNormals();
  projectUV(trim,.2);
  const merged = mergeGeometries([mesh.geometry,trim]);
  trim.dispose();
  if (!merged) return;
  mesh.geometry.dispose();
  mesh.geometry = merged;
}

// Recover the existing low-contrast tail code on each fixed fin. The
// artwork mesh is local to this prototype; the cached material stays shared.
function tailCode(rudder: T.Object3D) {
  const frame = rudder.parent?.parent;
  const ink = new T.Color(0x373f48), silver = new T.Color(0x7b8994);
  for (const item of frame?.children ?? []) {
    if (!(item instanceof T.Mesh) || item.material !== finish()) continue;
    const a = item.geometry.getAttribute('color');
    if (!a) continue;
    for (let i=0; i<a.count; i++) {
      if (Math.abs(a.getX(i)-ink.r)+Math.abs(a.getY(i)-ink.g)+Math.abs(a.getZ(i)-ink.b) < .0001) {
        a.setXYZ(i,silver.r,silver.g,silver.b);
      }
    }
  }
}

// Bake strips in the resting panel's own axes. The model's unmodified
// animation and visibility paths carry them through all showcase poses.
function edging(pivot: T.Object3D, plan: Planform, side: number, start: number, end: number, hinge: number) {
  const inv = pivot.matrixWorld.clone().invert();
  const paint = new Brushwork();
  const point: Brush = (u, v) => {
    const q = pfPoint(plan, start + u * (end - start), hinge + (1 - hinge) * v, 1);
    q.x *= side;
    q.y += .006;
    return q.applyMatrix4(inv);
  };
  const tail = hinge === 0;
  paint.patch(point,.024,.014,.974,tail ? .047 : .074,0x83909b,6,1,0x545f68);
  paint.patch(point,.027,.89,.973,.907,0x343f48,6);
  paint.patch(point,.027,.91,.973,.976,0x65717a,6,1,0x83909a);
  paint.patch(point,.944,.076,.966,.887,0x6f7983,1,7);
  if (tail) {
    paint.patch(point,.18,.543,.941,.551,0x3c4650,6);
    paint.patch(point,.18,.551,.941,.566,0x75818b,6);
    paint.edge(point,[[.29,.125],[.29,.35],[.39,.431],[.515,.431],[.61,.34]],.008,0x495460,3);
  } else {
    for (const u of [.14,.76]) paint.patch(point,u,.1,u+.034,.2,0x919ba1);
  }
  const surface = pivot.children.find((o): o is T.Mesh<T.BufferGeometry> => o instanceof T.Mesh);
  if (surface) bakeOnSkin(surface,paint,1,8.5);
}

// Trace only the exposed seam of each existing cut skin. The highlights
// are on the leaf itself, so a moving cover leaves no lines hanging in air.
function panelPaint(leaf: T.Object3D, paint: T.Material) {
  const panel = leaf.children.find((o): o is T.Mesh<T.BufferGeometry> => o instanceof T.Mesh && o.material === paint);
  if (!panel) return;
  const g = panel.geometry;
  g.computeBoundingBox();
  const { min, max } = g.boundingBox!;
  const art = new Brushwork();
  const p = g.attributes.position;
  const centerX = (min.x + max.x) / 2;
  const centerZ = (min.z + max.z) / 2;
  for (let i=0; i<p.count; i+=3) {
    for (let j=0; j<3; j++) {
      const a = new T.Vector3().fromBufferAttribute(p, i+j);
      const b = new T.Vector3().fromBufferAttribute(p, i+(j+1)%3);
      const along = Math.abs(a.x - b.x) < 1e-5 && Math.min(Math.abs(a.x-min.x),Math.abs(a.x-max.x)) < 1e-5;
      const across = Math.abs(a.z - b.z) < 1e-5 && Math.min(Math.abs(a.z-min.z),Math.abs(a.z-max.z)) < 1e-5;
      if (!along && !across) continue;
      const inset = new T.Vector3(along ? Math.sign(centerX-a.x)*.014 : 0, 0, across ? Math.sign(centerZ-a.z)*.018 : 0);
      a.y -= .009;
      b.y -= .009;
      art.quad(a,b,b.clone().add(inset),a.clone().add(inset),0x18222b,0x8896a1);
    }
  }
  bakeOnSkin(panel,art,-1,16);
}

function aft(c: Ctx, near: Brushwork, far: Brushwork) {
  const n = c.s.noz[0];
  const z = c.zN - n.zf*c.k;
  const at = (angle: number, radius: number, depth: number) =>
    new T.Vector3(Math.cos(angle)*radius, n.y+Math.sin(angle)*radius, z-depth);
  const end = n.len*.62;
  const count = 26;
  for (let i=0; i<count; i++) {
    const a = i * Math.PI*2/count, b = (i+1)*Math.PI*2/count;
    const x = i%2, y = 1-x;
    const band = (u: number, t: number) => {
      const d = t * (.148 + .057 * Math.abs(Math.sin(u*6.5)));
      const p = ringPoint(sampleStation(c.s.body, 1 - d/c.Lb), u);
      p.x += .012 * Math.cos(u);
      p.y += .012 * Math.sin(u);
      p.z = z + d;
      return p;
    };
    near.patch(band,a,0,b,.23,0x343b46,1,1,0x7a858e);
    near.patch(band,a,.23,b,.84,i%2 ? 0x636b74 : 0x535e68,1,1,0x454f5a);
    near.patch(band,a,.84,b,1,0x929ba1,1,1,0x3f4a55);
    const lip = (angle: number, offset: number, r: number) => at(angle,n.r*r,end-.086*offset);
    const p = lip(a,x,.94), q = lip(b,y,.94);
    const u = lip(a,x,.76), v = lip(b,y,.76);
    far.quad(at(a,n.r*1.075,0),at(b,n.r*1.075,0),q,p,i%2 ? 0x5b5e63 : 0x747578,0x827e77);
    far.quad(p,q,v,u,0xa5a19a,0x545459);
    far.tri(u,v,at(0,0,end-.135),0x202733,0x202733,0x121a24);
  }
}

export function finishF35A(c: Ctx, wing: Planform, tail: Planform) {
  const near = new Brushwork(), far = new Brushwork();
  forebody(c,near,far);
  sill(c,near);
  shoulder(c,near,far);
  aft(c,near,far);
  c.root.updateMatrixWorld(true);
  const panels: T.Object3D[] = [];
  c.near.traverse(o => {
    if (/^(cs:(ail|flap|stab|rud):|wellLeaf$|payloadDoor$)/.test(o.userData.role ?? '')) panels.push(o);
  });
  for (const panel of panels) {
    const [role,kind,sd] = panel.userData.role.split(':');
    if (role !== 'cs') panelPaint(panel,c.paint);
    else if (kind === 'rud') tailCode(panel);
    else if (kind === 'stab') edging(panel,tail,+sd,0,1,0);
    else {
      const range = kind === 'ail' ? c.s.wings[0].ail : c.s.wings[0].flap;
      if (range) edging(panel,wing,+sd,range[0],range[1],range[2]);
    }
  }
  // Keep a broad two-tone tail cap and the two broken code bars when the
  // fine lettering drops out. Fold these into the existing distant batch.
  const fin = c.s.fins[0];
  const outline: Planform = {
    rootX: 0, tipX: fin.h, rootY: 0, tipY: 0, tc: fin.tc ?? .05,
    rootLE: c.zN - fin.le0*c.k, tipLE: c.zN - fin.le1*c.k,
    rootC: fin.c0*c.k, tipC: fin.c1*c.k,
  };
  for (const side of [-1, 1]) {
    const axis = new T.Vector3(0,0,1);
    const origin = new T.Vector3(side*fin.x, fin.y, 0);
    const onFin: Brush = (u,v) => {
      const q = pfPoint(outline,u,v,side > 0 ? -1 : 1);
      q.y -= side*.018;
      return q.applyAxisAngle(axis, Math.PI/2 - side*fin.cant).add(origin);
    };
    far.patch(onFin,.90,.02,.988,.986,0x394451,1,4);
    far.patch(onFin,.868,.02,.90,.986,0x95a1aa,1,4);
    far.patch(onFin,.54,.16,.595,.31,0x6d7c8a);
    far.patch(onFin,.54,.38,.595,.55,0x6d7c8a);
  }
  const hi = new Part(.2), lo = new Part(.2);
  near.bake(hi);
  far.bake(lo);
  hi.build(c.near,false);
  lo.build(c.far,false);
}
