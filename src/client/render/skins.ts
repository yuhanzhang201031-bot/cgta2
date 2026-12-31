import {heritageJet} from '../heritageCatalog';
import {museumHeavy} from '../heavyCatalog';
import {surfaces,type Surface} from './atelier';
// Paint schemes and weathering for vehicle skins. Every skin is a camouflage texture plus a set of
// weathering amounts (dust, mud on the lower hull, rust streaks, chipped paint) applied in the shader from
// world-space position and the baked height of each vertex above the vehicle's base, so the same model and
// the same material code serve the hangar preview and the battle.
import * as THREE from 'three';
import { RNG } from '../../shared/noise';
import { SkinPattern } from '../../shared/skins';
import { VehicleDef, isAir, isNaval } from '../../shared/vehicles';
import { CAMO, PLAIN_CAMO, tileNoise, camoTexture } from './textures';
import { isLivery, liveryGroup, schemeFor, commemNation, type LiveryId, type Scheme } from '../../shared/liveries';
import { applyLiveryShader, liveryUniforms, liveryThumb, type LiveryGeo } from './liveryShader';
import { drawPilot } from './liveryArt';
import { drawCamo } from './camoGen';

export interface Weather { dust: number; mud: number; rust: number; chip: number }

/** How worn each scheme looks. */
const WEAR: Record<Exclude<SkinPattern,import('../../shared/kestrelPaintIds').KestrelPaint|LiveryId>, Weather> & Partial<Record<SkinPattern,Weather>> = {
  carrier35: { dust: .17, mud: 0, rust: 0, chip: .07 },
  factory: { dust: 0.3, mud: 0.35, rust: 0.05, chip: 0.15 },
  woodland: { dust: 0.35, mud: 0.45, rust: 0.05, chip: 0.2 },
  desert: { dust: 0.55, mud: 0.15, rust: 0.04, chip: 0.2 },
  winter: { dust: 0.2, mud: 0.4, rust: 0.05, chip: 0.25 },
  urban: { dust: 0.3, mud: 0.2, rust: 0.05, chip: 0.15 },
  veteran: { dust: 0.8, mud: 0.85, rust: 0.45, chip: 0.85 },
  dazzle: { dust: 0.15, mud: 0.25, rust: 0.2, chip: 0.1 },
  measure21: { dust: 0.15, mud: 0.25, rust: 0.2, chip: 0.1 },
  splinter: { dust: 0.15, mud: 0.2, rust: 0.12, chip: 0.1 },
  lowvis: { dust: 0.15, mud: 0.2, rust: 0.12, chip: 0.1 },
  weathered: { dust: 0.6, mud: 0.7, rust: 0.95, chip: 0.5 },
  aggressor: { dust: 0.2, mud: 0, rust: 0, chip: 0.1 },
  digital: { dust: 0.2, mud: 0, rust: 0, chip: 0.1 },
  nightgrey: { dust: 0.25, mud: 0, rust: 0, chip: 0.15 },
  // themes: show and commemorative finishes are kept clean
  anniv: { dust: 0.1, mud: 0, rust: 0, chip: 0.04 },
  display: { dust: 0.1, mud: 0, rust: 0, chip: 0.04 },
  ocean: { dust: 0.2, mud: 0, rust: 0, chip: 0.1 },
  fleet: { dust: 0.1, mud: 0.12, rust: 0.04, chip: 0.05 },
  arctic: { dust: 0.2, mud: 0.45, rust: 0.05, chip: 0.25 },
  dune: { dust: 0.65, mud: 0.18, rust: 0.04, chip: 0.2 },
  // V166 liveries: kept clean like the show finishes; the tiger and polar schemes wear a little
  polar: { dust: 0.2, mud: 0, rust: 0, chip: 0.1 }, tiger: { dust: 0.2, mud: 0, rust: 0, chip: 0.08 },
  // second round: ground / naval patterns wear like the field schemes, the anime paints stay clean
  'dig-wood': { dust: 0.35, mud: 0.4, rust: 0.04, chip: 0.18 }, 'dig-desert': { dust: 0.55, mud: 0.15, rust: 0.04, chip: 0.18 },
  woodland81: { dust: 0.35, mud: 0.45, rust: 0.05, chip: 0.2 }, blocks: { dust: 0.3, mud: 0.25, rust: 0.08, chip: 0.15 },
  'dig-navy': { dust: 0.12, mud: 0.2, rust: 0.12, chip: 0.08 },
  'ani-sora': { dust: 0.08, mud: 0.08, rust: 0, chip: 0.03 }, 'ani-sakura': { dust: 0.08, mud: 0.08, rust: 0, chip: 0.03 }, 'ani-yoru': { dust: 0.08, mud: 0.08, rust: 0, chip: 0.03 },
};

/** Colours of the non-factory schemes. */
const PAL: Partial<Record<SkinPattern, string[]>> = {
  woodland: ['#4c5a33', '#2b2e22', '#5e4731', '#1b1c18'],
  desert: ['#c4ab7c', '#a98e60', '#8e7651', '#d2bd92'],
  urban: ['#80858a', '#5b6065', '#a5a9ac', '#3c3f43'],
  dazzle: ['#a7b1b9', '#2d353f', '#66737f', '#45586b', '#c9d0d4'],
  measure21: ['#3d4b5e', '#38465a', '#435267', '#344054'],
  splinter: ['#737f87', '#4f5a62', '#929da3', '#3c454c'],
  lowvis: ['#50575d', '#4a5157', '#565d63', '#454b51'],
  aggressor: ['#93a5b6', '#5d7288', '#c2cbd3', '#3e5167'],
  digital: ['#9aa6b0', '#7a8894', '#b8c1c8', '#5d6b77'],
  nightgrey: ['#4c5258', '#474d53', '#51575d', '#43494f'],
  anniv: ['#1f3160', '#233668', '#1b2c57'],
  display: ['#b3202b', '#a91d27', '#bb2631'],
  ocean: ['#6585a3', '#3f5c7c', '#55728f'],
  fleet: ['#aab1b5', '#a2a9ae', '#b2b8bc'],
  arctic: ['#e3e7e8', '#9aa4aa', '#6e7a81', '#c9cfd2'],
  dune: ['#c8b083', '#8f704b', '#7b7452', '#b39a6c'],
  polar: ['#eef1f2', '#c3cbd0', '#8f9ba3', '#dfe4e7'],
};

function canvas(w: number, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function tex(c: HTMLCanvasElement, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

/** Draw blobs that wrap around the tile edges so the pattern tiles seamlessly. */
function wrapDraw(S: number, draw: (ox: number, oy: number) => void) { for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) draw(ox, oy); }

function blotches(g: CanvasRenderingContext2D, S: number, r: RNG, cols: string[], n: number, size: number, stretch = 1.5) {
  for (let k = 1; k < cols.length; k++) {
    g.fillStyle = cols[k];
    for (let i = 0; i < n; i++) {
      const x = r.next() * S, y = r.next() * S, rad = size * (0.5 + r.next() * 0.9);
      const pts: [number, number][] = [];
      for (let a = 0; a < 18; a++) { const ang = (a / 18) * Math.PI * 2, rr = rad * (0.62 + r.next() * 0.5); pts.push([Math.cos(ang) * rr * stretch, Math.sin(ang) * rr]); }
      wrapDraw(S, (ox, oy) => { g.beginPath(); pts.forEach(([px, py], j) => (j ? g.lineTo(x + px + ox, y + py + oy) : g.moveTo(x + px + ox, y + py + oy))); g.closePath(); g.fill(); });
    }
  }
}

function shards(g: CanvasRenderingContext2D, S: number, r: RNG, cols: string[], n: number, size: number) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = cols[1 + (i % (cols.length - 1))];
    const x = r.next() * S, y = r.next() * S, a0 = r.next() * Math.PI;
    const pts: [number, number][] = [];
    const k = 3 + r.int(0, 2);
    for (let j = 0; j < k; j++) { const ang = a0 + (j / k) * Math.PI * 2 + r.range(-0.3, 0.3), rr = size * r.range(0.4, 1.3); pts.push([Math.cos(ang) * rr * 1.8, Math.sin(ang) * rr * 0.7]); }
    wrapDraw(S, (ox, oy) => { g.beginPath(); pts.forEach(([px, py], j) => (j ? g.lineTo(x + px + ox, y + py + oy) : g.moveTo(x + px + ox, y + py + oy))); g.closePath(); g.fill(); });
  }
}

function grain(g: CanvasRenderingContext2D, S: number, seed: number, amt: number, family:Surface, pattern:SkinPattern) {
  const n = tileNoise(S, seed, 16, 4, 0.5), img = g.getImageData(0, 0, S, S),p=img.data;
  const show=pattern==='display'||pattern==='anniv';
  const sat=show?1:pattern==='ocean'?.91:surfaces[family].chroma;
  const dust=family==='ground',sea=family==='ship';
  // Work in swatch/display space during the existing grain pass. No per-pixel
  // GPU filter; custom decals, lamps and the HUD remain untouched.
  for (let i=0; i<S*S; i++){
    const k=i*4,r=p[k],green=p[k+1],b=p[k+2],v=.213*r+.715*green+.072*b;
    const f=1+amt*(n[i]-.5);
    const lift=show?0:Math.max(0,1-v/128)*(dust?10:6);
    p[k]=(v+(r-v)*sat)*f + lift*(dust?1.04:.86);
    p[k+1]=(v+(green-v)*sat)*f + lift;
    p[k+2]=(v+(b-v)*sat)*f + lift*(sea?1.27:1.08);
  }
  g.putImageData(img,0,0);
}

const texCache = new Map<string, THREE.Texture>();
/** Camouflage texture for a scheme; `base` is the vehicle's factory palette id. */
export function skinTexture(base: string, pattern: SkinPattern, ship: boolean, air = false): THREE.Texture {
  // Drydock paint should use the marine enamel atlas too. Previously the
  // land pattern fallback stamped conspicuous polygon blobs on factory
  // ships even though a dedicated marine painter was already available.
  if(ship&&pattern==='factory'&&!base.startsWith('sh'))return camoTexture(base);
  const key = `${base}:${pattern}:${ship}:${air}`;
  let t = texCache.get(key);
  if (t) return t;
  const S = 512, c = canvas(S), g = c.getContext('2d')!;
  const r = new RNG(key.length * 977 + base.charCodeAt(0) * 31 + pattern.charCodeAt(0));
  const fac = CAMO[base] ?? CAMO.grey;
  const plainBase = PLAIN_CAMO.includes(base) || ship;
  switch (pattern) {
    case 'carrier35': {
      g.fillStyle = '#a6b4be'; g.fillRect(0,0,S,S);
      blotches(g,S,r,['#a6b4be','#a1afb8','#aebbc2','#98a7b1'],3,112,1.8);
      break;
    }
    case 'factory': case 'veteran': case 'weathered': case 'winter': {
      g.fillStyle = fac[0]; g.fillRect(0, 0, S, S);
      if (air && base==='tomcatGrey') {
        // The photographed airframe reads as clean low-contrast gray, not a tiled digital pattern.
        g.fillStyle=fac[0];g.fillRect(0,0,S,S);
      } else if (!plainBase) blotches(g, S, r, fac, base === 'desert' || base === 'idf' ? 3 : 7, 70);
      else blotches(g, S, r, fac, 2, 90, 2.2);
      if (pattern === 'winter') {
        // hand-brushed whitewash with the base colour showing through where it wore off
        const wn = tileNoise(S, 404, 6, 4, 0.55), img = g.getImageData(0, 0, S, S);
        for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
          const i = y * S + x, streak = Math.sin((x + wn[i] * 60) * 0.21) * 0.08;
          const cover = wn[i] + streak > 0.42 ? 1 : (wn[i] + streak - 0.32) / 0.1;
          const w = Math.max(0, Math.min(1, cover)) * 0.92, v = 226 + wn[i] * 26;
          for (let k = 0; k < 3; k++) img.data[i * 4 + k] = img.data[i * 4 + k] * (1 - w) + (v - (k === 2 ? -4 : 0)) * w;
        }
        g.putImageData(img, 0, 0);
      }
      break;
    }
    case 'woodland': case 'desert': {
      const cols = PAL[pattern]!;
      g.fillStyle = cols[0]; g.fillRect(0, 0, S, S);
      blotches(g, S, r, cols, pattern === 'desert' ? 4 : 6, pattern === 'desert' ? 90 : 75, 1.9);
      break;
    }
    case 'urban': {
      // pixelated (digital) grey pattern built from clustered squares
      const cols = PAL.urban!;
      g.fillStyle = cols[0]; g.fillRect(0, 0, S, S);
      const n = tileNoise(64, 707, 4, 3, 0.6), n2 = tileNoise(64, 708, 8, 2, 0.5);
      const px = S / 64;
      for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
        const v = n[y * 64 + x] + (n2[y * 64 + x] - 0.5) * 0.25;
        g.fillStyle = v > 0.62 ? cols[3] : v > 0.52 ? cols[1] : v < 0.36 ? cols[2] : cols[0];
        g.fillRect(x * px, y * px, px, px);
      }
      break;
    }
    case 'dazzle': {
      // disruptive dazzle: big hard-edged shards in four tones
      const cols = PAL.dazzle!;
      g.fillStyle = cols[0]; g.fillRect(0, 0, S, S);
      shards(g, S, r, cols, 26, 120);
      break;
    }
    case 'splinter': {
      const cols = PAL.splinter!;
      g.fillStyle = cols[0]; g.fillRect(0, 0, S, S);
      shards(g, S, r, cols, 60, 60);
      break;
    }
    case 'aggressor': {
      const cols = PAL.aggressor!;
      g.fillStyle = cols[0]; g.fillRect(0, 0, S, S);
      shards(g, S, r, cols, 34, 85);
      break;
    }
    case 'digital': {
      // fine pixel pattern in three blue-greys, as worn by some modern fighters
      const cols = PAL.digital!;
      g.fillStyle = cols[0]; g.fillRect(0, 0, S, S);
      const n = tileNoise(128, 717, 6, 3, 0.6), n2 = tileNoise(128, 718, 16, 2, 0.5);
      const px = S / 128;
      for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
        const v = n[y * 128 + x] + (n2[y * 128 + x] - 0.5) * 0.3;
        g.fillStyle = v > 0.64 ? cols[3] : v > 0.53 ? cols[1] : v < 0.36 ? cols[2] : cols[0];
        g.fillRect(x * px, y * px, px, px);
      }
      break;
    }
    case 'nightgrey': {
      const cols = PAL.nightgrey!;
      g.fillStyle = cols[0]; g.fillRect(0, 0, S, S);
      blotches(g, S, r, cols, 2, 140, 2.5);
      break;
    }
    case 'anniv': case 'display': case 'fleet': {
      // solid show / commemorative paint with a faint mottle (the theme's art comes from the decals)
      const cols = PAL[pattern]!;
      g.fillStyle = cols[0]; g.fillRect(0, 0, S, S);
      blotches(g, S, r, cols, 3, 150, 2.5);
      break;
    }
    case 'ocean': {
      // two-tone sea scheme: soft-edged wave bands (period divides the tile so it repeats seamlessly)
      const cols = PAL.ocean!;
      const img = g.createImageData(S, S), A = new THREE.Color(cols[0]).convertLinearToSRGB(), B = new THREE.Color(cols[1]).convertLinearToSRGB(), C = new THREE.Color(cols[2]).convertLinearToSRGB();
      // Canvas takes sRGB bytes. Writing linear channels here used to decode
      // the same paint twice, turning marine blue into an almost black skin.
      const blend=new THREE.Color();
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const v = Math.sin((y / S) * Math.PI * 4 + Math.sin((x / S) * Math.PI * 2) * 1.6) + 0.35 * Math.sin((x / S) * Math.PI * 6);
        const k = Math.max(0, Math.min(1, (v + 0.15) * 3)), c = v > 0.9 ? C : blend.copy(A).lerp(B, k);
        const i = (y * S + x) * 4; img.data[i] = c.r * 255; img.data[i + 1] = c.g * 255; img.data[i + 2] = c.b * 255; img.data[i + 3] = 255;
      }
      g.putImageData(img, 0, 0);
      break;
    }
    // second round (V166): patterns from the gocamo port (camoGen.ts); colours and shares are ours
    case 'dig-wood': drawCamo(g, S, 'digital', ['#56693b', '#3b4a2a', '#76663f', '#23271c'], [0.45, 0.3, 0.15, 0.1], 7101); break;
    case 'dig-desert': drawCamo(g, S, 'digital', ['#c7b186', '#a58b60', '#8a714d', '#dccca6'], [0.45, 0.3, 0.15, 0.1], 7102); break;
    case 'woodland81': drawCamo(g, S, 'woodland', ['#687946', '#3e4a2c', '#6a5135', '#1e1f1a'], [0.35, 0.3, 0.2, 0.15], 7103); break;
    case 'blocks': drawCamo(g, S, 'blocks', ship ? ['#7c858c', '#5b646b', '#a1a8ad', '#3a4147'] : ['#7d858b', '#5c646a', '#a3a9ad', '#3b4146'], [0.4, 0.25, 0.2, 0.15], 7104); break;
    case 'dig-navy': drawCamo(g, S, 'digital', ['#4b5d78', '#36475f', '#6e7f95', '#2a3445'], [0.45, 0.3, 0.15, 0.1], 7105); break;
    case 'ani-sora': case 'ani-sakura': case 'ani-yoru': {
      // tanks and ships in the anime paints: the livery's colours in soft bands (the character art is a decal)
      const cols = pattern === 'ani-sora' ? ['#f2f4f6', '#67b9ec', '#e6ecf2', '#ffd34d'] : pattern === 'ani-sakura' ? ['#f7cfdc', '#fbf1f5', '#e0528a', '#f4bccd'] : ['#2a2560', '#3b2f78', '#231f52', '#8d7ee0'];
      g.fillStyle = cols[0]; g.fillRect(0, 0, S, S);
      blotches(g, S, r, cols.slice(0, 3), 3, 130, 2.6);
      g.fillStyle = cols[3];
      for (let i = 0; i < 26; i++) { const x = r.next() * S, y = r.next() * S, q = 3 + r.next() * 5; wrapDraw(S, (ox, oy) => { g.beginPath(); g.moveTo(x + ox, y + oy - q); g.lineTo(x + ox + q * 0.3, y + oy); g.lineTo(x + ox, y + oy + q); g.lineTo(x + ox - q * 0.3, y + oy); g.closePath(); g.fill(); g.beginPath(); g.moveTo(x + ox - q, y + oy); g.lineTo(x + ox, y + oy - q * 0.3); g.lineTo(x + ox + q, y + oy); g.lineTo(x + ox, y + oy + q * 0.3); g.closePath(); g.fill(); }); }
      break;
    }
    case 'polar': {
      // arctic splinter for aircraft: big white and pale grey shards with a few darker grey ones
      const cols = PAL.polar!;
      g.fillStyle = cols[0]; g.fillRect(0, 0, S, S);
      shards(g, S, r, [cols[0], cols[1], cols[3], cols[1], cols[2]], 30, 100);
      break;
    }
    case 'arctic': {
      const cols = PAL.arctic!;
      g.fillStyle = cols[0]; g.fillRect(0, 0, S, S);
      shards(g, S, r, [cols[0], cols[1], cols[2], cols[3]], 22, 95);
      break;
    }
    case 'dune': {
      // sand with earth and olive bands
      const cols = PAL.dune!;
      g.fillStyle = cols[0]; g.fillRect(0, 0, S, S);
      blotches(g, S, r, cols, 3, 95, 3.2);
      break;
    }
    case 'measure21': case 'lowvis': {
      const cols = PAL[pattern]!;
      g.fillStyle = cols[0]; g.fillRect(0, 0, S, S);
      blotches(g, S, r, cols, 3, 120, 2.5);
      break;
    }
  }
  // Reduce tiling contrast on grey skins. Directional colour boundaries are now painted
  // on the mesh, not cut through every body and tail by the same noisy square.
  if (air && pattern === 'factory' && ['raptor','stealthgrey','j20','flanker'].includes(base)) {
    if (base==='flanker') {
      g.fillStyle='#789ab1';g.fillRect(0,0,S,S);
      blotches(g,S,r,['#789ab1','#617f97','#8ba8b8','#7196ae'],5,114,2);
    } else {
      g.fillStyle = base==='raptor'?'#7d8a97':base==='j20'?'#687884':'#5d6771';
      g.globalAlpha=.67;g.fillRect(0,0,S,S);g.globalAlpha=1;
    }
  }
  grain(g, S, 5 + key.length, pattern === 'veteran' || pattern === 'weathered' ? 0.28 : 0.145,ship?'ship':air?'air':'ground',pattern);
  // panel seams (aircraft get theirs from the paint shader instead)
  g.strokeStyle = 'rgba(0,0,0,0.13)'; g.lineWidth = 1.5;
  if (!air) for (let i = 0; i < (ship ? 6 : 10); i++) { const p = r.int(0, S); g.beginPath(); g.moveTo(p, 0); g.lineTo(p, S); g.stroke(); g.beginPath(); g.moveTo(0, p); g.lineTo(S, p); g.stroke(); }
  t = tex(c);
  texCache.set(key, t);
  return t;
}

/** RGB grunge: r = blotchy dirt, g = fine speckle, b = vertical streaks. Linear, tileable. */
let grungeTex: THREE.Texture | null = null;
function grunge() {
  if (grungeTex) return grungeTex;
  const S = 256, c = canvas(S), g = c.getContext('2d')!, img = g.createImageData(S, S);
  const a = tileNoise(S, 901, 6, 5, 0.55), b = tileNoise(S, 902, 48, 3, 0.6), v = tileNoise(S, 903, 32, 3, 0.5), v2 = tileNoise(S, 904, 4, 3, 0.5);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x;
    // streaks: noise that varies across x quickly and along y slowly (sampled with a squashed y)
    const sy = Math.floor(y / 8) * S + x;
    img.data[i * 4] = a[i] * 255; img.data[i * 4 + 1] = b[i] * 255; img.data[i * 4 + 2] = Math.min(1, v[sy % (S * S)] * 0.75 + v2[i] * 0.4) * 255; img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  grungeTex = tex(c, false);
  grungeTex.colorSpace = THREE.NoColorSpace;
  return grungeTex;
}

/**
 * Inject weathering into a standard material. Needs the per-vertex `aH` attribute (height above the
 * vehicle base, baked when the model is built).
 */
export function weatherize(mat: THREE.MeshStandardMaterial, w: Weather, ship: boolean, mudColor: number) {
  const uni = {
    uGrunge: { value: grunge() }, uScale: { value: ship ? 0.035 : 0.45 },
    uDust: { value: w.dust }, uMud: { value: w.mud }, uRust: { value: w.rust }, uChip: { value: w.chip },
    uTop: { value: ship ? 3.0 : 1.5 }, uBot: { value: ship ? -0.5 : 0.1 },
    // sky light share: three applies scene.environmentIntensity, not material.envMapIntensity, to every material
    // lit by scene.environment, so the bright baked sky washed big flat grey ship sides out to near white
    uEnvK: { value: ship ? 0.3 : 0.39 },
    uMudCol: { value: new THREE.Color(mudColor) }, uDustCol: { value: new THREE.Color(ship ? 0xd8d6cf : 0xb7a585) },
  };
  mat.userData.weather = uni;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aH;\nvarying float vH;\nvarying vec3 vWPos; varying vec3 vBodyN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvH = aH;\nvBodyN = normal; vWPos = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform sampler2D uGrunge; uniform float uScale, uDust, uMud, uRust, uChip, uTop, uBot, uEnvK; uniform vec3 uMudCol, uDustCol;
varying float vH; varying vec3 vWPos; varying vec3 vBodyN;`)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse *= uEnvK; reflectedLight.indirectSpecular *= uEnvK;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{
  // Paint and accumulated dust must travel with the body, not the terrain.
  vec3 wN = normalize(vBodyN + vec3(0.00001));
  vec2 gp = abs(wN.y) > 0.7 ? vWPos.xz : (abs(wN.x) > abs(wN.z) ? vWPos.zy : vWPos.xy);
  vec3 gr = texture2D(uGrunge, gp * uScale).rgb;
  float fine = texture2D(uGrunge, gp * uScale * 4.3 + 0.37).g;
  // mud and grime build up low on the hull (or along the waterline)
  float low = clamp((uTop - vH) / max(0.01, uTop - uBot), 0.0, 1.0);
  float mud = smoothstep(0.3, 0.9, low * (0.55 + 0.9 * gr.r)) * uMud;
  diffuseColor.rgb = mix(diffuseColor.rgb, uMudCol * (0.75 + 0.5 * fine), mud);
  // overall dirt variation
  diffuseColor.rgb *= 1.0 - uDust * 0.3 * (gr.r - 0.35);
  // dust settles on upward faces
  diffuseColor.rgb = mix(diffuseColor.rgb, uDustCol, max(wN.y, 0.0) * uDust * 0.3 * gr.r);
  // rust and rain streaks run down vertical faces
  float vert = 1.0 - abs(wN.y);
  float st = texture2D(uGrunge, vec2(gp.x * uScale * 3.0, vWPos.y * uScale * 0.35)).b;
  float rust = smoothstep(0.5, 0.85, st) * vert * uRust;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.16, 0.08), rust * 0.7);
  // chipped paint: small flecks of bare metal
  float chip = step(1.0 - uChip * 0.1, fine) * (1.0 - mud);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.40, 0.39, 0.37), chip * 0.85);
  // Keep a skirt of contact shade even on presets with shadow maps disabled.
  diffuseColor.rgb *= mix(1.0, 0.81 - 0.21*low - 0.16*max(-wN.y,0.0), step(0.2, uScale));
  metalnessFactor = mix(metalnessFactor, 0.8, chip);
  roughnessFactor = clamp(roughnessFactor + (gr.r - 0.5) * 0.25 + mud * 0.3 - chip * 0.3 + rust * 0.2, 0.08, 1.0);
}`);
  };
  mat.customProgramCacheKey = () => 'sh-weather3';
  return mat;
}

const matCache = new Map<string, THREE.MeshStandardMaterial>();
const MUD_GROUND = 0x4a3c2c, MUD_SHIP = 0x3a3a34;

/** The painted (camouflage) material of a vehicle in a skin. */
export function skinMaterial(def: VehicleDef, skin: SkinPattern): THREE.MeshStandardMaterial {
  const key = `${def.id}:${skin}`;
  let m = matCache.get(key);
  if (m) return m;
  if (isAir(def.cls)) { m = airPaint(def, skin); matCache.set(key, m); return m; }
  const ship = isNaval(def.cls);
  // ships: matte haze-grey paint (low metalness, so the sky reflection does not wash the hull out to white)
  const p=ship?surfaces.ship:surfaces.ground;
  m = new THREE.MeshStandardMaterial({ map:skinTexture(def.camo,skin,ship),roughness:p.rough,metalness:p.metal,vertexColors:true,envMapIntensity:p.reflection });
  m.color.setScalar(p.coat);
  weatherize(m, WEAR[skin] ?? WEAR.factory, ship, ship ? MUD_SHIP : skin === 'winter' ? 0x5a5650 : MUD_GROUND);
  m.userData.skinSlot = true;
  matCache.set(key, m);
  return m;
}

/** Running gear, gun metal and rubber pick up the same dirt as the paint of the skin they are worn with. */
export function wornMaterial(base: THREE.Material, def: VehicleDef, skin: SkinPattern): THREE.Material {
  if (!(base as THREE.MeshStandardMaterial).isMeshStandardMaterial || (base as THREE.MeshStandardMaterial).transparent) return base;
  const key = `${base.uuid}:${def.id}:${skin}`;
  let m = matCache.get(key);
  if (m) return m;
  const ship = isNaval(def.cls);
  m = (base as THREE.MeshStandardMaterial).clone();
  const w = WEAR[skin] ?? WEAR.factory;
  weatherize(m, { dust: w.dust * 0.8, mud: Math.min(1, w.mud * 1.2), rust: w.rust * 0.6, chip: 0 }, ship, ship ? MUD_SHIP : MUD_GROUND);
  m.userData.wornOf = base.uuid;
  matCache.set(key, m);
  return m;
}

function paintBase(def: VehicleDef, skin: SkinPattern) {
  return def.id === 'f4e' && skin === 'factory' ? 'grey' : def.camo;
}

const swatchCache = new Map<string, string>();
/** Small image of a scheme's paint (for the skin picker buttons). */
export function skinSwatch(def: VehicleDef, skin: SkinPattern): string {
  const key = `${def.id}:${skin}`;
  let u = swatchCache.get(key);
  if (u) return u;
  const lv = isAir(def.cls) && isLivery(skin) ? schemeFor(skin, def.id) : null;
  const src = lv ? liveryThumb(lv) : skinTexture(paintBase(def, skin), skin, isNaval(def.cls), isAir(def.cls)).image as HTMLCanvasElement;
  const c = canvas(96, 48), g = c.getContext('2d')!;
  if (lv) g.drawImage(src, 0, 0); else g.drawImage(src, 0, 0, 256, 128, 0, 0, 96, 48);
  // anime liveries show their pilot's face in the corner of the button
  if (isLivery(skin) && liveryGroup(skin) === 'anime') drawPilot(g, skin.slice(4) as 'sora' | 'sakura' | 'yoru', 80, 17, 10.5, 1, false);
  if (skin==='carrier35') {
    g.fillStyle='#263e52';g.fillRect(0,0,96,48);
    g.save();g.translate(48,24);g.scale(1,.83);
    for (const side of [-1,1]) {
      g.save();g.scale(1,side);g.fillStyle='#d8e9ef';g.beginPath();
      for(const [x,y] of [[-38,0],[-26,4],[-18,5],[-14,9],[-7,9],[12,26],[19,26],[18,8],[20,8],[31,16],[37,16],[32,6],[36,5],[36,0]])g.lineTo(x,y);
      g.fill();g.restore();
    }
    g.fillStyle='#6f8ba0';g.beginPath();g.ellipse(-16,0,8,2.5,0,0,Math.PI*2);g.fill();g.restore();
  }
  u = c.toDataURL('image/png');
  swatchCache.set(key, u);
  return u;
}

/**
 * Aircraft paint: the scheme's colours plus panel lines, access-panel outlines and fastener rows drawn in the
 * shader from the airframe's own coordinates, a slightly glossier finish on top, exhaust soot around the
 * tail and faint streaks running aft on the underside. No mud or rust: aircraft are kept clean.
 */
// Discrete satin finishes for the museum roster. The stock air atlas
// repeats mottled triangles at this scale, obscuring clean continuous shells.
const museumFinish:Record<string,[number,number,number,number,number]>={
 meteorf8:[193,201,204,.38,.47],mirage3c:[167,184,194,.46,.41],
 t4:[143,157,164,.43,.39],h6k:[193,196,195,.61,.29],h6n:[165,172,175,.64,.27],
 tu22m:[178,181,183,.54,.35],b1a:[235,234,225,.40,.20],b1b:[113,123,130,.64,.30],
 b2:[83,92,100,.69,.23],b21:[163,169,174,.71,.19]
};
function museumTexture(id:string){
 const key='museum-solid:'+id,existing=texCache.get(key);if(existing)return existing;
 const [r,g,b]=museumFinish[id],N=128,c=canvas(N),p=c.getContext('2d')!,im=p.createImageData(N,N);
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
  const a=4*(x+y*N),u=(x/N)*Math.PI*2,v=(y/N)*Math.PI*2;
  const n=Math.sin(u)*Math.cos(v*2)*1.9+Math.sin(u*11+Math.sin(v*9))*1.2;
  im.data[a]=r+n;im.data[a+1]=g+n;im.data[a+2]=b+n;im.data[a+3]=255;
 }
 p.putImageData(im,0,0);const t=tex(c);texCache.set(key,t);return t;
}
export function airPaint(def: VehicleDef, skin: SkinPattern, override?: Scheme): THREE.MeshStandardMaterial {
  // V166 liveries with a colour layout are painted in the shader from the airframe's own coordinates (no texture)
  const lv = override ?? (isLivery(skin) ? schemeFor(skin, def.id) : null);
  const show = skin === 'anniv' || skin === 'display' || !!lv;
  const museum=skin==='factory'&&(museumHeavy(def.id)||heritageJet(def.id))?museumFinish[def.id]:null;
  const m = new THREE.MeshStandardMaterial({ map: lv ? liveryMap(def, skin, lv, !!override) : museum?museumTexture(def.id):skinTexture(paintBase(def, skin), skin, false, true), roughness: lv ? lv.rough ?? 0.4 : museum?museum[3]: skin === 'nightgrey' ? 0.72 : show ? 0.42 : surfaces.air.rough, metalness: lv ? lv.metal ?? 0.12 : museum?museum[4]:skin === 'anniv' ? 0.22 : surfaces.air.metal, envMapIntensity: surfaces.air.reflection, vertexColors: true });
  // military greys are darker than their swatches suggest in full sun; show paint is glossier and brighter
  m.color.setScalar(show ? 0.92 : surfaces.air.coat);
  const L = def.size;
  const w = WEAR[skin] ?? WEAR.factory;
  const uni = { uGrunge: { value: grunge() }, uL: { value: L }, uDirt: { value: (show ? 0.15 : 0.35) + w.dust * 0.6 }, uLine: { value: lv ? lv.line ?? 0.26 : skin === 'nightgrey' ? 0.3 : show ? 0.28 : 0.42 }, uEnvK: { value: .58 } };
  const lvUni = lv ? liveryUniforms() : null;
  if (lvUni) { m.userData.livery = lvUni; m.userData.liveryScheme = lv; }
  m.onBeforeCompile = (sh) => {
    if (lv && lvUni) applyLiveryShader(sh, lv, lvUni);
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vObj; varying vec3 vObjN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position; vObjN = normal;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform sampler2D uGrunge; uniform float uL, uDirt, uLine, uEnvK;
varying vec3 vObj; varying vec3 vObjN;
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
// distance-to-line mask with screen-space anti-aliasing
float gl1(float v, float w) {
  float d = abs(fract(v)-0.5), fw = max(0.0001,fwidth(v));
  return (1.0-smoothstep(w*0.2,w*0.65+fw*0.56,d))*min(1.0,w*1.7/fw);
}`)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse *= uEnvK; reflectedLight.indirectSpecular *= uEnvK;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{
  vec3 n = abs(normalize(vObjN));
  // the two coordinates running across the surface: panels follow the frame stations (z) and the
  // longerons / spar lines (x or y, whichever lies in the surface)
  vec2 q = n.y > max(n.x, n.z) ? vObj.xz : (n.x > n.z ? vObj.zy : vObj.xy);
  float alongZ = n.z > max(n.x, n.y) ? 0.0 : 1.0;
  vec2 cell = vec2(1.6, 1.05);
  vec2 qc = q / cell;
  vec2 id = floor(qc);
  // stagger alternate rows so seams do not line up into a grid
  qc.x += h21(vec2(id.y, 3.0)) * 0.5;
  id = floor(qc);
  float seam = max(gl1(qc.x + 0.5, 0.012), gl1(qc.y + 0.5, 0.018));
  // access panels: some cells carry an inset rectangle outline
  vec2 f = fract(qc);
  float hasP = step(0.72, h21(id + 7.3));
  vec2 inset = abs(f - 0.5);
  float pr = 0.32 + 0.1 * h21(id + 1.7);
  float panel = hasP * (1.0 - smoothstep(0.004, 0.012 + fwidth(f.x) * 1.5, abs(max(inset.x, inset.y * 1.3) - pr)));
  // fastener rows along the seams
  float riv = (1.0-smoothstep(0.022,0.045,abs(fract(qc.y*7.0)-0.5)))
              * (1.0-smoothstep(0.001,0.012,abs(fract(qc.x)-0.47)))
              * (1.0-smoothstep(0.002,0.015,fwidth(qc.y)));
  float line = max(seam * alongZ + seam * (1.0 - alongZ) * 0.8, panel * 0.8);
  line *= 1.0 - smoothstep(0.09, 0.42, max(fwidth(q.x),fwidth(q.y)));
  diffuseColor.rgb *= 0.79 * (1.0 - uLine * line - riv * 0.06);
  roughnessFactor = clamp(roughnessFactor + line * 0.15, 0.05, 1.0);
  // grime: blotchy variation, soot around the tail, streaks aft on the lower surfaces
  vec3 gr = texture2D(uGrunge, q * 0.08).rgb;
  float tail = 1.0 - smoothstep(-uL * 0.5, -uL * 0.32, vObj.z);
  float under = 1.0 - smoothstep(-0.6, 0.1, vObjN.y);
  float streak = texture2D(uGrunge, vec2(vObj.x * 0.6, vObj.z * 0.05)).b;
  float soot = tail * (0.45 + 0.35 * gr.r) + under * smoothstep(0.55, 0.9, streak) * 0.25;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.12, 0.11), clamp(soot * uDirt, 0.0, 0.6));
  diffuseColor.rgb *= 1.0 - uDirt * 0.12 * (gr.r - 0.4);
  roughnessFactor = clamp(roughnessFactor + soot * 0.25 - max(vObjN.y, 0.0) * 0.08, 0.05, 1.0);
}`);
  };
  const lvKey = lv ? `:lv:${override ? 'private' : skin}:${skin === 'commem' ? commemNation(def.id) : ''}` : '';
  m.customProgramCacheKey = () => 'air-paint2' + lvKey;
  m.userData.skinSlot = true;
  return m;
}

/** A livery's swatch as a texture: the material's nominal map (the shader paints the livery itself, see liveryShader.ts). */
function liveryMap(def: VehicleDef, skin: SkinPattern, lv: Scheme, priv = false) {
  const key = `lv:${priv ? 'private' : skin}:${skin === 'commem' ? commemNation(def.id) : ''}`;
  let t = texCache.get(key);
  if (!t) { t = tex(liveryThumb(lv)); texCache.set(key, t); }
  return t;
}

/** Set the per-aircraft geometry numbers of a livery material (see liveryBake.ts). */
export function setLiveryGeo(m: THREE.Material, geo: LiveryGeo) {
  const u = m.userData.livery as ReturnType<typeof liveryUniforms> | undefined;
  if (!u) return;
  u.uLvW0.value.set(...geo.w0); u.uLvW1.value.set(...geo.w1); u.uLvF0.value.set(...geo.f0);
  m.userData.liveryGeo = geo; // for the CPU gallery (ortho.ts), which colours vertices instead of running the shader
}

/** The private skin's paint (privateSkin.ts): its own colour layout, built on this device only. */
export function privatePaint(def: VehicleDef, scheme: Scheme): THREE.MeshStandardMaterial {
  const key = `${def.id}:private`;
  let m = matCache.get(key);
  if (!m) { m = airPaint(def, 'factory', scheme); matCache.set(key, m); }
  return m;
}
