// Pacific Island, V175M18. These layers only affect shading and decorative
// instances. The position, normal and surface buffers remain owned by Terrain.
import * as THREE from 'three';
import coast from './pacificD3/coast.json';
import { RNG } from '../../shared/noise';
import { Surf } from '../../shared/world';
import type { Terrain } from './terrain';
import type { Water } from './water';
import {
  addBreakers, loadPacificPattern, paintReefContact, pacificEmission,
  pacificHeader, pacificSlope, waveCutBasalt, wetBasalt,
} from './pacificBreakers';

const header = /* glsl */ `
${pacificHeader}
varying vec3 d3Point;
varying float d3Up;
uniform float d3Ready;
uniform sampler2D d3Island;
uniform sampler2D d3Grit;
uniform sampler2D d3Caldera;
#ifndef D3_LOW
  uniform sampler2D d3Relief;
#endif
`;

// island RGB = natural surface coverage / broad canopy / shallow reef breakup.
// grit RGB = beach / leaves / basalt. A second rotated octave blurs the repeat
// from the air. The baked drainage field is continuous across terrain chunks.
const ground = /* glsl */ `
vec2 d3Slope = vec2(0.0);
float d3Glow = 0.0;
vec2 b2Dx = dFdx(d3Point.xz);
vec2 b2Dy = dFdy(d3Point.xz);
if (d3Ready > 0.5) {
  vec2 p = d3Point.xz;
  float y = d3Point.y;
  vec3 islands = texture2D(d3Island, p / 10240.0 + 0.5).rgb;
  float land = smoothstep(0.07, 0.91, islands.r);
  float heightMix = smoothstep(180.0, 370.0, y);
  vec2 centre = p - vec2(500.0, 1500.0);
  vec2 uv = centre / 3072.0 + 0.5;
  float cone = heightMix * (1.0 - smoothstep(1180.0, 1510.0, length(centre)));
  vec3 dome = texture2D(d3Caldera, uv).rgb;
  vec3 sampleA = texture2D(d3Grit, p / 17.3).rgb;
  vec2 spin = mat2(0.8, 0.6, -0.6, 0.8) * p;
  vec3 atlas = texture2D(d3Grit, spin / 263.0).rgb;
  vec3 grain = sampleA - vec3(0.5);
  float scoria = atlas.b - 0.5;
  #ifndef D3_LOW
    vec3 macro = texture2D(d3Grit, p / 617.0 + atlas.bg * 0.026).rgb;
    atlas = mix(atlas, macro, 0.44);
    scoria += texture2D(d3Grit, spin / 81.0 + macro.gb * 0.055).b - 0.5;
    grain += (texture2D(d3Grit, spin / 5.8).rgb - 0.5) * 0.47;
  #endif
  float cliff = 1.0 - smoothstep(0.79, 0.964, d3Up);
  float variation = (atlas.b - 0.5) * 0.66 + (islands.b - 0.5) * 0.72;
  float grove = smoothstep(0.21, 0.91, islands.g + variation + grain.g * 0.23);
  vec3 loam = mix(vec3(0.093, 0.129, 0.039), vec3(0.012, 0.042, 0.019), grove);
  loam *= clamp(0.95 + variation + grain.g * 1.14, 0.36, 1.5);
  vec3 island = mix(diffuseColor.rgb, loam, 0.71 + 0.16 * grove);
  float beach = 1.0 - smoothstep(6.5, 13.9, y + variation * 5.2 + grain.r * 1.6);
  float dry = smoothstep(0.3, 3.7, y + 1.8 * variation + grain.r * 0.73);
  vec3 sand = mix(vec3(0.196, 0.144, 0.084), vec3(0.512, 0.401, 0.258), dry);
  sand *= clamp(0.97 + grain.r * 1.52 + (atlas.r - 0.5) * 0.72, 0.48, 1.46);
  island = mix(island, sand, beach);
  float shoreCliff = cliff * smoothstep(1.0, 14.0, y);
  island = mix(island, vec3(0.094, 0.09, 0.077) * (0.82 + grain.b + variation), shoreCliff);
  float crust = cone * smoothstep(0.02, 0.97, dome.g + variation * 0.39);
  float patina = atlas.r;
  #ifndef D3_LOW
    vec3 relief = texture2D(d3Relief, uv).rgb;
    d3Slope = (relief.rg - 0.5) * 1.54 * cone * land;
    patina = relief.b;
  #endif
  vec3 basalt = mix(vec3(0.056, 0.056, 0.061), vec3(0.157, 0.107, 0.075), patina);
  basalt *= max(0.15, 0.23 + 1.64 * dome.r * dome.r + 0.45 * variation + scoria * 0.48);
  basalt *= clamp(0.92 + (atlas.b - 0.5) * 0.82 + grain.b * 1.2, 0.33, 1.65);
  // The lower bowl is cooler on the east lip. Exclude the existing summit structure.
  float chilled = smoothstep(21.0, 48.0, length(centre - vec2(60.0, -10.0)));
  float fissures = dome.b + clamp(scoria * 0.39 + grain.b * 0.37, -0.38, 0.19);
  d3Glow = cone * land * chilled * smoothstep(0.27, 0.87, fissures) * smoothstep(0.04, 0.26, dome.b);
  basalt *= 1.0 - smoothstep(0.04, 0.34, dome.b) * 0.61;
  ${pacificSlope}
  island = mix(island, basalt, crust);
  float strength = land * smoothstep(-3.5, -0.35, y);
  #ifdef D1_PACIFIC
    // Retain D1's surface scans, particularly near the viewer.
    strength *= mix(0.48, 1.0, max(crust, smoothstep(18.0, 265.0, length(vViewPosition))));
  #endif
  diffuseColor.rgb = mix(diffuseColor.rgb, max(island, vec3(0.002)), strength);
  roughnessFactor = mix(roughnessFactor, 0.51, strength * beach * (1.0 - dry));
}
`;

const shoals = /* glsl */ `
if (d3Ready > 0.5) {
  vec3 atoll = texture2D(d3Island, vWorld.xz / 10240.0 + 0.5).rgb;
  float edge = depth + (atoll.b - 0.5) * 13.0;
  float bank = (1.0 - smoothstep(4.0, 49.0, edge)) * smoothstep(0.1, 0.92, atoll.r);
  float lagoonPatch = smoothstep(0.28, 0.67, atoll.b + gust * 0.05);
  vec3 lagoon = mix(vec3(0.021, 0.20, 0.195), vec3(0.066, 0.49, 0.395), lagoonPatch);
  lagoon += vec3(0.13, 0.12, 0.059) * (1.0 - smoothstep(0.0, 9.0, depth));
  body = mix(body, lagoon, 0.86 * bank);
}
`;

function addGround(terrain: Terrain, water: Water, low: boolean, uniforms: Record<string, THREE.IUniform>) {
  const mat = terrain.material;
  const previous = mat.onBeforeCompile;
  const key = mat.customProgramCacheKey.bind(mat);
  mat.customProgramCacheKey = () => key() + (low ? '-pacific-d3-b2-low' : '-pacific-d3-b2');
  mat.onBeforeCompile = function(shader, renderer) {
    previous.call(this, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = 'varying vec3 d3Point; varying float d3Up;\n' +
      shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nd3Point = position; d3Up = normal.y;');
    shader.fragmentShader = (low ? '#define D3_LOW\n' : '') + header + shader.fragmentShader
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + ground)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal = normalize(normal + mat3(viewMatrix) * vec3(d3Slope.x, 0.0, d3Slope.y));
        ${pacificEmission}`);
  };
  mat.needsUpdate = true;
  const sea = water.material;
  const insertion = 'vec3 col = mix(body * scatter * bodyK, refl, fresnel);';
  // Tint transmitted light before the original sky, foam, squalls and fog.
  if (sea.fragmentShader.includes(insertion)) {
    sea.uniforms.d3Ready = uniforms.d3Ready;
    sea.uniforms.d3Island = uniforms.d3Island;
    sea.fragmentShader = 'uniform float d3Ready; uniform sampler2D d3Island;\n' +
      sea.fragmentShader.replace(insertion, shoals + insertion);
    addBreakers(sea, uniforms, low);
    sea.needsUpdate = true;
  }
}

// Island tree positions, geometry and distant impostors now share Forest.
function reefs(terrain: Terrain, low: boolean, uniforms: Record<string, THREE.IUniform>, water: Water) {
  const world = terrain.w;
  const scan = low ? coast['48'] : coast['126'];
  const rocks = waveCutBasalt(scan.verts, low);
  const stone = wetBasalt(uniforms, water.material.uniforms.time);
  const rng = new RNG(world.def.seed + 3127);
  const mesh = new THREE.InstancedMesh(rocks, stone, low ? 142 : 284);
  mesh.name = 'D3 littoral outcrops';
  const rock = new THREE.Object3D(), tint = new THREE.Color();
  let count = 0;
  // Follow the actual zero contour, skipping the developed bay.
  for (let i = 0; i < 450 && count < mesh.count; i++) {
    const bearing = rng.range(0, Math.PI * 2);
    const dx = Math.cos(bearing), dz = Math.sin(bearing);
    let inner = 2100, outer = 4500;
    for (let j = 0; j < 12; j++) {
      const r = (outer + inner) / 2;
      if (world.heightAt(r * dx, r * dz) > 0) inner = r;
      else outer = r;
    }
    const distance = outer + rng.range(0.7, 12);
    const x = distance * dx, z = distance * dz;
    if (z < -2460 && Math.abs(x) < 1120) continue;
    if (world.surfAt(x, z) !== Surf.Seabed || world.heightAt(x,z) < -3.3) continue;
    rock.position.set(x, -0.21, z);
    rock.rotation.y = -bearing + Math.PI / 2 + rng.range(-0.58, 0.58);
    const length = rng.range(0.24, 0.89);
    rock.scale.set(length, length * rng.range(1.54, 3.12), length * 0.78);
    rock.updateMatrix();
    mesh.setMatrixAt(count, rock.matrix);
    mesh.setColorAt(count++, tint.setRGB(0.06, 0.057, 0.052).multiplyScalar(rng.range(0.66, 1.35)));
  }
  mesh.count = count;
  return mesh;
}

// Vite and the M17 offline packer both recognize literal new URL calls.
// The low preset never decodes a 1K image or creates the relief sampler.
export async function installPacificLandscape(terrain: Terrain, water: Water): Promise<void> {
  if (terrain.w.def.id !== 'pacific') return;
  const low = terrain.gfx.effects === 'low';
  const urls = low ? [
    new URL('./pacificD3/island-512.webp', import.meta.url).href,
    new URL('./pacificD3/grit-512.webp', import.meta.url).href,
    new URL('./pacificD3/caldera-512.webp', import.meta.url).href,
  ] : [
    new URL('./pacificD3/island-1024.webp', import.meta.url).href,
    new URL('./pacificD3/grit-1024.webp', import.meta.url).href,
    new URL('./pacificD3/caldera-1024.webp', import.meta.url).href,
    new URL('./pacificD3/relief-1024.webp', import.meta.url).href,
  ];
  const scenery: THREE.InstancedMesh<THREE.BufferGeometry, THREE.Material>[] = [];
  const loader = new THREE.TextureLoader();
  let released = false;
  const loaded: THREE.Texture[] = [];
  const ready = { value: 0 };
  const uniforms: Record<string, THREE.IUniform> = { d3Ready:ready };
  const layers = ['d3Island', 'd3Grit', 'd3Caldera', 'd3Relief'];
  function release() {
    released = true;
    ready.value = 0;
    terrain.material.removeEventListener('dispose', release);
    for (const mesh of scenery) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
      mesh.dispose();
    }
    for (const texture of loaded) texture.dispose();
  }
  terrain.material.addEventListener('dispose', release);
  const pending = urls.map((url, i) => {
    return new Promise<void>((resolve, reject) => {
      const texture = loader.load(url, () => resolve(), undefined, reject);
      texture.flipY = false;
      if (i === 1) {
        texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
        texture.anisotropy = low ? 1 : 4;
      }
      loaded.push(texture);
      uniforms[layers[i]] = { value: texture };
    });
  });
  pending.push(loadPacificPattern(loader, uniforms, loaded));
  addGround(terrain, water, low, uniforms);
  try {
    await Promise.all(pending);
    if (released) return;
    const outcrops = reefs(terrain, low, uniforms, water);
    scenery.push(outcrops);
    paintReefContact(water.material, outcrops, low, loaded);
    terrain.group.add(...scenery);
    ready.value = 1;
  } catch (error) {
    console.warn('Pacific Island terrain textures unavailable', error);
  }
}
