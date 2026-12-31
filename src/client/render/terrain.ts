// Chunked heightfield terrain with distance-based level of detail, skirts to hide LOD cracks,
// surface-type vertex colours and a tiling detail texture.
import * as THREE from 'three';
import { CELL, GRID, HALF, Surf, World, segParam } from '../../shared/world';
import { Noise2D, clamp, smoothstep } from '../../shared/noise';
import { terrainDetail, terrainNormal } from './textures';
import {Corridor,sampleCorridor,type SurfacePlan}from './corridor';
import { terrainRim } from './terrainRim';
import { desertMesa } from './desertMesa';
import { dressDesert } from './mapDesert';
import { DistantLand } from './distantLand';
import { installMetroLandscape } from './mapMetro';
import { metroLayer, metroPaint, metroUnderlay } from './metroGround';
import { junctionTexture, junctionUniform, junctionLookup } from './metroCrossings';
import { alpineMaterial } from './mapAlpine';
import { alpineContacts } from './b4AlpineContacts';
import { alpineLayer, alpineHeight, alpinePaint, alpinePaintLow } from './alpineGround';
import { isPacificWharf, pacificYard, quayFloor, quayFastSample, quayFastPaint } from './pacificQuay';
import { insertTile, VERTICES_PER_TILE } from './hollows';
import {strandMask,strandHeader,strandVertex,strandPaint,strandPaintLow} from './strandSand';
import type { ReliefTile } from '../../shared/relief';
import { finishVerges } from './roads';
import { fieldVerge } from './fieldVerge';
import { Graphics } from '../settings';
import { terrainMaterial } from './terrainMaterial';
import { RockLayer } from './rocks';
import { islandRoots } from './pacificWood';
import { coastSurfaces } from './coastSurface';

export const CH = 32; // cells per chunk side
const NCH = GRID / CH;
const STEPS = [1, 2, 4, 8, 16];

interface Chunk { cx: number; cz: number; levels: (THREE.BufferGeometry | null)[]; mesh: THREE.Mesh; level: number; center: THREE.Vector3; minY: number; maxY: number }

export class Terrain {
  group = new THREE.Group();
  material: THREE.MeshStandardMaterial;
  chunks: Chunk[] = [];
  colors: Float32Array;
  normals: Float32Array;
  outer: THREE.Mesh;
  // The scan atlas can replace normalMap before this terrain is disposed.
  private readonly fallbackNormal?: THREE.Texture;
  private distant: DistantLand;
  private readonly updateDesert?: () => void;
  private readonly rocks: RockLayer;
  private metro?: THREE.DataTexture;
  private metroJunctions?: THREE.DataTexture;
  private alpine?: THREE.DataTexture;
  private quay?: THREE.CanvasTexture;
  private strand?: THREE.DataTexture;
  private farParts: THREE.BufferGeometry[] = [];
  private holeTest: (x: number, z: number, y: number) => boolean;
  readonly corridor:Corridor;
  private insets=new Map<number,ReliefTile[]>();
  private tracks=new WeakMap<THREE.BufferGeometry,SurfacePlan>();

  constructor(public w: World, public gfx: Graphics) {
    this.corridor=new Corridor(w);
    if(w.relief)for(const tile of w.relief.values()){
      const key=Math.floor(tile.iz/CH)*NCH+Math.floor(tile.ix/CH);
      const list=this.insets.get(key)??[];list.push(tile);this.insets.set(key,list);
    }
    const W = GRID + 1;
    this.colors = new Float32Array(W * W * 3);
    this.normals = new Float32Array(W * W * 3);
    this.computeNormals();
    this.computeColors();
    if (w.def.id==='desert' && gfx.effects!=='low') { this.paintDesertChannels(); this.paintWesternDunes(); this.paintDesertRoadDrift(); }
    if (w.def.id==='pacific' && gfx.effects!=='low') { this.paintPacificVolcanicStone(); this.paintPacificEscarpment(); this.paintPacificNorthBeach(); this.paintPacificHarborVerge(); }
    if (w.def.id==='metro' && gfx.effects!=='low') { this.paintMetroHarborApron(); this.paintMetroIndustrialFrontage(); }
    if (w.def.id==='metro') {this.metro=metroLayer(w);this.metroJunctions=junctionTexture(w);}
    if (w.def.id==='alpine' && gfx.effects!=='low') this.paintAlpineMeadows();
    if (w.def.id==='snow-strait' && gfx.effects!=='low') this.paintSnowShoulders();
    if (w.def.id==='practice-isles' && gfx.effects!=='low') this.paintCoveForeshore();
    if (w.def.id==='alpine') this.alpine=alpineLayer(w,this.normals);
    if (isPacificWharf(w)) this.quay=pacificYard(w);
    this.strand=strandMask(w);
    const detail = terrainDetail().clone(); detail.needsUpdate = true;
    detail.repeat.set(1, 1);
    this.material = new THREE.MeshStandardMaterial({ vertexColors: true, map: detail, roughness: 0.93, metalness: 0 });
    if (gfx.detailNormals) { this.material.normalMap = this.fallbackNormal = terrainNormal().clone(); this.material.normalScale.set(0.6, 0.6); }
    // brighten to compensate for the mid-grey detail map
    this.material.color.setScalar(1.55);
    detail.anisotropy = 16; // clamped to what the GPU offers; keeps the ground sharp at grazing angles
    // The one detail tile (22 m) was magnified ten times or more next to a tank and repeated visibly from the air.
    // Mix in a fine layer (3 m tile) that fades in close to the camera and a broad one (127 m) that breaks up the
    // repeat; each is divided by the map's mean so the overall brightness stays as it was.
    const alpineLow = !!this.alpine && gfx.effects==='low';
    const alpineArt = this.alpine && alpineMaterial(w, this.material, this.alpine, alpineLow);
    const quayLow = !!this.quay && gfx.effects==='low';
    const sandLow = gfx.effects==='low';
    const verge = fieldVerge(w, gfx.effects === 'low');
    const layers = terrainMaterial(w, gfx, this.material);
    this.material.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#ifdef USE_MAP
  float dMid = texture2D( map, vMapUv ).r;
  ${quayLow ? quayFastSample : `float dFine = ${alpineLow ? '.57' : 'texture2D( map, vMapUv * 7.31 + vec2( 0.37, 0.71 ) ).r'};`}
  float dBroad = texture2D( map, vMapUv * 0.173 + vec2( 0.11, 0.53 ) ).r;
  float camD = length( vViewPosition );
  float nearK = 1.0 - smoothstep( 20.0, 110.0, camD );
  float dTex = dMid * mix( 1.0, dFine * 1.7, nearK * 0.75 ) * mix( 1.0, 0.55 + dBroad * 0.76, 0.6 );
  ${layers?.paint ?? 'diffuseColor.rgb *= dTex;'}
  ${this.strand ? (sandLow ? strandPaintLow : strandPaint) : ""}
#endif`);
      if (this.strand) {
        sh.uniforms.uSandBoundary={value:this.strand};
        sh.vertexShader=strandVertex+sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nstrandHeight=transformed.y;");
        sh.fragmentShader=strandHeader+sh.fragmentShader;
        if(!sandLow)sh.fragmentShader=sh.fragmentShader.replace("#include <roughnessmap_fragment>",
          "#include <roughnessmap_fragment>\nroughnessFactor*=1.0 - 0.26*dampSand;");
      }
      if (this.metro) {
        sh.uniforms.uMetroGround = { value:this.metro };
        sh.uniforms.uMetroJunctions = { value:this.metroJunctions };
        sh.fragmentShader = 'uniform sampler2D uMetroGround;\n' + junctionUniform + junctionLookup +
          sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + metroPaint);
      }
      if (this.alpine) {
        const paint = alpineArt?.(sh) ?? (alpineLow ? alpinePaintLow : alpinePaint);
        sh.uniforms.uAlpineGround = { value:this.alpine };
        sh.fragmentShader = 'uniform sampler2D uAlpineGround;\n' + sh.fragmentShader.replace(
          '#include <color_fragment>', '#include <color_fragment>\n' + paint);
        if (!alpineLow) {
          sh.vertexShader = alpineHeight + sh.vertexShader.replace('#include <begin_vertex>',
            '#include <begin_vertex>\nvAlpineY=transformed.y;');
          sh.fragmentShader = alpineHeight + sh.fragmentShader.replace('#include <roughnessmap_fragment>',
            '#include <roughnessmap_fragment>\n#ifdef USE_MAP\nroughnessFactor*=alpRough;\n#endif');
        }
      }
      if (this.quay) {
        sh.uniforms.uPacificYard = { value:this.quay };
        sh.fragmentShader = 'uniform sampler2D uPacificYard;\n' +
          sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + (quayLow ? quayFastPaint : quayFloor));
      }
      if (verge) {
        Object.assign(sh.uniforms, verge.uniforms);
        sh.fragmentShader = verge.header + sh.fragmentShader.replace(
          '#include <roughnessmap_fragment>', verge.paint + '\n#include <roughnessmap_fragment>');
      }
      layers?.bind(sh);
      if (gfx.detailNormals && !layers?.key) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  {
    // fine bumps close to the camera
    vec3 fn = texture2D( normalMap, vNormalMapUv * 7.31 + vec2( 0.37, 0.71 ) ).xyz * 2.0 - 1.0;
    float nk = ( 1.0 - smoothstep( 15.0, 70.0, length( vViewPosition ) ) ) * 0.5;
    normal = normalize( normal + tbn * vec3( fn.xy * normalScale * nk, 0.0 ) );
  }`);
    };
    this.material.customProgramCacheKey = () => 'terrain-ms' + (layers?.key ?? '') + (verge?.key ?? '') + (gfx.detailNormals ? 'n' : '') + (this.metro ? '-lots-ramps' : this.alpine ? (alpineLow ? '-strata-low' : '-strata') : this.quay ? (quayLow ? '-quay-low' : '-quay') : '') + (this.strand ? (sandLow ? '-damp-sand-low' : '-damp-sand') : '');
    installMetroLandscape(this.material, w, gfx);
    // tunnel portals: cut holes in the finest LODs where a tunnel enters the hillside
    this.holeTest = (x, z, y) => {
      for (const t of w.tunnels) {
        const p = segParam(x, z, t.x1, t.z1, t.x2, t.z2);
        const L = Math.hypot(t.x2 - t.x1, t.z2 - t.z1);
        const along = p.t * L;
        if (p.d < t.width / 2 + 3 && (along > -6 && along < 46 || along > L - 46 && along < L + 6) && y > t.y1 + 4) return true;
      }
      return false;
    };
    finishVerges(w, gfx, this.material, this.colors);
    for (let cz = 0; cz < NCH; cz++) for (let cx = 0; cx < NCH; cx++) {
      let minY = Infinity, maxY = -Infinity;
      for (let z = cz * CH; z <= (cz + 1) * CH; z++) for (let x = cx * CH; x <= (cx + 1) * CH; x++) { const h = w.heights[z * W + x]; minY = Math.min(minY, h); maxY = Math.max(maxY, h); }
      if(this.insets.has(cz*NCH+cx)){minY-=2;maxY+=.5;}
      const center = new THREE.Vector3((cx + 0.5) * CH * CELL - HALF, (minY + maxY) / 2, (cz + 0.5) * CH * CELL - HALF);
      const mesh = new THREE.Mesh(undefined, this.material);
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      // fully underwater deep chunks are hidden by the water surface anyway; still keep for shallows
      const ch: Chunk = { cx, cz, levels: STEPS.map(() => null), mesh, level: -1, center, minY, maxY };
      this.chunks.push(ch);
      this.group.add(mesh);
    }
    this.outer = this.buildOuter();
    this.group.add(this.outer);
    this.distant = new DistantLand(this.group, this.material);
    this.updateDesert = dressDesert(this);
    this.rocks = new RockLayer(this);
    if (layers) coastSurfaces.set(w, this.material);

  }

  private computeNormals() {
    const W = GRID + 1, H = this.w.heights, N = this.normals;
    for (let iz = 0; iz <= GRID; iz++) for (let ix = 0; ix <= GRID; ix++) {
      const hl = H[iz * W + Math.max(0, ix - 1)], hr = H[iz * W + Math.min(GRID, ix + 1)];
      const hd = H[Math.max(0, iz - 1) * W + ix], hu = H[Math.min(GRID, iz + 1) * W + ix];
      let nx = hl - hr, ny = 2 * CELL, nz = hd - hu;
      const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
      const i = (iz * W + ix) * 3; N[i] = nx; N[i + 1] = ny; N[i + 2] = nz;
    }
  }

  private computeColors() {
    const W = GRID + 1, pal = this.w.def.palette, C = this.colors, H = this.w.heights;
    const n = new Noise2D(this.w.def.seed + 999);
    const col = (hex: number) => new THREE.Color().setHex(hex);
    const P: Record<number, THREE.Color> = {
      [Surf.Grass]: col(pal.grass), [Surf.Sand]: col(pal.sand), [Surf.Rock]: col(pal.rock), [Surf.Snow]: col(pal.snow), [Surf.Road]: col(0x5b5b58),
      [Surf.Urban]: col(pal.urban), [Surf.Runway]: col(0x5c5e60), [Surf.Forest]: col(pal.forest), [Surf.Dirt]: col(pal.dirt), [Surf.Seabed]: col(pal.seabed),
    };
    const grass2 = col(pal.grass2), tmp = new THREE.Color(), rockC = P[Surf.Rock], sandC = P[Surf.Sand];
    const alpine=this.w.def.id==='alpine';
    const metro=this.w.def.id==='metro'?new Noise2D(this.w.def.seed):undefined;
    const exposed=col(0x858580), slate=col(0x4a535b), frost=col(0xd5dce0), shadedGrass=col(0x444f44);
    for (let iz = 0; iz <= GRID; iz++) for (let ix = 0; ix <= GRID; ix++) {
      const i = iz * W + ix, x = ix * CELL - HALF, z = iz * CELL - HALF;
      const s = metro ? metroUnderlay(metro,this.w.surf[i],x,z) : this.w.surf[i] as Surf;
      tmp.copy(P[s] ?? P[Surf.Grass]);
      const v = n.fbm(x * 0.0025, z * 0.0025, 4);
      if (s === Surf.Grass || s === Surf.Forest) {
        tmp.lerp(grass2, clamp(0.5 + v * 0.9, 0, 1));
        const ny = this.normals[i * 3 + 1];
        tmp.lerp(rockC, smoothstep(0.86, 0.7, ny) * 0.8);
      }
      if (s === Surf.Seabed) { const d = clamp(-H[i] / 40, 0, 1); tmp.lerp(sandC, 1 - d).multiplyScalar(1 - d * 0.35); }
      if (s === Surf.Sand && H[i] < 1.2) tmp.multiplyScalar(0.82); // wet sand
      if (alpine && (s===Surf.Rock || s===Surf.Snow || s===Surf.Grass || s===Surf.Forest || s===Surf.Dirt)) {
        // Elevation bands and shallow slope snow pockets are paint only: no height or collision change.
        const ny=this.normals[i*3+1],y=H[i];
        const cliff=1-smoothstep(.70,.88,ny), groove=n.noise((x+z*.44)*.0038,y*.045);
        if(s===Surf.Rock||s===Surf.Snow){
          tmp.lerp(slate,cliff*(.12+(1-groove)*.16));
          tmp.lerp(exposed,cliff*smoothstep(-.12,.47,groove)*.33);
        }else{
          tmp.lerp(shadedGrass,cliff*.24);
        }
        const line=865+n.noise(x*.0012,z*.0012)*95;
        const retained=smoothstep(.70,.96,ny)*smoothstep(line-70,line+88,y);
        if(s===Surf.Snow){tmp.lerp(slate,cliff*(.45+(1-groove)*.15));}
        else if(retained>.001){tmp.lerp(frost,retained*(.61+.26*smoothstep(-.35,.38,groove)));}
      }
      const f = 0.9 + n.noise(x * 0.03, z * 0.03) * 0.1 + v * 0.05;
      C[i * 3] = tmp.r * f; C[i * 3 + 1] = tmp.g * f; C[i * 3 + 2] = tmp.b * f;
    }
  }


  /** Seaward sand spit of the fictional island training cove. The old base
   * colour jumped from uniform sand to grass. Scalloped damp gravel, shell
   * tongues and broken salt-grass cushions now read at descent distance.
   * Bake into the existing terrain mesh once; no per-frame work. */
  private paintCoveForeshore() {
    const w=this.w, C=this.colors, width=GRID+1, n=new Noise2D(w.def.seed+156);
    const wet=new THREE.Color(0x827a65), loose=new THREE.Color(0xdbcaa2);
    const sage=new THREE.Color(0x9c976d), strand=new THREE.Color(0x99896d);
    for(let iz=Math.ceil((HALF-1670)/CELL);iz*CELL-HALF<410;iz++) {
      const z=iz*CELL-HALF;
      for(let ix=Math.ceil((HALF-2820)/CELL);ix*CELL-HALF<-2465;ix++) {
        const x=ix*CELL-HALF, i=iz*width+ix, k=i*3, h=w.heights[i], surface=w.surf[i];
        if(h<.05||h>14||this.normals[k+1]<.94||
           (surface!==Surf.Sand&&surface!==Surf.Grass&&surface!==Surf.Dirt))continue;
        const edge=smoothstep(0,80,Math.min(x+2820,-2465-x,z+1670,410-z));
        const bend=n.noise(z*.009,12)*1.7+n.noise(z*.026,x*.011)*.58;
        const crest=4.8+bend;
        // Wet shingle curves with the terrain height, not map grid lines.
        const wetness=(1-smoothstep(.55+bend*.18,crest,h))*(.76+.16*n.noise(x*.018,z*.014));
        const wrack=(1-smoothstep(.35,2.55,Math.abs(h-crest)))
          *smoothstep(-.42,.43,n.noise(z*.021,32)+.32*n.noise(z*.067,x*.012));
        const upper=smoothstep(crest+1,12,h), herb=smoothstep(-.46,.44,n.noise(x*.028,z*.016));
        const fade=edge*(1-smoothstep(10.5,14,h))*.86;
        for(let j=0;j<3;j++) {
          const c=j===0?'r':j===1?'g':'b';
          let v=loose[c]+(wet[c]-loose[c])*wetness;
          v+=(strand[c]-v)*wrack*.78;
          v+=(sage[c]-v)*upper*(.47+.50*herb);
          C[k+j]+=(v-C[k+j])*fade;
        }
      }
    }
  }

  /** Soft plowed snowbanks and melt channels outside the painted practice
   * runway. Existing snow vertex colour only: no ruts or surface changes. */
  private paintSnowShoulders() {
    const w=this.w,f=w.airfields[0],C=this.colors,W=GRID+1;
    if(!f)return;
    const n=new Noise2D(w.def.seed+175), sh=Math.sin(f.heading), ch=Math.cos(f.heading);
    const grit=new THREE.Color(0x80878a), iced=new THREE.Color(0x9eb1bb);
    const bank=new THREE.Color(0xf1f3ec);
    const span=f.length*.5+94, half=f.width*.5;
    const X=Math.abs(sh)*span+236,Z=Math.abs(ch)*span+236;
    for(let iz=Math.max(0,Math.ceil((f.z-Z+HALF)/CELL));iz<=GRID&&iz*CELL-HALF<=f.z+Z;iz++){
      const z=iz*CELL-HALF-f.z;
      for(let ix=Math.max(0,Math.ceil((f.x-X+HALF)/CELL));ix<=GRID&&ix*CELL-HALF<=f.x+X;ix++){
        const x=ix*CELL-HALF-f.x, i=iz*W+ix, k=i*3;
        if(w.surf[i]!==Surf.Snow||Math.abs(w.heights[i]-f.y)>10)continue;
        const a=x*sh+z*ch,b=x*ch-z*sh,d=Math.abs(b)-half;
        if(d<=0||d>=192||Math.abs(a)>=span)continue;
        const fade=(1-smoothstep(f.length*.5-30,span,Math.abs(a)))*(1-smoothstep(108,192,d));
        const r=n.noise(a*.016,b*.029), broad=n.noise(a*.007,b*.021);
        const slush=(1-smoothstep(15,46,d+r*8))*(.52+.36*smoothstep(-.35,.4,broad));
        const drift=(1-smoothstep(13,35,Math.abs(d-(b<0?76:54)+broad*16)))*(.61+.22*r);
        const melt=(1-smoothstep(4,24,Math.abs(d-(b<0?116:93)+broad*17)))*(.14+.39*smoothstep(-.42,.42,r));
        for(let j=0;j<3;j++){
          const g=j===0?grit.r:j===1?grit.g:grit.b, ice=j===0?iced.r:j===1?iced.g:iced.b, snow=j===0?bank.r:j===1?bank.g:bank.b;
          const old=C[k+j], soft=old+(snow-old)*drift, wet=soft+(ice-soft)*melt;
          C[k+j]=old+(wet+(g-wet)*slush-old)*fade;
        }
      }
    }
  }

  /** Meadow and damp runnels at the fjord head. Only colours on existing
   * grass and dirt change; retaining forest patches gives the bank depth. */
  private paintAlpineMeadows() {
    const w=this.w,C=this.colors,N=this.normals,W=GRID+1;
    const grain=new Noise2D(w.def.seed+705);
    const dry=new THREE.Color(0x9e925e),green=new THREE.Color(0x577651),wet=new THREE.Color(0x3c5a46);
    for(let iz=Math.ceil((HALF-1490)/CELL);iz<Math.floor((HALF+840)/CELL);iz++){
      const z=iz*CELL-HALF;
      for(let ix=Math.ceil((HALF-350)/CELL);ix<Math.floor((HALF+1510)/CELL);ix++){
        const x=ix*CELL-HALF,i=iz*W+ix,k=i*3,y=w.heights[i],s=w.surf[i];
        if(y<3||y>142||N[k+1]<.88||(s!==Surf.Grass&&s!==Surf.Dirt))continue;
        const edge=smoothstep(0,180,Math.min(x+350,1510-x,z+1490,840-z));
        const contour=grain.noise(x*.005,z*.004), fine=grain.noise(x*.025,z*.019);
        const runnels=(1-smoothstep(.095,.21,Math.abs(grain.noise(x*.006+18,z*.003)+fine*.105)))
          *(1-smoothstep(24,88,y));
        const warm=smoothstep(-.21,.49,contour+fine*.19)*smoothstep(4,44,y);
        const a=edge*smoothstep(3,14,y)*(1-smoothstep(96,142,y))*smoothstep(.88,.98,N[k+1])*.79;
        const rr=green.r+(dry.r-green.r)*warm,gg=green.g+(dry.g-green.g)*warm,bb=green.b+(dry.b-green.b)*warm;
        C[k]+=(rr+(wet.r-rr)*runnels-C[k])*a;
        C[k+1]+=(gg+(wet.g-gg)*runnels-C[k+1])*a;
        C[k+2]+=(bb+(wet.b-bb)*runnels-C[k+2])*a;
      }
    }
  }

  /** Reclaimed port: wet quay promenade, patch repairs and dry inland
   * concrete. Colour only, on the flat apron already carved by the map. */
  private paintMetroHarborApron() {
    const w=this.w,C=this.colors,W=GRID+1;
    const grain=new Noise2D(w.def.seed+318);
    const wet=new THREE.Color(0x575f60), dry=new THREE.Color(0x9b9486);
    const repair=new THREE.Color(0x74756f);
    for(let iz=Math.ceil((HALF-1675)/CELL);iz<Math.floor((HALF-1410)/CELL);iz++){
      const z=iz*CELL-HALF;
      for(let ix=Math.ceil((HALF+490)/CELL);ix<Math.floor((HALF+1310)/CELL);ix++){
        const x=ix*CELL-HALF,i=iz*W+ix,k=i*3;
        if(w.surf[i]!==Surf.Urban||Math.abs(w.heights[i]-4)>.14)continue;
        const edge=smoothstep(0,30,Math.min(x-490,1310-x,z+1675,-1410-z));
        const variation=grain.noise(x*.012,z*.019);
        const drying=smoothstep(-1660,-1490,z+variation*30);
        const patched=smoothstep(.14,.58,grain.noise(x*.014+12,z*.012))*.48;
        const amount=edge*(.66+.18*variation);
        const rr=wet.r+(dry.r-wet.r)*drying,gg=wet.g+(dry.g-wet.g)*drying,bb=wet.b+(dry.b-wet.b)*drying;
        C[k]+=(rr+(repair.r-rr)*patched-C[k])*amount;
        C[k+1]+=(gg+(repair.g-gg)*patched-C[k+1])*amount;
        C[k+2]+=(bb+(repair.b-bb)*patched-C[k+2])*amount;
      }
    }
  }

  /** Worn loading entrances, damp drainage strip and scrub at the side of
   * the inland warehouse street. Paint the existing verge only. */
  private paintMetroIndustrialFrontage() {
    const w=this.w,C=this.colors,W=GRID+1;
    const street=w.roads.find(r=>r.kind==='street'&&r.width===16&&!r.deck
      &&r.pts[0][1]===-1350&&r.pts[r.pts.length-1][1]===-1350);
    if(!street)return;
    const [ax,az]=street.pts[0],[bx,bz]=street.pts[street.pts.length-1];
    const n=new Noise2D(w.def.seed+642);
    const ballast=new THREE.Color(0x757065), concrete=new THREE.Color(0xa2998a);
    const runoff=new THREE.Color(0x525d58), ground=new THREE.Color(0x7d825f);
    for(let iz=Math.ceil((HALF+az-91)/CELL);iz*CELL-HALF<=az+91;iz++){
      const z=iz*CELL-HALF;
      for(let ix=Math.ceil((HALF+ax)/CELL);ix*CELL-HALF<bx;ix++){
        const x=ix*CELL-HALF,i=iz*W+ix,k=i*3,s=w.surf[i];
        const {t,d}=segParam(x,z,ax,az,bx,bz), along=x+200;
        if((s!==Surf.Grass&&s!==Surf.Dirt&&s!==Surf.Urban)||d<20||d>88
          ||w.heights[i]<3||this.normals[k+1]<.92)continue;
        // Break the strip around crossing streets instead of painting one
        // solid bar across the industrial district.
        const block=Math.floor(along/130), lane=((along%130)+130)%130;
        const crossing=Math.min(lane,130-lane);
        const drive=54+11*n.noise(block+6,z>az?1:8);
        const dryPatch=(1-smoothstep(10,28,Math.abs(lane-drive)))*(1-smoothstep(42,84,d));
        const stain=(1-smoothstep(7,24,Math.abs(d-(z>az?34:46))))*(1-dryPatch*.88);
        const grass=smoothstep(40,86,d)*(.5+.25*n.noise(x*.024,z*.033));
        const strength=smoothstep(0,.16,t)*(1-smoothstep(.84,1,t))
          *smoothstep(23,43,crossing)*(1-smoothstep(60,88,d));
        for(let c=0;c<3;c++){
          const channel=c===0?'r':c===1?'g':'b';
          let target=ballast[channel]+(concrete[channel]-ballast[channel])*dryPatch;
          target+=(runoff[channel]-target)*stain*.86;
          target+=(ground[channel]-target)*grass;
          C[k+c]+=(target-C[k+c])*strength*.86;
        }
      }
    }
  }

  /** Exposed basalt shoulders, broken ash and mineral streaks on the
   * fictional Pacific summit. Only the existing rock vertex colours change. */
  private paintPacificVolcanicStone() {
    const w=this.w,C=this.colors,N=this.normals,W=GRID+1;
    const ash=new Noise2D(w.def.seed+317);
    const cool=new THREE.Color(0x464646), warm=new THREE.Color(0x8d6955);
    const talus=new THREE.Color(0x9a8980), seam=new THREE.Color(0x5a4440);
    for(let iz=Math.ceil((HALF+680)/CELL);iz*CELL-HALF<2390;iz++){
      const z=iz*CELL-HALF-1500;
      for(let ix=Math.ceil((HALF-390)/CELL);ix*CELL-HALF<1410;ix++){
        const x=ix*CELL-HALF-500,i=iz*W+ix,k=i*3,y=w.heights[i];
        if(w.surf[i]!==Surf.Rock || y<430)continue;
        const d=Math.hypot(x,z);
        if(d<58||d>840)continue;
        const a=Math.atan2(z,x),warp=ash.noise(x*.003,z*.003);
        const grain=ash.noise(x*.018+3,z*.014);
        const streak=.5+.5*Math.cos(a*21+warp*.48+.64*d/840);
        const runnel=smoothstep(.41,.89,streak)*smoothstep(-.45,.18,warp+.18*grain);
        const bedding=.5+.5*Math.cos((y+10*warp)*.17);
        const oxidized=smoothstep(-.25,.5,warp+.38*grain)*smoothstep(.3,.86,bedding);
        const loose=smoothstep(.79,.99,N[k+1])*(.35+.63*runnel);
        const tint=smoothstep(58,145,d)*(1-smoothstep(640,840,d))*smoothstep(430,512,y)*.85;
        for(let offset=0;offset<3;offset++){
          const key=offset===0?'r':offset===1?'g':'b';
          let base=cool[key]+(warm[key]-cool[key])*oxidized;
          base+=(talus[key]-base)*loose;
          base+=(seam[key]-base)*(1-smoothstep(.06,.42,bedding))*(1-loose)*.58;
          C[k+offset]+=(base-C[k+offset])*tint;
        }
      }
    }
  }

  /** Mineral/shell flats broken by drift bands on the North Beach shore.
   * Paint only; the dynamic damp-sand shader, shoreline and paths stay intact. */
  private paintPacificNorthBeach() {
    const w=this.w,C=this.colors,W=GRID+1;
    const grain=new Noise2D(w.def.seed+912);
    const shell=new THREE.Color(0xe3d5a6), mineral=new THREE.Color(0x9b8761);
    for(let iz=Math.ceil((HALF+2750)/CELL);iz*CELL-HALF<3920;iz++){
      const z=iz*CELL-HALF;
      for(let ix=Math.ceil((HALF-1190)/CELL);ix*CELL-HALF<770;ix++){
        const x=ix*CELL-HALF,i=iz*W+ix,k=i*3,y=w.heights[i];
        const sand=w.surf[i]===Surf.Sand, fringe=w.surf[i]===Surf.Grass||w.surf[i]===Surf.Dirt;
        if((!sand&&!fringe)||y<.15||y>32||this.normals[k+1]<.940)continue;
        const edge=smoothstep(0,126,Math.min(x+1190,770-x,z-2750,3920-z));
        const channel=grain.noise(x*.007,z*.005), mica=grain.noise(x*.032,z*.023);
        const lobe=smoothstep(-.56,.52,channel+mica*.49);
        const rib=.5+.5*Math.sin(y*1.33+channel*2.48+x*.008);
        const drift=smoothstep(.49,.93,rib)*smoothstep(-.49,.4,grain.noise(x*.005+37,z*.014));
        const blend=edge*smoothstep(.15,1.22,y)*(1-smoothstep(sand?10:12,sand?16:32,y))*(sand?.56+.23*lobe:.14+.21*lobe);
        const t=drift*(.47+.39*(1-lobe));
        C[k]+=(shell.r+(mineral.r-shell.r)*t-C[k])*blend;
        C[k+1]+=(shell.g+(mineral.g-shell.g)*t-C[k+1])*blend;
        C[k+2]+=(shell.b+(mineral.b-shell.b)*t-C[k+2])*blend;
      }
    }
  }

  /** Salt-bleached aggregate over damp stone on the south harbor approach.
   * Only existing off-road vertex colours are painted. */
  private paintPacificHarborVerge() {
    const w=this.w,C=this.colors,W=GRID+1;
    const road=w.roads.find(r=>r.kind==='dirt'&&r.pts[0]?.[0]===760&&r.pts[0]?.[1]===-2860);
    if(!road)return;
    const n=new Noise2D(w.def.seed+351), dark=new THREE.Color(0x625851), salt=new THREE.Color(0xa59879);
    for(let iz=Math.ceil((HALF-2880)/CELL);iz*CELL-HALF<=-2230;iz++){
      const z=iz*CELL-HALF;
      for(let ix=Math.ceil((HALF+1040)/CELL);ix*CELL-HALF<=2060;ix++){
        const x=ix*CELL-HALF,i=iz*W+ix,k=i*3;
        if(w.heights[i]<5||![Surf.Grass,Surf.Forest,Surf.Dirt,Surf.Sand,Surf.Rock].includes(w.surf[i]))continue;
        const a=segParam(x,z,1000,-2800,1500,-2650),b=segParam(x,z,1500,-2650,2000,-2450);
        const edge=Math.min(a.d,b.d)-road.width*.5;
        if(edge<9||edge>85)continue;
        const seaward=z<(x<1500?-2800+(x-1000)*.3:-2650+(x-1500)*.4);
        const blot=n.noise(x*.021,z*.028)+.35*n.noise(x*.057,z*.043);
        const wiggle=8*n.noise(x*.016,z*.012);
        const width=(seaward?60:36)+wiggle;
        const blend=smoothstep(1040,1170,x)*(1-smoothstep(1930,2060,x))
          *smoothstep(9,18,edge)*(1-smoothstep(width-14,width+15,edge))*(seaward?.77:.58);
        if(blend<=0)continue;
        const chip=smoothstep(-.43,.64,blot+(seaward?-.05:.22));
        C[k]+=(dark.r+(salt.r-dark.r)*chip-C[k])*blend;
        C[k+1]+=(dark.g+(salt.g-dark.g)*chip-C[k+1])*blend;
        C[k+2]+=(dark.b+(salt.b-dark.b)*chip-C[k+2])*blend;
      }
    }
  }

  /** Exposed basalt and weathered ledges on the east coast. Vertex colour
   * only, preserving terrain silhouettes, surface tags, and draw batches. */
  private paintPacificEscarpment() {
    const w=this.w,H=w.heights,S=w.surf,C=this.colors,N=this.normals,W=GRID+1;
    const grain=new Noise2D(w.def.seed+819);
    const basalt=new THREE.Color(0x414449), oxidized=new THREE.Color(0x83634a);
    const lichened=new THREE.Color(0x928675);
    for(let iz=1;iz<GRID;iz++)for(let ix=Math.max(1,Math.ceil((1560+HALF)/CELL));ix<GRID;ix++){
      const i=iz*W+ix,k=i*3,y=H[i],s=S[i];
      if(y<10||y>=138||(s!==Surf.Grass&&s!==Surf.Forest&&s!==Surf.Dirt)||N[k+1]>=.976)continue;
      const x=ix*CELL-HALF,z=iz*CELL-HALF;
      // East-facing slopes expose more stone; nearby flats and roads stay original.
      const edge=smoothstep(1560,2340,x)*smoothstep(10,22,y)*(1-smoothstep(92,138,y));
      const cliff=(1-smoothstep(.81,.976,N[k+1]))*smoothstep(-.04,.25,N[k]);
      const pinch=grain.noise(x*.0037,z*.0047), ribs=grain.noise(x*.021,z*.016);
      const layer=.5+.5*Math.sin(y*.38+z*.005+x*.002+pinch*1.75+ribs*.5);
      const exposed=edge*cliff*(.58+.27*smoothstep(-.37,.40,.65*ribs+.35*pinch));
      if(exposed<=0)continue;
      const seam=smoothstep(.40,.72,layer)*(.4+.38*smoothstep(-.33,.45,pinch));
      const ledge=smoothstep(.69,.94,layer)*smoothstep(-.20,.46,ribs)*.45;
      const rr=basalt.r+(oxidized.r-basalt.r)*seam, gg=basalt.g+(oxidized.g-basalt.g)*seam, bb=basalt.b+(oxidized.b-basalt.b)*seam;
      C[k]+=(rr+(lichened.r-rr)*ledge-C[k])*exposed;
      C[k+1]+=(gg+(lichened.g-gg)*ledge-C[k+1])*exposed;
      C[k+2]+=(bb+(lichened.b-bb)*ledge-C[k+2])*exposed;
    }
  }

  /** Fan-shaped sand incursions on the western highway verge. The existing
   * pavement and painted lanes are not covered; only adjacent ground is tinted. */
  private paintDesertRoadDrift() {
    const w=this.w,C=this.colors,W=GRID+1;
    const road=w.roads.find(r=>r.kind==='highway'&&r.pts[0]?.[0]===-3100);
    const start=road?.pts.findIndex(([x,z])=>x===-2300&&z===700)??-1;
    const end=road?.pts.findIndex(([x,z])=>x===-1500&&z===400)??-1;
    if(!road||start<0||end<=start)return;
    const [ax,az]=road.pts[start],[bx,bz]=road.pts[end],half=road.width*.5;
    const n=new Noise2D(w.def.seed+231);
    const fine=new THREE.Color(0xebc88e), packed=new THREE.Color(0x9d734c);
    for(let iz=Math.ceil((HALF+Math.min(az,bz)-145)/CELL);iz*CELL-HALF<=Math.max(az,bz)+145;iz++){
      const z=iz*CELL-HALF;
      for(let ix=Math.ceil((HALF+ax-145)/CELL);ix*CELL-HALF<=bx+145;ix++){
        const x=ix*CELL-HALF,i=iz*W+ix,k=i*3;
        if(w.surf[i]!==Surf.Sand&&w.surf[i]!==Surf.Dirt&&w.surf[i]!==Surf.Grass)continue;
        const {t,d}=segParam(x,z,ax,az,bx,bz),edge=d-half;
        if(t<=.055||t>=.95||edge<=4||edge>=128||this.normals[k+1]<.89)continue;
        // Larger tongues collect on one side; on the opposite verge the hardpan shows through.
        const leeward=(bx-ax)*(z-az)-(bz-az)*(x-ax)>0;
        const flow=n.noise(t*13+edge*.018,edge*.025), scatter=n.noise(t*31,edge*.039);
        const tongue=.5+.5*Math.sin(t*47+edge*.055+flow*1.85);
        const toe=leeward?17+78*smoothstep(.19,.98,tongue):13+29*smoothstep(.35,.96,tongue);
        const cover=smoothstep(4,16,edge)*(1-smoothstep(toe,toe+28,edge))
          *smoothstep(.055,.16,t)*(1-smoothstep(.81,.95,t));
        if(cover<=0)continue;
        const sand=smoothstep(-.63,.42,flow+.72*tongue+.28*scatter-(leeward?.1:.46));
        const blend=cover*(leeward?.75:.54);
        C[k]+=(packed.r+(fine.r-packed.r)*sand-C[k])*blend;
        C[k+1]+=(packed.g+(fine.g-packed.g)*sand-C[k+1])*blend;
        C[k+2]+=(packed.b+(fine.b-packed.b)*sand-C[k+2])*blend;
      }
    }
  }

  /** Sand sorted by wind across the existing western dune field. Draw
   * calls, height and mechanical surface tags are unchanged. */
  private paintWesternDunes() {
    const w=this.w,H=w.heights,S=w.surf,C=this.colors,N=this.normals,W=GRID+1;
    const wind=new Noise2D(w.def.seed+661), slip=new THREE.Color(0xaa7d46);
    const crest=new THREE.Color(0xe9cb90), rip=new THREE.Color(0xc39959);
    for(let iz=Math.ceil((950+HALF)/CELL);iz*CELL-HALF<3200;iz++){
      const z=iz*CELL-HALF;
      for(let ix=Math.ceil((-3950+HALF)/CELL);ix*CELL-HALF<-1660;ix++){
        const i=iz*W+ix,k=i*3,y=H[i],s=S[i],x=ix*CELL-HALF;
        if((s!==Surf.Dirt&&s!==Surf.Grass&&s!==Surf.Sand)||y<=17||y>=102||N[k+1]<.92)continue;
        const edge=smoothstep(-3950,-3570,x)*(1-smoothstep(-2050,-1660,x))*
          smoothstep(950,1330,z)*(1-smoothstep(2810,3200,z))*
          smoothstep(17,27,y)*(1-smoothstep(76,102,y));
        if(edge<=0)continue;
        const warp=wind.noise(x*.0018,z*.0014);
        const gust=wind.noise(x*.0045-z*.0012,z*.0034);
        const flank=smoothstep(-.05,.09,.96*N[k]+.28*N[k+2]);
        const ridge=.5+.5*Math.sin((x+.28*z)*.026 + 2.8*warp + 1.2*gust);
        const streak=smoothstep(.27,.84,ridge) * smoothstep(-.51,.43,gust);
        const windrow=.40+.46*streak;
        const t=flank*(.48+windrow*.48);
        const amount=edge*(.34+.32*windrow);
        const c0=rip.r+(crest.r-rip.r)*streak,c1=rip.g+(crest.g-rip.g)*streak,c2=rip.b+(crest.b-rip.b)*streak;
        C[k]+=(c0+(slip.r-c0)*t-C[k])*amount;
        C[k+1]+=(c1+(slip.g-c1)*t-C[k+1])*amount;
        C[k+2]+=(c2+(slip.b-c2)*t-C[k+2])*amount;
      }
    }
  }

  /** Dry floodplain deposits on the two existing washes. This only changes
   * the existing vertex colours: no new draws, textures or physical surfaces. */
  private paintDesertChannels() {
    const W=GRID+1,w=this.w,H=w.heights,C=this.colors;
    const centerNoise=new Noise2D(w.def.seed), grain=new Noise2D(w.def.seed+418);
    const clay=new THREE.Color(0xa96d55), pale=new THREE.Color(0xe9c79a), pebbles=new THREE.Color(0xbf9571);
    for(let iz=0;iz<=GRID;iz++){
      const z=iz*CELL-HALF, west=smoothstep(-2130,-1650,z), east=smoothstep(20,600,z)*(1-smoothstep(3150,3750,z));
      for(let side=0;side<2;side++){
        const active=side?east:west;
        if(active<=0)continue;
        // This is the same centerline as the already-carved terrain, not a second canyon.
        const center=side?1900+Math.sin(z*.0016+2)*200:-900+Math.sin(z*.0012)*260+centerNoise.fbm(z*.001,3.3)*120;
        const lo=Math.max(0,Math.ceil((center-146+HALF)/CELL)), hi=Math.min(GRID,Math.floor((center+146+HALF)/CELL));
        const row=iz*W, centerIx=Math.round((center+HALF)/CELL);
        const rim=(H[row+centerIx-7]+H[row+centerIx+7])*.5;
        const twist=grain.noise(z*.005+2.4,side+3.8), pockets=grain.noise(z*.008,side+9.1);
        for(let ix=lo;ix<=hi;ix++){
          const i=row+ix, s=w.surf[i],y=H[i],x=ix*CELL-HALF;
          if ((s!==Surf.Sand&&s!==Surf.Dirt)||y<=3) continue;
          const n=i*3, dx=x-center, slope=this.normals[n+1];
          const k=active*smoothstep(80,300,Math.min(ix,iz,GRID-ix,GRID-iz)*CELL)
            *smoothstep(3,9,y)*smoothstep(2,12,rim-y)*smoothstep(.87,.985,slope);
          if (k<=0) continue;
          const stipple=grain.noise(x*.033,z*.024), lumps=grain.noise(x*.009,z*.014);
          const field=1-smoothstep(76,145,Math.abs(dx+21*twist)+lumps*13);
          const core=1-smoothstep(19,52,Math.abs(dx-29*twist-8*lumps));
          const braid=(1-smoothstep(13,34,Math.abs(dx+34+26*pockets+7*lumps)))
            *smoothstep(-.35,.21,grain.noise(z*.005+8.1,12+side));
          const silt=field*smoothstep(.09,.82,Math.max(core,braid*.8)+stipple*.25);
          const grainMask=smoothstep(-.31,.50,.59*lumps+.41*stipple);
          const wash=k*field*(.34+.24*grainMask);
          const sediment=k*silt*(.53+.17*lumps);
          const gravel=(1-silt)*grainMask;
          C[n]=(C[n]*(1-wash)+(pebbles.r+(pale.r-pebbles.r)*gravel)*wash)*(1-sediment)+clay.r*sediment;
          C[n+1]=(C[n+1]*(1-wash)+(pebbles.g+(pale.g-pebbles.g)*gravel)*wash)*(1-sediment)+clay.g*sediment;
          C[n+2]=(C[n+2]*(1-wash)+(pebbles.b+(pale.b-pebbles.b)*gravel)*wash)*(1-sediment)+clay.b*sediment;
        }
      }
    }
  }

  /** Build the geometry of one chunk at a given step, with skirts. */
  private buildChunk(ch: Chunk, li: number): THREE.BufferGeometry {
    const step = STEPS[li], W = GRID + 1, H = this.w.heights;
    const n = CH / step + 1;
    const x0 = ch.cx * CH, z0 = ch.cz * CH;
    const tiles=this.insets.get(ch.cz*NCH+ch.cx);
    const inset=(x:number,z:number)=>!!tiles && !!this.w.relief?.has(z*GRID+x);
    const rim = [z0===0, z0+CH===GRID, x0===0, x0+CH===GRID];
    const road=li>0&&(rim.includes(true)||this.corridor.has(x0,z0,CH))?this.corridor.plan(x0,z0,CH,step,(x,z)=>
      inset(x,z)||!!this.w.tunnels.length&&this.holeTest((x+.5)*CELL-HALF,(z+.5)*CELL-HALF,H[z*W+x])):undefined;
    const vcount = (road?road.nodes.length/2+road.skirts.reduce((n,a)=>n+a.length,0):n * n + 4 * n)
      + (tiles?.length??0)*VERTICES_PER_TILE;
    const pos = new Float32Array(vcount * 3), nor = new Float32Array(vcount * 3), col = new Float32Array(vcount * 3), uv = new Float32Array(vcount * 2);
    let v = 0;
    const put = (gx: number, gz: number, dy: number) => {
      const gi = gz * W + gx;
      const x = gx * CELL - HALF, z = gz * CELL - HALF;
      pos[v * 3] = x; pos[v * 3 + 1] = H[gi] + dy; pos[v * 3 + 2] = z;
      nor[v * 3] = this.normals[gi * 3]; nor[v * 3 + 1] = this.normals[gi * 3 + 1]; nor[v * 3 + 2] = this.normals[gi * 3 + 2];
      col[v * 3] = this.colors[gi * 3]; col[v * 3 + 1] = this.colors[gi * 3 + 1]; col[v * 3 + 2] = this.colors[gi * 3 + 2];
      uv[v * 2] = x / 22; uv[v * 2 + 1] = z / 22;
      return v++;
    };
    const idx:number[]=road?road.indices:[];
    if(road){
      for(let k=0;k<road.nodes.length;k+=2)put(x0+road.nodes[k],z0+road.nodes[k+1],0);
    }else{
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) put(x0 + i * step, z0 + j * step, 0);
      const holes=li<=1&&this.w.tunnels.length>0;
      for(let j=0;j<n-1;j++)for(let i=0;i<n-1;i++){
        const a=j*n+i,b=a+1,c=a+n,d=c+1;
        if(tiles&&inset(x0+i,z0+j))continue;
        if(holes&&this.holeTest((x0+(i+.5)*step)*CELL-HALF,(z0+(j+.5)*step)*CELL-HALF,pos[a*3+1]))continue;
        idx.push(a,d,b,a,c,d);
      }
    }
    if(tiles){
      // A pinned cell is present in the regular and adaptive meshes alike.
      const corner=(x:number,z:number)=>{
        if(!road)return (z-z0)*n+x-x0;
        for(let k=0;k<road.nodes.length;k+=2){
          if(road.nodes[k]===x-x0&&road.nodes[k+1]===z-z0)return k/2;
        }
        throw new Error('missing inset corner');
      };
      for(const tile of tiles){
        const {ix:x,iz:z}=tile;
        const corners=[corner(x,z),corner(x,z+1),corner(x+1,z+1),corner(x+1,z)];
        v=insertTile(this.w,tile,v,corners,{pos,nor,col,uv,idx});
      }
    }
    // skirts
    const drop = -6 * step;
    const edge = (list: number[], flip: boolean) => {
      const base = v;
      for(const k of list)put((pos[k*3]+HALF)/CELL,(pos[k*3+2]+HALF)/CELL,drop);
      for (let k = 0; k < list.length - 1; k++) {
        const a = list[k], b = list[k + 1], c = base + k, d = base + k + 1;
        if (flip) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
      }
    };
    const top: number[] = [], bottom: number[] = [], left: number[] = [], right: number[] = [];
    for (let i = 0; i < n; i++) { top.push(i); bottom.push((n - 1) * n + i); left.push(i * n); right.push(i * n + n - 1); }
    // The world perimeter is welded to the backdrop and needs no skirt.
    (road?.skirts ?? [top,bottom,left,right]).forEach((ring,i)=>{
      if (!rim[i]) edge(ring,i===1||i===2);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos.subarray(0, v * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor.subarray(0, v * 3), 3));
    g.setAttribute('color', new THREE.BufferAttribute(col.subarray(0, v * 3), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv.subarray(0, v * 2), 2));
    g.setIndex(idx);
    g.computeBoundingSphere();
    g.boundingSphere!.radius += 10;
    if(road)this.tracks.set(g,road);
    return g;
  }

  /** Match the inner map even when its outermost chunks switch detail. */
  private buildOuter() {
    const mesh = new THREE.Mesh(terrainRim(this.w, this.colors, this.normals), this.material);
    mesh.receiveShadow = true;
    const escarpment=desertMesa(this.w.def.id,this.gfx.effects==='low');
    if(escarpment){
      const mesa=new THREE.Mesh(escarpment,this.material);
      mesa.name='Desert north caprock'; mesa.receiveShadow=true;
      mesh.add(mesa);
    }
    return mesh;
  }

  /** Pick LOD per chunk from camera distance. */
  update(camPos: THREE.Vector3, frustum: THREE.Frustum) {
    const minStep = this.gfx.terrainDetail;
    const minLi = minStep === 1 ? 0 : 1;
    const vd = this.gfx.viewDistance;
    this.farParts.length = 0;
    const box = new THREE.Box3();
    const tmpMin = new THREE.Vector3(), tmpMax = new THREE.Vector3();
    for (const ch of this.chunks) {
      const half = CH * CELL / 2;
      tmpMin.set(ch.center.x - half, ch.minY - 10, ch.center.z - half);
      tmpMax.set(ch.center.x + half, ch.maxY + 10, ch.center.z + half);
      box.set(tmpMin, tmpMax);
      const dx = Math.max(0, Math.abs(camPos.x - ch.center.x) - half), dz = Math.max(0, Math.abs(camPos.z - ch.center.z) - half);
      const dist = Math.hypot(dx, dz, Math.max(0, camPos.y - ch.maxY) * 0.5);
      const near = dist < vd + 1500;
      const inFrame = (near || ch.maxY >= -.5) && frustum.intersectsBox(box);
      ch.mesh.visible = near && inFrame;
      if (!inFrame) continue;
      if (!near) {
        const last = STEPS.length - 1;
        this.farParts.push(ch.levels[last] ??= this.buildChunk(ch, last));
        continue;
      }
      let li = dist < 450 ? 0 : dist < 1100 ? 1 : dist < 2600 ? 2 : dist < 5200 ? 3 : 4;
      // near the camera the mesh is always the full-resolution heightfield the physics uses, so vehicles
      // never sink into (or float over) a coarser surface; the reduced-detail setting only thins far chunks
      if (li > 0) li = Math.max(li, minLi);
      if (li !== ch.level) {
        if (!ch.levels[li]) ch.levels[li] = this.buildChunk(ch, li);
        ch.mesh.geometry = ch.levels[li]!;
        ch.level = li;
      }
    }
    this.distant.update(this.farParts);
    this.updateDesert?.();
    islandRoots.get(this.w)?.update(this);
    this.rocks.update(camPos, frustum);
    if (this.alpine) alpineContacts.get(this.w)?.(this, CH);
  }

  /**
   * While the water reflection renders, chunks lying wholly under water are left out: nothing of them is above
   * the surface to reflect, and far away the reflection's clip plane let their edge skirts through, which drew a
   * grid of lines over the open sea.
   */
  private mirrorHidden: Chunk[] = [];
  mirrorPass(on: boolean) {
    const trees = islandRoots.get(this.w);
    if (trees) {
      trees.detail.visible = !on;
      trees.mirror.value = on;
    }
    if (on) { for (const ch of this.chunks) if (ch.maxY < -0.5 && ch.mesh.visible) { ch.mesh.visible = false; this.mirrorHidden.push(ch); } }
    else { for (const ch of this.mirrorHidden) ch.mesh.visible = true; this.mirrorHidden.length = 0; }
  }

  /**
   * Height of the terrain surface as currently drawn (the chunk's active level of detail). Distant chunks
   * use coarser grids, so this differs from the physics height; vehicles there are shifted to sit on what is drawn.
   */
  renderedHeightAt(x: number, z: number): number {
    const gx = (x + HALF) / CELL, gz = (z + HALF) / CELL;
    if (gx < 0 || gz < 0 || gx >= GRID || gz >= GRID) return this.w.heightAt(x, z);
    const cx = Math.floor(gx / CH), cz = Math.floor(gz / CH);
    const ch = this.chunks[cz * NCH + cx];
    if (!ch || ch.level <= 0) return this.w.heightAt(x, z);
    const road=this.tracks.get(ch.mesh.geometry);
    if(road)return sampleCorridor(road,ch.mesh.geometry.attributes.position.array,gx,gz)??this.w.heightAt(x,z);
    const step = STEPS[ch.level], W = GRID + 1, H = this.w.heights;
    const sx = gx / step, sz = gz / step;
    const ix = Math.floor(sx), iz = Math.floor(sz), fx = sx - ix, fz = sz - iz;
    const x0 = ix * step, z0 = iz * step, x1 = Math.min(GRID, x0 + step), z1 = Math.min(GRID, z0 + step);
    const h00 = H[z0 * W + x0], h10 = H[z0 * W + x1], h01 = H[z1 * W + x0], h11 = H[z1 * W + x1];
    if (fx > fz) return h00 + fx * (h10 - h00) + fz * (h11 - h10);
    return h00 + fz * (h01 - h00) + fx * (h11 - h01);
  }

  dispose() {
    for (const ch of this.chunks) for (const g of ch.levels) g?.dispose();
    this.fallbackNormal?.dispose();
    this.material.dispose();
    if (coastSurfaces.get(this.w) === this.material) coastSurfaces.delete(this.w);
    this.rocks.dispose();
    this.distant.dispose();
    this.metro?.dispose();
    this.metroJunctions?.dispose();
    this.alpine?.dispose();
    this.quay?.dispose();
    this.strand?.dispose();
    for(const child of this.outer.children)if(child instanceof THREE.Mesh)child.geometry.dispose();
    this.outer.geometry.dispose(); // Shares the terrain material.
  }
}
