/** D9 · scenery for the four original, fictional maps. All dimensions are
 * local to the existing meshes. No simulation state or collision surfaces. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Airfield, Building, World } from '../../shared/world';
import type { GlowSpec } from './glow';

type AddBuilding = (b: Building, key: string, geometry: THREE.BufferGeometry, color: number, jitter?: number) => void;

const colors: Record<string, [number, number, number]> = {
  pacific: [0x10787a, 0x93c5b9, 0xe6e7db],
  desert: [0xaf5429, 0xe6ad5a, 0xe6d8b8],
  alpine: [0x913d36, 0xdb8670, 0xd9dede],
  metro: [0x31537c, 0x80b0cb, 0xd4dce0],
};

// Project directly into the slab surface. Analytic coverage keeps the
// narrow paint and recessed joints stable as they become sub-pixel.
const apronFunctions = /* glsl */ `
float d9Band(float distanceToLine, float radius, float pixel) {
  float end = clamp((distanceToLine + radius) / pixel + .5, 0., 1.);
  float start = clamp((distanceToLine - radius) / pixel + .5, 0., 1.);
  return end - start;
}
float d9Seed(vec2 id) {
  vec3 p = fract(id.xyx * vec3(.1031, .1030, .0973));
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}
vec3 d9Concrete(vec2 p, out float lamp) {
  vec2 fw = max(fwidth(p), vec2(.006));
  float aa = min(2., max(fw.x, fw.y));
  float closeUp = 1. - smoothstep(.16, 1.3, aa);
  vec2 slab = (p + vec2(1., 3.)) / 6.;
  vec2 cell = floor(slab);
  vec2 local = (fract(slab) - .5) * 6.;
  float n = d9Seed(cell);
  // A small repair area interrupts the casting pattern on occasional slabs.
  float speckle = texture2D(map, p * .184).g;
  float grit = clamp((speckle - .094) * 4.8, -.29, .32);
  float patina = grit;
  #ifndef D9_LOW
    float mottling = texture2D(map, mat2(.030, .021, -.021, .030) * p).g;
    patina = clamp((mottling - .094) * 6., -.37, .36);
    grit += (texture2D(map, p.yx * 1.31).g - .094) * 2.3 * closeUp;
  #endif
  vec2 edge = 3. - abs(local) + grit * .028;
  float joint = max(d9Band(edge.x, .024, fw.x), d9Band(edge.y, .024, fw.y));
  float bevel = max(d9Band(edge.x - .046, .017, fw.x), d9Band(edge.y - .046, .017, fw.y));
  float value = (1. + grit * 1.03 + patina * .68) * (.944 + .113 * n);
  vec3 surface = vec3(.184,.178,.162) * value;
  surface *= mix(vec3(1.), vec3(.81,.83,.86), step(.96,n));
  if (n < .056) {
    vec2 corner = abs(local - vec2(.64,-.45)) - vec2(.64 + n * 11.,.56);
    float repair = 1. - smoothstep(-aa, aa, max(corner.x,corner.y) + grit * .22);
    surface *= 1. - .36 * repair * closeUp;
  }
  // Faded tracks, separate pour at the promenade and warm wash below the eaves.
  float lane = abs(p.x - 94.);
  float station = clamp(floor(p.y / 70. + .5), -2., 2.);
  float offset = p.y - station * 70.;
  vec2 q = vec2(p.x - 110., abs(offset));
  float fork = length(vec2(min(q.x,0.), min(q.y - 16.,0.))) - 16.;
  float path = min(lane, abs(fork) + max(q.x - 82., 0.) + max(q.y - 16.,0.));
  float track = 1. - smoothstep(.2, 1.8, abs(path - 2.1));
  surface *= 1. - (.075 + patina * .12) * track;
  surface *= mix(.61, 1., smoothstep(71.,72.,p.x));
  float stain = length(vec2((p.x - 185. - 5.*sin(station)) * .35, offset + 1.6*cos(station * 3.3)));
  surface *= 1. - .55 * (1. - smoothstep(.16,2.35,stain + grit * 2. + patina * 2.8));
  surface *= 1. - .49 * smoothstep(221.,225.,p.x);
  lamp = max(0., 1. - length(vec2((p.x - 217.) / 14., (q.y - 14.) / 9.)));
  lamp *= lamp;

  // An ivory corner on each bay and a pair of inlaid border lines.
  float edgeLine = abs(abs(p.x - 73.) - .35);
  float corners = min(max(abs(q.y - 22.), abs(p.x - 171.) - 28.),
                      max(abs(abs(p.x - 171.) - 28.), abs(q.y - 19.) - 3.));
  float walk = max(abs(p.x - 208.), abs(mod(p.y, 6.) - 3.) - 1.55);
  float white = max(d9Band(max(corners,0.), .14, max(.015,fwidth(corners))),
                    d9Band(max(walk,0.), .17, max(.015,fwidth(walk))));
  float bar = max(abs(p.x - 192.), q.y - 3.2);
  float ink = min(min(path,bar), edgeLine);
  float wear = clamp(.92 + grit * .61 + patina * .25,.58,1.);
  float linePixel = max(.015, fwidth(ink));
  float border = d9Band(ink,.36,linePixel) * wear;
  float paint = d9Band(ink,.19,linePixel) * wear;
  float hatch = max(abs(mod(p.x + offset * .54, 2.1) - 1.05),
                    max(abs(p.x - 214.) - 3.8,q.y - 15.));
  float hatchPaint = d9Band(hatch,.17,aa) * .81;
  float fade = 1. - smoothstep(.95,4.8,min(fw.x,fw.y));
  surface = mix(surface,vec3(.76,.753,.666),white * wear * fade);
  surface = mix(surface,vec3(.047,.048,.042),border * fade);
  surface = mix(surface,vec3(.96,.47,.023),max(paint,hatchPaint) * fade);
  return surface * (1. - joint * .77 + bevel * .21);
}
`;

function pavement(low: boolean, night: boolean) {
  const url = low ? new URL('./d9/concrete-512.webp', import.meta.url).href
                  : new URL('./d9/concrete-1024.webp', import.meta.url).href;
  const map = new THREE.TextureLoader().load(url);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = low ? 2 : 8;
  map.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshStandardMaterial({
    name: 'D9 concrete', map, roughness: .91,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -3,
  });
  material.customProgramCacheKey = () => 'd9-concrete-' + low + '-' + night;
  material.onBeforeCompile = shader => {
    const header = (low ? '#define D9_LOW\n' : '') + apronFunctions;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <map_pars_fragment>', '#include <map_pars_fragment>\n' + header)
      .replace('#include <map_fragment>', 'float d9Light; diffuseColor.rgb = d9Concrete(vMapUv, d9Light);');
    if (night) shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(.32,.22,.105) * d9Light * diffuseColor.rgb;');
  };
  material.addEventListener('dispose', () => map.dispose());
  return material;
}

function pave(world: World, field: Airfield, material: THREE.Material, low: boolean) {
  const c = Math.cos(field.heading), s = Math.sin(field.heading);
  const length = field.length * .55 - 6;
  // Stay on the existing apron, inside the boundary owned by the terrain.
  const step = low ? 12 : 6;
  const plane = (width: number, depth: number, x: number, z: number) =>
    new THREE.PlaneGeometry(width, depth, Math.ceil(width / step), Math.ceil(depth / step))
      .rotateX(-Math.PI / 2).translate(x,0,z);
  const panels = [plane(156,length,140,0)];
  for (let i = -2; i <= 2; i++) panels.push(plane(7,44,221.5,i*70));
  const g = mergeGeometries(panels);
  panels.forEach(panel => panel.dispose());
  const { position, uv } = g.attributes;
  for (let i = 0; i < position.count; i++) {
    const a = position.getX(i), b = position.getZ(i);
    const x = field.x + a*c + b*s, z = field.z - a*s + b*c;
    // A ridge intersects an Alpine apron. Let the terrain occlude the
    // sheet beyond the shallow grade instead of painting the hillside.
    const y = Math.min(world.heightAt(x,z), field.y + .85);
    position.setXYZ(i, x, y + .046, z);
    uv.setXY(i, a, b);
  }
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, material);
  mesh.name = 'D9 · apron';
  mesh.receiveShadow = true;
  return mesh;
}

const dark = 0x293943, trim = 0x4a5a60, glass = 0x3e6d80, warm = 0xffe3aa;

/** The 50 × 40 × 16 envelope and the original building tag stay with M17.
 * All pieces pass through its existing material/tile merge. */
function civilHangar(b: Building, add: AddBuilding, number: number,
                     palette: number[], low: boolean) {
  const [accent, highlight, enamel] = palette;
  const part = (g: THREE.BufferGeometry, color: number, key = 'd9Panel') => add(b,key,g,color,0);
  const box = (x: number, y: number, z: number, w: number, h: number, d: number,
               color: number, key?: string) =>
    part(new THREE.BoxGeometry(w,h,d).translate(x,y,z),color,key);

  // A deep shadow line under the eaves, folded sheet roof and clerestories.
  box(0,7.13,0,49.2,14.26,38.5,enamel);
  box(0,.54,0,49.48,1.08,38.8,trim);
  box(0,14.22,0,49.62,.4,39.25,dark);
  const crossSection = new THREE.Shape();
  crossSection.moveTo(-25,14.4);
  crossSection.lineTo(-25,14.64);
  crossSection.lineTo(0,15.79);
  crossSection.lineTo(25,14.64);
  crossSection.lineTo(25,14.4);
  crossSection.closePath();
  part(new THREE.ExtrudeGeometry(crossSection, {depth:40,bevelEnabled:false}).translate(0,0,-20),0x859198);
  box(0,15.86,0,.84,.19,40,0xa5b1b2);
  for (const sign of [-1,1]) {
    const side = sign*24.69;
    box(side,5.38,0,.23,8.67,38.49,accent);
    box(side,7.25,0,.27,3.78,38.51,enamel);
    box(side,9.56,0,.32,.32,38.51,highlight);
    box(side,11.49,0,.18,2.78,38.49,dark);
    for (let j=-4; j<=4; j++) {
      const z = j*4.25;
      box(sign*24.81,11.45,z,.09,2.31,3.96,glass,'d9Glass');
      box(sign*24.82,6.95,z-2,.29,13.8,.18,trim);
      if (!low) {
        for (let rib=0; rib<5; rib++)
          box(sign*24.84,3.21,z-1.65+rib*.83,.09,4.17,.073,0x45555a);
      }
    }
    const roof = (x:number, z:number, w:number, d:number, color:number, key?:string) => {
      const plate = new THREE.BoxGeometry(w,.095,d);
      plate.rotateZ(-sign*Math.atan(.046));
      part(plate.translate(sign*x,15.852-x*.046,z),color,key);
    };
    if (!low) {
      for (let j=1; j<=16; j++) roof(j*1.45,0,.082,39.98,0x697982);
    }
    for (let j=-2; j<=2; j++) {
      roof(10.15,j*6.3,3.35,5.75,dark);
      box(sign*10.15,15.485,j*6.3,3.04,.15,5.41,0x78959a,'d9Glass');
    }
  }
  // Back elevation: a recessed window ribbon with alternating opaque bays.
  box(0,5.05,19.36,49.2,8,.22,accent);
  box(0,11.6,19.39,46.4,2.3,.26,dark);
  for (let i=-5; i<=5; i++)
    box(i*4.14,11.6,19.57,3.89,1.98,.1,glass,'d9Glass');

  // The apron faces local -Z. Lid, jambs and rain hood all fit behind z=-20.
  box(0,6.4,-19.35,40,12.57,.18,dark);
  for (let i=0; i<8; i++) {
    const x=(i-3.5)*4.82;
    box(x,5.94,-19.49,4.72,11.06,.16,i===3||i===4 ? 0x8099a0 : 0x91a5aa);
    box(x,2.12,-19.6,4.73,3.36,.07,trim);
    box(x,3.91,-19.61,4.72,.23,.08,highlight);
    box(x,8.43,-19.61,4.71,2.17,.09,dark);
    for (const side of [-1,1])
      box(x+side*1.16,8.43,-19.69,2.21,1.83,.08,(i+number)%3 ? glass : 0x45687b,'d9Glass');
    box(x,9.6,-19.72,4.73,.1,.27,0xdee1d6);
    if (!low) {
      for (const y of [1.12,2.61,4.86,5.83,6.81,10.49])
        box(x,y,-19.68,4.71,.056,.06,0x5b7075);
      box(x+2.31,5.94,-19.7,.09,10.94,.07,0xcbd4ce);
      box(x,8.99,-19.754,4.63,.092,.04,0x79949e);
      box(x,7.35,-19.766,4.68,.094,.14,trim);
      box(x,1.16,-19.753,4.68,.12,.1,dark);
    }
  }
  box(0,12.06,-19.59,40.1,.52,.69,trim);
  box(0,13.36,-19.47,49.42,1.88,.37,accent);
  box(0,14.14,-19.74,49.48,.19,.26,highlight);
  for (const sign of [-1,1]) {
    const x=sign*22.15;
    box(x,6.3,-19.53,4.83,12.47,.49,enamel);
    box(x,2.35,-19.81,2.09,3.99,.05,dark);
    box(x,2.23,-19.86,1.78,3.66,.04,accent);
    box(x,3.1,-19.9,1.43,1.15,.045,glass,'d9Glass');
    box(x,4.47,-19.82,2.56,.15,.35,trim);
    box(x,4.36,-19.89,1.97,.06,.14,warm,'d9Lamp');
    box(sign*19.76,6.48,-19.7,.52,11.9,.48,trim);
    box(sign*19.76,1.37,-19.958,.43,1.8,.055,0xe3a237);
    box(sign*14,11.76,-19.81,3.72,.17,.3,warm,'d9Lamp');
    if (!low) {
      for (let i=0; i<5; i++) box(x,5.64+i*.23,-19.82,2.88,.13,.135,trim);
    }
  }
  // A cut-metal bay numeral, built into the wall mesh without a font asset.
  box(22.15,9.89,-19.8,4.2,4.75,.07,accent);
  const strokes = ['bc','abdeg','abcdg','bcfg','acdfg'][number-1];
  for (const [i,letter] of Array.from('abcdefg').entries()) {
    if (!strokes.includes(letter)) continue;
    const y=[1.55,.78,-.78,-1.55,-.78,.78,0][i];
    const x=[0,-.88,-.88,0,.88,.88,0][i];
    box(22.15+x,9.89+y,-19.875,x ? .34 : 1.98,x ? 1.53 : .34,.06,0xfff6de);
  }
  // Enamel chevrons and a light shade over the main entry.
  for(let i=-1; i<=1; i++) {
    const bar=new THREE.BoxGeometry(.42,1.03,.09);
    part(bar.rotateZ(.42).translate(-22.15+i*.93,9.9,-19.88),accent);
  }
}

export function createAirbaseArt(world: World, low: boolean, night: boolean) {
  const palette = colors[world.def.id];
  if (!palette || !world.airfields.length) return;
  const bays = new Map<Building,number>();
  const lights: GlowSpec[] = [];
  for (const b of world.buildings) {
    if (b.type !== 'hangar' || b.w !== 50 || b.h !== 16 || b.d !== 40) continue;
    for (const f of world.airfields) {
      const c = Math.cos(f.heading), s = Math.sin(f.heading);
      const x = b.x - f.x, z = b.z - f.z;
      const along = x*s + z*c, number = Math.round(along/70) + 3;
      if (Math.abs(x*c - z*s - 245) > .1 || Math.abs(along) > 141) continue;
      bays.set(b,number);
      if (night) {
        for (const offset of [-14,14]) {
          lights.push({x:b.x-20*c+offset*s, z:b.z+20*s+offset*c, y:b.y+11.74,
                       color:warm, size:3.8, intensity:.84});
        }
      }
      break;
    }
  }
  // D9 only indexes the standard shells. A resized desert shell must
  // still use the same civilian cladding, with its own original transform.
  const desert = world.def.id === 'desert';
  if (!bays.size && !(desert && world.buildings.some(b => b.type === 'hangar'))) return;
  const concrete = pavement(low,night);
  const walls = {
    d9Panel: new THREE.MeshStandardMaterial({vertexColors:true,roughness:.73,metalness:.12}),
    d9Glass: new THREE.MeshStandardMaterial({vertexColors:true,roughness:.27,metalness:.34,
        emissive:night?0x876139:0x000000,emissiveIntensity:.54}),
    d9Lamp: new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false}),
  };
  return {
    concrete, walls, lights,
    apron: (field:Airfield) => pave(world,field,concrete,low),
    hangar(b: Building, add: AddBuilding) {
      const number = bays.get(b);
      if (number !== undefined) {
        civilHangar(b,add,number,palette,low);
        return true;
      }
      if (!desert || b.type !== 'hangar') return false;
      civilHangar(b,(owner,key,g,tint,jitter) => {
        g.scale(b.w/50,b.h/16,b.d/40);
        add(owner,key,g,tint,jitter);
      },1,palette,low);
      return true;
    },
  };
}
