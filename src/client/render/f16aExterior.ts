/** A2-008 • F-16A. Decorative exhibition paint on M17's existing single-seat mesh.
 * All coordinates sample the client art, including the low-detail silhouette.
 * No external textures, per-frame callback or state outside this prototype. */
import * as T from 'three';
import type { Ctx } from './models_air';
import { pfPoint, ringPoint, sampleStation, type Planform } from './airkit';
import { Brushwork, dot, finish, type Brush } from './studioBrush';

const ink = 0x152943, slate = 0x354e69, pale = 0xe9eddf, gold = 0xf2a139;
const seam = 0x485663, rim = 0x91a1aa;
const sides = [-1, 1] as const;

function paint(owner: T.Object3D, brush: Brushwork, metal = false) {
  const mesh = new T.Mesh(brush.geometry(), finish(metal));
  mesh.receiveShadow = true;
  owner.add(mesh);
}

function bodyAt(c: Ctx, f: number, angle: number, lift: number) {
  const q = ringPoint(sampleStation(c.s.body, f), angle);
  q.x += Math.cos(angle) * lift;
  q.y += Math.sin(angle) * lift;
  q.z = c.zN - c.Lb * f;
  return q;
}

// The bird faces the nose on both sides. Only the reading direction of the numerals changes.
function tail(c: Ctx, art: Brushwork, distant: boolean) {
  const f = c.s.fins[0];
  const plan: Planform = {
    rootX: 0, tipX: f.h, rootLE: c.zN - f.le0 * c.k, tipLE: c.zN - f.le1 * c.k,
    rootC: f.c0 * c.k, tipC: f.c1 * c.k, tc: f.tc,
  };
  for (const side of sides) {
    const sheet = (lift: number): Brush => (u, v) => {
      const q = pfPoint(plan, v, u, 1);
      return dot(side * (q.y + lift), f.y + q.x, q.z);
    };
    const base = sheet(distant ? .021 : .009);
    const n = distant ? 2 : 9;
    art.patch(base, .018, .845, .979, .992, slate, n, 1, ink);
    art.patch(base, .018, .815, .652, .845, gold, n);
    art.patch(base, .018, .39, .652, .815, 0x1c3551, n, distant ? 2 : 6);
    art.patch(base, .018, .367, .652, .39, pale, n);
    art.patch(base, .018, .14, .082, .367, ink, 1, distant ? 1 : 3);
    if (!distant) art.patch(base, .018, .055, .65, .08, seam, n);
    if (distant) {
      const mark = sheet(.039);
      art.tri(mark(.13,.59),mark(.24,.72),mark(.58,.75),pale);
      art.quad(mark(.13,.59),mark(.58,.75),mark(.32,.552),mark(.26,.46),pale);
      art.tri(mark(.23,.54),mark(.56,.595),mark(.26,.48),pale);
      art.tri(mark(.155,.63),mark(.093,.56),mark(.208,.576),gold);
      art.tri(sheet(.051)(.189,.65),sheet(.051)(.44,.694),sheet(.051)(.256,.605),ink);
      art.patch(base,.203,.205,.56,.261,slate,2);
      continue;
    }

    // Layer the folded feathers and hooked beak inside the fixed part of the fin.
    const bird = sheet(.021);
    art.tri(bird(.126,.598), bird(.23,.725), bird(.583,.752), pale);
    art.quad(bird(.126,.598), bird(.583,.752), bird(.362,.59), bird(.266,.482), pale);
    art.tri(bird(.342,.622), bird(.624,.69), bird(.299,.548), 0xb6c8cf);
    art.tri(bird(.315,.544), bird(.571,.6), bird(.236,.454), pale);
    art.tri(bird(.16,.616), bird(.093,.555), bird(.237,.574), gold);
    art.tri(bird(.093,.555), bird(.12,.505), bird(.151,.576), gold);
    const eye = sheet(.029);
    art.tri(eye(.19,.647), eye(.44,.694), eye(.256,.605), ink);
    art.patch(sheet(.034), .247,.639,.279,.659, gold);
    const read: Brush = (u,v) => bird(side > 0 ? u : .753-u,v);
    art.label(read, '008', .213,.177,.368,.144, ink);
    art.patch(base, .107,.192,.175,.211, gold, 2);
    art.patch(base, .107,.225,.175,.237, seam, 2);
    art.rule(base, .12,.112,.64,.112,.007, seam, 6);
    art.rule(base, .63,.125,.63,.336,.006, seam, 4);
    for (let i=0;i<5;i++) art.patch(base, .72+i*.044,.871,.741+i*.044,.892, rim);
  }
}

function wings(plan: Planform, art: Brushwork, distant: boolean) {
  for (const side of sides) {
    const at = (face: 1 | -1, lift: number): Brush => (u,v) => {
      const q = pfPoint(plan,u,v,face);
      q.x *= side;
      q.y += lift * face;
      return q;
    };
    for (const face of sides) {
      const surface = at(face, distant ? .019 : .008);
      // Split the tip into a swept field and a narrow return. Stay clear of the lamp and hinge.
      const stripe: Brush = (u,v) => surface(u + .089 * (1-v), v);
      art.patch(stripe,.802,.033,.829,.989, gold, 1, distant ? 2 : 7);
      art.patch(stripe,.829,.033,.847,.989, pale, 1, distant ? 2 : 7);
      art.patch(stripe,.847,.033,.906,.989, ink, 1, distant ? 2 : 7);
      if (!distant) art.patch(surface,.071,.009,.893,.043, rim, 9, 1, seam);
      if (distant || face < 0) continue;
      art.patch(surface,.125,.684,.616,.699, seam, 8);
      art.patch(surface,.125,.667,.616,.677, rim, 8);
      art.rule(surface,.62,.082,.62,.688,.003, seam, 8);
      art.rule(surface,.21,.108,.21,.67,.004, seam, 8);
      art.rule(surface,.21,.108,.61,.108,.004, seam, 6);
      for (const u of [.153,.36,.57]) {
        art.patch(surface,u,.692,u+.021,.714, ink);
        art.patch(surface,u+.004,.685,u+.016,.694, pale);
      }
      // Chamfered access panel, away from the existing wing insignia.
      art.edge(surface,[[.276,.275],[.369,.275],[.388,.3],[.388,.446],[.369,.47],
        [.276,.47],[.258,.446],[.258,.3],[.276,.275]],.0038,seam,3);
      for (const u of [.279,.353]) art.patch(surface,u,.304,u+.016,.316,rim);
    }
  }
}

// Use the prototype's existing outer surface throughout. The last narrow band is brushed trim.
function collar(c: Ctx, art: Brushwork, distant: boolean) {
  const skin: Brush = (u,v) => {
    const a = u * Math.PI * 2;
    const q = bodyAt(c, v, a, .012);
    const r = c.s.noz[0].r * (1.078 + (1-v)*1.84);
    const y = q.y - c.s.noz[0].y;
    const scale = Math.max(1,r/Math.hypot(q.x,y));
    q.x *= scale;
    q.y = c.s.noz[0].y + y*scale;
    return q;
  };
  const n = distant ? 14 : 36;
  if (!distant) art.patch(skin,0,.971,1,.979, seam,n);
  art.patch(skin,0,.979,1,.983, rim,n);
  art.patch(skin,0,.983,1,.998, 0x455468,n,1,0x897964);
  if (!distant) {
    const join: Brush = (u,v) => {
      const q = skin(u,v);
      q.x *= 1.009;
      q.y *= 1.009;
      return q;
    };
    for (let i=0;i<n;i+=2) {
      art.patch(join,i/n,.984,(i+.13)/n,.997,0x2a333b);
      art.patch(join,(i+.81)/n,.985,(i+1.07)/n,.988,0xbdb8a7);
    }
  }
}

// Fill the daylight gap between the two existing painted shells. The short ridge
// at the tail breaks up the abrupt junction between the flat fin and the back.
function fairings(c: Ctx, art: Brushwork, distant: boolean) {
  for (const side of sides) {
    const chin: Brush = (u,v) => dot(side*(.174 + .105*v - .05*u), -.323-.424*v+.065*u, 3.44-1.48*u+.03*v);
    art.patch(chin,0,0,1,1,0x738393,2,1,0x465260);
    const ridge: Brush = (u,v) => {
      const z = -1.43 - 2.38*u;
      const width = .194*Math.sin(Math.PI*u);
      const top = sampleStation(c.s.body,(c.zN-z)/c.Lb).t;
      const crest = top + .399*u*u - .042;
      return dot(side*width*(1-v),T.MathUtils.lerp(top-.072,crest,v*v),z);
    };
    art.patch(ridge,0,0,1,1,0x656f77,distant?4:12,distant?1:4);
    if (distant) {
      const band: Brush = (u,v) => {
        const q = bodyAt(c,u,v,.027);
        q.x *= side;
        return q;
      };
      art.patch(band,.169,.311,.392,.424,ink,4);
      art.patch(band,.169,.246,.392,.311,gold,4);
      art.tri(band(.169,.246),band(.169,.424),band(.128,.28),ink);
      continue;
    }
    const sidePaint: Brush = (u,v) => {
      const q = bodyAt(c,u,v,.01);
      q.x *= side;
      return q;
    };
    art.patch(sidePaint,.169,.302,.392,.424,ink,16,1,slate);
    art.patch(sidePaint,.169,.246,.392,.294,gold,16);
    art.tri(sidePaint(.169,.246),sidePaint(.169,.424),sidePaint(.128,.28),ink);
    art.tri(sidePaint(.392,.246),sidePaint(.417,.424),sidePaint(.392,.424),slate);
    art.patch(sidePaint,.211,-.053,.226,.03,seam,2);
    art.patch(sidePaint,.229,-.053,.239,.03,rim,2);
    for (let i=0;i<4;i++) art.patch(sidePaint,.317+i*.008,.05,.32+i*.008,.127,slate);
    art.patch(sidePaint,.384,.08,.39,.206,gold);
    art.tri(sidePaint(.39,.08),sidePaint(.404,.14),sidePaint(.39,.206),gold);
  }
  art.quad(dot(-.174,-.323,3.44),dot(.174,-.323,3.44),
    dot(.279,-.747,3.47),dot(-.279,-.747,3.47),slate,ink);
}

function glazing(canopy: T.Object3D) {
  const hinge = canopy.children.find(o=>o.userData.role==='canopyHinge');
  const glass = hinge?.children.find((o): o is T.Mesh<T.BufferGeometry,T.MeshPhysicalMaterial> =>
    o instanceof T.Mesh && o.material instanceof T.MeshPhysicalMaterial && o.material.transparent);
  if (!hinge || !glass) return;
  const film = glass.material.clone();
  film.color.setHex(0x799696);
  film.opacity=.68;
  film.roughness=.13;
  glass.material=film;
  // Follow the actual rim vertices, including its taper and the moving pivot.
  const pos=glass.geometry.attributes.position;
  const edge = new Brushwork();
  const rail = new Map<number,T.Vector3>();
  for (let i=0;i<pos.count;i++) {
    const q=new T.Vector3().fromBufferAttribute(pos,i);
    if (q.x > (rail.get(q.z)?.x ?? 0)) rail.set(q.z,q);
  }
  const path=[...rail.values()].sort((a,b)=>b.z-a.z);
  if (path.length < 2) return;
  for (const side of sides) {
    const strip: Brush = (i,v) => {
      const q = path[Math.round(i)];
      return dot(side*(q.x+.015+.017*Math.sin(Math.PI*v)),q.y-.018+.102*v,q.z);
    };
    const end=path.length-1;
    edge.patch(strip,0,0,end,.72,ink,end,2,slate);
    edge.patch(strip,0,.72,end,.86,0xb1bcbc,end);
    edge.patch(strip,0,.86,end,1,ink,end);
    for (const i of [4,5,15,16]) if (i<end) edge.patch(strip,i,.22,i+1,.42,gold);
  }
  // Close the painted lip at both ends, using the end rows of the same pane.
  for (const z of [path[0].z,path[path.length-1].z]) {
    const border:T.Vector3[]=[];
    for (let i=0;i<pos.count;i++) if (pos.getZ(i)===z) border.push(new T.Vector3().fromBufferAttribute(pos,i));
    const offset = z===path[0].z ? .018 : -.018;
    for (let i=1;i<border.length;i++) {
      const a=border[i-1],b=border[i];
      edge.quad(a,b,b.clone().add(dot(0,-.032,offset)),a.clone().add(dot(0,-.032,offset)),slate,ink);
    }
  }
  paint(hinge,edge);
}

function doorFinish(c: Ctx, wing: Planform, gear: T.Object3D, art: Brushwork) {
  // Both display meshes use the same inset path. A wheel swinging straight
  // forward used to emerge through the top of the thin wing as it folded.
  for (const leg of [...gear.children,...c.far.children]) {
    if (leg.userData.role!=='gleg') continue;
    if (leg.position.x) {
      leg.userData.ax = [.8,0,.6*Math.sign(leg.position.x)];
    } else {
      // Keep the deployed wheel centre unchanged and tuck the art behind the chin.
      leg.position.y+=.4;
      for (const piece of leg.children) piece.position.y-=.4;
      leg.userData.ang=1.65;
    }
  }
  for (const door of gear.children) {
    if (door.userData.role!=='gdoor') continue;
    const out = -Math.sign(door.userData.ang);
    const nose = Math.abs(door.position.x)<.5;
    const width = nose ? .32 : .45;
    const length = nose ? 1.2 : 1.6;
    if (nose) door.scale.y=.82;
    else if (Math.abs(door.position.x)>1.4) {
      // Keep the outer hinge under the swept leading edge.
      door.scale.z=.79;
      door.position.z-=.16;
    } else {
      door.rotation.z = out*.54;
      door.scale.y = .65;
      // End the inner leaf behind the swept path of the folded leg.
      door.scale.z = .63;
      door.position.z -= .308;
      continue; // The inner surface already has ribs and a lip.
    }
    const panel = new Brushwork();
    const face: Brush = (u,v)=>dot(out*.0175,-v*width,(u-.5)*length);
    panel.edge(face,[[.052,.11],[.899,.11],[.948,.26],[.948,.89],[.052,.89],[.052,.11]],.025,seam);
    panel.patch(face,.052,.79,.948,.86,slate);
    panel.patch(face,.095,.8,.232,.855,gold);
    for (const u of [.17,.77]) panel.patch(face,u,.15,u+.058,.24,rim);
    paint(door,panel);
  }
  // Narrow seam painted along the lower faceted cheek, clear of its opaque front.
  const nose: Brush = (x,t) => {
    const bend = Math.abs(x);
    const from = dot(x*.278, -1.319+.054*bend,3.427+.039*bend);
    const to = dot(x*.244,-1.189+.052*bend,c.zN-.38*c.Lb);
    return from.lerp(to,t);
  };
  art.edge(nose,[[-.88,.14],[.88,.14],[.88,.86],[-.88,.86],[-.88,.14]],.036,slate,4);
  art.rule(nose,0,.14,0,.86,.04,seam,4);
  // The original hinged leaves hide at closure. Keep flush outlines on the fixed skin.
  for (const side of sides) {
    const well: Brush = (x,z) => {
      const u=(x-wing.rootX)/(wing.tipX-wing.rootX);
      const le=T.MathUtils.lerp(wing.rootLE,wing.tipLE,u);
      const chord=T.MathUtils.lerp(wing.rootC,wing.tipC,u);
      const q=pfPoint(wing,u,(le-z)/chord,-1);
      q.x*=side; q.y-=.009;
      return q;
    };
    art.edge(well,[[.805,-1.545],[1.55,-1.545],[1.607,-1.48],[1.607,-.34],[1.23,-.14],[.805,-.14],[.805,-1.545]],.019,0x88969e,5);
    art.rule(well,1.178,-1.53,1.178,-.161,.017,slate,6);
    for (const z of [-1.379,-.544]) art.patch(well,1.46,z,1.528,z+.042,rim);
  }
}

export function f16aExterior(c: Ctx, wing: Planform, gear: T.Object3D, canopy: T.Object3D) {
  const near = new Brushwork(), far = new Brushwork(), metal = new Brushwork();
  for (const art of [near,far]) {
    const distant=art===far;
    tail(c,art,distant);
    wings(wing,art,distant);
    fairings(c,art,distant);
    collar(c,distant ? far : metal,distant);
  }
  glazing(canopy);
  doorFinish(c,wing,gear,near);
  paint(c.near,near);
  paint(c.near,metal,true);
  paint(c.far,far);
}
