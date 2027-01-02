// Art for the original roadRibbon meshes. Keep the existing folded surface,
// draw order, intersection masks, bridge joints and depth offset.
import * as THREE from 'three';
import { CELL, GRID, HALF, Surf, type Road, type World } from '../../shared/world';
import type { Graphics } from '../settings';
import { fieldTones } from './fieldVerge';
import { carrierFor } from '../carrierPractice';

const shoulders: Record<string, number> = {
  pacific: 0x8b7961,
  desert: 0xc3a479,
  alpine: 0x858780,
  metro: 0x938778,
};

async function readScan(url: string) {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

// A single pair for all street types. Scans store relative channel values,
// so sample without an sRGB transform and tint in linear space below.
function roadScan(image: HTMLImageElement, low: boolean) {
  const texture = new THREE.Texture(image);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = low ? 2 : 8;
  texture.needsUpdate = true;
  return texture;
}

export function roadFinish(w: World, gfx: Graphics) {
  const tint = shoulders[w.def.id];
  if (!tint) return;
  let low = gfx.effects === 'low';
  const shoulder = new THREE.Color(tint);
  const desert = w.def.id==='desert';
  const owners = new Set<THREE.MeshStandardMaterial>();
  let scans: { asphalt: THREE.Texture; gravel: THREE.Texture } | undefined;
  const readPair = () => Promise.all([
    readScan(low
      ? new URL('./d2/asphalt_02-512.webp', import.meta.url).href
      : new URL('./d2/asphalt_02-1024.webp', import.meta.url).href),
    readScan(low
      ? new URL('./d2/rocky_gravel-512.webp', import.meta.url).href
      : new URL('./d2/rocky_gravel-1024.webp', import.meta.url).href),
  ]);
  const ready = readPair().catch(error => {
    if (low || !owners.size) throw error;
    low = true;
    return readPair();
  }).then(([tar, grit]) => {
    if (!owners.size) return;
    const asphalt = roadScan(tar, low);
    const gravel = roadScan(grit, low);
    scans = { asphalt, gravel };
    for (const material of owners) material.needsUpdate = true;
  }).catch(() => undefined); // Keep the M17 surface on decode failure.

  return {
    measure(geometry: THREE.BufferGeometry, width: number) {
      const data = new Float32Array(geometry.getAttribute('position').count);
      geometry.setAttribute('roadWidth', new THREE.BufferAttribute(data.fill(width), 1));
    },
    dress(material: THREE.MeshStandardMaterial, kind: Road['kind']) {
      owners.add(material);
      material.userData.roadReady = ready;
      const dispose = () => {
        material.removeEventListener('dispose', dispose);
        owners.delete(material);
        if (owners.size) return;
        scans?.asphalt.dispose();
        scans?.gravel.dispose();
        scans = undefined;
      };
      material.addEventListener('dispose', dispose);
      const original = material.onBeforeCompile;
      const key = material.customProgramCacheKey;
      material.customProgramCacheKey = () => key.call(material) +
        (scans ? `/d2-road-${kind}-${desert?'sand-':''}${low ? 512 : 1024}` : '');
      material.onBeforeCompile = (shader, renderer) => {
        original.call(material, shader, renderer);
        if (!scans) return;
        shader.uniforms.d2Asphalt = { value: scans.asphalt };
        shader.uniforms.d2Gravel = { value: scans.gravel };
        shader.uniforms.d2Shoulder = { value: shoulder };
        shader.vertexShader = 'attribute float roadWidth;\nvarying vec3 vD2Road;\n' +
          shader.vertexShader.replace('#include <begin_vertex>',
            '#include <begin_vertex>\nvD2Road = vec3(position.xz, roadWidth);');
        // M17's streetPaint and metro crossings still operate after the new finish.
        shader.fragmentShader = roadHeader + shader.fragmentShader
          .replace('#include <map_fragment>', roadSurface(kind, low, desert))
          .replace('#include <roughnessmap_fragment>',
            '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + d2Rough, 0., 1.);')
          .replace('mix(vec3(0.073,0.076,0.079), diffuseColor.rgb,', 'mix(d2Junction, diffuseColor.rgb,');
      };
    },
  };
}

const roadHeader = `
varying vec3 vD2Road;
uniform sampler2D d2Asphalt;
uniform sampler2D d2Gravel;
uniform vec3 d2Shoulder;

// Integrate a stripe over one pixel. Thin paint fades instead of swelling
// or blinking as the projected footprint grows at grazing angles.
float d2Stripe(float axis, float radius, float pixel) {
  vec2 limits = clamp(vec2(radius + axis, radius - axis) / pixel + 0.5, 0.0, 1.0);
  return max(0.0, limits.x + limits.y - 1.0);
}
`;

function roadSurface(kind: Road['kind'], low: boolean, desert: boolean) {
  const highway = kind === 'highway';
  const street = kind === 'street';
  const dirt = kind === 'dirt';
  return `
vec3 d2Junction;
float d2Rough = 0.;
{
  // Width is in metres. The existing V coordinate advances once per
  // two road widths and follows the centreline through every bend.
  vec2 p = vD2Road.xy;
  float width = vD2Road.z;
  float lateral = (vMapUv.x - 0.5) * width;
  float along = vMapUv.y * width * 2.0;
  float edge = width * 0.5 - abs(lateral);
  float px = max(0.007, fwidth(lateral));
  float py = max(0.009, fwidth(along));
  float aa = clamp(0.55 * px, 0.015, 1.15);
  float nearRoad = 1.0 - smoothstep(0.14, 1.85, max(px, py));
  vec2 skew = mat2(0.8, -0.6, 0.6, 0.8) * p;
  vec3 grit = texture2D(d2Gravel, skew / 3.7).rgb;
  float stone = dot(grit, vec3(0.51, 0.36, 0.13)) - 0.323;
  float mottle = texture2D(d2Asphalt, p / 48.0).g - 0.352;
  float broad = texture2D(d2Asphalt, skew / 7.1).g - 0.352;
  // Sample the finish in continuous world space. A gentle bend in both
  // axes breaks the repeat without moving the existing paint or shoulders.
  vec2 worn = p + .39 * sin(skew.yx * .61) + .66 * sin(p.yx * .27);
  float footprint = max(length(dFdx(p)), length(dFdy(p)));
  float resolved = 1. - smoothstep(${dirt ? '.022, .23' : low ? '.003, .020' : '.007, .095'}, footprint);
  vec3 gravel = d2Shoulder * clamp(1.0 + 3.6 * stone + 1.22 * mottle, 0.22, 2.0);
  ${dirt ? `
  d2Junction = vec3(0.076, 0.079, 0.083) * clamp(1.0 + 2.35 * broad + mottle, 0.36, 1.74);
  float rut = abs(abs(lateral + mottle * 0.54 + 0.09 * sin(along * 0.44)) - width * 0.235);
  float tread = 1.0 - smoothstep(0.22, 0.79 + aa, rut);
  float crest = d2Stripe(rut - 0.83, 0.13, px);
  vec3 dust = mix(d2Shoulder, vec3(0.285, 0.173, 0.084), 0.55);
  dust *= 1.0 + 1.38 * mottle + stone * (1.91 - 1.1 * tread);
  dust *= 1.0 - 0.33 * tread + 0.09 * crest * nearRoad;
  vec3 chips = texture2D(d2Gravel, worn / 1.63).rgb - vec3(.411, .265, .142);
  dust *= clamp(1. + chips * (3.2 - .85 * tread) * resolved, .46, 1.80);
  d2Rough = -.09 * smoothstep(.03, .21, chips.g) * resolved;
  diffuseColor.rgb = mix(gravel, dust, smoothstep(0.03, 1.12 + aa, edge + stone));
  ` : `
  // Keep the scanned cracks out of phase with parallel road edges.
  vec2 drift = 0.47 * sin(skew.yx * 0.47) + 0.68 * sin(p.yx * 0.21);
  float scan = texture2D(d2Asphalt, (p + drift) / 5.6).g - 0.352;
  float aggregate = mix(broad, scan, 0.49 + 0.14 * sin(dot(p, vec2(0.37, 0.13))));
  ${low ? '' : `
  float grain = texture2D(d2Asphalt, skew / 1.72).r - 0.355;
  aggregate = mix(aggregate, 0.80 * aggregate + 0.63 * grain, 1. - smoothstep(.14, 1.85, footprint));
  `}
  float verge = min(width * 0.105, ${street ? '0.62' : highway ? '1.68' : '1.18'});
  float chip = (0.64 * stone + 0.23 * aggregate + 0.55 * mottle) * nearRoad;
  float cut = edge - verge + chip * ${street ? '0.07' : '0.60'};
  ${desert && !street ? `
  // Wind throws irregular tongues of gravel over alternating shoulders.
  float gust = .5+.5*sin(along*.106 + 2.8*sin(along*.043) + 4.*broad);
  float lee = smoothstep(-.26,.42,sign(lateral)*sin(along*.036 + 1.4));
  cut -= (.16 + .9*lee*gust*gust) * smoothstep(.0,.54,edge)
       * clamp(.8+stone+2.2*mottle,.28,1.35);
  gravel = mix(gravel,vec3(.59,.356,.156),.23*gust);
  ` : ''}
  float lane = 0.25 * width - 0.5 * verge;
  float track = abs(abs(abs(lateral) - lane + mottle * 0.34) - min(1.16, lane * 0.43));
  float polished = 1.0 - smoothstep(0.08, 0.49 + aa, track);
  float seam = d2Stripe(cut - 0.04, 0.045, px);
  float tone = clamp(1.0 + 3.07 * aggregate + 0.84 * mottle, 0.35, 1.87);
  // Pull fine aggregate from gravel so the tar cracks do not repeat
  // at a second, smaller scale. Apply the grain before painting.
  float pores = texture2D(d2Gravel, worn / 1.09).g - .265;
  tone *= clamp(1. + 2.5 * pores * resolved, .48, 1.75);
  d2Rough = clamp(.035 - .62 * pores, -.08, .11) * resolved;
  // Share the world-space aggregate across the whole crossing. Only
  // ribbon-specific wear and paint fade out with streetPaint.
  d2Junction = vec3(0.078, 0.081, 0.085) * tone;
  vec3 asphalt = d2Junction * (1.0 - 0.146 * polished * nearRoad - 0.36 * seam);
  // Preserve average wear without tying a crossing to either road's axis.
  d2Junction *= 1.0 - .045 * resolved;
  ${street ? `
  // Flush gutter, saw-cut joints, and the narrow dark joint against the curb.
  float joint = d2Stripe(mod(along + 1.5, 3.0) - 1.5, 0.023, py);
  float lip = d2Stripe(edge - 0.12, 0.06, px);
  gravel = vec3(0.20, 0.191, 0.172) * (1.0 + 1.56 * aggregate + mottle)
         * (1.0 + nearRoad * (0.42 * lip - 0.42 * joint));
  ` : `
  gravel *= 0.82 + 0.18 * smoothstep(0.0, 0.45, edge + chip * 0.5);
  float dust = 1.0 - smoothstep(-0.10, 0.62 + aa, cut + 0.7 * chip);
  asphalt = mix(asphalt, gravel, dust * 0.26);
  `}
  ${desert && !street ? `
  // Dark resurfacing with a weathered seam and exposed wheel paths.
  float tar = smoothstep(.52,.77,sin(along*.071+1.2*sin(along*.037))+.9*mottle+.2*broad);
  asphalt *= vec3(1.16,1.07,.98) * (1.-.23*tar);
  asphalt = mix(asphalt,gravel, .16*(1.-polished)*gust*lee*(1.-smoothstep(.2,2.6,cut)));
  ` : ''}
  vec3 surface = mix(gravel, asphalt, smoothstep(-aa, aa, cut));
  float edgeInk = d2Stripe(edge - verge - 0.31, 0.093, px);
  float dash = d2Stripe(mod(along + 4.5, 9.0) - 4.5, 1.83, py);
  float center = d2Stripe(lateral, 0.105, px) * mix(dash, 0.407, smoothstep(1.5, 6.0, py));
  float scuff = clamp(0.79 + 1.96 * aggregate + 0.99 * mottle, 0.18, 0.96);
  d2Rough *= (1. - max(edgeInk, center) * scuff) * smoothstep(-aa, aa, cut);
  vec3 paint = vec3(0.79, 0.775, 0.687);
  vec3 stripe = ${highway ? 'vec3(0.86, 0.505, 0.075)' : 'paint'};
  surface = mix(surface, paint, edgeInk * scuff);
  diffuseColor.rgb = mix(surface, stripe, center * scuff);
  `}
}
`;
}

// Road and runway grid cells are wider than the visible surfaces. Continue
// the nearby ground colours underneath. Only read unpainted samples, so the
// result is independent of traversal order. The World arrays are read-only.
function undercoat(w: World, colors: Float32Array, fields: THREE.Vector4[], sizes: THREE.Vector2[]) {
  const stride = GRID + 1;
  for (let i = 0; i < w.surf.length; i++) {
    const type = w.surf[i];
    if (type !== Surf.Road && type !== Surf.Runway && type !== Surf.Urban) continue;
    const col = i % stride, row = Math.floor(i / stride);
    if (type === Surf.Urban) {
      const x = col * CELL - HALF, z = row * CELL - HALF;
      // The apron is centred 140 m to the right, half-width 80 m.
      // Ignore every other urban area and the interior of the apron.
      const margin = fields.some((axis, j) => {
        const dx = x - axis.x, dz = z - axis.y;
        const cross = Math.abs(dx * axis.z - dz * axis.w - 140) - 80;
        const along = Math.abs(dx * axis.w + dz * axis.z) - sizes[j].y * 0.55;
        const edge = Math.max(cross, along);
        return edge > -CELL && edge <= CELL * 0.6;
      });
      if (!margin) continue;
    }
    let r = 0, g = 0, b = 0, sum = 0;
    for (let v = -3; v <= 3; v++) {
      if (row + v < 0 || row + v > GRID) continue;
      for (let u = -3; u <= 3; u++) {
        if (col + u < 0 || col + u > GRID) continue;
        const j = i + v * stride + u;
        const surface = w.surf[j];
        if (surface === Surf.Road || surface === Surf.Runway || surface === Surf.Urban ||
            surface === Surf.Seabed) continue;
        const weight = 1 / (u * u + v * v) ** 2;
        r += colors[3 * j] * weight;
        g += colors[3 * j + 1] * weight;
        b += colors[3 * j + 2] * weight;
        sum += weight;
      }
    }
    if (sum) {
      colors[3 * i] = r / sum;
      colors[3 * i + 1] = g / sum;
      colors[3 * i + 2] = b / sum;
    }
  }
}

// Work on the terrain material so the apron trim inherits the exact surface
// at every terrain LOD. The existing apron paint and runway mesh stay above.
export function finishVerges(w: World, gfx: Graphics, material: THREE.MeshStandardMaterial, colors: Float32Array) {
  const tint = shoulders[w.def.id];
  if (!tint) return;
  const fields = w.airfields.filter(f => !carrierFor(f));
  const axes = fields.map(f => new THREE.Vector4(f.x, f.z, Math.cos(f.heading), Math.sin(f.heading)));
  const sizes = fields.map(f => new THREE.Vector2(f.width / 2, f.length / 2));
  undercoat(w, colors, axes, sizes);
  if (!axes.length) return;

  const low = gfx.effects === 'low';
  const grass = new THREE.Color(fieldTones[w.def.id]);
  const original = material.onBeforeCompile;
  const key = material.customProgramCacheKey;
  material.customProgramCacheKey = () => key.call(material) + `/d2-edges-${axes.length}-${low}`;
  material.onBeforeCompile = (shader, renderer) => {
    original.call(material, shader, renderer);
    shader.uniforms.d2Axes = { value: axes };
    shader.uniforms.d2Sizes = { value: sizes };
    shader.uniforms.d2Base = { value: new THREE.Color(w.def.palette.urban) };
    shader.uniforms.d2Field = { value: grass };
    shader.uniforms.d2Trim = { value: new THREE.Color(tint) };
    const header = `
uniform vec4 d2Axes[${axes.length}];
uniform vec2 d2Sizes[${axes.length}];
uniform vec3 d2Base;
uniform vec3 d2Trim;
uniform vec3 d2Field;
`;
    // D1 replaces dTex with a constant. Keep its decoded surface grain
    // on the strips painted below, including the narrow verge.
    const grain = shader.uniforms.d1Scans ? 'd1Sample.rgb' : 'vec3(1.0)';
    const paint = `
#ifdef USE_MAP
{
  vec3 d2Grain = ${grain};
  vec2 site = vMapUv * 22.0;
  vec2 footprint = fwidth(site);
  float pixel = max(footprint.x, footprint.y);
  float aa = clamp(pixel * 0.55, 0.025, 3.7);
  float fine = 1.0 - smoothstep(0.23, 2.7, pixel);
  float grit = dMid - 0.56;
  vec3 bedding = d2Trim * (0.81 + 0.95 * grit + 0.28 * dBroad);
  for (int i = 0; i < ${axes.length}; i++) {
    vec4 axis = d2Axes[i];
    vec2 offset = site - axis.xy;
    vec2 local = vec2(dot(offset, vec2(axis.z, -axis.w)), dot(offset, axis.wz));
    vec2 size = d2Sizes[i];
    vec2 bounds = abs(local - vec2(140.0, 0.0)) - vec2(80.0, size.y * 0.55);
    float edge = max(bounds.x, bounds.y);
    if (edge > -35.0 && edge < 32.0) {
      // Restore the old pavement colour right up to the exact boundary.
      float lip = 1.0 - smoothstep(0.04, 0.15 + aa, abs(edge + 0.21));
      float gap = 1.0 - smoothstep(0.035, 0.10 + aa, abs(edge + 0.54));
      vec3 slab = d2Base * diffuse * dTex * d2Grain * (0.9 + fine * (0.22 * lip - 0.38 * gap));
      float width = 1.27 + .76 * grit + 1.1 * (dBroad - 0.56);
      float shoulder = 1.0 - smoothstep(width - aa, width + aa + .63, edge);
      // The 20 m grid has no natural vertex in the narrow gap between
      // these two surfaces. Continue the local mown or sandy verge into it.
      float gapWidth = 60.0 - size.x;
      float apronSide = smoothstep(0.0, 8.0, -bounds.y) * (1.0 - smoothstep(62.0, 70.0, local.x));
      float ditch = 1.0 - smoothstep(.24, 1.24 + aa, abs(edge - 3.8 + 1.65 * grit));
      vec3 meadow = mix(d2Field, vColor.rgb, .24) * diffuse * dTex * clamp(d2Grain, .83, 1.21);
      meadow *= clamp(1.0 + .93*(dMid-.58) + .63*(dBroad-.58) + .47*(dFine-.58), .54, 1.46);
      meadow *= 1.0 - .13 * ditch;
      float reach = 1.0 - smoothstep(gapWidth * .45, gapWidth * .76, edge);
      vec3 ground = mix(diffuseColor.rgb, meadow, reach * apronSide);
      vec3 bank = mix(ground, bedding, shoulder);
      vec3 apron = mix(slab, bank, smoothstep(-aa, aa, edge + 0.1 * grit));
      diffuseColor.rgb = mix(diffuseColor.rgb, apron, smoothstep(-35.0, -18.0, edge));
    }
  }
}
#endif
`;
    shader.fragmentShader = header + shader.fragmentShader.replace(
      '#include <roughnessmap_fragment>', paint + '#include <roughnessmap_fragment>');
  };
}
