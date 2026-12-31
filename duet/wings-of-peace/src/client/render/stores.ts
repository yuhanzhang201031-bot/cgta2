// Missiles and aircraft stores, built from the central missile catalogue (shared/missiles.ts). Each missile class has
// its own body, nose, fins, intakes, colours and exhaust, so stores on the pylons and missiles in flight read
// differently. Geometry is built once per store type and shared by every copy (nothing here is disposed per copy).
import { catalog as STRIKE_CATALOG } from '../ext/strikemissiles/catalog.js';
import { glbPart } from './glbJets';
import { foldedStrike, foldsWings } from './strikeStow';
import * as THREE from 'three';
import { MissileLook, MissileSpec, StationKind, roleOf, storeInfo } from '../../shared/missiles';
import { Item, MAX_PER_STORE, STORE_BY_ID, airframe, assignStations, itemsCode, planItems, stationGroups, stationPlan } from '../../shared/armory';
import { VehicleDef } from '../../shared/vehicles';
import { M, Part, box } from './kit';
import { flat, latheZ } from './airkit';
import { MISSILES as MISSILE_ART, carriedMissile } from '../ext/missiles/index.js';
import { settings } from '../settings';

const MSL = {
  paint: () => M('msl:paint', () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0.2, vertexColors: true })),
  glass: () => M('msl:glass', () => new THREE.MeshStandardMaterial({ color: 0x1d2a33, roughness: 0.08, metalness: 0.9 })),
  dark: () => M('msl:dark', () => new THREE.MeshStandardMaterial({ color: 0x2a2c2e, roughness: 0.5, metalness: 0.7, side: THREE.DoubleSide })),
  pylon: () => M('msl:pylon', () => new THREE.MeshStandardMaterial({ color: 0x8e9498, roughness: 0.55, metalness: 0.35 })),
};

/** Length and radius of a store (its own size envelope, else its class look). */
export function storeDims(sp: MissileSpec): { L: number; r: number; look: MissileLook } {
  const info = storeInfo(sp), look = info.look;
  const env = sp.env ?? (roleOf(sp) === 'torpedo' ? null : info.env);
  return { L: env ? env[0] : look.len, r: (env ? env[1] : look.dia) / 2, look };
}

/** Fin plate in the y-z plane: root chord at y = 0 starting at z = 0 and running aft; tip at y = span. */
function finGeo(span: number, root: number, tip: number, sweep: number, t = 0.012) {
  return flat([[0, 0], [span, -sweep], [span, -sweep - tip], [0, -root]], t).rotateZ(Math.PI / 2);
}

/** Add a ring of n fins around the body (radius r) with their leading edge root at z. */
function finRing(p: Part, color: number, n: number, r: number, z: number, span: number, root: number, tip: number, sweep: number, rot: number, t = 0.012) {
  for (let i = 0; i < n; i++) p.add(MSL.paint(), finGeo(span, root, tip, sweep, t).translate(0, r * 0.92, z).rotateZ(rot + (i / n) * Math.PI * 2), color);
}

const shade = (c: number, k: number) => new THREE.Color(c).multiplyScalar(k).getHex();

/** A 70-80 mm folding-fin rocket as it leaves a pod. */
const ROCKET = { L: 1.6, r: 0.04 };
function buildRocket(sp: MissileSpec): THREE.Group {
  const { L, r } = ROCKET, h = L / 2, p = new Part(0.2), look = storeInfo(sp).look;
  p.add(MSL.paint(), latheZ([[h, 0.004], [h - r * 3, r * 0.8], [h - r * 4.2, r], [-h + 0.02, r], [-h, r * 0.8]], 10), 0xb9bcb0);
  p.add(MSL.paint(), latheZ([[h - r * 4.3, r * 1.02], [h - r * 5.3, r * 1.02]], 10), look.band);
  finRing(p, 0x8a8e84, 4, r, -h + L * 0.1, r * 2.2, L * 0.08, L * 0.06, L * 0.02, Math.PI / 4, 0.008);
  p.add(MSL.dark(), latheZ([[-h + 0.01, r * 0.6], [-h - 0.03, r * 0.5]], 8));
  const g = new THREE.Group(); p.build(g, true); return g;
}

/** One missile or store, nose toward +z, centred on its length. stowed: wings folded as carried on a pylon. */
function buildMissile(sp: MissileSpec, stowed: boolean): THREE.Group {
  if (!stowed && roleOf(sp) === 'rocketPod') return buildRocket(sp);
  const { L, r, look } = storeDims(sp);
  const p = new Part(0.2), col = look.paint, h = L / 2;
  const X = Math.PI / 4;
  const body = (prof: [number, number][], seg = 14, color = col) => p.add(MSL.paint(), latheZ(prof, seg), color);
  // ---- nose and body
  let bodyFront = h;
  switch (look.nose) {
    case 'ir':
      p.add(MSL.glass(), latheZ([[h, 0.003], [h - r * 0.35, r * 0.62], [h - r * 0.75, r * 0.86]], 12));
      bodyFront = h - r * 0.75; body([[bodyFront, r * 0.86], [bodyFront - r * 0.6, r]]); break;
    case 'radome':
      body([[h, 0.004], [h - r * 1.6, r * 0.62], [h - r * 3.2, r * 0.97], [h - r * 3.5, r]], 14, shade(col, 0.82));
      bodyFront = h - r * 3.5; break;
    case 'ogive':
      body([[h, 0.004], [h - r * 2.5, r * 0.5], [h - r * 5, r * 0.9], [h - r * 6.2, r]], 14, shade(col, 0.9));
      bodyFront = h - r * 6.2; break;
    case 'blunt':
      p.add(MSL.glass(), latheZ([[h + 0.005, 0.003], [h, r * 0.42]], 12));
      body([[h, r * 0.42], [h - r * 0.45, r * 0.82], [h - r * 1.3, r]]); bodyFront = h - r * 1.3; break;
    case 'facet': {
      // chined, flat-sided nose and body: four-sided lathe turned to a flattened diamond
      const g = latheZ([[h, 0.01], [h - r * 3.6, r * 1.05], [-h + r * 0.5, r * 1.05], [-h, r * 0.8]], 4).rotateZ(X).scale(1.35, 0.7, 1);
      p.add(MSL.paint(), g, col); bodyFront = -h; break;
    }
    case 'seeker':
      p.add(MSL.glass(), latheZ([[h, 0.003], [h - r * 0.4, r * 0.72], [h - r * 0.85, r * 0.96]], 12));
      bodyFront = h - r * 0.85; body([[bodyFront, r * 0.96], [bodyFront - r * 0.4, r]]); break;
    case 'kit':
      // laser/GPS guidance kit on the bomb's nose, then the bomb body
      body([[h, 0.02], [h - 0.3, r * 0.42], [h - 0.55, r * 0.45]], 12, shade(col, 0.8));
      p.add(MSL.glass(), latheZ([[h + 0.01, 0.003], [h, r * 0.25]], 10));
      body([[h - 0.55, r * 0.45], [h - 1.0, r], [-h + 0.75, r], [-h + 0.15, r * 0.55]], 16);
      bodyFront = -h; break;
    case 'round':
      body([[h, 0.01], [h - r * 0.6, r * 0.8], [h - r * 1.1, r]]); bodyFront = h - r * 1.1; break;
  }
  if (bodyFront > -h) body([[bodyFront, r], [-h + r * 0.4, r], [-h, r * 0.86]]);
  // ---- warhead band and (for boosted missiles) a booster joint
  if (look.nose !== 'facet') p.add(MSL.paint(), latheZ([[h - L * 0.24, r * 1.015], [h - L * 0.27, r * 1.015]], 14), look.band);
  if (look.fins === 'booster') p.add(MSL.paint(), latheZ([[-h + L * 0.36, r * 1.03], [-h + L * 0.33, r * 1.03]], 14), shade(col, 0.6));
  // ---- tail: nozzle (powered) or flat end
  if (look.flameLen > 0) p.add(MSL.dark(), latheZ([[-h + 0.01, r * 0.62], [-h - 0.05, r * 0.55], [-h - 0.05, r * 0.4]], 12));
  // ---- fins
  const fc = shade(col, 0.95);
  switch (look.fins) {
    case 'canard-tail':
      finRing(p, fc, 4, r, -h + L * 0.11, r * 2.0, L * 0.1, L * 0.045, L * 0.06, X);
      finRing(p, fc, 4, r, h - r * 4.5, r * 1.15, L * 0.05, L * 0.02, L * 0.03, X);
      break;
    case 'strake-tail':
      finRing(p, fc, 4, r, h - L * 0.3, r * 0.75, L * 0.3, L * 0.22, L * 0.06, X);
      finRing(p, fc, 4, r, -h + L * 0.09, r * 1.8, L * 0.085, L * 0.04, L * 0.045, X);
      break;
    case 'big-tail':
      finRing(p, fc, 4, r, -h + L * 0.2, r * 1.5, L * 0.19, L * 0.08, L * 0.11, X, 0.02);
      finRing(p, fc, 4, r, h - L * 0.25, r * 0.28, L * 0.38, L * 0.34, L * 0.04, X);
      break;
    case 'wing-tail':
      finRing(p, fc, 4, r, L * 0.06, r * (stowed ? 1.4 : 2.3), L * 0.15, L * 0.05, L * 0.09, X);
      finRing(p, fc, 4, r, -h + L * 0.09, r * 1.5, L * 0.085, L * 0.04, L * 0.04, X);
      break;
    case 'facet-wing': {
      // pop-out wings on the back: folded flat along the body when carried, spread in flight; one vertical fin
      const span = stowed ? r * 0.6 : storeInfo(sp).env[2] / 2;
      for (const sd of [1, -1]) p.add(MSL.paint(), flat([[0, 0], [sd * span, -L * 0.12], [sd * span, -L * 0.2], [0, -L * 0.3]], 0.025).translate(0, r * 0.72, L * 0.08), fc);
      p.add(MSL.paint(), finGeo(r * 1.3, L * 0.12, L * 0.05, L * 0.08, 0.02).translate(0, r * 0.7, -h + L * 0.13), fc);
      break;
    }
    case 'ramjet':
      finRing(p, fc, 4, r, -h + L * 0.075, r * 1.25, L * 0.07, L * 0.04, L * 0.03, X);
      break;
    case 'delta':
      finRing(p, fc, 4, r, h - L * 0.25, r * 1.55, L * 0.48, 0.02, L * 0.44, X);
      finRing(p, fc, 4, r, -h + L * 0.06, r * 0.95, L * 0.055, L * 0.03, L * 0.025, X);
      break;
    case 'glide-kit':
      finRing(p, fc, 4, r * 0.6, -h + L * 0.17, r * 1.5, L * 0.15, L * 0.11, L * 0.04, X, 0.018);
      finRing(p, fc, 4, r, h - L * 0.35, r * 0.32, L * 0.26, L * 0.2, L * 0.05, X, 0.015);
      break;
    case 'booster':
      finRing(p, fc, 4, r, -h + L * 0.1, r * 2.1, L * 0.095, L * 0.05, L * 0.04, 0);
      finRing(p, fc, 4, r, h - L * 0.45, r * 0.9, L * 0.14, L * 0.08, L * 0.05, 0);
      break;
    case 'roll':
      finRing(p, fc, 4, r, -h + L * 0.065, r * 1.25, L * 0.06, L * 0.04, L * 0.02, 0);
      finRing(p, fc, 2, r, h - r * 4, r * 1.0, L * 0.04, L * 0.02, L * 0.02, 0);
      break;
    case 'popout':
      finRing(p, fc, 4, r, 0, r * 1.5, L * 0.13, L * 0.07, L * 0.05, X);
      finRing(p, fc, 4, r, -h + L * 0.08, r * 1.0, L * 0.07, L * 0.05, L * 0.02, 0);
      break;
    case 'pod': {
      // rocket pod: blunt fairing, a dark face of launch tubes front and back, two suspension bands
      p.add(MSL.dark(), new THREE.CircleGeometry(r * 0.8, 16).translate(0, 0, h - r * 1.1 + 0.004));
      for (let i = 0; i < 7; i++) {
        const a = (i / 6) * Math.PI * 2, rr = i === 6 ? 0 : r * 0.5;
        p.add(MSL.dark(), new THREE.CylinderGeometry(r * 0.13, r * 0.13, 0.04, 8).rotateX(Math.PI / 2).translate(Math.cos(a) * rr, Math.sin(a) * rr, -h - 0.005));
      }
      for (const z of [h * 0.35, -h * 0.35]) p.add(MSL.paint(), latheZ([[z + 0.04, r * 1.03], [z - 0.04, r * 1.03]], 16), look.band);
      break;
    }
    case 'box-tail':
      // low-drag general-purpose bomb: conical tail with four box fins
      finRing(p, fc, 4, r * 0.62, -h + L * 0.2, r * 1.05, L * 0.2, L * 0.17, L * 0.025, X, 0.016);
      p.add(MSL.paint(), latheZ([[h - L * 0.3, r * 1.02], [h - L * 0.33, r * 1.02]], 14), look.band);
      break;
    case 'torpedo':
      finRing(p, fc, 4, r * 0.55, -h + L * 0.08, r * 0.55, L * 0.06, L * 0.04, L * 0.02, 0);
      p.add(MSL.dark(), new THREE.TorusGeometry(r * 0.75, 0.025, 6, 18).translate(0, 0, -h - 0.03));
      break;
  }
  // ---- intakes
  if (look.intake === 'ventral') {
    p.add(MSL.paint(), box(r * 0.9, r * 0.45, L * 0.22).translate(0, -r * 0.92, -L * 0.12), shade(col, 0.85));
    p.add(MSL.dark(), box(r * 0.75, r * 0.3, 0.01).translate(0, -r * 0.95, -L * 0.12 + L * 0.11 + 0.006));
  } else if (look.intake === 'side4') {
    for (let i = 0; i < 4; i++) {
      const a = X + (i / 4) * Math.PI * 2;
      const duct = box(r * 0.55, r * 0.42, L * 0.32).translate(0, r * 1.05, -L * 0.17).rotateZ(a);
      p.add(MSL.paint(), duct, shade(col, 0.88));
      p.add(MSL.dark(), box(r * 0.45, r * 0.32, 0.01).translate(0, r * 1.05, -L * 0.17 + L * 0.16 + 0.006).rotateZ(a));
    }
  }
  const g = new THREE.Group();
  p.build(g, true);
  return g;
}

// Outside shapes from ext/strikemissiles (its SOURCES.md): always in flight, and on a pylon where ext/missiles has none.
const STRIKE_ART: Record<string, string> = { agm65: 'agm-65', agm65d: 'agm-65', agm84: 'agm-84d', rgm84: 'agm-84d', yj83k: 'yj-83', yj12: 'yj-12', yj18: 'yj-18', jassm: 'agm-158a',
  yj62: 'yj-62', yj8: 'yj-8', rgm109c: 'rgm-109c', stormshadow: 'storm-shadow' };
function strikeArt(sp: MissileSpec, stowed: boolean): THREE.Group | null {
  const a = STRIKE_ART[sp.id] && STRIKE_CATALOG.find(c => c.id === STRIKE_ART[sp.id]);
  if (!a) return null;
  const g = new THREE.Group(), body = stowed && foldsWings(a.id) ? foldedStrike(a.id, a.near.url) : glbPart('store:' + sp.id, a.near.url);
  body.scale.setScalar(storeDims(sp).L / a.lengthM); g.add(body); return g;
}
const protoCache = new Map<string, THREE.Group>();
/** Shared prototype of a store or missile (clone it; the geometry stays shared). */
export function missileProto(sp: MissileSpec, stowed = true): THREE.Group {
  const key = sp.id + (stowed ? ':s' : ':f');
  let g = protoCache.get(key);
  if (!g) {
    // stores on a pylon: the detailed model (ext/missiles, real proportions, folded wings) when there is one,
    // scaled to the catalogue length so the existing station and pylon placement still fits it
    const art = stowed && MISSILE_ART[sp.id] ? carriedMissile(sp, { quality: settings.gfx.effects }) : undefined;
    if (art) { g = new THREE.Group(); art.scale.setScalar(storeDims(sp).L / MISSILE_ART[sp.id].L); g.add(art); }
    else g = strikeArt(sp, stowed) ?? buildMissile(sp, stowed);
    protoCache.set(key, g);
  }
  return g;
}

// ------------------------------------------------------------------------------------- missiles in flight
const flameGeo = new THREE.SphereGeometry(1, 10, 8).translate(0, 0, -1);
const flameMat = (c: number) => M('msl:flame:' + c, () => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false })) as THREE.MeshBasicMaterial;

/**
 * Missile model for flight: the class's body drawn about three metres per size unit (as before, so missiles stay
 * readable at combat distances), with its own exhaust colour and plume length. Returns the group and the flame.
 */
export function flightModel(sp: MissileSpec | undefined): { g: THREE.Group; flame: THREE.Object3D | null; smoke: number; scale: number } {
  const g = new THREE.Group();
  if (!sp) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 3, 8).rotateX(Math.PI / 2), MSL.dark()); g.add(m);
    return { g, flame: null, smoke: 0.5, scale: 1 };
  }
  const rocket = roleOf(sp) === 'rocketPod';
  const dims = storeDims(sp), look = dims.look, L = rocket ? ROCKET.L : dims.L, r = rocket ? ROCKET.r * 1.6 : dims.r;
  const k = rocket ? 1.4 : Math.max(1, (3 * (sp.size ?? 1)) / L);
  const body = missileProto(sp, false).clone(); body.scale.setScalar(k); g.add(body);
  let flame: THREE.Object3D | null = null;
  if (look.flameLen > 0) {
    const fm = new THREE.Mesh(flameGeo, flameMat(look.flame));
    fm.scale.set(r * 0.9 * k, r * 0.9 * k, look.flameLen * k * 0.5); fm.position.z = -L / 2 * k - 0.05; fm.name = 'flame';
    g.add(fm); flame = fm;
  }
  return { g, flame, smoke: look.smoke, scale: k };
}

// ------------------------------------------------------------------------------------- stores on an airframe
/** Attachment point of a hardpoint under the airframe (computed by the aircraft model builder). */
export interface Seat { kind: StationKind; x: number; y: number; z: number; side: number; /** index of its hardpoint in AIR_HP */ hp?: number }

const pylonCache = new Map<string, THREE.Group>();
/** Pylon (or rail) for a station kind, top at y = 0; drop = distance down to the store's top. */
function pylon(kind: StationKind, bomb: boolean, multi: boolean): { g: THREE.Group; drop: number } {
  const drop = kind === 'fus' ? 0.06 : kind === 'tip' ? 0.06 : 0.42;
  const key = `${kind}:${bomb}:${multi}`;
  let g = pylonCache.get(key);
  if (!g) {
    g = new THREE.Group();
    const p = new Part(0.2), m = MSL.pylon();
    if (kind === 'tip') p.add(m, box(0.08, 0.1, 2.4));
    else if (kind === 'fus') p.add(m, box(0.12, 0.06, 1.2).translate(0, -0.03, 0));
    else {
      p.add(m, box(0.1, drop, 2.0).translate(0, -drop / 2, -0.05));
      p.add(m, latheZ([[0.35, 0.01], [0, 0.05]], 6).scale(1, drop * 10, 1).translate(0, -drop / 2, 0.95));
    }
    // launch rail for missiles, ejector rack with sway braces for bombs and multi-store racks
    if (bomb || multi) { p.add(m, box(multi ? 0.5 : 0.16, 0.08, 1.1).translate(0, -drop - 0.03, 0)); for (const sd of [1, -1]) p.add(MSL.dark(), box(0.03, 0.08, 0.03).translate(sd * 0.12, -drop - 0.09, 0.3)); }
    else if (kind !== 'tip') p.add(m, box(0.07, 0.06, 1.8).translate(0, -drop - 0.02, -0.1));
    p.build(g, true);
    pylonCache.set(key, g);
  }
  return { g, drop: drop + (bomb || multi ? 0.08 : 0.05) };
}

// Display props only: neutral whites were disappearing against the sky. Keep all
// original vertices, transforms and saturated decal colours. The cooler enamel
// is just one extra colour attribute per cached mesh, never a new draw call.
const propColours=new WeakMap<THREE.BufferGeometry,THREE.BufferGeometry>();
function enamel(g:THREE.BufferGeometry){
  const old=propColours.get(g);if(old)return old;
  const {color:c,normal:n}=g.attributes;
  if(!c||!n)return g;
  const layer=new THREE.BufferGeometry();
  layer.setIndex(g.index);
  for(const [k,a] of Object.entries(g.attributes))layer.setAttribute(k,a);
  const tint=new Float32Array(c.count*3);
  for(let i=0;i<c.count;i++){
    const r=c.getX(i),v=c.getY(i),b=c.getZ(i),hi=Math.max(r,v,b),lo=Math.min(r,v,b);
    // Paint fake cool fill on the shaded underside and soft contact at the top.
    // Preserve strong colours in the original, fictional livery.
    const matte=Math.min(1,Math.max(0,(lo-.12)*2.55))*Math.max(0,1-(hi-lo)*3.5);
    const side=1-Math.abs(n.getY(i));
    const bright=.32+.33*side+.10*Math.max(0,-n.getY(i));
    tint[3*i]=r*(1-matte+matte*bright*.82);
    tint[3*i+1]=v*(1-matte+matte*bright*.94);
    tint[3*i+2]=b*(1-matte+matte*bright*1.05);
  }
  layer.setAttribute('color',new THREE.BufferAttribute(tint,3));
  propColours.set(g,layer);
  return layer;
}
function dressProps(root:THREE.Group){
  root.traverse(o=>{
    if(!(o instanceof THREE.Mesh))return;
    if(o.material===MSL.paint())o.geometry=enamel(o.geometry);
    if(o.material===MSL.pylon()){
      o.material=M('studio:accessory-base',()=>new THREE.MeshStandardMaterial({
        color:0x696f76,roughness:.64,metalness:.24
      }));
    }
  });
}

/**
 * Hang a loadout on the airframe's hardpoints. The station assignment is the armory's own (shared/armory.ts), so
 * what the player sees is what the server allows. Returns the group and, per item, its store objects in firing
 * order (outboard first): show the first `visible` of each list.
 */
export function buildStores(def: VehicleDef, seats: Seat[], items: Item[]): { g: THREE.Group; lists: THREE.Object3D[][]; internal: number[] } {
  const g = new THREE.Group(); g.name = 'stores';
  const lists: THREE.Object3D[][] = items.map(() => []), internal = items.map(() => 0);
  g.userData.bayCount=items.map(()=>0);
  // the player's station-by-station plan, when it hangs exactly these stores: every store goes where it was put
  const plan = stationPlan(def.id), sortCode = (x: Item[]) => itemsCode([...x].sort((a, b) => (a[0] < b[0] ? -1 : 1)));
  if (plan && items.length && sortCode(planItems(def, plan)) === sortCode(items)) return planStores(def, seats, items, plan, g, lists, internal);
  const kinds = items.length ? assignStations(airframe(def), items) : null;
  if (!kinds) return { g, lists, internal };
  // seats per kind, outboard pairs first (left, right, left, right ...)
  const pool = new Map<StationKind, Seat[]>();
  for (const s of seats) (pool.get(s.kind) ?? pool.set(s.kind, []).get(s.kind)!).push(s);
  for (const l of pool.values()) l.sort((a, b) => Math.abs(b.x) - Math.abs(a.x) || b.side - a.side);
  // lighter stores (missiles) take outboard stations, heavy ones inboard
  const order = items.map((_, i) => i).sort((a, b) => storeInfo(STORE_BY_ID.get(items[a][0])!).cost - storeInfo(STORE_BY_ID.get(items[b][0])!).cost);
  for (const i of order) {
    const [id, n] = items[i], sp = STORE_BY_ID.get(id)!, info = storeInfo(sp), per = info.perStation;
    const { L, r } = storeDims(sp);
    const bomb = sp.guidance === 'gbu';
    let left = n;
    const placed: { o: THREE.Object3D; ax: number }[] = [];
    for (const k of kinds[i]) {
      const cnt = Math.min(per, left); left -= cnt;
      if (k === 'bay' || k === 'side') { if(k==='bay')g.userData.bayCount[i]+=cnt;internal[i] += cnt; continue; }
      const seat = pool.get(k)?.shift();
      if (!seat) { internal[i] += cnt; continue; }
      const st = new THREE.Group(); st.position.set(seat.x, seat.y, seat.z);
      const pl = pylon(k, bomb, per > 1); st.add(pl.g.clone());
      for (let j = 0; j < cnt; j++) {
        // multi-store rack: two side by side, a second pair below
        const ox = per > 1 ? (j % 2 ? 1 : -1) * (r + 0.03) : 0, oy = per > 1 ? -Math.floor(j / 2) * (2 * r + 0.05) : 0;
        const o = missileProto(sp, true).clone();
        o.position.set(ox, -pl.drop - r + oy, k === 'tip' ? -0.1 : -0.1 - Math.max(0, L - 3.6) * 0.15);
        if (k === 'tip') o.position.y = -0.05 - r;
        o.userData.store = id;
        st.add(o); placed.push({ o, ax: Math.abs(seat.x) + Math.abs(ox) * 0.01 + j * 0.001 });
      }
      g.add(st);
    }
    // firing order: outboard first, alternating sides (the list is shown front to back, so outboard goes last)
    placed.sort((a, b) => a.ax - b.ax);
    lists[i] = placed.map((p) => p.o);
  }
  dressProps(g);
  return { g, lists, internal };
}

/** Hang one rack of cnt stores of sp on a seat (multi-store racks two abreast, a second pair below). */
function hangRack(sp: MissileSpec, k: StationKind, seat: Seat, cnt: number, id: string, placed: { o: THREE.Object3D; ax: number }[]) {
  const info = storeInfo(sp), per = info.perStation, { L, r } = storeDims(sp), bomb = sp.guidance === 'gbu';
  const st = new THREE.Group(); st.position.set(seat.x, seat.y, seat.z);
  const pl = pylon(k, bomb, per > 1); st.add(pl.g.clone());
  for (let j = 0; j < cnt; j++) {
    const ox = per > 1 ? (j % 2 ? 1 : -1) * (r + 0.03) : 0, oy = per > 1 ? -Math.floor(j / 2) * (2 * r + 0.05) : 0;
    const o = missileProto(sp, true).clone();
    o.position.set(ox, -pl.drop - r + oy, k === 'tip' ? -0.1 : -0.1 - Math.max(0, L - 3.6) * 0.15);
    if (k === 'tip') o.position.y = -0.05 - r;
    o.userData.store = id;
    st.add(o); placed.push({ o, ax: Math.abs(seat.x) + Math.abs(ox) * 0.01 + j * 0.001 });
  }
  return st;
}

function planStores(def: VehicleDef, seats: Seat[], items: Item[], plan: string[], g: THREE.Group, lists: THREE.Object3D[][], internal: number[]) {
  const groups = stationGroups(def);
  const placed: { o: THREE.Object3D; ax: number }[][] = items.map(() => []);
  plan.forEach((id, gi) => {
    const grp = groups[gi], i = items.findIndex((x) => x[0] === id);
    if (!id || !grp || i < 0) return;
    const sp = STORE_BY_ID.get(id)!, per = storeInfo(sp).perStation;
    const mine = grp.hp >= 0 ? seats.filter((s) => s.hp === grp.hp) : [];
    if (!mine.length) { if(grp.kind==='bay')g.userData.bayCount[i]+=grp.n*per;internal[i] += grp.n * per; return; }
    for (const seat of mine) g.add(hangRack(sp, grp.kind, seat, per, id, placed[i]));
  });
  placed.forEach((pl, i) => { pl.sort((a, b) => a.ax - b.ax); lists[i] = pl.map((p) => p.o); });
  dressProps(g);
  return { g, lists, internal };
}

/** Parse a store code 'id:hung:visible,...' (snapshot) or 'id:n,...' (armory) into items and visible counts. */
export function parseStoreCode(code: string): { items: Item[]; vis: number[] } {
  const items: Item[] = [], vis: number[] = [];
  if (!code) return { items, vis };
  for (const part of code.split(',')) {
    const [id, n, v] = part.split(':');
    if (!STORE_BY_ID.has(id)) continue;
    const nn = Math.max(0, Math.min(MAX_PER_STORE, Number(n) | 0));
    items.push([id, nn]); vis.push(v === undefined ? nn : Math.max(0, Math.min(nn, Number(v) | 0)));
  }
  return { items, vis };
}

// Reuse the current loadout geometry for the slots that fit the articulated internal racks.
// The pylon lists and the simulation's inventory remain independent of the inspection pose.
export function mountInternal(near:THREE.Object3D,group:THREE.Group,items:Item[],internal:number[]){
  const bays=near.children.filter(c=>c.userData.rack);
  const out:{item:number;index:number;o:THREE.Object3D}[]=[];
  const rounds=new THREE.Group();rounds.name='bay-rounds';rounds.visible=false;group.add(rounds);
  let slot=0;
  for(let item=0;item<items.length;item++){
    const spec=STORE_BY_ID.get(items[item][0]);
    if(!spec)continue;
    const num=Math.min(internal[item],group.userData.bayCount[item]);
    for(let index=0;index<num;index++){
      const bay=bays[slot%bays.length];if(!bay)return out;
      const {w,length,count}=bay.userData.rack,n=Math.floor(slot/bays.length);
      if(n>=count)return out;
      const o=missileProto(spec,true).clone(),box=new THREE.Box3().setFromObject(o);
      const size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
      const f=Math.min(1,(length-.13)/size.z,1.9*w/count/size.x,.25/size.y);
      o.scale.multiplyScalar(f);
      o.position.copy(bay.position).add(new THREE.Vector3(w*((n+.5)*2/count-1),-.276,0)).addScaledVector(center,-f);
      rounds.add(o);out.push({item,index,o});slot++;
    }
  }
  return out;
}
