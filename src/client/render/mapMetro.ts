/**
 * Coastal Metropolis, rural landscape. The terrain shader owns the paint:
 * no displacement, overlays, route edits, or per-frame CPU work.
 */
import * as THREE from 'three';
import { CELL, GRID, HALF, WORLD_SIZE, Surf, type World } from '../../shared/world';
import { clamp, smoothstep } from '../../shared/noise';
import type { Graphics } from '../settings';
import { metroGroves } from './metroFringe';

// Keep URLs literal for the Vite build and the single-file offline packer.
// Each layer carries just luminance. Tint comes from crop, geology and moisture.
function scanURLs(low: boolean) {
  return low ? [
    new URL('./d6/farm_furrows-512.webp', import.meta.url).href,
    new URL('./d6/aerial_grass_rock-512.webp', import.meta.url).href,
    new URL('./d6/low_tide_rocks-512.webp', import.meta.url).href,
    new URL('./d6/sparse_grass-512.webp', import.meta.url).href,
    new URL('./d6/gravel_ground_01-512.webp', import.meta.url).href,
    new URL('./d6/aerial_beach_02-512.webp', import.meta.url).href,
  ] : [
    new URL('./d6/farm_furrows-1024.webp', import.meta.url).href,
    new URL('./d6/aerial_grass_rock-1024.webp', import.meta.url).href,
    new URL('./d6/low_tide_rocks-1024.webp', import.meta.url).href,
    new URL('./d6/sparse_grass-1024.webp', import.meta.url).href,
    new URL('./d6/gravel_ground_01-1024.webp', import.meta.url).href,
    new URL('./d6/aerial_beach_02-1024.webp', import.meta.url).href,
  ];
}

function scans(low: boolean, material: THREE.MeshStandardMaterial) {
  const files = scanURLs(low);
  const size = low ? 512 : 1024;
  const texture = new THREE.DataArrayTexture(new Uint8Array(size * size * files.length).fill(128), size, size, files.length);
  texture.name = 'Metro | field, ridge and tideline scans';
  texture.format = THREE.RedFormat;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = low ? 1 : 2;
  texture.needsUpdate = true;

  let released = false;
  material.addEventListener('dispose', () => {
    released = true;
    texture.dispose();
  });
  const load = async (src: string) => {
    const image = new Image();
    image.src = src;
    await image.decode();
    return image;
  };
  // A neutral array keeps the first frame and a missing asset usable.
  // Do not attach decoded data to an instance which has left the scene.
  void Promise.all(files.map(load)).then(images => {
    if (released) return;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    const pixels = size * size;
    const data = texture.image.data as Uint8Array;
    images.forEach((image, layer) => {
      ctx.drawImage(image, 0, 0, size, size);
      const rgba = ctx.getImageData(0, 0, size, size).data;
      let sum = 0;
      for (let i = 0; i < pixels; ++i) sum += rgba[4 * i];
      const gain = 128 * pixels / Math.max(sum, 1);
      for (let i = 0; i < pixels; ++i) {
        data[layer * pixels + i] = Math.min(255, Math.round(rgba[4 * i] * gain));
      }
    });
    texture.needsUpdate = true;
  }).catch(error => {
    if (!released) console.warn('Metro landscape scans unavailable', error);
  });
  return texture;
}

// A single read-only survey of the existing 20 m grid. A wider stencil
// compares a spur with its valley floor even when a distant mesh drops LOD.
// R = rural permission, G = carriageway edge, B = sea distance.
// A holds grove cover on the flat city plain and convexity in the hills.
function survey(w: World, low: boolean) {
  const size = low ? GRID : GRID * 2;
  const pitch = WORLD_SIZE / size;
  const bytes = new Uint8Array(size * size * 4);
  const shore = new Float32Array(size * size);
  const stride = GRID + 1;
  const step = size / GRID;
  const index = (x: number, z: number) => clamp(z, 0, GRID) * stride + clamp(x, 0, GRID);
  const relief = new Uint8Array(stride * stride);
  const heights = w.heights;
  for (let z = 0; z <= GRID; z++) for (let x = 0; x <= GRID; x++) {
    const mean = (heights[index(x - 4, z)] + heights[index(x + 4, z)]
      + heights[index(x, z - 4)] + heights[index(x, z + 4)]) * .25;
    relief[index(x, z)] = clamp(128 + 3 * (heights[index(x, z)] - mean), 0, 255);
  }
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const cell = index(Math.round(i / step), Math.round(j / step));
    const n = j * size + i;
    const surface = w.surf[cell];
    // Downtown uses the existing metroGround underlay inside this square.
    // Real streets and lots are reserved separately below.
    const inCentre = Math.abs(i * pitch - HALF - 450) < 1280 && Math.abs(j * pitch - HALF - 100) < 1280;
    const paved = (surface === Surf.Urban && !inCentre) || surface === Surf.Runway;
    bytes[n * 4] = paved ? 0 : 255;
    bytes[n * 4 + 1] = 255;
    const plain = Math.abs(i * pitch - HALF - 450) < 1740 && Math.abs(j * pitch - HALF - 100) < 1740;
    bytes[n * 4 + 3] = plain ? 0 : relief[cell];
    // Do not turn low inland fields into beaches just because of their height.
    shore[n] = heights[cell] < -1 ? 0 : 180;
  }
  const diagonal = pitch * Math.SQRT2;
  for (const dir of [1, -1]) {
    for (let j = 1; j < size; j++) {
      const row = (dir > 0 ? j : size - 1 - j) * size;
      for (let i = 1; i < size - 1; i++) {
        const n = row + (dir > 0 ? i : size - 1 - i);
        const other = n - dir * size;
        shore[n] = Math.min(shore[n], shore[n - dir] + pitch, shore[other] + pitch,
          shore[other - 1] + diagonal, shore[other + 1] + diagonal);
      }
    }
  }
  for (let n = 0; n < shore.length; n++) bytes[n * 4 + 2] = shore[n] * 255 / 180;

  // Rasterize the actual centre lines including bends, ignoring bridge decks.
  // Starting inside the edge keeps a signed distance across narrow shoulders.
  const pixel = (v: number) => clamp(Math.round((v + HALF) / pitch), 0, size - 1);
  // Cluster overlapping clearings at the street ends. All lie on the plain,
  // well inside the transition to the southern foothills. Reuse the alpha
  // channel here so the landscape needs no additional texture or sampler.
  for (const { x, z, radius } of metroGroves(w)) {
    const x0 = pixel(x - radius), x1 = pixel(x + radius);
    const z0 = pixel(z - radius), z1 = pixel(z + radius);
    for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) {
      const u = (i * pitch - HALF - x) / radius, v = (j * pitch - HALF - z) / radius;
      const offset = (j * size + i) * 4 + 3;
      bytes[offset] = Math.max(bytes[offset], 255 * (1 - smoothstep(.04, 1, u * u + v * v)));
    }
  }
  for (const road of w.roads) {
    if (road.deck) continue;
    const half = road.width * .5;
    const street = road.kind === 'street';
    const radius = half + (street ? 34 : 76);
    for (let k = 1; k < road.pts.length; k++) {
      const [x, z] = road.pts[k - 1], [u, v] = road.pts[k];
      const dx = u - x, dz = v - z;
      const len2 = dx * dx + dz * dz;
      if (!len2) continue;
      const x0 = pixel(Math.min(x, u) - radius), x1 = pixel(Math.max(x, u) + radius);
      const z0 = pixel(Math.min(z, v) - radius), z1 = pixel(Math.max(z, v) + radius);
      for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) {
        const a = i * pitch - HALF - x, b = j * pitch - HALF - z;
        const t = clamp((a * dx + b * dz) / len2, 0, 1);
        const ex = a - t * dx, ez = b - t * dz;
        const distance = Math.sqrt(ex * ex + ez * ez) - half;
        const offset = (j * size + i) * 4;
        if (street) {
          bytes[offset] = Math.min(bytes[offset], 255 * smoothstep(8, 32, distance));
        } else {
          bytes[offset + 1] = Math.min(bytes[offset + 1], Math.max(0, (distance + 12) * 3));
        }
      }
    }
  }

  // Keep cultivated strips outside town lots, the existing apron and runway.
  for (const site of [...w.buildings, ...w.airfields]) {
    const airfield = 'heading' in site;
    const angle = airfield ? site.heading : site.rot;
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const halfW = airfield ? site.width / 2 + 29 : site.w * .5 + 5;
    const halfD = airfield ? site.length / 2 + 86 : site.d * .5 + 5;
    const extent = halfW + halfD + 32;
    const x0 = pixel(site.x - extent), x1 = pixel(site.x + extent);
    const z0 = pixel(site.z - extent), z1 = pixel(site.z + extent);
    for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) {
      const a = i * pitch - HALF - site.x, b = j * pitch - HALF - site.z;
      const dist = Math.max(Math.abs(a * cos - b * sin) - halfW, Math.abs(a * sin + b * cos) - halfD);
      const offset = (j * size + i) * 4;
      bytes[offset] = Math.min(bytes[offset], 255 * smoothstep(0, 30, dist));
    }
  }
  const mask = new THREE.DataTexture(bytes, size, size, THREE.RGBAFormat);
  mask.name = 'Metro | rural land, roads, coast and relief';
  mask.magFilter = mask.minFilter = THREE.LinearFilter;
  mask.needsUpdate = true;
  return mask;
}

const varying = `varying vec3 vMetroPosition;
varying vec3 vMetroSlope;
`;

const header = `
uniform highp sampler2DArray uMetroPhotos;
uniform sampler2D uMetroSurvey;

float ruralHash(vec2 p) {
  vec3 q = fract(p.xyx * vec3(.1031,.1030,.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float ruralNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f*f*(3.0-2.0*f);
  return mix(mix(ruralHash(i),ruralHash(i+vec2(1,0)),f.x),
             mix(ruralHash(i+vec2(0,1)),ruralHash(i+1.0),f.x),f.y);
}

// Gradients are taken before parcel splits and distance branches. In
// particular, a turn in the rows must not force the coarsest mip level.
float ruralScan(float layer, vec2 p, vec2 dx, vec2 dy, float span) {
  return textureGrad(uMetroPhotos,vec3(p/span,layer),dx/span,dy/span).r * 2.0 - 1.0;
}

vec3 ruralCrops(vec2 p, vec2 dx, vec2 dy, float footprint, float grass, float wood) {
  // Long bunds turn with the valley. Adjacent farms have independent
  // setbacks and split ratios; occasional plots are left fallow.
  vec2 lane = mat2(.962,-.273,.273,.962) * p;
  lane += 38.0 * sin(lane.yx * vec2(.0029,.0041) + vec2(.8,1.9));
  lane += 14.0 * sin(lane.xy * .006 + lane.yx * .003);
  lane.x += 50.0 * sin(lane.y * .0012 + lane.x * .0026);
  vec2 block = lane / vec2(395.,286.);
  block.x += ruralHash(vec2(13.,floor(block.y)));
  vec2 id = floor(block);
  vec2 uv = fract(block);
  float skew = ruralHash(id+1.0);
  float turn = step(.52,skew);
  vec2 meters = mix(vec2(395.,286.),vec2(286.,395.),turn);
  uv = mix(uv,uv.yx,turn);
  float split = .26 + .48*ruralHash(id+2.0);
  float side = step(split,uv.x);
  float count = 1.0 + floor(3.0*ruralHash(id+3.0+side));
  float seed = ruralHash(id*7.0 + vec2(side,floor(uv.y*count)));
  vec2 edge = min(uv,1.0-uv);
  edge.x = min(edge.x,abs(uv.x-split));
  edge.y = (.5-abs(fract(uv.y*count)-.5))/count;
  float rim = min(edge.x*meters.x, edge.y*meters.y);
  float aa = max(.16,footprint*.56);
  float bank = 1.0 - smoothstep(1.0-aa,3.7+aa,rim + .86*(wood-.5));
  float drain = 1.0 - smoothstep(.2-aa,.62+aa,rim);
  float deep = smoothstep(.1,.82,wood);
  vec3 bed = mix(vec3(.018,.043,.017),vec3(.071,.093,.029),deep);
  bed *= 1.0 + .38*grass - .26*drain;
  vec3 crop = mix(vec3(.030,.069,.034), vec3(.123,.161,.042), smoothstep(.02,.63,seed));
  crop = mix(crop,vec3(.263,.191,.066),smoothstep(.60,.81,seed));
  crop = mix(crop,vec3(.159,.115,.071),smoothstep(.82,.99,seed));
  crop *= .88 + .2*skew;
  float across = mix(lane.y,lane.x,turn);
  float tram = abs(fract(across/(9.0+seed*6.0))-.5);
  float track = (1.0-smoothstep(.018,.062+.045*aa,tram))*(1.0-smoothstep(1.3,5.5,footprint));
  float rows = sin(across*2.5)*(1.0-smoothstep(.35,1.6,footprint));
  crop *= 1.0 - .23*track + .075*rows + .5*grass;
  #ifndef METRO_LITE
    if (footprint < .85) {
      vec2 field = mix(lane,lane.yx,turn);
      float soil = ruralScan(0.,field,mix(dx,dx.yx,turn),mix(dy,dy.yx,turn),5.5);
      float detail = (1.0-smoothstep(.14,.84,footprint))*(.42+.44*smoothstep(.62,1.,seed));
      crop *= 1.0 + detail*soil;
    }
  #else
    crop *= 1.0 + .32*ruralScan(0.,mix(lane,lane.yx,turn),dx,dy,5.5);
  #endif
  float fringe = 1.0 - smoothstep(3.0-aa,5.0+aa,rim);
  float growth = .73 + .45*wood;
  // Interleave darker orchard rows with the tilled fields.
  float orchard = 1.0 - smoothstep(.11,.15,seed);
  float interval = .5+.5*cos(across*1.12);
  float branches = smoothstep(.28,.71,interval+.32*(wood-.5));
  crop *= growth + .16*fringe;
  crop *= 1.0 + orchard*(branches-.55)*.53*(1.0-smoothstep(1.25,4.5,footprint));
  return mix(crop,bed,bank);
}
`;

const paint = `
float metroHill = 0.0;
{
  vec2 p = vMetroPosition.xz;
  float elevation = vMetroPosition.y;
  vec3 normalLand = normalize(vMetroSlope);
  float tilt = length(normalLand.xz);
  vec2 dx = dFdx(p), dy = dFdy(p);
  float footprint = max(length(dx),length(dy));
  float extent = max(abs(p.x),abs(p.y));
  vec4 survey = texture2D(uMetroSurvey,(p+vec2(${HALF}.0+${CELL}.0*METRO_STEP)) / ${WORLD_SIZE}.0);
  float road = survey.g * 85.0 - 12.0;
  float shore = survey.b * 180.0;
  float bend = 2.0 * survey.a - 1.0;
  float cover = smoothstep(.01,.93,survey.r) * smoothstep(1.5,4.5,road);
  cover *= (1.0-smoothstep(4610.,5120.,extent+82.*survey.a))*smoothstep(-1.8,.2,elevation);
  if (cover>.001) {
    float broad = ruralNoise(p*.0027);
    float clump = ruralNoise(p*.013 + 3.4*broad);
    #ifdef METRO_LITE
      float tuft = clump;
    #else
      float tuft = ruralNoise(p*.047 + clump*1.25);
    #endif
    float wet = .52*broad + .33*clump + .15*tuft;
    float grass = ruralScan(3.,p,dx,dy,6.5);
    float air = ruralScan(1.,p,dx,dy,129.);
    float grain = 1.0 + .97*grass + .59*air;
    #ifndef METRO_LITE
      // A larger oblique sample breaks the repeated scan at oblique angles.
      mat2 turn = mat2(.60,.80,-.80,.60);
      grain += .32*ruralScan(3.,turn*p,turn*dx,turn*dy,24.);
      grain += .3*ruralScan(1.,turn*p,turn*dx,turn*dy,367.);
    #endif
    // Across the two sea gaps, replace long aerial streaks with local
    // moisture and fine tufts, leaving the tide line and paving intact.
    float mainland = (1.0-smoothstep(2850.,3090.,p.x))*smoothstep(-2160.,-1930.,p.y);
    float island = (1.0-mainland)*smoothstep(2.6,5.4,elevation);
    float blades = .42*grass*(1.0-smoothstep(.14,1.25,footprint));
    float flecks = .70*(dMid-.585) + .51*(dBroad-.585);
    grain = mix(grain, 1.0+blades+flecks+.19*(tuft-.5)+.08*air, island);
    vec3 meadow = mix(vec3(.112,.139,.043),vec3(.025,.067,.031),smoothstep(.25,.76,wet));
    meadow *= grain*(.68+.38*tuft+.17*clump);
    float salinity = 1.0-smoothstep(20.,93.,shore+22.*(wet-.5));
    float farming = (1.0-smoothstep(25.,92.,elevation))*(1.0-smoothstep(.042,.21,tilt));
    // The gaps between the mainland and the reclaimed islands are sea.
    // Leave the islands as coastal grassland, without agricultural strips.
    float pasture = smoothstep(.12,.38,broad+.19*(clump-.5)+.09*(tuft-.5));
    farming *= mainland*smoothstep(15.,32.,road)*(1.0-salinity)*pasture;
    vec2 suburb = abs(p-vec2(450.,100.));
    float grove = survey.a*(1.0-smoothstep(1550.,1700.,max(suburb.x,suburb.y)));
    grove = smoothstep(.01,.89,grove*(.68+.62*clump+.24*tuft))*(1.0-salinity);
    #ifdef D1_METRO
      // D1 normally reapplies the aerial scan after this regional paint.
      // Keep its small-scale detail near the ground, soften the islands and outlying groves.
      float soften = max(island,.8*grove)*cover*mix(.34,.89,smoothstep(15.,115.,camD));
      d1Sample.rgb = mix(d1Sample.rgb, vec3(1.), soften);
    #endif
    // Keep hedges, field remnants and grass interleaved as the street ends
    // break up. The existing lot, pavement and crossing passes draw later.
    farming *= 1.0-.96*grove;
    vec3 hedge = mix(vec3(.082,.125,.042),vec3(.023,.061,.026),smoothstep(.23,.77,wet));
    meadow = mix(meadow,hedge*(1.0+.26*grass+.34*(tuft-.5)),grove);
    vec3 land = meadow;
    if (farming>.001) {
      vec3 crops = ruralCrops(p,dx,dy,footprint,grass,clump);
      crops *= (.76+.25*wet+.17*tuft)*(1.0+.57*air);
      land = mix(land,crops,farming);
    }
    float hill = smoothstep(37.,135.,elevation+52.*(wet-.5));
    metroHill = hill*cover;
    if (hill>.001) {
      // Exposed bands follow convex breaks on the actual hills. Ravines
      // collect denser vegetation; striation follows the bedding plane.
      float cuts = smoothstep(-.46,.51,bend+.55*(clump-.5));
      float canopy = smoothstep(.23,.71,wet+.24*(1.0-cuts));
      vec3 scrub = mix(vec3(.087,.110,.046),vec3(.029,.061,.032),canopy);
      scrub *= (.84+.31*cuts+.14*(tuft-.5))*clamp(grain,.58,1.53);
      float fault = elevation*.39 + dot(p,vec2(.072,-.035)) + clump*4.2 + tuft*1.8;
      float strata = sin(fault)*(1.0-smoothstep(1.2,9.,footprint));
      float face = smoothstep(.31,.80,tilt + .17*bend + .3*(clump-.5) + .41*air + .12*strata + .22*(tuft-.5));
      float stone = ruralScan(4.,p,dx,dy,21.);
      vec3 crag = mix(vec3(.043,.045,.041),vec3(.137,.116,.085),.23+.48*cuts+.29*tuft);
      crag *= clamp(1.0+.14*strata+.81*air+.56*stone,.6,1.49);
      vec3 wood = mix(scrub,crag,face) * (.87+.23*cuts);
      land = mix(land,wood,hill);
    }
    if (salinity>.001) {
      float sand = ruralScan(5.,p,dx,dy,47.);
      float shingle = ruralScan(2.,p,dx,dy,8.2);
      float tide = elevation + 1.63*(tuft-.5) + 2.1*sand + .38*shingle;
      float damp = 1.0-smoothstep(.44,2.55,tide);
      float shells = smoothstep(.39,.62,clump+.78*sand+.31*tilt+.14*shingle);
      vec3 beach = mix(vec3(.43,.344,.226),vec3(.126,.108,.082),damp);
      beach = mix(beach,vec3(.061,.055,.041),.91*shells);
      beach *= 1.0+1.34*sand+(.26+.68*shells)*shingle;
      float strand = 1.0-smoothstep(2.8,4.65,tide+2.2*(wet-.5));
      vec3 rush = mix(vec3(.033,.056,.023),vec3(.178,.139,.049),smoothstep(.3,.75,clump+.28*(tuft-.5)))*grain;
      land = mix(land,mix(rush,beach,strand),salinity);
    }
    if (road<33.) {
      float gravel = ruralScan(4.,p,dx,dy,4.);
      float edge = road + 1.1*gravel + 2.6*(tuft-.5);
      float ditch = 1.0-smoothstep(.5,2.45,abs(edge-10.5));
      float shoulder = 1.0-smoothstep(3.8,5.4,edge);
      vec3 verge = mix(meadow,vec3(.118,.145,.047)*grain,.57);
      verge *= 1.0-.52*ditch + .095*sin(3.7*road)*(1.0-smoothstep(.29,1.15,footprint));
      verge = mix(verge,vec3(.172,.149,.102)*(1.0+.95*gravel),shoulder);
      land = mix(land,verge,1.0-smoothstep(13.,30.,edge));
    }
    diffuseColor.rgb = mix(diffuseColor.rgb,max(land,vec3(.003)),cover*.97);
  }
}
`;

// At grazing incidence a nearly white reflection can overwhelm a dark
// ridge. Attenuate that lobe before tone mapping, retaining the fog and
// the warm diffuse light. The sky fill follows the actual sun direction.
const hillLight = `
#if NUM_DIR_LIGHTS > 0
  if (metroHill > .001) {
    vec3 sun = transformDirectionByInverseViewMatrix(directionalLights[0].direction,viewMatrix);
    float lowSun = 1.0-smoothstep(.11,.49,sun.y);
    float grazing = 1.0-smoothstep(.03,.56,abs(dot(normal,normalize(vViewPosition))));
    float rim = metroHill * mix(.58,.98,lowSun) * (.52+.48*grazing);
    reflectedLight.directSpecular *= 1.0-rim;
    reflectedLight.indirectSpecular *= 1.0-rim;
    float shade = 1.0-smoothstep(.0,.72,dot(normal,directionalLights[0].direction));
    reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(.87,.97,1.06)
      * (metroHill*lowSun*(.24+.44*shade));
  }
#endif
`;

/** Chain after the existing material hooks. Downtown paving, junctions and
 * runway finishes still run after this pass, including with D1 installed. */
export function installMetroLandscape(material: THREE.MeshStandardMaterial, w: World, gfx: Graphics) {
  if (w.def.id !== 'metro') return;
  const low = gfx.effects === 'low';
  const photos = scans(low, material);
  const land = survey(w, low);
  material.addEventListener('dispose', () => land.dispose());
  const base = material.onBeforeCompile;
  const key = material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey = () => key() + (low ? '-metro-rural-b5-low' : '-metro-rural-b5');
  material.onBeforeCompile = function(shader, renderer) {
    base.call(this, shader, renderer);
    shader.uniforms.uMetroPhotos = { value: photos };
    shader.uniforms.uMetroSurvey = { value: land };
    shader.vertexShader = varying + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvMetroPosition = position;\nvMetroSlope = normal;');
    const preset = low ? '#define METRO_LITE\n#define METRO_STEP 0.5\n' : '#define METRO_STEP 0.25\n';
    // D1 expands the standard color chunk before the local paint stack.
    const color = shader.fragmentShader.includes('#include <color_fragment>')
      ? '#include <color_fragment>' : 'diffuseColor.rgb *= d1Tone;';
    shader.fragmentShader = preset + varying + header + shader.fragmentShader
      .replace(color, color + '\n' + paint)
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n' + hillLight);
  };
}
