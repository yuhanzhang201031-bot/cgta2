import { fieldTones } from './fieldVerge';
import { pavingLamp } from './pavingLamp';
import { Forest } from './forest';
import { createAirbaseArt } from './airbaseArt';
import {factoryShell} from './factoryShell';
import {buildGate,disposeGate,placeGate,fieldNation} from './fieldGate';
import {dressAlpineOverlooks} from './alpineOverlook';
import { alpineTrees, alpineChalet } from './mapAlpine';
import { alpineFirRime } from './firRime';
import { registerAlpineContacts } from './b4AlpineContacts';
import {District} from '../street/district';
import {sandstoneRock} from './sandstoneRock';
import {causewayFinish,causewayFinishUV} from './causewayFinish';
import {metroBridgeEdge,metroEdgeLOD} from './metroBridgeEdge';
import {metroRampRail,METRO_RAMP_RAIL} from './metroRampRail';
// Static world dressing: buildings, vegetation, rocks, roads, runways, bridges, tunnels, piers and objective markers.
// Geometry is merged per material and per 1 km tile so it can be frustum and distance culled.
import * as THREE from 'three';
import { saplings, sprigAtlas } from './grove';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Building, HALF, ROCK_SOLID, World } from '../../shared/world';
import { renderRoadJoins, roadRibbon } from '../../shared/roadmesh';
import { roadFinish } from './roads';
import {RoadBedLight} from './roadBedLight';
import { RNG, clamp } from '../../shared/noise';
import { facadeGlow, facadeTexture, roadTexture, roofTexture, roofTileTexture, runwayTexture, labelTexture, tileNoise } from './textures';
import { Graphics } from '../settings';
import { glowPoints, GlowSpec } from './glow';
import { lightStreets, lightWindows } from './landscapeLight';
import {dressPass} from './mountainPass';
import {dressFjord,dressFjordSedge} from './fjordBanks';
import {dressCapePines,CAPE_PINE_LIMIT} from './pacificCapePines';
import {dressBeachWrack} from './beachWrack';
import {dressTidePockets,TIDE_LIMIT} from './pacificTidePockets';
import {dressPacificLavaShelves} from './pacificLavaShelves';
import {dressDesertScrub} from './desertSage';
import {desertStorefronts,desertStorefrontArt} from './desertMarket';
import {dressDesertWestRoad} from './desertWestRoad';
import { desertWaysides } from './desertWaysides';
import {dressRoadRosettes,ROSETTE_LIMIT} from './desertRoadRosettes';
import {dressEastBedding,EAST_BEDDING_LIMIT} from './desertEastBedding';
import {apronPaint,pierBollard,pierDressing,craneFinish,containerDoors,hangarFront} from './terminalArt';
import {carrierFor} from '../carrierPractice';
import { CityArt, fitTownWindows } from './cityArt';
import { MetroTowers } from './metroTowers';
import { MetroBlocks } from './metroBlocks';
import {junctionTexture,junctionUniform,junctionLookup,worldJunction,junctionAsphalt} from './metroCrossings';
import {isPacificWharf,pacificDeck,pacificDeckUV,pierFinish} from './pacificQuay';
import {PacificAccess} from './pacificAccess';
import {freightWarehouseFront,pacificFreightSites} from './pacificFreight';
import {MetroDockCrane} from './metroDockCrane';
import {metroCraneDemoSite} from './harborCraneMotion';

const TILE = 1024;
// Tiles across and half width of the map being dressed. One scene is built at a time, so the constructor sets them.
let half = HALF, NT = Math.ceil((HALF * 2) / TILE);
const tileOf = (x: number, z: number) => clamp(Math.floor((x + half) / TILE), 0, NT - 1) + clamp(Math.floor((z + half) / TILE), 0, NT - 1) * NT;

type Bucket = Map<string, THREE.BufferGeometry[]>;

const _c = new THREE.Color();
function colorize(g: THREE.BufferGeometry, hex: number, jitter = 0, rng?: RNG) {
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  _c.setHex(hex);
  if (jitter && rng) _c.multiplyScalar(1 - jitter + rng.next() * jitter * 2);
  for (let i = 0; i < n; i++) { arr[i * 3] = _c.r; arr[i * 3 + 1] = _c.g; arr[i * 3 + 2] = _c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

/** Soft round pool of lamplight on the ground (white, alpha falling off from the centre). */
let poolTex: THREE.CanvasTexture | null = null;
function poolTexture() {
  if (poolTex) return poolTex;
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.35, 'rgba(255,255,255,0.55)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  poolTex = new THREE.CanvasTexture(c); poolTex.colorSpace = THREE.SRGBColorSpace;
  return poolTex;
}

function ensureUV(g: THREE.BufferGeometry) {
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  return g;
}

function prep(g: THREE.BufferGeometry) {
  let r = g.index ? g.toNonIndexed() : g;
  ensureUV(r);
  for (const k of Object.keys(r.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) r.deleteAttribute(k);
  return r;
}

/**
 * Metres covered by one repeat of each facade texture (width, height). Each texture draws several bays and storeys
 * (offices 8 x 8, apartments 4 x 4, houses 2 x 2), and one repeat used to span a single bay and storey, so windows
 * came out an eighth (offices), a quarter (apartments) or half (houses) of their size: a 56 m tower showed 124 rows of
 * windows. Now a bay is 3 to 3.5 m wide and a storey 3.2 m (3.6 m in offices).
 */
const FACADE = { office: [24, 28.8], apartment: [14, 12.8], house: [6, 6.4], mud: [14, 6.4] } as const;

/** Shift a facade's UVs by whole bays and storeys, differently for each building, so that neighbours do not repeat the
 * same pattern of lit windows (cells: bays and storeys in one repeat of the texture). */
function vary(g: THREE.BufferGeometry, b: Building, cells: number) {
  const r = new RNG(Math.floor(b.x * 7.31 + b.z * 13.7));
  const du = r.int(0, cells - 1) / cells, dv = r.int(0, cells - 1) / cells, uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) + du, uv.getY(i) + dv);
  return g;
}

/** Box with UVs scaled in metres so facade textures keep a constant window size. */
function box(w: number, h: number, d: number, tu = 8, tv = 8) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  const dims: [number, number][] = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / tu, uv.getY(i) * dims[f][1] / tv); }
  return g;
}

/** Gable roof prism with ridge along local z. */
function gable(w: number, d: number, rh: number, over = 0.6) {
  const x = w / 2 + over, z = d / 2 + over;
  // Outward winding for the single-sided tiled material. Preserve each
  // position/UV pair so the pitch, grain and dimensions stay unchanged.
  const p = [
    -x, 0, -z, 0, rh, z, 0, rh, -z, -x, 0, -z, -x, 0, z, 0, rh, z, // left slope
    x, 0, -z, 0, rh, z, x, 0, z, x, 0, -z, 0, rh, -z, 0, rh, z, // right slope
    -x, 0, z, x, 0, z, 0, rh, z, // front gable
    -x, 0, -z, 0, rh, -z, x, 0, -z, // back gable
  ];
  const u = Math.hypot(x, rh) / 4, v = d / 4;
  const uv = [
    0, 0, u, v, u, 0, 0, 0, 0, v, u, v,
    0, 0, u, v, 0, v, 0, 0, u, 0, u, v,
    ...Array(12).fill(0).map((_, i) => i % 2 ? 0.5 : 0.04), // end faces sample one texel
  ];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

function cyl(rt: number, rb: number, h: number, seg = 16, open = false) { const g = new THREE.CylinderGeometry(rt, rb, h, seg, 1, open); return g; }

const place = (g: THREE.BufferGeometry, x: number, y: number, z: number, rot = 0) => { g.rotateY(rot); g.translate(x, y, z); return g; };

type CloseBatch = THREE.InstancedMesh & { distances: number[], cutoff: number };
interface TreeBucket {
  n: number; mats: Float32Array; pos: Float32Array; x0: number; x1: number; y0: number; y1: number; z0: number; z1: number;
  close: CloseBatch; hi: THREE.InstancedMesh; cast: THREE.InstancedMesh | null; far: TreeFar; loIdx: Int32Array; nLo: number; mode: number;
}
interface TreeFar { mesh: THREE.InstancedMesh; kids: TreeBucket[]; dirty: boolean }

export class Environment3D {
  group = new THREE.Group();
  tiles: { obj: THREE.Object3D; cx: number; cz: number; cy?:number; maxDistance?:number; closeRadius?:number }[] = [];
  materials: THREE.Material[] = [];
  // Keep shared image sources in the procedural cache. Give this scene its own
  // texture handles so renderer dispose callbacks never attach to a cached map.
  private readonly localMaps = new Map<THREE.Texture, THREE.Texture>();
  private localMap(source: THREE.Texture) {
    let texture = this.localMaps.get(source);
    if (!texture) {
      texture = source.clone();
      this.localMaps.set(source, texture);
    }
    return texture;
  }
  private forest?: Forest;
  private readonly airbaseArt: ReturnType<typeof createAirbaseArt>;
  private junctions?: THREE.DataTexture;
  capMarkers = new Map<string, { ring: THREE.Mesh; flag: THREE.Mesh; label: THREE.Sprite; beam: THREE.Mesh; pole: THREE.Mesh }>();
  treeMats: THREE.MeshStandardMaterial[] = [];
  /** trees of one type in one tile: source matrices and positions, bounds, the detailed sets drawn from them and
   * which of them are in the far set (shared by 2 x 2 tiles) */
  treeBuckets: TreeBucket[] = [];
  treeFar: TreeFar[] = [];
  /** Bounded per-species foreground batches, independent of the map's size. */
  treeClose: CloseBatch[] = [];
  private treeSort = { x: NaN, y: 0, z: 0, fx: 0, fy: 0, fz: 0, t: -1, sig: '' };
  private time = { value: 0 };
  private pacificAccess?: PacificAccess;
  dockCrane?:MetroDockCrane;
  private dockCraneBuilding?:Building;

  /** night: lit windows, street lamps and runway lights glow (see glow.ts) */
  readonly district:District;
  private city?:CityArt;
  readonly towers?: MetroTowers;
  readonly midrise?: MetroBlocks;
  constructor(public w: World, public gfx: Graphics, public night = false, localMap?:World, dockPreview=false) {
    half = w.half; NT = Math.ceil((half * 2) / TILE);
    if(dockPreview&&!localMap&&gfx.effects!=='low')this.dockCraneBuilding=metroCraneDemoSite(w);
    this.district=new District(w,gfx,localMap);
    this.group.add(this.district.group);
    this.airbaseArt = createAirbaseArt(w, gfx.effects === 'low', night);
    if (this.airbaseArt) this.materials.push(this.airbaseArt.concrete, ...Object.values(this.airbaseArt.walls));
    if(w.def.id==='metro')this.city=new CityArt(gfx.effects==='low',night,this.district.reserve);
    if (w.def.id === 'metro') { this.towers = new MetroTowers(night, gfx.effects === 'low', gfx.effects === 'high', gfx.shadows > 0); this.group.add(this.towers.group);
      this.midrise = new MetroBlocks(w.buildings, night, gfx.effects !== 'low', gfx.shadows > 0, gfx.effects === 'low'); this.group.add(this.midrise.group); }
    this.buildBuildings();
    this.forest = Forest.create(w, gfx);
    if (this.forest) this.group.add(this.forest.group);
    this.buildVegetation();
    this.buildRoads();
    if (w.def.id==='alpine'||w.def.id==='pacific'||w.def.id==='desert'){
      const low=this.gfx.effects==='low';
      const pass=w.def.id==='alpine'?dressPass(w):w.def.id==='pacific'?dressBeachWrack(w,low):dressDesertScrub(w,low);
      if(w.def.id==='alpine')pass.add(dressFjord(w,low),dressAlpineOverlooks(w,low),dressFjordSedge(w,low));
      if(w.def.id==='desert'){
        const villages = desertWaysides(w,this.district.reserve,low);
        if (villages.length) this.mat(villages[0].material);
        for (const obj of villages) {
          const {center, radius} = obj.geometry.boundingSphere!;
          obj.castShadow = gfx.shadows > 0;
          this.tiles.push({obj,cx:center.x,cy:center.y,cz:center.z,closeRadius:radius,maxDistance:low?950:1800});
          this.group.add(obj);
        }
        for(const [verge,limit] of [[dressDesertWestRoad(w,low),145],[dressEastBedding(w,low),EAST_BEDDING_LIMIT],[dressRoadRosettes(w,low),ROSETTE_LIMIT]] as const){
          if(!verge)continue;
          const {center:{x,y,z},radius}=verge.geometry.boundingSphere!;
          this.mat(verge.material);
          this.tiles.push({obj:verge,cx:x,cy:y,cz:z,maxDistance:limit,closeRadius:radius});
          this.group.add(verge);
        }
      }
      if(w.def.id==='pacific'){
        for(const [object,limit] of [[dressTidePockets(w,low),TIDE_LIMIT],[dressCapePines(w,low),CAPE_PINE_LIMIT]] as const){
          if(!object)continue;
          const {center:{x,y,z},radius}=object.geometry.boundingSphere!;
          this.mat(object.material);this.group.add(object);
          this.tiles.push({obj:object,cx:x,cy:y,cz:z,maxDistance:limit,closeRadius:radius});
        }
      }
      const passes=w.def.id==='pacific'?[pass,dressPacificLavaShelves(w,low)]:[pass];
      const owned=new Set<THREE.Material>();
      for(const layer of passes)layer.traverse(o=>{
        if(!(o instanceof THREE.Mesh))return;
        if(!owned.has(o.material)){this.mat(o.material);owned.add(o.material);}
        o.geometry.computeBoundingSphere();
        const {x,y,z}=o.geometry.boundingSphere!.center;
        const lava=o.userData.pacificLavaShelf===true;
        const localDetail=lava||o.userData.alpineOverlook===true||o.userData.fjordSedge===true;
        this.tiles.push({obj:o,cx:x,cz:z,cy:localDetail?y:undefined,maxDistance:lava?155:o.userData.fjordSedge===true?130:undefined,closeRadius:w.def.id==='alpine'&&!localDetail?undefined:o.geometry.boundingSphere!.radius});
      });
      this.group.add(...passes);
    }
    this.buildRunways();
    this.buildBridges();
    this.buildTunnels();
    this.buildPiers();
    this.buildMarkers();
    this.buildStreetDetail();
  }

  private mat(m: THREE.Material) { this.materials.push(m); return m; }

  private addTiled(buckets: Bucket, mats: Record<string, THREE.Material>, shadows: boolean) {
    for (const [key, geos] of buckets) {
      if (!geos.length) continue;
      const [tile, mk] = key.split('|');
      const merged = mergeGeometries(geos.map(prep), false);
      if(merged)this.district.blocks?.tile(merged,geos);
      geos.forEach((g) => g.dispose());
      if (!merged) continue;
      merged.computeBoundingSphere();
      const mesh = new THREE.Mesh(merged, mats[mk]);
      mesh.castShadow = shadows; mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      const t = Number(tile);
      this.tiles.push({ obj: mesh, cx: (t % NT + 0.5) * TILE - half, cz: (Math.floor(t / NT) + 0.5) * TILE - half });
      this.group.add(mesh);
    }
  }

  // ----------------------------------------------------------------------------- buildings
  private buildBuildings() {
    const facade = (s: Parameters<typeof facadeTexture>[0], rough = 0.85, metal = 0, lit = true) => this.mat(new THREE.MeshStandardMaterial({
      map: this.localMap(facadeTexture(s)), vertexColors: true, roughness: rough, metalness: metal,
      // at night some windows are lit from inside
      ...(this.night && lit && s !== 'plain' ? { emissive: 0xffffff, emissiveMap: this.localMap(facadeGlow(s)), emissiveIntensity: 1.5 } : {}),
    }));
    const mats: Record<string, THREE.Material> = {
      ...this.airbaseArt?.walls,
      office: facade('office', 0.35, 0.3), apartment: facade('apartment'), house: facade('house'), industrial: facade('industrial', 0.75, 0.15), plain: facade('plain', 0.9), mud: facade('mud', 0.95),
      // containers borrow the industrial ribbing but have no windows to light
      container: facade('industrial', 0.75, 0.15, false),
      roof: this.mat(new THREE.MeshStandardMaterial({ map: this.localMap(roofTexture()), vertexColors: true, roughness: 0.85 })),
      // tiled pitched roofs (houses, chalets, churches); flat and metal roofs keep 'roof'
      tile: this.mat(new THREE.MeshStandardMaterial({ map: this.localMap(roofTileTexture()), vertexColors: true, roughness: 0.8 })),
      metal: this.mat(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.6 })),
      glass: this.mat(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, metalness: 0.9, envMapIntensity: 1.2 })),
    };
    if (this.night) lightWindows(this.w.def.id, mats);
    const B: Bucket = new Map();
    if(this.city){
      for(const [key,material] of Object.entries(this.city.materials()))mats[key]=this.mat(material);
      this.city.mount(this.group,mats.brushed_concrete,tile=>this.tiles.push(tile));
    }
    const fitTown = this.w.def.id === 'metro';
    const r = new RNG(this.w.def.seed + 17);
    const add = (b: Building, mk: string, g: THREE.BufferGeometry, hex: number, jitter = 0.06) => {
      colorize(g, hex, jitter, r);
      if(fitTown)fitTownWindows(b,mk,g);
      g.rotateY(b.rot); g.translate(b.x, b.y, b.z);
      this.district.blocks?.tag(g,b);
      const key = tileOf(b.x, b.z) + '|' + mk;
      let a = B.get(key); if (!a) B.set(key, (a = []));
      a.push(g);
    };
    for (const b of this.w.buildings) {
      if (this.towers?.claim(b)) { const t = this.towers; this.district.blocks?.standin(b, (part) => t.stand(b, part)); continue; }
      if (this.midrise?.claim(b)) { const t = this.midrise; this.district.blocks?.standin(b, (part) => t.stand(b, part)); continue; }
      if(b!==this.dockCraneBuilding){this.building(b,add,r);continue;}
      const fixed:THREE.BufferGeometry[]=[];
      craneFinish(b,(k,g,c)=>add(b,k,g,c,.016),Math.abs(Math.round(b.x/115+b.z/58))%4,true,(_k,g,c)=>{
        colorize(g,c,.016,r);g.rotateY(b.rot);g.translate(b.x,b.y,b.z);fixed.push(g);
      });
      const combined=mergeGeometries(fixed.map(prep),false)!;
      fixed.forEach(g=>g.dispose());combined.computeBoundingSphere();
      const anchor=new THREE.Mesh(combined,mats.metal);anchor.name='Metro · original static hanging gear';anchor.receiveShadow=true;
      this.dockCrane=new MetroDockCrane(this.w,b,anchor);
      this.group.add(anchor,this.dockCrane.group);
    }
    if (this.gfx.effects!=='low') for(const front of desertStorefronts(this.w)){
      desertStorefrontArt(front,(g,ink)=>add(front.house,'plain',g,ink,0));
    }
    this.towers?.build(); this.midrise?.build();
    this.addTiled(B, mats, this.gfx.shadows > 0);
    this.buildFreightFronts();
  }

  private buildFreightFronts() {
    if (this.gfx.effects==='low') return;
    const sites=pacificFreightSites(this.w);
    if (!sites.length) return;
    const mat=this.mat(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.81,metalness:.09}));
    for (const [i,b] of sites.entries()){
      const g=freightWarehouseFront(this.w,b,i);
      g.computeBoundingSphere();
      const {center,radius}=g.boundingSphere!;
      const m=new THREE.Mesh(g,mat);
      m.name='Pacific · freight shutters';
      m.visible=false;
      m.matrixAutoUpdate=false;
      m.receiveShadow=true;
      this.tiles.push({obj:m,cx:center.x,cz:center.z,closeRadius:radius});
      this.group.add(m);
    }
  }

  private building(b: Building, add: (b: Building, mk: string, g: THREE.BufferGeometry, hex: number, j?: number) => void, r: RNG) {
    const { w, d, h } = b;
    const roofCols = [0x8a3b2a, 0x6b3a2a, 0x4a4f55, 0x7a5a3a, 0x9a5b3b];
    if(this.city && (b.type==='tower'||b.type==='skyscraper'||(b.type==='apartment'&&Math.hypot(b.x-450,b.z-100)<1000))){this.city.building(b,add);return;}
    switch (b.type) {
      case 'house': case 'shed': {
        add(b, 'house', vary(box(w, h, d, FACADE.house[0], FACADE.house[1]), b, 2).translate(0, h / 2, 0), b.color);
        const g = w < d ? gable(w, d, Math.min(w, d) * 0.45) : gable(d, w, Math.min(w, d) * 0.45).rotateY(Math.PI / 2);
        add(b, 'tile', g.translate(0, h, 0), r.pick(roofCols));
        if (r.chance(0.5)) add(b, 'plain', box(0.8, 2, 0.8).translate(w * 0.25, h + Math.min(w, d) * 0.3, 0), 0x7a6a60);
        break;
      }
      case 'chalet': {
        const trim = this.w.def.id === 'alpine' ? alpineChalet(b, add, this.gfx.effects === 'low') : undefined;
        add(b, 'plain', box(w + 0.4, 1.6, d + 0.4, 4, 2).translate(0, 0.8, 0), 0x8a8580);
        add(b, 'house', vary(box(w, h - 1.6, d, FACADE.house[0], FACADE.house[1] - 0.4), b, 2).translate(0, 1.6 + (h - 1.6) / 2, 0), trim?.wall ?? 0x9a6a42);
        const g = w < d ? gable(w, d, w * 0.55, 1.4) : gable(d, w, d * 0.55, 1.4).rotateY(Math.PI / 2);
        add(b, 'tile', g.translate(0, h, 0), trim?.roof ?? 0x4a3a30);
        add(b, 'plain', box(w * 0.9, 0.3, 1.6).translate(0, h * 0.6, d / 2 + 0.8), 0x6a4a30);
        break;
      }
      case 'mudhouse': {
        // adobe walls with windows (textures.ts 'mud'); the flat roof gets its own plain slab so no window shows on top
        add(b, 'mud', vary(box(w, h, d, FACADE.mud[0], FACADE.mud[1]), b, 2).translate(0, h / 2, 0), b.color, 0.1);
        add(b, 'plain', box(w - 0.7, 0.12, d - 0.7, 6, 6).translate(0, h + 0.06, 0), b.color, 0.1);
        // timber roof beams (vigas) poking out under the parapet on the front and back walls
        for (let x = -w / 2 + 1; x < w / 2 - 0.6; x += 1.6) for (const s of [1, -1])
          add(b, 'plain', box(0.22, 0.22, 0.55).translate(x, h - 0.45, s * (d / 2 + 0.2)), 0x5a3e28);
        add(b, 'plain', box(w, 0.6, 0.4).translate(0, h + 0.3, d / 2 - 0.2), b.color);
        add(b, 'plain', box(w, 0.6, 0.4).translate(0, h + 0.3, -d / 2 + 0.2), b.color);
        add(b, 'plain', box(0.4, 0.6, d).translate(w / 2 - 0.2, h + 0.3, 0), b.color);
        add(b, 'plain', box(0.4, 0.6, d).translate(-w / 2 + 0.2, h + 0.3, 0), b.color);
        add(b, 'plain', box(1.2, 2.2, 0.2).translate(0, 1.1, d / 2 + 0.05), 0x4a3a2a);
        if (r.chance(0.3)) add(b, 'plain', box(w * 0.4, h * 0.5, d * 0.4).translate(w * 0.2, h + h * 0.25, -d * 0.2), b.color);
        break;
      }
      case 'apartment': {
        add(b, 'apartment', vary(box(w, h, d, FACADE.apartment[0], FACADE.apartment[1]), b, 4).translate(0, h / 2, 0), b.color);
        add(b, 'roof', box(w + 0.3, 0.6, d + 0.3).translate(0, h + 0.3, 0), 0x6a6a6a);
        add(b, 'plain', box(4, 3, 4).translate(w * 0.2, h + 1.5, -d * 0.2), 0x9a9a9a);
        for (let i = 0; i < 3; i++) add(b, 'metal', box(1.2, 1, 1.2).translate(-w * 0.3 + i * 2, h + 1.1, d * 0.25), 0xb0b0b0);
        break;
      }
      case 'tower': case 'skyscraper': {
        const tall = h > 80;
        const tint = b.type === 'skyscraper' ? b.color : 0xc8ccd0;
        if (tall) {
          const h1 = h * 0.62;
          add(b, 'office', vary(box(w, h1, d, FACADE.office[0], FACADE.office[1]), b, 8).translate(0, h1 / 2, 0), tint);
          add(b, 'plain', box(w + 0.6, 1.2, d + 0.6).translate(0, h1, 0), 0x8a9096);
          add(b, 'office', vary(box(w * 0.74, h - h1, d * 0.74, FACADE.office[0], FACADE.office[1]), b, 8).translate(0, h1 + (h - h1) / 2, 0), tint);
          add(b, 'metal', cyl(0.25, 0.4, 18, 6).translate(0, h + 9, 0), 0xc0c0c0);
          add(b, 'plain', box(w * 0.4, 4, d * 0.4).translate(0, h + 2, 0), 0x8a8f94);
        } else {
          add(b, 'office', vary(box(w, h, d, FACADE.office[0], FACADE.office[1]), b, 8).translate(0, h / 2, 0), tint);
          add(b, 'plain', box(w + 0.4, 1, d + 0.4).translate(0, h + 0.5, 0), 0x8a9096);
          add(b, 'metal', box(3, 2, 3).translate(w * 0.2, h + 1.5, 0), 0xa0a0a0);
        }
        add(b, 'plain', box(w + 1, 4, d + 1, 4, 4).translate(0, 2, 0), 0x707478);
        break;
      }
      case 'warehouse': {
        add(b, 'industrial', box(w, h, d, 10, 7).translate(0, h / 2, 0), b.color);
        const g = w < d ? gable(w, d, w * 0.12, 0.4) : gable(d, w, d * 0.12, 0.4).rotateY(Math.PI / 2);
        add(b, 'roof', g.translate(0, h, 0), 0x7a8086);
        add(b, 'metal', box(Math.min(w, d) * 0.3, h * 0.6, 0.3).translate(0, h * 0.3, d / 2 + 0.1), 0x5a6066);
        break;
      }
      case 'factory': {
        add(b, 'industrial', box(w, h, d, 10, 7).translate(0, h / 2, 0), b.color);
        factoryShell(b,this.gfx.effects!=='low',(key,g,color,jitter)=>add(b,key,g,color,jitter));
        add(b, 'plain', cyl(1.4, 2, h * 2.2, 12).translate(w * 0.35, h * 1.1, -d * 0.35), 0x8a5a4a);
        add(b, 'metal', cyl(2.5, 2.5, h * 0.8, 14).translate(-w * 0.3, h * 0.4, d / 2 + 4), 0xb0b4b8);
        break;
      }
      case 'hangar': {
        if (this.airbaseArt?.hangar(b,add)) {
          // Preserve M17 colour jitter for every subsequent building:
          // three shell pieces and 29 pieces on each original end wall.
          for (let i = 0; i < 3 + 2 * 29; i++) r.next();
          break;
        }
        // half cylinder with its axis along local z, arched over local x
        const vault = new THREE.CylinderGeometry(w / 2, w / 2, d, 20, 1, false, -Math.PI / 2, Math.PI);
        vault.rotateX(-Math.PI / 2);
        vault.scale(1, h / (w / 2), 1);
        add(b, 'metal', vault, 0x8a9096);
        add(b, 'industrial', box(w * 0.9, h * 0.75, 0.6, 10, 8).translate(0, h * 0.375, -d / 2 + 0.3), 0x5a6068);
        add(b, 'plain', box(w + 0.6, 1, d + 0.6).translate(0, 0.5, 0), 0x6a6a6a);
        hangarFront(b,(k,g,c)=>add(b,k,g,c,.012));
        break;
      }
      case 'control': {
        add(b, 'plain', box(w * 0.55, h * 0.8, d * 0.55, 4, 4).translate(0, h * 0.4, 0), b.color);
        add(b, 'plain', box(w * 1.3, 1, d * 1.3).translate(0, h * 0.8 + 0.5, 0), 0x6a6a6a);
        add(b, 'glass', cyl(w * 0.62, w * 0.55, h * 0.14, 8).translate(0, h * 0.8 + 1 + h * 0.07, 0), 0x36506a);
        add(b, 'plain', cyl(w * 0.7, w * 0.7, 0.8, 8).translate(0, h * 0.94 + 1.4, 0), 0xdedede);
        add(b, 'metal', cyl(0.12, 0.12, 6, 5).translate(0, h + 4, 0), 0xc0c0c0);
        add(b, 'plain', box(w * 2, 5, d * 1.3, 6, 4).translate(w * 1.2, 2.5, 0), b.color);
        break;
      }
      case 'tank': {
        add(b, 'metal', cyl(w / 2, w / 2, h, 24).translate(0, h / 2, 0), b.color);
        const dome = new THREE.SphereGeometry(w / 2, 24, 6, 0, Math.PI * 2, 0, Math.PI / 2); dome.scale(1, 0.22, 1);
        add(b, 'metal', dome.translate(0, h, 0), b.color);
        // concrete ring footing, weld seams between shell courses, a spiral stair with handrail and a roof railing
        const R = w / 2;
        add(b, 'plain', cyl(R + 0.5, R + 0.6, 0.45, 24).translate(0, 0.22, 0), 0x8a8780);
        for (let y = 2.4; y < h - 0.5; y += 2.4) add(b, 'metal', cyl(R + 0.03, R + 0.03, 0.09, 24, true).translate(0, y, 0), 0x8f8f8a);
        const turn = Math.min(Math.PI * 1.1, h * 0.11), a0 = Math.PI * 0.55, steps = Math.max(8, Math.round(h / 0.32));
        for (let i = 0; i < steps; i++) {
          const t = (i + 0.5) / steps, a = a0 + turn * t, y = t * h, rr = R + 0.5;
          add(b, 'metal', box(0.85, 0.05, 0.32).rotateY(-a).translate(Math.cos(a) * rr, y, Math.sin(a) * rr), 0x5d6064);
          if (i % 3 === 0) add(b, 'metal', box(0.04, 1.0, 0.04).translate(Math.cos(a) * (R + 0.95), y + 0.5, Math.sin(a) * (R + 0.95)), 0xc8a030);
        }
        for (let i = 0; i < 24; i++) {                                    // handrail: short chords following the stair
          const ta = (i / 24), tb = ((i + 1) / 24), aa = a0 + turn * ta, ab = a0 + turn * tb, r2 = R + 0.95;
          const p = new THREE.Vector3(Math.cos(aa) * r2, ta * h + 1, Math.sin(aa) * r2), q = new THREE.Vector3(Math.cos(ab) * r2, tb * h + 1, Math.sin(ab) * r2);
          const len = p.distanceTo(q), rail = cyl(0.03, 0.03, len, 4);
          rail.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(p).normalize()));
          add(b, 'metal', rail.translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2), 0xc8a030);
        }
        add(b, 'metal', cyl(R - 0.15, R - 0.15, 0.05, 24, true).translate(0, h + 1.05, 0), 0xc8a030);   // roof railing
        for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; add(b, 'metal', box(0.05, 1.05, 0.05).translate(Math.cos(a) * (R - 0.15), h + 0.52, Math.sin(a) * (R - 0.15)), 0xc8a030); }
        add(b, 'metal', cyl(0.25, 0.25, 3, 8).rotateX(Math.PI / 2).translate(-R * 0.4, 0.75, R + 1.3), 0x6a6e72);  // outlet pipe
        add(b, 'metal', cyl(0.4, 0.4, 0.5, 10).translate(-R * 0.4, 0.75, R + 2.6), 0xb03a2a);                    // valve
        break;
      }
      case 'container': {
        add(b, 'container', box(w, h, d, 2.5, 2.6).translate(0, h / 2, 0), b.color, 0.15);
        containerDoors(b,(k,g,c)=>add(b,k,g,c,.012));
        break;
      }
      case 'crane': {
        craneFinish(b,(k,g,c)=>add(b,k,g,c,.016),Math.abs(Math.round(b.x/115+b.z/58))%4);
        break;
      }
      case 'bunker': {
        add(b, 'plain', box(w, h, d, 4, 4).translate(0, h / 2, 0), 0x8a8a84);
        add(b, 'plain', box(w * 0.8, 0.4, 0.4).translate(0, h * 0.6, d / 2 + 0.1), 0x2a2a2a);
        break;
      }
      case 'church': {
        add(b, 'plain', box(w, h * 0.55, d, 5, 5).translate(0, h * 0.275, 0), b.color);
        add(b, 'tile', gable(w, d, w * 0.5, 0.5).translate(0, h * 0.55, 0), 0x5a4a44);
        add(b, 'plain', box(w * 0.4, h * 0.95, w * 0.4, 4, 4).translate(0, h * 0.475, d / 2 - w * 0.2), b.color);
        add(b, 'roof', new THREE.ConeGeometry(w * 0.32, h * 0.5, 8).translate(0, h * 0.95 + h * 0.25, d / 2 - w * 0.2), 0x3f5a56);
        break;
      }
      case 'dome': {
        add(b, 'plain', cyl(w / 2, w / 2, h * 0.5, 20).translate(0, h * 0.25, 0), b.color);
        add(b, 'plain', new THREE.SphereGeometry(w / 2, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, h * 0.5, 0), 0xe8e0c8);
        add(b, 'plain', cyl(0.8, 1.1, h * 1.4, 10).translate(w * 0.7, h * 0.7, 0), b.color);
        add(b, 'plain', new THREE.ConeGeometry(1.1, 3, 10).translate(w * 0.7, h * 1.4 + 1.5, 0), 0x6a8a9a);
        break;
      }
      case 'lighthouse': case 'chimney': {
        const bands = 6;
        for (let i = 0; i < bands; i++) {
          const y0 = (i / bands) * h, r0 = w / 2 * (1 - (i / bands) * 0.4), r1 = w / 2 * (1 - ((i + 1) / bands) * 0.4);
          add(b, 'plain', cyl(r1, r0, h / bands, 16).translate(0, y0 + h / bands / 2, 0), i % 2 ? 0xd8d8d8 : 0xb03030, 0);
        }
        if (b.type === 'lighthouse') add(b, 'glass', cyl(w * 0.25, w * 0.25, 3, 10).translate(0, h + 1.5, 0), 0xffe6a0);
        break;
      }
      case 'temple': {
        const tiers = 3;
        for (let i = 0; i < tiers; i++) {
          const s = 1 - i * 0.25, th = h / (tiers + 1);
          add(b, 'plain', box(w * 0.7 * s, th, d * 0.7 * s, 4, 4).translate(0, i * th + th / 2 + 1, 0), 0xa83a2a);
          const roof = new THREE.ConeGeometry(Math.max(w, d) * 0.62 * s, th * 0.6, 4, 1); roof.rotateY(Math.PI / 4);
          add(b, 'roof', roof.translate(0, i * th + th + 1 + th * 0.3, 0), 0x3a3a3a);
        }
        add(b, 'plain', box(w, 1, d).translate(0, 0.5, 0), 0x9a9a90);
        break;
      }
      default:
        add(b, 'plain', box(w, h, d).translate(0, h / 2, 0), b.color);
    }
  }

  // ----------------------------------------------------------------------------- vegetation
  private buildVegetation() {
    const density = this.gfx.treeDensity;
    const r = new RNG(this.w.def.seed + 23);
    const leafMat = this.mat(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide })) as THREE.MeshStandardMaterial;
    const time = this.time;
    const firRime = this.w.def.id === 'alpine' ? alpineFirRime : '';
    if (firRime) leafMat.customProgramCacheKey = () => 'grove/alpine-fir-rime';
    leafMat.onBeforeCompile = (sh) => {
      sh.uniforms.time = time;
      sh.vertexShader = 'uniform float time;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
        float ph = instanceMatrix[3].x * 0.07 + instanceMatrix[3].z * 0.05;
        #ifdef USE_COLOR
          // Nearby trees share watershed tint, but each has a distinct value.
          float grove = sin(dot(instanceMatrix[3].xz, vec2(.017, .011)));
          float localShade = fract(dot(instanceMatrix[3].xz, vec2(.37, .71))) - .5;
          vColor.rgb *= vec3(1.0+.17*grove, 1.0+.055*grove, 1.0-.09*grove) * (1.0 + .34*localShade);
          ${firRime}
        #endif
        float sway = max(0.0, position.y - 1.5) * 0.018;
        transformed.x += sin(time * 1.3 + ph) * sway;
        transformed.z += cos(time * 1.1 + ph * 1.3) * sway;
        #endif`);
    };
    const twigMat = leafMat.clone();
    twigMat.map = sprigAtlas(); twigMat.alphaTest = .31;
    // Keep the 1024px cutout and its mip chain on low-detail touch screens.
    // This linear atlas can use RGBA4 without converting any colour textures.
    if (this.gfx.effects === 'low' && typeof matchMedia === 'function' &&
        matchMedia('(pointer: coarse) and (hover: none)').matches && !matchMedia('(any-pointer: fine)').matches) {
      twigMat.map.type = THREE.UnsignedShort4444Type;
      twigMat.map.anisotropy = 2;
    }
    // Same texture serves relief; no second texture allocation. Restrict the
    // extra taps to nearby trees and graphics profiles with surface normals.
    if(this.gfx.detailNormals){ twigMat.bumpMap=twigMat.map; twigMat.bumpScale=.18; }
    twigMat.onBeforeCompile = leafMat.onBeforeCompile;
    if (firRime) twigMat.customProgramCacheKey = leafMat.customProgramCacheKey;
    this.mat(twigMat);
    this.treeMats.push(leafMat, twigMat);
    this.forest?.roots?.fade(leafMat);
    const palette = this.w.def.palette.forest;
    const proto = saplings('mid', palette), lows = saplings('far', palette);
    this.treeClose = saplings('close', palette).map(geo => {
      const limit = this.gfx.effects === 'low' ? 12 : this.gfx.effects === 'medium' ? 22 : 42;
      const im = Object.assign(new THREE.InstancedMesh(geo, twigMat, limit), { distances: [] as number[], cutoff: 0 });
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      im.name = geo.name; im.count = 0; im.visible = false;
      im.castShadow = this.gfx.shadows >= 2048; im.receiveShadow = true;
      this.group.add(im);
      return im;
    });
    const rockGeo = this.w.def.id==='desert' ? sandstoneRock(this.w.def.palette.rock) : (() => { const g = new THREE.IcosahedronGeometry(1, 1); const p = g.attributes.position; const rr = new RNG(9); for (let i = 0; i < p.count; i++) { const f = 0.75 + rr.next() * 0.4; p.setXYZ(i, p.getX(i) * f, p.getY(i) * f * 0.7, p.getZ(i) * f); } g.computeVertexNormals(); return colorize(g, this.w.def.palette.rock, 0); })();
    const rockMat = this.mat(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
    // bucket instances by tile and type
    const per = new Map<string, THREE.Matrix4[]>();
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), e = new THREE.Euler();
    const T = this.w.def.id === 'alpine' ? alpineTrees(this.w, !!this.forest || this.gfx.effects === 'low') : this.w.trees;
    for (let i = 0; i < T.length; i += 6) {
      if (r.next() > density) continue;
      const x = T[i], y = T[i + 1], z = T[i + 2], sc = T[i + 3], type = T[i + 4], rot = T[i + 5];
      const lean = type === 5 ? .018 : .042;
      e.set((r.next() - .5) * lean, rot, (r.next() - .5) * lean); q.setFromEuler(e);
      // Vary aspect ratios without expanding the horizontal map footprint.
      const v = .5 + .5*Math.sin(x*.015 + z*.033 + rot*1.6);
      s.set(sc*(.84+.16*v), sc*(1.10-.19*v), sc*(.91+.09*Math.cos(rot*2)));
      if (this.forest && !this.forest.clear(x, z, type === 3 ? 2 : 5)) continue;
      p.set(x, y - 0.16, z);
      const key = tileOf(x, z) + '|' + type;
      let a = per.get(key); if (!a) per.set(key, (a = []));
      a.push(m.compose(p, q, s).clone());
    }
    this.city?.addTrees(per,tileOf);
    // Each tile and type keeps every tree's matrix once; update() sorts the trees of a bucket into the detailed set
    // (only the ones close enough to show their detail), a detailed shadow-casting set (those inside the sun's shadow
    // box) and the cheap far set, tree by tree rather than tile by tile.
    const shadows = this.gfx.shadows >= 2048;
    const farSets = new Map<string, { geo: THREE.BufferGeometry; kids: TreeBucket[] }>();
    for (const [key, list] of per) {
      const [, type] = key.split('|').map(Number);
      const n = list.length, mats = new Float32Array(n * 16), pos = new Float32Array(n * 3);
      const lo3 = [Infinity, Infinity, Infinity], hi3 = [-Infinity, -Infinity, -Infinity];
      list.forEach((mm, k) => {
        mm.toArray(mats, k * 16);
        for (let j = 0; j < 3; j++) { const v = mm.elements[12 + j]; pos[k * 3 + j] = v; lo3[j] = Math.min(lo3[j], v); hi3[j] = Math.max(hi3[j], v); }
      });
      const mk = (geo: THREE.BufferGeometry, cast: boolean, receive: boolean) => {
        const im = new THREE.InstancedMesh(geo, leafMat, n);
        im.instanceMatrix.array.set(mats); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        im.computeBoundingSphere(); // over every tree of the bucket, so it stays valid whatever subset is drawn
        im.castShadow = cast; im.receiveShadow = receive; im.count = 0; im.visible = false;
        this.group.add(im);
        return im;
      };
      const g = proto[type] ?? proto[1];
      // the cheap far trees of 2 x 2 tiles share one mesh per type: far away a tile holds only a few dozen of them,
      // and one draw call per 1 km tile was most of the vegetation's calls from the air
      const [tile] = key.split('|').map(Number);
      const fk = `${Math.floor((tile % NT) / 2)},${Math.floor(Math.floor(tile / NT) / 2)}|${type}`;
      let far = farSets.get(fk);
      if (!far) farSets.set(fk, (far = { geo: lows[type] ?? lows[1], kids: [] }));
      const b = { n, mats, pos, x0: lo3[0], x1: hi3[0], y0: lo3[1], y1: hi3[1], z0: lo3[2], z1: hi3[2],
        close: this.treeClose[type] ?? this.treeClose[1], hi: mk(g, false, true), cast: shadows ? mk(g, true, true) : null, far: null as unknown as TreeFar, loIdx: new Int32Array(n), nLo: 0, mode: -1 };
      far.kids.push(b);
      this.treeBuckets.push(b);
    }
    for (const { geo, kids } of farSets.values()) {
      const total = kids.reduce((a, k) => a + k.n, 0);
      const im = new THREE.InstancedMesh(geo, leafMat, total);
      let o = 0;
      for (const k of kids) { im.instanceMatrix.array.set(k.mats, o * 16); o += k.n; }
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      im.computeBoundingSphere(); // over every tree of the group, so it stays valid whatever subset is drawn
      im.receiveShadow = false; im.count = 0; im.visible = false;
      this.group.add(im);
      const f: TreeFar = { mesh: im, kids, dirty: true };
      for (const k of kids) k.far = f;
      this.treeFar.push(f);
      this.forest?.roots?.register(im);
    }
    // rocks
    const R = this.w.rocks, rper = new Map<number, THREE.Matrix4[]>();
    for (let i = 0; i < R.length; i += 5) {
      const x = R[i], y = R[i + 1], z = R[i + 2], sc = R[i + 3], rot = R[i + 4];
      // drawn footprint matches the collision cylinder (rockRadius); small, non-solid rocks sit sunk in the ground
      const solid = sc >= ROCK_SOLID;
      e.set(r.next() * (solid ? 0.25 : 0.4), rot, r.next() * (solid ? 0.25 : 0.4)); q.setFromEuler(e); s.set(sc * r.range(0.9, 1.05), sc * (solid ? 1 : 0.8), sc * r.range(0.9, 1.05)); p.set(x, y + sc * (solid ? 0.12 : -0.3), z);
      const t = tileOf(x, z); let a = rper.get(t); if (!a) rper.set(t, (a = []));
      a.push(m.compose(p, q, s).clone());
    }
    for (const [t, mats] of rper) {
      const im = new THREE.InstancedMesh(rockGeo, rockMat, mats.length);
      mats.forEach((mm, k) => im.setMatrixAt(k, mm));
      im.castShadow = this.gfx.shadows > 0; im.receiveShadow = true; im.computeBoundingSphere();
      this.tiles.push({ obj: im, cx: (t % NT + 0.5) * TILE - half, cz: (Math.floor(t / NT) + 0.5) * TILE - half });
      this.group.add(im);
    }
    if (this.w.def.id === 'alpine') registerAlpineContacts(this, rockMat, () => { this.treeSort.x = NaN; });
  }

  // ----------------------------------------------------------------------------- roads
  private buildRoads() {
    const finish = roadFinish(this.w, this.gfx);
    const joins = renderRoadJoins(this.w);
    const light = new RoadBedLight(this.w.heights);
    if (this.w.def.id==='metro') this.junctions ??= junctionTexture(this.w);
    const per = new Map<string, THREE.BufferGeometry[]>();
    for (const rd of this.w.roads) {
      if (rd.pts.length < 2) continue;
      const rib = roadRibbon(this.w, rd, joins.get(rd));
      const ig = new THREE.BufferGeometry();
      ig.setAttribute('position', new THREE.Float32BufferAttribute(rib.pos, 3));
      ig.setAttribute('uv', new THREE.Float32BufferAttribute(rib.uv, 2));
      // Adjacent ribbons used to paint white/yellow triangles across
      // one another. Fade road markings only where two surfaces meet;
      // use a single asphalt tone there regardless of draw order. One
      // normalized byte per vertex; no new road mesh or texture fetch.
      const paint = new Uint8Array(rib.pos.length / 3);
      for (let j = 0; j < paint.length; j++) {
        const x = rib.pos[j * 3], z = rib.pos[j * 3 + 2];
        paint[j] = rd.deck || rd.kind === 'dirt' || !this.district.reserve.paved(x, z, 3.4, rd) ? 255 : 0;
      }
      finish?.measure(ig, rd.width);
      ig.setAttribute('keepStripe', new THREE.Uint8BufferAttribute(paint, 1, true));
      ig.setIndex(rib.idx); ig.computeVertexNormals();
      if(!rd.deck&&(rd.kind==='road'||rd.kind==='highway')){
        light.paint(ig.getAttribute('position') as THREE.BufferAttribute,
                    ig.getAttribute('normal') as THREE.BufferAttribute,rib.drape);
      }
      const g = ig.toNonIndexed(); ig.dispose();
      const [mx, mz] = rd.pts[Math.floor(rd.pts.length / 2)];
      const key = tileOf(mx, mz) + '|' + rd.kind;
      let a = per.get(key); if (!a) per.set(key, (a = []));
      a.push(g);
    }
    const mats: Record<string, THREE.Material> = {};
    for (const k of ['road', 'highway', 'dirt', 'street'] as const) {
      const m = new THREE.MeshStandardMaterial({ map: this.localMap(roadTexture(k, this.w.def.id==='desert' && this.gfx.effects!=='low', this.w.def.id==='alpine' && this.gfx.effects!=='low')), roughness: k === 'dirt' ? 1 : 0.88, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
      const city=k==='street'?this.junctions:undefined;
      m.customProgramCacheKey = () => city?'street/metro-crossing':'street/crossing';
      m.onBeforeCompile = (shader) => {
        shader.vertexShader = 'attribute float keepStripe; varying float streetPaint;\n' + shader.vertexShader.replace(
          '#include <begin_vertex>', '#include <begin_vertex>\nstreetPaint=keepStripe;');
        shader.fragmentShader = 'varying float streetPaint;\n' + shader.fragmentShader.replace(
          '#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb=mix(vec3(0.073,0.076,0.079), diffuseColor.rgb, smoothstep(0.47,0.86,streetPaint));' + (city ? junctionAsphalt : ''));
        if(city) {
          shader.uniforms.uMetroJunctions={value:city};
          shader.vertexShader = worldJunction + shader.vertexShader.replace('#include <begin_vertex>',
            '#include <begin_vertex>\nvJunctionXZ=transformed.xz;');
          shader.fragmentShader = worldJunction + junctionUniform + junctionLookup + shader.fragmentShader;
        }
      };
      // The terrain retains exactly the game's heightfield under each
      // ribbon. No moving vertices or texture fetches at chunk boundaries.
      finish?.dress(m, k);
      mats[k] = this.mat(m);
    }
    for (const [key, geos] of per) {
      const [tile, kind] = key.split('|');
      const merged = mergeGeometries(geos); geos.forEach((g) => g.dispose());
      if (!merged) continue;
      merged.computeBoundingSphere();
      const mesh = new THREE.Mesh(merged, mats[kind]);
      mesh.receiveShadow = true;
      const t = Number(tile);
      this.tiles.push({ obj: mesh, cx: (t % NT + 0.5) * TILE - half, cz: (Math.floor(t / NT) + 0.5) * TILE - half });
      this.group.add(mesh);
    }
  }

  // ----------------------------------------------------------------------------- airfields
  private entrances = new Map<number,{country:string,groups:THREE.Group[],local:boolean}>();
  setFieldAircraft(team:number,id:string,local=false) {
    const country=fieldNation(id),prev=this.entrances.get(team);
    // A remote spawn cannot overwrite a pilot's own choice. No team colour implies a country.
    if(prev&&!local)return;
    if(prev&&prev.country===country){prev.local=prev.local||local;return;}
    if(prev){prev.groups.forEach(disposeGate);this.entrances.delete(team);}
    if(!country)return;
    const groups:THREE.Group[]=[];
    for(const field of this.w.airfields){
      if(field.team!==team||carrierFor(field))continue;
      const group=buildGate(country);
      placeGate(group,field,this.w);
      groups.push(group);this.group.add(group);
    }
    if(groups.length)this.entrances.set(team,{country,groups,local});
  }
  resetEntrances(){
    for(const entry of this.entrances.values())entry.groups.forEach(disposeGate);
    this.entrances.clear();
  }
  private buildRunways() {
    const winter=this.w.def.id==='snow-strait';
    const mat = this.mat(new THREE.MeshStandardMaterial({ map: this.localMap(runwayTexture(winter, !winter&&this.gfx.effects!=='low', this.w.def.id==='alpine')), roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    const trim = Object.hasOwn(fieldTones, this.w.def.id);
    const lightMat = this.mat(new THREE.MeshBasicMaterial(trim ? { vertexColors: true } : { color: 0xfff2c0 }));
    const lightGeo = trim ? pavingLamp(this.gfx.effects === 'low', this.night) : new THREE.SphereGeometry(0.35, 6, 4);
    const glows: GlowSpec[] = [];
    if (this.airbaseArt) glows.push(...this.airbaseArt.lights);
    const apron:Bucket=new Map();
    for (const af of this.w.airfields) {
      // The vessel already owns its deck paint and edge lamps.
      if(carrierFor(af))continue;
      if (this.airbaseArt) this.group.add(this.airbaseArt.apron(af));
      else apronPaint(af,this.w,(g,c)=>{
        const k=tileOf(af.x,af.z)+'|paint';
        const a=apron.get(k)??[];if(!apron.has(k))apron.set(k,a);a.push(colorize(g,c));
      });
      const fx = Math.sin(af.heading), fz = Math.cos(af.heading), rx = Math.cos(af.heading), rz = -Math.sin(af.heading);
      const L = af.length / 2, W = af.width / 2, y = af.y + 0.12;
      const g = new THREE.BufferGeometry();
      const c = (a: number, b: number) => [af.x + fx * a + rx * b, y, af.z + fz * a + rz * b];
      g.setAttribute('position', new THREE.Float32BufferAttribute([...c(-L, -W), ...c(-L, W), ...c(L, -W), ...c(L, W)], 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute([1, 0, 0, 0, 1, 1, 0, 1], 2));
      g.setIndex([0, 2, 1, 1, 2, 3]); g.computeVertexNormals();
      if (g.attributes.normal.getY(0) < 0) g.setIndex([0, 1, 2, 1, 3, 2]), g.computeVertexNormals();
      const mesh = new THREE.Mesh(g, mat); mesh.receiveShadow = true;
      this.group.add(mesh);
      // edge lights
      const n = Math.floor(af.length / 60) * 2;
      const im = new THREE.InstancedMesh(lightGeo, lightMat, n);
      const m = new THREE.Matrix4();
      for (let i = 0; i < n / 2; i++) for (const side of [-1, 1]) {
        const a = -L + (i / (n / 2 - 1)) * 2 * L;
        const [x, yy, z] = c(a, side * (W + 1.5));
        m.makeTranslation(x, yy + 0.3, z); im.setMatrixAt(i * 2 + (side > 0 ? 1 : 0), m);
        if (this.night) glows.push({ x, y: yy + 0.35, z, size: 2.2, color: 0xffe2a0, intensity: 1.2 });
      }
      this.group.add(im);
      // windsock pole + sock
      const pole = new THREE.Mesh(cyl(0.12, 0.12, 8, 6), this.mat(new THREE.MeshStandardMaterial({ color: 0xdddddd })));
      const [px, , pz] = c(-L * 0.7, -W - 40);
      pole.position.set(px, af.y + 4, pz); this.group.add(pole);
      const sock = new THREE.Mesh(cyl(0.7, 0.3, 3.5, 8, true).rotateZ(Math.PI / 2), this.mat(new THREE.MeshStandardMaterial({ color: 0xff6a20, side: THREE.DoubleSide })));
      sock.position.set(px + 1.8, af.y + 7.6, pz); this.group.add(sock);
    }
    if(apron.size)this.addTiled(apron,{paint:this.mat(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95,polygonOffset:true,polygonOffsetFactor:-5,polygonOffsetUnits:-4}))},false);
    if (glows.length) this.addGlows(glows);
  }

  private addGlows(list: GlowSpec[]) {
    const pts = glowPoints(list);
    this.mat(pts.material as THREE.Material);
    this.group.add(pts);
  }

  // ----------------------------------------------------------------------------- bridges & tunnels
  private buildBridges() {
    const concrete = this.mat(new THREE.MeshStandardMaterial({ color: 0xa8a49a, roughness: 0.85 }));
    const steel = this.mat(new THREE.MeshStandardMaterial({ color: 0xb04a32, roughness: 0.5, metalness: 0.6 }));
    let tidal:THREE.Material|undefined, edgeMat:THREE.Material|undefined;
    for (const b of this.w.bridges) {
      const L = Math.hypot(b.x2 - b.x1, b.z2 - b.z1), ang = Math.atan2(b.x2 - b.x1, b.z2 - b.z1);
      const grp = new THREE.Group();
      const y = (b.y1 + b.y2) / 2, slope = (b.y2 - b.y1) / L;
      // the group is pitched to the deck gradient, so children use heights relative to the deck
      grp.position.set((b.x1 + b.x2) / 2, y, (b.z1 + b.z2) / 2); grp.rotation.set(-Math.atan(slope), ang, 0, 'YXZ');
      const span=Math.hypot(L,b.y2-b.y1);
      grp.name='Causeway · deck';
      const deck = new THREE.Mesh(box(b.width + 2, 1.6, span, 8, 8), concrete); deck.position.y = -0.75; deck.castShadow = deck.receiveShadow = true; grp.add(deck);
      for (const s of [-1, 1]) {
        const port=this.w.def.id==='metro';
        if(port)edgeMat??=this.mat(new THREE.MeshStandardMaterial({vertexColors:true,metalness:.18,roughness:.76}));
        const rail=new THREE.Mesh(port?metroBridgeEdge(span,s):box(.35,1.1,span),port?edgeMat!:steel);
        if(port)metroEdgeLOD(rail,span);
        rail.name='Causeway · roadside barrier';rail.position.set(s*(b.width/2+.6),port?0:.55,0);
        grp.add(rail);
      }
      const mainland=metroRampRail(this.w,b);
      if(mainland&&edgeMat){
        const shoulder=new THREE.Mesh(mainland,edgeMat);
        shoulder.name=METRO_RAMP_RAIL; shoulder.receiveShadow=true;
        this.group.add(shoulder);
      }
      // The deck pitches; its piers do not. Their bases meet the ground
      // or the seabed, and the end abutments are seated in the approach.
      const legs=new THREE.Group();legs.position.copy(grp.position);legs.rotation.y=ang;
      legs.name='Causeway · foundations';
      const nP=Math.max(2,Math.ceil(L/64));
      for(let i=0;i<=nP;i++){
        const end=i===0||i===nP;
        const lz=end?(i===0?-1:1)*(L/2-1.6):L*(i/nP-.5);
        const wx=grp.position.x+Math.sin(ang)*lz,wz=grp.position.z+Math.cos(ang)*lz;
        const floor=this.w.heightAt(wx,wz),top=y+lz*slope-1.35;
        if(!end&&top<floor-.45)continue;
        const bottom=Math.min(top-1.3,floor-2);
        const center=(bottom+top)/2;
        const footing=box(b.width*(end?1.1:.70),top-bottom,end?4:3.5,6,6);
        const wet=this.w.def.id==='metro' && !end && floor<-.5 && top>3;
        if(wet){
          tidal??=this.mat(new THREE.MeshStandardMaterial({map:this.localMap(causewayFinish()),roughness:.85}));
          // Retain the original support mesh, foundations and shadows.
          causewayFinishUV(footing,center,i);
        }
        const pier=new THREE.Mesh(footing,wet?tidal!:concrete);
        pier.position.set(0,center-y,lz);pier.castShadow=true;legs.add(pier);
        pier.userData.support={top,bottom,floor,wx,wz,end};
      }
      this.group.add(legs);
      // cable-stayed towers on long spans
      if (L > 400) {
        const cables: number[] = [];
        for (const tz of [-L * 0.22, L * 0.22]) {
          for (const s of [-1, 1]) { const tw = new THREE.Mesh(box(2, 70, 3), concrete); tw.position.set(s * (b.width / 2 + 1.5), 35, tz); tw.castShadow = true; grp.add(tw); }
          const cross = new THREE.Mesh(box(b.width + 5, 3, 3), concrete); cross.position.set(0, 60, tz); grp.add(cross);
          for (const s of [-1, 1]) for (let k = 1; k <= 8; k++) for (const dir of [-1, 1]) {
            cables.push(s * (b.width / 2 + 1.5), 64 - k * 2.5, tz, s * (b.width / 2 + 0.6), 1, tz + dir * k * Math.min(22,L*.25/8));
          }
        }
        const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(cables, 3));
        grp.add(new THREE.LineSegments(cg, this.mat(new THREE.LineBasicMaterial({ color: 0xdedede }))));
      } else {
        // truss arches
        for (const s of [-1, 1]) {
          const pts: THREE.Vector3[] = [];
          for (let i = 0; i <= 24; i++) { const t = i / 24; pts.push(new THREE.Vector3(s * (b.width / 2 + 0.6), Math.sin(t * Math.PI) * Math.min(28, L * 0.12), -L / 2 + t * L)); }
          const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.6, 6), steel); tube.castShadow = true; grp.add(tube);
        }
      }
      grp.updateMatrixWorld(true);
      this.group.add(grp);
    }
  }

  private buildTunnels() {
    const concrete = this.mat(new THREE.MeshStandardMaterial({ color: 0x9a968c, roughness: 0.9 }));
    const inner = this.mat(new THREE.MeshStandardMaterial({ color: 0x3a3a3c, roughness: 1, side: THREE.BackSide }));
    for (const t of this.w.tunnels) {
      const L = Math.hypot(t.x2 - t.x1, t.z2 - t.z1), ang = Math.atan2(t.x2 - t.x1, t.z2 - t.z1);
      const grp = new THREE.Group();
      grp.position.set((t.x1 + t.x2) / 2, t.y1, (t.z1 + t.z2) / 2); grp.rotation.y = ang;
      // interior tube (half cylinder + walls), rendered from inside
      const tm = new THREE.Mesh(new THREE.CylinderGeometry(t.width / 2 + 0.5, t.width / 2 + 0.5, L + 4, 16, 1, true), inner);
      tm.rotation.x = Math.PI / 2; tm.position.y = 2; tm.scale.set(1, 1, 0.8);
      grp.add(tm);
      // lights along the ceiling
      const lights = new THREE.InstancedMesh(new THREE.BoxGeometry(0.4, 0.2, 2), this.mat(new THREE.MeshBasicMaterial({ color: 0xffe2a0 })), Math.floor(L / 20));
      const m = new THREE.Matrix4();
      for (let i = 0; i < lights.count; i++) { m.makeTranslation(0, t.width * 0.5 + 1.3, -L / 2 + 10 + i * 20); lights.setMatrixAt(i, m); }
      grp.add(lights);
      // portals: concrete facade with an arched opening
      for (const end of [-1, 1]) {
        const shape = new THREE.Shape();
        const fw = t.width + 10, fh = t.width + 10;
        shape.moveTo(-fw / 2, -1); shape.lineTo(fw / 2, -1); shape.lineTo(fw / 2, fh); shape.lineTo(-fw / 2, fh); shape.lineTo(-fw / 2, -1);
        const hole = new THREE.Path();
        const hw = t.width / 2 + 0.5;
        hole.moveTo(-hw, 0); hole.lineTo(-hw, 2); hole.absarc(0, 2, hw, Math.PI, 0, true); hole.lineTo(hw, 0); hole.lineTo(-hw, 0);
        shape.holes.push(hole);
        const pg = new THREE.ExtrudeGeometry(shape, { depth: 2, bevelEnabled: false });
        const pm = new THREE.Mesh(pg, concrete);
        pm.position.set(0, 0, end * (L / 2 + 2) - (end > 0 ? 0 : 2));
        pm.castShadow = true;
        grp.add(pm);
      }
      this.group.add(grp);
    }
  }

  private buildPiers() {
    const wharf = isPacificWharf(this.w) ? this.localMap(pacificDeck(this.gfx.effects !== 'low')) : undefined;
    const mat = this.mat(new THREE.MeshStandardMaterial({ color: wharf ? 0xffffff : 0x8e8c86, map:wharf || null, roughness: 0.9 }));
    if (wharf && this.gfx.effects!=='low') pierFinish(mat);
    const bol = this.mat(new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.6, metalness: 0.5 }));
    const dressing:Bucket=new Map();
    for (const [i,p] of this.w.piers.entries()) {
      pierDressing(p,i,(g,c)=>{
        const k=tileOf(p.x,p.z)+'|dock';
        const a=dressing.get(k)??[];if(!dressing.has(k))dressing.set(k,a);a.push(colorize(g,c));
      });
      const depth = p.y + 14;
      const deck = box(p.w, depth, p.d, 6, 6);
      if (wharf) pacificDeckUV(deck,p,i);
      const m = new THREE.Mesh(deck, mat);
      m.position.set(p.x, p.y - depth / 2, p.z); m.rotation.y = p.rot; m.receiveShadow = m.castShadow = true;
      this.group.add(m);
      const n = Math.floor(p.d / 25);
      const im = new THREE.InstancedMesh(pierBollard(), bol, n * 2);
      const mm = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, p.rot, 0));
      for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
        const lx = s * (p.w / 2 - 1), lz = -p.d / 2 + (i + 0.5) * (p.d / n);
        const v = new THREE.Vector3(lx, 0, lz).applyQuaternion(q);
        mm.makeRotationFromQuaternion(q).setPosition(p.x + v.x, p.y + 0.45, p.z + v.z); im.setMatrixAt(i * 2 + (s > 0 ? 1 : 0), mm);
      }
      this.group.add(im);
    }
    if(wharf&&this.gfx.effects!=='low'){
      const accessMaterial=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.76,metalness:.07});
      this.mat(accessMaterial);
      this.pacificAccess=new PacificAccess(this.w,accessMaterial);
      this.group.add(this.pacificAccess.mesh);
    }
    if(dressing.size)this.addTiled(dressing,{dock:this.mat(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.91,metalness:.12}))},false);
  }

  // ----------------------------------------------------------------------------- street details
  private buildStreetDetail() {
    // Parked, moving vehicles and pedestrians share a reserved-space plan
    // with the lamps. Keep the original lamp material and night lights.
    const lampPos=this.district.traffic.routes.lamps.map(p=>new THREE.Matrix4().makeRotationY(p.heading).setPosition(p.x,p.y,p.z));
    if (lampPos.length) {
      const lg = mergeGeometries([prep(colorize(cyl(0.08, 0.12, 7, 6).translate(0, 3.5, 0), 0x404448)), prep(colorize(box(0.2, 0.15, 1.6).translate(0, 7, 0.7), 0x404448)), prep(colorize(box(0.35, 0.12, 0.5).translate(0, 6.9, 1.4), 0xfff0c0)),
        ...(this.city?.lampTrim((g,c)=>prep(colorize(g,c)))??[])])!;
      const im = new THREE.InstancedMesh(lg, this.mat(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.6 })), lampPos.length);
      lampPos.forEach((mm, i) => im.setMatrixAt(i, mm)); im.computeBoundingSphere();
      this.group.add(im);
      if (this.night) {
        // each lamp glows and lights a pool of road and pavement beneath it
        const lens = new THREE.Vector3(), glows: GlowSpec[] = [], pool = new THREE.Matrix4();
        const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), this.mat(new THREE.MeshBasicMaterial({ map: this.localMap(poolTexture()), color: 0xffc88a, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 })), lampPos.length);
        lampPos.forEach((mm, i) => {
          lens.set(0, 6.8, 1.4).applyMatrix4(mm);
          glows.push({ x: lens.x, y: lens.y, z: lens.z, size: 3, color: 0xffd9a0, intensity: 1.3 });
          pool.makeScale(20, 1, 20).setPosition(lens.x, this.w.heightAt(lens.x, lens.z) + 0.25, lens.z);
          pools.setMatrixAt(i, pool);
        });
        lightStreets(this.w.def.id, pools.material as THREE.MeshBasicMaterial, glows);
        pools.computeBoundingSphere(); pools.renderOrder = 3;
        this.group.add(pools);
        this.addGlows(glows);
      }
    }
  }

  // ----------------------------------------------------------------------------- objectives
  private buildMarkers() {
    for (const c of this.w.captures) {
      const y = c.kind === 'sea' ? 0.3 : Math.max(0.3, this.w.heightAt(c.x, c.z));
      const ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide, fog: true });
      const ring = new THREE.Mesh(new THREE.RingGeometry(c.r - Math.max(3, c.r * 0.012), c.r, c.r >= 500 ? 192 : 96), ringMat);
      ring.rotation.x = -Math.PI / 2; ring.position.set(c.x, y + 0.6, c.z);
      // follow the terrain using a vertical wall of light instead of a flat decal
      // wide air-capture zones get a taller wall, so the ring still shows where hills rise or fall across it
      const tall = c.r >= 500 ? 260 : 40;
      const beamGeo = new THREE.CylinderGeometry(c.r, c.r, tall, c.r >= 500 ? 192 : 96, 1, true);
      const alpha = new Float32Array(beamGeo.attributes.position.count);
      for (let i = 0; i < alpha.length; i++) alpha[i] = beamGeo.attributes.position.getY(i) < 0 ? 0.35 : 0;
      beamGeo.setAttribute('alpha', new THREE.BufferAttribute(alpha, 1));
      const beamMat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        uniforms: { color: { value: new THREE.Color(0xffffff) }, seaWall: { value: c.kind === 'sea' } },
        vertexShader: `
          attribute float alpha;
          uniform bool seaWall;
          varying float vA;
          void main() {
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            vA = alpha;
            if (seaWall) {
              // A distant additive wall reads as a bright rectangle against the sky.
              // Each end of the open cylinder is half its height from the origin.
              float span = abs(position.y) * projectionMatrix[1][1] / max(gl_Position.w, 1.0);
              vA *= smoothstep(0.06, 0.12, span);
            }
          }`,
        fragmentShader: 'uniform vec3 color; varying float vA; void main(){ gl_FragColor = vec4(color * vA, vA); }',
      });
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.set(c.x, y + 18 + (tall - 40) * 0.3, c.z);
      beam.layers.set(2);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(6, 4), new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide }));
      const pole = new THREE.Mesh(cyl(0.15, 0.2, 16, 6), this.mat(new THREE.MeshStandardMaterial({ color: 0xcccccc, metalness: 0.7, roughness: 0.3 })));
      pole.position.set(c.x, y + 8, c.z); flag.position.set(c.x + 3, y + 14, c.z);
      const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTexture(c.id, '#ffffff'), depthTest: false, transparent: true, sizeAttenuation: false }));
      label.scale.set(0.05, 0.05, 1); label.position.set(c.x, y + 30, c.z); label.renderOrder = 10;
      this.group.add(ring, beam, flag, pole, label);
      this.capMarkers.set(c.id, { ring, flag, label, beam, pole });
    }
    // service areas
    for (const s of this.w.service) {
      const y = s.kind === 'naval' ? 0.4 : Math.max(0.4, this.w.heightAt(s.x, s.z));
      const m = new THREE.Mesh(new THREE.RingGeometry(s.r - 1.5, s.r, 64), new THREE.MeshBasicMaterial({ color: s.team === 0 ? 0x4aa0ff : 0xff5a4a, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide }));
      this.mat(m.material);
      m.rotation.x = -Math.PI / 2; m.position.set(s.x, y + 0.5, s.z);
      this.group.add(m);
    }
  }

  /** Show only the markers of the zones in play (none in Team Deathmatch; no sea point in an air or ground battle). */
  showCaptures(inPlay: { id: string }[]) {
    for (const [id, mk] of this.capMarkers) {
      const on = inPlay.some((c) => c.id === id);
      if (mk.ring.visible !== on) for (const o of [mk.ring, mk.flag, mk.label, mk.beam, mk.pole]) o.visible = on;
    }
  }

  setCapture(id: string, owner: number, myTeam: number, contested: boolean, active: boolean, t: number) {
    const mk = this.capMarkers.get(id);
    if (!mk) return;
    const col = owner < 0 ? 0xf0f0f0 : owner === myTeam ? 0x4aa0ff : 0xff5040;
    (mk.ring.material as THREE.MeshBasicMaterial).color.setHex(col);
    (mk.flag.material as THREE.MeshStandardMaterial).color.setHex(col);
    (mk.label.material as THREE.SpriteMaterial).color.setHex(col);
    (mk.beam.material as THREE.ShaderMaterial).uniforms.color.value.setHex(col).multiplyScalar(contested ? 0.6 + 0.4 * Math.sin(t * 6) : active ? 1 : 0.7);
    mk.flag.rotation.y = Math.sin(t * 0.7) * 0.4;
  }

  /**
   * @param zoom optics magnification: detail is kept to a distance that grows with it
   * @param shadow the sun's shadow box (centre, direction to the sun, half size), when trees cast shadows
   */
  update(t: number, cam: THREE.Vector3, zoom = 1, shadow?: { focus: THREE.Vector3; dir: THREE.Vector3; half: number }) {
    this.forest?.update(cam);
    this.time.value = t;
    const vd = this.gfx.viewDistance;
    this.towers?.update(cam, vd); this.midrise?.update(cam, vd);
    this.pacificAccess?.update(cam,zoom,vd);
    for(const e of this.entrances.values())for(const gate of e.groups)
      gate.visible=gate.position.distanceToSquared(cam)<(Math.min(vd,1450*zoom))**2;
    for (const tl of this.tiles) {
      if(tl.closeRadius===undefined)tl.obj.visible=Math.hypot(cam.x-tl.cx,cam.z-tl.cz)-TILE*.7<vd;
      else tl.obj.visible=Math.hypot(cam.x-tl.cx,cam.y-2-(tl.cy??0),cam.z-tl.cz)-tl.closeRadius<Math.min(vd,(tl.maxDistance??360)*Math.max(1,zoom));
    }
    // re-sort the trees when the camera or the shadow box has moved a few tens of metres, or the zoom changed
    const S = this.treeSort, f = shadow?.focus;
    const sig = zoom.toFixed(2) + (shadow ? '|' + shadow.half + '|' + shadow.dir.x.toFixed(3) + shadow.dir.z.toFixed(3) : '');
    const moved = Math.hypot(cam.x - S.x, cam.y - S.y, cam.z - S.z) > 24 || (f && Math.hypot(f.x - S.fx, f.y - S.fy, f.z - S.fz) > 24);
    if (sig === S.sig && !(moved && t - S.t > 0.15) && !Number.isNaN(S.x)) return;
    S.x = cam.x; S.y = cam.y; S.z = cam.z; S.t = t; S.sig = sig;
    if (f) { S.fx = f.x; S.fy = f.y; S.fz = f.z; }
    this.sortTrees(cam, zoom, shadow);
  }

  private sortTrees(cam: THREE.Vector3, zoom: number, shadow?: { focus: THREE.Vector3; dir: THREE.Vector3; half: number }) {
    // full detail out to a distance set by the density slider (more trees, more of them detailed); the cheap set
    // goes out to three quarters of the view distance, tile by tile
    const islandZoom = this.forest?.roots?.prepareFade(zoom) ?? 0;
    const nearR = islandZoom ? 460 * islandZoom : (420 + this.gfx.treeDensity * 480) * zoom;
    const fadeStart = islandZoom ? 300 * islandZoom : nearR;
    const farR = this.gfx.viewDistance * 0.75;
    // a tree can only land in the shadow map if it lies inside the shadow camera's box: within the box's
    // half-diagonal (plus a crown) of the line through the box centre towards the sun
    const shR = shadow ? shadow.half * Math.SQRT2 + 12 : -1;
    const sd = shadow?.dir, sf = shadow?.focus;
    const perp2 = (x: number, y: number, z: number) => {
      const dx = x - sf!.x, dy = y - sf!.y, dz = z - sf!.z, k = dx * sd!.x + dy * sd!.y + dz * sd!.z;
      return dx * dx + dy * dy + dz * dz - k * k;
    };
    // Never expand the most expensive band without bound when zoomed. Overflow
    // always falls through to full, opaque middle geometry instead of vanishing.
    const closeR = Math.min(nearR, (82+95*this.gfx.treeDensity)*Math.min(1.35,zoom));
    const close2 = closeR*closeR, nr2 = nearR * nearR;
    // Select by distance, not source order. Otherwise a nearby tree can
    // stay coarse when distant trees in an earlier tile fill the batch.
    for (const im of this.treeClose) { im.count = 0; im.distances.length = 0; }
    for (const b of this.treeBuckets) {
      if (cam.x < b.x0-closeR || cam.x > b.x1+closeR || cam.z < b.z0-closeR ||
          cam.z > b.z1+closeR || cam.y < b.y0-closeR || cam.y > b.y1+closeR) continue;
      const a = b.pos;
      for (let i = 0; i < a.length; i += 3) {
        const d = (a[i]-cam.x)**2 + (a[i+1]-cam.y)**2 + (a[i+2]-cam.z)**2;
        if (d < close2) b.close.distances.push(d);
      }
    }
    for (const im of this.treeClose) {
      const a = im.distances, limit = im.instanceMatrix.count;
      im.cutoff = a.length > limit ? a.sort((x,y) => x-y)[limit-1] : close2;
    }
    const put = (im: THREE.InstancedMesh | null, c: number) => {
      if (!im) return;
      im.count = c; im.visible = c > 0;
      if (c > 0) { im.instanceMatrix.clearUpdateRanges(); im.instanceMatrix.addUpdateRange(0, c * 16); im.instanceMatrix.needsUpdate = true; }
    };
    for (const b of this.treeBuckets) {
      // nearest and farthest a tree of this bucket can be from the camera
      const ex = Math.max(b.x0 - cam.x, 0, cam.x - b.x1), ey = Math.max(b.y0 - cam.y, 0, cam.y - b.y1), ez = Math.max(b.z0 - cam.z, 0, cam.z - b.z1);
      const dmin = Math.hypot(ex, ey, ez);
      const dmax = Math.hypot(Math.max(Math.abs(cam.x - b.x0), Math.abs(cam.x - b.x1)), Math.max(Math.abs(cam.y - b.y0), Math.abs(cam.y - b.y1)), Math.max(Math.abs(cam.z - b.z0), Math.abs(cam.z - b.z1)));
      let shadowFree = true;
      if (b.cast && sf) {
        const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, cz = (b.z0 + b.z1) / 2;
        const rad = Math.hypot(b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0) / 2;
        shadowFree = Math.sqrt(Math.max(0, perp2(cx, cy, cz))) - rad > shR;
      }
      // 0 hidden, 1 all far, 2 all near without shadows, 3 mixed (sorted tree by tree)
      const mode = dmin >= farR ? 0 : dmin >= nearR ? 1 : dmax < fadeStart && dmin > closeR && shadowFree ? 2 : 3;
      if (mode === b.mode && mode !== 3) continue;
      if (mode === 1 || b.mode === 1 || mode === 3 || b.mode === 3) b.far.dirty = true;
      b.mode = mode;
      let nh = 0, nc = 0;
      b.nLo = 0;
      if (mode === 2) { b.hi.instanceMatrix.array.set(b.mats); nh = b.n; }
      else if (mode === 3) {
        const H = b.hi.instanceMatrix.array as Float32Array, C = b.cast?.instanceMatrix.array as Float32Array | undefined;
        const M = b.mats, P = b.pos, sr2 = shR * shR;
        for (let i = 0; i < b.n; i++) {
          const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
          const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
          let dst: Float32Array, k: number;
          const dist2 = dx * dx + dy * dy + dz * dz;
          if (dist2 >= nr2) { b.loIdx[b.nLo++] = i; continue; }
          if (dist2 >= fadeStart * fadeStart) b.loIdx[b.nLo++] = i;
          const hero = b.close;
          if (dist2 <= hero.cutoff && hero.count < hero.instanceMatrix.count) {
            dst = hero.instanceMatrix.array as Float32Array; k = hero.count++;
          } else if (C && sf && sd && perp2(x, y, z) < sr2) { dst = C; k = nc++; } else { dst = H; k = nh++; }
          const o = k * 16, s = i * 16;
          for (let j = 0; j < 16; j++) dst[o + j] = M[s + j];
        }
      }
      put(b.hi, nh); put(b.cast, nc);
    }
    for (const im of this.treeClose) {
      put(im, im.count);
      if (im.count) im.computeBoundingSphere();
    }
    // far sets: every far tree of the group's tiles, whole tiles copied in one go
    for (const f of this.treeFar) {
      if (!f.dirty) continue;
      f.dirty = false;
      const L = f.mesh.instanceMatrix.array as Float32Array;
      let nl = 0;
      for (const b of f.kids) {
        if (b.mode === 1) { L.set(b.mats, nl * 16); nl += b.n; }
        else if (b.mode === 3) for (let q = 0; q < b.nLo; q++) { const s = b.loIdx[q] * 16, o = nl++ * 16; for (let j = 0; j < 16; j++) L[o + j] = b.mats[s + j]; }
      }
      put(f.mesh, nl);
      this.forest?.roots?.ground(f.mesh);
    }
  }

  dispose() {
    this.resetEntrances();
    this.forest?.dispose();
    this.city?.dispose();
    this.towers?.dispose(); this.midrise?.dispose();
    this.district.dispose();
    this.dockCrane?.dispose();
    this.junctions?.dispose();
    // Delegated owners have already freed their own instances and geometry.
    this.district.group.removeFromParent();
    this.dockCrane?.group.removeFromParent();
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set(this.materials);
    for (const { ring, beam, flag, label } of this.capMarkers.values()) {
      for (const mesh of [ring, beam, flag]) {
        for (const mat of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) materials.add(mat);
      }
      label.material.map?.dispose();
      materials.add(label.material);
    }
    this.group.traverse(o => {
      // instanceMatrix / instanceColor are owned by the mesh, not the geometry.
      if (o instanceof THREE.InstancedMesh) o.dispose();
      if (o instanceof THREE.Mesh || o instanceof THREE.Points || o instanceof THREE.Line) geometries.add(o.geometry);
    });
    for (const geometry of geometries) geometry.dispose();
    for (const mat of materials) mat.dispose();
    for (const mat of this.treeMats) mat.map?.dispose();
    for (const texture of this.localMaps.values()) texture.dispose();
    this.localMaps.clear();
  }
}

export { tileNoise };
