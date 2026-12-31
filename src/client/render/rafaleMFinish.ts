/** A2-018. Cosmetic details authored on the existing Rafale M display mesh. */
import * as T from 'three';
import { loftBody, pfPoint, ringPoint, sampleStation, type Planform, type Station } from './airkit';
import { M, MAT, Part } from './kit';
import type { Ctx } from './models_air';
import { windscreen } from './serviceBays';
import { airPaint, skinTexture } from './skins';
import { Brushwork, dot, type Brush } from './studioBrush';

const seam = 0x3c4952;
const ink = 0x26323c;
const edge = 0x9da8ac;
const tau = Math.PI * 2;
const sides = [-1, 1] as const;

function marineCoat(c: Ctx, def: Parameters<typeof airPaint>[0]) {
  // Retain the game's weathering shader and its alternate skin slot. Leave
  // the cached paint, generic nose and all other aircraft untouched.
  const coat = airPaint(def, 'factory');
  coat.map = skinTexture(def.camo, 'fleet', false, true);
  coat.color.multiplyScalar(.635);
  coat.metalness = .095;
  coat.roughness = .58;
  coat.userData.originalAirPaint = true;
  const nose = M('rafale-m-porcelain', () => new T.MeshStandardMaterial({
    color: 0x707b81, metalness: .07, roughness: .61,
  }));
  c.root.traverse(o => {
    if (!(o instanceof T.Mesh)) return;
    if (o.material === c.paint) o.material = coat;
    if (o.material === MAT.radome()) o.material = nose;
  });
  c.paint = coat;
}

function glazing(c: Ctx, canopy: T.Group) {
  const lid = canopy.children.find(o => o.userData.role === 'canopyHinge');
  if (!(lid instanceof T.Group)) return;
  const {zf0, zf1, bows} = c.s.canopy;
  const pane = lid.children.find(o => o instanceof T.Mesh && o.material.transparent);
  if (pane instanceof T.Mesh) {
    const tint = pane.material.clone() as T.MeshPhysicalMaterial;
    tint.color.setHex(0x729399);
    tint.opacity = .46;
    tint.metalness = .1;
    tint.roughness = .12;
    tint.side = T.DoubleSide;
    tint.depthWrite = false;
    pane.material = tint;
  }
  // Split just behind the existing arch, keeping the arch on the fixed leaf.
  const split = c.zN - c.k * T.MathUtils.lerp(zf0, zf1, bows[0]) - .028;
  const localZ = split - lid.position.z;
  windscreen(lid, canopy, localZ);
  // Trace the actual clipped glass edge so the raised lid has a continuous seal.
  if (!(pane instanceof T.Mesh)) return;
  const points = pane.geometry.getAttribute('position');
  const rim = new Map<number,T.Vector3>();
  for (let i=0; i<points.count; i++) {
    if (Math.abs(points.getZ(i) - localZ) > .00001) continue;
    rim.set(points.getX(i), new T.Vector3().fromBufferAttribute(points, i));
  }
  if (rim.size < 3) return;
  const path = new T.CatmullRomCurve3([...rim.values()].sort((a,b) => a.x-b.x));
  const seal = new T.Mesh(new T.TubeGeometry(path,24,.013,5,false), MAT.dark());
  lid.add(seal);
}

// Taper the shoulder into the existing cheeks and the two aft collars.
// The same outlines are sampled more sparsely on the distant mesh.
function shoulder(side: number): Station[] {
  return [
    [.298, .42, .055, -.16, .06, .12],
    [.342, .69, .23, -.13, .25, .24],
    [.416, .79, .41, -.16, .39, .36],
    [.501, .80, .50, -.18, .48, .45],
    [.588, .77, .55, -.19, .53, .52],
    [.66, .67, .55, -.18, .56, .56],
    [.76, .59, .51, -.09, .54, .55],
    [.865, .49, .52, -.056, .53, .51],
    [.926, .45, .51, -.05, .505, .515],
    [.965, .45, .48, -.05, .475, .47],
  ].map(([f,x,w,y,t,b]) => ({f, x: side*x, w, y, t, b, n: 2.36}));
}

function fairing(side: number): Station[] {
  return [
    [.519, 1.18, .14, .11], [.552, 1.34, .41, .45],
    [.59, 1.38, .46, .56], [.667, 1.38, .46, .59],
    [.706, 1.34, .42, .52], [.745, 1.23, .23, .25],
    [.786, 1.12, .09, .035],
  ].map(([f,x,w,b]) => ({f, x: side*x, w, y: -.17, t: .105, b, n: 3.6}));
}

function skirts(c: Ctx, gear: T.Group, paint: Brushwork) {
  // Keep each wheel on its own side of the model. The older
  // mirrored sweep folded both tyres through the centre of the belly.
  for (const branch of [gear, c.far]) {
    for (const leg of branch.children) {
      if (leg.userData.role !== 'gleg' || !leg.position.x) continue;
      leg.userData.ax = [1, 0, 0];
      leg.userData.ang = 1.42;
    }
  }
  for (const door of gear.children) {
    if (door.userData.role !== 'gdoor') continue;
    const side = Math.sign(door.position.x);
    const main = Math.abs(door.position.x) > .5;
    if (main) {
      const lip = Math.abs(door.position.x) > 1.3 ? 1 : -1;
      door.position.set(side * (1.38 + .352*lip), lip > 0 ? -.515 : -.655, -1.32);
      door.scale.set(1, .84, 1.23);
    } else {
      door.position.z += .46;
      door.scale.z = 1.24;
    }
    // A dark return, pale folded edge and two latch marks move with the leaf.
    const trim = new Brushwork();
    const width = main ? .45 : .32;
    const length = main ? 1.6 : 1.2;
    const face: Brush = (u,v) => dot(-Math.sign(door.userData.ang)*.0165, -width*v, length*u);
    trim.patch(face, -.49, .91, .49, .998, seam);
    trim.patch(face, -.49, .89, .49, .91, edge);
    for (const u of [-.35,.30]) {
      trim.patch(face, u, .64, u+.062, .79, ink);
      trim.patch(face, u+.008, .65, u+.054, .71, edge);
    }
    const detail = new Part();
    trim.bake(detail);
    detail.build(door, false);
  }
  for (const side of sides) {
    const pod = fairing(side);
    const bottom: Brush = (z,x) => {
      const s = sampleStation(pod, (c.zN - z)/c.Lb);
      const h = Math.max(0, 1-Math.abs((x-Math.abs(s.x!))/s.w)**3.6)**(1/3.6);
      return dot(side*x, s.y! - s.b*h - .005, z);
    };
    paint.edge(bottom, [[-.42,1.17],[-.42,1.63],[-.59,1.647],[-2.26,1.647],
      [-2.38,1.59],[-2.38,1.17],[-.42,1.17]], .02, edge, 10);
    paint.rule(bottom, -.43,1.415,-2.38,1.415,.02,seam,10);
  }
  const belly: Brush = (z,a) => {
    const p = ringPoint(sampleStation(c.s.body, (c.zN-z)/c.Lb), a);
    p.z = z;
    p.y -= .008;
    return p;
  };
  paint.edge(belly, [[3.52,4.08],[4.88,4.08],[5.03,4.29],[5.03,5.13],[4.88,5.34],
    [3.52,5.34],[3.52,4.08]], .023, edge, 8);
  paint.rule(belly,3.52,4.71,5.03,4.71,.024,seam,6);
}

function collars(c: Ctx, metal: Brushwork) {
  const n = c.s.noz[0];
  const z = c.zN - n.zf*c.k;
  for (const side of sides) {
    // Limit the trim to the exposed painted circumference ahead of the GLB.
    const arc: Brush = (u,v) => {
      const r = n.r * (1.073 + v*.116);
      return dot(side*(n.x+r*Math.cos(u)), n.y+r*Math.sin(u), z+v);
    };
    const bands = [
      [.014,.056,0x252e34], [.056,.078,0x929c9f], [.078,.27,0x576068],
      [.27,.29,0x293139], [.29,.335,0x858e8d], [.335,.38,0x47505a],
    ];
    const count = 16;
    for (let i=0; i<count; i++) {
      const a = (i/count-.5)*3.76;
      const b = a+3.76/count;
      for (const [v,w,color] of bands) {
        const tone = v === .078 && i%2 ? 0x686d72 : color;
        metal.patch(arc,a,v,b,w,tone,2);
      }
      metal.patch(arc,a+.021,.14,a+.048,.177,0xa49d8d);
    }
  }
}

// Three low-contrast rings with a small fouled-anchor silhouette.
function roundel(b: Brushwork, at: Brush, side: number) {
  const ring: Brush = (a,r) => at(Math.cos(a)*r, Math.sin(a)*r);
  for (const [a,r,color] of [[.73,1,0x874c49],[.36,.73,0xc6c6bd],[0,.36,0x38516d]]) {
    b.patch(ring,0,a,tau,r,color,32);
  }
  const anchor: Brush = (u,v) => {
    const q = at(u,v);
    q.y += side*.006;
    return q;
  };
  b.rule(anchor,0,-.71,0,.71,.083,ink);
  b.rule(anchor,-.36,.42,.36,.42,.09,ink);
  b.edge(anchor,[[-.55,-.37],[-.43,-.6],[0,-.76],[.43,-.6],[.55,-.37]],.087,ink);
  b.patch((a,r) => anchor(r*Math.cos(a),.73+r*Math.sin(a)),0,.078,tau,.157,ink,12);
}

function wingFinish(b: Brushwork, p: Planform) {
  for (const side of sides) {
    const top: Brush = (s,u) => {
      const v = pfPoint(p,s,u,1);
      v.x *= side;
      v.y += .007;
      return v;
    };
    b.patch(top,.177,.035,.99,.061,0x919ca1,9);
    b.patch(top,.182,.061,.99,.066,seam,9);
    b.patch(top,.21,.767,.936,.781,seam,10);
    for (const s of [.315,.5,.865]) b.patch(top,s,.082,s+.0026,.761,seam,1,9);
    b.edge(top,[[.215,.22],[.305,.22],[.305,.655],[.215,.655],[.215,.22]],.004,ink,6);
    for (let j=0; j<8; j++) b.patch(top,.228,.347+j*.025,.289,.354+j*.025,0x55636c,2);
    // Place the design in panel coordinates, correcting for taper and sweep.
    const centre = pfPoint(p,.688,.405,1);
    const badge: Brush = (u,v) => {
      const s = .688 + u*.42/(p.tipX-p.rootX);
      const lead = T.MathUtils.lerp(p.rootLE,p.tipLE,s);
      const chord = T.MathUtils.lerp(p.rootC,p.tipC,s);
      const q = pfPoint(p,s,(lead-centre.z+v*.42)/chord,side);
      q.x *= side;
      q.y += .011*side;
      return q;
    };
    roundel(b,badge,side);
  }
}

const letters = [
  [[0,0],[0,1],[.5,.36],[1,1],[1,0]],
  [[0,0],[.45,1],[.55,1],[1,0],[.82,.38],[.18,.38]],
  [[0,0],[0,1],[.8,1],[1,.82],[1,.64],[.8,.49],[0,.49],[.46,.49],[1,0]],
  [[.5,0],[.5,1]],
  [[0,0],[0,1],[1,0],[1,1]],
  [[1,0],[0,0],[0,.5],[.84,.5],[0,.5],[0,1],[1,1]],
] as [number,number][][];

function tailFinish(c: Ctx, b: Brushwork, distant: boolean) {
  const f = c.s.fins[0];
  const plan: Planform = {
    rootX:0, tipX:f.h, rootLE:c.zN-c.k*f.le0, tipLE:c.zN-c.k*f.le1,
    rootC:c.k*f.c0, tipC:c.k*f.c1, tc:f.tc,
  };
  for (const side of sides) {
    const fin: Brush = (u,v) => {
      const p = pfPoint(plan,v,u,side);
      return dot(p.y+side*.009, f.y+p.x, p.z);
    };
    b.patch(fin,.03,.915,.96,.993,0x485762,distant ? 3 : 10);
    b.patch(fin,.03,.888,.96,.907,edge,5);
    if (distant) continue;
    b.patch(fin,.047,.073,.064,.884,0x9ca4a7,1,9);
    b.patch(fin,.677,.098,.688,.695,seam,1,5);
    for (const [i,tint] of [0x3e5870,0xc7cdca,0x955451].entries()) {
      b.patch(fin,.276+i*.144,.773,.42+i*.144,.85,tint,3);
    }
    // Keep the words level in model space. They finish before the rudder cut.
    const field = (mid:number, level:number, w:number, h:number): Brush => (u,v) => {
      const y = level+v*h;
      const le = T.MathUtils.lerp(plan.rootLE,plan.tipLE,y);
      const length = T.MathUtils.lerp(plan.rootC,plan.tipC,y);
      return fin((le-mid+side*(u-.5)*w)/length,y);
    };
    const serial = field(-4.69,.42,.657,.132);
    b.label(serial,'18',-.1,0,1,1,ink);
    const title = field(-4.15,.206,1.15,.06);
    letters.forEach((path,i) => {
      b.edge((x,y) => title((i+x*.77)/5.77,y),path,.163,ink);
    });
    b.patch(fin,.2,.148,.52,.157,seam,6);
    for (let i=0; i<4; i++) b.patch(fin,.19+i*.043,.296,.215+i*.043,.31,edge);
  }
}

function sidePanels(c: Ctx, b: Brushwork) {
  for (const side of sides) {
    const curve = shoulder(side);
    const surface: Brush = (z,a) => {
      const p = ringPoint(sampleStation(curve,(c.zN-z)/c.Lb),side === 1 ? a : Math.PI-a);
      return dot(p.x+side*.007,p.y+.005,z);
    };
    b.edge(surface,[[.57,.53],[.4,.925],[-1.2,.925],[-1.5,.7],[-2.61,.7]],.015,seam,6);
    b.edge(surface,[[-2.99,.34],[-2.99,.89],[-3.17,1.06],[-4.09,1.06],[-4.24,.85],
      [-4.24,.34],[-2.99,.34]],.016,seam,5);
    b.patch(surface,-4.05,.47,-3.27,.594,0x465560,4);
    b.patch(surface,-4.01,.493,-3.32,.565,0xb9b9a4,4);
    for (let j=0; j<4; j++) {
      const z = -4.64-j*.14;
      b.patch(surface,z,.16,z-.045,.57,seam,1,4);
    }
    b.rule(surface,-5.48,.08,-5.48,1.3,.021,seam,8);
    b.rule(surface,-5.52,.08,-5.52,1.3,.012,edge,8);
  }
}

function cockpitPaint(c: Ctx, b: Brushwork) {
  for (const side of sides) {
    const face: Brush = (z,a) => {
      const p = ringPoint(sampleStation(c.s.body,(c.zN-z)/c.Lb),a);
      return dot(side*(p.x+.009),p.y,z);
    };
    const panel: Brush = (x,y) => face(4.36-side*x,y);
    b.edge(panel,[[-.51,.04],[-.51,.46],[.52,.46],[.52,.04],[-.51,.04]],.015,seam,6);
    b.label(panel,'18',-.374,.104,.53,.31,ink);
    b.patch(panel,.209,.19,.431,.223,edge);
    b.patch(panel,.209,.25,.431,.272,ink);
    b.patch(panel,.209,.31,.391,.339,ink);
    b.edge(face,[[3.65,.45],[3.46,.12],[3.27,.45],[3.65,.45]],.032,0x9c5950,3);
    b.rule(face,3.51,.34,3.41,.34,.046,0xd2b388);
    b.edge(face,[[2.96,-.03],[2.96,.28],[2.84,.42],[2.36,.42],[2.21,.15],[2.21,-.03],[2.96,-.03]],.014,seam,5);
    b.rule(face,1.99,.59,4.8,.59,.03,0x37434c,14);
    b.rule(face,2.14,.557,4.68,.557,.017,edge,12);
  }
}

export function finishRafaleM(c: Ctx, def: Parameters<typeof airPaint>[0], wing: Planform,
                             canopy: T.Group, gear: T.Group) {
  marineCoat(c,def);
  glazing(c,canopy);
  const near = new Part(), far = new Part();
  for (const side of sides) {
    for (const curve of [shoulder(side),fairing(side)]) {
      near.add(c.paint, loftBody(curve,c.Lb,c.zN,20,19),0xffffff);
      far.add(c.paint, loftBody(curve,c.Lb,c.zN,7,6),0xffffff);
    }
  }
  const trim = new Brushwork(), metal = new Brushwork(), distant = new Brushwork();
  skirts(c,gear,trim);
  collars(c,metal);
  wingFinish(trim,wing);
  cockpitPaint(c,trim);
  sidePanels(c,trim);
  tailFinish(c,trim,false);
  tailFinish(c,distant,true);
  trim.bake(near);
  metal.bake(near,true);
  distant.bake(far);
  near.build(c.near);
  far.build(c.far,false);
}
