// Alpine Coast • local paint and dressing. World is read only throughout.
import * as T from 'three';
import { CELL, GRID, HALF, Surf, type Building, type World } from '../../shared/world';
import { Noise2D, RNG, clamp, smoothstep } from '../../shared/noise';
import { naturalAlpine } from './alpineGround';
import { alpineStrata, alpineBank, alpineRockNormal } from './b4AlpineSurface';
import { decoratePassChalet } from './b4AlpineVillage';

const side = GRID + 1;
const scans = import.meta.glob(['./d5/strata-*.webp'], { query: '?url', import: 'default', eager: true });

// Route one unit of rain per sample to its steepest lower neighbour. Strict
// descent gives an acyclic graph. A queue avoids sorting 263k elevations.
function drainage(height: Float32Array) {
  const next = new Int32Array(height.length).fill(-1);
  const incoming = new Uint8Array(height.length);
  const flow = new Float32Array(height.length).fill(1);
  const offsets = [1, -1, side, -side, side+1, side-1, 1-side, -1-side];
  for (let z = 1; z < GRID; z++) for (let x = 1; x < GRID; x++) {
    const i = z * side + x;
    if (height[i] <= 0) continue;
    let slope = 0;
    for (let j = 0; j < offsets.length; j++) {
      const k = i + offsets[j];
      const grade = (height[i] - height[k]) * (j < 4 ? 1 : Math.SQRT1_2);
      if (grade > slope) { slope = grade; next[i] = k; }
    }
    if (next[i] >= 0) incoming[next[i]]++;
  }
  const queue = new Int32Array(height.length);
  let end = 0;
  for (let i = 0; i < incoming.length; i++) if (!incoming[i]) queue[end++] = i;
  for (let j = 0; j < end; j++) {
    const i = queue[j], k = next[i];
    if (k < 0) continue;
    flow[k] += flow[i];
    if (--incoming[k] === 0) queue[end++] = k;
  }
  // Smooth the eight preferred grid directions before a fragment ever
  // samples the catchment. Work in log space so a single trunk stream
  // does not flood adjacent ridges.
  for (let i = 0; i < flow.length; i++) flow[i] = Math.min(1, Math.log2(flow[i])/6.6);
  const row = new Float32Array(flow.length);
  for (let i = side; i < flow.length-side; i++) {
    row[i] = (flow[i-1] + 2*flow[i] + flow[i+1]) * .25;
  }
  for (let i = side; i < flow.length-side; i++) {
    flow[i] = (row[i-side] + 2*row[i] + row[i+side]) * .25;
  }
  return flow;
}

// Repurpose the original terrain-owned RGBA mask once the scan has
// decoded. No extra spatial texture, draw pass, or change to mesh positions.
// R = divide/valley, G = runoff, B = snow retention, A = natural cover.
function watershed(w: World, mask: T.DataTexture) {
  const heights = w.heights, flow = drainage(heights);
  const bytes = mask.image.data as Uint8Array;
  const wind = new Noise2D(w.def.seed + 2691);
  const at = (x: number, z: number) =>
    heights[clamp(z, 0, GRID) * side + clamp(x, 0, GRID)];
  for (let z = 0; z <= GRID; z++) for (let x = 0; x <= GRID; x++) {
    const i = z * side + x, j = 4 * i, h = heights[i];
    if (!naturalAlpine(w.surf[i]) || h < 2) {
      bytes.fill(0, j, j + 4);
      continue;
    }
    const curvature = (r: number) => h - .25 * (at(x-r,z) + at(x+r,z) + at(x,z-r) + at(x,z+r));
    const ridge = clamp(curvature(2)/68 + curvature(8)/206, -1, 1);
    const runoff = smoothstep(.07, .64, flow[i]);
    const edge = Math.min(x, z, GRID-x, GRID-z) * CELL;
    const windShadow = wind.fbm(x*.046, z*.046, 3);
    const drift = h + 115 * windShadow + 94 * runoff - 44 * ridge;
    const originalSnow = bytes[j+1] / 255;
    bytes[j] = Math.round(127.5 + 127.5 * ridge);
    bytes[j+1] = Math.round(255 * runoff);
    bytes[j+2] = Math.round(255 * Math.max(originalSnow, smoothstep(620, 990, drift)));
    bytes[j+3] = Math.round(255 * smoothstep(3, 26, h) * smoothstep(25, 330, edge));
  }
  mask.needsUpdate = true;
}

const varyings = /* glsl */ `
varying vec3 vDividePosition;
varying vec3 vDivideNormal;
`;

const finish = /* glsl */ `
#ifdef USE_MAP
  float alpRough = 1.;
  vec3 pD5 = vDividePosition;
  vec3 nD5 = normalize(vDivideNormal);
  vec2 uvD5 = ((pD5.xz + ${HALF}.0) / ${CELL}.0 + .5) / ${side}.0;
  vec3 regionD5 = texture2D(uAlpineStone, (pD5.xz + vec2(.35,-.19)*pD5.y)/917.,2.5).rgb - .5;
  vec4 basin = texture2D(uAlpineGround, uvD5);
  vec4 fanD5 = texture2D(uAlpineGround, uvD5 + regionD5.gb*.0031);
  basin.rgb = mix(basin.rgb,fanD5.rgb,.75);
  float divide = 2. * basin.r - 1.;
  float wash = basin.g;
  float altitude = pD5.y;
  float up = max(.0, nD5.y);
  // Different orientations and scales for the two principal fracture sets.
  vec2 contour = mat2(.8,.6,-.6,.8) * (pD5.xz + 43.*regionD5.rb);
  vec3 regional = texture2D(uAlpineStone, (contour + vec2(.35,-.19)*altitude)/529.).rgb - .5;
  vec3 bedding = pD5 + vec3(21.*regional.b, 13.*regional.g, 21.*regional.r);
  bedding.y += dot(pD5.xz,vec2(.21,-.14));
#ifdef D5_COARSE
  vec3 grain = texture2D(uAlpineStone, (contour + vec2(.27,.39)*altitude)/73.).rgb - .5;
  grain += (.89*nearK)*(texture2D(uAlpineStone,pD5.xz/5.).rgb-.5);
  float fractures = grain.r + .6*regional.r;
  float turf = grain.b;
  float dust = grain.g;
#else
  vec3 weight = nD5 * nD5;
  weight *= weight;
  weight /= max(dot(weight, vec3(1.)), .001);
  vec3 strata = texture2D(uAlpineStone, bedding.zy/vec2(179.,103.)).rgb * weight.x
              + texture2D(uAlpineStone, bedding.xz/vec2(166.,154.)).rgb * weight.y
              + texture2D(uAlpineStone, bedding.xy/vec2(152.,87.)).rgb * weight.z - .5;
  vec3 chips = texture2D(uAlpineStone, (contour+vec2(.35,.54)*altitude+7.*regional.bg)/38.3).rgb - .5;
  vec3 nearStone = texture2D(uAlpineStone, (pD5.zx+vec2(-.77,.36)*altitude)/4.1).rgb - .5;
  float nearMix = 1. - smoothstep(12.,107.,camD);
  float fractures = strata.r + .53*regional.r + .61*chips.r + .57*nearMix*nearStone.r;
  float turf = .44*strata.b + .72*chips.b + 1.21*nearMix*nearStone.b;
  float dust = strata.g + .79*chips.g + .91*nearMix*nearStone.g;
#endif
  float crack = clamp(fractures, -.55, .55);
  float highland = smoothstep(427.,736.,altitude + 86.*regional.r);
  float barren = 1. - smoothstep(.46,.92,up + .31*regional.g + .19*crack);
  float rock = max(highland,barren);
  float shade = clamp(.48+.35*divide-.41*wash+.58*regional.b+.22*crack,0.,1.);
  vec3 schist = mix(vec3(.036,.050,.065),vec3(.230,.210,.185),shade);
  schist *= clamp(.91+1.38*crack+.47*dust,.24,1.81);
  float fan = smoothstep(.22,.85,wash-.29*divide+.44*dust) * smoothstep(.39,.91,up);
  vec3 scree = mix(vec3(.090,.083,.075),vec3(.244,.233,.195),clamp(.51+1.25*dust,0.,1.));
  float meadow = clamp(.47+.64*regional.b + .42*regionD5.g + .38*turf-.20*wash,0.,1.);
  vec3 grass = mix(vec3(.022,.056,.037),vec3(.206,.221,.075),meadow);
  grass *= clamp(1.+.81*turf+.36*dust,.37,1.67);
  vec3 ground = mix(mix(grass,diffuseColor.rgb,.18),schist,rock);
  ground = mix(ground,scree,fan*mix(.30,.84,rock));
  // The wind scours exposed faces even above the local snowline. Fractures
  // break the snow edge at a much finer scale than the terrain grid.
  float lee = .10*nD5.z-.09*nD5.x;
  float drift = basin.b + lee + .20*wash + .49*regional.g + .27*dust - .72*crack;
  float hold = smoothstep(.35,.78,up+.09*wash-.27*crack);
  float snow = smoothstep(.48,.88,drift) * hold * smoothstep(504.,746.,altitude);
  vec3 powder = mix(vec3(.390,.508,.642),vec3(.821,.857,.895),clamp(.61+.20*divide-.29*wash+.65*dust,0.,1.));
  ${alpineStrata}
  ground = mix(ground,powder,snow);
  float cover = smoothstep(.035,.965,basin.a);
  diffuseColor.rgb = mix(diffuseColor.rgb,ground,cover);
  alpRough = 1. - .17*snow*cover;
#endif`;

type Shader = Parameters<T.MeshStandardMaterial['onBeforeCompile']>[0];
export function alpineMaterial(w: World, material: T.MeshStandardMaterial, mask: T.DataTexture, low: boolean) {
  let texture: T.Texture | undefined;
  let closed = false;
  material.addEventListener('dispose', () => {
    closed = true;
    texture?.dispose();
    texture = undefined;
  });
  const file = low ? './d5/strata-512.webp' : './d5/strata-1024.webp';
  material.userData.alpineReady = new T.TextureLoader().loadAsync(scans[file]).then(t => {
    if (closed) { t.dispose(); return; }
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = low ? 1 : 4;
    t.name = 'Alpine | fracture, scree and meadow';
    texture = t;
    watershed(w, mask);
    material.defines = { ...material.defines, [low ? 'D5_COARSE' : 'D5_FINE']: 1 };
    material.needsUpdate = true;
  }).catch(error => {
    if (!closed) console.warn('Alpine texture unavailable, keeping base paint.', error);
  });
  return (shader: Shader) => {
    if (!texture) return;
    shader.uniforms.uAlpineStone = { value: texture };
    shader.vertexShader = varyings + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvDividePosition=position; vDivideNormal=normal;');
    shader.fragmentShader = varyings + 'uniform sampler2D uAlpineStone;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <metalnessmap_fragment>', alpineBank + '\n#include <metalnessmap_fragment>')
      .replace('#include <clearcoat_normal_fragment_begin>', alpineRockNormal + '\n#include <clearcoat_normal_fragment_begin>');
    return finish;
  };
}

// Work on a new list so the existing renderer can handle density, shadows,
// instancing, swaying branches and all three LODs with its own fir assets.
export function alpineTreeLine(seed: number) {
  const canopy = new Noise2D(seed + 1007);
  return (x: number, z: number) => 669 + 125 * canopy.noise(x * .003, z * .003);
}

export function alpineTrees(w: World, supplementalForest: boolean) {
  const trees: number[] = [];
  const rng = new RNG(w.def.seed + 273);
  const canopy = new Noise2D(w.def.seed + 1007);
  const line = alpineTreeLine(w.def.seed);
  const fieldClearance = w.airfields.map(f => ({ ...f, s: Math.sin(f.heading), c: Math.cos(f.heading) }));
  function clear(x: number, z: number) {
    for (const f of fieldClearance) {
      const dx = x-f.x, dz = z-f.z;
      if (Math.abs(dx*f.s+dz*f.c) < f.length/2+110 && Math.abs(dx*f.c-dz*f.s) < f.width/2+225) return false;
    }
    // Protect the four corners of the containing surface cell as well
    // as the centre, including narrow roads and tunnel approaches.
    const gx = Math.floor((x+HALF)/CELL), gz = Math.floor((z+HALF)/CELL);
    if (gx < 1 || gz < 1 || gx >= GRID-1 || gz >= GRID-1) return false;
    const k = gz * side + gx;
    for (const j of [k, k+1, k+side, k+side+1]) {
      const s = w.surf[j];
      if (s !== Surf.Forest && s !== Surf.Grass && s !== Surf.Rock) return false;
    }
    return w.buildingTopNear(x,z,6) === -Infinity;
  }
  for (let i = 0; i < w.trees.length; i += 6) {
    const x = w.trees[i], y = w.trees[i+1], z = w.trees[i+2];
    const type = w.trees[i+4], limit = line(x,z);
    if (y > limit || w.normalAt(x,z)[1] < .52 || !clear(x,z)) continue;
    const vigor = 1 - .41*smoothstep(limit-143, limit, y);
    trees.push(x,y,z,w.trees[i+3]*vigor,type,w.trees[i+5]);
    // D7 fills the forest edge when enabled. Skip the second ring of
    // detailed fir meshes so those trees are not submitted twice.
    if (type !== 2 || supplementalForest || y < 19) continue;
    const patch = canopy.noise(x*.0063+31, z*.0041);
    if (patch < -.06) continue;
    // Ragged islands fan out from existing seed trees. Small trees occupy
    // the upper fringe and leave continuous open scree between stands.
    const count = Math.round(3 + 8*patch);
    const phase = rng.range(0, 2*Math.PI);
    for (let j = 0; j < count; j++) {
      const angle = phase + 2.4*j, r = 8 + 4.4*j + rng.range(0,6);
      const tx = x + Math.cos(angle)*r, tz = z + Math.sin(angle)*r;
      const h = w.heightAt(tx,tz);
      if (h < 11 || h > line(tx,tz) || w.normalAt(tx,tz)[1] < .64 || !clear(tx,tz)) continue;
      trees.push(tx,h,tz,rng.range(.73,1.45)*vigor,2,rng.range(0,2*Math.PI));
    }
  }
  return trees;
}

type AddPart = (house: Building, material: string, mesh: T.BufferGeometry, color: number, jitter?: number) => void;

// Use the regular building batches, including their per-building ownership
// tags. All trim sits inside the existing roof and balcony envelope.
export function alpineChalet(b: Building, add: AddPart, low: boolean) {
  const { w, d, h } = b;
  const r = new RNG(Math.floor(b.x*17 + b.z*37));
  const wall = r.pick([b.color, 0xc8ab85, 0xdfc8a9, 0xad7c55, 0xe1d9c9]);
  const roof = r.pick([0x76554a, 0x635a57, 0x884e38, 0x52565a, 0x734837]);
  const stain = r.pick([0x553520, 0x493429, 0x493632, 0x6b4025]);
  const paint = r.pick([0x3a5447, 0x733a2a, 0x415663, 0x784f32]);
  function board(x: number, y: number, z: number, width: number, height: number, depth: number, tint: number) {
    add(b,'plain',new T.BoxGeometry(width,height,depth).translate(x,y,z),tint,0);
  }
  const balcony = h*.6, front = d*.5;
  const rail = front + 1.48;
  board(0,h-.13,0,w+2.75,.27,d+2.75,stain);
  board(0,h-.37,0,w+.42,.25,d+.42,stain);
  board(0,balcony+.68,rail,w*.90,.88,.13,paint);
  board(0,balcony+1.17,rail,w*.91,.115,.24,stain);
  for (const sign of [-1,1]) {
    board(sign*w*.446,balcony+.68,front+.73,.14,.94,1.47,stain);
    board(sign*w*.456,balcony*.5,front+.63,.28,balcony, .32,stain);
  }
  if (!low) {
    const bays = Math.round(w/3.6);
    for (let i = 0; i <= bays; i++) {
      const x = .885*w*(i/bays - .5);
      board(x,balcony+.65,rail+.09,.14,1.07,.125,stain);
      if (i === bays || !r.chance(.63)) continue;
      const mid = x + .442*w/bays;
      board(mid,balcony+.82,rail+.17,1.57,.21,.28,0x8a5c3a);
      board(mid,balcony+1,rail+.2,1.48,.16,.29,0x43552b);
      board(mid,balcony+1.06,rail+.31,1.22,.11,.12,r.pick([0xae4133,0xe5b554,0xa83e4a]));
    }
    const door = r.pick([-.27,0,.27])*w;
    board(door,1.64,front+.205,1.54,3,.18,stain);
    board(door,1.54,front+.31,1.18,2.73,.08,paint);
    board(door,3.2,front+.41,2.15,.18,.94,stain);
    for (let x = -w/2+1.5; x < w/2-1; x += 3) {
      if (Math.abs(x-door) < 1.8) continue;
      board(x,2.22,front+.09,2.06,.13,.31,stain);
      for (const side of [-1,1]) board(x+side*.97,3.08,front+.08,.32,1.66,.12,paint);
    }
    const chimneyX = r.pick([-1,1])*w*.24;
    const top = h + .47*d;
    board(chimneyX,top-1.66,d*.18,.98,3.15,.98,0x8b786a);
    board(chimneyX,top+.015,d*.18,1.23,.21,1.23,0x48413d);
  }
  decoratePassChalet(b, add, low, stain, paint);
  return { wall, roof };
}

