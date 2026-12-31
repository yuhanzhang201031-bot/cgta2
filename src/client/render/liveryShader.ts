// Livery colour layouts painted in the airframe shader. A layout (shared/liveries.ts) is a list of layers; each
// becomes a few lines of GLSL that test the aircraft-space position and normal baked on the airframe
// (liveryBake.ts: attributes aLv, aLvN, in units of the aircraft's length). Nothing is sampled from a texture, so
// a livery costs no texture memory and looks the same at every distance.
//
// liveryColor() is the same layout evaluated on the CPU, for the picker swatches and the offline previews.
import * as THREE from 'three';
import { type Face, type Layer, type Scheme } from '../../shared/liveries';

/**
 * Per-aircraft geometry, in units of the aircraft's length (nose at Z = +0.5):
 * w0 = main wing leading edge (rootX, rootZ, tipX, tipZ); w1 = (rootChord, tipChord, wingY, fuselage half width);
 * f0 = fin (rootY, tipY, root leading-edge Z, present 0/1).
 */
export interface LiveryGeo { w0: [number, number, number, number]; w1: [number, number, number, number]; f0: [number, number, number, number] }
export const DEFAULT_GEO: LiveryGeo = { w0: [0.05, 0.05, 0.3, -0.18], w1: [0.3, 0.07, 0, 0.045], f0: [0.03, 0.17, -0.18, 1] };

const f = (v: number) => (Number.isInteger(v) ? v.toFixed(1) : String(+v.toFixed(5)));
const col = (hex: number) => { const c = new THREE.Color(hex); return `vec3(${f(c.r)},${f(c.g)},${f(c.b)})`; }; // linear working space
const faceG = (face: Face | undefined) => face === 'top' ? 'lvTop' : face === 'bot' ? '(1.0-lvTop)' : '1.0';

function layerGLSL(l: Layer): string {
  const c = col(l.c);
  switch (l.k) {
    case 'wingMotif': return `{
      float span = max(.001, uLvW0.z - uLvW0.x);
      float t = (P.x - uLvW0.x) / span;
      float chord = max(.012, mix(uLvW1.x, uLvW1.y, clamp(t,0.,1.)));
      float v = (mix(uLvW0.y, uLvW0.w, clamp(t,0.,1.)) - P.z) / chord;
      float count = clamp(floor(4.0 * span / max(.04,uLvW1.x) + .5),4.,10.);
      float edge = lvBand(t,.12,.94) * lvBand(v,.015,.985) * step(uLvW1.w,P.x)
        * (1. - smoothstep(.032,.05,abs(P.y-uLvW1.z)));
      ${l.motif === 'grid' ? `float cell = sin(3.141593*(t-.12)*count/.82)*sin(9.424778*v);
      float aa = max(.001,fwidth(cell)*.65);
      m = edge * smoothstep(-aa,aa,cell);` : `float u = (t-.12-.135*v)*count/.82;
      float d = abs(fract(u)-.5) + .49*abs(v-.45);
      m = edge * lvBand(d,-1.,${f(.407-l.inset)});`}
    }`;
    case 'belly': return `m = 1.0 - smoothstep(${f((l.ny ?? -0.3) - 0.06)}, ${f((l.ny ?? -0.3) + 0.06)}, N.y);`;
    case 'chev': return `{ float xr = max(uLvW0.x, uLvW1.w), sl = (uLvW0.y - uLvW0.w) / max(1e-4, uLvW0.z - uLvW0.x);
      float zle = mix(uLvW0.y, uLvW0.w, clamp((P.x - uLvW0.x) / max(1e-4, uLvW0.z - uLvW0.x), 0.0, 1.0));
      float zr = mix(uLvW0.y, uLvW0.w, clamp((xr - uLvW0.x) / max(1e-4, uLvW0.z - uLvW0.x), 0.0, 1.0)) + ${f(l.off)};
      float z0 = uLvW0.y + ${f(l.apex)}, sv = (z0 - zr) / xr;
      float d = P.x < xr ? (z0 - sv * P.x - P.z) / sqrt(1.0 + sv * sv) : (zle + ${f(l.off)} - P.z) / sqrt(1.0 + sl * sl);
      m = lvBand(d, 0.0, ${f(l.w)}) * step(P.x, uLvW0.z * 1.02) * ${faceG(l.face)}; }`;
    case 'zband': return `m = lvBand(P.z, ${f(l.z0)}, ${f(l.z1)}) * ${faceG(l.face)};`;
    case 'le': return `{ float t = (P.x - uLvW0.x) / max(1e-4, uLvW0.z - uLvW0.x); float zl = mix(uLvW0.y, uLvW0.w, clamp(t, 0.0, 1.0));
      m = lvBand(zl - P.z, -0.004, ${f(l.w)}) * lvBand(t, 0.0, 1.03) * step(uLvW1.w * 0.9, P.x) * (1.0 - smoothstep(0.03, 0.045, abs(P.y - uLvW1.z))) * ${faceG(l.face)}; }`;
    case 'tip': return `{ float t = (P.x - uLvW0.x) / max(1e-4, uLvW0.z - uLvW0.x); m = smoothstep(${f(l.f - 0.004)}, ${f(l.f + 0.004)}, t) * step(uLvW1.w, P.x) * (1.0 - smoothstep(0.03, 0.045, abs(P.y - uLvW1.z))) * ${faceG(l.face)}; }`;
    case 'fin': return `{ float h = (P.y - uLvF0.x) / max(1e-4, uLvF0.y - uLvF0.x); m = uLvF0.w * lvBand(h, ${f(l.f0)}, ${f(l.f1)}) * step(uLvF0.x, P.y) * step(P.z, uLvF0.z + 0.02); }`;
    case 'side': return `{ float dz = ${f(l.z0)} - P.z; float y0 = ${f(l.y0)} + ${f(l.rise ?? 0)} * dz, y1 = ${f(l.y1)} + ${f(l.rise ?? 0)} * dz;
      m = lvBand(P.y, y0, y1) * lvBand(P.z, ${f(l.z1)}, ${f(l.z0)}) * smoothstep(0.3, 0.45, abs(N.x)) * (1.0 - smoothstep(uLvW1.w * 1.1, uLvW1.w * 1.25, P.x)); }`;
    case 'spine': return `m = lvBand(P.x, -1.0, ${f(l.w)}) * lvBand(P.z, ${f(l.z1)}, ${f(l.z0)}) * smoothstep(0.35, 0.5, N.y);`;
    case 'stripes': return `{ float u = (P.z + 0.35 * P.x + 0.5 * P.y) * ${f(l.freq)} + 0.45 * sin(P.x * ${f(l.freq * 0.9)}) + 0.25 * sin(P.z * ${f(l.freq * 0.31)} + P.x * 7.0);
      float th = ${f(l.duty)} * (0.55 + 0.45 * sin(P.x * 19.0 + P.z * 5.0)); float fu = fract(u); float aa = fwidth(u) * 0.75 + 1e-4;
      m = smoothstep(0.0, aa, fu) * (1.0 - smoothstep(th - aa, th, fu)) * ${faceG(l.face)}; }`;
    case 'sparkle': return `{ vec2 q = vec2(P.x * 46.0, P.z * 46.0); vec2 id = floor(q); vec2 fq = fract(q) - 0.5;
      vec2 o = vec2(lvH(id), lvH(id + 3.7)) * 0.6 - 0.3; vec2 dq = abs(fq - o); float r = 0.18 + 0.2 * lvH(id + 9.1);
      float s4 = (dq.x * dq.y * 9.0 + max(dq.x, dq.y) * 0.35) / r; float aa = fwidth(s4) + 1e-3;
      m = step(1.0 - ${f(l.density * 0.22)}, lvH(id + 1.3)) * (1.0 - smoothstep(0.12 - aa, 0.12 + aa, s4)) * ${faceG(l.face)}; }`;
  }
}

/** GLSL for a layout: declarations (for <common>) and the colour code (sets `vec3 lvC`). */
export function liveryGLSL(s: Scheme) {
  const decl = `attribute vec3 aLv; attribute vec3 aLvN;`;
  const frag = `uniform vec4 uLvW0, uLvW1, uLvF0; varying vec3 vLv; varying vec3 vLvN;
float lvH(vec2 p){ return fract(sin(dot(p, vec2(41.31, 289.17))) * 15731.743); }
float lvBand(float v, float a, float b){ float e = max(fwidth(v) * 0.75, 1e-4); return smoothstep(a - e, a + e, v) * (1.0 - smoothstep(b - e, b + e, v)); }
vec3 lvPaint(){
  vec3 P = vec3(abs(vLv.x), vLv.y, vLv.z); vec3 N = normalize(vLvN + vec3(1e-5)); N.x = abs(N.x);
  float lvTop = smoothstep(-0.32, -0.18, N.y);
  vec3 lvC = ${col(s.base)}; float m = 0.0;
${s.layers.map((l) => `  ${layerGLSL(l)}\n  lvC = mix(lvC, ${col(l.c)}, clamp(m, 0.0, 1.0));`).join('\n')}
  return lvC;
}`;
  return { decl, frag, vert: 'vLv = aLv; vLvN = aLvN;', vertDecl: 'varying vec3 vLv; varying vec3 vLvN;' };
}

/** Patch a MeshStandardMaterial's shader so its base colour comes from the layout. */
export function applyLiveryShader(sh: { vertexShader: string; fragmentShader: string; uniforms: Record<string, { value: unknown }> }, s: Scheme, uni: Record<string, { value: unknown }>) {
  const g = liveryGLSL(s);
  Object.assign(sh.uniforms, uni);
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', `#include <common>\n${g.decl}\n${g.vertDecl}`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>\n${g.vert}`);
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', `#include <common>\n${g.frag}`)
    // the livery replaces the paint texture (the material keeps a small swatch as its map for tools and checks)
    .replace('#include <map_fragment>', 'diffuseColor.rgb *= lvPaint();');
}

export function liveryUniforms(geo: LiveryGeo = DEFAULT_GEO) {
  return { uLvW0: { value: new THREE.Vector4(...geo.w0) }, uLvW1: { value: new THREE.Vector4(...geo.w1) }, uLvF0: { value: new THREE.Vector4(...geo.f0) } };
}

// ---------------------------------------------------------------------------------------------- CPU version
const ss = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const band = (v: number, a: number, b: number, e = 0.0015) => ss(a - e, a + e, v) * (1 - ss(b - e, b + e, v));
const fract = (x: number) => x - Math.floor(x);
const hh = (x: number, y: number) => fract(Math.sin(x * 41.31 + y * 289.17) * 15731.743);
/** Returns the layout's colour (sRGB 0..1) at aircraft-space point p with normal n, both in units of the aircraft length. */
export function liveryColor(s: Scheme, geo: LiveryGeo, p: [number, number, number], n: [number, number, number], aa = 0.0015): [number, number, number] {
  const X = Math.abs(p[0]), Y = p[1], Z = p[2], nl = Math.hypot(n[0], n[1], n[2]) || 1, Nx = Math.abs(n[0] / nl), Ny = n[1] / nl;
  const top = ss(-0.32, -0.18, Ny), fg = (fc?: Face) => fc === 'top' ? top : fc === 'bot' ? 1 - top : 1;
  const [rX, rZ, tX, tZ] = geo.w0, [, , wY, fus] = geo.w1, [fy0, fy1, fz, fOn] = geo.f0;
  const hex = (h: number) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
  let c = hex(s.base);
  for (const l of s.layers) {
    let m = 0;
    switch (l.k) {
      case 'wingMotif': {
        const span = Math.max(.001,tX-rX), t = (X-rX)/span, k = Math.max(0,Math.min(1,t));
        const chord = Math.max(.012,geo.w1[0]*(1-k)+geo.w1[1]*k), v = (rZ*(1-k)+tZ*k-Z)/chord;
        const count = Math.max(4,Math.min(10,Math.floor(4*span/Math.max(.04,geo.w1[0])+.5)));
        const edge = band(t,.12,.94,aa)*band(v,.015,.985,aa)*(X>=fus?1:0)*(1-ss(.032,.05,Math.abs(Y-wY)));
        if(l.motif==='grid'){
          const cell = Math.sin(Math.PI*(t-.12)*count/.82)*Math.sin(3*Math.PI*v), e = Math.max(.001,aa*count/span);
          m = edge*ss(-e,e,cell);
        } else {
          const u = (t-.12-.135*v)*count/.82, d = Math.abs(fract(u)-.5)+.49*Math.abs(v-.45);
          m = edge*band(d,-1,.407-l.inset,aa);
        }
        break;
      }
      case 'belly': m = 1 - ss((l.ny ?? -0.3) - 0.06, (l.ny ?? -0.3) + 0.06, Ny); break;
      case 'chev': { const xr = Math.max(rX, fus), sl = (rZ - tZ) / Math.max(1e-4, tX - rX), le = (x: number) => rZ + (tZ - rZ) * Math.max(0, Math.min(1, (x - rX) / Math.max(1e-4, tX - rX)));
        const z0 = rZ + l.apex, zr = le(xr) + l.off, sv = (z0 - zr) / xr;
        const dd = X < xr ? (z0 - sv * X - Z) / Math.sqrt(1 + sv * sv) : (le(X) + l.off - Z) / Math.sqrt(1 + sl * sl);
        m = band(dd, 0, l.w, aa) * (X <= tX * 1.02 ? 1 : 0) * fg(l.face); break; }
      case 'zband': m = band(Z, l.z0, l.z1, aa) * fg(l.face); break;
      case 'le': { const t = (X - rX) / Math.max(1e-4, tX - rX), zl = rZ + (tZ - rZ) * Math.max(0, Math.min(1, t));
        m = band(zl - Z, -0.004, l.w, aa) * band(t, 0, 1.03, aa) * (X >= fus * 0.9 ? 1 : 0) * (1 - ss(0.03, 0.045, Math.abs(Y - wY))) * fg(l.face); break; }
      case 'tip': { const t = (X - rX) / Math.max(1e-4, tX - rX); m = ss(l.f - 0.004, l.f + 0.004, t) * (X >= fus ? 1 : 0) * (1 - ss(0.03, 0.045, Math.abs(Y - wY))) * fg(l.face); break; }
      case 'fin': { const h = (Y - fy0) / Math.max(1e-4, fy1 - fy0); m = fOn * band(h, l.f0, l.f1, aa * 4) * (Y >= fy0 ? 1 : 0) * (Z <= fz + 0.02 ? 1 : 0); break; }
      case 'side': { const dz = l.z0 - Z, r = l.rise ?? 0; m = band(Y, l.y0 + r * dz, l.y1 + r * dz, aa) * band(Z, l.z1, l.z0, aa) * ss(0.3, 0.45, Nx) * (1 - ss(fus * 1.1, fus * 1.25, X)); break; }
      case 'spine': m = band(X, -1, l.w, aa) * band(Z, l.z1, l.z0, aa) * ss(0.35, 0.5, Ny); break;
      case 'stripes': { const u = (Z + 0.35 * X + 0.5 * Y) * l.freq + 0.45 * Math.sin(X * l.freq * 0.9) + 0.25 * Math.sin(Z * l.freq * 0.31 + X * 7);
        const th = l.duty * (0.55 + 0.45 * Math.sin(X * 19 + Z * 5)), fu = fract(u), e = aa * l.freq * 0.75 + 1e-4;
        m = ss(0, e, fu) * (1 - ss(th - e, th, fu)) * fg(l.face); break; }
      case 'sparkle': { const qx = X * 46, qz = Z * 46, ix = Math.floor(qx), iz = Math.floor(qz), fx = fract(qx) - 0.5, fz2 = fract(qz) - 0.5;
        const ox = hh(ix, iz) * 0.6 - 0.3, oz = hh(ix + 3.7, iz + 3.7) * 0.6 - 0.3, dx = Math.abs(fx - ox), dz = Math.abs(fz2 - oz), r = 0.18 + 0.2 * hh(ix + 9.1, iz + 9.1);
        const s4 = (dx * dz * 9 + Math.max(dx, dz) * 0.35) / r;
        m = (hh(ix + 1.3, iz + 1.3) >= 1 - l.density * 0.22 ? 1 : 0) * (1 - ss(0.1, 0.14, s4)) * fg(l.face); break; }
    }
    m = Math.max(0, Math.min(1, m));
    if (m > 0) { const lc = hex(l.c); c = [c[0] + (lc[0] - c[0]) * m, c[1] + (lc[1] - c[1]) * m, c[2] + (lc[2] - c[2]) * m]; }
  }
  return c as [number, number, number];
}

/** A small top-view picture of a layout for the picker buttons (96 x 48, a generic swept-wing outline). */
export function liveryThumb(s: Scheme, geo: LiveryGeo = DEFAULT_GEO): HTMLCanvasElement {
  const W = 96, H = 48, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d')!, img = g.createImageData(W, H);
  const [rX, rZ, tX, tZ] = geo.w0, [rC, tC, , fus] = geo.w1;
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    // nose to the right: x across the picture is Z, y is X (span)
    const Z = (px / W - 0.5) * 1.06, X = Math.abs(py / H - 0.5) * 0.7;
    const t = (X - rX) / Math.max(1e-4, tX - rX), zl = rZ + (tZ - rZ) * t, ch = rC + (tC - rC) * t;
    const body = X < fus * (1 - Math.pow(Math.max(0, Z - 0.2) / 0.32, 2)) && Z > -0.5 && Z < 0.5;
    const wing = t >= 0 && t <= 1 && Z <= zl && Z >= zl - ch;
    const i = (py * W + px) * 4;
    if (!body && !wing) { img.data[i] = 34; img.data[i + 1] = 44; img.data[i + 2] = 56; img.data[i + 3] = 255; continue; }
    const k = liveryColor(s, geo, [X, 0.02, Z], [0, 1, 0], 0.01);
    img.data[i] = k[0] * 255; img.data[i + 1] = k[1] * 255; img.data[i + 2] = k[2] * 255; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}
