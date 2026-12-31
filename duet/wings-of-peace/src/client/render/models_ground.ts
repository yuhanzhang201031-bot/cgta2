import { vanWheel, utilityCab, serviceBlock } from './fieldTrim';
// Procedural tanks, ATGM carriers, the laser air-defence vehicle and fixed laser sites.
import * as THREE from 'three';
import { VehicleDef } from '../../shared/vehicles';
import { MAT, Part, box, cylX, cylY, cylZ, prism, sphere, tr, trackBelt } from './kit';
import { skinMaterial } from './skins';
import { bradleyHull, bradleyTurret, bmpHull, bmpTurret, spikeModule, rwsStation } from './ifvDetail';

export interface GroundModel {
  root: THREE.Group; turret: THREE.Group; gun: THREE.Group; wheels: THREE.Object3D[]; tracks: THREE.Mesh[];
  muzzle: THREE.Object3D; sight: THREE.Object3D; launcher?: THREE.Object3D; laserHead?: THREE.Object3D;
}

function roadWheel(camo: THREE.Material, r: number, w: number, sx: number) {
  const g = new THREE.Group();
  const p = new Part(0.3);
  for (const o of [-w * 0.26, w * 0.26]) p.add(MAT.rubber(), tr(cylX(r, w * 0.42, 20), o, 0, 0));
  p.add(camo, cylX(r * 0.8, w * 0.98, 18), 0xffffff);
  p.add(camo, tr(cylX(r * 0.55, w * 0.06, 16), sx * w * 0.5, 0, 0), 0xe8e8e8);
  p.add(MAT.gunmetal(), tr(cylX(r * 0.24, w * 1.12, 10), 0, 0, 0));
  for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; p.add(MAT.dark(), tr(cylX(0.022, w * 1.16, 5), 0, Math.cos(a) * r * 0.33, Math.sin(a) * r * 0.33)); }
  // lightening holes / spokes read as dark recesses on the disc
  for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2 + 0.3; p.add(MAT.dark(), tr(cylX(r * 0.1, w * 1.0, 8), sx * 0.005, Math.cos(a) * r * 0.58, Math.sin(a) * r * 0.58)); }
  p.build(g);
  return g;
}

/** Drive sprocket (toothed rings) or idler. */
function sprocket(camo: THREE.Material, r: number, w: number, teeth: boolean) {
  const g = new THREE.Group();
  const p = new Part(0.3);
  if (teeth) {
    for (const o of [-w * 0.3, w * 0.3]) {
      p.add(MAT.gunmetal(), tr(cylX(r * 0.86, w * 0.16, 18), o, 0, 0));
      for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; p.add(MAT.gunmetal(), tr(box(w * 0.16, r * 0.22, r * 0.2).rotateX(a), o, Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92)); }
    }
    p.add(camo, cylX(r * 0.6, w * 0.8, 14), 0xffffff);
  } else {
    for (const o of [-w * 0.26, w * 0.26]) p.add(MAT.gunmetal(), tr(cylX(r, w * 0.38, 18), o, 0, 0));
    p.add(camo, cylX(r * 0.7, w * 0.95, 14), 0xffffff);
  }
  p.add(MAT.dark(), cylX(r * 0.22, w * 1.1, 10));
  p.build(g);
  return g;
}

/**
 * Running gear on both sides: textured track belts, road wheels on trailing arms, drive sprocket, idler,
 * return rollers, side skirts and fenders. Individual wheels (which turn) are near detail; at range a
 * single merged set of plain wheels replaces them.
 */
function runningGear(p: Part, near: Part, far: Part, camo: THREE.Material, L: number, W: number, H: number, wheels: number, skirts: boolean, rubber: boolean, frontDrive: boolean,
  wheelObjs: THREE.Object3D[], root: THREE.Group, nearGroup: THREE.Group, tracks: THREE.Mesh[]) {
  const tw = Math.min(0.75, W * 0.2), tx = W / 2 - tw / 2;
  const r1 = 0.45, r2 = 0.43, thick = 0.1, len = L * 0.98;
  const half = len / 2 - Math.max(r1, r2);
  const belt = trackBelt(len, r1, r2, tw, thick);
  const rw = 0.37, wy = thick + rw;
  const ht = 0.45 + H;
  for (const sx of [-1, 1]) {
    const tm = new THREE.Mesh(belt.clone().translate(sx * tx, 0, 0), MAT.trackBelt());
    tm.castShadow = true; tm.receiveShadow = true;
    root.add(tm); tracks.push(tm);
    // road wheels between the sprocket and idler
    const z0 = -half + r2 * 0.95 + rw * 0.85, z1 = half - r1 * 0.95 - rw * 0.85;
    for (let i = 0; i < wheels; i++) {
      const z = wheels > 1 ? z0 + (i / (wheels - 1)) * (z1 - z0) : 0;
      const w = roadWheel(camo, rw, tw * 0.92, sx); w.position.set(sx * tx, wy, z);
      nearGroup.add(w); wheelObjs.push(w);
      far.add(MAT.rubber(), tr(cylX(rw, tw * 0.9, 10), sx * tx, wy, z));
      // trailing suspension arm from the hull side to the hub, and its bump stop
      const ax = sx * (tx - tw * 0.55);
      p.add(MAT.gunmetal(), tr(box(0.12, 0.12, 0.62).rotateX(-0.45), ax, wy + 0.13, z + 0.27));
      near.add(MAT.dark(), tr(box(0.1, 0.08, 0.14), ax, wy + 0.42, z + 0.1));
    }
    // drive sprocket and idler (front or rear drive), both turn with the tracks
    const front = sprocket(camo, r1 - thick, tw * 0.9, frontDrive); front.position.set(sx * tx, r1, half);
    const rear = sprocket(camo, r2 - thick, tw * 0.9, !frontDrive); rear.position.set(sx * tx, r2, -half);
    nearGroup.add(front, rear); wheelObjs.push(front, rear);
    far.add(MAT.gunmetal(), tr(cylX(r1 - thick, tw * 0.9, 10), sx * tx, r1, half));
    far.add(MAT.gunmetal(), tr(cylX(r2 - thick, tw * 0.9, 10), sx * tx, r2, -half));
    // return rollers under the top run
    for (let i = 0; i < 3; i++) p.add(MAT.gunmetal(), tr(cylX(0.1, tw * 0.55, 10), sx * tx, 2 * r1 - thick - 0.1, -half * 0.55 + i * half * 0.55));
    // front mudguard and rear mud flap
    p.add(camo, tr(box(tw + 0.1, 0.05, 0.75).rotateX(0.35), sx * tx, r1 * 2 + 0.22, len / 2 - 0.15), 0xffffff);
    p.add(MAT.rubber(), tr(box(tw + 0.06, 0.45, 0.04), sx * tx, r2 * 2 - 0.05, -len / 2 + 0.08));
    if (skirts) {
      const top = ht - 0.08, bot = wy - 0.05, sh = top - bot, sl = len - 1.1;
      if (rubber) {
        // rubberised flaps with a steel strip on top (Soviet pattern)
        for (let k = 0; k < 6; k++) p.add(MAT.rubber(), tr(box(0.05, sh * 0.62, sl / 6 - 0.04), sx * (W / 2 + 0.03), bot + sh * 0.31, -sl / 2 + (k + 0.5) * (sl / 6)));
        p.add(camo, tr(box(0.07, sh * 0.4, sl), sx * (W / 2 + 0.035), top - sh * 0.2, 0), 0xffffff);
      } else {
        // armoured skirt panels with a raked front panel, seams between panels and bolt rows
        const panels = 5, pl = sl / panels;
        for (let k = 0; k < panels; k++) {
          const g = box(0.08, sh, pl - 0.03);
          if (k === panels - 1) { const pp = g.attributes.position; for (let i = 0; i < pp.count; i++) if (pp.getZ(i) > 0 && pp.getY(i) < 0) pp.setZ(i, pp.getZ(i) - 0.35); g.computeVertexNormals(); }
          p.add(camo, tr(g, sx * (W / 2 + 0.04), bot + sh / 2, -sl / 2 + (k + 0.5) * pl), k === 0 ? 0xf2f2f2 : 0xffffff);
          for (let b = 0; b < 3; b++) near.add(MAT.gunmetal(), tr(cylX(0.03, 0.04, 6), sx * (W / 2 + 0.09), top - 0.08, -sl / 2 + k * pl + (b + 0.5) * (pl / 3)));
        }
      }
    }
  }
}

/** Hull: side-profile lower hull between the tracks and sponsons over them, with a glacis and rear plate. */
function hullGeo(L: number, W: number, H: number, glacis: number, frontEngine: boolean) {
  const b = 0.45, t = 0.45 + H;
  const pts: [number, number][] = frontEngine
    ? [[-L / 2, b + 0.1], [L / 2 - 1.2, b], [L / 2, b + H * 0.45], [L / 2 - 2.6, t - 0.05], [-L / 2 + 0.3, t], [-L / 2, t - 0.4]]
    : [[-L / 2, b + 0.15], [L / 2 - 0.9, b], [L / 2, b + H * 0.42], [L / 2 - glacis, t], [-L / 2 + 0.2, t], [-L / 2, t - 0.25]];
  const s = new THREE.Shape(); pts.forEach(([z, y], i) => (i ? s.lineTo(z, y) : s.moveTo(z, y))); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: W, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1 });
  g.rotateY(-Math.PI / 2); g.translate(W / 2, 0, 0);
  return { g, nose: pts[2], top: pts[3] };
}

function smokeLaunchers(p: Part, x: number, y: number, z: number, side: number) {
  p.add(MAT.gunmetal(), tr(box(0.2, 0.36, 0.7).rotateY(side * 0.5), x, y + 0.05, z - 0.2));
  for (let i = 0; i < 4; i++) p.add(MAT.dark(), tr(cylZ(0.065, 0.065, 0.38, 8).rotateY(side * 0.5).rotateX(-0.45), x + side * (0.05 + (i % 2) * 0.02), y + (i % 2) * 0.16 + 0.1, z - Math.floor(i / 2) * 0.18 - 0.1));
}

function mg(p: Part, x: number, y: number, z: number) {
  p.add(MAT.gunmetal(), tr(box(0.12, 0.16, 0.6), x, y, z));
  p.add(MAT.dark(), tr(cylZ(0.03, 0.03, 1.1, 6), x, y + 0.02, z + 0.8));
  p.add(MAT.gunmetal(), tr(box(0.22, 0.14, 0.12), x - 0.12, y - 0.02, z - 0.05));
  p.add(MAT.dark(), tr(cylY(0.025, 0.025, 0.3, 5), x, y - 0.2, z));
}

/** Periscope head blocks around a hatch ring. */
function periscopes(p: Part, x: number, y: number, z: number, r: number, n: number, a0 = 0, span = Math.PI * 2) {
  for (let k = 0; k < n; k++) { const a = a0 + (k / n) * span; p.add(MAT.lens(), tr(box(0.12, 0.08, 0.06).rotateY(a), x + Math.sin(a) * r, y, z + Math.cos(a) * r)); }
}

// ------------------------------------------------------------------------------- light vehicles
export function buildLight(def: VehicleDef): GroundModel {
  const hb = def.hitboxes[0].s, tb = def.hitboxes[1].s;
  const W = hb[0], H = hb[1], L = hb[2], tW = tb[0], tH = tb[1], tL = tb[2];
  const kind = def.shape.kind as string;
  const camo = skinMaterial(def, 'factory');
  const root = new THREE.Group();
  const hull = new Part(0.25), hNear = new Part(0.25), hFar = new Part(0.25);
  const nearG = new THREE.Group(); nearG.userData.role = 'lod';
  const farG = new THREE.Group(); farG.userData.role = 'lodfar';
  const wheels: THREE.Object3D[] = [], tracks: THREE.Mesh[] = [];
  const wheeled = !!def.shape.wheeled;
  const bottom = wheeled ? 0.75 : 0.45;
  if (wheeled) {
    for (let i = 0; i < 4; i++) for (const sx of [-1, 1]) {
      const w = new THREE.Group(); w.position.set(sx * (W / 2 - 0.25), 0.6, L * 0.32 - i * L * 0.2 - (i >= 2 ? 0.3 : 0));
      w.userData.side = sx;
      vanWheel(w,hFar,sx);nearG.add(w);wheels.push(w);
    }
    // hull: faceted boat-shaped body
    const pts: [number, number][] = [[-L / 2, bottom], [L / 2 - 1.2, bottom], [L / 2, bottom + 0.6], [L / 2 - 1.4, bottom + H], [-L / 2 + 0.2, bottom + H], [-L / 2, bottom + H - 0.3]];
    const s = new THREE.Shape(); pts.forEach(([z, y], i) => (i ? s.lineTo(z, y) : s.moveTo(z, y))); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: W - 0.6, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.1, bevelSegments: 1 });
    g.rotateY(-Math.PI / 2); g.translate((W - 0.6) / 2, 0, 0);
    hull.add(camo, g, 0xffffff);
    for (const sx of [-1, 1]) {
      const side = box(0.35, H * 0.55, L * 0.742); const pp = side.attributes.position; for (let i = 0; i < pp.count; i++) if (pp.getY(i) < 0) pp.setX(i, pp.getX(i) - sx * 0.12);
      side.computeVertexNormals();
      hull.add(camo, tr(side, sx * (W / 2 - 0.25), bottom + H * 0.62, -L*.081), 0xffffff);
      // wheel arches
      for (let i = 0; i < 4; i++) hull.add(camo, tr(new THREE.TorusGeometry(0.72, 0.08, 6, 12, Math.PI).rotateY(Math.PI / 2), sx * (W / 2 - 0.15), 0.6, L * 0.32 - i * L * 0.2 - (i >= 2 ? 0.3 : 0)), 0xffffff);
    }
    utilityCab(hull,hNear,W,H,L,kind==="laser8");
    for (const sx of [-1, 1]) {
      hNear.add(MAT.gunmetal(), tr(box(0.08, 0.5, 0.08), sx * (W / 2 - 0.1), bottom + H + 0.15, -L * 0.1));
      smokeLaunchers(hNear, sx * (W / 2 - 0.4), bottom + H, L * 0.15, sx);
    }
  } else {
    // detailed hulls (render/ifvDetail): the Bradley carries its own short skirts and side armour
    runningGear(hull, hNear, hFar, camo, L, W, H, 6, false, false, true, wheels, root, nearG, tracks);
    const dims = { W, H, L, tW, tH, tL };
    if (kind === 'bradley') bradleyHull(hull, hNear, camo, dims); else bmpHull(hull, hNear, camo, dims);
  }
  hull.build(root);
  hNear.build(nearG); root.add(nearG);
  hFar.build(farG); farG.visible = false; root.add(farG);
  // turret
  const turret = new THREE.Group(); turret.name = 'turret';
  const tp = def.turretPos ?? [0, 2, 0];
  turret.position.set(tp[0], tp[1], tp[2]);
  const t = new Part(0.25);
  const gun = new THREE.Group(); gun.name = 'gun';
  let launcher: THREE.Object3D | undefined, laserHead: THREE.Object3D | undefined;
  const muzzle = new THREE.Object3D();
  // turret fine detail (bolts, periscopes, sight glass, smoke tubes) is shown only inside the detail distance
  const tNearG = new THREE.Group(); tNearG.userData.role = 'lod';
  const tNear = new Part(0.25);
  if (kind === 'bradley' || kind === 'bmp2m') {
    const r = (kind === 'bradley' ? bradleyTurret : bmpTurret)(t, tNear, camo, { W, H, L, tW, tH, tL });
    gun.position.copy(r.gun.position);
    for (const ch of [...r.gun.children]) gun.add(ch);
    turret.add(r.launcher); launcher = r.launcher;
    muzzle.position.set(0, 0, r.muzzleZ);
  } else if (kind === 'wheeled8') {
    // remote weapon station + elevating 4-cell lock-on missile launcher
    t.add(camo, tr(cylY(tW * 0.4, tW * 0.45, 0.4, 12), 0, 0.2, 0), 0xffffff);
    const lb = new THREE.Group(); lb.position.set(0, 0.9, 0);
    const lp = new Part(0.25);
    spikeModule(lp, camo);
    lp.build(lb); launcher = lb;
    gun.add(lb);
    gun.position.set(0, 0.3, 0);
    const rws = new Part(0.3); rwsStation(rws, camo); rws.build(gun);
    muzzle.position.set(0, 0.9, 1.2);
  } else {
    // laser: stabilised beam director with a large exit aperture and tracking optics
    t.add(camo, tr(cylY(tW * 0.45, tW * 0.5, 0.5, 16), 0, 0.25, 0), 0xffffff);
    t.add(camo, tr(box(0.4, 1.3, 1.0), tW * 0.45, 1.0, 0), 0xffffff);
    t.add(camo, tr(box(0.4, 1.3, 1.0), -tW * 0.45, 1.0, 0), 0xffffff);
    // radar panel behind
    t.add(MAT.dark(), tr(box(1.6, 1.2, 0.15).rotateX(-0.3), 0, 1.2, -1.0));
    gun.position.set(0, 1.2, 0);
    const head = new THREE.Group();
    const hp = new Part(0.3);
    hp.add(camo, tr(cylZ(0.62, 0.62, 1.4, 18), 0, 0, 0.1), 0xffffff);
    hp.add(camo, tr(sphere(0.62, 18, 10).scale(1, 1, 0.5), 0, 0, -0.6), 0xffffff);
    hp.add(MAT.lens(), tr(cylZ(0.5, 0.5, 0.05, 20), 0, 0, 0.82));
    hp.add(MAT.dark(), tr(box(0.3, 0.25, 0.5), 0.55, 0.45, 0.4));
    hp.add(MAT.lens(), tr(box(0.2, 0.15, 0.05), 0.55, 0.45, 0.66));
    hp.build(head);
    gun.add(head); laserHead = head;
    muzzle.position.set(0, 0, 0.9);
  }
  t.build(turret);
  tNear.build(tNearG); if (tNearG.children.length) turret.add(tNearG);
  gun.add(muzzle);
  turret.add(gun);
  const sight = new THREE.Object3D(); sight.position.set(0, tH + 0.3, tL / 2); turret.add(sight);
  root.add(turret);
  return { root, turret, gun, wheels, tracks, muzzle, sight, launcher, laserHead };
}

export function buildLaserSite(): GroundModel {
  const root = new THREE.Group();
  const p = new Part(0.25);
  const concrete = new THREE.MeshStandardMaterial({ color: 0x686862, roughness: 0.9 });
  p.add(concrete, tr(box(8, 3.6, 8), 0, 1.8, 0));
  p.add(concrete, tr(box(9, 0.4, 9), 0, 0.2, 0));
  p.add(MAT.dark(), tr(box(6, 0.2, 0.2), 0, 3.7, 3.9));
  for (const sx of [-1, 1]) p.add(MAT.dark(), tr(box(1.4, 0.8, 1.4), sx * 3, 4.0, -3));
  p.add(MAT.white(), tr(sphere(1.1, 14, 10), -3, 5.2, 3));
  serviceBlock(p,root);
  p.build(root);
  const turret = new THREE.Group(); turret.position.set(0, 4.6, 0);
  const t = new Part(0.25);
  t.add(MAT.camo('grey'), tr(cylY(1.5, 1.7, 0.6, 16), 0, 0, 0), 0xffffff);
  t.add(MAT.camo('grey'), tr(box(0.4, 1.8, 1.2), 1.3, 0.9, 0), 0xffffff);
  t.add(MAT.camo('grey'), tr(box(0.4, 1.8, 1.2), -1.3, 0.9, 0), 0xffffff);
  t.build(turret);
  const gun = new THREE.Group(); gun.position.set(0, 1.3, 0);
  const g = new Part(0.3);
  g.add(MAT.camo('grey'), cylZ(0.9, 0.9, 1.8, 20), 0xffffff);
  g.add(MAT.lens(), tr(cylZ(0.75, 0.75, 0.05, 20), 0, 0, 0.92));
  g.build(gun);
  const muzzle = new THREE.Object3D(); muzzle.position.z = 1; gun.add(muzzle);
  turret.add(gun); root.add(turret);
  const sight = new THREE.Object3D(); sight.position.set(0, 2, 1); turret.add(sight);
  return { root, turret, gun, wheels: [], tracks: [], muzzle, sight, laserHead: gun };
}
