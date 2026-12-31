// Procedurally generated textures (no external image assets).
import * as THREE from 'three';
import { RNG } from '../../shared/noise';

/** Tileable multi-octave value noise in [0,1], size x size. */
export function tileNoise(size: number, seed: number, baseCells = 8, octaves = 5, gain = 0.5): Float32Array {
  const out = new Float32Array(size * size);
  const r = new RNG(seed);
  let amp = 1, total = 0;
  for (let o = 0; o < octaves; o++) {
    const cells = baseCells << o;
    const lat = new Float32Array(cells * cells);
    for (let i = 0; i < lat.length; i++) lat[i] = r.next();
    const sc = cells / size;
    for (let y = 0; y < size; y++) {
      const fy = y * sc, iy = Math.floor(fy), ty = fy - iy, sy = ty * ty * (3 - 2 * ty);
      const y0 = iy % cells, y1 = (iy + 1) % cells;
      for (let x = 0; x < size; x++) {
        const fx = x * sc, ix = Math.floor(fx), tx = fx - ix, sx = tx * tx * (3 - 2 * tx);
        const x0 = ix % cells, x1 = (ix + 1) % cells;
        const a = lat[y0 * cells + x0], b = lat[y0 * cells + x1], c = lat[y1 * cells + x0], d = lat[y1 * cells + x1];
        out[y * size + x] += amp * ((a + (b - a) * sx) + ((c + (d - c) * sx) - (a + (b - a) * sx)) * sy);
      }
    }
    total += amp; amp *= gain;
  }
  for (let i = 0; i < out.length; i++) out[i] /= total;
  return out;
}

function canvas(w: number, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

function tex(c: HTMLCanvasElement, srgb = true, repeat = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

/** Normal map from a tileable height field. */
export function normalMapFromHeight(h: Float32Array, size: number, strength: number) {
  const c = canvas(size), g = c.getContext('2d')!, img = g.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const l = h[y * size + ((x - 1 + size) % size)], rr = h[y * size + ((x + 1) % size)];
    const u = h[((y - 1 + size) % size) * size + x], d = h[((y + 1) % size) * size + x];
    let nx = (l - rr) * strength, ny = (u - d) * strength, nz = 1;
    const len = Math.hypot(nx, ny, nz); nx /= len; ny /= len; nz /= len;
    const i = (y * size + x) * 4;
    img.data[i] = (nx * 0.5 + 0.5) * 255; img.data[i + 1] = (ny * 0.5 + 0.5) * 255; img.data[i + 2] = (nz * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return tex(c, false);
}

const cache = new Map<string, THREE.Texture>();
const memo = <T extends THREE.Texture>(k: string, f: () => T): T => { let t = cache.get(k) as T | undefined; if (!t) { t = f(); cache.set(k, t); } return t; };

/** Grayscale detail texture for terrain (multiplied with vertex colour). */
export const terrainDetail = () => memo('terrainDetail', () => {
  const S = 256, n = tileNoise(S, 11, 8, 5, 0.55), n2 = tileNoise(S, 12, 32, 3, 0.5);
  const c = canvas(S), g = c.getContext('2d')!, img = g.createImageData(S, S);
  for (let i = 0; i < S * S; i++) { const v = 150 + (n[i] - 0.5) * 120 + (n2[i] - 0.5) * 70; img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = Math.max(0, Math.min(255, v)); img.data[i * 4 + 3] = 255; }
  g.putImageData(img, 0, 0);
  const t = tex(c, false); t.colorSpace = THREE.NoColorSpace; return t;
});

export const terrainNormal = () => memo('terrainNormal', () => normalMapFromHeight(tileNoise(256, 13, 16, 4, 0.55), 256, 3));

export const waterNormals = () => memo('waterNormals', () => {
  const S = 256; const h = new Float32Array(S * S);
  const r = new RNG(77);
  const waves: [number, number, number, number][] = [];
  for (let i = 0; i < 24; i++) { const kx = r.int(-9, 9), ky = r.int(-9, 9); if (!kx && !ky) continue; waves.push([kx, ky, 1 / Math.hypot(kx, ky) ** 1.2, r.next() * 6.28]); }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let v = 0; for (const [kx, ky, a, p] of waves) v += a * Math.sin(((kx * x + ky * y) / S) * Math.PI * 2 + p); h[y * S + x] = v; }
  const n = tileNoise(S, 78, 16, 3, 0.5);
  for (let i = 0; i < h.length; i++) h[i] = h[i] * 0.35 + n[i] * 1.2;
  return normalMapFromHeight(h, S, 2.2);
});

/** Camouflage schemes for vehicles. */
export const CAMO: Record<string, string[]> = {
  swanPorcelain: ['#e9e9e1','#e3e6e5','#f2f0ea','#d6dce0'],
  tomcatGrey: ['#8d9499','#91999e','#899196','#90979b'],
  coastSilver: ['#8c9ba5', '#94a4b2', '#8a959e', '#829199'],
  coastBlue: ['#6e8290', '#748995', '#687e8e', '#687c8a'],
  coastGrey: ['#a8afb1', '#a2a9ab', '#9da5a9', '#a6afb4'],
  shOchre: ['#9a6b39','#ad793b','#ce9e59','#ba8240'],
  shRescue: ['#9b352e','#ab4137','#af4a40','#8f3029'],
  shSurvey: ['#205658','#2d6866','#367674','#275b57'],
  shSupply: ['#303f59','#364762','#405370','#354764'],
  shReef: ['#244a5c','#35586e','#416374','#54778a'],
  shIce: ['#628a9c', '#6f98a8', '#608494', '#527b92'],
  shInk: ['#394b60', '#3d5367', '#314052', '#435971'],
  shMist: ['#b2bdbd', '#a6afaf', '#bdc7cc', '#a2afb9'],
  shSlate: ['#515966', '#424b53', '#656e7a', '#494f5a'],
  desert: ['#b49a6c', '#a58a5c', '#c4ab7e', '#9a8257'], nato3: ['#4a5638', '#2d3324', '#5b4a35', '#1d1f1a'], russian: ['#56603f', '#454f32', '#6a6a48', '#3b3a2b'],
  pladigital: ['#6a704c', '#4f5a3c', '#8a8662', '#3a3e2c'], jgsdf: ['#5b6142', '#3f3a2c', '#6b5b3c', '#4d5a3a'], korea: ['#5a6040', '#3a4030', '#6c5a40', '#2a2a22'],
  idf: ['#9a9270', '#8c8462', '#a49c7a', '#837b5b'], italy: ['#7a6b48', '#5a5a3a', '#8c7b55', '#4c4a32'], sweden: ['#4f5a3e', '#33392a', '#5d6a4e', '#262a22'],
  grey: ['#8a9096', '#7e858c', '#959ba1', '#737a80'], raptor: ['#8e959a', '#7d8489', '#9aa1a6', '#727a80'], stealthgrey: ['#7c8186', '#71767b', '#868b90', '#6a6f74'],
  eagle: ['#7d858c', '#6f777e', '#8a9298', '#646b72'], navy: ['#9aa2a8', '#8d959c', '#a8b0b5', '#838b92'], rafale: ['#6f777d', '#5f666c', '#7a8288', '#545a60'],
  mirage: ['#8a9bab', '#7a8b9b', '#98a8b7', '#6f8090'], su57: ['#8fa3b2', '#6e8290', '#a9b9c4', '#5a6c78'], flanker: ['#9fb4c4', '#7f98aa', '#b9c9d4', '#6e8798'],
  foxhound: ['#a4abb0', '#959ca1', '#b0b6ba', '#8a9196'], j20: ['#7a8288', '#6c747a', '#868e94', '#62696f'], pla: ['#8a96a0', '#7a8690', '#98a3ac', '#6e7a84'],
  navygrey: ['#7d868d', '#737c83', '#879097', '#6a7279'], ijngrey: ['#6f7478', '#666b6f', '#787d81', '#5e6367'], plangrey: ['#8f9da9', '#88939d', '#99a7b1', '#7c8994'],
  baltic: ['#a3a8ab', '#9a9fa2', '#acb1b4', '#959a9d'], frgrey: ['#7f8a94', '#76818b', '#89949e', '#6d7882'], rngrey: ['#9ca3a8', '#92999e', '#a6adb2', '#8a9196'],
  itgrey: ['#a2a8ad', '#989ea3', '#acb2b7', '#8f959a'],
  phantom: ['#7d7556', '#4e5a3c', '#8c7a58', '#3f4a32'],
  ms21: ['#5b6670', '#535e68', '#64707a', '#4c5660'], rusgrey: ['#7b858f', '#717b85', '#858f99', '#68727c'], jmsdf: ['#8e969c', '#848c92', '#98a0a6', '#7b8389'], fremm: ['#949a9e', '#8a9094', '#9ea4a8', '#81878b'],
};
export const PLAIN_CAMO = ['swanPorcelain','grey', 'raptor', 'stealthgrey', 'eagle', 'navy', 'navygrey', 'ijngrey', 'plangrey', 'foxhound', 'j20', 'pla', 'baltic', 'itgrey', 'frgrey', 'rngrey', 'ms21', 'rusgrey', 'jmsdf', 'fremm'];

// A small marine-paint tile. Staggered patch repairs, fine vertical wash,
// seam glints and tiny streaks survive side-on views without repeating a
// conspicuous checkerboard of land camouflage down a long ship's side.
const marinePaint=new Set(['navygrey','ijngrey','plangrey','baltic','frgrey','rngrey','itgrey','ms21','rusgrey','jmsdf','fremm','coastSilver','coastBlue','coastGrey']);
function seaEnamel(c:HTMLCanvasElement,key:string,colours:string[]) {
  const size=c.width, g=c.getContext('2d')!;
  let seed=0;
  for(const ch of key)seed=(seed*131+ch.charCodeAt(0))>>>0;
  const rng=new RNG(seed);
  const metal=tileNoise(size,seed+2,7,5,.54);
  g.fillStyle=colours[0];g.fillRect(0,0,size,size);
  const im=g.getImageData(0,0,size,size);
  const runs=new Float32Array(size);
  for(let x=0;x<size;x++)runs[x]=rng.next()*2-1;
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=x+y*size;
    const grain=(rng.next()-.5)*.039;
    const streak=.013*runs[x]+.008*runs[(x+1)%size]+.003*runs[(x+size-1)%size];
    const f=1.017+grain+streak+(.154*(metal[i]-.5));
    for(let k=0;k<3;k++)im.data[i*4+k]*=f;
  }
  g.putImageData(im,0,0);
  for(let y=0;y<size;y+=16){
    const offset=rng.int(0,52);
    for(let x=offset-64;x<size;x+=64) {
      g.fillStyle=colours[rng.next()>.5?1:2];g.globalAlpha=.08+rng.next()*.18;
      g.fillRect(x,y,64,16);g.globalAlpha=1;
      g.fillStyle='rgba(28,41,51,.089)';g.fillRect(x,y,.74,16);
      g.fillStyle='rgba(237,235,219,.057)';g.fillRect(x+.81,y,.79,16);
    }
    g.fillStyle='rgba(27,37,45,.064)';g.fillRect(0,y,size,.8);
    g.fillStyle='rgba(217,231,240,.045)';g.fillRect(0,y+1,size,.72);
  }
  for(let i=0;i<90;i++){
    const x=rng.next()*size,y=rng.next()*size;
    const ht=1.8+rng.next()*19;
    const trail=g.createLinearGradient(x,y,x,y+ht);
    trail.addColorStop(0,i%2?'rgba(63,48,29,.133)':'rgba(234,232,216,.121)');
    trail.addColorStop(1,'rgba(36,62,76,0)');
    g.fillStyle=trail;g.fillRect(x,y,.35+rng.next()*1.43,ht);
  }
  return tex(c);
}

export const camoTexture = (key: string) => memo('camo:' + key, () => {
  const cols = CAMO[key] ?? CAMO.grey;
  const S = 256, c = canvas(S), g = c.getContext('2d')!;
  if(marinePaint.has(key))return seaEnamel(c,key,cols);
  const r = new RNG(key.length * 131 + key.charCodeAt(0));
  g.fillStyle = cols[0]; g.fillRect(0, 0, S, S);
  const blotch = key === 'desert' || key === 'idf' || PLAIN_CAMO.includes(key) ? 0.35 : 1;
  for (let k = 1; k < cols.length; k++) {
    g.fillStyle = cols[k];
    for (let i = 0; i < 9 * blotch; i++) {
      const x = r.next() * S, y = r.next() * S, rad = 18 + r.next() * 40;
      g.beginPath();
      for (let a = 0; a < 14; a++) { const ang = (a / 14) * Math.PI * 2, rr = rad * (0.6 + r.next() * 0.6); const px = x + Math.cos(ang) * rr * 1.5, py = y + Math.sin(ang) * rr; a ? g.lineTo(px, py) : g.moveTo(px, py); }
      g.closePath(); g.fill();
    }
  }
  // grime and panel noise
  const n = tileNoise(S, 5 + key.length, 16, 4, 0.5), img = g.getImageData(0, 0, S, S);
  for (let i = 0; i < S * S; i++) { const f = 0.88 + n[i] * 0.22; for (let k = 0; k < 3; k++) img.data[i * 4 + k] = Math.min(255, img.data[i * 4 + k] * f); }
  g.putImageData(img, 0, 0);
  g.strokeStyle = 'rgba(0,0,0,0.12)'; g.lineWidth = 1;
  for (let i = 0; i < 10; i++) { const p = r.int(0, S); g.beginPath(); g.moveTo(p, 0); g.lineTo(p, S); g.stroke(); g.beginPath(); g.moveTo(0, p); g.lineTo(S, p); g.stroke(); }
  return tex(c);
});

/** Building facade with windows. Rows of lit/unlit panes. */
/** Adobe facade (desert mudhouses): small deep-set windows with timber lintels, some shuttered, some walls blind.
 * One 4 × 2 tile spans 14 m × 6.4 m of wall (env.ts FACADE.mud), so the pattern repeats less often; the same list
 * drives the night glow. */
function mudWindows(S: number) {
  const r = new RNG(9137), out: { x: number; y: number; w: number; h: number; lit: boolean; shut: boolean; glow: boolean }[] = [];
  const cw = S / 4, rh = S / 2;
  for (let y = 0; y < 2; y++) for (let x = 0; x < 4; x++) {
    const blind = r.chance(0.32), shut = r.chance(0.3), lit = r.chance(0.2), glow = lit || r.chance(0.1);
    const ww = cw * (0.42 + r.next() * 0.18), wh = rh * (0.34 + r.next() * 0.08);
    const wx = x * cw + (cw - ww) * (0.35 + r.next() * 0.3), wy = y * rh + rh * 0.3;
    if (!blind) out.push({ x: wx, y: wy, w: ww, h: wh, lit, shut, glow: glow && !shut });
  }
  return out;
}
export type FacadeStyle = 'office' | 'apartment' | 'house' | 'industrial' | 'plain' | 'mud';
export const facadeTexture = (style: FacadeStyle) => memo('facade:' + style, () => {
  const S = 256, c = canvas(S), g = c.getContext('2d')!;
  const r = new RNG(style.length * 77);
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, S, S);
  const n = tileNoise(S, 40 + style.length, 8, 4, 0.5); const img = g.getImageData(0, 0, S, S);
  for (let i = 0; i < S * S; i++) { const f = 0.86 + n[i] * 0.16; for (let k = 0; k < 3; k++) img.data[i * 4 + k] *= f; }
  g.putImageData(img, 0, 0);
  if (style === 'plain') return tex(c);
  if (style === 'mud') {
    // hand-plastered wall: broad soft blotches and a few hairline cracks over the base noise
    const rm = new RNG(4411);
    for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(${rm.chance(.5) ? '255,248,235' : '120,95,70'},${0.04 + rm.next() * 0.06})`; g.beginPath(); g.ellipse(rm.next() * S, rm.next() * S, 8 + rm.next() * 30, 6 + rm.next() * 20, rm.next() * 3, 0, Math.PI * 2); g.fill(); }
    g.strokeStyle = 'rgba(90,70,50,0.25)'; g.lineWidth = 1;
    for (let i = 0; i < 5; i++) { let x = rm.next() * S, y = rm.next() * S; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (rm.next() - .5) * 18; y += 4 + rm.next() * 8; g.lineTo(x, y); } g.stroke(); }
    for (const w of mudWindows(S)) {
      g.fillStyle = 'rgba(80,58,36,0.38)'; g.fillRect(w.x - 3, w.y - 3, w.w + 6, w.h + 7);            // shadowed reveal
      g.fillStyle = w.shut ? '#6a4a2e' : w.lit ? '#c9b98a' : '#26221e'; g.fillRect(w.x, w.y, w.w, w.h);
      if (w.shut) { g.fillStyle = 'rgba(0,0,0,0.28)'; for (let k = 1; k < 6; k++) g.fillRect(w.x, w.y + w.h * k / 6, w.w, 1.5); g.fillRect(w.x + w.w / 2 - .75, w.y, 1.5, w.h); }
      else { g.fillStyle = 'rgba(60,40,25,0.55)'; g.fillRect(w.x + w.w / 2 - 1, w.y, 2, w.h); }         // mullion
      g.fillStyle = '#5c3f26'; g.fillRect(w.x - 4, w.y - 7, w.w + 8, 5);                              // timber lintel
      g.fillStyle = 'rgba(255,245,225,0.35)'; g.fillRect(w.x - 3, w.y + w.h + 2, w.w + 6, 3);           // sill
    }
    return tex(c);
  }
  const cols = style === 'office' ? 8 : style === 'apartment' ? 4 : style === 'industrial' ? 3 : 2;
  const rows = style === 'office' ? 8 : style === 'apartment' ? 4 : style === 'industrial' ? 2 : 2;
  const cw = S / cols, rh = S / rows;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const lit = r.chance(0.18);
    const wx = x * cw + cw * (style === 'office' ? 0.08 : 0.22), wy = y * rh + rh * (style === 'office' ? 0.12 : 0.25);
    const ww = cw * (style === 'office' ? 0.84 : 0.56), wh = rh * (style === 'office' ? 0.7 : style === 'industrial' ? 0.3 : 0.5);
    g.fillStyle = lit ? '#c9b98a' : style === 'office' ? '#33475a' : '#2b3138';
    g.fillRect(wx, wy, ww, wh);
    g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(wx, wy, ww, wh * 0.18);
    if (style === 'apartment') { g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x * cw + 4, wy + wh + 6, cw - 8, 4); }
  }
  return tex(c);
});

/**
 * Lit windows of a facade at night, as an emission map over facadeTexture: the panes drawn lit by day plus about a
 * tenth more, in warm or (offices) cool white of varying brightness; everything else black.
 */
export const facadeGlow = (style: FacadeStyle) => memo('facadeglow:' + style, () => {
  const S = 256, c = canvas(S), g = c.getContext('2d')!;
  g.fillStyle = '#000000'; g.fillRect(0, 0, S, S);
  if (style === 'plain') return tex(c);
  if (style === 'mud') {
    const r2 = new RNG(9138);
    for (const w of mudWindows(S)) if (w.glow) { const v = 0.4 + r2.next() * 0.6; g.fillStyle = `rgb(${Math.round(255 * v)},${Math.round(190 * v)},${Math.round(115 * v)})`; g.fillRect(w.x, w.y, w.w, w.h); }
    return tex(c);
  }
  // the same random sequence as facadeTexture, so its lit panes stay lit
  const r = new RNG(style.length * 77), r2 = new RNG(style.length * 77 + 5);
  const cols = style === 'office' ? 8 : style === 'apartment' ? 4 : style === 'industrial' ? 3 : 2;
  const rows = style === 'office' ? 8 : style === 'apartment' ? 4 : style === 'industrial' ? 2 : 2;
  const cw = S / cols, rh = S / rows;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const lit = r.chance(0.18) || r2.chance(0.1);
    if (!lit) continue;
    const wx = x * cw + cw * (style === 'office' ? 0.08 : 0.22), wy = y * rh + rh * (style === 'office' ? 0.12 : 0.25);
    const ww = cw * (style === 'office' ? 0.84 : 0.56), wh = rh * (style === 'office' ? 0.7 : style === 'industrial' ? 0.3 : 0.5);
    const v = 0.35 + r2.next() * 0.65;
    const [cr, cg, cb] = style === 'office' && r2.chance(0.5) ? [196, 212, 238] : style === 'industrial' ? [255, 214, 150] : [255, 200, 130];
    g.fillStyle = `rgb(${Math.round(cr * v)},${Math.round(cg * v)},${Math.round(cb * v)})`;
    g.fillRect(wx, wy, ww, wh);
  }
  return tex(c);
});

export const roofTexture = () => memo('roof', () => {
  const S = 128, c = canvas(S), g = c.getContext('2d')!, n = tileNoise(S, 61, 8, 4, 0.55), img = g.createImageData(S, S);
  for (let i = 0; i < S * S; i++) { const v = 170 + (n[i] - 0.5) * 90; img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255; }
  g.putImageData(img, 0, 0);
  g.strokeStyle = 'rgba(0,0,0,0.18)'; for (let i = 0; i < S; i += 16) { g.beginPath(); g.moveTo(0, i); g.lineTo(S, i); g.stroke(); }
  return tex(c);
});

/** Clay or slate roof tiles for pitched roofs (env.ts gable(): u runs up the slope, v along the ridge, 4 m a tile).
 * Eight courses run parallel to the ridge; each course is lit near its eave edge and shadowed where the course above
 * laps over it, with staggered joints and a little tile-to-tile tone change. Greyscale, tinted by vertex colour. */
export const roofTileTexture = () => memo('roof-tile', () => {
  const S = 128, C = S / 8, c = canvas(S), g = c.getContext('2d')!, n = tileNoise(S, 67, 8, 3, 0.5), img = g.createImageData(S, S);
  const r = new RNG(5521), tone: number[] = [];
  for (let i = 0; i < 8 * 12; i++) tone.push((r.next() - 0.5) * 40);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const course = Math.floor(x / C), f = (x % C) / C;                    // f: 0 at the eave edge of the course, 1 under the lap
    const along = (y / S) * 12 + (course % 2) * 0.5, tile = Math.floor(along) % 12, a = along - Math.floor(along);
    let v = 222 - f * 70 + tone[course * 12 + tile] + (n[y * S + x] - 0.5) * 30;
    if (f < 0.12) v -= 100 * (1 - f / 0.12);                                  // shadow line under the overlapping course
    if (a < 0.05 || a > 0.97) v -= 55;                                     // joint between tiles
    v = Math.max(30, Math.min(250, v));
    const i = (y * S + x) * 4; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return tex(c);
});

type RoadKind = 'road' | 'highway' | 'dirt' | 'street';
/** Road ribbons repeat every two road widths. Bake wear once, not as
 * transparent strips above the road: the intersection fade can then remove
 * it along with the markings, with no new samples or depth competition. */
export const roadTexture = (kind: RoadKind, windblown = false, alpineGrit = false) => {
  const sand = windblown && (kind === 'road' || kind === 'highway');
  const grit = !sand && alpineGrit && kind === 'road';
  return memo('road:' + kind + (sand ? ':windblown' : grit ? ':alpine-grit' : ''), () => bakeRoadTexture(kind,sand,grit));
};

function bakeRoadTexture(kind: RoadKind, sand: boolean, alpineGrit: boolean) {
  const W = 128, H = 512, c = canvas(W, H), g = c.getContext('2d')!;
  const dirt = kind === 'dirt', highway = kind === 'highway';
  const seed = 90 + kind.length, n = tileNoise(H, seed, 16, 4, .5), rng = new RNG(seed);
  const img = g.createImageData(W, H);
  const base = dirt ? [128,104,76] : highway ? [70,72,74] : [82,83,84];
  const white = [235,235,225], ink = highway ? [240,200,60] : white;
  // Sparse overlays from repaired utility cuts and refinished potholes.
  // Keep away from shoulders, lane lines and the longitudinal tile seam.
  // Bake into the existing diffuse tile: no extra sampler, mesh or pass.
  const repairs = kind === 'street'
    ? [[.285,.28,.128,.042,.018], [.683,.74,.105,.074,-.027], [.803,.53,.062,.041,.039]]
    : [[.257,.73,.096,.053,-.035], [.711,.351,.070,.048,.024]];
  const ramp = (x:number) => { const t = Math.max(0,Math.min(1,x)); return t*t*(3-2*t); };
  // Compact bell with a soft edge, zero past one radius.
  const band = (r:number) => Math.max(0, 1-r*r) ** 2;
  for (let y=0; y<H; y++) {
    const phase = 2*Math.PI*y/H;
    const left = Math.sin(phase+.73) + .41*Math.sin(phase*3-1);
    const right = Math.sin(phase-.73) + .41*Math.sin(phase*3+1);
    const v=(y+.5)/H;
    // Fanned pockets of dry sand along both paved verges; all row
    // frequencies are integer harmonics so the repeating tile has no seam.
    const verge = (side:number) => .079 + .038*Math.sin(phase*2+side) +
      .022*Math.sin(phase*5+2.2*side);
    const leftVerge=sand?verge(1):0, rightVerge=sand?verge(-1):0;
    // Intermittent mineral grit widens at seepage fan heads. Integer
    // harmonics keep the baked pattern continuous when the ribbon repeats.
    const bankGrit=(side:number)=>.095+.040*Math.sin(phase*2+side)+.023*Math.sin(phase*7-side*1.68);
    const leftGrit=alpineGrit?bankGrit(1):0, rightGrit=alpineGrit?bankGrit(-1):0;
    const rowRepairs=dirt ? [] : repairs.filter(([,cy,,ry])=>Math.abs(v-cy)<=ry*1.25);
    for (let x=0; x<W; x++) {
      const i = 4*(y*W+x), u = (x+.5)/W, edge = Math.min(u,1-u);
      const grain = rng.next()-.5;
      const stone = n[y*H+x*4]-.5, grit = n[((y*4)%H)*H+(x*7)%H]-.5;
      // Sinuous pairs of compressed ruts on dirt, two wheel paths per
      // paved lane. Both wheels of a lane wander together. Use periodic
      // phases so deformation matches at the ends of the texture.
      const lane = u<.5 ? 1 : -1;
      const drift = lane>0 ? left : right;
      const dist = dirt ? Math.abs(u-.5-drift*.023)-.246 :
        Math.abs(edge-.25-drift*.009)-(highway ? .08 : .099);
      const width = dirt ? .081 : .053;
      const d = dist/width + stone*(dirt ? .52 : .24);
      const path = band(d), ridge = dirt ? band((Math.abs(d)-1.13)/.53) : 0;
      const shoulder = band((edge+.032*stone)/(dirt ? .158 : .091));
      const brokenMound=band((Math.abs(d)-1.30)/.48)*Math.max(0,grit+.2);
      const seamWave=.066+.014*Math.sin(phase+.16)+.009*Math.sin(5*phase+u*54);
      const hairline=dirt?0:band((edge-seamWave)/.007)*Math.max(0,Math.sin(phase*5+1.2));
      const pebble=Math.max(0,(grit+.5)*(.73+grain*.48)-.61)*(1-path*.76);
      const polish = n[((y+93)%H)*H+(x*4)%H];
      const worn = path*(.54+.86*polish);
      // Broken cross-grain appears only in the compacted soil.
      const ribs = dirt ? Math.max(0, Math.sin(phase*37+Math.abs(d)*3.4+dist*26*lane))*
        path*Math.max(0,(polish-.1))*(.62+.38*Math.sin(phase*3+lane)) : 0;
      let repair = 0;
      if (rowRepairs.length && edge>.057 && Math.abs(u-.5)>.029) {
        for (const [cx, cy, rx, ry, shear] of rowRepairs) {
          if (Math.abs(u-cx)>rx*1.25) continue;
          const dv = v-cy;
          const a = (u-cx-dv*shear*7)/rx, b = dv/ry;
          // Rounded but broken saw-cut perimeter. Tar is darkest at the
          // joint; compacted aggregate has a different brightness inside.
          const q = (a**4 + b**4)**.25 + stone*.23 + grit*.087;
          const fill = 1-ramp((q-.84)/.21);
          const seam = band((q-1.01)/.14)*(.63+grit*.48);
          repair += fill*(-.19+grit*.23+grain*.10) - seam*.135;
        }
      }
      const tone = 1 + repair + .36*stone + .22*grit + .16*grain -
        worn*(dirt ? .303 : .178) + ridge*.143 + ribs*.234 + brokenMound*.17 + pebble*.39 - hairline*.18;
      const dash = !dirt && Math.abs(u-.5)<1/64 && y%64<36;
      const stripe = dash || (!dirt && edge>=2/64 && edge<4/64);
      const paint = stripe ? Math.min(.93, .748 + .46*grit + .26*grain + .18*stone) : 0;
      const spread = u < .5 ? leftVerge : rightVerge;
      // Preserve painted markings exactly. These low diffuse dunes are
      // visual only, with grit following their soft taper onto bare asphalt.
      const deposit = sand && !stripe && edge<.175
        ? .83 * ramp((spread-edge+.029*(stone+grit))/.070) * (.88+.24*grit+.12*grain)
        : 0;
      const sandTone = 22*stone+18*grit+13*grain;
      // Clean paint and driving lanes remain exactly as before. A damp
      // narrow rim beside the slate chips reads as a separate material.
      const fan=u<.5?leftGrit:rightGrit;
      const gritWeight=alpineGrit&&!stripe&&edge<.181
        ? .76*ramp((fan-edge+.043*stone+.023*grit)/.071) : 0;
      const gritInk=gritWeight*(.57+.61*ramp((stone*.7+grit+grain*.36+.13)*2.22));
      const darkLip=alpineGrit&&!stripe&&edge<.181
        ? .19*band((edge-fan-.016-.026*stone)/.028)*ramp((grit+.03)*3) : 0;
      const chipTone=29*stone+42*grit+22*grain;
      for(let j=0;j<3;j++){
        const dust = (dirt ? 13 : 18)*(1-.32*j)*shoulder*(1+1.45*grit);
        const asphalt = base[j]*tone + dust;
        const sandSurface = asphalt + deposit * ((j===0?163:j===1?136:103) + sandTone - asphalt);
        const surface=sandSurface*(1-darkLip)+gritInk*((j===0?137:j===1?132:119)+chipTone-sandSurface);
        img.data[i+j] = surface + paint*((dash ? ink[j] : white[j])-surface);
      }
      img.data[i+3] = 255;
    }
  }
  g.putImageData(img,0,0);
  return tex(c);
}

/** Runway texture: v runs along the runway (0..1 over full length). */
export const runwayTexture = (winter = false, worn = false, coastal = false) => memo(winter ? 'runwaySnow' : worn ? (coastal ? 'runwayFjordThaw' : 'runwayPatina') : 'runway', () => {
  const W = 256, H = 2048, c = canvas(W, H), g = c.getContext('2d')!;
  g.fillStyle = '#4b4d4f'; g.fillRect(0, 0, W, H);
  const n = tileNoise(256, 95, 16, 4, 0.5);
  const img = g.getImageData(0, 0, W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; const v = 0.85 + n[(y % 256) * 256 + x] * 0.3; img.data[i] *= v; img.data[i + 1] *= v; img.data[i + 2] *= v; }
  if (winter) {
    // Residual frost along the ploughed edges. The active pavement and the
    // paint remain clear: this is a fixed surface tint, not weather or ice.
    for (let y = 0; y < H; y++) {
      const t = y / H;
      for (const side of [0, 1]) {
        const depth = 15 + Math.sin(t * 59 + side * 2.7) * 4
          + Math.sin(t * 123 + side * 1.8) * 3 + Math.sin(t * 17 + side * 4) * 5;
        for (let j = 0; j < 33; j++) {
          const x = side ? W - 1 - j : j, i = (y * W + x) * 4;
          const grit = n[(y % 256) * 256 + x];
          const a = Math.max(0, Math.min(1, (depth + (grit - .5) * 8 - j) / 12));
          const cover = a * a * (3 - 2 * a) * (.74 + .19 * grit);
          for (let k = 0; k < 3; k++) {
            const snow = 174 + 5 * k + 51 * grit;
            img.data[i + k] += (snow - img.data[i + k]) * cover;
          }
        }
      }
    }
  }
  if (worn && !winter) {
    // Baked asphalt pours and irregular, paired rubber streaks. These are
    // surface albedo only; the unchanged bright markings are drawn last.
    const sat=(v:number)=>Math.max(0,Math.min(1,v));
    const lane=(u:number,w:number)=>{const t=sat(1-Math.abs(u)/w);return t*t*(3-2*t);};
    const patches=[[.194,.56,.069,.032],[.687,.32,.063,.054],[.835,.72,.047,.033]] as const;
    for(let y=0;y<H;y++){
      const t=y/(H-1),end=Math.min(t,1-t),side=t<.5?1:-1;
      const contact=lane(end-.155,.129)*(.63+.37*lane(end-.108,.059));
      for(let x=15;x<W-15;x++){
        const u=x/(W-1),grain=n[(y%256)*256+x],i=(y*W+x)*4;
        const left=.402+side*.015*Math.sin(t*18),right=.597+side*.017*Math.sin(t*21+1.7);
        const rubber=contact*(lane(u-left,.082)*(.51+.49*lane(u-left+.015,.023))+
          lane(u-right,.076)*(.55+.45*lane(u-right-.012,.022)))*(.81+.38*grain+.14*Math.sin(y*.18+x*1.7));
        let patch=0;
        for(const [cy,cx,ry,rx] of patches){
          const edge=Math.max(Math.abs(t-cy)/ry,Math.abs(u-cx)/rx);
          patch+=sat((1.02-edge)*10)*(.10+.12*grain)-.10*lane(edge-.98,.1);
        }
        const seam=(lane(u-(.242+Math.sin(t*29)*.003),.006)+
          lane(u-(.759+Math.sin(t*33+1.4)*.004),.006))*(.52+.48*Math.sin(t*142)**2);
        for(let k=0;k<3;k++)img.data[i+k]*=1+patch-.38*rubber-.14*seam;
      }
    }
  }
  if (coastal && worn && !winter) {
    // Fjord drizzle has left broken, blue-grey damp tongues on the margins.
    // Pigment, drying silt rims and isolated aggregate share the old albedo;
    // no geometry, depth change, per-frame shading or weather state.
    const sat = (x:number) => Math.max(0,Math.min(1,x));
    const damp=[33,47,55], siltColor=[148,135,108], mineral=[171,168,153];
    for (const side of [0,1]) for (let y=0;y<H;y++) {
      const grainRow=(y%256)*256, phase=side*1.9;
      const exposure=sat((Math.sin(y*.0079+phase)+.71*Math.cos(y*.0221+phase*2)+.48)*.73);
      if (exposure<=0) continue;
      const cut=4+exposure*(16+6*Math.sin(y*.045+phase)+4*Math.cos(y*.071+phase));
      const coarse=n[grainRow+(side?241:17)];
      for (let j=0;j<36;j++) {
        const x=side?W-1-j:j, k=(y*W+x)*4, grain=n[grainRow+x];
        const lip=cut+(grain-.5)*6+(coarse-.5)*3-j;
        if (lip < -3.5) continue;
        const fill=sat((lip+1)*.47)*exposure;
        const silt=sat(1-Math.abs(lip+1.05)/2.45)*exposure;
        const pepper=((Math.imul(x+1,73856093)^Math.imul(y+19,19349663))>>>0)%211<9;
        const gravel=pepper ? (.34+.48*grain)*sat((lip+3)/6)*exposure : 0;
        for(let c=0;c<3;c++) {
          const old=img.data[k+c],wet=damp[c],mud=siltColor[c];
          const water=old+(wet-old)*fill*(.55+.35*grain);
          const rim=water+(mud-water)*silt*(.58+.30*coarse);
          img.data[k+c]=rim+(mineral[c]-rim)*gravel;
        }
      }
    }
  }
  g.putImageData(img, 0, 0);
  if(!worn||winter){
    // Keep compatibility art on the low setting and snow runway.
    g.fillStyle = 'rgba(20,20,20,0.35)';
    for (const y0 of [H * 0.08, H * 0.82]) for (let i = 0; i < 40; i++) g.fillRect(W * 0.35 + Math.sin(i) * 20, y0 + i * 6, 6, 60);
  }
  g.fillStyle = '#e8e8e2';
  g.fillRect(6, 0, 4, H); g.fillRect(W - 10, 0, 4, H);
  for (let y = 180; y < H - 180; y += 80) g.fillRect(W / 2 - 2, y, 4, 44);
  for (const end of [0, 1]) {
    const y0 = end ? H - 70 : 20;
    for (let i = 0; i < 8; i++) { g.fillRect(20 + i * 14 + (i >= 4 ? 64 : 0), y0, 8, 50); }
    const ay = end ? H - 360 : 300;
    g.fillRect(W * 0.25, ay, 22, 70); g.fillRect(W * 0.75 - 22, ay, 22, 70);
    for (let k = 0; k < 3; k++) { const ty = end ? H - 520 - k * 70 : 460 + k * 70; g.fillRect(W * 0.25, ty, 10, 40); g.fillRect(W * 0.75 - 10, ty, 10, 40); }
  }
  const t = tex(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 8; return t;
});

/** Soft round sprite used by particles; channels: r=soft disc, g=noisy puff, b=hard spark. */
export const particleAtlas = () => memo('particles', () => {
  const S = 128, c = canvas(S * 2, S * 2), g = c.getContext('2d')!;
  // cell 0: soft glow
  let grd = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.25, 'rgba(255,255,255,0.75)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, S, S);
  // cell 1: smoke puff
  const n = tileNoise(S, 33, 4, 5, 0.6);
  const img = g.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const d = Math.hypot(x - S / 2, y - S / 2) / (S / 2);
    const a = Math.max(0, 1 - d * (0.75 + n[y * S + x] * 0.6)) ** 1.4;
    const i = (y * S + x) * 4; const v = 200 + n[y * S + x] * 55;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = a * 255;
  }
  g.putImageData(img, S, 0);
  // cell 2: spark / streak
  grd = g.createRadialGradient(S / 2, S * 1.5, 0, S / 2, S * 1.5, S / 2);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.1, 'rgba(255,255,255,0.9)'); grd.addColorStop(0.35, 'rgba(255,255,255,0.15)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, S, S, S);
  // cell 3: flame tongue
  const img2 = g.createImageData(S, S); const n2 = tileNoise(S, 34, 8, 4, 0.55);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const d = Math.hypot(x - S / 2, (y - S / 2) * 0.8) / (S / 2);
    const a = Math.max(0, 1 - d * (0.6 + n2[y * S + x] * 0.8)) ** 1.2;
    const i = (y * S + x) * 4;
    img2.data[i] = 255; img2.data[i + 1] = 255; img2.data[i + 2] = 255; img2.data[i + 3] = a * 255;
  }
  g.putImageData(img2, S, S);
  const t = tex(c, false, false); return t;
});

// Four seeded cards in one atlas: three lower banks and one thin, wind-torn
// high layer. Bake turbulence and approximate self-shadow once, not per frame.
// Brush coordinates are fractions of a tile: centre x/y and radii x/y.
const CLOUD_LOBES = [
  [[.49,.615,.434,.118], [.24,.54,.153,.158], [.395,.444,.172,.229], [.57,.508,.17,.161], [.722,.545,.143,.133]],
  [[.5,.602,.438,.139], [.25,.51,.151,.146], [.455,.506,.191,.186], [.634,.37,.164,.207], [.755,.475,.129,.147]],
  [[.489,.59,.419,.121], [.264,.455,.138,.15], [.424,.403,.149,.226], [.58,.479,.134,.131], [.734,.461,.164,.164]],
  [[.49,.501,.431,.236], [.29,.581,.216,.137], [.677,.391,.211,.13]],
];
export const cloudTexture = () => memo('cloud', () => {
  const s=256, c=canvas(s*2), g=c.getContext('2d')!, img=g.getImageData(0,0,s*2,s*2);
  const density=new Float32Array(s*s);
  const smooth=THREE.MathUtils.smoothstep;
  for(let tile=0;tile<4;tile++) {
    const high=tile===3, n=tileNoise(s,509+tile*31,5,6,.69);
    const lobes=CLOUD_LOBES[tile];
    for(let y=0;y<s;y++)for(let x=0;x<s;x++) {
      const i=y*s+x, u=(x+.5)/s, v=(y+.5)/s;
      // The turbulent boundary comes from the density field, never from
      // noise painted onto transparent pixels or a circular clipping mask.
      const warp=n[i]-.5, cross=n[((y+81)&255)*s+((x+61)&255)]-.5;
      const detail=n[((y*(high?5:3)+31)&255)*s+((x*(high?1:3)+133)&255)]-.5;
      const px=u+cross*.19, py=v+warp*(high?.31:.18)+(high?(u-.5)*.22:.035*detail);
      let body=-2;
      for(let k=0;k<lobes.length;k++){
        const l=lobes[k], dx=(px-l[0])/l[2], dy=(py-l[1])/l[3];
        body=Math.max(body,1-dx*dx-dy*dy);
      }
      const rim=smooth(Math.min(u,v,1-u,1-v),.034,.105);
      const grain=warp*.76+cross*.56+detail*(high?1.95:.91);
      density[i]=rim*smooth(body+grain,high?.16:.02,high?1.15:.84);
    }
    const ox=(tile&1)*s, oy=(tile>>1)*s;
    for(let y=0;y<s;y++)for(let x=0;x<s;x++) {
      const i=y*s+x, d=density[i];
      const p=((oy+y)*s*2+ox+x)*4;
      // Three taps up through the bank: a cool shaded base and bright
      // shoulders where the densest parts no longer block the skylight.
      const near=density[Math.max(y-5,0)*s+Math.max(x-2,0)];
      const mid=density[Math.max(y-19,0)*s+Math.max(x-8,0)];
      const far=density[Math.max(y-42,0)*s+Math.max(x-17,0)];
      const shade=(near*.36+mid*.4+far*.24)*(high?.23:1);
      const light=252+51*(d-near)-shade*102+(n[i]-.5)*67;
      img.data[p]=light;img.data[p+1]=light+shade*10;img.data[p+2]=light+shade*25;
      img.data[p+3]=d*(high?153:255);
    }
  }
  g.putImageData(img,0,0);
  return tex(c,true,false);
});

/** Simple ship deck planking / steel texture. */
export const deckTexture = (wood: boolean) => memo('deck' + wood, () => {
  const S = 256, c = canvas(S), g = c.getContext('2d')!, n = tileNoise(S, wood ? 71 : 72, 32, 3, 0.5), img = g.createImageData(S, S);
  const base = wood ? [150, 128, 96] : [118, 122, 124];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const plank = wood ? (Math.floor(x / 16) % 2 ? 0.95 : 1.03) : 1; const v = (0.85 + n[y * S + x] * 0.25) * plank; const i = (y * S + x) * 4; img.data[i] = base[0] * v; img.data[i + 1] = base[1] * v; img.data[i + 2] = base[2] * v; img.data[i + 3] = 255; }
  g.putImageData(img, 0, 0);
  if (wood) { g.fillStyle = 'rgba(40,30,20,0.4)'; for (let x = 0; x < S; x += 16) g.fillRect(x, 0, 1, S); }
  return tex(c);
});

/** Text label texture (e.g. capture letters). */
export function labelTexture(text: string, color: string) {
  const c = canvas(128), g = c.getContext('2d')!;
  g.fillStyle = color; g.font = 'bold 96px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 64, 70);
  return tex(c, true, false);
}

/** Track links: steel plates with grousers and a centre guide-horn row; one texture repeat is four links. */
export const trackTexture = () => memo('trackLinks', () => {
  const W = 256, H = 64, c = canvas(W, H), g = c.getContext('2d')!;
  const n = tileNoise(64, 515, 8, 3, 0.5);
  g.fillStyle = '#2b2925'; g.fillRect(0, 0, W, H);
  for (let k = 0; k < 4; k++) {
    const x0 = k * 64;
    g.fillStyle = '#48443a'; g.fillRect(x0 + 3, 1, 58, H - 2);
    g.fillStyle = '#302f2a'; g.fillRect(x0+5, 8, 53, 48);
    for (const side of [-1,1]) {
      const edge=side<0?4:H-12;
      g.fillStyle='#645d51';g.fillRect(x0+4,edge,56,7);
      g.fillStyle='#8d8371';g.fillRect(x0+7,edge+1,14,2);g.fillRect(x0+39,edge+1,10,2);
      for (const x of [14,39]) {
        const v=side<0?8:56;
        g.fillStyle='#766c5c';g.beginPath();g.moveTo(x0+x,v);g.lineTo(x0+x+7,v);
        g.lineTo(x0+x+16,32);g.lineTo(x0+x+10,32);g.fill();
        g.fillStyle='#25231e';g.fillRect(x0+x-2,v,2,7);
      }
    }
    g.fillStyle='#575449';g.fillRect(x0+27,29,11,6);
    g.fillStyle='#201f1b';g.fillRect(x0,0,3,H);g.fillRect(x0+61,0,3,H);
  }
  const img = g.getImageData(0, 0, W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const f = 0.76 + n[(y % 64) * 64 + (x % 64)] * 0.48, i = (y * W + x) * 4; for (let k = 0; k < 3; k++) img.data[i + k] = Math.min(255, img.data[i + k] * f); }
  g.putImageData(img, 0, 0);
  return tex(c);
});
