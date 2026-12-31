// A2-014 • F-4E exterior, built once in the shared M18 client model factory.
// All dimensions follow the existing artwork. No simulation values or store nodes are edited.
import * as T from 'three';
import type { AirSpec, Ctx } from './models_air';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { loftBody, pfPoint, type Planform, ringPoint, sampleStation } from './airkit';
import { Brushwork, dot, finish, type Brush } from './studioBrush';
import { windscreen } from './serviceBays';
import { Part } from './kit';

const slate = 0x52606b, deep = 0x35404b, silver = 0x94a0a7, chalk = 0xc3cbd0;
const joint = 0x252e30, satin = 0x879695;
const tau = 2 * Math.PI;
type Side = -1 | 1;
const sides = [-1, 1] as const;

function bake(parent: T.Object3D, name: string, art: Brushwork, metal = false) {
  if (!art.p.length) return;
  const skin = new T.Mesh(art.geometry(), finish(metal));
  skin.name = name;
  parent.add(skin);
}

// The stock grey nose cap intersects the first camouflaged triangles at the tip.
// Continue the same loft in charcoal with a rounded lower contour and a recessed-looking seam.
function nose(batch: Part, spec: AirSpec, scale: number, art: Brushwork, far: boolean) {
  const surface = spec.body.map(s => ({
    ...s, w: s.w + .018, t: s.t + .016, b: s.b + .019 + (s.f > .03 && s.f < .14 ? .086 : 0)
  }));
  const length = scale * spec.L;
  const noseZ = spec.L / 2 + .012;
  const cap = loftBody(surface, length, noseZ, far ? 10 : 32, far ? 4 : 15, {to: .142});
  batch.add(finish(),cap,0x303943);
  if (far) return;
  const at: Brush = (u,v) => {
    const section = sampleStation(surface, u);
    const q = ringPoint(section, tau * v);
    q.x += .005 * Math.cos(tau * v);
    q.y += .005 * Math.sin(tau * v);
    q.z = noseZ - u * length;
    return q;
  };
  art.patch(at,.138,0,.139,1,0x66716b,1,36);
  art.patch(at,.139,0,.142,1,joint,1,36);
  for (const side of sides) {
    const y = side > 0 ? 0 : .5;
    for (const v of [y-.066,y,y+.066]) art.patch(at,.132,v-.004,.135,v+.004,satin,1,2);
  }
}

// Project the insignia and the outlines onto the same curved surfaces as the existing skin.
function innerWing(spec: AirSpec, scale: number) {
  const w = spec.wings[0];
  const wing: Planform = {
    rootX: w.x0, tipX: w.x1, rootY: w.y0, tipY: w.y1,
    rootLE: spec.L/2-w.le0*scale, tipLE: spec.L/2-w.le1*scale,
    rootC: w.c0*scale, tipC: w.c1*scale, tc: w.tc
  };
  return (x: number,z: number,face: Side) => {
    const s = (Math.abs(x)-w.x0)/(w.x1-w.x0);
    const c = (T.MathUtils.lerp(wing.rootLE,wing.tipLE,s)-z)/T.MathUtils.lerp(wing.rootC,wing.tipC,s);
    return dot(x,pfPoint(wing,s,c,face).y + face*.007,z);
  };
}

function insignia(near: T.Object3D, material: T.Material, wing: ReturnType<typeof innerWing>) {
  const shell = near.getObjectByName('fixed-exterior');
  if (!shell) return;
  shell.updateWorldMatrix(true,true);
  const ray = new T.Raycaster(), patches: T.PlaneGeometry[] = [];
  for (const side of sides) {
    // The shoulder emblem is forward of the wing. Avoid projecting onto the wing root.
    const patch = new T.PlaneGeometry(.92,.92,3,10);
    const p = patch.attributes.position;
    for (let i=0; i<p.count; i++) {
      const y = p.getY(i) - .12, z = 1.72 - side * p.getX(i);
      ray.set(dot(side * 2,y,z),dot(-side,0,0));
      const hit = ray.intersectObject(shell,true)[0];
      if (!hit) return;
      p.setXYZ(i,hit.point.x + .009 * side,y,z);
    }
    patch.computeVertexNormals();
    const size = side > 0 ? 1.34 : 1.07;
    const star = new T.PlaneGeometry(size,size,4,5);
    const v = star.attributes.position;
    for (let i=0; i<v.count; i++) {
      const point = wing(side*3.18+v.getX(i),(side>0 ? -2.12 : -3.09)-side*v.getY(i),side);
      v.setXYZ(i,point.x,point.y,point.z);
    }
    star.computeVertexNormals();
    patches.push(patch,star);
  }
  const stamps = new T.Mesh(mergeGeometries(patches),material);
  stamps.name = 'f4e-insignia';
  near.add(stamps);
}

function finishPanels(art: Brushwork, spec: AirSpec, scale: number, far: boolean) {
  const z = (station: number) => spec.L/2 - scale * station;
  const fin = spec.fins[0], [inner, outer] = spec.wings;
  const plan = (w: typeof fin | typeof outer, span: number): Planform => ({
    rootX: 0, tipX: span, rootLE: z(w.le0), tipLE: z(w.le1),
    rootC: w.c0*scale, tipC: w.c1*scale, tc: w.tc
  });
  const tail = plan(fin,fin.h), tip = plan(outer,outer.x1), angle = outer.crank!;
  for (const side of sides) {
    const face = (u: number,v: number,lift = .009) => {
      const p = pfPoint(tail,v,u,1);
      return dot((p.y + lift) * side,p.x + fin.y,p.z);
    };
    const steps = far ? 4 : 11;
    art.patch(face,.01,.836,.994,.982,slate,steps,1,deep);
    art.patch(face,.01,.797,.994,.836,silver,steps,1);
    if (!far) {
      art.patch(face,.01,.784,.994,.797,chalk,steps,1);
      art.patch(face,.01,.982,.97,1,joint,steps,1);
      // Read left to right on either cheek of the fin. Keep clear of the movable rudder.
      const stencil: Brush = (u,v) => {
        const lead = T.MathUtils.lerp(tail.rootLE,tail.tipLE,v);
        const chord = T.MathUtils.lerp(tail.rootC,tail.tipC,v);
        return face((lead + 6.47 + side * u)/chord,v,.014);
      };
      art.label(stencil,'0',-.49,.292,.348,.164,0x293039);
      art.label(stencil,'1',-.28,.292,.348,.164,0x293039);
      art.label(stencil,'4',.13,.292,.348,.164,0x293039);
      art.rule(stencil,-.51,.258,.505,.258,.008,deep,10);
      // An original two-stroke flying-bird emblem across the dark tip flash.
      const bird: Brush = (u,v) => face(.5 + u * side,v,.021);
      art.tri(bird(-.36,.952),bird(-.035,.922),bird(.026,.855),chalk);
      art.tri(bird(.026,.855),bird(-.035,.922),bird(.29,.958),chalk);
      art.tri(bird(-.13,.894),bird(.026,.855),bird(-.038,.898),silver);
      art.patch(face,.656,.109,.666,.526,joint,1,7);
      art.patch(face,.12,.575,.91,.581,0x40483e,12,1);
      for (const x of [.145,.38,.61,.86]) art.patch(face,x,.592,x+.015,.604,satin);
    }
    for (const skin of sides) {
      const top: Brush = (span,c) => {
        const p = pfPoint(tip,span,c,skin);
        p.y += skin * (far ? .008 : .005);
        return dot(side*(inner.x1+p.x*Math.cos(angle)-p.y*Math.sin(angle)),
          (inner.y1 ?? 0)+p.x*Math.sin(angle)+p.y*Math.cos(angle),p.z);
      };
      art.patch(top,.916,.016,.988,.986,slate,1,steps,deep);
      art.patch(top,.889,.016,.916,.986,silver,1,steps);
      if (far) continue;
      art.patch(top,.87,.016,.889,.986,chalk,1,steps);
      art.patch(top,.007,.064,.021,.976,joint,1,14);
      art.patch(top,.021,.064,.032,.976,0x859081,1,14);
      art.patch(top,.051,.719,.858,.734,joint,7,1);
      art.patch(top,.063,.09,.852,.1,0x717968,7,1);
      for (const h of [.17,.48,.79]) {
        art.patch(top,h-.026,.68,h+.026,.718,0x485048);
        art.patch(top,h-.019,.687,h+.019,.701,satin);
      }
    }
  }
}

// Decorative foil on the outside of the fixed cuffs. The existing end faces remain visible.
function cuffs(art: Brushwork, spec: AirSpec, scale: number) {
  const trim = spec.noz[0];
  const z = spec.L/2 - trim.zf*scale;
  const steel = [0x746c63,0x69767b,0x646771,0x827868,0x5d656b];
  for (const side of sides) {
    const band: Brush = (a,v) => {
      const r = trim.r*(1.09 + v*.078);
      return dot(side*trim.x + r*Math.cos(a),trim.y+r*Math.sin(a),z + v*.66);
    };
    for (let i=0; i<32; i++) {
      const a = tau*i/32, b = tau*(i+1)/32;
      art.patch(band,a,.015,b,.076,joint);
      art.patch(band,a,.076,b,.133,0xabb1ae,1,1,0x585953);
      art.patch(band,a,.133,b,.645,steel[i%steel.length],1,1,0x434d56);
      art.patch(band,a,.645,b,.68,joint);
      art.patch(band,a,.68,b,.84,0x928775,1,1,0x666865);
    }
  }
}

// Trace the visible outlines left on the belly when M18 hides the folded leaves.
// Each small edge stripe is a child of its existing door, with no independent motion.
function wheelDoors(root: T.Object3D, art: Brushwork, spec: AirSpec, scale: number, wing: ReturnType<typeof innerWing>) {
  const doors: T.Object3D[] = [];
  root.traverse(o => { if (o.userData.role === 'gdoor') doors.push(o); });
  for (const door of doors) {
    const {x,z} = door.position, nose = Math.abs(x)<1;
    const sign = -Math.sign(door.userData.ang);
    const width = nose ? .32 : .45, half = nose ? .6 : .8;
    const trace: Brush = (u,v) => {
      const px = x - sign*u, pz = z+v;
      if (nose) {
        const q = sampleStation(spec.body,(spec.L/2-pz)/(spec.L*scale));
        const n = q.nb ?? q.n ?? 2.2;
        const y = (q.y ?? 0)-q.b*Math.max(0,1-Math.abs(px/q.w)**n)**(1/n);
        return dot(px,y-.009,pz);
      }
      return wing(px,pz,-1);
    };
    art.edge(trace,[[width,-half],[.06,-half],[0,.06-half],[0,half-.06],[.06,half],[width,half]],.024,0x98a3aa,6);
    for (const v of [-.61,0,.61]) art.patch(trace,.015,half*v-.039,.052,half*v+.039,0xb9b9a7);
    if (sign>0) art.rule(trace,width,-half,width,half,.021,0x7e8a80,10);
    const edge = new Brushwork();
    const leaf: Brush = (u,v) => dot(sign*.017,-u*width,v*half);
    edge.patch(leaf,.805,-.955,.954,.955,deep);
    edge.patch(leaf,.737,-.955,.805,.955,chalk);
    edge.patch(leaf,.805,-.92,.954,-.42,silver);
    for (const v of [-.82,.82]) edge.patch(leaf,.19,v-.043,.32,v+.043,satin);
    bake(door,'f4e-leaf-paint',edge);
  }
}

// Split the common model at the existing bows. The original glass and its metal strips
// are cut together, so a strip can never remain suspended across an open cockpit.
function tandem(canopy: T.Group, spec: AirSpec, scale: number) {
  const hinge = canopy.children.find(o => o.userData.role === 'canopyHinge') as T.Group;
  if (!hinge) return;
  const pane = hinge.children.find(o => o instanceof T.Mesh && o.material.isMeshPhysicalMaterial) as
    T.Mesh<T.BufferGeometry,T.MeshPhysicalMaterial> | undefined;
  if (!pane) return;
  const {zf0,zf1,bows} = spec.canopy;
  const length = (zf1-zf0)*scale;
  const front = spec.L/2 - zf0*scale - hinge.position.z;
  const cut = (u: number) => front - u*length;
  // Ease out the rear shoulder just over the protruding headrest. Keep the sill fixed.
  for (const child of hinge.children) {
    if (!(child instanceof T.Mesh)) continue;
    child.geometry = child.geometry.clone();
    const p = child.geometry.attributes.position;
    for (let i=0; i<p.count; i++) {
      const u = (front-p.getZ(i))/length;
      const bump = Math.exp(-(((u-.728)/.142)**2));
      p.setY(i,p.getY(i)+.195*bump*T.MathUtils.smoothstep(p.getY(i),-.05,.34));
    }
    child.geometry.computeVertexNormals();
    child.geometry.computeBoundingSphere();
  }
  pane.material = pane.material.clone();
  pane.material.color.setHex(0x788e97);
  pane.material.roughness = .146;
  pane.material.opacity = .54;
  pane.material.side = T.DoubleSide;
  pane.material.depthWrite = false;
  pane.material.forceSinglePass = true;

  const samples = pane.geometry.attributes.position;
  // The M18 glass uses 22 strips over 18 half-hoop segments. Read the artist's actual surface.
  if (samples.count !== 23*19) return;
  const seal: Brush = (u,v) => {
    const i = Math.min(21,Math.floor(u*22)), j = Math.min(17,Math.floor(v*18));
    const point = (row: number) => {
      const k = row*19+j;
      return new T.Vector3().fromBufferAttribute(samples,k)
        .lerp(new T.Vector3().fromBufferAttribute(samples,k+1),v*18-j);
    };
    const p = point(i).lerp(point(i+1),u*22-i);
    p.x += .027*Math.cos(Math.PI*v);
    p.y += .027*Math.sin(Math.PI*v);
    return p;
  };
  const rim = new Brushwork();
  for (const u of [...bows,.842]) {
    rim.patch(seal,u-.01,0,u-.006,1,joint,1,18);
    rim.patch(seal,u-.006,0,u+.005,1,0x47525b,1,18);
    rim.patch(seal,u+.005,0,u+.009,1,0xa2acaf,1,18);
  }
  // Narrow return on the cut edge of each moving leaf.
  for (const u of [bows[0]+.013,bows[1]-.019,bows[2]+.013]) {
    rim.patch(seal,u,0,u+.006,1,0x323f40,1,18);
  }
  for (const v of [.042,.958]) {
    rim.patch(seal,.09,v-.02,.88,v+.02,joint,26,1);
    rim.patch(seal,.09,v+.02,.88,v+.027,satin,26,1);
  }
  // Batch opaque rail hardware before clipping, leaving only glass and trim per segment.
  const hardware = new Part(.2);
  for (const mesh of [...hinge.children]) {
    if (!(mesh instanceof T.Mesh) || mesh === pane) continue;
    hardware.add(finish(),mesh.geometry,mesh.material.color.getHex());
    hinge.remove(mesh);
  }
  rim.bake(hardware);
  hardware.build(hinge,false);
  const separate = (u: number,name: string) => {
    windscreen(hinge,canopy,cut(u));
    const panel = canopy.children[canopy.children.length-1];
    panel.name = name;
    return panel;
  };
  separate(bows[0]+.012,'f4e-fixed-glass');
  const forward = separate(bows[1]-.012,'f4e-front');
  separate(bows[2]+.012,'f4e-bridge');
  // Anchor the forward leaf at the crown. Its lower edge sweeps clear of the fixed bow.
  const axis = dot(0,.54,cut(bows[1]-.012));
  forward.position.add(axis);
  for (const child of forward.children) child.position.sub(axis);
  forward.userData.role = 'f4eFront';
}

export function finishF4E(c: Ctx, canopy: T.Group, markings: T.Material) {
  const wing = innerWing(c.s,c.k);
  const metal = new Brushwork();
  insignia(c.near,markings,wing);
  cuffs(metal,c.s,c.k);
  bake(c.near,'f4e-outer-cuffs',metal,true);
  for (const far of [false,true]) {
    const batch = new Part(.2), art = new Brushwork();
    nose(batch,c.s,c.k,art,far);
    finishPanels(art,c.s,c.k,far);
    if (!far) wheelDoors(c.near,art,c.s,c.k,wing);
    art.bake(batch);
    const layer = new T.Group();
    layer.name = far ? 'f4e-distance-colour' : 'f4e-painted-panels';
    batch.build(layer,false);
    (far ? c.far : c.near).add(layer);
  }
  tandem(canopy,c.s,c.k);
}
