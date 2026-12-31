// 钢铁前线 · 发动机尾段三维模型：涡轮叶片、加力燃烧室、鱼鳞片喷口、矢量喷口
// Steel Horizon — engine aft-section models (three.js).
//
// One call builds what you see looking up the tailpipe of one engine:
//   last turbine stage (individual twisted blades) + exit struts + tail cone,
//   afterburner duct with corrugated cooling liner, V-gutter flameholder rings,
//   fuel spray rings, convergent/divergent petals with seals (morph target
//   `petalOpen`, same name the game already animates), external actuators and
//   sync ring, outer shroud with panel seams and rivet rows.
// Variants by `kind`: cd, cd_long, cd_serrated, cd_iris (turbojet), cd_reverser,
// tvc_round (canted single-plane vectoring), 2d (F-22 style rectangular pitch
// vectoring), swivel (Pegasus four-nozzle), plain (no AB tailpipe), mixer
// (lobed mixer, no AB), fan (separate-flow turbofan), slot (buried, flat).
//
// Conventions match the game: metres, +Z = nose, the nozzle exit points to −Z,
// origin at the nozzle's attachment plane on the engine axis. Shared
// MeshStandardMaterials with vertex colours, merged per material.
// Returns a THREE.Group with userData.role = 'noz:cd:<side>' or 'noz:tvc:<side>'
// and userData.engine = handles used by updateEngineAft().

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BY_ID, ENGINE_CLASSES } from './engineData.js';

const TAU = Math.PI * 2;

// ---------------------------------------------------------------- materials
const MAT = {};
function mat(name) {
  if (MAT[name]) return MAT[name];
  const base = { vertexColors: true, side: THREE.DoubleSide }; // tailpipe interiors are seen from behind
  const m = {
    metal: () => new THREE.MeshStandardMaterial({ ...base, roughness: .42, metalness: .85 }),
    burnt: () => new THREE.MeshStandardMaterial({ ...base, roughness: .55, metalness: .7 }),
    dark: () => new THREE.MeshStandardMaterial({ ...base, roughness: .8, metalness: .35 }),
    paint: () => new THREE.MeshStandardMaterial({ ...base, roughness: .6, metalness: .15 }),
    rivet: () => new THREE.MeshStandardMaterial({ color: 0x8a8f94, roughness: .4, metalness: .8 }),
    hot: () => { const x = new THREE.MeshStandardMaterial({ ...base, roughness: .5, metalness: .6, emissive: 0xff6a20, emissiveIntensity: 0 }); x.userData.glow = true; return x; },
  }[name]();
  m.name = 'engine:' + name;
  return (MAT[name] = m);
}

// ---------------------------------------------------------------- builders
class Bucket { // geometry per material, merged at the end
  constructor() { this.g = {}; }
  add(name, geo, color) {
    if (color !== undefined) paint(geo, color);
    (this.g[name] ??= []).push(geo.index ? geo.toNonIndexed() : geo);
    return geo;
  }
  build(parent) {
    for (const [name, list] of Object.entries(this.g)) {
      const m = new THREE.Mesh(mergeGeometries(list.map(g => { g.deleteAttribute('uv'); return g; })), mat(name));
      m.name = 'eng-' + name; parent.add(m);
    }
  }
}
function paint(geo, color) {
  const c = new THREE.Color(color), n = geo.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); return geo;
}
/** Paint by a function of the vertex position (heat tint, soot). */
function paintBy(geo, f) {
  const p = geo.attributes.position, a = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { f(c, p.getX(i), p.getY(i), p.getZ(i)); a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); return geo;
}
/** Lathe around Z: pts [[z, r], ...], open ends. */
function lathe(pts, seg, phase = 0) {
  const g = new THREE.LatheGeometry(pts.map(([z, r]) => new THREE.Vector2(r, z)), seg, phase);
  g.rotateX(Math.PI / 2); // lathe axis Y → Z (y→z, z→-y)
  // LatheGeometry maps Vector2(x=r, y=z) to (r cos, z, r sin); after rotateX(90°): (r cos, -r sin, z)
  return g;
}
const heat = (c, z, L) => { // straw → blue → grey gradient along the hot section (z negative toward exit)
  const t = THREE.MathUtils.clamp(-z / L, 0, 1);
  const straw = new THREE.Color(0x8c7a52), blue = new THREE.Color(0x4a5a78), grey = new THREE.Color(0x5e6064);
  return t < .5 ? c.copy(straw).lerp(blue, t * 2) : c.copy(blue).lerp(grey, (t - .5) * 2);
};

// ------------------------------------------------------------- dimensions
/** Default exit radius / length when the game spec does not give one. */
export function defaultNozzleSize(id) {
  const a = BY_ID[id];
  const T = a.ab ?? a.dry * 1.55;
  return { r: +(0.043 * Math.sqrt(T)).toFixed(3), len: +(0.043 * Math.sqrt(T) * 2.3).toFixed(3) };
}

// ------------------------------------------------------------------ parts
function turbineStage(B, R, blades, z, twist = .55, color = 0x9a958c) {
  // individual blades: thin twisted plates hub(0.42R) → tip(0.98R)
  const hub = .42 * R, tip = .97 * R, chord = TAU * R / blades * 1.35;
  const proto = new THREE.BufferGeometry();
  const seg = 5, pos = [], idx = [];
  for (let i = 0; i <= seg; i++) {
    const s = i / seg, r = hub + (tip - hub) * s, tw = twist * (1 - .6 * s), ch = chord * (1 - .25 * s) * (r / R);
    for (const e of [-.5, .5]) { // leading/trailing edge, camber via small y offset
      const ang = tw * e * 2;
      pos.push(Math.sin(ang) * ch * .5, r, Math.cos(ang) * ch * .35 * e * 2 + Math.abs(e) * ch * .06);
    }
  }
  for (let i = 0; i < seg; i++) { const a = i * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
  proto.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); proto.setIndex(idx);
  const parts = [];
  for (let k = 0; k < blades; k++) {
    const g = proto.clone(); g.rotateZ(k / blades * TAU); g.translate(0, 0, z); parts.push(g);
    const back = proto.clone(); back.setIndex([...proto.index.array].reverse()); back.rotateZ(k / blades * TAU); back.translate(0, 0, z); parts.push(back);
  }
  const blade = mergeGeometries(parts); blade.computeVertexNormals();
  const hubG = lathe([[z + .08 * R, hub * 1.02], [z - .08 * R, hub * 1.02]], 32);
  return { blade: paint(blade, color), hub: paint(hubG, 0x6f6a62) };
}

function flameholder(B, R, z, n = 2, spokes = 10) {
  // V-gutter rings (V section opening downstream) + radial gutters + spray rings
  for (let k = 0; k < n; k++) {
    const r = R * (.38 + .36 * k), w = .055 * R;
    B.add('burnt', lathe([[z + w, r], [z - w * .6, r + w * .9], [z - w * .6, r - w * .9], [z + w, r]], 48), 0x4b4640);
    B.add('metal', new THREE.TorusGeometry(r, .008 * R + .004, 5, 48).translate(0, 0, z + w * 1.8), 0x7b766c); // spray ring
  }
  for (let s = 0; s < spokes; s++) {
    const g = new THREE.BoxGeometry(.05 * R, .62 * R, .07 * R).translate(0, .58 * R, z).rotateZ(s / spokes * TAU);
    B.add('burnt', g, 0x433e38);
  }
}

function liner(B, R, z0, z1, seg = 48) {
  // corrugated screech/cooling liner: ring grooves + slight radial waviness
  const rows = [], n = Math.max(8, Math.round((z0 - z1) / (.06 * R)));
  for (let i = 0; i <= n; i++) { const z = z0 + (z1 - z0) * i / n; rows.push([z, R * (i % 2 ? .985 : 1)]); }
  const g = lathe(rows, seg);
  paintBy(g, (c, x, y, z) => heat(c, z - z0, z0 - z1).multiplyScalar(.75));
  B.add('burnt', g);
}

function seamsAndRivets(group, R, z0, z1, rows = 3, perRow = 64, rad = .006) {
  // instanced rivet heads on circumferential seams (+ longitudinal seam lines)
  const geo = new THREE.SphereGeometry(rad, 6, 4, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2);
  const count = rows * perRow + 4 * 24;
  const inst = new THREE.InstancedMesh(geo, mat('rivet'), count); inst.name = 'rivets';
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3(), ax = new THREE.Vector3(0, 0, 1);
  let k = 0;
  for (let r = 0; r < rows; r++) {
    const z = z0 + (z1 - z0) * (r + .5) / rows;
    for (let i = 0; i < perRow; i++) {
      const a = i / perRow * TAU; p.set(Math.cos(a) * R * 1.003, Math.sin(a) * R * 1.003, z);
      q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(Math.cos(a), Math.sin(a), 0)); m.compose(p, q, s); inst.setMatrixAt(k++, m);
    }
  }
  for (let l = 0; l < 4; l++) for (let i = 0; i < 24; i++) {
    const a = (l + .5) / 4 * TAU, z = z0 + (z1 - z0) * i / 23; p.set(Math.cos(a) * R * 1.003, Math.sin(a) * R * 1.003, z);
    q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(Math.cos(a), Math.sin(a), 0)); m.compose(p, q, s); inst.setMatrixAt(k++, m);
  }
  inst.count = k; inst.instanceMatrix.needsUpdate = true; group.add(inst);
  // seam grooves: thin dark rings slightly proud of the skin
  const B = new Bucket();
  for (let r = 0; r <= rows; r++) { const z = z0 + (z1 - z0) * r / rows; B.add('dark', new THREE.TorusGeometry(R * 1.001, .0025, 3, 72).translate(0, 0, z), 0x2a2c2e); }
  B.build(group);
}

/** Convergent-divergent petals with interleaved seals; morph target 0 = petalOpen. */
function petals(R, len, n, { serrated = false, iris = false, color = 0x6a6d70 } = {}) {
  const closeR = .78 * R, openR = 1.02 * R, segZ = 6;
  const build = exitR => {
    const parts = [];
    for (let k = 0; k < n * 2; k++) {
      const seal = k % 2 === 1, a0 = (k - .5) / (n * 2) * TAU, a1 = (k + .5) / (n * 2) * TAU, w = seal ? 1.25 : 1.06;
      const am = (a0 + a1) / 2, half = (a1 - a0) / 2 * w;
      const pos = [], idx = [];
      for (let i = 0; i <= segZ; i++) {
        const s = i / segZ, z = -len * s;
        const r = (R * .99 + (exitR - R * .99) * (s * s * (3 - 2 * s))) * (seal ? .975 : 1);
        let zz = z;
        if (serrated && i === segZ) zz -= len * .12 * (k % 4 < 2 ? 1 : 0);
        for (const e of [-1, 0, 1]) {
          const a = am + e * half, bulge = e === 0 ? r * 1.012 : r;
          pos.push(Math.cos(a) * bulge, Math.sin(a) * bulge, zz + (serrated && i === segZ && e === 0 ? -len * .08 * (k % 4 < 2) : 0));
        }
      }
      for (let i = 0; i < segZ; i++) { const b = i * 3; idx.push(b, b + 1, b + 4, b, b + 4, b + 3, b + 1, b + 2, b + 5, b + 1, b + 5, b + 4); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
      const inner = g.clone(); inner.scale(.975, .975, 1); inner.setIndex([...idx].reverse());
      const list = [g.toNonIndexed(), inner.toNonIndexed()];
      if (!seal) { // stiffening rib along the flap centre line (raised box section) — morphs with the flap
        const rp = [], ri = [];
        for (let i = 0; i <= segZ; i++) {
          const s2 = i / segZ, z = -len * s2 * .92, r = (R * .99 + (exitR - R * .99) * (s2 * s2 * (3 - 2 * s2)));
          for (const [e, lift] of [[-1, 1], [-1, 1.035], [1, 1.035], [1, 1]]) { const a = am + e * half * .12; rp.push(Math.cos(a) * r * lift, Math.sin(a) * r * lift, z); }
        }
        for (let i = 0; i < segZ; i++) for (let j = 0; j < 3; j++) { const b = i * 4 + j; ri.push(b, b + 1, b + 5, b, b + 5, b + 4); }
        const rib = new THREE.BufferGeometry(); rib.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3)); rib.setIndex(ri); list.push(rib.toNonIndexed());
      }
      const base = new THREE.Color(seal ? 0x4e5154 : color), soot = new THREE.Color(iris ? 0x2c2622 : 0x3d3a36);
      for (const part of list) paintBy(part, (c, x, y, z) => c.copy(base).lerp(soot, Math.min(1, -z / len) * .55));
      parts.push(...list);
    }
    return mergeGeometries(parts);
  };
  const closed = build(closeR), open = build(openR);
  closed.morphAttributes.position = [open.attributes.position];
  closed.computeVertexNormals();
  const mesh = new THREE.Mesh(closed, mat('metal'));
  mesh.morphTargetDictionary = { petalOpen: 0 }; mesh.morphTargetInfluences = [0];
  mesh.name = 'petals';
  return mesh;
}

function actuators(B, R, z0, len, n, color = 0x777a7c) {
  for (let k = 0; k < n; k++) {
    const a = (k + .5) / n * TAU, c = Math.cos(a), s = Math.sin(a);
    const cyl = new THREE.CylinderGeometry(.035 * R, .035 * R, len * .55, 10).rotateX(Math.PI / 2).translate(c * R * 1.12, s * R * 1.12, z0 - len * .25);
    const rod = new THREE.CylinderGeometry(.016 * R, .016 * R, len * .4, 8).rotateX(Math.PI / 2).translate(c * R * 1.1, s * R * 1.1, z0 - len * .62);
    B.add('metal', cyl, color); B.add('metal', rod, 0xa8abad);
  }
  B.add('metal', new THREE.TorusGeometry(R * 1.13, .02 * R, 6, 64).translate(0, 0, z0 - len * .12), 0x6e7173); // sync ring
}

// --------------------------------------------------------------- assembly
/**
 * Build one engine's aft section.
 * @param id aircraft id (engine data, blade count)
 * @param o {r, len, side (+1 / −1 / 0), lod 'near'|'far', kind override}
 */
export function buildEngineAft(id, o = {}) {
  const a = BY_ID[id];
  const size = defaultNozzleSize(id);
  const R = o.r ?? size.r, len = o.len ?? size.len, side = o.side ?? 0, near = (o.lod ?? 'near') === 'near';
  const kind = o.kind ?? a.nozzle;
  const root = new THREE.Group();
  const isTvc = kind === 'tvc_round' || kind === '2d';
  root.userData.role = (isTvc ? 'noz:tvc:' : 'noz:cd:') + side;
  root.name = `engine-aft:${id}:${side}`;
  const H = { kind, R, len, petals: null, turbine: null, flamePivot: new THREE.Group(), vector: null, swivels: [], blades: a.blades || 0, spin: 0, buckets: [] };
  root.userData.engine = H;
  const fixed = new Bucket();
  const seg = near ? 64 : 20;
  const hasAB = !!a.ab;

  // Turbine face depth: deep inside an AB duct, shallow in a plain tailpipe
  const ductL = hasAB ? R * 3.2 : R * 1.6;
  const zT = ductL - len * .1;                       // turbine plane (positive = forward)
  const turbineVisible = !['slot', 'swivel'].includes(kind);

  if (turbineVisible) {
    const tg = new THREE.Group(); tg.name = 'turbine'; tg.userData.role = 'turbine';
    const st = turbineStage(fixed, R * (hasAB ? .86 : .92), near ? Math.max(24, a.blades) : 24, 0, .6);
    const tb = new Bucket(); tb.add('metal', st.blade); tb.add('dark', st.hub); tb.build(tg);
    tg.position.z = zT; root.add(tg); H.turbine = tg;
    // exit guide struts + tail cone (static)
    const struts = kind === 'mixer' ? 0 : near ? 12 : 6;
    for (let s = 0; s < struts; s++) fixed.add('dark', new THREE.BoxGeometry(.03 * R, .5 * R, .14 * R).translate(0, .62 * R, zT - .12 * R).rotateZ(s / struts * TAU), 0x55524c);
    fixed.add('burnt', lathe([[zT - .02 * R, .4 * R], [zT - .25 * R, .38 * R], [zT - .7 * R, .18 * R], [zT - .85 * R, .04 * R], [zT - .86 * R, 0]], seg / 2), 0x5a554e);
  }
  if (hasAB && near) { flameholder(fixed, R * .9, zT - R * 1.0, R > .4 ? 2 : 1, kind === 'cd_iris' ? 8 : 12); liner(fixed, R * .97, zT - .3 * R, -len * .02, seg); }
  else if (turbineVisible) { const g = lathe([[zT, R * .95], [-len * .02, R * .97]], seg); fixed.add('burnt', paintBy(g, (c, x, y, z) => heat(c, z - zT, zT + len))); }

  // Outer fairing (aircraft skin end) with seams/rivets
  if (!['swivel', 'slot'].includes(kind)) {
    fixed.add('paint', lathe([[R * .9, R * 1.2], [0, R * 1.16], [-.02 * R, R * 1.14]], seg), 0x7e8388);
    if (near) seamsAndRivets(root, R * 1.165, R * .85, 0, 2, Math.round(48 + R * 40), .0045 + R * .006);
  }

  const vecGroup = new THREE.Group(); vecGroup.name = 'vector'; root.add(vecGroup);
  const vb = new Bucket();
  switch (kind) {
    case 'cd': case 'cd_long': case 'cd_serrated': case 'cd_iris': case 'cd_reverser': case 'tvc_round': {
      const L = kind === 'cd_long' ? len * 1.3 : len;
      const n = kind === 'cd_iris' ? 12 : R > .5 ? 18 : 15;
      const p = petals(R * 1.08, L, near ? n : 10, { serrated: kind === 'cd_serrated', iris: kind === 'cd_iris' });
      vecGroup.add(p); H.petals = p;
      if (near) actuators(vb, R * 1.08, -.02, L, kind === 'cd_iris' ? 4 : kind === 'tvc_round' ? 3 : 6);
      if (kind === 'tvc_round') { // gimbal ring + pivot bosses on the canted axis
        vb.add('metal', new THREE.TorusGeometry(R * 1.14, .045 * R, 8, 64), 0x5c6064);
        for (const s of [-1, 1]) vb.add('metal', new THREE.CylinderGeometry(.08 * R, .08 * R, .12 * R, 12).rotateZ(Math.PI / 2).translate(s * R * 1.18, 0, 0), 0x4f5357);
        const cant = (a.tvc.cant || 0) * Math.PI / 180;
        vecGroup.userData.axis = new THREE.Vector3(Math.cos(side * cant), Math.sin(side * cant), 0).normalize(); // deflection plane tilted outward
      }
      if (kind === 'cd_reverser') for (const s of [-1, 1]) { // clamshell buckets (stowed)
        const g = new THREE.CylinderGeometry(R * 1.2, R * 1.2, L * .7, 24, 1, true, s > 0 ? 0 : Math.PI, Math.PI).rotateX(Math.PI / 2).translate(0, 0, -L * .5);
        const m = new THREE.Mesh(paint(g, 0x6c7074), mat('paint')); m.name = 'reverser'; vecGroup.add(m); H.buckets.push(m);
      }
      break;
    }
    case '2d': { // rectangular: sidewalls + upper/lower convergent/divergent flaps, sawtooth edges
      const w = R * 1.25, h = R * .82;
      for (const s of [-1, 1]) vb.add('paint', new THREE.BoxGeometry(.05 * R, h * 2.2, len * 1.1).translate(s * w, 0, -len * .5), 0x6f7479);
      const flap = (s) => {
        const g = new THREE.Group(); g.position.set(0, s * h, -len * .05);
        const fb = new Bucket();
        const shape = new THREE.Shape(); const N = 6;
        shape.moveTo(-w, 0); shape.lineTo(w, 0);
        for (let i = N; i >= 0; i--) shape.lineTo(-w + 2 * w * i / N, -len * (i % 2 ? .95 : .8));
        const geo = new THREE.ExtrudeGeometry(shape, { depth: .04 * R, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, s > 0 ? 0 : .04 * R, 0);
        fb.add('metal', geo, 0x66696c); fb.build(g); g.name = s > 0 ? 'flapU' : 'flapL'; return g;
      };
      H.flaps = [flap(1), flap(-1)]; H.flaps.forEach(f => vecGroup.add(f));
      break;
    }
    case 'swivel': { // Pegasus: two cold front + two hot rear elbows with cascade vanes
      for (const [dz, hot] of [[R * 2.2, false], [-R * .4, true]]) for (const s of [-1, 1]) {
        const g = new THREE.Group(); g.position.set(s * R * 1.3, -R * .2, dz); g.name = hot ? 'hot' : 'cold';
        const sb = new Bucket();
        const elbow = new THREE.TorusGeometry(R * .7, R * .42, 12, 16, Math.PI / 2).rotateY(s > 0 ? 0 : Math.PI).rotateX(Math.PI / 2);
        sb.add(hot ? 'burnt' : 'paint', elbow, hot ? 0x5d564c : 0x7b8186);
        for (let v = 0; v < 4; v++) sb.add('metal', new THREE.BoxGeometry(R * .7, .02 * R, R * .3).translate(s * R * .7, -R * (.15 + v * .2), -R * .7), 0x55585b);
        sb.build(g); vecGroup.add(g); H.swivels.push(g);
      }
      break;
    }
    case 'plain': vb.add('burnt', lathe([[0, R * .98], [-len * .6, R * .95], [-len * .62, R * .9]], seg), 0x555048); break;
    case 'mixer': { // lobed daisy mixer + tail cone, no AB
      const lobes = 12, rows = [];
      const g = new THREE.CylinderGeometry(R, R * .95, len * .7, lobes * 6, 6, true).rotateX(Math.PI / 2).translate(0, 0, -len * .35);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ang = Math.atan2(y, x), r = Math.hypot(x, y), t = -z / (len * .7);
        const rr = r * (1 - .22 * t * (.5 + .5 * Math.cos(ang * lobes))); p.setXYZ(i, Math.cos(ang) * rr, Math.sin(ang) * rr, z); }
      g.computeVertexNormals(); vb.add('burnt', g, 0x5f5a52); void rows;
      vb.add('metal', lathe([[0, R * 1.1], [-len * .9, R * 1.04]], seg), 0x8b8f93);
      break;
    }
    case 'fan': { // TF34-style: fan nozzle annulus + core nozzle with plug
      vb.add('paint', lathe([[0, R * 1.25], [-len * .4, R * 1.15]], seg), 0x8a8f94);
      vb.add('metal', lathe([[-len * .2, R * .7], [-len * .7, R * .6]], seg), 0x77746e);
      vb.add('burnt', lathe([[-len * .2, R * .45], [-len * .75, R * .3], [-len * 1.0, 0]], seg / 2), 0x5b5650);
      break;
    }
    case 'slot': { // buried engines: flat slot with internal vanes, no turbine line of sight
      const w = R * 2.4, h = R * .28;
      vb.add('dark', new THREE.BoxGeometry(w * 2, h * 2, len).translate(0, 0, -len * .5), 0x1c1d1f);
      for (let v = -3; v <= 3; v++) vb.add('metal', new THREE.BoxGeometry(.02 * R, h * 1.9, len * .5).translate(v * w / 3.5, 0, -len * .7), 0x3a3c3e);
      break;
    }
  }
  vb.build(vecGroup);
  fixed.build(root);
  // flame attachment point: at the nozzle exit, follows vectoring
  H.flamePivot.position.z = -(kind === 'cd_long' ? len * 1.3 : len); H.flamePivot.name = 'flame-pivot';
  vecGroup.add(H.flamePivot); H.vector = vecGroup;
  return root;
}

/**
 * Animate one engine aft section.
 * @param root  group from buildEngineAft
 * @param s {spool 0..1, ab 0..1, vec (deg, own plane), vecPitch, vecYaw, swivel (deg 0–98.5), reverser 0..1}
 */
export function updateEngineAft(root, s, dt) {
  const H = root.userData.engine; if (!H) return;
  const spool = s.spool ?? 0, ab = s.ab ?? 0;
  // exit area: open at idle, closes toward MIL, opens wide in reheat (as the game does)
  if (H.petals) H.petals.morphTargetInfluences[0] = .14 * (1 - spool) * (1 - ab) + ab;
  // turbine: real rpm is far above frame rate; rotate at a strobe-safe rate so blades read as spinning
  if (H.turbine && H.blades) {
    const pitch = TAU / H.blades;
    H.spin += Math.min((.6 + spool * 9) * dt, pitch * .43);
    H.turbine.rotation.z = H.spin % TAU;
  }
  if (H.vector) {
    const D = Math.PI / 180;
    if (H.kind === 'tvc_round' && H.vector.userData.axis) {
      // deflection inside the canted plane: rotate about the axis perpendicular to it
      const ax = H.vector.userData.axis, perp = new THREE.Vector3(-ax.y, ax.x, 0);
      H.vector.quaternion.setFromAxisAngle(perp, (s.vec ?? 0) * D);
    }
    if (H.kind === '2d' && H.flaps) { const v = (s.vec ?? 0) * D; H.flaps[0].rotation.x = -.05 - .08 * spool + .25 * ab + v; H.flaps[1].rotation.x = .05 + .08 * spool - .25 * ab + v; H.flamePivot.rotation.x = v; }
    for (const g of H.swivels) g.rotation.x = -(s.swivel ?? 0) * D;
    for (const b of H.buckets) b.visible = (s.reverser ?? 0) > .5;
  }
}

/** Glow of hot metal (turbine & liner) — feeds the 'hot' material's emissive. */
export function hotGlow(spool, ab) { return .15 * Math.min(1, spool / .32) + spool * .6 + 2.2 * ab; }

export { ENGINE_CLASSES };
