import { isKursk } from '../../shared/kursk';
import type { RigPart } from './rigJets';
import { buildGlbTank, runMaterial, washed, type Run } from './glbTanks';
import {projectUV} from './kit';
import {isKestrelPaint} from '../../shared/kestrelPaintIds';
import {applyKestrelLivery} from './kestrelLiveries';
import { localAircraft } from '../flightRoster';
import { contactShade } from './fieldTrim';
import { attachHorizon, type Horizon } from './horizon';
// Model factory: builds each vehicle type once, then hands out clones with their animated parts located.
import * as THREE from 'three';
import { flatten } from './standins';
import { marineBuild, middleOf, compactShip } from './marinePack';
import { VEHICLES, VehicleDef, isAir, isNaval } from '../../shared/vehicles';
import { MAT } from './kit';
import { buildDrone, buildJet } from './models_air';
import { buildLaserSite, buildLight } from './models_ground';
import { buildTank } from './models_tank';
import { buildShip } from './models_naval';
import { SkinPattern, sanitizeSkin } from '../../shared/skins';
import { isLivery, schemeFor } from '../../shared/liveries';
import { bakeLivery, liveryGeo, prepareJetPaint, jetPaint } from './liveryBake';
import { skinMaterial, wornMaterial, setLiveryGeo, privatePaint } from './skins';
import { privateReady, privateScheme } from '../privateSkin';
import { mountInternal, Seat, buildStores, parseStoreCode } from './stores';
import { itemsCode, presetItems } from '../../shared/armory';
import { applyThemeDecals } from './decals';
import { hazeAfterRender, hazeBeforeRender, hazeInstance } from './haze';
import { plumeInstance, preparePetals } from './plume';
import { detailPaint, detailParamsOf } from './airframeSkin';

export interface VModel {
  horizon?:Horizon;
  root: THREE.Group;
  kind: 'air' | 'ground' | 'ship' | 'drone';
  turret?: THREE.Object3D; gun?: THREE.Object3D; muzzle?: THREE.Object3D; sight?: THREE.Object3D;
  flames: THREE.Object3D[]; gear?: THREE.Object3D; canopy?: THREE.Object3D; cockpit?: THREE.Object3D; pilotHead?: THREE.Object3D;
  stabL?: THREE.Object3D; stabR?: THREE.Object3D; stores?: THREE.Object3D; ailL?: THREE.Object3D; ailR?: THREE.Object3D; rudders: THREE.Object3D[];
  /** fine detail hidden beyond the detail distance (boats, masts, cranes, mounts) */
  lod: THREE.Object3D[];
  /** simplified stand-ins shown only while the fine detail is hidden (merged road wheels) */
  lodFar: THREE.Object3D[];
  /** recoiling barrel of a tank gun (the mantlet stays in place) */
  barrel?: THREE.Object3D;
  /** track belt materials (one per side) whose texture scrolls with the vehicle's speed */
  belts: THREE.MeshStandardMaterial[];
  /** individual track links per side (tanks): side 0 left, 1 right; `off` is how far that track has run */
  links: { mesh: THREE.InstancedMesh; side: number; key: string; off: number }[];
  /** tanks: plain belts inside the near detail, shown instead of the links at middle distance */
  nearBelts: THREE.Object3D[];
  /** Kursk tanks: distance run by each side's wheels and track (render/glbTanks.ts) */
  runs?: Run[]; runMats?: THREE.Material[];
  skin: SkinPattern;
  /** recoiling parts: object, rest z, current kick */
  recoil: { o: THREE.Object3D; z0: number; k: number }[];
  wheels: THREE.Object3D[]; tracks: THREE.Object3D[];
  /** tracked vehicles: static merged copies of the running gear, shown instead of the turning wheels at range */
  wheelSets: THREE.Object3D[];
  /** ships: the merged far stand-in (static body and training main turrets), the parts it replaces, and its state */
  far?: { on: boolean; body: THREE.Object3D; hide: THREE.Object3D[]; turrets: { f: THREE.Object3D; p?: THREE.Object3D; wi: number; mi: number }[] };
  mounts: { yaw: THREE.Object3D; pitch: THREE.Object3D }[][];
  radars: THREE.Object3D[]; bridge?: THREE.Object3D; laserHead?: THREE.Object3D; launcher?: THREE.Object3D; prop?: THREE.Object3D;
  /**
   * aircraft: hang a loadout and show how many of each store are still on the pylons. code: 'id:hung:visible,...'
   * (snapshot form) or 'id:n,...' (all aboard). The stores are rebuilt only when the loadout itself changes.
   */
  setStores?: (code: string) => void;
  /** aircraft: per store type, how many sit in internal bays (not drawn) and how many are drawn on pylons */
  storeInfo?: { internal: number[]; drawn: number[]; code: string };
  /** ships: swap the air-defence equipment shown in each AD slot */
  setAd?: (ids: string[]) => void;
  /** ships: per AD mount slot number (editable slots 0.., fixed guns -1..), the part that trains toward targets */
  adHeads: Map<number, THREE.Object3D>;
  /** aircraft: hinged control surfaces with their kind (ail, elevon, stab, canard, rud, fin, flap, levcon) and side */
  cs: { o: THREE.Object3D; kind: string; side: number }[];
  /** moving parts of the GLB aircraft (rigJets.ts) */
  parts?: { o: THREE.Object3D; d: RigPart }[];
  /** aircraft: compressor faces, nozzle petal rings / vectoring parts, gear legs and doors, swing-wing pivots */
  fans: THREE.Object3D[];
  noz: { o: THREE.Object3D; kind: string }[];
  gearParts: { o: THREE.Object3D; ax: THREE.Vector3; ang: number; q0: THREE.Quaternion; door: boolean }[];
  swing: { o: THREE.Object3D; side: number; min: number; max: number }[];
  ramps: THREE.Object3D[];
  canopyHinge?: THREE.Object3D;
  f4eFront?: THREE.Object3D;
  bayDoors?: THREE.Object3D[];
  bayHold?:number;
  bayT?:number;
  wellCovers?: THREE.Object3D[];
  /** per-instance plume and turbine-glow materials (their uniforms differ per aircraft) */
  flameMats: THREE.ShaderMaterial[]; glowMats: THREE.MeshStandardMaterial[];
  /** exhaust heat-shimmer sleeves (High effects only) */
  hazes: THREE.Object3D[];
  /** battleships: individual recoiling barrels keyed 'weapon:mount:barrel', main-battery directors, screws */
  barrels: Map<string, THREE.Object3D>; dirs: THREE.Object3D[]; screws: THREE.Object3D[];
  /** animation state carried between frames */
  /** hazePh: phase of the exhaust shimmer ripples, integrated each frame so changing the afterburner never jumps it */
  anim: { gearT: number; canT: number; abT: number; thrT: number; flapT: number; hazePh: number; /** 2D nozzle vectoring angle (rad), smoothed */ vec2d: number; /** air brake deployment 0..1 */ brkT: number };
}

// Preserve the baked factory finish. Share positions and skin attributes across colours.
const recoats=new WeakMap<THREE.BufferGeometry,THREE.BufferGeometry>();
function recoat(source:THREE.BufferGeometry){
  let g=recoats.get(source);
  if(!g){
    g=new THREE.BufferGeometry();
    g.setIndex(source.index);
    for(const [key,attr] of Object.entries(source.attributes)) g.setAttribute(key,attr);
    const n=source.getAttribute('position').count;
    g.setAttribute('color',new THREE.BufferAttribute(new Uint8Array(n*3).fill(255),3,true));
    projectUV(g,.16);
    recoats.set(source,g);
  }
  for(const key of ['aLv','aLvN']){
    const a=source.getAttribute(key);
    if(a&&a!==g.getAttribute(key))g.setAttribute(key,a);
  }
  return g;
}
const protos = new Map<string, THREE.Group>();
const j16UnarmedGlazing = new WeakMap<THREE.MeshPhysicalMaterial, THREE.MeshPhysicalMaterial>();

const tag = (o: THREE.Object3D | undefined, role: string) => { if (!o) return;
  // Older callers also expect the left/right handles. Never overwrite a more
  // specific animation role — a clone must carry both into the match.
  if (o.userData.role?.startsWith('cs:')) o.userData.surfaceHandle = role;
  else o.userData.role = role; };

function buildProto(def: VehicleDef): THREE.Group {
  let root: THREE.Group;
  if (def.id === 'drone') {
    root = buildDrone();
    tag(root.getObjectByName('prop'), 'prop');
  } else if (def.id === 'laser_site') {
    const m = buildLaserSite(); root = m.root;
    tag(m.turret, 'turret'); tag(m.gun, 'gun'); tag(m.muzzle, 'muzzle'); tag(m.sight, 'sight'); tag(m.laserHead, 'laserHead');
  } else if (isAir(def.cls)) {
    const m = buildJet(def); root = m.root;
    preparePetals(root);
    m.flames.forEach((f, i) => tag(f, 'flame:' + i));
    tag(m.gear, 'gear'); tag(m.canopy, 'canopy'); tag(m.cockpit, 'cockpit'); tag(m.surfaces.stabL, 'stabL'); tag(m.surfaces.stabR, 'stabR'); tag(m.surfaces.ailL, 'ailL'); tag(m.surfaces.ailR, 'ailR'); m.surfaces.rud?.forEach((r) => tag(r, 'rud'));
  } else if (isNaval(def.cls)) {
    return marineBuild(()=>{
    const m = buildShip(def); root = m.root;
    m.mounts.forEach((list, wi) => list?.forEach((mt, mi) => { tag(mt.yaw, `myaw:${wi}:${mi}`); tag(mt.pitch, `mpitch:${wi}:${mi}`); }));
    m.radars.forEach((r, i) => tag(r, 'radar:' + i));
    tag(m.bridge, 'bridge');
    bakeHeight(root);shipFar(root);compactShip(root,isWorn);return root;
    });
  } else {
    const m = isKursk(def.id) ? buildGlbTank(def) : def.cls === 'tank' ? buildTank(def) : buildLight(def); root = m.root;
    tag(m.turret, 'turret'); tag(m.gun, 'gun'); tag(m.muzzle, 'muzzle'); tag(m.sight, 'sight'); tag(m.launcher, 'launcher'); tag(m.laserHead, 'laserHead');
    m.wheels.forEach((w, i) => tag(w, 'wheel:' + i)); m.tracks.forEach((t, i) => tag(t, 'track:' + i));
  }
  if (!isAir(def.cls) && def.id !== 'drone') bakeHeight(root);
  wheelSet(root);
  return root;
}

/** main gun houses at least this big (half the diagonal of their box, m) keep training at range; smaller mounts freeze */
const FAR_MOUNT_R = 7;

/**
 * A ship far away: secondary and anti-aircraft mounts, directors, radars and screws are each their own moving
 * part with a few materials, 100 to 190 draw calls for a battleship. Beyond the far distance (game.ts) they are
 * all drawn from one static mesh per material in their rest positions; the big main turrets get a merged
 * stand-in each that still trains and elevates with the real one. Fine detail (the 'lod' group) and the
 * selectable air-defence fits keep their own switching and are left alone.
 */
function shipFar(root: THREE.Group) {
  root.updateMatrixWorld(true);
  const keep = (o: THREE.Object3D) => { const r = o.userData.role as string | undefined; return r === 'lod' || r === 'lodfar' || !!r?.startsWith('adv:'); };
  const big = new Set<THREE.Object3D>();
  const box = new THREE.Box3(), size = new THREE.Vector3();
  root.traverse((o) => { if ((o.userData.role as string | undefined)?.startsWith('myaw:') && box.setFromObject(o).getSize(size).length() / 2 >= FAR_MOUNT_R) big.add(o); });
  const statics: THREE.Object3D[] = [];
  const hide = (o: THREE.Object3D) => { o.userData.farHide = true; };
  const walk = (node: THREE.Object3D) => {
    for (const ch of [...node.children]) {
      if (keep(ch)) continue;
      if (big.has(ch)) { hide(ch); continue; }
      let inner = false;
      ch.traverse((q) => { if (q !== ch && (keep(q) || big.has(q))) inner = true; });
      if (inner) walk(ch);
      else { statics.push(ch); hide(ch); }
    }
  };
  walk(root);
  const body = flatten(statics.filter((o) => o.visible), root, true, true);
  body.userData.role = 'farbody'; body.visible = false;
  for (const y of big) {
    const role = (y.userData.role as string).slice('myaw:'.length);
    const pitch = y.children.find((c) => (c.userData.role as string | undefined)?.startsWith('mpitch:'));
    const fy = new THREE.Group(); fy.position.copy(y.position); fy.quaternion.copy(y.quaternion); fy.scale.copy(y.scale);
    fy.userData.role = 'fyaw:' + role; fy.visible = false;
    fy.add(flatten(y.children.filter((c) => c !== pitch && c.visible), y, true, true));
    if (pitch) {
      const fp = new THREE.Group(); fp.position.copy(pitch.position); fp.quaternion.copy(pitch.quaternion); fp.scale.copy(pitch.scale);
      fp.userData.role = 'fpitch:' + role;
      fp.add(flatten(pitch.children.filter((c) => c.visible), pitch, true, true));
      fy.add(fp);
    }
    y.parent!.add(fy);
  }
  root.add(body);
}

/**
 * Tracked running gear: every road wheel, sprocket, idler and return roller is its own turning part with a few
 * materials each, some sixty draw calls a tank. Past a short distance they cannot be seen to turn, so a static copy
 * merged to one mesh per material stands in for them (game.ts switches between the two). The turning wheels cast
 * no shadow: they sit inside the track run and under the hull's own shadow; the stand-in does.
 */
function wheelSet(root: THREE.Object3D) {
  const byParent = new Map<THREE.Object3D, THREE.Object3D[]>();
  root.traverse((o) => {
    if (!(o.userData.role as string | undefined)?.startsWith('wheel:') || o.parent?.userData.role !== 'lod') return;
    let a = byParent.get(o.parent); if (!a) byParent.set(o.parent, (a = []));
    a.push(o);
  });
  for (const [parent, wheels] of byParent) {
    const set = flatten(wheels, parent);
    set.userData.role = 'wheelset'; set.visible = false;
    parent.add(set);
    for (const w of wheels) w.userData.noCast = true;
  }
}

/**
 * Bake each vertex's height above the vehicle's base (or waterline) into the `aH` attribute the weathering
 * shader uses to put mud low on hulls and grime along waterlines. Shared geometries are baked once.
 */
function bakeHeight(root: THREE.Object3D) {
  root.updateMatrixWorld(true);
  const v = new THREE.Vector3(), done = new Set<THREE.BufferGeometry>();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || done.has(mesh.geometry)) return;
    for(const g of [mesh.geometry,middleOf(mesh.geometry)]){
      if(!g||done.has(g))continue;
      const p=g.attributes.position;if(!p)continue;
      done.add(g);
      const h=new Float32Array(p.count);
      const a=mesh.matrixWorld.elements;
      if(p.itemSize===3&&p.array instanceof Float32Array&&!(p as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute){
        const xyz=p.array;
        if(a[1]===0&&a[5]===1&&a[9]===0&&a[13]===0){for(let i=0;i<p.count;i++)h[i]=xyz[i*3+1];}
        else for(let i=0,j=0;i<p.count;i++,j+=3)h[i]=a[1]*xyz[j]+a[5]*xyz[j+1]+a[9]*xyz[j+2]+a[13];
      }else for(let i=0;i<p.count;i++)h[i]=v.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld).y;
      g.setAttribute('aH',new THREE.BufferAttribute(h,1));
    }
  });
}

/** Materials that pick up the skin's dirt: running gear, gun metal, rubber, stowage. */
const WORN = new Set(['dark', 'gunmetal', 'rubber', 'track', 'canvas', 'wood', 'steel']);
const WORN_MATS = new Set<string>();
function isWorn(mat: THREE.Material) {
  if (!WORN_MATS.size) for (const k of WORN) { const f = (MAT as unknown as Record<string, () => THREE.Material>)[k]; if (f) WORN_MATS.add(f().uuid); }
  return mat.userData.shipWear===true || WORN_MATS.has(mat.uuid);
}

/**
 * Frees what one model instance owns: its exhaust plume, nozzle glow, heat-haze and track-belt materials and the
 * textures cloned for them. Geometry and every other material are shared with the per-type prototype and the
 * material caches, and stay for the next vehicle of that type.
 */
export function disposeModel(m: VModel) {
  const mats = new Set<THREE.Material>([...m.flameMats, ...m.glowMats, ...m.belts, ...(m.runMats ?? [])]);
  for (const h of m.hazes) h.traverse((o) => { const mm = (o as THREE.Mesh).material; if (mm && !Array.isArray(mm)) mats.add(mm); });
  for (const mat of mats) {
    const sm = mat as THREE.MeshStandardMaterial;
    // cloned per instance: the belt texture (scrolled per side); the haze shares its textures with the prototype
    if (sm.userData.belt) sm.map?.dispose();
    mat.dispose();
  }
}

/** `num` is the aircraft number painted on team liveries (formation wingmen use 2, 3, ...). */
export function createModel(vid: string, skinId?: string, inMatch = false, withPayload = true, num = 1): VModel {
  const def = vid==='t4_museum'?{...localAircraft.t4,shape:{kind:'t4_museum'}}:localAircraft[vid]??VEHICLES[vid];
  // 'private': the redeemed private skin, on this device only (privateSkin.ts); built like factory plus its own paint and art
  const priv = skinId === 'private' && isAir(def.cls) && privateReady() ? privateScheme() : null;
  const skin = sanitizeSkin(def, priv ? 'factory' : skinId);
  // Independent local airframes cache by ID just like the main catalog.
  let proto = protos.get(vid);
  if (!proto) {
    proto = buildProto(def); protos.set(vid, proto);
  }
  // a livery painted in the shader needs the airframe's own coordinates on its vertices (baked once per type)
  const lvScheme = priv ?? (isAir(def.cls) && isLivery(skin) ? schemeFor(skin, def.id) : null);
  if (lvScheme) bakeLivery(proto, def);
  // the added jets keep their factory livery in vertex colours; any other paint replaces it
  const jetSkin = isAir(def.cls) && (skin !== 'factory' || !!priv);
  if (jetSkin) prepareJetPaint(proto);
  const root = proto.clone(true);
  const m: VModel = { root, kind: def.id === 'drone' ? 'drone' : isAir(def.cls) ? 'air' : isNaval(def.cls) ? 'ship' : 'ground', flames: [], wheels: [], tracks: [], mounts: [], radars: [], adHeads: new Map(), rudders: [], lod: [], lodFar: [], wheelSets: [], recoil: [], belts: [], links: [], nearBelts: [], skin, cs: [], fans: [], noz: [], gearParts: [], swing: [], ramps: [], flameMats: [], glowMats: [], hazes: [], barrels: new Map(), dirs: [], screws: [], anim: { gearT: 1, canT: 0, abT: 0, thrT: 0, flapT: 1, hazePh: 0, vec2d: 0, brkT: 0 } };
  root.userData.studio=m.kind==='drone'?'air':m.kind;
  if(vid==='mig31'&&!withPayload){
    const trim=root.getObjectByName('mig31bm-practice-canopy-edging');
    if(trim)trim.visible=true;
  }
  if(vid==='j20'&&!withPayload){
    const art=root.getObjectByName('j20-practice-aft-finish');
    if(art){
      art.visible=true;
      const original=root.getObjectByName('aft-service-art');
      if(original)original.visible=false;
    }
  }
  const kestrel=def.id==='kestrel'&&isKestrelPaint(skin)?skin:undefined;
  const painted=priv?privatePaint(def,priv):skinMaterial(def,kestrel?'factory':skin);
  if (lvScheme) setLiveryGeo(painted, liveryGeo(def));
  // rivet and seam detail (render/airframeSkin): only types whose prototype was classified at build time
  const detail=detailParamsOf(proto);
  let flameMat: THREE.ShaderMaterial | null = null, glowMat: THREE.MeshStandardMaterial | null = null, hazeMat: THREE.ShaderMaterial | null = null;
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || Array.isArray(mesh.material)) return;
    const mat = mesh.material as THREE.MeshStandardMaterial;
    if ((mat as unknown as THREE.ShaderMaterial).userData.flame) {
      // one plume material per aircraft so afterburner and throttle can differ between aircraft
      if (!flameMat) { flameMat = plumeInstance(mat as unknown as THREE.ShaderMaterial,def.id,def.abSpeed??def.maxSpeed); m.flameMats.push(flameMat); }
      mesh.material = flameMat; return;
    }
    if (mat.userData.glow) { if (!glowMat) { glowMat = mat.clone(); m.glowMats.push(glowMat); } mesh.material = glowMat; return; }
    if (mat.userData.haze) {
      // own shimmer material per aircraft, so each one streams at its own exhaust rate
      hazeMat ??= hazeInstance(mat as unknown as THREE.ShaderMaterial);
      mesh.material = hazeMat; mesh.onBeforeRender = hazeBeforeRender; mesh.onAfterRender = hazeAfterRender; return;
    }
    if (mat.name === 'glb:run') {
      const side = +(o.userData.role as string).slice(4), run = (m.runs ??= []).find(q => q.side === side) ?? { side, roll: { value: 0 } };
      if (!m.runs.includes(run)) m.runs.push(run);
      const own = runMaterial(o, skin, run); mesh.material = own; m.runMats = [...(m.runMats ?? []), own]; return;
    }
    if (mat.name === 'glb:tank') { mesh.material = washed(mat, skin); return; }
    if (o.userData.pennant && skin==='fleet') mesh.visible=false;
    if(mat.userData.originalAirPaint){
      if(skin==='factory')return;
      mesh.geometry=recoat(mesh.geometry);
    }
    if (mat.userData.skinSlot) mesh.material = detail && mesh.geometry.attributes.aSkin ? detailPaint(painted, detail) : painted;
    else if (jetSkin && mat.name?.startsWith('jet:paint')) { const p = jetPaint(painted); mesh.material = detail && mesh.geometry.attributes.aSkin ? detailPaint(p, detail) : p; }
    else if (mat.userData.belt) {
      // each track gets its own material and texture so the two sides can scroll independently
      const bm = mat.clone(); bm.map = mat.map!.clone(); bm.userData.belt = true; bm.userData.side = o.userData.side;
      mesh.material = bm; m.belts.push(bm);
    } else if (m.kind === 'ground' || m.kind === 'ship') { if (isWorn(mat)) mesh.material = wornMaterial(mat, def, skin); }
  });
  // special themes: numbers, fin art and commemorative text on the vehicle's own surfaces (same node order as the prototype)
  applyThemeDecals(root, proto, def, priv ? 'private' : skin, num);
  if (priv) root.userData.privateSkin = true;
  if(kestrel)applyKestrelLivery(root,kestrel);
  const adVariants = new Map<string, THREE.Object3D>(), adHeadsBySys = new Map<string, THREE.Object3D>();
  root.traverse((o) => {
    const r = o.userData.role as string | undefined;
    if (!r) return;
    const handle = o.userData.surfaceHandle as string | undefined;
    if (handle === 'rud') m.rudders.push(o);
    else if (handle === 'ailL' || handle === 'ailR' || handle === 'stabL' || handle === 'stabR') m[handle] = o;
    const [k, a, b, c3] = r.split(':');
    switch (k) {
      case 'turret': m.turret = o; break; case 'gun': m.gun = o; break; case 'muzzle': m.muzzle = o; break; case 'sight': m.sight = o; break;
      case 'flame': m.flames[+a] = o; break; case 'haze': m.hazes.push(o); break; case 'gear': m.gear = o; break; case 'canopy': m.canopy = o; break; case 'cockpit': m.cockpit = o; break;
      case 'ailL': m.ailL = o; break; case 'ailR': m.ailR = o; break; case 'rud': m.rudders.push(o); break; case 'lod': m.lod.push(o); break; case 'lodfar': m.lodFar.push(o); break; case 'barrel': m.barrel = o; break;
      case 'stabL': m.stabL = o; break; case 'stabR': m.stabR = o; break; case 'stores': m.stores = o; break;
      case 'links': m.links.push({ mesh: o as THREE.InstancedMesh, side: +a, key: b, off: 0 }); break; case 'beltnear': m.nearBelts.push(o); break;
      case 'wheel': m.wheels[+a] = o; break; case 'wheelset': m.wheelSets.push(o); break;
      case 'farbody': (m.far ??= { on: false, body: o, hide: [], turrets: [] }).body = o; break;
      case 'fyaw': (m.far ??= { on: false, body: o, hide: [], turrets: [] }).turrets.push({ f: o, p: o.children.find((c) => (c.userData.role as string | undefined)?.startsWith('fpitch:')), wi: +a, mi: +b }); break; case 'track': m.tracks[+a] = o; break;
      case 'myaw': (m.mounts[+a] ??= [])[+b] = { ...(m.mounts[+a]?.[+b] ?? { pitch: o }), yaw: o }; break;
      case 'mpitch': (m.mounts[+a] ??= [])[+b] = { ...(m.mounts[+a]?.[+b] ?? { yaw: o }), pitch: o }; break;
      case 'radar': m.radars[+a] = o; break; case 'bridge': m.bridge = o; break;
      case 'laserHead': m.laserHead = o; break; case 'launcher': m.launcher = o; break; case 'prop': m.prop = o; break;
      case 'adv': adVariants.set(a + ':' + b, o); break;
      case 'cs': m.cs.push({ o, kind: a, side: +b }); break;
      case 'part': (m.parts ??= []).push({ o, d: o.userData.part as RigPart }); break;
      case 'fan': m.fans.push(o); break;
      case 'noz': m.noz.push({ o, kind: a }); break;
      case 'payloadDoor': (m.bayDoors??=[]).push(o);break;
      case 'wellLeaf': case 'wellCover': (m.wellCovers??=[]).push(o);break;
      case 'gleg': case 'gdoor': m.gearParts.push({ o, ax: new THREE.Vector3().fromArray(o.userData.ax), ang: o.userData.ang, q0: o.quaternion.clone(), door: k === 'gdoor' }); break;
      case 'swing': m.swing.push({ o, side: +a, min: o.userData.min, max: o.userData.max }); break;
      case 'ramp': m.ramps.push(o); break;
      case 'mbar': m.barrels.set(`${a}:${b}:${c3}`, o); break;
      case 'dir': m.dirs.push(o); break;
      case 'screw': m.screws.push(o); break;
      case 'pilotHead': m.pilotHead = o; break;
      case 'canopyHinge': m.canopyHinge = o; break;
      case 'f4eFront': m.f4eFront = o; break;
      case 'adhead': if (+a < 0) m.adHeads.set(+a, o); else adHeadsBySys.set(a + ':' + b, o); break;
    }
  });
  if (vid === 'j16' && !withPayload && m.canopyHinge) {
    // 2025 Changchun public static exhibit, photo by 颐园居: neutral glass
    // with a cool reflected edge, not an opaque saturated-blue lid.
    // https://commons.wikimedia.org/wiki/File:J-16_at_China%27s_Air_Force_Aviation_Open_Day_20250921.jpg
    // Keep the existing transparent mesh, hinge and visibility. Cache a new
    // material rather than recolouring the shared match / family prototype.
    for (const o of m.canopyHinge.children) {
      const pane = o as THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>;
      const source = pane.material;
      if (!pane.isMesh || !source || !source.isMeshPhysicalMaterial || !source.transparent || pane.renderOrder !== 2) continue;
      let finish = j16UnarmedGlazing.get(source);
      if (!finish) {
        finish = source.clone();
        finish.name = 'J-16 unarmed gallery glazing';
        finish.color.setHex(0xa8a5a0);
        finish.roughness = .135;
        finish.clearcoatRoughness = .18;
        j16UnarmedGlazing.set(source, finish);
      }
      pane.material = finish;
    }
  }
  if (m.far) root.traverse((o) => { if (o.userData.farHide) m.far!.hide.push(o); });
  const seats = root.userData.seats as Seat[] | undefined;
  const near = root.getObjectByName('near');
  if (seats && near && def.loadouts) {
    let key = '\u0000', cur: { g: THREE.Group; lists: THREE.Object3D[][]; internal: number[] } | null = null;
    let racks:ReturnType<typeof mountInternal>=[];
    m.setStores = (code: string) => {
      const { items, vis } = parseStoreCode(code);
      const k = itemsCode(items);
      if (k !== key) {
        if (cur) near.remove(cur.g);
        cur = buildStores(def, seats, items); key = k;
        near.add(cur.g); m.stores = cur.g;
        if(m.bayDoors?.length)racks=mountInternal(near,cur.g,items,cur.internal);
      }
      for(const {item,index,o} of racks)o.visible=index<vis[item];
      // pylon stores are launched before the internal ones
      cur!.lists.forEach((l, i) => l.forEach((o, j) => (o.visible = j < vis[i] - cur!.internal[i])));
      m.storeInfo = { internal: cur!.internal, drawn: cur!.lists.map((l) => l.length), code };
    };
    m.setStores(withPayload ? itemsCode(presetItems(def, 0)) : '');
  }
  if (def.adSlots?.length) {
    m.setAd = (ids: string[]) => {
      def.adSlots!.forEach((_, si) => {
        for (const [k, o] of adVariants) if (k.startsWith(si + ':')) o.visible = k === `${si}:${ids[si]}`;
        const h = adHeadsBySys.get(`${si}:${ids[si]}`);
        if (h) m.adHeads.set(si, h); else m.adHeads.delete(si);
      });
    };
    m.setAd(def.adDefault ?? []);
  }
  if (m.kind==='ship') m.horizon=attachHorizon(def,root,painted);
  // A subtle ambient contact patch is only needed over actual terrain.
  // Do not include it in hangar bounds, downloadable studies or decals.
  if (inMatch && m.kind==='ground' && def.id!=='laser_site' && m.lod[0]) {
    const [w,,l]=def.hitboxes[0].s;
    m.lod[0].add(contactShade(w,l));
  }
  return m;
}

export const modelReady=(vid:string)=>protos.has(vid);

/** Pre-build prototypes so the first spawn does not hitch. */
export function warmModels(vids: string[]) { for (const v of vids) if (!protos.has(v) && VEHICLES[v]) protos.set(v, buildProto(VEHICLES[v])); }

