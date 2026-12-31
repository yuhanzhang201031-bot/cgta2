// Exhaust rings delivered as GLB parts (Dot G2 and G3, Codex N1–N12). The painted ring is built first, as for every jet; when the file
// arrives its outer shell takes the place of the painted one. The painted liner stays inside, so the turning fan, the
// glow and the plume keep working, and the leaves open through the same `petalOpen` shape as the other rings.
import * as THREE from 'three';
import { loadGlb, trackLoad } from './glbJets';

const F15 = { url: new URL('../ext/g2-f15/G2-tails-near.glb', import.meta.url).href, r: .52, skip: /amber|soot/, core: .43 };
const SU27 = { url: new URL('../ext/g3-su27/su27-nozzles-near.glb', import.meta.url).href, r: .56, skip: /lamp|black/, core: .43 };
const F16A = { url: new URL('../ext/n1-f16/f16a-far.glb', import.meta.url).href, r: .443, skip: /^$/, core: .3 };
const F16C = { url: new URL('../ext/n1-f16/f16c-far.glb', import.meta.url).href, r: .46, skip: /^$/, core: .3 };
const F18E = { url: new URL('../ext/n2-f18-f14/fa18e-far.glb', import.meta.url).href, r: .48, skip: /^$/, core: .3 };
const F14D = { url: new URL('../ext/n2-f18-f14/f14d-far.glb', import.meta.url).href, r: .52, skip: /^$/, core: .3 };
const F35A = { url: new URL('../ext/n3-f35/f35a-far.glb', import.meta.url).href, r: .55, skip: /^$/, core: .3 };
const F35C = { url: new URL('../ext/n3-f35/f35c-far.glb', import.meta.url).href, r: .69, skip: /^$/, core: .3 };
// Codex N4–N12: far-detail files, near enough in shape for the close view and small to load.
const N = (url: string, r: number) => ({ url, r, skip: /^$/, core: .3 });
const MORE: Record<string, typeof F15> = {
  meteorf8: N(new URL('../ext/n-shells/meteorf8-far.glb', import.meta.url).href, 0.321),
  b1b: N(new URL('../ext/n-shells/b1b-far.glb', import.meta.url).href, 0),
  tu22m: N(new URL('../ext/n-shells/tu22m-far.glb', import.meta.url).href, 0),
  h6k: N(new URL('../ext/n-shells/h6k-far.glb', import.meta.url).href, 0),
  su35: N(new URL('../ext/n-shells/su35-far.glb', import.meta.url).href, 0.56),
  su30sm: N(new URL('../ext/n-shells/su30sm-far.glb', import.meta.url).href, 0.56),
  su57: N(new URL('../ext/n-shells/su57-far.glb', import.meta.url).href, 0.52),
  j16: N(new URL('../ext/n-shells/j16-far.glb', import.meta.url).href, 0.56),
  j11b: N(new URL('../ext/n-shells/j11b-far.glb', import.meta.url).href, 0.544),
  j15: N(new URL('../ext/n-shells/j15-far.glb', import.meta.url).href, 0.544),
  su34: N(new URL('../ext/n-shells/su34-far.glb', import.meta.url).href, 0.58),
  j20: N(new URL('../ext/n-shells/j20-far.glb', import.meta.url).href, 0.52),
  carrier35: N(new URL('../ext/n-shells/j35-far.glb', import.meta.url).href, 0.52),
  j10c: N(new URL('../ext/n-shells/j10c-far.glb', import.meta.url).href, 0.5),
  typhoon: N(new URL('../ext/n-shells/typhoon-far.glb', import.meta.url).href, 0.44),
  rafale: N(new URL('../ext/n-shells/rafale-far.glb', import.meta.url).href, 0.43),
  gripen: N(new URL('../ext/n-shells/gripen-far.glb', import.meta.url).href, 0.44),
  m2000: N(new URL('../ext/n-shells/m2000-far.glb', import.meta.url).href, 0.48),
  f4e: N(new URL('../ext/n-shells/f4e-far.glb', import.meta.url).href, 0.48),
  mig31: N(new URL('../ext/n-shells/mig31-far.glb', import.meta.url).href, 0.68),
};
const SHELLS: Record<string, typeof F15> = { ...MORE, f18: F18E, f14: F14D, f35: F35A, f35c: F35C,  f16a: F16A, f16b: F16A, f16: F16C, f16c: F16C, f16d: F16C, f15: F15, f15a: F15, f15c: F15, f15e: F15, su27: SU27, su27ub: SU27, su33: SU27 };
export const hasNozzleShell = (portrait: string) => Object.hasOwn(SHELLS, portrait);

/** `ring`: the group that holds the painted ring of radius r. Call before the prototype is cloned. */
export function nozzleShell(portrait: string, side: number, ring: THREE.Group, r: number, pair = 0) {
  const s = SHELLS[portrait], slot = ring.children[0] as THREE.Mesh | undefined;
  if (!s || !slot) return;
  trackLoad(`nozzle:${portrait}:${side}:${pair}`, loadGlb(s.url).then(scene => {
    scene.updateMatrixWorld(true);
    // the file's nose points to -Z and its left is -X; the game's nose is +Z, so left is +X
    const src = scene.getObjectByName('Nozzle_' + (pair * 2 + (side >= 0 ? 1 : 2))) ?? scene.getObjectByName('Nozzle_1');
    if (!src) throw Error('no nozzle node');
    const pos: number[] = [], nor: number[] = [], col: number[] = [], open: number[] = [];
    const k = s.r ? r / s.r : 1, into = new THREE.Matrix4().makeRotationY(Math.PI).scale(new THREE.Vector3(k, k, k)).multiply(src.matrixWorld.clone().invert());
    const v = [0, 1, 2].map(() => new THREE.Vector3()), n = new THREE.Vector3(), m = new THREE.Matrix4(), nm = new THREE.Matrix3();
    src.traverse(o => {
      if (!(o instanceof THREE.Mesh)) return;
      const mat = o.material as THREE.MeshStandardMaterial;
      if (s.skip.test(mat.name)) return;
      let leaf = false; for (let q: THREE.Object3D | null = o; q && q !== src; q = q.parent) leaf ||= /Petal|Collar|Trim|Band|Cuff|Hem|Inset|Nacelle|Lip|Saddle/.test(q.name);
      const g = o.geometry as THREE.BufferGeometry, p = g.attributes.position!, nn = g.attributes.normal!, vc = g.attributes.color, ix = g.index;
      m.multiplyMatrices(into, o.matrixWorld); nm.getNormalMatrix(m);
      for (let i = 0, c = ix ? ix.count : p.count; i < c; i += 3) {
        const at = [0, 1, 2].map(j => ix ? ix.getX(i + j) : i + j);
        v.forEach((q, j) => q.fromBufferAttribute(p, at[j]!).applyMatrix4(m));
        // discs and rings that would cover the fan
        if (!leaf && Math.min(...v.map(q => Math.hypot(q.x, q.y))) < s.core * k) continue;
        v.forEach((q, j) => {
          n.fromBufferAttribute(nn, at[j]!).applyMatrix3(nm).normalize();
          pos.push(q.x, q.y, q.z); nor.push(n.x, n.y, n.z); const i0 = at[j]!; col.push(mat.color.r * (vc ? vc.getX(i0) : 1), mat.color.g * (vc ? vc.getY(i0) : 1), mat.color.b * (vc ? vc.getZ(i0) : 1));
          // On the F-35C the old rim is baked into the body. Keep the inner return of the N3 trim over it (Codex P8).
          const radius = Math.hypot(q.x, q.y), fixedReturn = portrait === 'f35c' && o.name === 'Trim_01' && radius < .44 * k;
          const f = !fixedReturn && (leaf || -q.z > .4 * k) ? Math.max(0, -q.z) * .11 / radius : 0;
          open.push(q.x * f, q.y * f, 0);
        });
      }
    });
    // liner of the painted ring, drawn in to sit inside the shell's narrower lip
    const old = slot.geometry.index ? slot.geometry.toNonIndexed() : slot.geometry, a = old.attributes, mo = old.morphAttributes.position?.[0];
    for (let i = 0; i < a.position!.count; i += 3) {
      let wide = 0; for (let j = 0; j < 3; j++) wide = Math.max(wide, Math.hypot(a.position!.getX(i + j), a.position!.getY(i + j)));
      if (wide > .957 * r) continue;
      for (let j = i; j < i + 3; j++) {
        const q = .86;
        pos.push(a.position!.getX(j) * q, a.position!.getY(j) * q, a.position!.getZ(j) * .97);
        nor.push(a.normal!.getX(j), a.normal!.getY(j), a.normal!.getZ(j)); col.push(a.color!.getX(j), a.color!.getY(j), a.color!.getZ(j));
        open.push(mo ? mo.getX(j) * .5 : 0, mo ? mo.getY(j) * .5 : 0, 0);
      }
    }
    const g = new THREE.BufferGeometry(), f = (x: number[]) => new THREE.BufferAttribute(new Float32Array(x), 3);
    g.setAttribute('position', f(pos)); g.setAttribute('normal', f(nor)); g.setAttribute('color', f(col));
    if (a.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
    const d = f(open); d.name = 'petalOpen'; g.morphTargetsRelative = true; g.morphAttributes.position = [d];
    slot.geometry.dispose(); // clones share this geometry; the old shape key must leave the graphics card too
    slot.geometry.copy(g); slot.geometry.computeBoundingBox(); slot.geometry.computeBoundingSphere();
  }));
}

const ENGINE = new URL('../ext/f22-engine/f22-engine.glb', import.meta.url).href;
const F22_SHELL = new URL('../ext/f22-engine/f22-nozzles-near.glb', import.meta.url).href;
const empty = () => {
  const g = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'color']) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(9), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(6), 2));
  return g;
};
/** All meshes under `n` as one geometry in `n`'s own axes, turned from the file's nose (-Z) to the game's (+Z). */
function joined(n: THREE.Object3D) {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], uv: number[] = [];
  const back = new THREE.Matrix4().makeRotationY(Math.PI).multiply(n.matrixWorld.clone().invert()), m = new THREE.Matrix4(), nm = new THREE.Matrix3(), v = new THREE.Vector3();
  const walk = (o: THREE.Object3D) => {
    if (o instanceof THREE.Mesh) {
      const g = (o.geometry as THREE.BufferGeometry).index ? (o.geometry as THREE.BufferGeometry).toNonIndexed() : o.geometry as THREE.BufferGeometry, a = g.attributes, c = (o.material as THREE.MeshStandardMaterial).color;
      m.multiplyMatrices(back, o.matrixWorld); nm.getNormalMatrix(m);
      for (let i = 0; i < a.position!.count; i++) {
        v.fromBufferAttribute(a.position!, i).applyMatrix4(m); pos.push(v.x, v.y, v.z);
        v.fromBufferAttribute(a.normal!, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z);
        const k = a.color; col.push(c.r * (k ? k.getX(i) : 1), c.g * (k ? k.getY(i) : 1), c.b * (k ? k.getZ(i) : 1));
        uv.push(a.uv ? a.uv.getX(i) : 0, a.uv ? a.uv.getY(i) : 0);
      }
    }
    o.children.forEach(walk);
  };
  walk(n);
  const g = new THREE.BufferGeometry();
  for (const [k, x] of [['position', pos], ['normal', nor], ['color', col]] as const) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(x), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2));
  return g;
}
const put = (slot: THREE.BufferGeometry, g: THREE.BufferGeometry) => { slot.dispose(); slot.copy(g); slot.computeBoundingSphere(); slot.computeBoundingBox(); };

/**
 * F-22: the engine seen through the open nozzle (transition duct, liner, flameholder, tail cone, turning turbine), from
 * Keenan Casalegno's Aether AX-1 (MIT; an original design, not the F119), and the flap plates by Dot (G1-v2).
 * `asm` sits on the flap hinge line; returns the flap meshes for the two hinged groups.
 */
export function f22Engine(asm: THREE.Group, side: number) {
  // brightness of the heat by part is in uv.x
  const ramp = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255, 90, 70, 60, 255, 190, 160, 140, 255, 255, 255, 255, 255]), 4, 1);
  ramp.colorSpace = THREE.SRGBColorSpace; ramp.magFilter = ramp.minFilter = THREE.LinearFilter; ramp.needsUpdate = true;
  const hot = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55, metalness: .5, side: THREE.DoubleSide, emissive: 0x632910, emissiveMap: ramp, emissiveIntensity: 0 });
  hot.userData.glow = true;
  const fixed = new THREE.Mesh(empty(), hot), fan = new THREE.Mesh(empty(), hot);
  fan.userData = { role: 'fan', noHit: true, tempo: 26, strokes: 9, inkSpeed: 0 }; fan.rotation.z = side * .72;
  asm.add(fixed, fan);
  trackLoad('engine:f22:' + side, loadGlb(ENGINE).then(s => {
    s.updateMatrixWorld(true); put(fixed.geometry, joined(s.getObjectByName('Static')!)); put(fan.geometry, joined(s.getObjectByName('Turbine_1')!));
  }));
  const skin = new THREE.MeshStandardMaterial({ color: 0xa8adb2, vertexColors: true, roughness: .55, metalness: .5, side: THREE.DoubleSide });
  const up = new THREE.Mesh(empty(), skin), low = new THREE.Mesh(empty(), skin);
  for (const m of [up, low]) m.castShadow = m.receiveShadow = true;
  trackLoad('shell:f22:' + side, loadGlb(F22_SHELL).then(s => {
    s.updateMatrixWorld(true); const k = side > 0 ? 1 : 2;
    put(up.geometry, joined(s.getObjectByName('Petal_Upper_' + k)!)); put(low.geometry, joined(s.getObjectByName('Petal_Lower_' + k)!));
  }));
  return { up, low };
}

/** Cold-war jets (ext/newjets/buildJet.js): file and how far aft it moves to clear the tail tube. */
const OLD: Record<string, [string, number]> = {
  mig29: [new URL('../ext/n-shells/mig29-far.glb', import.meta.url).href, 0],
  mig25: [new URL('../ext/n-shells/mig25-far.glb', import.meta.url).href, .15],
  mig25p: [new URL('../ext/n-shells/mig25p-far.glb', import.meta.url).href, 0],
  f104: [new URL('../ext/n-shells/f104-far.glb', import.meta.url).href, 0.226],
  f105: [new URL('../ext/n-shells/f105-far.glb', import.meta.url).href, 0.482],
  f106: [new URL('../ext/n-shells/f106-far.glb', import.meta.url).href, 0.442],
  f8: [new URL('../ext/n-shells/f8-far.glb', import.meta.url).href, 0.413],
  mig21: [new URL('../ext/n-shells/mig21-far.glb', import.meta.url).href, 0],
  mig23: [new URL('../ext/n-shells/mig23-far.glb', import.meta.url).href, .5],
  su15: [new URL('../ext/n-shells/su15-far.glb', import.meta.url).href, .5],
  su17: [new URL('../ext/n-shells/su17-far.glb', import.meta.url).href, 0],
  su24: [new URL('../ext/n-shells/su24-far.glb', import.meta.url).href, .42],
  f86d: [new URL('../ext/n-shells/f86d-far.glb', import.meta.url).href, 0],
  f86: [new URL('../ext/n-shells/f86-far.glb', import.meta.url).href, 0],
  f86f30: [new URL('../ext/n-shells/f86f30-far.glb', import.meta.url).href, 0],
  f86f40: [new URL('../ext/n-shells/f86f40-far.glb', import.meta.url).href, 0],
  rf86f40: [new URL('../ext/n-shells/rf86f40-far.glb', import.meta.url).href, 0],
  hunterf6: [new URL('../ext/n-shells/hunterf6-far.glb', import.meta.url).href, 0],
  mig15: [new URL('../ext/n-shells/mig15-far.glb', import.meta.url).href, 0],
  mig15bis: [new URL('../ext/n-shells/mig15bis-far.glb', import.meta.url).href, 0],
  mig15uti: [new URL('../ext/n-shells/mig15uti-far.glb', import.meta.url).href, 0],
  mig17: [new URL('../ext/n-shells/mig17-far.glb', import.meta.url).href, 0],
  mig17f: [new URL('../ext/n-shells/mig17f-far.glb', import.meta.url).href, 0],
  mig19: [new URL('../ext/n-shells/mig19-far.glb', import.meta.url).href, 0],
  mig19s: [new URL('../ext/n-shells/mig19s-far.glb', import.meta.url).href, 0],
};
/** Swaps the plain outer tubes of `near` for the delivered shell (left and right in one mesh); the dark liner stays. */
export function oldJetShell(id: string, near: THREE.Object3D) {
  const o = OLD[id], noz = near.getObjectByName('noz'); if (!o || !noz) return;
  const tubes: THREE.Mesh[] = []; noz.traverse(q => { if (q instanceof THREE.Mesh && q.material.name === 'jet:metal') tubes.push(q); });
  if (!tubes.length) return;
  near.updateWorldMatrix(true, true);
  const into = tubes[0]!.matrixWorld.clone().invert().multiply(near.matrixWorld);
  trackLoad('nozzle:' + id, loadGlb(o[0]).then(s => {
    s.updateMatrixWorld(true);
    put(tubes[0]!.geometry, joined(s).translate(0, 0, -o[1]).applyMatrix4(into));
    for (const t of tubes.slice(1)) put(t.geometry, empty());
  }));
}

/** B-52H: tail rims of the eight jet pipes, laid over the GLB airframe. */
export function pipeRims(near: THREE.Group) {
  const m = new THREE.Mesh(empty(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .55, side: THREE.DoubleSide }));
  near.add(m); trackLoad('rims:b52h', loadGlb(new URL('../ext/n-shells/b52h-far.glb', import.meta.url).href).then(s => { s.updateMatrixWorld(true); put(m.geometry, joined(s)); }));
}

/** Landing-gear legs by Codex M14/M15 (CC0 tyre treads, own work): strut and wheels only, on the game's own leg pivots, so the
 * retraction stays as it was; the painted doors stay the game's. The far outlines are unchanged. */
const LEG = {
  f22: new URL('../ext/n-gear/f22.glb', import.meta.url).href,
  f35a: new URL('../ext/n-gear/f35a.glb', import.meta.url).href,
  f15ex: new URL('../ext/n-gear/f15ex.glb', import.meta.url).href,
  f16c: new URL('../ext/n-gear/f16c.glb', import.meta.url).href,
  su27: new URL('../ext/n-gear/su27.glb', import.meta.url).href,
  su35: new URL('../ext/n-gear/su35.glb', import.meta.url).href,
  mig29: new URL('../ext/n-gear/mig29.glb', import.meta.url).href,
  j20: new URL('../ext/n-gear/j20.glb', import.meta.url).href,
  j10c: new URL('../ext/n-gear/j10c.glb', import.meta.url).href,
};
const LEGS: Record<string, string> = { f22: LEG.f22, f35: LEG.f35a, f15: LEG.f15ex, f15a: LEG.f15ex, f15c: LEG.f15ex, f15e: LEG.f15ex, f16: LEG.f16c, f16a: LEG.f16c, f16b: LEG.f16c, f16c: LEG.f16c, f16d: LEG.f16c,
  su27: LEG.su27, su27ub: LEG.su27, su35: LEG.su35, mig29: LEG.mig29, j20: LEG.j20, j10c: LEG.j10c };
const legMat = new THREE.MeshStandardMaterial({ name: 'gear:m14', vertexColors: true, roughness: .5, metalness: .3 });
export function gearLegs(portrait: string, gear: THREE.Object3D) {
  const url = Object.hasOwn(LEGS, portrait) ? LEGS[portrait]! : undefined; if (!url) return;
  const legs = gear.children.filter(o => o.userData.role === 'gleg'); if (legs.length !== 3) return;
  const slots = legs.map(leg => { const old = leg.children.filter((o): o is THREE.Mesh => o instanceof THREE.Mesh), m = new THREE.Mesh(empty(), legMat); m.castShadow = m.receiveShadow = true; leg.add(m); return { leg, old, m }; });
  trackLoad('gear:' + portrait, loadGlb(url).then(s => {
    s.updateMatrixWorld(true);
    for (const { leg, old, m } of slots) {
      const x = leg.position.x, o = s.getObjectByName(Math.abs(x) < .01 ? 'Gear_Nose' : x > 0 ? 'Gear_L' : 'Gear_R') as THREE.Mesh | undefined;
      if (!o?.isMesh) throw Error('no leg'); // already in the game's axes about the leg's pivot
      put(m.geometry, o.geometry); for (const q of old) put(q.geometry, empty());
    }
  }));
}
