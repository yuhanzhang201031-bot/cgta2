// Procedural warships: lofted hulls with sheer and flare, layered superstructures, gun houses with
// elevating barrels, VLS cells, radars, funnels and masts. +z is the bow, y=0 the waterline.
import * as THREE from 'three';
import { Slot, VehicleDef } from '../../shared/vehicles';
import { AD_CHOICES, AD_SYSTEMS } from '../../shared/naval';
import { MAT, Part, box, cylX, cylY, cylZ, prism, sphere, tr } from './kit';
import { smoothstep } from '../../shared/noise';
import { HullForm, hullDeckY, hullForm, hullKeelY, hullX } from '../../shared/hull';
import { skinMaterial } from './skins';
import { buildBattleship, hasBattleshipLayout } from './models_bb_ships';
import { buildModern, hasModernLayout } from './models_modern';
import { buildWorkboat } from './workboats';

export interface ShipModel {
  root: THREE.Group;
  /** per weapon slot index, per turret: yaw object and pitch object */
  mounts: { yaw: THREE.Object3D; pitch: THREE.Object3D }[][];
  radars: THREE.Object3D[];
  bridge: THREE.Object3D;
}

/** Hull loft: stations along z with a rounded bilge, flared bow, transom stern and sheer (shared hull form). */
export function hullGeometry(hf: HullForm & { transomSlope?:number }, NS = 80, NP = 14) {
  const { L, B } = hf, modern = hf.modern;
  const rake = L * hf.rake;
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const deck: [number, number, number][][] = [];
  const red = new THREE.Color(0xd34a36), grey = new THREE.Color(1, 1, 1), boot = new THREE.Color(0x30343a);
  const shaderow=(k:number, y:number)=>{
    const before=Math.max(2,Math.round((NP-3)*.57));
    return NP<9 ? (y<-.32?red:y<.33?boot:grey) : k<=before?red:k<=before+2?boot:grey;
  };
  for (let i = 0; i <= NS; i++) {
    const t = i / NS; // 0 stern -> 1 bow
    const z = -L / 2 + t * L;
    const bowF = smoothstep(hf.bowStart, 1, t);
    const deckY = hullDeckY(hf, t), keelY = hullKeelY(hf, t);
    const ring: [number, number, number][] = [];
    for (let k = 0; k <= NP; k++) {
      // Pin rows to the boot stripe instead of sampling its colour from
      // an arbitrary ring. This keeps the waterline level at both ends.
      let y:number;
      if(NP>=9){
        const below=Math.max(2,Math.round((NP-3)*.57)), at=below+3;
        const boot=Math.min(.385,-keelY*.64);
        if(k<=below)y=keelY+(-boot-keelY)*Math.pow(k/below,1.36);
        else if(k===below+1)y=-boot+.057;
        else if(k===below+2)y=.29;
        else y=.365+(deckY-.365)*(k-at)/(NP-at);
      } else y=keelY+(deckY-keelY)*k/NP;
      const f=(y-keelY)/(deckY-keelY);
      const x = i === NS ? 0 : hullX(hf, t, y);
      // raked stem: the upper hull reaches further forward than the forefoot
      const zz = z + rake * Math.pow(bowF, 3) * (f - 0.5);
      // historic cruiser stern: the counter rounds in toward the rudder below the knuckle
      const zs = !modern && t < 0.06 ? zz + (1 - f) * L * 0.012 * (1 - t / 0.06) : zz;
      // A short inclined transom on the two new silhouettes. Taper out
      // the change before the straight middle section of the hull.
      const aft=(hf.transomSlope??0)*L*(1-smoothstep(0,.143,t))
        *Math.min(1.14,Math.max(0,(deckY-y)/Math.max(1,deckY)));
      ring.push([x, y, zs+aft]);
    }
    deck.push(ring);
  }
  // build both sides
  for (const side of [1, -1]) {
    const base = pos.length / 3;
    for (let i = 0; i <= NS; i++) for (let k = 0; k <= NP; k++) {
      const [x, y, z] = deck[i][k];
      pos.push(x * side, y, z);
      const c=shaderow(k,y);
      const f=c===grey?.80+.20*Math.min(1,Math.max(0,y/deck[i][NP][1])):1;
      // Wide, low-contrast unevenness in the topcoat breaks up tiling at
      // profile distance. No new texture fetch in the actual game shader.
      const fade = c===grey?1+.025*Math.sin(z*.13+side*.22)+.017*Math.cos(z*.53+.15*y):1;
      const wash = c===grey?Math.max(0,1-y*.48):0;
      col.push(c.r*f*fade*(1-wash*.066),c.g*f*fade*(1-wash*.031),c.b*f*fade);
    }
    for (let i = 0; i < NS; i++) for (let k = 0; k < NP; k++) {
      const a = base + i * (NP + 1) + k, b = a + 1, c = a + NP + 1, d = c + 1;
      if (side > 0) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
    }
  }
  // Close the missing strip along the keel for low-angle inspection.
  const keelBase=pos.length/3;
  for(let i=0;i<=NS;i++){
    const [x,y,z]=deck[i][0];
    pos.push(x,y,z,-x,y,z);col.push(red.r,red.g,red.b,red.r,red.g,red.b);
    if(i){const a=keelBase+(i-1)*2;idx.push(a,a+2,a+1,a+1,a+2,a+3);}
  }
  // transom (stern plate)
  const sb = pos.length / 3;
  for (let k = 0; k <= NP; k++) { const [x, y, z] = deck[0][k]; pos.push(x, y, z, -x, y, z); const c=shaderow(k,y);col.push(c.r,c.g,c.b,c.r,c.g,c.b); }
  for (let k = 0; k < NP; k++) { const a = sb + k * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // deck surface
  const dp: number[] = [], di: number[] = [];
  for (let i = 0; i <= NS; i++) { const [x, y, z] = deck[i][NP]; dp.push(-x, y, z, x, y, z); }
  for (let i = 0; i < NS; i++) { const a = i * 2; di.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  const dg = new THREE.BufferGeometry();
  dg.setAttribute('position', new THREE.Float32BufferAttribute(dp, 3));
  dg.setIndex(di); dg.computeVertexNormals();
  if (dg.attributes.normal.getY(0) < 0) { dg.setIndex(di.map((v, i) => (i % 3 === 1 ? di[i + 1] : i % 3 === 2 ? di[i - 1] : v))); dg.computeVertexNormals(); }
  // Sample the *drawn* surface, including the stem rake. In particular this
  // prevents trim and numerals floating next to a tapered bow.
  const lerp = (v:number,a:number,b:number)=>Math.max(0,Math.min(1,(v-a)/Math.max(1e-7,b-a)));
  const deckHeight = (z:number)=>{
    let a=0,b=NS;
    while(b-a>1){const i=(a+b)>>1;if(deck[i][NP][2]>z)b=i;else a=i;}
    const l=deck[a][NP],r=deck[b][NP];
    return l[1]+(r[1]-l[1])*lerp(z,l[2],r[2]);
  };
  const cross=(i:number,y:number,d:number)=>{
    const ring=deck[i];let a=0,b=NP;
    while(b-a>1){const k=(a+b)>>1;if(ring[k][1]>y)b=k;else a=k;}
    const l=ring[a],r=ring[b];
    return l[d]+(r[d]-l[d])*lerp(y,l[1],r[1]);
  };
  const halfBreadth = (z:number,y:number)=>{
    let a=0,b=NS;
    while(b-a>1){const i=(a+b)>>1;if(cross(i,y,2)>z)b=i;else a=i;}
    const u=lerp(z,cross(a,y,2),cross(b,y,2)),xl=cross(a,y,0);
    return xl+(cross(b,y,0)-xl)*u;
  };
  return { hull: g, deck: dg, deckHeight, halfBreadth };
}

/** Gun house with barrels (main or secondary battery). */
function gunHouse(scale: number, barrels: number, camo: THREE.Material, style: 'bb' | 'ijn' | 'stealth' | 'dp'): { yaw: THREE.Group; pitch: THREE.Group } {
  const yaw = new THREE.Group();
  const p = new Part(0.08 / scale);
  const s = scale;
  if (style === 'stealth') {
    p.add(camo, prism([[-1.8 * s, 2.6 * s], [1.8 * s, 2.6 * s], [2.6 * s, 0], [2.4 * s, -3 * s], [-2.4 * s, -3 * s], [-2.6 * s, 0]], 2.4 * s, 0.25), 0xffffff);
  } else if (style === 'dp') {
    p.add(camo, prism([[-2.2 * s, 2.4 * s], [2.2 * s, 2.4 * s], [2.6 * s, 0], [2.6 * s, -2.6 * s], [-2.6 * s, -2.6 * s], [-2.6 * s, 0]], 2.6 * s, 0.12), 0xffffff);
  } else {
    const w = style === 'ijn' ? 7 : 6.4;
    p.add(camo, prism([[-w * 0.65 * s, 6 * s], [w * 0.65 * s, 6 * s], [w * s, 2 * s], [w * s, -6 * s], [-w * s, -6 * s], [-w * s, 2 * s]], 3.6 * s, 0.1, 0, 0.1), 0xffffff);
    p.add(camo, tr(cylY(w * 0.95 * s, w * 1.02 * s, 1.4 * s, 20), 0, -0.6 * s, 0), 0xffffff);
    // rangefinder arms on the sides
    p.add(camo, tr(box(w * 2.4 * s, 0.7 * s, 1 * s), 0, 3 * s, -3.6 * s), 0xffffff);
    for (const sx of [-1, 1]) {
      // rangefinder end hoods, sighting hoods on the front roof and roof hatches
      p.add(camo, tr(cylX(0.55 * s, 0.9 * s, 10), sx * w * 1.22 * s, 3 * s, -3.6 * s), 0xe8e8e8);
      p.add(MAT.dark(), tr(cylX(0.35 * s, 0.05 * s, 10), sx * w * 1.67 * s, 3 * s, -3.6 * s));
      p.add(camo, tr(box(0.9 * s, 0.55 * s, 1.3 * s), sx * w * 0.62 * s, 3.85 * s, 3.2 * s), 0xeeeeee);
      p.add(MAT.lens(), tr(box(0.6 * s, 0.22 * s, 0.05 * s), sx * w * 0.62 * s, 3.9 * s, 3.88 * s));
      p.add(MAT.steel(), tr(cylY(0.5 * s, 0.55 * s, 0.18 * s, 12), sx * w * 0.45 * s, 3.65 * s, -1.6 * s));
    }
    // armour plate seams and the rear access door
    p.add(MAT.dark(), tr(box(w * 2 * s, 0.05 * s, 0.05 * s), 0, 3.58 * s, 2 * s));
    p.add(MAT.dark(), tr(box(1.2 * s, 1.9 * s, 0.06 * s), 0, 1.3 * s, -6.02 * s));
    for (let k = 0; k < 5; k++) p.add(MAT.steel(), tr(box(0.9 * s, 0.06 * s, 0.1 * s), w * 0.5 * s, 0.6 * s + k * 0.55 * s, -6.05 * s));
    p.add(MAT.dark(), tr(box(w * 0.6 * s, 0.4 * s, 0.3 * s), 0, 4 * s, -1 * s));
  }
  if (style === 'stealth') {
    // faceted shield seam, the barrel shroud collar and a small sight on the roof
    p.add(MAT.dark(), tr(box(4.8 * s, 0.05 * s, 0.05 * s), 0, 1.6 * s, 0.6 * s));
    p.add(camo, tr(box(0.6 * s, 0.4 * s, 0.8 * s), 1.0 * s, 2.55 * s, -0.8 * s), 0xeeeeee);
  } else if (style === 'dp') {
    for (const sx of [-1, 1]) p.add(camo, tr(box(0.7 * s, 0.45 * s, 1.0 * s), sx * 1.4 * s, 2.8 * s, 0.9 * s), 0xeeeeee);
    p.add(MAT.steel(), tr(cylY(0.45 * s, 0.5 * s, 0.15 * s, 10), -0.6 * s, 2.65 * s, -1.2 * s));
  }
  p.build(yaw);
  const pitch = new THREE.Group();
  pitch.position.set(0, (style === 'stealth' || style === 'dp' ? 1.3 : 1.8) * s, (style === 'stealth' || style === 'dp' ? 2.0 : 4.5) * s);
  const bp = new Part(0.1);
  const bl = style === 'stealth' || style === 'dp' ? 6.5 * s : 17 * s;
  const r = style === 'stealth' || style === 'dp' ? 0.28 * s : 0.45 * s;
  for (let b = 0; b < barrels; b++) {
    const x = (b - (barrels - 1) / 2) * (style === 'stealth' || style === 'dp' ? 1.6 : 2.3) * s; // = mountGeom gap
    // tapered chase, reinforced breech jacket, muzzle swell and bore
    bp.add(MAT.gunmetal(), tr(cylZ(r * 1.5, r, bl, 16), x, 0, bl / 2));
    bp.add(MAT.gunmetal(), tr(cylZ(r * 1.8, r * 1.55, bl * 0.3, 16), x, 0, bl * 0.15));
    bp.add(MAT.gunmetal(), tr(cylZ(r * 1.05, r * 1.25, 0.7 * s, 16), x, 0, bl - 0.35 * s));
    bp.add(MAT.dark(), tr(cylZ(r * 0.7, r * 0.7, 0.04, 12), x, 0, bl + 0.01));
    if (style === 'stealth') bp.add(camo, tr(cylZ(r * 2.4, r * 1.9, 1.6 * s, 12), x, 0, 0.6 * s), 0xffffff);
    // canvas blast bag where the barrel leaves the gun house
    else bp.add(MAT.canvas(), tr(cylZ(r * 2.4, r * 1.8, 1.0 * s, 12), x, 0, 0.35 * s), 0xffffff);
  }
  bp.build(pitch);
  yaw.add(pitch);
  return { yaw, pitch };
}

export function vls(p: Part, x: number, y: number, z: number, cols: number, rows: number) {
  p.add(MAT.steel(), tr(box(cols * 0.75, 0.3, rows * 0.75), x, y + 0.15, z));
  for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) p.add(MAT.dark(), tr(box(0.6, 0.04, 0.6), x - (cols - 1) * 0.375 + c * 0.75, y + 0.31, z - (rows - 1) * 0.375 + r * 0.75));
}


function funnel(p: Part, camo: THREE.Material, x: number, y: number, z: number, w: number, d: number, h: number, rake = 0.12) {
  const g = cylY(1, 1, h, 18); g.scale(w / 2, 1, d / 2);
  const pp = g.attributes.position; for (let i = 0; i < pp.count; i++) pp.setZ(i, pp.getZ(i) - (pp.getY(i) + h / 2) * rake);
  g.computeVertexNormals();
  p.add(camo, tr(g, x, y + h / 2, z), 0xffffff);
  const tz = z - h * rake;
  p.add(MAT.dark(), tr(cylY(1, 1, 0.4, 18).scale(w / 2 * 0.96, 1, d / 2 * 0.96), x, y + h + 0.1, tz));
  // soot-stained cap band, grating and the smoke pipes standing proud of the cap
  p.add(MAT.dark(), tr(cylY(1, 1, 1.0, 18, true).scale(w / 2 * 1.02, 1, d / 2 * 1.02), x, y + h - 0.45, tz + rake * 0.45));
  for (let k = -1; k <= 1; k++) p.add(MAT.steel(), tr(box(w * 0.9, 0.12, 0.12), x, y + h + 0.32, tz + k * d * 0.25));
  const n = w > 6 ? 2 : 1;
  for (let k = 0; k < n; k++) p.add(MAT.dark(), tr(cylY(w * 0.17, w * 0.17, 1.4, 12), x + (n > 1 ? (k - 0.5) * w * 0.4 : 0), y + h + 0.5, tz - d * 0.08));
  p.add(MAT.steel(), tr(cylY(0.18, 0.18, h + 1.4, 6), x, y + (h + 1.4) / 2, z - d / 2 - 0.25 - h * rake * 0.5));
}

function mast(p: Part, x: number, y: number, z: number, h: number, tripod = false) {
  p.add(MAT.steel(), tr(cylY(0.25, 0.45, h, 8), x, y + h / 2, z));
  if (tripod) for (const sx of [-1, 1]) p.add(MAT.steel(), tr(cylY(0.2, 0.3, h * 0.8, 6).rotateZ(sx * 0.18).rotateX(0.15), x + sx * h * 0.07, y + h * 0.4, z - h * 0.06));
  for (let k = 0; k < 2; k++) p.add(MAT.steel(), tr(box(h * 0.35 - k * 2, 0.15, 0.15), x, y + h * (0.65 + k * 0.17), z));
}

/** Rotating rangefinder / director: drum with long arms. */
function rangefinderDome(p: Part, camo: THREE.Material, x: number, y: number, z: number, r: number, arms: number) {
  p.add(camo, tr(cylY(r, r * 1.08, r * 1.1, 16), x, y, z), 0xffffff);
  p.add(camo, tr(sphere(r, 16, 8).scale(1, 0.45, 1), x, y + r * 0.55, z), 0xffffff);
  p.add(camo, tr(box(arms, r * 0.5, r * 0.55), x, y + r * 0.1, z), 0xffffff);
  for (const sx of [-1, 1]) p.add(MAT.dark(), tr(box(0.2, r * 0.32, r * 0.4), x + (sx * arms) / 2, y + r * 0.1, z));
}

/** Ship's boats on chocks. */
function boats(p: Part, camo: THREE.Material, x: number, y: number, z: number, n: number) {
  for (let k = 0; k < n; k++) {
    const zz = z + (k - (n - 1) / 2) * 6.5;
    p.add(MAT.white(), tr(cylZ(0.9, 0.9, 5.5, 10).scale(1, 0.55, 1), x, y + 0.9, zz));
    p.add(camo, tr(box(1.6, 0.6, 3), x, y + 0.3, zz), 0xffffff);
  }
}

/** Aircraft catapult with a floatplane on it. */
function catapult(p: Part, x: number, y: number, z: number, len: number, ry: number) {
  const g = new THREE.Group();
  const c = (geo: THREE.BufferGeometry, mat: THREE.Material) => p.add(mat, geo.rotateY(ry).translate(x, y, z));
  c(box(1.4, 0.6, len), MAT.steel());
  c(box(0.7, 0.5, 6).translate(0, 1.2, 0), MAT.white());
  c(box(9, 0.12, 1.4).translate(0, 1.6, 0.6), MAT.white());
  c(box(3.4, 0.12, 0.8).translate(0, 1.4, -2.6), MAT.white());
  for (const sx of [-1, 1]) c(box(0.5, 0.4, 3.6).translate(sx * 1.6, 0.6, 0.4), MAT.white());
  void g;
}

function hangar(p: Part, camo: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number) {
  p.add(camo, tr(box(w, h, d), x, y + h / 2, z), 0xffffff);
  p.add(MAT.dark(), tr(box(w * 0.7, h * 0.75, 0.1), x, y + h * 0.4, z - d / 2 - 0.05));
}

function crane(p: Part, x: number, y: number, z: number) {
  p.add(MAT.steel(), tr(cylY(0.5, 0.6, 5, 8), x, y + 2.5, z));
  p.add(MAT.steel(), tr(cylZ(0.18, 0.3, 11, 6).rotateX(-0.5).rotateY(x > 0 ? 0.6 : x < 0 ? -0.6 : Math.PI), x, y + 6.5, z));
}

/** Details shared by every hull: anchors, bow bulwark, deck edge strakes, jack / ensign staffs and navigation lights. */
function details(p: Part, camo: THREE.Material, def: VehicleDef, dy: (z: number) => number, L: number, B: number) {
  const zb = L / 2 - L * 0.07;
  for (const sx of [-1, 1]) {
    p.add(MAT.dark(), tr(box(0.25, 1.4, 1.2), sx * B * 0.12, dy(zb) - 2.2, zb)); // anchor in its hawse
    p.add(MAT.dark(), tr(cylY(0.45, 0.45, 0.4, 8), sx * B * 0.1, dy(zb - 2) + 0.2, zb - 2)); // capstan

  }
  if (def.cls !== 'battleship') p.add(camo, tr(prism([[-B * 0.18, 0], [0, 2.5], [B * 0.18, 0], [B * 0.18, -0.4], [-B * 0.18, -0.4]], 1.2, 0), 0, dy(L * 0.36), L * 0.36), 0xffffff); // breakwater
}

/** A thin rod between two points (rails, chains, stays). */
export function rod(p: Part, mat: THREE.Material, a: THREE.Vector3, b: THREE.Vector3, r: number) {
  const len = a.distanceTo(b); if (len < 1e-3) return;
  const g = new THREE.CylinderGeometry(r, r, len, 4).rotateX(Math.PI / 2);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), b.clone().sub(a).normalize());
  g.applyQuaternion(q); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  p.add(mat, g);
}

/**
 * Hull fittings: deck-edge guard rails with stanchions, portholes (historic hulls), anchor chains, life-raft
 * canisters and whip antennas (modern hulls), and the hull-side plating seams. All fine detail, so it lives
 * in the detail group that is hidden at range.
 */
export function fittings(p: Part, dp: Part, def: VehicleDef, dy: (z: number) => number, hb: (z: number, y: number) => number, L: number, B: number, modern: boolean) {
  const z0 = -L / 2 + 1.5, z1 = L / 2 - L * 0.06, step = 2.4;
  for (const sx of [-1, 1]) {
    let prevTop: THREE.Vector3 | null = null, prevMid: THREE.Vector3 | null = null;
    for (let z = z0; z <= z1; z += step) {
      const y = dy(z), x = sx * (hb(z, y) - 0.2);
      dp.add(MAT.steel(), tr(cylY(0.04, 0.04, 1.05, 4), x, y + 0.52, z));
      const top = new THREE.Vector3(x, y + 1.05, z), mid = new THREE.Vector3(x, y + 0.55, z);
      if (prevTop && prevMid) { rod(dp, MAT.steel(), prevTop, top, 0.03); rod(dp, MAT.steel(), prevMid, mid, 0.025); }
      prevTop = top; prevMid = mid;
    }
    if (!modern) {
      // two rows of portholes along the hull side
      for (const yy of [Math.max(1.6, dy(0) * 0.45), Math.max(2.8, dy(0) * 0.72)]) for (let z = -L * 0.38; z < L * 0.34; z += 3.2) {
        const x = hb(z, yy);
        dp.add(MAT.dark(), tr(cylX(0.2, 0.08, 8), sx * (x + 0.02), yy, z));
      }
    } else {
      // life-raft canisters in racks amidships and whip antennas at the deck edge
      for (let k = 0; k < 6; k++) { const z = -L * 0.08 + k * 1.6, y = dy(z); dp.add(MAT.white(), tr(cylZ(0.4, 0.4, 1.3, 10), sx * (hb(z, y) - 1.0), y + 0.45, z)); }
      for (const z of [-L * 0.2, L * 0.12]) { const y = dy(z); dp.add(MAT.steel(), tr(cylY(0.02, 0.05, 8, 4), sx * (hb(z, y) - 0.4), y + 4, z)); }
    }
    // anchor chain from the hawse pipe to the capstan, and horizontal plating seams on the hull side
    const zb = L / 2 - L * 0.07;
    rod(dp, MAT.dark(), new THREE.Vector3(sx * B * 0.12, dy(zb) + 0.05, zb), new THREE.Vector3(sx * B * 0.1, dy(zb - 2) + 0.15, zb - 2), 0.09);
    // rubbing strake just below the deck edge, following the hull's curve
    {
      let prev: THREE.Vector3 | null = null; const ys = dy(0) - 0.6;
      for (let z = -L * 0.44; z <= L * 0.4; z += L / 30) { const v = new THREE.Vector3(sx * (hb(z, ys) + 0.1), ys, z); if (prev) rod(p, MAT.gunmetal(), prev, v, 0.22); prev = v; }
    }
    for (const yy of [0.9, dy(0) * 0.6]) {
      let prev: THREE.Vector3 | null = null;
      for (let z = -L * 0.45; z <= L * 0.42; z += L / 24) { const v = new THREE.Vector3(sx * (hb(z, yy) + 0.015), yy, z); if (prev) rod(dp, MAT.dark(), prev, v, 0.025); prev = v; }
    }
  }
}

/**
 * One air-defence installation. Returns the whole installation and the part that trains (yaw) with a
 * child flagged `adPitch` that elevates. VLS launchers have no moving head.
 */
export function adInstallation(sys: string, camo: THREE.Material): { root: THREE.Group; head?: THREE.Group } {
  const root = new THREE.Group();
  const head = new THREE.Group();
  const pitch = new THREE.Group(); pitch.userData.adPitch = true;
  const base = new Part(0.1), hp = new Part(0.1), pp = new Part(0.1);
  switch (sys) {
    case 'phalanx': {
      base.add(MAT.white(), tr(cylY(0.9, 1.1, 1.0, 14), 0, 0.5, 0));
      hp.add(MAT.white(), tr(box(1.5, 1.2, 1.6), 0, 1.6, -0.2));
      pitch.position.set(0, 1.9, 0);
      pp.add(MAT.white(), tr(cylY(0.75, 0.75, 1.5, 14), 0, 0.9, -0.3));
      pp.add(MAT.white(), tr(sphere(0.75, 14, 8).scale(1, 0.6, 1), 0, 1.65, -0.3));
      pp.add(MAT.dark(), tr(cylZ(0.18, 0.15, 2.2, 8), 0, 0, 1.0));
      pp.add(MAT.dark(), tr(cylZ(0.24, 0.24, 0.4, 8), 0, 0, 2.0));
      break;
    }
    case 'goalkeeper': {
      base.add(camo, tr(box(2.6, 1.2, 2.6), 0, 0.6, 0), 0xffffff);
      hp.add(camo, tr(box(2.3, 1.6, 2.4), 0, 2.0, -0.3), 0xffffff);
      hp.add(MAT.dark(), tr(cylY(0.08, 0.08, 1.2, 6), 0, 3.4, -0.6));
      hp.add(MAT.steel(), tr(box(1.8, 0.8, 0.12), 0, 4.1, -0.6));
      pitch.position.set(0, 2.0, 0.8);
      pp.add(MAT.dark(), tr(cylZ(0.3, 0.26, 3.0, 10), 0, 0, 1.5));
      pp.add(MAT.dark(), tr(cylZ(0.36, 0.36, 0.5, 10), 0, 0, 0.3));
      break;
    }
    case 't1130': {
      base.add(camo, tr(prism([[-1.4, 1.6], [1.4, 1.6], [1.6, 0], [1.4, -1.6], [-1.4, -1.6], [-1.6, 0]], 1.0, 0.1), 0, 0, 0), 0xffffff);
      hp.add(camo, tr(prism([[-1.0, 1.4], [1.0, 1.4], [1.4, 0], [1.2, -1.6], [-1.2, -1.6], [-1.4, 0]], 1.8, 0.25), 0, 1.0, 0), 0xffffff);
      hp.add(MAT.lens(), tr(box(0.6, 0.4, 0.1), 0.6, 2.4, 1.0));
      pitch.position.set(0, 1.8, 1.2);
      pp.add(MAT.dark(), tr(cylZ(0.34, 0.3, 3.4, 11), 0, 0, 1.7));
      for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; pp.add(MAT.dark(), tr(cylZ(0.05, 0.05, 3.6, 4), Math.cos(a) * 0.22, Math.sin(a) * 0.22, 1.9)); }
      break;
    }
    case 'searam': {
      base.add(MAT.white(), tr(cylY(0.9, 1.1, 1.0, 14), 0, 0.5, 0));
      hp.add(MAT.white(), tr(box(1.5, 1.0, 1.6), 0, 1.5, -0.3));
      hp.add(MAT.white(), tr(sphere(0.6, 12, 8), 0, 2.6, -0.5));
      pitch.position.set(0, 1.8, 0.2);
      pp.add(MAT.white(), tr(box(1.6, 1.4, 2.8), 0, 0, 0.6));
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) if (!(r === 2 && c === 3)) pp.add(MAT.dark(), tr(cylZ(0.16, 0.16, 0.06, 8), -0.54 + c * 0.36, -0.4 + r * 0.4, 2.02));
      break;
    }
    case 'msam': {
      // eight-cell vertical launcher block flush with the deck
      base.add(MAT.steel(), tr(box(3.2, 0.5, 6.4), 0, 0.25, 0));
      for (let c = 0; c < 2; c++) for (let r = 0; r < 4; r++) base.add(MAT.dark(), tr(box(1.3, 0.06, 1.3), -0.75 + c * 1.5, 0.52, -2.25 + r * 1.5));
      root.add(...(() => { const g = new THREE.Group(); base.build(g); return [g]; })());
      return { root };
    }
    case 'laser': {
      base.add(camo, tr(box(2.4, 1.2, 2.4), 0, 0.6, 0), 0xffffff);
      hp.add(camo, tr(cylY(1.0, 1.1, 0.8, 16), 0, 1.6, 0), 0xffffff);
      pitch.position.set(0, 2.6, 0);
      pp.add(camo, tr(box(1.6, 1.5, 2.4), 0, 0, 0), 0xffffff);
      pp.add(MAT.dark(), tr(cylZ(0.62, 0.62, 0.3, 18), 0, 0.1, 1.3));
      pp.add(MAT.lens(), tr(cylZ(0.48, 0.48, 0.05, 18), 0, 0.1, 1.48));
      break;
    }
    case 'breda': {
      // Italian 90 mm/50 single in a stabilised, shielded mount
      base.add(camo, tr(cylY(1.3, 1.45, 0.8, 16), 0, 0.4, 0), 0xffffff);
      hp.add(camo, tr(cylY(1.5, 1.6, 1.9, 16, false).scale(1, 1, 1.15), 0, 1.75, -0.2), 0xffffff);
      hp.add(camo, tr(sphere(1.5, 16, 6).scale(1, 0.35, 1.15), 0, 2.7, -0.2), 0xeeeeee);
      hp.add(MAT.dark(), tr(box(0.5, 1.0, 0.1), 0, 1.9, 1.55));
      pitch.position.set(0, 1.9, 1.2);
      pp.add(MAT.gunmetal(), tr(cylZ(0.17, 0.12, 4.6, 10), 0, 0, 2.3));
      pp.add(MAT.gunmetal(), tr(cylZ(0.26, 0.26, 0.9, 10), 0, 0, 0.3));
      break;
    }
    default: {
      // historical light AA: open quad / triple mounts
      const AA = AD_SYSTEMS[sys];
      const n = sys === 'pompom' ? 4 : sys === 'type96' ? 3 : sys === 'bofors' ? 4 : 2;
      base.add(camo, tr(cylY(1.1, 1.25, 0.7, 12), 0, 0.35, 0), 0xffffff);
      hp.add(camo, tr(box(2.0, 0.7, 1.4), 0, 1.0, -0.2), 0xffffff);
      hp.add(MAT.steel(), tr(box(2.4, 0.9, 0.08), 0, 1.4, 0.6));
      pitch.position.set(0, 1.3, 0.1);
      for (let k = 0; k < n; k++) pp.add(MAT.dark(), tr(cylZ(0.06, 0.05, 1.6 + (AA?.cal ?? 30) * 0.02, 6), (k - (n - 1) / 2) * 0.32, 0, 1.0));
      break;
    }
  }
  base.build(root); hp.build(head); pp.build(pitch);
  head.add(pitch); root.add(head);
  return { root, head };
}

export function buildShip(def: VehicleDef): ShipModel {
  if (def.shape.kind === 'workboat') return buildWorkboat(def);
  if (hasModernLayout(def)) return buildModern(def);
  if (hasBattleshipLayout(def)) return buildBattleship(def);
  const sh = def.shape, kind = sh.kind as string;
  const L = sh.L as number, B = sh.B as number, H = sh.H as number, draft = sh.draft as number;
  const camo = skinMaterial(def, 'factory');
  const root = new THREE.Group();
  const bb = def.cls === 'battleship';
  const modern = !def.historic;
  const { hull, deck, deckHeight, halfBreadth } = hullGeometry(hullForm(def));
  const p = new Part(0.03);
  // fine detail (boats, catapults, cranes, fittings) lives in its own group so it can be hidden at range
  const dp = new Part(0.05);
  p.add(camo, hull);
  p.add(MAT.deck(bb), deck);
  // waterline / rubbing strakes
  const radars: THREE.Object3D[] = [];
  const mounts: ShipModel['mounts'] = [];
  const dy = (z: number) => deckHeight(z);
  // ---- superstructures
  if (kind === 'iowa') {
    p.add(camo, tr(cylY(4.2, 4.6, 8, 14), 0, dy(30) + 4, 30), 0xffffff); // conning tower
    p.add(camo, tr(box(16, 6, 34), 0, dy(18) + 3, 18), 0xffffff);
    p.add(camo, tr(box(12, 5, 24), 0, dy(18) + 8.5, 22), 0xffffff);
    p.add(camo, tr(box(9, 4, 14), 0, dy(18) + 13, 26), 0xffffff);
    p.add(camo, tr(box(6, 3, 8), 0, dy(18) + 16.5, 28), 0xffffff);
    p.add(MAT.lens(), tr(box(8.6, 0.8, 0.3), 0, dy(18) + 13.5, 33));
    p.add(camo, tr(box(14, 6, 30), 0, dy(-20) + 3, -20), 0xffffff);
    p.add(camo, tr(box(9, 4, 16), 0, dy(-20) + 8, -18), 0xffffff);
    funnel(p, camo, 0, dy(8) + 6, 8, 7, 9, 13, 0.08);
    funnel(p, camo, 0, dy(-6) + 6, -6, 7, 9, 12, 0.08);
    mast(p, 0, dy(18) + 18, 20, 18, true);
    mast(p, 0, dy(-20) + 10, -24, 14, false);
  } else if (kind === 'yamato') {
    p.add(camo, tr(box(18, 7, 40), 0, dy(15) + 3.5, 15), 0xffffff);
    // pagoda tower
    for (let k = 0; k < 6; k++) p.add(camo, tr(box(11 - k * 1.2, 4.2, 12 - k * 1.4), 0, dy(22) + 8.5 + k * 4.1, 22 - k * 0.3), 0xffffff);
    p.add(camo, tr(box(16, 1.2, 3), 0, dy(22) + 32.5, 21), 0xffffff); // rangefinder
    p.add(MAT.lens(), tr(box(8, 0.8, 0.3), 0, dy(22) + 25, 26.5));
    funnel(p, camo, 0, dy(0) + 7, -2, 9, 12, 16, 0.28);
    mast(p, 0, dy(-14) + 7, -16, 18, false);
    p.add(camo, tr(box(14, 5, 26), 0, dy(-24) + 2.5, -24), 0xffffff);
  } else if (kind === 'burke') {
    // forward deckhouse with the four-face phased array
    const dh = prism([[-7, 14], [7, 14], [8.5, 0], [8.5, -10], [-8.5, -10], [-8.5, 0]], 8, 0.18);
    p.add(camo, tr(dh, 0, dy(18), 18), 0xffffff);
    p.add(camo, tr(prism([[-5, 6], [5, 6], [6, 0], [6, -6], [-6, -6], [-6, 0]], 5, 0.2), 0, dy(18) + 8, 20), 0xffffff);
    for (const [x, z, ry] of [[3.6, 26.2, 0.6], [-3.6, 26.2, -0.6]] as const) p.add(MAT.dark(), tr(prism([[-1.8, 0], [1.8, 0], [1.8, -0.3], [-1.8, -0.3]].map(([a, b]) => [a, b]) as [number, number][], 3.8, 0).rotateY(ry), x, dy(18) + 3.8, z));
    for (const [x, z, ry] of [[4.2, 12.8, 2.5], [-4.2, 12.8, -2.5]] as const) p.add(MAT.dark(), tr(prism([[-1.8, 0], [1.8, 0], [1.8, -0.3], [-1.8, -0.3]], 3.8, 0).rotateY(ry), x, dy(18) + 3.8, z));
    p.add(MAT.lens(), tr(box(9, 0.9, 0.2), 0, dy(18) + 10.8, 26.1));
    mast(p, 0, dy(18) + 13, 18, 16, true);
    funnel(p, camo, 0, dy(2), 2, 4.5, 6, 9, 0.1);
    funnel(p, camo, 0, dy(-14), -14, 4.5, 6, 9, 0.1);
    p.add(camo, tr(box(14, 6, 26), 0, dy(-6) + 3, -6), 0xffffff);
    p.add(camo, tr(box(15, 6, 16), 0, dy(-34) + 3, -34), 0xffffff); // hangar
    vls(p, 0, dy(40), 40, 4, 8); vls(p, 0, dy(-48), -48, 4, 8);
    for (const sx of [-1, 1]) for (let k = 0; k < 4; k++) p.add(MAT.steel(), tr(cylZ(0.35, 0.35, 4.5, 8).rotateY(sx * 0.6), sx * 3, dy(-22) + 0.6 + (k % 2) * 0.8, -22 + Math.floor(k / 2) * 0.8));
  } else if (kind === 'type055') {
    p.add(camo, tr(prism([[-8, 22], [8, 22], [9.6, 0], [9.6, -40], [-9.6, -40], [-9.6, 0]], 9, 0.08), 0, dy(10), 10), 0xffffff);
    // integrated mast: tall tapered tower carrying flat radar faces
    p.add(camo, tr(prism([[-4.5, 5], [4.5, 5], [5, 0], [5, -5], [-5, -5], [-5, 0]], 18, 0.35), 0, dy(22) + 9, 22), 0xffffff);
    for (const ry of [0.785, -0.785, Math.PI - 0.785, -Math.PI + 0.785]) { const g = box(3.4, 3.8, 0.25); g.rotateY(ry); g.translate(Math.sin(ry) * 4.2, dy(22) + 14, 22 + Math.cos(ry) * 4.2); p.add(MAT.dark(), g); }
    p.add(MAT.lens(), tr(box(8, 0.9, 0.2), 0, dy(22) + 7.5, 32.2));
    funnel(p, camo, 0, dy(-6) + 9, -6, 6, 9, 5, 0.05);
    vls(p, 0, dy(52), 52, 4, 8); vls(p, 0, dy(-50), -50, 4, 8);
    p.add(MAT.white(), tr(sphere(1.6, 12, 8), 0, dy(22) + 29, 21));
  } else if (kind === 'type45') {
    p.add(camo, tr(prism([[-7, 16], [7, 16], [8.5, 0], [8.5, -36], [-8.5, -36], [-8.5, 0]], 8, 0.1), 0, dy(12), 12), 0xffffff);
    p.add(camo, tr(prism([[-4, 4], [4, 4], [4.5, 0], [4.5, -4], [-4.5, -4], [-4.5, 0]], 14, 0.4), 0, dy(18) + 8, 18), 0xffffff);
    const samp = new THREE.Group(); samp.position.set(0, dy(18) + 25, 18);
    const sp = new Part(0.1); sp.add(MAT.white(), sphere(2.6, 18, 12)); sp.add(MAT.steel(), tr(cylY(0.6, 1, 3, 8), 0, -2.5, 0)); sp.build(samp);
    root.add(samp); radars.push(samp);
    p.add(MAT.lens(), tr(box(8, 0.9, 0.2), 0, dy(12) + 7.2, 28.1));
    funnel(p, camo, 0, dy(-2) + 8, -2, 4.5, 7, 5, 0.05);
    mast(p, 0, dy(-14) + 8, -14, 12, false);
    vls(p, 0, dy(40), 40, 6, 8);
    p.add(camo, tr(box(14, 6, 18), 0, dy(-36) + 3, -36), 0xffffff);
  } else if (kind === 'bismarck') {
    // long low citadel, armoured conning tower, tower foremast with the main rangefinder, single large capped funnel
    p.add(camo, tr(box(20, 5, 70), 0, dy(5) + 2.5, 5), 0xffffff);
    p.add(camo, tr(cylY(4.4, 4.8, 6, 16), 0, dy(38) + 7, 38), 0xffffff); // conning tower
    p.add(camo, tr(box(14, 4.5, 20), 0, dy(30) + 7.2, 30), 0xffffff);
    p.add(camo, tr(prism([[-4.5, 4], [4.5, 4], [5, -2], [5, -8], [-5, -8], [-5, -2]], 14, 0.25), 0, dy(28) + 9.5, 28), 0xffffff); // tower
    p.add(MAT.lens(), tr(box(8.4, 0.7, 0.2), 0, dy(28) + 16, 32.1));
    rangefinderDome(p, camo, 0, dy(28) + 24, 26, 2.6, 12);
    rangefinderDome(p, camo, 0, dy(38) + 10.5, 38, 2.2, 8);
    rangefinderDome(p, camo, 0, dy(-34) + 10, -34, 2.2, 8);
    funnel(p, camo, 0, dy(4) + 5, 4, 9, 13, 12, 0.02);
    p.add(camo, tr(box(10.5, 1.2, 14), 0, dy(4) + 17.6, 3.6), 0xffffff); // funnel cap
    p.add(camo, tr(box(16, 5, 26), 0, dy(-28) + 7.5, -28), 0xffffff);
    mast(p, 0, dy(-14) + 8, -14, 22, false);
    boats(dp, camo, 8.5, dy(-6) + 5, -6, 4); boats(dp, camo, -8.5, dy(-6) + 5, -6, 4);
    catapult(dp, 0, dy(-10) + 5.2, -10, 30, Math.PI / 2);
    hangar(p, camo, 0, dy(-2) + 5, -2, 16, 5, 9);
    // stern crane and flak directors
    crane(dp, 9, dy(-18) + 5, -18); crane(dp, -9, dy(-18) + 5, -18);
    for (const sx of [-1, 1]) rangefinderDome(p, camo, sx * 7, dy(-12) + 12, -12, 1.4, 4);
  } else if (kind === 'richelieu') {
    // forward tower bridge, the "mack" (combined mast and stack) raked steeply aft, both main turrets forward
    p.add(camo, tr(box(18, 5, 60), 0, dy(0) + 2.5, 0), 0xffffff);
    p.add(camo, tr(cylY(4, 4.4, 6, 14), 0, dy(28) + 7, 28), 0xffffff);
    p.add(camo, tr(prism([[-4.5, 5], [4.5, 5], [5.5, -1], [5.5, -6], [-5.5, -6], [-5.5, -1]], 20, 0.35), 0, dy(22) + 5, 22), 0xffffff);
    for (let k = 0; k < 3; k++) p.add(camo, tr(box(12 - k * 2.5, 1.3, 2.2), 0, dy(22) + 12 + k * 4.5, 23.5), 0xffffff);
    p.add(MAT.lens(), tr(box(8, 0.7, 0.2), 0, dy(22) + 10, 26.8));
    rangefinderDome(p, camo, 0, dy(22) + 26, 21, 2.3, 10);
    // mack: funnel uptake leaning aft with the mast on top and the cap blown out to the rear
    funnel(p, camo, 0, dy(-6) + 5, -6, 8.5, 11, 15, 0.55);
    p.add(camo, tr(box(9, 1, 7), 0, dy(-6) + 20, -14.5), 0xffffff);
    mast(p, 0, dy(-6) + 20, -12, 12, false);
    p.add(camo, tr(box(14, 5, 22), 0, dy(-30) + 7.5, -30), 0xffffff);
    rangefinderDome(p, camo, 0, dy(-30) + 11.5, -30, 2, 7);
    boats(dp, camo, 9, dy(-12) + 5, -12, 3); boats(dp, camo, -9, dy(-12) + 5, -12, 3);
    hangar(p, camo, 0, dy(-90) + 0.2, -90, 14, 5, 10);
    catapult(dp, 8, dy(-104) + 0.5, -104, 20, 0.9); catapult(dp, -8, dy(-104) + 0.5, -104, 20, -0.9);
    crane(dp, 0, dy(-98) + 0.3, -98);
  } else if (kind === 'kgv') {
    // box bridge, two upright funnels, tripod masts, hangars between the funnels
    p.add(camo, tr(box(17, 5, 58), 0, dy(0) + 2.5, 0), 0xffffff);
    p.add(camo, tr(box(12, 4.5, 16), 0, dy(30) + 7.2, 30), 0xffffff);
    p.add(camo, tr(box(9, 4, 12), 0, dy(30) + 11.5, 31), 0xffffff);
    p.add(camo, tr(box(7, 3.5, 8), 0, dy(30) + 15.3, 32), 0xffffff);
    p.add(MAT.lens(), tr(box(6.6, 0.6, 0.2), 0, dy(30) + 15.8, 36.1));
    rangefinderDome(p, camo, 0, dy(30) + 19, 30, 2.2, 9);
    funnel(p, camo, 0, dy(12) + 5, 12, 6.5, 8.5, 14, 0.03);
    funnel(p, camo, 0, dy(-10) + 5, -10, 6.5, 8.5, 14, 0.03);
    hangar(p, camo, 7, dy(2) + 5, 2, 6, 5, 9); hangar(p, camo, -7, dy(2) + 5, 2, 6, 5, 9);
    catapult(dp, 0, dy(1) + 5.3, 1, 26, Math.PI / 2);
    p.add(camo, tr(box(12, 4.5, 20), 0, dy(-34) + 7.2, -34), 0xffffff);
    rangefinderDome(p, camo, 0, dy(-34) + 11, -34, 2, 7);
    mast(p, 0, dy(24) + 18, 24, 16, true);
    mast(p, 0, dy(-22) + 9, -22, 18, true);
    crane(dp, 8.5, dy(-4) + 5, -4); crane(dp, -8.5, dy(-4) + 5, -4);
  } else if (kind === 'sodak') {
    // compact citadel: tall conning tower and fire-control tower, single trunked funnel faired into the bridge
    p.add(camo, tr(box(19, 6, 52), 0, dy(0) + 3, 0), 0xffffff);
    p.add(camo, tr(cylY(4.2, 4.6, 7, 14), 0, dy(22) + 9.5, 22), 0xffffff);
    p.add(camo, tr(box(13, 5, 18), 0, dy(16) + 8.5, 16), 0xffffff);
    p.add(camo, tr(box(10, 4.5, 12), 0, dy(16) + 13.2, 17), 0xffffff);
    p.add(camo, tr(box(7, 4, 8), 0, dy(16) + 17.4, 18), 0xffffff);
    p.add(MAT.lens(), tr(box(6.6, 0.6, 0.2), 0, dy(16) + 18, 22.1));
    rangefinderDome(p, camo, 0, dy(16) + 21.5, 16, 2.4, 8);
    funnel(p, camo, 0, dy(2) + 6, 2, 9, 11, 12, 0.05);
    p.add(camo, tr(box(12, 5, 16), 0, dy(-24) + 8.5, -24), 0xffffff);
    rangefinderDome(p, camo, 0, dy(-24) + 12.5, -24, 2, 7);
    mast(p, 0, dy(8) + 18, 8, 14, false);
    boats(dp, camo, 9.5, dy(-8) + 6, -8, 2); boats(dp, camo, -9.5, dy(-8) + 6, -8, 2);
    catapult(dp, 8, dy(-92) + 0.5, -92, 18, 0.8); catapult(dp, -8, dy(-92) + 0.5, -92, 18, -0.8);
    crane(dp, 0, dy(-99) + 0.3, -99);
  } else if (kind === 'kirov') {
    // flush foredeck with the angled Granit hatch grid and the S-300 rotary launchers, central superstructure, tall masts
    for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) p.add(MAT.steel(), tr(box(2.6, 0.25, 3.4).rotateX(-0.12), -5.6 + c * 2.8, dy(42) + 0.2, 34 + r * 3.8));
    for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) { p.add(MAT.steel(), tr(cylY(1.5, 1.5, 0.3, 16), -4.4 + c * 4.4, dy(62) + 0.15, 58 + r * 5)); p.add(MAT.dark(), tr(cylY(0.5, 0.5, 0.34, 8), -4.4 + c * 4.4, dy(62) + 0.18, 58 + r * 5)); }
    p.add(camo, tr(prism([[-9, 26], [9, 26], [11, 10], [11, -40], [-11, -40], [-11, 10]], 8, 0.05), 0, dy(0), 0), 0xffffff);
    p.add(camo, tr(prism([[-6, 10], [6, 10], [7.5, 2], [7.5, -10], [-7.5, -10], [-7.5, 2]], 7, 0.15), 0, dy(16) + 8, 16), 0xffffff);
    p.add(MAT.lens(), tr(box(9, 0.8, 0.2), 0, dy(16) + 12, 26.2));
    p.add(camo, tr(prism([[-3.5, 3], [3.5, 3], [4, -3], [-4, -3]], 22, 0.45), 0, dy(12) + 15, 12), 0xffffff); // foremast pyramid
    p.add(camo, tr(prism([[-4, 4], [4, 4], [4.5, -4], [-4.5, -4]], 18, 0.4), 0, dy(-14) + 8, -14), 0xffffff); // main mast
    funnel(p, camo, 0, dy(-24) + 8, -24, 7, 6, 4, 0);
    p.add(MAT.dark(), tr(box(6, 4, 0.3), 0, dy(12) + 31, 14.5)); // Top Pair-style back-to-back faces
    p.add(MAT.dark(), tr(box(6, 4, 0.3), 0, dy(12) + 31, 9.5));
    p.add(camo, tr(box(16, 6, 22), 0, dy(-62) + 0, -62), 0xffffff); // recessed hangar
    p.add(MAT.dark(), tr(box(10, 0.1, 14), 0, dy(-82) + 0.05, -82));
    for (const sx of [-1, 1]) { p.add(MAT.white(), tr(sphere(1.4, 12, 8), sx * 4.5, dy(-14) + 23, -12)); p.add(MAT.white(), tr(sphere(1.2, 12, 8), sx * 6, dy(16) + 16.5, 20)); }
  } else if (kind === 'atago') {
    // Burke-style deckhouse with the SPY-1 faces, a taller enclosed bridge, aft mast and hangar
    const dh = prism([[-7.5, 15], [7.5, 15], [9, 0], [9, -12], [-9, -12], [-9, 0]], 8.5, 0.18);
    p.add(camo, tr(dh, 0, dy(22), 22), 0xffffff);
    p.add(camo, tr(prism([[-5.5, 7], [5.5, 7], [6.5, 0], [6.5, -7], [-6.5, -7], [-6.5, 0]], 6, 0.2), 0, dy(22) + 8.5, 24), 0xffffff);
    for (const [x, z, ry] of [[3.8, 31.4, 0.6], [-3.8, 31.4, -0.6], [4.4, 16, 2.5], [-4.4, 16, -2.5]] as const) p.add(MAT.dark(), tr(prism([[-1.9, 0], [1.9, 0], [1.9, -0.3], [-1.9, -0.3]], 4, 0).rotateY(ry), x, dy(22) + 4, z));
    p.add(MAT.lens(), tr(box(10, 0.9, 0.2), 0, dy(22) + 12, 31.2));
    mast(p, 0, dy(22) + 14.5, 21, 18, true);
    funnel(p, camo, 0, dy(4), 4, 4.8, 6.4, 9.5, 0.1);
    funnel(p, camo, 0, dy(-12), -12, 4.8, 6.4, 9.5, 0.1);
    p.add(camo, tr(box(15, 6.5, 28), 0, dy(-4) + 3.2, -4), 0xffffff);
    p.add(camo, tr(box(16, 6.5, 18), 0, dy(-40) + 3.2, -40), 0xffffff);
    mast(p, 0, dy(-40) + 6.5, -36, 10, false);
    vls(p, 0, dy(46), 46, 4, 8); vls(p, 0, dy(-58), -58, 4, 8);
    for (const sx of [-1, 1]) for (let k = 0; k < 4; k++) p.add(MAT.steel(), tr(cylZ(0.38, 0.38, 5, 8).rotateY(sx * 0.55), sx * 3.2, dy(-16) + 0.7 + (k % 2) * 0.85, -16 + Math.floor(k / 2) * 0.85));
  } else if (kind === 'fremm') {
    // faceted stealth hull form: one integrated mast block, low funnel, Exocet canisters amidships, big hangar
    p.add(camo, tr(prism([[-7, 16], [7, 16], [8.8, 6], [8.8, -40], [-8.8, -40], [-8.8, 6]], 7.5, 0.06), 0, dy(8), 8), 0xffffff);
    p.add(camo, tr(prism([[-4.6, 6], [4.6, 6], [5.4, 0], [5.4, -6], [-5.4, -6], [-5.4, 0]], 17, 0.48), 0, dy(14) + 7.5, 14), 0xffffff);
    for (const ry of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) { const g = box(3.2, 3.2, 0.25); g.translate(0, 0, 3.6); g.rotateY(ry); g.translate(0, dy(14) + 16.5, 14); p.add(MAT.dark(), g); }
    p.add(MAT.lens(), tr(box(8.2, 0.8, 0.2), 0, dy(14) + 6.6, 24.1));
    p.add(MAT.white(), tr(sphere(1.1, 12, 8), 0, dy(14) + 25.5, 14));
    funnel(p, camo, 0, dy(-10) + 7.5, -10, 4.2, 6, 3, 0.15);
    for (const sx of [-1, 1]) for (let k = 0; k < 4; k++) p.add(MAT.steel(), tr(cylZ(0.36, 0.36, 4.6, 8).rotateY(sx * Math.PI / 2), sx * 2.2, dy(-2) + 7.9 + (k % 2) * 0.8, -1.4 + Math.floor(k / 2) * 0.9));
    p.add(camo, tr(box(15, 6.8, 18), 0, dy(-32) + 3.4, -32), 0xffffff);
    p.add(MAT.dark(), tr(box(12, 0.06, 20), 0, dy(-52) + 0.04, -52));
    vls(p, 0, dy(38), 38, 4, 4);
    mast(p, 0, dy(-28) + 6.8, -28, 6, false);
  }
  details(dp, camo, def, dy, L, B);
  fittings(p, dp, def, dy, halfBreadth, L, B, modern);
  // ---- guns and mounts from the weapon definitions
  def.weapons.forEach((w: Slot, wi) => {
    const list: { yaw: THREE.Object3D; pitch: THREE.Object3D }[] = [];
    if (w.kind === 'battery') {
      const style: 'bb' | 'ijn' | 'stealth' | 'dp' = def.cls === 'destroyer' || def.cls === 'frigate' ? 'stealth' : def.cls === 'cruiser' || w.secondary ? 'dp' : kind === 'yamato' ? 'ijn' : 'bb';
      for (const m of w.turrets) {
        const gh = gunHouse(m.scale, m.barrels, camo, style);
        gh.yaw.position.set(m.x, m.y - (style === 'bb' || style === 'ijn' ? 1.8 * m.scale : 0.6), m.z);
        gh.yaw.rotation.y = m.facing;
        // barbette to the deck
        if (style === 'bb' || style === 'ijn') { const by = dy(m.z); const bh = Math.max(0.5, gh.yaw.position.y - by); p.add(camo, tr(cylY(5.6 * m.scale, 5.8 * m.scale, bh, 20), m.x, by + bh / 2, m.z), 0xffffff); }
        root.add(gh.yaw);
        list.push(gh);
      }
    } else if (w.kind === 'ad') {
      // fixed historical anti-aircraft guns that come with the hull
      for (const m of w.mounts) {
        const inst = adInstallation(w.sys, camo);
        inst.root.position.set(m.x, Math.max(dy(m.z), m.y - 1.2), m.z);
        if (inst.head) { inst.head.userData.role = `adhead:${m.slot}:${w.sys}`; inst.head.rotation.y = m.facing; }
        root.add(inst.root);
      }
    }
    mounts[wi] = list;
  });
  // editable air-defence slots: every compatible system is built once and hidden; setAd() shows the equipped one
  (def.adSlots ?? []).forEach((sl, si) => {
    const baseY = dy(sl.z);
    const top = sl.size === 'V' ? Math.max(baseY, sl.y - 0.6) : sl.y - 1.2;
    if (sl.size !== 'V' && top - baseY > 0.6) {
      // sponson / pedestal carrying the mount above the deck or superstructure
      p.add(camo, tr(cylY(1.5, 1.8, top - baseY, 12), sl.x, baseY + (top - baseY) / 2, sl.z), 0xffffff);
    }
    for (const sys of AD_CHOICES) {
      if (!AD_SYSTEMS[sys].fits.includes(sl.size)) continue;
      const inst = adInstallation(sys, camo);
      inst.root.position.set(sl.x, top, sl.z);
      inst.root.userData.role = `adv:${si}:${sys}`;
      inst.root.visible = false;
      if (inst.head) { inst.head.userData.role = `adhead:${si}:${sys}`; inst.head.rotation.y = sl.facing; }
      root.add(inst.root);
    }
  });
  // rotating air-search radars
  const rot = new THREE.Group();
  const rp = new Part(0.2);
  const RADAR: Record<string, [number, number]> = { iowa: [dy(18) + 35, 20], yamato: [dy(-14) + 25, 22], burke: [dy(18) + 29, 18], type055: [dy(22) + 27.5, 22], type45: [dy(-14) + 20, -14],
    bismarck: [dy(28) + 28, 26], richelieu: [dy(-6) + 32, -12], kgv: [dy(24) + 34, 24], sodak: [dy(8) + 32, 8], kirov: [dy(-14) + 27, -14], atago: [dy(22) + 32, 21], fremm: [dy(14) + 27.2, 14] };
  const [ry, rz] = RADAR[kind] ?? [dy(0) + 20, 0];
  if (def.historic) {
    // 'bedspring' air-search array: open frame, mesh face and dipole rows
    rp.add(MAT.dark(), box(5, 1.8, 0.1));
    for (const [w, h, x, y] of [[5.2, 0.12, 0, 0.92], [5.2, 0.12, 0, -0.92], [0.12, 1.96, 2.6, 0], [0.12, 1.96, -2.6, 0]] as const) rp.add(MAT.steel(), tr(box(w, h, 0.16), x, y, 0));
    for (let k = 0; k < 6; k++) rp.add(MAT.steel(), tr(box(0.06, 1.8, 0.35), -2.1 + k * 0.84, 0, 0.2));
  } else {
    // parabolic air-search reflector with a feed horn and an IFF bar on top
    const dish = new THREE.CylinderGeometry(3, 3, 1.6, 20, 1, true, -0.55, 1.1); dish.rotateY(Math.PI);
    dish.translate(0, 0, 2.6);
    rp.add(MAT.dark(), dish);
    rp.add(MAT.steel(), tr(box(0.12, 0.12, 1.4), 0, -0.3, 0.6));
    rp.add(MAT.dark(), tr(box(0.4, 0.4, 0.4), 0, -0.3, 1.25));
    rp.add(MAT.steel(), tr(box(4.2, 0.3, 0.12), 0, 1.05, -0.35));
  }
  rp.add(MAT.steel(), tr(cylY(0.2, 0.2, 1, 6), 0, -1, 0)); rp.add(MAT.steel(), tr(cylY(0.45, 0.55, 0.4, 10), 0, -1.6, 0)); rp.build(rot);
  rot.position.set(0, ry, rz);
  root.add(rot); radars.push(rot);
  const BRIDGE: Record<string, [number, number]> = { bismarck: [dy(28) + 16, 33], richelieu: [dy(22) + 10, 27], kgv: [dy(30) + 16, 36], sodak: [dy(16) + 18, 22], kirov: [dy(16) + 12, 27], atago: [dy(22) + 12, 32], fremm: [dy(14) + 7, 25] };
  const [by, bz] = BRIDGE[kind] ?? (bb ? [dy(20) + 26, 30] : [dy(18) + 12, 26]);
  const bridge = new THREE.Object3D(); bridge.position.set(0, by, bz); root.add(bridge);
  // hull number / flag staff
  p.add(MAT.steel(), tr(cylY(0.08, 0.1, 6, 6), 0, dy(-L / 2 + 2) + 3, -L / 2 + 2));
  p.add(MAT.steel(), tr(cylY(0.08, 0.1, 5, 6), 0, dy(L / 2 - 3) + 2.5, L / 2 - 3));
  p.build(root);
  const lod = new THREE.Group(); lod.userData.role = 'lod'; dp.build(lod); root.add(lod);
  return { root, mounts, radars, bridge };
}
