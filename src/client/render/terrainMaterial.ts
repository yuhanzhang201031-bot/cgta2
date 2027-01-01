// Four original landscapes only. All masks and coordinates below belong to the
// material; the mesh, surface IDs, geometry LOD and world queries stay untouched.
import * as THREE from 'three';
import { CELL, GRID, HALF, Surf, type World } from '../../shared/world';
import { Noise2D } from '../../shared/noise';
import type { Graphics } from '../settings';
import { metroUnderlay } from './metroGround';

const layerCount = 15;
const columns = 4;
// Row index is the close-up layer. Each row gives aerial layer index,
// close-up span and aerial span (metres). See the attribution sheet.
const scales = [
  [10, 5.1, 219], // grass
  [14, 4.9, 181], // straw
  [14, 2.8, 168], // soil
  [11, 3.4, 201], // gravel
  [11, 8.2, 272], // cliff
  [12, 4.8, 263], // sand
  [12, 3.7, 203], // wet sand
  [13, 5.0, 328], // snow
  [8, 5.8, 82],   // asphalt
  [9, 4.8, 97],   // concrete
].map(([layer, near, far]) => new THREE.Vector3(layer, near, far));
type Shader = Parameters<THREE.Material['onBeforeCompile']>[0];

// Static relative URLs are also recognized by scripts/pack-offline.mjs.
async function decode(url: string) {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

async function loadArray(low: boolean, stopped: () => boolean) {
  const side = low ? 512 : 1024;
  const [color, relief] = await Promise.all([
    decode(low
      ? new URL('./d1/ground-512.webp', import.meta.url).href
      : new URL('./d1/ground-1k.webp', import.meta.url).href),
    low ? undefined : decode(new URL('./d1/height-512.webp', import.meta.url).href),
  ]);
  if (stopped()) return;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = side;
  const context = canvas.getContext('2d', { willReadFrequently: true, alpha: false });
  if (!context) throw new Error('Terrain tile decoder unavailable');
  const ctx: CanvasRenderingContext2D = context;

  // Extract each tile before mip generation so adjacent materials never bleed.
  // The WebPs store relative RGB around 128. Alpha is linear scan height.
  const bytes = new Uint8Array(layerCount * side * side * 4);
  function tile(image: HTMLImageElement, index: number) {
    const size = image.naturalWidth / columns;
    ctx.drawImage(image, (index % columns) * size, Math.floor(index / columns) * size,
      size, size, 0, 0, side, side);
    return ctx.getImageData(0, 0, side, side).data;
  }
  for (let i = 0; i < layerCount; i++) {
    const start = i * side * side * 4;
    bytes.set(tile(color, i), start);
    if (relief) {
      const height = tile(relief, i);
      for (let j = 0; j < height.length; j += 4) bytes[start + j + 3] = height[j];
    }
  }
  canvas.width = canvas.height = 1;
  const texture = new THREE.DataArrayTexture(bytes, side, side, layerCount);
  texture.name = 'D1 ground ' + side;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = low ? 1 : 4;
  texture.needsUpdate = true;
  return texture;
}

// Filter one-hot weights instead of interpolating a material index. Use a
// separate slice for built surfaces so erosion noise never shifts paving.
function surfaceMask(w: World) {
  const width = GRID + 1, count = width * width;
  const pixels = new Uint8Array(count * 8);
  const metro = w.def.id === 'metro' ? new Noise2D(w.def.seed) : undefined;
  for (let i = 0; i < count; i++) {
    const ground = metro
      ? metroUnderlay(metro, w.surf[i], i % width * CELL - HALF, Math.floor(i / width) * CELL - HALF)
      : w.surf[i];
    const j = i * 4, k = j + count * 4;
    switch (ground) {
      case Surf.Forest: pixels[k + 2] = 255; pixels[j] = 255; break;
      case Surf.Grass: pixels[j] = 255; break;
      case Surf.Sand: case Surf.Seabed: pixels[j + 1] = 255; break;
      case Surf.Rock: pixels[j + 2] = 255; break;
      case Surf.Snow: pixels[j + 3] = 255; break;
      case Surf.Runway: case Surf.Road: pixels[k] = 255; break;
      case Surf.Urban: pixels[k + 1] = 255; break;
      case Surf.Dirt: pixels[k + 3] = 255; break;
    }
  }
  const tex = new THREE.DataArrayTexture(pixels, width, width, 2);
  tex.name = 'D1 surface weights';
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

const varyings = /* glsl */ `
varying vec3 d1Position;
varying vec3 d1Up;
`;

const sampling = /* glsl */ `
uniform highp sampler2DArray d1Scans;
uniform highp sampler2DArray d1Weights;

uniform int d1Count;
uniform vec3 d1Scales[10];

vec2 d1Hash(vec2 cell) {
  vec3 p = fract(cell.xyx * vec3(.1031, .1030, .0973));
  p += dot(p, p.yzx + 33.33);
  return fract((p.xx + p.yz) * p.zy);
}

// Two scales of coherent noise for vegetation and patch boundaries. Sample
// the existing terrain grain in rotated world space, never in chunk space.
vec2 d1Noise(vec2 uv) {
  return vec2(texture2D(map, uv).r, texture2D(map, uv.yx + vec2(.37,.61)).r) - .585;
}

// These scans have no directional marks. Keep all other near UVs intact.
bool d1Granular(float layer) {
  return layer == 2. || layer == 3. || layer == 9.;
}

#ifndef D1_LOW
vec4 d1Offset(float layer, vec2 p, vec2 dx, vec2 dy, vec2 shift) {
  // Rotate aerial samples independently around each lattice point to avoid
  // aligned furrows. Keep the horizontal bedding of close cliff scans.
  if (layer >= 10. || d1Granular(layer)) {
    vec2 axis = normalize(vec2(1.01, .13) + shift * 2. - 1.);
    mat2 turn = mat2(axis, vec2(-axis.y,axis.x));
    p = turn * p;
    dx = turn * dx;
    dy = turn * dy;
  }
  return textureGrad(d1Scans, vec3(p + shift, layer), dx, dy);
}
#endif

// Derivatives come from continuous world positions, outside all branches.
// Random translations therefore cannot trigger the coarsest mip at a seam.
vec4 d1Tile(float layer, vec2 p, vec2 dx, vec2 dy) {
#ifdef D1_LOW
  // Keep one tap on low. Transform mip gradients with the local UV warp.
  if (layer == 9.) {
    // Oblique phases move both coordinates between adjacent repeats.
    // The bounded warp and its Jacobian keep the single concrete tap
    // continuous as its footprint changes. No per-cell UV resets.
    mat2 phase = mat2(1.86, 1.59, -1.59, 1.86);
    vec2 q = phase * p + vec2(.8, 2.3);
    vec2 slope = .124 * cos(q);
    p += .124 * sin(q);
    // A small footprint margin damps subpixel sparkle in motion.
    dx = 1.075 * (dx + slope * (phase * dx));
    dy = 1.075 * (dy + slope * (phase * dy));
  } else if (d1Granular(layer) || layer == 14.) {
    // Keep bounded cross-axis shifts on dry ground and its aerial layer.
    mat2 turn = mat2(.8, -.6, .6, .8);
    p = turn * p;
    dx = turn * dx;
    dy = turn * dy;
    vec2 a = p.yx * 1.62 + vec2(.8, 2.3);
    vec2 b = p.yx * 3.57 + vec2(2.1, -.2);
    vec2 slope = (.14 * 1.62) * cos(a) + (.031 * 3.57) * cos(b);
    p += .14 * sin(a) + .031 * sin(b);
    dx += slope * dx.yx;
    dy += slope * dy.yx;
  } else if (layer >= 10.) {
    vec2 a = mat2(1.29, -1.03, 1.06, 1.37) * p;
    vec2 b = mat2(2.43, .84, -.87, 2.62) * p;
    p += .33 * sin(a) + .18 * sin(b.yx);
  }
  return textureGrad(d1Scans, vec3(p, layer), dx, dy);
#else
  vec2 grid = mat2(1., 0., -.57735, 1.1547) * p * .88;
  vec2 cell = floor(grid), local = fract(grid);
  float upper = step(1., local.x + local.y);
  vec3 w = vec3(abs(1. - local.x - local.y), mix(local, 1.-local.yx, upper));
  w *= w;
  w /= dot(w, vec3(1.));
  vec2 a = d1Hash(cell + upper);
  vec2 b = d1Hash(cell + vec2(1., 0.));
  vec2 c = d1Hash(cell + vec2(0., 1.));
  vec4 tile = d1Offset(layer, p, dx, dy, a) * w.x
            + d1Offset(layer, p, dx, dy, b) * w.y
            + d1Offset(layer, p, dx, dy, c) * w.z;
  // Blending independent samples flattens colour most at cell centres.
  // Restore bounded contrast about the atlas mean, leaving height alone.
  if (d1Granular(layer)) {
    tile.rgb = .5 + (tile.rgb - .5) * min(1.48, inversesqrt(dot(w, w)));
  }
  return tile;
#endif
}

struct D1Frame {
  vec3 p;
  vec3 dx;
  vec3 dy;
  vec3 axis;
  float distanceToEye;
};

vec4 d1Project(D1Frame f, float layer, float span) {
  vec3 p = f.p / span, x = f.dx / span, y = f.dy / span;
#ifdef D1_LOW
  return d1Tile(layer, p.xz, x.xz, y.xz);
#else
  vec4 tap = vec4(0.);
  if (f.axis.y > .001) tap += f.axis.y * d1Tile(layer, p.xz, x.xz, y.xz);
  if (f.axis.x > .001) tap += f.axis.x * d1Tile(layer, vec2(p.z,-p.y), vec2(x.z,-x.y), vec2(y.z,-y.y));
  if (f.axis.z > .001) tap += f.axis.z * d1Tile(layer, vec2(p.x,-p.y), vec2(x.x,-x.y), vec2(y.x,-y.y));
  return tap;
#endif
}

// Aerial scans carry structure at hundreds of metres. A second scale keeps
// individual features legible as the camera climbs through the fog.
vec4 d1Surface(D1Frame f, float fine, float aerial, float metres, float span) {
  float fade = smoothstep(16., 175., f.distanceToEye);
  float broad = smoothstep(145., 1040., f.distanceToEye);
  vec4 detail = vec4(.5), middle = vec4(.5), farScan = vec4(.5);
  if (fade < 1.) detail = d1Project(f, fine, metres);
  if (fade > 0. && broad < 1.) middle = d1Project(f, aerial, span * .27);
#ifdef D1_DESERT
  // Only enlarge the distant dry/wet sand scan. Preserve the middle LOD.
  if (aerial == 12.) span *= 2.;
#endif
  if (broad > 0.) farScan = d1Project(f, aerial, span);
  vec4 surface = mix(detail, mix(middle, farScan, broad), fade);
  if (d1Granular(fine)) {
    // Keep the cross-fades from washing out at equal contribution. Mips
    // and the projected footprint retire the extra grit at shallow angles.
    vec3 w = vec3(1. - fade, fade * (1. - broad), fade * broad);
    float gain = min(1.34, inversesqrt(dot(w, w)));
    float resolved = 1. - smoothstep(.025, .24, max(length(f.dx), length(f.dy)));
    float local = fine == 9. ? .52 : .18;
    surface.rgb = .5 + (surface.rgb - .5) * gain * (1. + local * resolved);
  }
  return surface;
}

// Each component represents a real surface weight. Samples with zero weight
// are skipped; cliff and snow transitions share the same height blend.
vec4 d1Ground(vec3 original, float distanceToEye, out vec3 tone) {
  vec3 up = abs(normalize(d1Up));
  float slope = 1. - up.y;
  vec2 xz = d1Position.xz;
  vec2 region = d1Noise(mat2(.83,.558,-.558,.83) * xz / 2023.);
  vec2 fleck = d1Noise(mat2(.49,-.872,.872,.49) * xz / 293.);
  vec2 warp = region * 49. + fleck * 25.;
  float pattern = clamp(4.3 * region.x + 3.8 * fleck.y, -1., 1.);
  float altitude = d1Position.y;
  vec2 uv = (xz + ${HALF}.0 + ${CELL / 2}.0) / ${(GRID + 1) * CELL}.0;
  vec4 built = textureLod(d1Weights, vec3(uv, 1.), 0.);
  float paved = clamp(built.r + built.g, 0., 1.);
  vec2 softUV = uv + warp * (1. - paved) / ${(GRID + 1) * CELL}.0;
  vec4 natural = textureLod(d1Weights, vec3(softUV, 0.), 0.);
  float soil = textureLod(d1Weights, vec3(softUV, 1.), 0.).a;
  // Beyond the authored square, taper out the coverage mask first. The
  // backdrop keeps broad texture until it is well inside the distance fog.
  float outside = max(abs(xz.x),abs(xz.y)) - ${HALF}.0;
  float border = 1.-smoothstep(0., 540., outside);
  float textureFade = 1.-smoothstep(750., 4600., outside);
  paved *= border;
#ifdef D1_DESERT
  vec4 backdrop = vec4(0.,1.,0.,0.);
#else
  vec4 backdrop = vec4(1.,0.,0.,0.);
#endif
  natural = mix(backdrop,natural,border);
  soil *= border;
  float stone = max(natural.z, smoothstep(.105,.32,slope + pattern*.04));
  float snow = natural.w;
#ifdef D1_ALPINE
  snow = max(snow, smoothstep(785.,995., altitude + 82.*pattern));
  snow *= smoothstep(.58,.90,up.y + .08*pattern);
  stone = max(stone, natural.w - snow);
#endif
  float wet = 1. - smoothstep(.42,2.35,altitude + fleck.x*2.);
  float grit = smoothstep(.04,.23,slope + .1*pattern);
  float dry = smoothstep(.02, .96, pattern + .17 - built.b * .45);

  D1Frame f;
  f.p = d1Position;
  f.dx = dFdx(f.p);
  f.dy = dFdy(f.p);
  f.distanceToEye = distanceToEye;
  f.axis = vec3(0.,1.,0.);
#ifndef D1_LOW
  vec3 weights = up * up;
  weights *= weights;
  f.axis = mix(f.axis, weights / dot(weights, vec3(1.)), smoothstep(.06,.24,slope));
#else
  f.p.xz += warp * .06;
#endif

  // Weight the photographed materials in one loop. Keeping a single call
  // site avoids expanding triplanar sampling ten times in WebGL compilers.
  float rock = stone * (1.-snow);
  float ground = (1.-stone)*(1.-snow);
  float looseSum = max(.001,natural.x + natural.y + soil);
  float grass = ground * natural.x / looseSum;
  float sand = ground * natural.y / looseSum;
  float dirt = ground * soil / looseSum;
  float talus = .8 * (1.-smoothstep(.04,.28,slope + pattern*.07));
  float debris = grit*.7*(1.-wet);
  float dryGrass = dry * .75;
  float cover[10];
  cover[0] = grass * (1.-dryGrass);
  cover[1] = grass * dryGrass;
  cover[2] = dirt * (1.-grit);
  cover[3] = dirt * grit + sand * debris + rock * talus;
  cover[4] = rock * (1.-talus);
  cover[5] = sand * (1.-wet-debris);
  cover[6] = sand * wet;
  cover[7] = snow;
  cover[8] = built.r * border;
  cover[9] = built.g * border;

  // Height contrast sharpens only mixed footprints. The alpha channel is
  // never sampled in the low variant, which has no relief atlas.
  vec4 sum = vec4(0.);
  float total = 0.;
#ifdef D1_LOW
  // Compact the ten weights before the expensive sample loop. Visit
  // active layers in the original order with the same coverage cutoff.
  int activeLayers = 0;
  for (int k=0; k<10; ++k) {
    if (k < 8) cover[k] *= 1.-paved;
    activeLayers |= (cover[k] >= .003 ? 1 : 0) << k;
  }
  while (activeLayers != 0) {
    int bit = activeLayers & -activeLayers;
    int i = int(log2(float(bit)) + .5);
    activeLayers ^= bit;
    float amount = cover[i];
#else
  for (int i=0; i<d1Count; ++i) {
    float amount = cover[i];
    if (i < 8) amount *= 1.-paved;
    if (amount < .003) continue;
#endif
    vec3 spec = d1Scales[i];
    vec4 sampleD1 = d1Surface(f, float(i), spec.x, spec.y, spec.z);
#ifndef D1_LOW
    amount *= amount * (.28 + 1.44*sampleD1.a);
#endif
    sum += sampleD1 * amount;
    total += amount;
  }
  vec4 scan = total > .000001 ? sum / total : vec4(.5);

  // Respect local vertex palette and land paint. Preserve the regional
  // overlays, then apply the same scan grain to them before lighting.
  vec3 grassColor = mix(vec3(.056,.112,.036),vec3(.196,.169,.065), dryGrass);
  grassColor *= 1.-.38*built.b;
  vec3 dune = mix(vec3(.52,.339,.154),vec3(.334,.220,.114),debris);
  dune *= 1.-.24*wet;
  vec3 clay = mix(vec3(.132,.084,.046),vec3(.15,.149,.071),.5+.5*pattern);
  vec3 shale = mix(vec3(.074,.080,.085),vec3(.18,.162,.132),.5+.36*pattern);
#ifdef D1_DESERT
  clay = vec3(.382,.203,.091);
  shale = vec3(.281,.157,.085);
#elif defined(D1_PACIFIC)
  shale = vec3(.073,.064,.061);
#endif
  vec3 regional = grassColor * grass + dune * sand + clay * dirt + shale * rock
                + vec3(.76,.815,.87) * snow;
  float influence = .65 * (1.-paved) * border * clamp(grass+sand+dirt+rock+snow,0.,1.);
  tone = mix(original, regional, influence);
  float modulation = 1. + (.16*pattern + .34*region.y) * (1.-.85*paved);
  vec3 grain = (scan.rgb - vec3(.502)) * mix(2.72, 1.42, paved);
  grain *= (1. - .49 * snow) * (1.-.33*dirt*smoothstep(120.,670.,distanceToEye));
#ifdef D1_DESERT
  float horizon = smoothstep(480.,2200.,distanceToEye) * sand * (1.-paved);
  grain *= 1.-.74*horizon;
  modulation = mix(modulation,1.+.22*region.y,horizon);
#endif
  vec3 detail = modulation * clamp(1.+grain,vec3(.31),vec3(2.10));
  return vec4(mix(vec3(1.),detail,textureFade), scan.a);
}
`;

const bump = /* glsl */ `
  // Differentiate the blended scan height in the actual view-space tangent
  // plane. No UV tangent or geometry displacement is required on steep rock.
  vec3 sx = -dFdx(vViewPosition), sy = -dFdy(vViewPosition);
  vec3 rx = cross(sy, normal), ry = cross(normal, sx);
  float detD1 = dot(sx,rx);
  vec3 gradient = dFdx(d1Sample.a)*rx + dFdy(d1Sample.a)*ry;
  float scaleD1 = .011 * (1.-smoothstep(18.,100.,camD));
  normal = normalize(normal - gradient * scaleD1 * sign(detD1) / max(abs(detD1),1.e-8));
`;

// Installed before the original regional paints. Until decoded (or on a
// failed decode), three.js can display the unmodified V175M17 material.
export function terrainMaterial(w: World, gfx: Graphics, material: THREE.MeshStandardMaterial) {
  const id = w.def.id;
  if (!['pacific','desert','alpine','metro'].includes(id)) return;
  let low = gfx.effects === 'low';
  let atlas: THREE.DataArrayTexture | undefined;
  let mask: THREE.DataArrayTexture | undefined;
  let disposed = false;
  const detail = material.map;
  material.addEventListener('dispose', () => {
    disposed = true;
    atlas?.dispose();
    mask?.dispose();
    detail?.dispose(); // Per-terrain clone, not the shared texture cache.
    atlas = mask = undefined;
  });
  material.userData.terrainReady = loadArray(low, () => disposed).catch(error => {
    // The small colour atlas stands alone if either large input is missing.
    if (low || disposed) throw error;
    low = true;
    return loadArray(true, () => disposed);
  }).then(texture => {
    if (!texture) return;
    if (disposed) { texture.dispose(); return; }
    mask = surfaceMask(w);
    atlas = texture;
    material.normalMap = null;
    material.needsUpdate = true;
  }).catch(error => {
    if (!disposed) console.warn('Terrain scans unavailable; using base material.', error);
  });
  return {
    get key() { return atlas ? '-scans-' + id + (low ? '-512' : '-1k') : ''; },
    get paint() {
      if (!atlas) return;
      return `
  vec3 d1Tone;
  vec4 d1Sample = d1Ground(vColor.rgb, camD, d1Tone);
  dTex = .58;
  diffuseColor.rgb *= dTex;
`;
    },
    bind(shader: Shader) {
      if (!atlas) return;
      shader.uniforms.d1Count = { value: scales.length };
      shader.uniforms.d1Scales = { value: scales };
      shader.uniforms.d1Scans = { value: atlas };
      shader.uniforms.d1Weights = { value: mask };
      shader.vertexShader = varyings + shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nd1Position = position; d1Up = normal;');
      const flags = '#define D1_' + id.toUpperCase() + '\n' + (low ? '#define D1_LOW\n' : '');
      shader.fragmentShader = flags + varyings + shader.fragmentShader
        .replace('#include <map_pars_fragment>', '#include <map_pars_fragment>\n' + sampling)
        .replace('#include <color_fragment>', 'diffuseColor.rgb *= d1Tone;')
        .replace('#include <roughnessmap_fragment>', 'diffuseColor.rgb *= d1Sample.rgb;\n#include <roughnessmap_fragment>');
      if (!low && gfx.detailNormals) shader.fragmentShader = shader.fragmentShader.replace(
        '#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + bump);
    },
  };
}
