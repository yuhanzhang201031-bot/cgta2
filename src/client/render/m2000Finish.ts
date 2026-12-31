// A2-020. Decorative surfaces in M18 model space, baked once on the Mirage prototype.
import * as T from 'three';
import type { VehicleDef } from '../../shared/vehicles';
import type { Ctx } from './models_air';
import { pfPoint, ringPoint, sampleStation, type Planform } from './airkit';
import { Brushwork, dot, finish, type Brush } from './studioBrush';
import { MAT } from './kit';
import { airPaint } from './skins';
import { detailPaint, detailParamsOf } from './airframeSkin';
import { windscreen } from './serviceBays';

const sides = [-1, 1] as const;
const tau = Math.PI * 2;
const line = 0x384956;
const edge = 0xa7b4bc;
const blue = 0x344f73;
const ivory = 0xd2d6cf;
const red = 0xa64643;

// One small original two-grey pattern. Each LOD and all the hinged surfaces use
// the same coordinates, so a coarse triangle cannot smear the edge of a patch.
function camouflage() {
  const width = 256, height = 384;
  const pixels = new Uint8Array(width * height * 4);
  for (let row = 0; row < height; row++) {
    const z = row / height * 16 - 8;
    for (let col = 0; col < width; col++) {
      const x = col / width * 12 - 6;
      const v = z + .58 * Math.sin(1.83*x) - .38 * Math.cos(1.9*z + x);
      const band = Math.sin(v*1.56 + x*1.11) + .54*Math.cos(x*2.7 - v*.8)
        + .16*Math.sin(6*x + v*3) - .085*Math.cos(10*x - v*4);
      const t = T.MathUtils.smoothstep(band, -.12, .14);
      const i = (row * width + col) * 4;
      pixels[i] = 168 - 53 * t;
      pixels[i+1] = 183 - 44 * t;
      pixels[i+2] = 194 - 36 * t;
      pixels[i+3] = 255;
    }
  }
  const texture = new T.DataTexture(pixels, width, height);
  texture.name = 'mirage-slate';
  texture.colorSpace = T.SRGBColorSpace;
  texture.channel = 1;
  texture.generateMipmaps = true;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.magFilter = T.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

// Keep UV0 available for the game's existing alternative skins.
function greyCoat(c: Ctx, def: VehicleDef) {
  const paint = airPaint(def, 'factory');
  paint.map = camouflage();
  paint.color.setScalar(.98);
  paint.roughness = .61;
  paint.metalness = .12;
  paint.userData.originalAirPaint = true;
  const params = detailParamsOf(c.root);
  const detailed = params ? detailPaint(paint, params) : paint;
  detailed.userData.originalAirPaint = true;

  const point = new T.Vector3();
  c.root.traverse(mesh => {
    if (!(mesh instanceof T.Mesh)) return;
    if (mesh.material === MAT.radome()) {
      const cap = mesh.material.clone();
      cap.color.setHex(0x575e63);
      mesh.material = cap;
    }
    if (!mesh.material.userData.skinSlot) return;
    const { position, aSkin } = mesh.geometry.attributes;
    mesh.material = aSkin ? detailed : paint;
    const uv = new T.BufferAttribute(new Float32Array(position.count * 2), 2);
    for (let i = 0; i < position.count; i++) {
      const { x, y, z } = point.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
      uv.setXY(i, .5 + (x + .87*y) / 12, .5 + z / 16);
    }
    mesh.geometry.setAttribute('uv1', uv);
  });
}

function roundel(b: Brushwork, at: Brush, steps: number) {
  const polar: Brush = (radius, a) => at(radius * Math.cos(a), radius * Math.sin(a));
  for (const [inner, outer, tone] of [[.68, 1, blue], [.345, .68, ivory], [0, .345, red]]) {
    b.patch(polar, inner, 0, outer, tau, tone, 1, steps);
  }
}

function bodySide(c: Ctx, side: number, lift: number): Brush {
  return (z, y) => {
    const station = sampleStation(c.s.body, (c.zN - z) / c.Lb);
    const dy = y - (station.y ?? 0);
    const power = (dy > 0 ? station.n : station.nb) ?? 2;
    const r = Math.abs(dy) / (dy > 0 ? station.t : station.b);
    const x = station.w * Math.max(0, 1 - r ** power) ** (1 / power);
    return dot(side * (x + lift), y, z);
  };
}

function delta(p: Planform, side: number, face: 1 | -1, lift: number): Brush {
  return (span, chord) => {
    const q = pfPoint(p, span, chord, face);
    q.x *= side;
    q.y += face * lift;
    return q;
  };
}

function wingPaint(p: Planform, side: 1 | -1, marks: Brushwork, fine: Brushwork, far: Brushwork) {
  const top = delta(p, side, 1, .007);
  fine.edge(top, [[.155,.098],[.47,.13],[.94,.229],[.98,.23]], .004, line, 5);
  fine.edge(top, [[.155,.104],[.47,.137],[.94,.238],[.98,.24]], .002, edge, 5);
  for (const [x, end] of [[.285,.111],[.47,.13],[.715,.18],[.94,.23]]) {
    fine.rule(top, x, .014, x, end, .0028, line, 4);
  }
  // Keep all stripes on the stationary side of the four existing hinge gaps.
  for (const [a,b] of [[.054,.475],[.506,.947]]) {
    fine.rule(top, a, .829, b, .829, .004, line, 6);
    for (let i = 0; i < 9; i++) {
      const s = a + (b - a) * (i + .25) / 9;
      fine.patch(top, s, .796, s + .021, .806, 0x798282);
    }
  }
  fine.edge(top, [[.18,.245],[.268,.275],[.3,.54],[.206,.704],[.167,.701]], .004, line, 4);
  for (const [x,y] of [[.36,.36],[.415,.67],[.55,.58],[.55,.33]]) {
    fine.edge(top, [[x,y],[x+.036,y],[x+.036,y+.036],[x,y+.036],[x,y]], .0028, 0x556575);
  }
  const centre = pfPoint(p, .694, .4, 0);
  for (const distant of [false, true]) {
    const surface = delta(p, side, side, distant ? .016 : .009);
    roundel(distant ? far : marks, (u, v) => {
      const s = .694 + u * .408 / (p.tipX - p.rootX);
      const le = T.MathUtils.lerp(p.rootLE, p.tipLE, s);
      const chord = T.MathUtils.lerp(p.rootC, p.tipC, s);
      return surface(s, (le - centre.z + v * .408) / chord);
    }, distant ? 10 : 32);
  }
}

function finPaint(c: Ctx, side: number, marks: Brushwork, fine: Brushwork, far: Brushwork) {
  const fin = c.s.fins[0];
  const p: Planform = {
    rootX: 0, tipX: fin.h, rootLE: c.zN - fin.le0 * c.k, tipLE: c.zN - fin.le1 * c.k,
    rootC: fin.c0 * c.k, tipC: fin.c1 * c.k, tc: fin.tc,
  };
  const at = (lift: number): Brush => (s, v) => {
    const q = pfPoint(p, s, v, 1);
    return dot(side * (q.y + lift), fin.y + q.x, q.z);
  };
  const skin = at(.007);
  for (const [b, surface] of [[marks, skin], [far, at(.014)]] as const) {
    b.patch(surface, .93, .02, .996, .98, 0x414e5a, 1, 8, 0x26343e);
    for (const [i, tone] of [blue, ivory, red].entries()) {
      b.patch(surface, .872, .13 + .23 * i, .92, .36 + .23 * i, tone, 1, 2);
    }
  }
  // The lettering reads left to right on both sides, entirely ahead of the rudder.
  const stencil: Brush = (x, y) => {
    const s = .24 + .125 * y;
    const z = -4.39 - side * (x - .5) * .75;
    return skin(s, (T.MathUtils.lerp(p.rootLE, p.tipLE, s) - z) / T.MathUtils.lerp(p.rootC, p.tipC, s));
  };
  marks.label(stencil, '020', 0, 0, 1, 1, 0x2d3e4c);
  // A small silver swallow crossing a slate shield, drawn directly on the fin.
  const crest: Brush = (x, y) => {
    const s = .584 + y * .16;
    const z = -4.96 + x * .51;
    return skin(s, (T.MathUtils.lerp(p.rootLE, p.tipLE, s) - z) / T.MathUtils.lerp(p.rootC, p.tipC, s));
  };
  const silhouette = [[-.83,.72],[.83,.72],[.76,-.16],[.55,-.53],[0,-.93],[-.55,-.53],[-.76,-.16]];
  for (let i = 0; i < silhouette.length; i++) {
    const [x, y] = silhouette[i], [u, v] = silhouette[(i + 1) % silhouette.length];
    marks.tri(crest(0,0), crest(x,y), crest(u,v), 0x354958, 0x4a6070, 0x4a6070);
    fine.rule(crest, x, y, u, v, .035, 0xb7b9a9, 3);
  }
  const bird: Brush = (x, y) => crest(x,y).add(dot(.009 * side,0,0));
  marks.tri(bird(-.68,.55), bird(.22,-.05), bird(-.22,.06), ivory);
  marks.tri(bird(-.43,-.51), bird(.31,-.02), bird(-.06,.04), edge);
  marks.tri(bird(-.57,-.18), bird(.64,.25), bird(.19,-.08), ivory);
  fine.rule(skin, .08, .712, .694, .712, .005, line, 10);
  fine.rule(skin, .713, .075, .713, .94, .004, 0x526071, 10);
}

// A short curved saddle blends the rear edge of the glass into the dorsal silhouette.
function spine(c: Ctx, marks: Brushwork, far: Brushwork) {
  const saddle: Brush = (t, a) => {
    const z = 2.26 - t * 4.96;
    const station = sampleStation(c.s.body, (c.zN - z) / c.Lb);
    const width = .305 - .186 * t - .09 * t ** 8;
    const height = .22 * Math.exp(-t * 7.5) + .078 + .26 * t ** 6;
    return dot(width * Math.cos(a), station.t - .067 + height * Math.sin(a), z);
  };
  for (const b of [marks, far]) {
    const n = b === marks ? 16 : 6;
    b.patch(saddle, 0, 0, 1, Math.PI / 2, 0x667886, n, n / 2, 0x95a8b8);
    b.patch(saddle, 0, Math.PI / 2, 1, Math.PI, 0x95a8b8, n, n / 2, 0x667886);
    for (let i = 0; i < n; i++) {
      b.tri(dot(0,.48,2.26), saddle(0, i * Math.PI / n), saddle(0, (i+1) * Math.PI / n), line);
    }
  }
}

function forebody(c: Ctx, marks: Brushwork, fine: Brushwork, far: Brushwork) {
  const ring: Brush = (f, a) => {
    const q = ringPoint(sampleStation(c.s.body, f), a);
    q.x += .009 * Math.cos(a);
    q.y += .009 * Math.sin(a);
    q.z = c.zN - f * c.Lb;
    return q;
  };
  marks.patch(ring, .075, 0, .079, tau, 0x333f49, 1, 36);
  fine.patch(ring, .079, 0, .0805, tau, edge, 1, 36);
  far.patch(ring, 0, 0, .078, tau, 0x575e63, 3, 12);
  for (const side of sides) {
    const forward = bodySide(c, side, .008);
    const sticker: Brush = (u, v) => forward(3.63 - side * u, v + .08);
    marks.label(sticker, '5-02', -.275, -.082, .55, .17, line);
    fine.patch(forward, 3.36, .236, 3.77, .292, 0x253845, 4);
    fine.patch(bodySide(c,side,.011), 3.48, .245, 3.745, .284, 0xdfb765, 3);
    marks.tri(forward(3.21,.258), forward(3.45,.19), forward(3.45,.32), 0xd6a447);
    fine.edge(forward, [[4.06,-.091],[4.28,.169],[4.58,-.091],[4.06,-.091]], .018, red, 6);
    fine.rule(forward, 4.19, -.027, 4.46, -.027, .014, edge, 3);
    fine.rule(forward, 4.22, -.056, 4.42, -.056, .012, edge, 3);
    // The original flat body decals were buried behind both cheeks.
    for (const b of [marks, far]) {
      const surface = bodySide(c, side, b === far ? .019 : .009);
      roundel(b, (u,v) => surface(-2.24 + .212 * u, .185 + .212 * v), b === far ? 10 : 30);
    }
    for (const z of [-3.05, -4.05, -5.04]) {
      const panel = bodySide(c, side, .007);
      fine.rule(panel, z, -.16, z, .31, .014, line, 10);
      for (let j = 0; j < 5; j++) fine.patch(panel, z+.04, .029+j*.05, z+.06, .046+j*.05, line);
    }
  }
}

// The near shell comes from the existing N8 asset. Only the adjoining painted cuff
// and the matching low-detail outline are added here.
function tailBand(c: Ctx, marks: Brushwork, fine: Brushwork, far: Brushwork) {
  const n = c.s.noz[0], z = c.zN - c.k * n.zf;
  const circle = (r: number, offset: number, a: number) =>
    dot(r * Math.cos(a), n.y + r * Math.sin(a), z + offset);
  const band = (b: Brushwork, start: number, end: number, r0: number, r1: number,
    shade: number, high: number, count: number) => {
    for (let i = 0; i < count; i++) {
      const a = tau*i/count, next = tau*(i+1)/count;
      b.quad(circle(r0,start,a),circle(r0,start,next),circle(r1,end,next),circle(r1,end,a),shade,high);
    }
  };
  band(marks,1.42,1.205,.419,.573,0x768795,0x82929e,40);
  band(marks,1.205,1.08,.573,.577,0x6d7781,0x59636c,40);
  band(marks,1.08,1.048,.577,.582,0x343e49,0x69727c,40);
  band(marks,1.048,.591,.582,.601,0x626e7a,0x443e41,40);
  band(marks,.591,.493,.601,.596,0x272c36,0x8d8984,40);
  band(marks,.493,.173,.596,.563,0x6b6b71,0x3f434b,40);
  band(marks,.173,.146,.563,.554,0x7d8385,0xb4b0a1,40);
  band(fine,.98,.956,.59,.59,0xacaaa2,0x666e73,40);
  for (let i = 0; i < 20; i++) {
    const a = tau*i/20;
    fine.quad(circle(.594,.927,a),circle(.594,.927,a+.016),circle(.605,.61,a+.016),circle(.605,.61,a),0x333a46);
  }
  band(far,1.2,.5,.586,.595,0x777e82,0x454b54,12);
  band(far,.5,-.69,.595,.476,0x605b5b,0x393737,12);
  band(far,-.69,-.69,.476,.421,0xaba79c,0x65656a,12);
  band(far,-.685,-.685,.423,0,0x212631,0x10151c,12);
}

function glazing(c: Ctx, canopy: T.Group) {
  const hinge = canopy.children.find(o => o.userData.role === 'canopyHinge');
  if (!(hinge instanceof T.Group)) return;
  const lid = c.s.canopy;
  const cut = lid.zf0 + (lid.zf1 - lid.zf0) * (lid.bows[0] + .014);
  const pivotZ = c.zN - cut * c.k - hinge.position.z;
  hinge.traverse(mesh => {
    if (!(mesh instanceof T.Mesh) || !mesh.material.transparent) return;
    const film = mesh.material.clone() as T.MeshPhysicalMaterial;
    film.opacity = .45;
    film.color.setHex(0x7396a2);
    film.roughness = .115;
    film.metalness = .16;
    mesh.material = film;
  });
  windscreen(hinge, canopy, pivotZ);
  // Reuse the cut edge of the glass to close the front bow of the raised lid.
  const pane = hinge.children.find(o => o instanceof T.Mesh && o.material.transparent);
  if (!(pane instanceof T.Mesh)) return;
  const position = pane.geometry.getAttribute('position');
  const rim: T.Vector3[] = [];
  for (let i = 0; i < position.count; i++) {
    const q = new T.Vector3().fromBufferAttribute(position, i);
    if (Math.abs(q.z - pivotZ) < .0001 && !rim.some(v => v.distanceToSquared(q) < .00001)) rim.push(q);
  }
  if (rim.length > 2) {
    rim.sort((a,b) => a.x - b.x);
    const rail = new T.TubeGeometry(new T.CatmullRomCurve3(rim), 28, .016, 6, false);
    hinge.add(new T.Mesh(rail, MAT.dark()));
  }
}

// Keep the contours on the painted underside. They remain as narrow seams with
// the doors shut and surround the existing leaves when the display opens.
function doorSeams(c: Ctx, gear: T.Group, fine: Brushwork) {
  const skin = c.near.getObjectByName('fixed-exterior')?.children.find(
    o => o instanceof T.Mesh && o.material.userData.skinSlot
  );
  if (!skin) return;
  const ray = new T.Raycaster(dot(0,-2,0), dot(0,1,0), 0, 2);
  const sample = (x: number, z: number) => {
    ray.ray.origin.set(x,-2,z);
    return ray.intersectObject(skin,false)[0]?.point;
  };
  for (const door of gear.children) {
    if (door.userData.role !== 'gdoor') continue;
    const {x,z} = door.position;
    const nose = Math.abs(x) < .6;
    const width = nose ? .32 : .45;
    const half = nose ? .60 : .8;
    const side = Math.sign(x);
    const outer = Math.abs(x) > 1.4 || nose;
    const mid = x + (outer ? -side : side) * width;
    const path = [[x,z-half],[x,z+half],[mid,z+half],[mid,z-half],[x,z-half]];
    for (let i = 1; i < path.length; i++) {
      if (i === 3 && !outer) continue;
      const [ax,az] = path[i-1], [bx,bz] = path[i];
      const count = i % 2 ? 10 : 5;
      const dx = i % 2 ? .012 : 0, dz = i % 2 ? 0 : .012;
      let prev: T.Vector3 | undefined;
      for (let j = 0; j <= count; j++) {
        const q = sample(T.MathUtils.lerp(ax,bx,j/count), T.MathUtils.lerp(az,bz,j/count));
        if (q) q.y -= .009;
        if (prev && q && Math.abs(q.y-prev.y) < .073) {
          const offset = dot(dx,0,dz);
          fine.quad(prev.clone().sub(offset), prev.clone().add(offset), q.clone().add(offset), q.clone().sub(offset), 0x495466);
        }
        prev = q;
      }
    }
    const strip = new Brushwork();
    const at: Brush = (u, v) => dot((outer ? side : -side)*.017, -width * u, half * v);
    strip.edge(at, [[.11,-.9],[.84,-.9],[.84,.9],[.11,.9],[.11,-.9]], .022, line);
    for (const t of [-.74, .65]) strip.patch(at,.26,t,.69,t+.062,0x656e71);
    if (nose) strip.label((u,v) => at(.78-.52*v, (.37-u*.74)*side), '20', 0, 0, 1, 1, 0x263c4c);
    door.add(new T.Mesh(strip.geometry(), finish()));
  }
}

export function finishMirage(c: Ctx, def: VehicleDef, wing: Planform, canopy: T.Group, gear: T.Group) {
  const marks = new Brushwork(), fine = new Brushwork(), far = new Brushwork();
  c.root.updateMatrixWorld(true);
  doorSeams(c, gear, fine);
  greyCoat(c, def);
  glazing(c, canopy);
  spine(c, marks, far);
  forebody(c, marks, fine, far);
  tailBand(c, marks, fine, far);
  for (const side of sides) {
    wingPaint(wing, side, marks, fine, far);
    finPaint(c, side, marks, fine, far);
  }
  const fixed = new T.Mesh(marks.geometry(), finish());
  fixed.name = 'mirage-exterior';
  const detail = new T.LOD();
  detail.name = 'mirage-panel-lines';
  detail.addLevel(new T.Mesh(fine.geometry(), finish()), 0);
  detail.addLevel(new T.Group(), 35, .08);
  c.near.add(fixed, detail);
  c.far.add(new T.Mesh(far.geometry(), finish()));
}
