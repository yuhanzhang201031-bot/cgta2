// Animated ocean surface with optional planar reflections, depth-tinted shallows and shore foam,
// plus foam wakes behind ships.
import * as THREE from 'three';
import { coastalFog } from './haze';
import { coastSurfaces } from './coastSurface';
import { CELL, GRID, HALF, Surf, World } from '../../shared/world';
import { BigWorld } from '../../shared/big/bigworld';
import { SeaFloor } from './big/seafloor';
import { tileNoise, waterNormals } from './textures';
import type { VisualWeather } from './weather';
import { CLOUD_WIND } from './cloudDeck';

// Artist-authored open-water swells, not a physics simulation. The same phase drives surface and foam.
const swells = [
  [0.94, 0.342, 0.028, 0.78, 1.32],
  [-0.46, 0.888, 0.047, 1.28, 0.63],
  [0.24, 0.97, 0.082, 1.72, 0.24],
] as const;
const fadeEnd = 1020;
const bend = { x: 0.011, z: -0.016, rate: 0.13, dx: 20, dz: 24 };
const swGL = swells.map(w => w.map(n=>n.toFixed(4)));
const waveGLSL = /* glsl */ `
uniform float time;
uniform float swellMix;
uniform float oceanChop;
vec3 swellAt(vec2 p, float farSea) {
  // Bend the three crossing wave trains with a single long-period field.
  // Its derivative below keeps the normal on the same face as the crest.
  const vec2 axis = vec2(${bend.x}, ${bend.z});
  const vec2 amount = vec2(${bend.dx}.0, ${bend.dz}.0);
  float phi = dot(p, axis) - time * ${bend.rate};
  p += amount * sin(phi);
  vec3 w = vec3(0.0);
  ${swGL.map(([x,z,k,v,a],i)=>`
  float p${i} = dot(p, vec2(${x}, ${z})) * ${k} - time * ${v};
  // Fragment-only: attenuate each crest when its phase varies by more than
  // roughly a radian across a pixel, including bend and camera perspective.
  float keep${i} = 1.0;
  #ifdef WAVE_SCREEN_FILTER
    keep${i} = 1.0 - smoothstep(1.05, 2.75, fwidth(p${i}));
  #endif
  w.x += ${a} * sin(p${i}) * keep${i};
  w.yz += vec2(${x}, ${z}) * ${a} * ${k} * cos(p${i}) * keep${i};`).join('')}
  w.yz += axis * (cos(phi) * dot(amount, w.yz));
  return w * (oceanChop * (1.0 - 0.86 * farSea));
}
`;
export function swellHeight(x: number, z: number, time: number, chop: number) {
  const offset = Math.sin(x*bend.x + z*bend.z - time*bend.rate);
  x += bend.dx * offset; z += bend.dz * offset;
  let y = 0;
  for (const [u,v,k,c,a] of swells) y += a * Math.sin((x*u + z*v)*k - time*c);
  return y * chop;
}
// Terrain texels are height samples at *vertices*, not area pixels. Match
// texel centres 0.5/W ... (W-0.5)/W and follow the same square projection
// as the outer terrain before fading into the open sea. Shared by both
// shading and swell attenuation; still only one height fetch per stage.
const shelfEnd = 480;
const bottomGLSL = /* glsl */ `
uniform sampler2D heightTex;
uniform float worldHalf;
float coastFloor(vec2 p) {
  float extent = max(worldHalf, max(abs(p.x), abs(p.y)));
  float beyond = extent - worldHalf;
  if (beyond >= ${shelfEnd}.0) return -60.0;
  vec2 uv = 0.5 + p * (0.5 * ${GRID}.0 / ${GRID+1}.0 / extent);
  float h = texture2D(heightTex, uv).r;
  return mix(h, -60.0, smoothstep(32.0, ${shelfEnd}.0, beyond));
}
`;
/** The same question for the streamed map, answered from two height textures. Takes bottomGLSL's place in both shaders. */
const bigBottomGLSL = /* glsl */ `
uniform sampler2D heightTex;
uniform float worldHalf;
// the streamed map: a fine window that follows the camera, and the whole map on a coarse grid beyond it
uniform sampler2D farTex; uniform vec4 nearWin; uniform vec2 farWin;
float coastFloor(vec2 p) {
  vec2 q = ( p - nearWin.xy ) / nearWin.z, f = p / farWin.x;
  float far = max( abs( f.x ), abs( f.y ) ) > 1.0 ? -60.0 : texture2D( farTex, 0.5 + f * 0.5 * farWin.y ).r;
  float edge = max( abs( q.x ), abs( q.y ) );
  // 400 m apart is too coarse to place a beach: far off the sea simply ends at the land drawn over it
  far = min( far, -6.0 );
  if ( edge >= 1.0 ) return far;
  return mix( texture2D( heightTex, 0.5 + q * 0.5 * nearWin.w ).r, far, smoothstep( 0.8, 0.98, edge ) );
}
`;

// CPU wake anchors follow the same bilinear surface. Read the source grid
// directly, without allocating per-vertex vectors or a second height map.
export function coastFloor(H: Float32Array, x: number, z: number) {
  const extent = Math.max(HALF,Math.abs(x),Math.abs(z)), beyond = extent - HALF;
  if (beyond >= shelfEnd) return -60;
  const u = GRID * .5 * (1 + x / extent), v = GRID * .5 * (1 + z / extent);
  const i = Math.min(GRID-1, Math.floor(u)), j = Math.min(GRID-1, Math.floor(v));
  const a = j*(GRID+1)+i, b = a+GRID+1;
  const lower = H[a] + (u-i)*(H[a+1]-H[a]);
  const upper = H[b] + (u-i)*(H[b+1]-H[b]);
  const h = lower + (v-j)*(upper-lower);
  return beyond <= 32 ? h : THREE.MathUtils.lerp(h,-60,THREE.MathUtils.smoothstep(beyond,32,shelfEnd));
}

/** The streamed map is flown over higher up, where no reflection is drawn any more: fade the mirror out instead of freezing its last picture. */
const bigFrag = () => '#define STREAMED_SEA\n' + frag.replace(bottomGLSL, bigBottomGLSL).replace('useMirror > 0.5', 'useMirror > 0.001').replace('mix(skyRefl, mirrorRGB, valid)', 'mix(skyRefl, mirrorRGB, valid * useMirror)')
  // over wide water the ease back to plain sky at the picture's edges shows as dark strips: fold the picture over there instead
  .replace('smoothstep(0.004, 0.059, min(edge.x, edge.y))', 'smoothstep(-0.2, -0.1, min(edge.x, edge.y))').replace('clamp(muv, 0.004, 0.996)', 'abs(1.0 - abs(1.0 - muv))');

const vert = /* glsl */ `
#include <common>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
${waveGLSL}
uniform mat4 textureMatrix;
${bottomGLSL}
varying vec4 vMirror;
varying vec3 vWorld;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  if (swellMix > 0.0) {
    float bottom = coastFloor(wp.xz);
    float viz = 1.0 - smoothstep(630.0, ${fadeEnd}.0, max(abs(wp.x - cameraPosition.x), abs(wp.z - cameraPosition.z)));
    wp.y += swellAt(wp.xz, 0.0).x * swellMix * viz * smoothstep(5.0, 13.0, -bottom);
  }
  vWorld = wp.xyz;
  vMirror = textureMatrix * wp;
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <logdepthbuf_vertex>
  #include <fog_vertex>
}`;

const frag = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#define WAVE_SCREEN_FILTER
${waveGLSL}
uniform sampler2D normalMap;
uniform sampler2D mirror;
${bottomGLSL}
uniform float useMirror;
uniform vec3 sunDir;
uniform vec3 sunColor;
uniform vec3 horizon;
uniform vec3 zenith;
uniform vec3 shallow;
uniform vec3 deep;
uniform float rain;
uniform float bodyK;
#ifdef SEA_CLOUD_TRACE
uniform float seaCloudK;

// A low-frequency artistic trace of passing cloud banks, not a second
// sky renderer. The field is map-anchored and keeps the sky deck's drift.
float seaCloudCell(vec2 q) {
  q = fract(q * vec2(0.1031, 0.1099));
  q += dot(q, q.yx + 19.19);
  return fract(q.x * q.y * 13.73);
}
float seaCloudTrace(vec2 p, float depth, float dist) {
  if (seaCloudK <= 0.001 || depth <= 6.0 || dist >= 9850.0) return 0.0;
  p -= time * vec2(${CLOUD_WIND[0]}, ${CLOUD_WIND[1].toFixed(1)});
  p += sunDir.xz * 1170.0;
  vec2 q = vec2(dot(p, vec2(0.00063, 0.00023)), dot(p, vec2(-0.00036, 0.00088)));
  q += 0.29 * sin(vec2(q.y * 2.12 + q.x * 0.37, q.x * 1.31 - q.y * 0.62));
  vec2 i = floor(q), f = fract(q);
  f = f * f * (3.0 - 2.0 * f);
  float bank = mix(mix(seaCloudCell(i), seaCloudCell(i + vec2(1., 0.)), f.x),
                   mix(seaCloudCell(i + vec2(0., 1.)), seaCloudCell(i + vec2(1., 1.)), f.x), f.y);
  return seaCloudK * smoothstep(0.37, 0.73, bank)
      * smoothstep(6.0, 24.0, depth) * (1.0 - smoothstep(5500.0, 9850.0, dist));
}
#endif
varying vec4 vMirror;
varying vec3 vWorld;

// Four existing fetches, now in wind/cross-wind coordinates. Rotate the
// sampled slopes back too: otherwise highlights run across the wave ridges.
vec2 sampleSlope(vec2 p, float chop, out float gust) {
  const mat2 wind = mat2(0.94, -0.342, 0.342, 0.94);
  const mat2 crossWind = mat2(0.60, 0.80, -0.80, 0.60);
  vec2 a = wind * p;
  vec2 longWave = texture2D(normalMap, a / vec2(218.0, 427.0) - vec2(0.010, 0.001) * time).rg * 2.0 - 1.0;
  gust = clamp(dot(longWave, vec2(2.0, 1.5)), -1.0, 1.0);
  #ifdef STREAMED_SEA
    // Keep the original gust for foam. Anchor the three lighting bands
    // in metres so a change of viewing distance never slides their UVs.
    vec2 q = vWorld.xz;
    vec2 bend = sin(vec2(dot(q, vec2(0.0036, -0.0021)), dot(q, vec2(0.0017, 0.0043))));
    vec2 curl = sin(vec2(dot(q, vec2(0.048, 0.029)), dot(q, vec2(-0.027, 0.062))));
    vec2 ridgeUV = wind * (q + 5.2 * curl + 27.0 * bend) / vec2(39.0, 103.0);
    // Limit texture drift on broad facets and the finest glints.
    vec2 crossUV = crossWind * (q + 86.0 * bend) / vec2(839.0, 451.0) + vec2(0.001, 0.006) * time;
    vec2 rippleUV = crossWind * (q + 4.6 * curl) / vec2(5.1, 2.7) + vec2(-0.005, 0.017) * time;
  #else
    vec2 b = crossWind * p;
    vec2 ridgeUV = a / vec2(55.0, 129.0);
    vec2 crossUV = b / vec2(91.0, 65.0) + vec2(0.002, 0.015) * time;
    vec2 rippleUV = b / vec2(17.0, 11.0) + vec2(-0.012, 0.040) * time;
  #endif
  vec2 ridge = texture2D(normalMap, ridgeUV - vec2(0.026, 0.002) * time).rg * 2.0 - 1.0;
  vec2 crossing = texture2D(normalMap, crossUV).rg * 2.0 - 1.0;
  vec2 ripple = texture2D(normalMap, rippleUV).rg * 2.0 - 1.0;
  #ifdef STREAMED_SEA
    // Fade unresolved slopes by projected footprint, including at grazing angles.
    float footprint = max(length(dFdx(q)), length(dFdy(q)));
    longWave *= 0.47;
    ripple *= 2.04 * (1.0 - smoothstep(0.045, 0.26, footprint));
    ridge *= 1.36 * (1.0 - smoothstep(0.55, 3.5, footprint));
    crossing *= mix(0.71, 1.44, smoothstep(0.35, 5.0, footprint));
  #endif
  return ((longWave * 1.2 + ridge) * vec2(1.0, 0.62)) * wind
       + ((crossing + ripple * (0.54 + 0.22 * chop)) * vec2(0.78, 1.0)) * crossWind;
}

void main() {
  #include <logdepthbuf_fragment>
  vec3 toEye = cameraPosition - vWorld;
  float dist = length(toEye);
  vec3 V = toEye / max(dist, 0.001);
  // Far from the detailed mesh, merge into broad irregular wind streaks.
  // Warping the shared source UVs preserves the four normal lookups.
  float farSea = smoothstep(730.0, 2470.0, dist);
  float windSea = farSea * (1.0 - smoothstep(2850.0, 5800.0, dist));
  vec2 p = vWorld.xz;
  vec2 windWarp = vec2(0.0);
  if (windSea > 0.0) {
    windWarp = vec2(sin(dot(p, vec2(0.0041, 0.00237)) - time * 0.084),
                   sin(dot(p, vec2(-0.00191, 0.00317)) + time * 0.071));
  }
  float gust;
  vec2 rough = sampleSlope(p + 91.0 * windWarp * windSea, oceanChop, gust)
             * (1.0 + 1.45 * windSea);
  // flatten the normals with distance to avoid sparkling noise at the horizon
  float flatK = clamp(dist / 6000.0, 0.0, 0.85);
  vec3 sw = swellAt(p, farSea);
  vec2 slopes = (rough * (0.17 + 0.052 * rain) - sw.yz * 1.42) * (1.0 - flatK);

  // terrain depth below the surface
  float h = coastFloor(vWorld.xz);
  float depth = max(0.0, -h);
  // A short wave train turns parallel to local depth contours. Recover
  // the seabed gradient from the existing lookup, in world metres, so
  // the wave faces keep their direction through camera roll and zoom.
  // All screen derivatives must run before the non-uniform shore branch.
  vec2 dx = dFdx(p), dz = dFdy(p);
  vec2 dh = vec2(dFdx(h), dFdy(h));
  float det = dx.x * dz.y - dx.y * dz.x;
  float band = depth * 0.526 + time * 0.164 + gust * 0.26 + sw.x * 0.056;
  float resolved = 1.0 - smoothstep(0.12, 0.48, fwidth(band));
  float shoaling = (1.0 - smoothstep(3.0, 10.0, depth)) * (1.0 - farSea);
  float front = 0.0;
  float beach = 0.0;
  float wall = 0.0;
  if (shoaling > 0.0 && abs(det) > 1e-9) {
    vec2 deeper = vec2(dx.y * dh.y - dz.y * dh.x, dz.x * dh.x - dx.x * dh.y) / det;
    #ifdef COAST_WATER
      // At eye level one screen pixel can cover much less than the
      // interpolator's subtexel precision. Estimate the beach normal
      // over half a terrain cell to prevent stippled stripes in foam.
      float stableSlope = 1.0 - smoothstep(85.0, 190.0, dist);
      if (stableSlope > 0.0 && max(abs(p.x), abs(p.y)) < ${HALF - CELL}.0) {
        vec2 uv = 0.5 + p / ${(GRID + 1) * CELL}.0;
        vec2 offset = vec2(0.25 / ${GRID + 1}.0, 0.0);
        vec2 drop = vec2(
          textureLod(heightTex, uv - offset.xy, 0.0).r - textureLod(heightTex, uv + offset.xy, 0.0).r,
          textureLod(heightTex, uv - offset.yx, 0.0).r - textureLod(heightTex, uv + offset.yx, 0.0).r);
        deeper = mix(deeper, drop / ${CELL * 0.5}.0, stableSlope);
      }
    #endif
    // Invert the screen Jacobian for -h; fade on flat beds and quay walls.
    float slope = length(deeper);
    wall = smoothstep(0.36, 0.80, slope);
    beach = smoothstep(0.01, 0.08, slope) * (1.0 - wall);
    float strength = shoaling * resolved * beach;
    float phase = (band - 0.36) * 6.2831853;
    float faceK = strength * smoothstep(0.0, 0.65, depth);
    slopes *= 1.0 - 0.52 * shoaling;
    slopes += deeper / max(0.01, slope) * sin(phase) * faceK * 0.115 * oceanChop;
    front = smoothstep(-0.44, 0.94, cos(phase)) * faceK;
  }
  vec3 N = normalize(vec3(slopes.x, 1.0, slopes.y));

  float cosT = clamp(dot(N, V), 0.0, 1.0);
  float fresnel = 0.02 + 0.98 * pow(1.0 - cosT, 5.0);
  vec3 R = reflect(-V, N);
  vec3 refl;
  vec3 skyRefl = mix(horizon, zenith, pow(clamp(R.y, 0.0, 1.0), 0.45));
  // Alternating rough and smooth windswept patches scatter a little more
  // or less of the horizon light. This leaves distant texture after the
  // individual periodic crests have faded.
  skyRefl *= 1.0 + 0.17 * windSea * gust;
  #ifdef STREAMED_SEA
    // Soften the grazing reflection as unresolved facets merge. Retain
    // the sky's own day/night colours and a trace of the water beneath.
    float offshore = smoothstep(350.0, 4900.0, dist);
    float facet = clamp(dot(rough, vec2(0.9, 0.7)), -0.60, 0.60);
    float broad = facet * offshore;
    float horizonMix = (1.0 - smoothstep(0.0, 0.42, cosT)) * (0.52 + 0.34 * offshore);
    skyRefl = mix(skyRefl, mix(horizon, zenith, 0.28), horizonMix * 0.42);
    skyRefl *= 1.0 + 0.13 * broad;
    fresnel *= 1.0 - horizonMix * (0.27 + 0.09 * rain);
  #endif
  if (useMirror > 0.5 && vMirror.w > 0.003) {
    vec2 dis = N.xz * (0.035 + rain * 0.007) * (1.0 - flatK);
    vec2 rawUV = vMirror.xy / vMirror.w;
    vec2 muv = rawUV + dis;
    // The render target is clamped at its edges. Ease back to the sky
    // colour instead of stretching the last pixel into a reflected wall.
    vec2 edge = min(muv, 1.0 - muv);
    float valid = smoothstep(0.004, 0.059, min(edge.x, edge.y));
    vec3 mirrorRGB = texture2D(mirror, clamp(muv, 0.004, 0.996)).rgb;
    refl = mix(skyRefl, mirrorRGB, valid);
  } else {
    refl = skyRefl;
  }
  vec3 body = mix(shallow, deep, smoothstep(1.0, 38.0, depth));
  #ifdef STREAMED_SEA
    // Tint the sandy shelf in linear light. Red fades first, then green;
    // at depth return to the map palette, still lit by scatter and bodyK.
    vec3 shelfLight = exp(-depth * vec3(0.24, 0.094, 0.072));
    vec3 bed = shallow * vec3(1.28, 1.34, 1.10) + vec3(0.077, 0.089, 0.053);
    body = mix(body, mix(deep, bed, shelfLight), 0.76 - 0.35 * rain);
    body *= 1.0 + 0.22 * broad + 0.17 * facet * shelfLight.g * (1.0 - rain);
  #endif
  #ifdef COAST_WATER
    // Light returned from the sandy bed falls off fastest in red.
    // Broad shallow patches inherit the local palette and wave normals.
    float shelf = 1.0 - smoothstep(1.6, 21.0, depth);
    float shallows = exp(-0.26 * depth);
    float mottling = clamp(0.82 + 0.25 * gust + 0.11 * sw.x, 0.60, 1.16);
    vec3 lagoon = shallow * vec3(1.32, 1.76, 1.29) * mottling;
    lagoon += vec3(0.16, 0.18, 0.095) * shallows;
    body = mix(body, lagoon, shelf * (1.0 - 0.43 * rain));
    // Fine ripples break up overexposed mirror streaks above the shelf.
    fresnel *= 1.0 - 0.42 * shelf * smoothstep(0.014, 0.22, cosT);
    // Reduce the contrast of the reflected sky where planar sampling
    // runs out at the left and right edges of the viewport.
    refl = mix(refl, skyRefl, 0.24 * smoothstep(0.18, 0.96, fresnel));
    float mirrorLight = max(max(refl.r, refl.g), refl.b);
    refl /= 1.0 + max(0.0, mirrorLight - 1.0) * (0.26 + 0.30 * shelf);
  #endif
  // Lit, aerated faces over sand. Keep the palette and night dimming.
  body += shallow * vec3(0.56, 0.36, 0.24) * front * (1.0 - 0.65 * rain);
  // light scattering in the body of the wave
  float scatter = max(dot(sunDir, -V), 0.0) * 0.15 + 0.45 + 0.55 * max(sunDir.y, 0.0);
  #ifdef SEA_CLOUD_TRACE
    float cloudTrace = seaCloudTrace(p, depth, dist);
    scatter *= 1.0 - cloudTrace * 0.56;
  #endif
  vec3 col = mix(body * scatter * bodyK, refl, fresnel);
  // Readable broad cap/trough shapes even with the low preset's flat geometry.
  float modW = (1.0 - smoothstep(1100.0, 5100.0, dist)) * smoothstep(2.0, 11.0, depth);
  // Deep troughs absorb light. Crests transmit the map's shallower teal
  // on the sunward side, without tinting the reflected sky above them.
  float face = dot(N.xz, sunDir.xz);
  float windPatch = sw.x * (0.76 + 0.24 * gust) + 1.12 * gust;
  // Broad, restrained colour variation survives where individual crests
  // are too far away to resolve. Do not add wholesale whitecaps there.
  float farTint = gust * windSea;
  float transmission = smoothstep(-0.8, 1.95, windPatch + 4.0 * face + farTint);
  col += bodyK * modW * (1.0 - fresnel) * (shallow * transmission * 0.23
        + body * clamp(face * 1.5 + sw.x * 0.14, -0.35, 0.22));
  // Narrow silver path in clear weather; dim and spread it in a squall.
  float specDot = clamp(dot(R, sunDir), 0.0, 1.0);
  float spec = pow(specDot, mix(690.0, 195.0, rain)) * (6.2 - 4.9 * rain)
             + pow(specDot, 64.0) * 0.29;
  #ifdef SEA_CLOUD_TRACE
    spec *= 1.0 - cloudTrace * 0.89;
  #endif
  col += sunColor * spec * (1.0 - flatK * 0.7);

  // A crest is a broken windrow, not a solid painted band on every hill.
  // Reuse the breakup + shoreline taps for two scales of foam, including
  // open water. Overwrite glints under froth rather than glazing it.
  vec2 foamP = vec2(dot(vWorld.xz, vec2(0.94, 0.342)), dot(vWorld.xz, vec2(-0.342, 0.94)));
  vec2 fleck = texture2D(normalMap, foamP / vec2(32.0, 71.0) - vec2(time * 0.062, time * 0.003)).rg;
  float fn = texture2D(normalMap, vWorld.xz / 13.0 - vec2(time * 0.036, time * 0.011)).r;
  float breakup = fleck.r + (fleck.g - 0.5) * 0.45 + (fn - 0.5) * 0.60;
  float crest = windPatch * 0.68 + 0.82 * (breakup - 0.5);
  float cap = smoothstep(0.58 + 0.24 * oceanChop, 1.35 + 0.30 * oceanChop, crest)
            * smoothstep(0.49, 0.76, breakup) * modW * (0.57 + rain * 0.17);
  col = mix(col, vec3(0.68, 0.79, 0.82) * bodyK, cap);
  // Each breaker travels from deeper shallows toward the waterline. Its
  // smooth outline and fine bubble lace use separate scales: fine noise
  // breaks up the *opacity*, but no longer yanks the whole lip back and forth.
  float froth = 0.0;
  if (h > -4.4 && h < 0.4) {
    float shoal = 1.0 - smoothstep(0.62, 4.4, depth);
    float shore = shoal * 0.23;
    if (farSea < 1.0) {
      float lace = 0.5 + (fn - 0.5) * 1.24 + (breakup - 0.5) * 0.83;
      float age = fract(band);
      float train = floor(band);
      // Set packets curve and arrive unevenly along the beach. The
      // packet varies each crest, while the swell bends the broad signature.
      float packet = sin(train * 2.29 + dot(p, vec2(0.030, 0.040)) + gust * 0.50);
      float centre = 0.36 + 0.085 * packet + 0.045 * gust;
      float cut = smoothstep(-0.44, 0.65, packet + 1.26 * gust + (fleck.g - 0.5) * 2.7);
      float broken = smoothstep(0.34, 0.66, lace + 0.116 * gust);
      float lip = smoothstep(centre - 0.18, centre - 0.055, age) *
        (1.0 - smoothstep(centre + 0.044, centre + 0.15, age));
      float tail = smoothstep(centre + 0.045, centre + 0.14, age) *
        (1.0 - smoothstep(0.75, 0.93, age));
      float head = lip * (0.08 + 0.88 * cut) * (0.34 + 0.66 * broken);
      float bubbles = tail * smoothstep(0.44, 0.70, lace) * (0.08 + 0.51 * cut);
      // A little residual swash at the foot of the beach survives the crest.
      float edge = 1.0 - smoothstep(0.045, 0.69, depth);
      // Leave ragged, receding islands of foam in the backwash.
      float pool = smoothstep(0.39, 0.66, lace + 0.16 * packet * tail);
      float wash = edge * (0.045 + 0.22 * broken + 0.23 * tail * pool);
      float nearShore = min(0.92, (head + bubbles) * shoal + wash);
      // A flat shallow shelf has no breaking edge, and a steep bank
      // receives a single turbulent impact instead of parallel rollers.
      // Use the continuous swell, not the wrapping crest packet, to
      // push an irregular foam rim off the bank and let it drain back.
      float surge = smoothstep(-1.45, 1.45, sw.x + 0.54 * gust);
      float reach = (0.16 + 0.39 * surge + 0.13 * (fleck.g - 0.5))
                  * (1.0 + 0.95 * wall);
      float rim = 1.0 - smoothstep(0.025, 0.21, abs(depth - reach));
      float contact = (0.14 + 0.46 * broken) * rim
                    + wall * (0.09 + 0.44 * surge) * pool
                      * (1.0 - smoothstep(0.15, 1.46, depth));
      nearShore *= 0.08 + 0.92 * beach;
      nearShore += (0.92 - nearShore) * min(1.0, contact) * (beach + wall);
      // Blend unresolved trains to their broad coverage before they alias.
      nearShore = mix(shoal * 0.23, nearShore, resolved);
      shore = mix(nearShore, shoal * 0.23, farSea);
    }
    #ifdef COAST_WATER
      // The ripple crests collapse into a thin wet edge, then dissipate
      // in patches between sets. Reuse the two existing foam taps.
      float swash = 0.31 + 0.16 * sin(time * 1.03 + sw.x * 0.61 + gust);
      float tongue = depth - swash + 0.26 * (breakup - 0.5);
      float laceEdge = 1.0 - smoothstep(0.028, 0.19, abs(tongue));
      float laceFill = smoothstep(0.31, 0.69, breakup + 0.08 * gust);
      float ripple = laceEdge * (0.32 + 0.49 * laceFill) * (beach + 0.34 * wall);
      float collapse = front * smoothstep(0.19, 0.82, depth) * (1.0 - smoothstep(1.5, 3.8, depth));
      float patches = (ripple + collapse * (0.12 + 0.49 * laceFill)) * resolved * (1.0 - farSea);
      shore += (1.0 - shore) * clamp(patches, 0.0, 0.92);
      shore *= 0.89 + 0.11 * laceFill;
    #endif
    shore *= 1.0 - smoothstep(0.0, 0.4, h);
    froth = shore;
    col = mix(col, vec3(0.85, 0.93, 0.95) * bodyK, shore);
  }
  // rain darkens and roughens
  col *= 1.0 - rain * 0.12;
  float alpha = mix(0.55, 1.0, smoothstep(0.0, 5.0, depth));
  #ifdef COAST_WATER
    // A transparent toe and a coloured inner shelf keep the sand visible.
    alpha = mix(0.36, 1.0, smoothstep(0.0, 3.6, depth));
    alpha += (1.0 - alpha) * smoothstep(0.35, 0.96, fresnel) * 0.38;
  #endif
  alpha += (1.0 - alpha) * froth;
  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #ifdef COAST_WATER
    ${coastalFog('dist', 'vWorld.y')}
  #else
    #include <fog_fragment>
  #endif
}`;

/**
 * Offset of the reflection's oblique near plane (clip-space units, as three's Reflector clipBias). It was 0.3, which
 * tilted the plane far enough that seabed far away came through (the edge skirts of shoreline terrain chunks showed
 * as lines over the sea from altitude); a small bias keeps the cut at the waterline.
 */
const MIRROR_CLIP_BIAS = 0.003;

// Positive surface heights receive a damp margin directly on the existing
// triangles. Restrict it to sand and its submerged lip. A mask texel is a
// grid vertex, including the last row, as for coastFloor().
function sandBoundary(w: World) {
  const mask = new Uint8Array(w.surf.length);
  for (let i = 0; i < mask.length; i++) {
    const s = w.surf[i];
    if (s === Surf.Sand || (s === Surf.Seabed && w.heights[i] < 0)) mask[i] = 255;
  }
  const tex = new THREE.DataTexture(mask, GRID + 1, GRID + 1, THREE.RedFormat);
  tex.name = 'Coast | sand and seabed';
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

const wetMargin = /* glsl */ `
  float wetFilm = 0.0;
  vec2 coastP = vCoastWorld.xz;
  vec2 sandX = dFdx(coastP), sandY = dFdy(coastP);
  float shoreDistance = length(vViewPosition);
  if (vCoastWorld.y > -3.0 && vCoastWorld.y < 4.5 && shoreDistance < 680.0) {
    vec2 maskUV = 0.5 + coastP * ${GRID}.0 / ${(GRID + 1) * HALF * 2}.0;
    float inside = 1.0 - smoothstep(${HALF - 20}.0, ${HALF}.0, max(abs(coastP.x), abs(coastP.y)));
    float sand = smoothstep(0.47, 0.88, textureLod(uCoastMask, maskUV, 0.0).r) * inside;
    sand *= 1.0 - smoothstep(270.0, 680.0, shoreDistance);
    if (sand > 0.0) {
      // Filter the macro wash and fine grain independently at grazing angles.
      vec3 grains = textureGrad(uCoastSand, coastP / 6.8, sandX / 6.8, sandY / 6.8).rgb;
      float grain = dot(grains, vec3(0.30, 0.56, 0.14));
      float drift = sin(dot(coastP, vec2(0.068, 0.089)) + 0.69 * sin(coastP.y * 0.16));
      #ifndef COAST_LOW
        const mat2 turn = mat2(0.042, 0.031, -0.031, 0.042);
        float broad = textureGrad(uCoastSand, turn * coastP, turn * sandX, turn * sandY).g;
        drift += 1.8 * (broad - 0.42);
      #endif
      float runup = 0.17 * sin(uCoastTime * 1.03 + 0.86 * drift);
      float level = vCoastWorld.y + drift * 0.22 + (grain - 0.42) * 0.43;
      float damp = 1.0 - smoothstep(0.75, 2.12, level);
      float film = 1.0 - smoothstep(0.05, 0.62, level - runup);
      wetFilm = sand * (0.36 * damp + 0.57 * film) * smoothstep(-3.0, -0.25, vCoastWorld.y);
      #ifdef COAST_LOW
        // Without a detail normal, break the wide specular lobe with grain.
        wetFilm *= 0.46 + 0.29 * smoothstep(0.12, 0.45, grain);
      #endif
      float margin = sand * (1.0 - smoothstep(1.86, 4.25, vCoastWorld.y))
                          * smoothstep(-3.0, -0.25, vCoastWorld.y);
      float grainDetail = clamp(0.46 + 1.68 * grain, 0.42, 1.52);
      vec3 beachColour = mix(diffuseColor.rgb, vec3(0.61, 0.46, 0.27) * grainDetail, 0.52);
      beachColour *= 1.0 - 0.39 * damp - 0.18 * film;
      diffuseColor.rgb = mix(diffuseColor.rgb, beachColour, margin);
    }
  }
`;

export class Water {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  heightTex: THREE.DataTexture;
  rt: THREE.WebGLRenderTarget | null = null;
  mirrorCam = new THREE.PerspectiveCamera();
  textureMatrix = new THREE.Matrix4();
  private big?: SeaFloor;
  private planar: boolean;
  private visualClock = 0;
  private eyeX = 0; private eyeZ = 0;
  private readonly waveGeometry: number;
  private readonly gridStep: number;
  private waveStrength: number;

  constructor(public w: World, sky: { sunDir: THREE.Vector3; sun: THREE.DirectionalLight; horizon: THREE.Color; zenith: THREE.Color; lightLevel: number; enableCoast?(): void }, planar: boolean, rain: number, quality: 'low'|'medium'|'high' = 'medium') {
    this.planar = planar;
    this.waveGeometry = quality === 'low' ? 0 : quality === 'medium' ? 0.83 : 1;
    this.waveStrength = 0.9 + rain * 0.37;
    const big = w instanceof BigWorld ? (this.big = new SeaFloor(w, quality === 'low' ? 512 : 1024)) : undefined;
    const W = GRID + 1;
    const data = new Uint16Array(big ? 0 : W * W);
    if (!big) for (let i = 0; i < W * W; i++) data[i] = THREE.DataUtils.toHalfFloat(w.heights[i]);
    this.heightTex = big ? big.near : new THREE.DataTexture(data, W, W, THREE.RedFormat, THREE.HalfFloatType);
    this.heightTex.magFilter = this.heightTex.minFilter = THREE.LinearFilter;
    this.heightTex.needsUpdate = true;
    const pal = w.def.palette;
    if (planar) this.rt = new THREE.WebGLRenderTarget(512, 512, { type: THREE.HalfFloatType });
    this.material = new THREE.ShaderMaterial({
      vertexShader: big ? vert.replace(bottomGLSL, bigBottomGLSL) : vert, fragmentShader: big ? bigFrag() : frag, fog: true, transparent: true,
      defines: quality === 'low' ? {} : { SEA_CLOUD_TRACE: 1 },
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
        time: { value: 0 }, swellMix: {value:this.waveGeometry}, oceanChop:{value:this.waveStrength}, normalMap: { value: null }, mirror: { value: null }, heightTex: { value: null }, useMirror: { value: planar ? 1 : 0 },
        sunDir: { value: new THREE.Vector3() }, sunColor: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, zenith: { value: new THREE.Color() },
        shallow: { value: new THREE.Color() }, deep: { value: new THREE.Color() }, worldHalf: { value: HALF }, rain: { value: rain }, bodyK: { value: 1 }, seaCloudK: { value: 0 }, textureMatrix: { value: this.textureMatrix },
      }]),
    });
    const u = this.material.uniforms;
    u.normalMap.value = waterNormals().clone();
    u.heightTex.value = this.heightTex;
    u.mirror.value = this.rt?.texture ?? null;
    if (big) { this.material.polygonOffset = true; this.material.polygonOffsetFactor = 0; this.material.polygonOffsetUnits = 3; u.farTex = { value: big.far }; u.nearWin = { value: big.win }; u.farWin = { value: big.farWin }; }
    u.textureMatrix.value = this.textureMatrix;
    u.sunDir.value.copy(sky.sunDir);
    u.sunColor.value.copy(sky.sun.color).multiplyScalar(1.2);
    // at night the water's own colour and the foam are lit by the moon only, and the moon's glint is weaker than the sun's
    if (sky.lightLevel < 1) { u.bodyK.value = sky.lightLevel; u.sunColor.value.multiplyScalar(0.45); }
    u.horizon.value.copy(sky.horizon);
    u.zenith.value.copy(sky.zenith);
    u.shallow.value.setHex(pal.water);
    u.deep.value.setHex(pal.waterDeep);
    // Nonuniform square grid: subdivisions near the camera, almost none at the horizon.
    const step = this.gridStep = quality === 'high' ? 20 : 28;
    // At least half a guard cell outside the fade, even on snap frames.
    const cells = Math.floor(1040 / step);
    const axis = this.waveGeometry
      ? [-40000,-12000,-3000,-1600,...Array.from({length:cells*2+1},(_,i)=>(i-cells)*step),1600,3000,12000,40000]
      : [-40000,-1000,0,1000,40000];
    // from 6 km up on the big map the sea runs on far past the old 40 km edge
    if (big) { axis[0] = -110000; axis[axis.length - 1] = 110000; }
    const n = axis.length;
    const g = new THREE.PlaneGeometry(1, 1, n-1, n-1);
    g.rotateX(-Math.PI/2);
    const coords = g.attributes.position;
    for(let j=0;j<n;j++)for(let i=0;i<n;i++) coords.setXYZ(j*n+i,axis[i],0,axis[j]);
    coords.needsUpdate = true;
    this.mesh = new THREE.Mesh(g, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    this.mesh.position.y = 0;
    if (planar) {
      // an occlusion query round the water's own draw says whether any of it reached the screen; while none does
      // (inland, behind a ridge) the reflection pass, a second render of the whole scene, is skipped
      this.mesh.onBeforeRender = (r) => {
        if (this.q.active || this.q.pending) return;
        const gl = r.getContext() as WebGL2RenderingContext;
        if (!this.q.obj) {
          this.q.obj = gl.createQuery();
          this.q.gl = gl;
        }
        if (!this.q.obj) return;
        gl.beginQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE, this.q.obj); this.q.active = true;
      };
      this.mesh.onAfterRender = (r) => {
        if (!this.q.active) return;
        const gl = r.getContext() as WebGL2RenderingContext;
        gl.endQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE); this.q.active = false; this.q.pending = true;
      };
    }
    const surface = coastSurfaces.get(w);
    if (surface && !this.big && sky.enableCoast) {
      sky.enableCoast();
      this.attachCoast(quality === 'low', surface);
    }
  }

  private sandTexture?: THREE.Texture;
  private sandMask?: THREE.DataTexture;

  /** Call once after terrain construction, before the first frame. Preserve
   * any material work already installed by the terrain renderer. */
  private attachCoast(low: boolean, terrain: THREE.MeshStandardMaterial) {
    if (this.sandTexture || this.big || !['pacific', 'desert', 'alpine', 'metro'].includes(this.w.def.id)) return;
    this.material.defines.COAST_WATER = 1;
    this.material.needsUpdate = true;
    const url = low ? new URL('./coast/sand-512.webp', import.meta.url).href
                    : new URL('./coast/sand-1024.webp', import.meta.url).href;
    const sand = this.sandTexture = new THREE.TextureLoader().load(url);
    sand.name = 'Coast | damp sand';
    sand.wrapS = sand.wrapT = THREE.RepeatWrapping;
    sand.colorSpace = THREE.SRGBColorSpace;
    sand.anisotropy = low ? 2 : 4;
    const mask = this.sandMask = sandBoundary(this.w);
    const previous = terrain.onBeforeCompile;
    // D1 and D4 can finish decoding after the first frame.
    const key = terrain.customProgramCacheKey.bind(terrain);
    terrain.customProgramCacheKey = () => key() + (low ? '-littoral-low' : '-littoral');
    terrain.onBeforeCompile = (sh, renderer) => {
      previous.call(terrain, sh, renderer);
      sh.uniforms.uCoastSand = { value: sand };
      sh.uniforms.uCoastMask = { value: mask };
      sh.uniforms.uCoastTime = this.material.uniforms.time;
      const position = 'varying vec3 vCoastWorld;\n';
      sh.vertexShader = position + sh.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\nvCoastWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = position + (low ? '#define COAST_LOW\n' : '') +
        'uniform sampler2D uCoastSand, uCoastMask;\nuniform float uCoastTime;\n' +
        sh.fragmentShader
          .replace('#include <alphamap_fragment>', wetMargin + '\n#include <alphamap_fragment>')
          .replace('#include <metalnessmap_fragment>',
            'roughnessFactor = mix(roughnessFactor, 0.51, wetFilm);\n#include <metalnessmap_fragment>')
          .replace('#include <fog_fragment>', coastalFog('shoreDistance', 'vCoastWorld.y'));
    };
    terrain.needsUpdate = true;
  }

  private q = { gl: null as WebGL2RenderingContext | null, obj: null as WebGLQuery | null, active: false, pending: false, seen: true };

  /** whether the water was on screen at the last answered query (true until one has answered) */
  waterSeen(renderer: THREE.WebGLRenderer) {
    const q = this.q;
    if (q.pending && q.obj) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (gl.getQueryParameter(q.obj, gl.QUERY_RESULT_AVAILABLE)) { q.seen = !!gl.getQueryParameter(q.obj, gl.QUERY_RESULT); q.pending = false; }
    }
    return q.seen;
  }

  setSize(w: number, h: number) {
    if (this.rt) this.rt.setSize(Math.max(256, Math.floor(w * 0.5)), Math.max(256, Math.floor(h * 0.5)));
  }

  private _n = new THREE.Vector3(0, 1, 0); private _mp = new THREE.Vector3(); private _cp = new THREE.Vector3();
  private _rot = new THREE.Matrix4(); private _look = new THREE.Vector3(); private _tgt = new THREE.Vector3(); private _view = new THREE.Vector3();
  private _plane = new THREE.Plane(); private _clip = new THREE.Vector4(); private _q = new THREE.Vector4();

  /** Render the reflection pass. Call before the main render. */
  renderMirror(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, around?: (on: boolean) => void) {
    if (!this.rt || !this.waterSeen(renderer)) return;
    this._mp.set(camera.position.x, 0, camera.position.z);
    this._cp.setFromMatrixPosition(camera.matrixWorld);
    if (this._cp.y <= 0.2) return;
    const view = this._view.subVectors(this._mp, this._cp);
    view.reflect(this._n).negate().add(this._mp);
    this._rot.extractRotation(camera.matrixWorld);
    this._look.set(0, 0, -1).applyMatrix4(this._rot).add(this._cp);
    const target = this._tgt.subVectors(this._mp, this._look);
    target.reflect(this._n).negate().add(this._mp);
    const mc = this.mirrorCam;
    mc.position.copy(view);
    mc.up.set(0, 1, 0).applyMatrix4(this._rot).reflect(this._n);
    mc.lookAt(target);
    mc.far = camera.far; mc.near = camera.near;
    mc.updateMatrixWorld();
    mc.projectionMatrix.copy(camera.projectionMatrix);
    this.textureMatrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    this.textureMatrix.multiply(mc.projectionMatrix).multiply(mc.matrixWorldInverse);
    // oblique near plane clipping at the water surface
    this._plane.setFromNormalAndCoplanarPoint(this._n, this._mp).applyMatrix4(mc.matrixWorldInverse);
    const clip = this._clip.set(this._plane.normal.x, this._plane.normal.y, this._plane.normal.z, this._plane.constant);
    const pm = mc.projectionMatrix, q = this._q;
    q.x = (Math.sign(clip.x) + pm.elements[8]) / pm.elements[0];
    q.y = (Math.sign(clip.y) + pm.elements[9]) / pm.elements[5];
    q.z = -1; q.w = (1 + pm.elements[10]) / pm.elements[14];
    clip.multiplyScalar(2 / clip.dot(q));
    pm.elements[2] = clip.x; pm.elements[6] = clip.y; pm.elements[10] = clip.z + 1 - MIRROR_CLIP_BIAS; pm.elements[14] = clip.w;
    mc.layers.mask = camera.layers.mask;
    mc.layers.disable(2); // effects flagged as non-reflective
    const prevRT = renderer.getRenderTarget(), prevShadow = renderer.shadowMap.autoUpdate;
    this.mesh.visible = false;
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(this.rt);
    renderer.clear();
    around?.(true);
    renderer.render(scene, mc);
    around?.(false);
    renderer.setRenderTarget(prevRT);
    renderer.shadowMap.autoUpdate = prevShadow;
    this.mesh.visible = true;
  }

  setWeather(state:VisualWeather,sky:{horizon:THREE.Color;zenith:THREE.Color;sun:THREE.DirectionalLight;lightLevel:number}) {
    const u=this.material.uniforms;
    this.waveStrength=state.chop;
    u.oceanChop.value=this.waveStrength;
    u.rain.value=state.rain;
    // Broken clouds show contrast; an opaque squall or moonlit sea
    // stays evenly dimmed by the existing weather tint.
    u.seaCloudK.value=sky.lightLevel<1 ? 0 : .47
      * THREE.MathUtils.smoothstep(state.cloud,.16,.58)
      * (1-.78*THREE.MathUtils.smoothstep(state.cloud,.74,1))
      * (1-.68*state.rain);
    u.horizon.value.copy(sky.horizon);
    u.zenith.value.copy(sky.zenith);
    u.sunColor.value.copy(sky.sun.color).multiplyScalar((sky.lightLevel<1?.54:1.2)*(1-state.dim*.64));
    u.bodyK.value=sky.lightLevel*(1-state.dim*.22);
  }

  update(t: number, camPos: THREE.Vector3) {
    this.material.uniforms.time.value = this.visualClock = t;
    // Keep the tessellation lattice in world space. Dragging it continuously
    // with the eye resamples the swell beneath stationary wakes and piers.
    this.eyeX = camPos.x; this.eyeZ = camPos.z;
    if (this.big) { this.big.follow(camPos); if (this.rt) this.material.uniforms.useMirror.value = 1 - THREE.MathUtils.smoothstep(camPos.y, 2600, 3900); }
    const step = this.gridStep;
    this.mesh.position.x = Math.round(camPos.x / step) * step;
    this.mesh.position.z = Math.round(camPos.z / step) * step;
  }

  /** Visual foam follows the same swell phase; never feeds back into controls or vehicle state. */
  heightAt(x: number, z: number) {
    if (!this.waveGeometry) return 0;
    const dist = Math.max(Math.abs(x-this.eyeX), Math.abs(z-this.eyeZ));
    if (dist >= fadeEnd) return 0;
    const depth = -(this.big ? this.w.heightAt(x, z) : coastFloor(this.w.heights,x,z));
    if (depth <= 5) return 0;
    const shore = depth >= 13 ? 1 : THREE.MathUtils.smoothstep(depth,5,13);
    return swellHeight(x,z,this.visualClock,this.waveStrength) * this.waveGeometry * shore *
      (1 - THREE.MathUtils.smoothstep(dist, 630, fadeEnd));
  }

  dispose() {
    this.sandTexture?.dispose();
    this.sandMask?.dispose();
    this.rt?.dispose(); this.heightTex.dispose(); this.big?.dispose();
    this.material.uniforms.normalMap.value?.dispose();
    this.material.dispose(); this.mesh.geometry.dispose();
    const q = this.q, gl = q.gl;
    if (q.obj && gl && !gl.isContextLost()) {
      const target = gl.ANY_SAMPLES_PASSED_CONSERVATIVE;
      if (q.active && gl.getQuery(target, gl.CURRENT_QUERY) === q.obj) gl.endQuery(target);
      gl.deleteQuery(q.obj);
    }
    q.gl = null; q.obj = null; q.active = q.pending = false;
  }
}

// ------------------------------------------------------------------------------- wakes
interface FoamSample { x: number; z: number; t: number; w: number; speed: number; run: number; yaw: number; pass: number }
interface Trail { pts: FoamSample[]; mesh: THREE.Mesh; geo: THREE.BufferGeometry; last: number; pass: number; direction: number; split: boolean; indexKey: string }

let foamTex: THREE.Texture | null = null;
function foam() {
  if (foamTex) return foamTex;
  const S = 128, n = tileNoise(S, 404, 8, 4, 0.6), c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d')!, img = g.createImageData(S, S);
  for (let i = 0; i < S * S; i++) {
    const v = THREE.MathUtils.clamp((n[i] - 0.33) * 2.75, 0, 1);
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = 255; img.data[i * 4 + 3] = v * 255;
  }
  g.putImageData(img, 0, 0);
  foamTex = new THREE.CanvasTexture(c); foamTex.wrapS = foamTex.wrapT = THREE.RepeatWrapping;
  return foamTex;
}

const lanes = [-1,-0.77,-0.52,-0.27,0,0.27,0.52,0.77,1];
const profile = [0,0.85,0.15,0.34,0.82,0.34,0.15,0.85,0];
const life = 30;
const strips = (lanes.length - 1) * 6;

export class Wakes {
  group = new THREE.Group();
  trails = new Map<number, Trail>();
  mat: THREE.MeshBasicMaterial;
  private readonly workboatMat?: THREE.MeshBasicMaterial;
  t = 0;
  private clock = 0;
  private samples = 62;
  constructor(shoreHeight?: THREE.Texture) {
    this.mat = new THREE.MeshBasicMaterial({map:foam(),transparent:true,depthWrite:false,
      vertexColors:true, side:THREE.DoubleSide,forceSinglePass:true,
      polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,fog:true});
    this.group.layers.set(2);
    if (shoreHeight) {
      // Civilian wakes share Water's shoreline heightfield and the animated
      // texture. Mask fragments, not vertices: half a wake quad may be wet
      // while the other half crosses a beach. No extra draw or texture.
      const mat = this.mat.clone();
      mat.customProgramCacheKey = () => 'workboat-wake-shore-v1';
      mat.onBeforeCompile = shader => {
        shader.uniforms.heightTex = {value:shoreHeight};
        shader.uniforms.worldHalf = {value:HALF};
        shader.vertexShader = 'varying vec2 wakeWorldXZ;\n' + shader.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\nwakeWorldXZ=(modelMatrix*vec4(transformed,1.)).xz;');
        shader.fragmentShader = `${bottomGLSL}\nvarying vec2 wakeWorldXZ;\n` + shader.fragmentShader.replace('#include <color_fragment>',
          '#include <color_fragment>\ndiffuseColor.a *= smoothstep(.18,2.35,-coastFloor(wakeWorldXZ));');
      };
      this.workboatMat = mat;
    }
  }

  setQuality(quality: 'low'|'medium'|'high') { this.samples = quality === 'low' ? 36 : quality === 'medium' ? 62 : 72; }

  track(id: number, x: number, z: number, yaw: number, speed: number, beam: number, length: number, split = false) {
    const abs = Math.abs(speed);
    if(abs < 0.85) return;
    let tr = this.trails.get(id);
    if (!tr) {
      const geo = new THREE.BufferGeometry();
      const at = (size:number) => new THREE.BufferAttribute(new Float32Array(this.samples*lanes.length*size),size).setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('position',at(3));geo.setAttribute('uv',at(2));geo.setAttribute('color',at(4));
      const idx: number[] = [];
      for(let i=0;i<this.samples-1;i++)for(let j=0;j<lanes.length-1;j++){
        const a=i*lanes.length+j,b=a+lanes.length;idx.push(a,b,a+1,a+1,b,b+1);
      }
      geo.setIndex(idx);
      if(split) geo.index!.setUsage(THREE.DynamicDrawUsage);
      const mesh = new THREE.Mesh(geo,split?(this.workboatMat??this.mat):this.mat);
      mesh.frustumCulled=false;mesh.renderOrder=3;mesh.layers.set(2);
      tr={pts:[],mesh,geo,last:this.t,pass:0,direction:0,split,indexKey:''};this.trails.set(id,tr);this.group.add(mesh);
    }
    tr.last=this.t;
    const rear=speed>0?1:-1;
    const sx=x-Math.sin(yaw)*length*0.47*rear,sz=z-Math.cos(yaw)*length*0.47*rear;
    const w=beam*(0.42+Math.min(1,abs/10)*0.37);
    // Moving the emitter to the other end of a workboat is not travel
    // through the hull. Keep its previous foam, but do not connect the runs.
    if(tr.split && tr.direction && rear!==tr.direction && tr.pts.length){
      ++tr.pass;
      const head={x:sx,z:sz,t:this.t,w,speed:abs,run:0,yaw,pass:tr.pass};
      tr.pts.unshift(head,{...head});
      if(tr.pts.length>this.samples)tr.pts.length=this.samples;
      tr.direction=rear;
      return;
    }
    tr.direction=rear;
    const p0=tr.pts[0], committed=tr.pts[1]??p0;
    const gap=committed?Math.hypot(sx-committed.x,sz-committed.z):0;
    if(p0&&Math.hypot(sx-p0.x,sz-p0.z)>Math.max(110,abs*2)) tr.pts.length=0;
    if(!tr.pts.length){
      tr.pts.push({x:sx,z:sz,t:this.t,w,speed:abs,run:0,yaw,pass:tr.pass},{x:sx,z:sz,t:this.t,w,speed:abs,run:0,yaw,pass:tr.pass});
    } else if(gap>(this.samples<=36?12:8)){
      const n={x:sx,z:sz,t:this.t,w,speed:abs,run:(committed?.run??0)+gap,yaw,pass:tr.pass};
      Object.assign(tr.pts[0],n);tr.pts.unshift({...n});
      if(tr.pts.length>this.samples)tr.pts.length=this.samples;
    } else Object.assign(tr.pts[0],{x:sx,z:sz,t:this.t,w,speed:abs,run:(committed?.run??0)+gap,yaw,pass:tr.pass});
  }

  remove(id:number){
    const tr=this.trails.get(id);if(!tr)return;
    this.group.remove(tr.mesh);tr.geo.dispose();this.trails.delete(id);
  }

  update(dt:number,height:(x:number,z:number)=>number=()=>0) {
    this.t+=dt;this.clock+=dt;
    // Fixed refresh budget; the GPU interpolates textures between two distinct frames by material offset.
    this.mat.map!.offset.y = -(this.t * 0.11) % 1;
    const interval=this.samples<=36?1/24:1/40;
    if(this.clock<interval)return;
    this.clock%=interval;
    for (const [id,tr] of this.trails) {
      const pts=tr.pts;
      while(pts.length&&this.t-pts[pts.length-1].t>life)pts.pop();
      if(!pts.length&&this.t-tr.last>1){this.remove(id);continue;}
      const pos=tr.geo.attributes.position.array as Float32Array;
      const uv=tr.geo.attributes.uv.array as Float32Array;
      const rgb=tr.geo.attributes.color.array as Float32Array;
      const n=pts.length;
      let headRun=0, cuts=0, indexKey='';
      for(let i=0;i<n;i++){
        const p=pts[i], next=pts[Math.min(i+1,n-1)], prev=pts[Math.max(i-1,0)];
        const q=next.pass===p.pass?next:p, o=prev.pass===p.pass?prev:p;
        if(i===0 || prev.pass!==p.pass)headRun=p.run;
        if(i>0 && prev.pass!==p.pass){++cuts;indexKey+=i+',';}
        const dx=q.x-o.x,dz=q.z-o.z,len=Math.hypot(dx,dz);
        const rx=len>0.001?-dz/len:Math.cos(p.yaw), rz=len>0.001?dx/len:-Math.sin(p.yaw);
        const age=this.t-p.t, freshness=Math.sqrt(Math.max(0,1-age/life));
        const amp=Math.min(1,p.speed/6);
        const width=p.w+age*(0.73 + amp*1.15);
        const gapFromTail=Math.max(0,headRun-p.run);
        const taper=THREE.MathUtils.smoothstep(gapFromTail,0.3,Math.max(5,p.w*0.75));
        for(let j=0;j<lanes.length;j++){
          const v=i*lanes.length+j,u=lanes[j],sway=Math.sin(p.run*0.045+age*0.38)*1.55*age/life*(1-Math.abs(u));
          const x=p.x+rx*(u*width+sway),z=p.z+rz*(u*width+sway);
          pos[v*3]=x;pos[v*3+1]=height(x,z)+0.55;pos[v*3+2]=z;
          uv[v*2]=(u+1)*0.72;uv[v*2+1]=p.run/37;
          rgb[v*4]=0.83+j*0.012;rgb[v*4+1]=0.97;rgb[v*4+2]=1;
          rgb[v*4+3]=profile[j]*freshness*amp*taper*(0.84+0.16*Math.sin(p.run*0.097+age*0.65));
        }
      }
      if(n>1) for(const name of ['position','uv','color']){
        const attr=tr.geo.getAttribute(name) as THREE.BufferAttribute;
        attr.clearUpdateRanges();
        attr.addUpdateRange(0,n*lanes.length*attr.itemSize);
        attr.needsUpdate=true;
      }
      const count=Math.max(0,n-1-cuts)*strips;
      if(tr.split){
        // Keep the existing index buffer. Upload only when breaks move.
        if(cuts) indexKey=n+':'+indexKey;
        if(indexKey!==tr.indexKey){
          const index=tr.geo.index!;
          let write=0;
          const rows=cuts?n:this.samples;
          for(let i=0;i<rows-1;i++)if(!cuts||pts[i].pass===pts[i+1].pass){
            for(let j=0;j<lanes.length-1;j++){
              const a=i*lanes.length+j,b=a+lanes.length;
              index.setX(write++,a);index.setX(write++,b);index.setX(write++,a+1);
              index.setX(write++,a+1);index.setX(write++,b);index.setX(write++,b+1);
            }
          }
          index.clearUpdateRanges();
          if(write){index.addUpdateRange(0,write);index.needsUpdate=true;}
          tr.indexKey=indexKey;
        }
      }
      tr.geo.setDrawRange(0,count);
    }
  }

  dispose() { for(const id of [...this.trails.keys()])this.remove(id);this.mat.dispose();this.workboatMat?.dispose(); }
}
