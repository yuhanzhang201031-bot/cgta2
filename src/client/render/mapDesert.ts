// D4 • Desert Frontier. All coordinates refer to the original M17 surface.
// No replacement terrain mesh, displacement, world writes or collision objects.
import * as T from 'three';
import { RNG } from '../../shared/noise';
import { Surf, WORLD_SIZE } from '../../shared/world';
import type { Terrain } from './terrain';
import { saplings, sprigAtlas } from './grove';

const coordinates = /* glsl */ `
varying vec3 d4Point;
varying vec3 d4Normal;
`;

const header = /* glsl */ `
uniform sampler2D d4Drift;
uniform sampler2D d4Sand;
uniform sampler2D d4Stone;
uniform sampler2D d4Silt;
uniform float d4Span;

vec3 d4Paint(vec3 base) {
  vec2 p = d4Point.xz;
  float y = d4Point.y;
  float dist = length(vViewPosition);
  float slope = length(d4Normal.xz);
  // Neutral M17 pavement, town lots and concrete retain their own surface.
  float warmth = (vColor.r - vColor.b) / max(.025, vColor.r);
  float land = smoothstep(.35, .56, warmth) * smoothstep(-1., .65, y);
  float rim = smoothstep(.48, .525, max(abs(p.x), abs(p.y))/d4Span);

  // R: asymmetric dune faces, G: anabranches in the dry washes,
  // B: vegetation on the banks of the existing eastern pools.
  vec2 sweep = mat2(.94, -.342, .342, .94) * p;
  float grain = texture2D(d4Sand, sweep / vec2(5.5, 6.8)).r - .502;
  float swell = texture2D(d4Sand, sweep / vec2(89., 178.) + .29).r - .502;
  vec2 bend = vec2(swell, grain) * vec2(11., 2.);
  vec3 mask = texture2D(d4Drift, (p + bend) / d4Span + .5).rgb;
  mask = mix(mask, vec3(.6, 0., 0.), rim);
  float light = smoothstep(.16, .95, mask.r + .27*swell);
  float wash = smoothstep(.10, .85, mask.g + .25*swell);
  float nearDetail = 1. - smoothstep(28., 210., dist);

  // The sand atlas is signed around mid-grey. Stretch its slow luminance
  // variation in the wind direction and temper the repeated small faces.
  float aerial = smoothstep(360.,2250.,dist);
  vec2 basinUV = mat2(.82,.57,-.57,.82)*p/vec2(2150.,3780.);
  float basin = texture2D(d4Sand,basinUV+vec2(.18,.54)+.035*swell).r - .502;
  float dune = texture2D(d4Drift,(p*.46+vec2(-820.,710.))/d4Span+.5).r;
  float regional = clamp(.55 + 1.2*basin + .78*(dune-.59),.21,.86);
  light = mix(light,regional,aerial*.72);
  vec3 sand = mix(vec3(.235,.088,.044), vec3(.697,.441,.184), light);
  // Wind ripples fade with pixel footprint before they can alias.
#ifndef D4_LOW
  float trace = sweep.x + 1.06*sin(.46*sweep.y + .11*sweep.x) + .13*sin(1.3*sweep.y + .23*sweep.x) + .085*swell;
  float ripple = sin(13.*trace + 1.3*sin(4.*trace + .46*sweep.y));
  float resolved = 1. - smoothstep(.045, .26, fwidth(trace));
  sand *= 1. + ripple*.155*resolved*nearDetail;
  float scatter = texture2D(d4Sand, mat2(.029,.037,-.037,.029)*p + .42).r - .502;
  sand *= 1. + scatter*.55;
#endif
  sand *= 1. + grain*(.91 + .53*nearDetail) + .44*swell;
  float flakes = texture2D(d4Silt, p/3.65 + .018*bend).r - .502;
  vec3 clay = mix(vec3(.323,.169,.084), vec3(.557,.345,.185), smoothstep(.46,.88,mask.g));
  clay *= 1. + flakes*1.86 + .72*swell;
  // Follow the existing wash mask. Broken bars of pale silt flank a
  // darker, braided thread and dissolve into the original bank colours.
  float alluvium = mask.g + .36*swell + .13*grain;
  float bedEdge = smoothstep(.055,.34,alluvium);
  float thread = smoothstep(.45,.68,alluvium) * (1.-smoothstep(.76,.99,alluvium));
  float bar = smoothstep(.64,.96,alluvium + .11*sin(.036*p.y + .085*p.x + 6.*swell));
  vec3 shale = vec3(.256,.127,.064) * (1.+flakes*1.55+.65*swell);
  clay = mix(clay,shale,thread*.84);
  clay = mix(clay,vec3(.605,.406,.225)*(1.+1.13*flakes),bar*.62);
  vec3 surface = mix(sand, clay, max(wash,bedEdge*.73));

  // Gently tilted beds wrap across the actual plateau walls. Use the vertical
  // projection on steep faces, independent of the terrain mesh UVs.
  float bed = y + dot(p, vec2(.012, -.006)) + 1.35*sin(dot(p,vec2(.025,.011))) + 1.15*swell;
  vec2 stoneUV = p/11.;
  float stone = texture2D(d4Stone, stoneUV).r - .502;
#ifndef D4_LOW
  vec2 weights = d4Normal.xz*d4Normal.xz;
  vec2 side = vec2(texture2D(d4Stone, d4Point.zy/vec2(15.,7.)).r,
                   texture2D(d4Stone, d4Point.xy/vec2(15.,7.)).r) - .502;
  stone = mix(stone, dot(weights,side) / max(.001,weights.x+weights.y), smoothstep(.25,.68,slope));
#endif
  float scarp = texture2D(d4Stone, vec2(p.x + .63*p.y, y + .14*p.y)/vec2(160., 71.)).r - .502;
  bed += 1.65*scarp + 2.8*sin(.047*bed + .008*p.y);
  float thick = sin(.21*bed + 1.43*sin(.079*bed) + .41*sin(.46*bed));
  float seam = smoothstep(.56,.99, sin(.49*bed + 1.8*thick + .6*swell));
  float broad = clamp(.54 + .25*thick - .26*seam + .54*scarp,0.,1.);
  float fine = sin(bed*1.58 + 1.6*sin(.37*bed));
  float readable = 1. - smoothstep(.6, 2.4, fwidth(bed));
  vec3 rock = mix(vec3(.176,.066,.036), vec3(.424,.223,.112), broad);
  rock *= 1. + .097*fine*readable + stone*1.63 + .63*swell + .85*scarp;
  float cliff = smoothstep(.13,.41,slope + swell*.14 + stone*.05);
  float cap = smoothstep(75.,124., y + 25.*swell);
  surface = mix(surface, rock, max(cliff, cap*(.39+.27*broad)));

  float wet = smoothstep(.15,.8,mask.b + .34*swell + .2*grain);
  vec3 reed = mix(vec3(.193,.173,.052),vec3(.037,.102,.034),smoothstep(.34,.86,mask.b + .6*swell));
  reed *= .91 + 1.4*grain + .86*flakes + .97*swell;
  float margin = smoothstep(.08,.56,mask.b+.37*swell) * (1.-wet);
  surface = mix(surface,vec3(.338,.288,.094)*(1.+swell),margin*.8);
  reed = mix(reed,vec3(.045,.148,.078)*(1.+.73*grain),
             smoothstep(.58,.96,mask.b)*(1.-smoothstep(1.2,5.2,y)));
  surface = mix(surface,reed,wet*(1.-smoothstep(.48,.75,slope)));
  surface *= mix(.64,1.,smoothstep(.25,3.5,y));
  return mix(base, max(surface,vec3(.012)), land);
}
`;

function coat(terrain: Terrain, low: boolean) {
  const material = terrain.material;
  const sources = low ? [
    new URL('./d4/drift-512.webp',import.meta.url).href,
    new URL('./d4/sand-512.webp',import.meta.url).href,
    new URL('./d4/stone-512.webp',import.meta.url).href,
    new URL('./d4/silt-512.webp',import.meta.url).href,
  ] : [
    new URL('./d4/drift-1024.webp',import.meta.url).href,
    new URL('./d4/sand-1024.webp',import.meta.url).href,
    new URL('./d4/stone-1024.webp',import.meta.url).href,
    new URL('./d4/silt-1024.webp',import.meta.url).href,
  ];
  const loader = new T.TextureLoader();
  let disposed = false;
  const textures: T.Texture[] = [];
  material.addEventListener('dispose', () => {
    disposed = true;
    textures.forEach(texture => texture.dispose());
    textures.length = 0;
  });
  const loaded = sources.map(async (url, i) => {
    const texture = await loader.loadAsync(url);
    if (disposed) { texture.dispose(); return; }
    textures.push(texture);
    texture.flipY = false;
    if (i > 0) {
      texture.wrapS = texture.wrapT = T.RepeatWrapping;
      texture.anisotropy = low ? 2 : 8;
    }
    return texture;
  });
  material.userData.desertReady = Promise.all(loaded).then(([drift,sand,stone,silt]) => {
    if (disposed) return;
    const compile = material.onBeforeCompile;
    const key = material.customProgramCacheKey.bind(material);
    material.customProgramCacheKey = () => key() + (low ? '-d4-b3-512' : '-d4-b3-1024');
    material.onBeforeCompile = (shader, renderer) => {
      // Leave the roughness token for the existing airfield verge, D1 and fog.
      shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>',
        'diffuseColor.rgb = d4Paint(diffuseColor.rgb);\n#include <roughnessmap_fragment>');
      compile.call(material,shader,renderer);
      Object.assign(shader.uniforms, {
        d4Drift:{value:drift}, d4Sand:{value:sand}, d4Stone:{value:stone},
        d4Silt:{value:silt}, d4Span:{value:WORLD_SIZE},
      });
      shader.vertexShader = coordinates + shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nd4Point = position; d4Normal = normal;');
      shader.fragmentShader = coordinates + (low ? '#define D4_LOW\n' : '') +
        shader.fragmentShader.replace('#include <map_pars_fragment>', '#include <map_pars_fragment>\n' + header);
    };
    material.needsUpdate = true;
  }).catch(error => {
    if (!disposed) console.warn('Desert surface unavailable, keeping M17 ground.', error);
  });
}

// The opaque bark quadrant of the existing atlas gives each blade its
// own natural variation. One additional instanced draw with the same LOD anchors.
function reedClump(low:boolean) {
  const positions:number[]=[], colors:number[]=[], uv:number[]=[];
  for (let i=0; i<(low?12:25); i++) {
    const a=2.39996*i, x=Math.cos(a), z=Math.sin(a);
    const spread=.31+.93*(i%5)/4, top=.92+1.27*(1.3-spread)+.21*Math.sin(i*37);
    const width=low?.14:.094;
    positions.push(x*.32-z*width,-.24,z*.32+x*width, x*.32+z*width,-.24,z*.32-x*width,
                   x*spread,top,z*spread);
    colors.push(.184,.156,.041, .093,.15,.051, .64,.59,.215);
    uv.push(.68,.16,.72,.16,.71,.34);
  }
  const g=new T.BufferGeometry();
  g.name='reed clusters';
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.computeVertexNormals();
  return g;
}

// Reuse the client's existing palm and shrub models. The visual instances
// live only in Terrain.group, never in World.trees.
function oasis(terrain: Terrain, low: boolean) {
  const { w, group } = terrain;
  const random = new RNG(w.def.seed + 407);
  const plants: { x:number; z:number; size:number; turn:number; kind:number }[] = [];
  for (const center of [1380,1500,1650,1740,1910,2000,2180,2280,2410,2540,2590]) {
    for (const bank of [-1,1]) {
      const z0 = center + random.range(-32,32);
      for (let j=0; j<105; j++) {
        const z = z0 + random.range(-75,75);
        const x = 1900 + 200*Math.sin(.0016*z + 2) + bank*random.range(12,97);
        const y = w.heightAt(x,z);
        if (y < .85 || y > 8.5 || w.heightAt(x-bank*36,z) > 3.2) continue;
        const ground = w.surfAt(x,z);
        if (ground !== Surf.Sand && ground !== Surf.Dirt && ground !== Surf.Rock) continue;
        if (Math.abs(w.heightAt(x+2,z)-w.heightAt(x-2,z)) > 2.27) continue;
        if (plants.some(p => (p.x-x)**2+(p.z-z)**2 < 24)) continue;
        plants.push({ x,z,size:random.range(.73,1.38),turn:random.range(0,Math.PI*2),kind:random.chance(.54)?3:0 });
      }
    }
  }
  // A thin band of reed clusters only on the wet side of existing
  // banks. Add these after the palms so their seed sequence is unchanged.
  for (const plant of plants.slice()) {
    if (plant.kind!==3 || w.heightAt(plant.x,plant.z)>5.5) continue;
    const center=1900+200*Math.sin(.0016*plant.z+2);
    const bank=Math.sign(plant.x-center);
    for (let j=0; j<4; j++) {
      const x=plant.x-bank*random.range(1,12), z=plant.z+random.range(-5,5);
      const h=w.heightAt(x,z), surface=w.surfAt(x,z);
      if (h<.22 || h>3.15 || (surface!==Surf.Sand && surface!==Surf.Dirt)) continue;
      if (w.heightAt(x-bank*8,z)>1.6 || w.normalAt(x,z)[1]<.9) continue;
      plants.push({x,z,size:random.range(.65,1.18),turn:random.range(0,6.28),kind:6});
    }
  }
  if (!plants.length) return;
  const atlas = sprigAtlas();
  if (low) {
    const small = document.createElement('canvas');
    small.width = small.height = 512;
    small.getContext('2d')!.drawImage(atlas.image,0,0,512,512);
    atlas.image = small;
    atlas.needsUpdate = true;
  }
  const foliage = new T.MeshStandardMaterial({
    vertexColors:true, side:T.DoubleSide, alphaTest:.31, map:atlas, roughness:.94,
  });
  const shapes = saplings(low ? 'far' : 'mid', 0x697436);
  shapes.push(reedClump(low));
  const batches: T.InstancedMesh[] = [];
  type Anchor = { batch:T.InstancedMesh; index:number; x:number; z:number };
  const tiles = new Map<number,{ level:number; anchors:Anchor[] }>();
  const side = Math.sqrt(terrain.chunks.length);
  const tileAt = (v:number) => Math.floor((v/WORLD_SIZE+.5)*side);
  const pose = new T.Object3D();
  for (const [kind,geometry] of shapes.entries()) {
    if (kind !== 0 && kind !== 3 && kind !== 6) { geometry.dispose(); continue; }
    const members = plants.filter((p,i) => (!low || i%2 === 0) && p.kind===kind);
    if (!members.length) { geometry.dispose(); continue; }
    const batch = new T.InstancedMesh(geometry,foliage,members.length);
    batch.name = 'D4 oasis / ' + geometry.name;
    batch.receiveShadow = true;
    batch.castShadow = !low;
    members.forEach(({x,z,size,turn},index) => {
      const height = w.heightAt(x,z);
      pose.position.set(x,height-.16,z);
      pose.rotation.y = turn;
      pose.scale.setScalar(size);
      pose.updateMatrix();
      batch.setMatrixAt(index,pose.matrix);
      batch.setColorAt(index,new T.Color().setScalar(.78 + size*.21));
      const id = tileAt(z)*side + tileAt(x);
      const tile = tiles.get(id) ?? { level:-1, anchors:[] as Anchor[] };
      tile.anchors.push({batch,index,x,z});
      tiles.set(id,tile);
    });
    batch.computeBoundingSphere();
    if (batch.boundingSphere) batch.boundingSphere.radius += 45;
    batches.push(batch);
    group.add(batch);
  }
  terrain.material.addEventListener('dispose', () => {
    for (const batch of batches) {
      batch.removeFromParent();
      batch.dispose();
      batch.geometry.dispose();
    }
    foliage.dispose();
    atlas.dispose();
  });
  // Coarse terrain LODs can raise the banks. Follow the visible mesh and
  // upload instance matrices only when the sampled height actually changed.
  return () => {
    let moved = false;
    for (const [id,tile] of tiles) {
      const level = terrain.chunks[id].level;
      if (level === tile.level) continue;
      tile.level = level;
      moved = true;
      for (const p of tile.anchors) {
        // Matrix4 translation Y in Three's column-major instance buffer.
        p.batch.instanceMatrix.array[p.index*16+13] = terrain.renderedHeightAt(p.x,p.z)-.16;
      }
    }
    if (moved) for (const batch of batches) batch.instanceMatrix.needsUpdate = true;
  };
}

export function dressDesert(terrain: Terrain) {
  if (terrain.w.def.id !== 'desert') return;
  const low = terrain.gfx.effects === 'low';
  coat(terrain,low);
  return oasis(terrain,low);
}
