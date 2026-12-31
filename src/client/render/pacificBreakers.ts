import * as THREE from 'three';

// R = fractured crust, G = clumps of varying size, B = bubble walls.
// All three passes share the same linear, mipmapped, periodic data tile.
type Uniforms = Record<string, THREE.IUniform>;

export function loadPacificPattern(loader: THREE.TextureLoader, uniforms: Uniforms, loaded: THREE.Texture[]) {
  const ready = { value: 0 };
  uniforms.b2Ready = ready;
  return new Promise<void>(resolve => {
    const url = new URL('./pacificB2.webp', import.meta.url).href;
    const texture = loader.load(url, () => {
      ready.value = 1;
      resolve();
    }, undefined, () => {
      console.warn('Pacific detail tile unavailable. Using D3 shading.');
      resolve();
    });
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.flipY = false;
    texture.name = 'Pacific vesicles';
    uniforms.b2Pattern = { value: texture };
    // Register before decode so early disposal also releases this tile.
    // Append after the D3 atlas so its original URL index stays valid.
    loaded.push(texture);
  });
}

export const pacificHeader = /* glsl */ `
uniform sampler2D b2Pattern;
uniform float b2Ready;
`;

// Keep the original blue-channel drainage and summit exclusion. Cool plates
// close over the edge first. Wide cracks stay hot after the core has crusted.
export const pacificSlope = /* glsl */ `
  if (b2Ready > 0.5 && cone > 0.0) {
    mat2 axis = mat2(0.8, -0.6, 0.6, 0.8);
    vec2 flow = axis * centre;
    vec2 warp = vec2(scoria, variation) * 0.047 + (atlas.rg - .5) * .11;
    vec3 shell = textureGrad(b2Pattern, flow / vec2(38., 61.) + warp,
      (axis * b2Dx) / vec2(38.,61.), (axis * b2Dy) / vec2(38.,61.)).rgb;
    float fissure = shell.r;
    float flakes = shell.g - 0.5;
    #ifndef D3_LOW
      vec3 shards = textureGrad(b2Pattern, spin / 14.3 + shell.gb * .026,
        b2Dx / 14.3, b2Dy / 14.3).rgb;
      fissure = max(fissure, shards.r * .68);
      flakes += (shards.g - .5) * .43;
    #endif
    float raw = dome.b + clamp(.39 * scoria + .31 * grain.b + .64 * flakes, -.43, .29);
    float cells = smoothstep(.32, .84, fissure + flakes * .32);
    float melt = smoothstep(.44, 1.04, raw) * (.23 + .68 * smoothstep(-.18, .28, flakes));
    float threads = smoothstep(.18, .75, raw + .26 * cells) * cells;
    float detail = 1. - smoothstep(390., 1260., length(vViewPosition));
    float warm = smoothstep(.06, .30, dome.b);
    float heat = max(melt, threads) + .10 * smoothstep(.19,.75,raw);
    d3Glow = mix(d3Glow, heat * cone * land * chilled * warm, detail);
    basalt *= 1.0 + warm * (.65 * flakes - .28 * cells);
    // Expose irregular fans of oxidised scree above the rooted forest.
    // Only the terrain's pigment changes. D3 relief and B1 roots stay put.
    float apron = cone * (1. - smoothstep(340., 521., y)) * land;
    vec2 slopeUv = spin / 176. + atlas.gb * .084;
    vec3 fans = textureGrad(b2Pattern, slopeUv, b2Dx / 176., b2Dy / 176.).rgb;
    float soil = 1.06 * (fans.g - .5) + .58 * flakes + .24 * grain.g;
    float cover = .46 * grove + .51 * (1. - crust) + soil - .23 * cliff;
    float moss = smoothstep(.08,.50,cover);
    vec3 cinders = mix(basalt, vec3(.124, .084, .047), .38 + soil * .27);
    vec3 ferns = mix(vec3(.085,.112,.036), vec3(.013,.049,.022), grove);
    vec3 fringe = mix(cinders, ferns, moss) * clamp(.94 + soil + grain.g * .54, .42, 1.46);
    float edgeMix = apron * (.6 + .35 * smoothstep(.06,.62,crust));
    basalt = mix(basalt, fringe, edgeMix);
    island = mix(island, fringe, edgeMix);
  }
`;

export const pacificEmission = /* glsl */ `
  vec3 b2Lava = mix(vec3(.96,.042,.002), vec3(1.84,.294,.016),
    smoothstep(.32,.97,d3Glow)*b2Ready);
  if (b2Ready < .5) b2Lava = vec3(1.37, .118, .005);
  totalEmissiveRadiance += b2Lava * d3Glow * (.37 + d3Glow);
`;

// A sparse grid only allocates a tile where a D3 rock reaches the water.
// Each page covers 48 metres with one padding texel on every side. Adjacent
// pages evaluate the same field at those texels, avoiding seams with bilinear
// filtering. R/G address the atlas and (0,0) means open water.
const pageMetres = 48;
const grid = 256;
const across = 28;
const blocks = [
  // scan centre x,z, base radii x,z, rotation, high/low sides
  [-10, -6, 8.2, 6.8, .3, 6, 5],
  [-20,  4, 6.7, 4.7, 1.1, 5, 4],
  [ 16,  4, 7.1, 4.4, .8, 6, 5],
  [ -6,-14, 4.9, 3.7, .2, 5, 0],
  [  5,  1, 3.4, 3.0, .9, 5, 0],
];

function breakerMask(reef: THREE.InstancedMesh, low: boolean) {
  const resolution = low ? 16 : 32;
  const step = pageMetres / resolution;
  const side = resolution + 2;
  const addresses = new Uint8Array(grid * grid * 2);
  const tiles = new Map<number, Uint8Array>();
  const matrix = new THREE.Matrix4(), position = new THREE.Vector3(), scale = new THREE.Vector3();
  function stamp(x: number, z: number, radius: number) {
    const reach = radius + 2.85 + step;
    const minX = Math.floor((x - reach) / pageMetres), maxX = Math.floor((x + reach) / pageMetres);
    const minZ = Math.floor((z - reach) / pageMetres), maxZ = Math.floor((z + reach) / pageMetres);
    for (let iz = minZ; iz <= maxZ; ++iz) {
      for (let ix = minX; ix <= maxX; ++ix) {
        const index = (iz + grid / 2) * grid + ix + grid / 2;
        let tile = tiles.get(index);
        if (!tile) {
          tile = new Uint8Array(side * side);
          addresses[2 * index] = 1 + tiles.size % across;
          addresses[2 * index + 1] = 1 + Math.floor(tiles.size / across);
          tiles.set(index, tile);
        }
        const u = (x - ix * pageMetres) / step + .5, v = (z - iz * pageMetres) / step + .5;
        const span = reach / step;
        for (let j = Math.max(0, Math.ceil(v - span)); j <= Math.min(side - 1, v + span); ++j) {
          for (let i = Math.max(0, Math.ceil(u - span)); i <= Math.min(side - 1, u + span); ++i) {
            const distance = Math.hypot(i - u, j - v) * step;
            const foam = 1 - THREE.MathUtils.smoothstep(distance, radius * .73, radius + 2.85);
            const k = j * side + i;
            tile[k] = Math.max(tile[k], Math.round(foam * 255));
          }
        }
      }
    }
  }
  for (let i = 0; i < reef.count; ++i) {
    reef.getMatrixAt(i, matrix);
    scale.setFromMatrixScale(matrix);
    for (const [x,z,rx,rz,,highSides,lowSides] of blocks) {
      if (!(low ? lowSides : highSides)) continue;
      position.set(x,0,z).applyMatrix4(matrix);
      stamp(position.x, position.z, .32 * (rx * scale.x + rz * scale.z));
    }
  }
  const width = across * side;
  const height = Math.max(1, Math.ceil(tiles.size / across)) * side;
  const pixels = new Uint8Array(width * height);
  for (const [index,tile] of tiles) {
    const left = (addresses[2 * index] - 1) * side;
    const top = (addresses[2 * index + 1] - 1) * side;
    for (let j = 0; j < side; ++j) {
      pixels.set(tile.subarray(j * side, (j + 1) * side), (top + j) * width + left);
    }
  }
  const lookup = new THREE.DataTexture(addresses, grid, grid, THREE.RGFormat);
  const mask = new THREE.DataTexture(pixels, width, height, THREE.RedFormat);
  lookup.name = 'B2 tide index';
  mask.name = 'B2 surge';
  mask.minFilter = mask.magFilter = THREE.LinearFilter;
  lookup.needsUpdate = mask.needsUpdate = true;
  return { lookup, mask, side };
}

export function paintReefContact(sea: THREE.ShaderMaterial, reef: THREE.InstancedMesh, low: boolean, loaded: THREE.Texture[]) {
  if (!sea.uniforms.b2Surge) return;
  const {lookup, mask, side} = breakerMask(reef, low);
  sea.uniforms.b2Surge.value = mask;
  sea.uniforms.b2Index.value = lookup;
  sea.uniforms.b2Side.value = side;
  loaded.push(lookup,mask);
}

const shoreHeader = /* glsl */ `
uniform sampler2D b2Surge;
uniform sampler2D b2Index;
uniform float b2Side;
float b2Impact(vec2 point) {
  vec2 local = point / ${pageMetres}.0;
  ivec2 cell = ivec2(floor(local)) + ivec2(${grid / 2});
  if (any(lessThan(cell, ivec2(0))) || any(greaterThanEqual(cell, ivec2(${grid})))) return 0.;
  vec2 tile = round(texelFetch(b2Index, cell, 0).rg * 255.) - 1.;
  if (tile.x < 0.) return 0.;
  vec2 texel = tile * b2Side + 1. + fract(local) * (b2Side - 2.);
  return textureLod(b2Surge, texel / vec2(textureSize(b2Surge,0)), 0.).r;
}
`;

// Explicit gradients preserve filtering inside the existing shallow-water branch.
const breakers = /* glsl */ `
  if (b2Ready > .5 && d3Ready > .5 && dist < 1600.) {
    vec2 slip = vec2(.051,-.032) * time;
    vec3 wash = textureGrad(b2Pattern,p / 19. + slip + (fleck - .5) * .047,dx/19.,dz/19.).rgb;
    float foam = wash.b;
    #ifndef B2_LOW
      vec3 beads = textureGrad(b2Pattern, p.yx / 6.7 - slip * .56 + wash.rg * .052,
        dx.yx/6.7,dz.yx/6.7).rgb;
      foam = .64 * foam + .36 * beads.b;
    #endif
    float reach = smoothstep(.08,.82,depth) * (1. - smoothstep(1.23,3.32,depth));
    float wave = sin(6.283185 * (band - .14 + .22 * (wash.g - .5)));
    float breaker = smoothstep(.19,.94,wave) * reach;
    float edgeWash = 1. - smoothstep(.01,.72,depth + (wash.g - .5) * .52);
    float frothMask = smoothstep(.24,.66,foam + .48 * (wash.g - .5) + .12 * gust);
    float spray = (edgeWash * .74 + breaker * (.32 + .48 * beach)) * (.13 + .87 * frothMask);
    if (dist < 530.) {
      float impact = b2Impact(p + 1.05 * (wash.gb - .5));
      float splash = smoothstep(.12,.87,impact + .44 * (wash.g - .5) + .12 * wave);
      float churn = smoothstep(.25,.87,foam + .22 * wash.g + .12 * gust);
      float surge = splash * (.12 + .74 * churn) * (1. - smoothstep(192.,530.,dist));
      spray += (1. - spray) * surge * (1. - smoothstep(2.0,4.36,depth));
    }
    float fade = (1. - smoothstep(510.,1600.,dist)) * resolved;
    shore = mix(shore, shore * (.63 + .37 * frothMask) + (1. - shore) * spray, fade);
  }
`;

export function addBreakers(sea: THREE.ShaderMaterial, uniforms: Uniforms, low: boolean) {
  const toe = 'shore *= 1.0 - smoothstep(0.0, 0.4, h);';
  if (!sea.fragmentShader.includes(toe) || !sea.uniforms.d3Ready) return;
  sea.uniforms.b2Pattern = uniforms.b2Pattern;
  sea.uniforms.b2Index = {value: null};
  sea.uniforms.b2Surge = {value: null};
  sea.uniforms.b2Side = {value: 0};
  sea.uniforms.b2Ready = uniforms.b2Ready;
  sea.fragmentShader = (low ? '#define B2_LOW\n' : '') + pacificHeader +
    shoreHeader + sea.fragmentShader.replace(toe, breakers + toe);
  sea.needsUpdate = true;
}

// Reconstruct lobes around the higher parts of the D3 coast scan. Long
// triangles across the waterline used to connect distant, isolated peaks.
// Each block is open below the seabed. No new instances or extra material.
export function waveCutBasalt(verts: number[], low: boolean) {
  const positions: number[] = [], indices: number[] = [];
  for (const [cx, cz, rx, rz, turn, highSides, lowSides] of blocks) {
    const sides = low ? lowSides : highSides;
    if (!sides) continue;
    let peak = .35;
    for (let i = 0; i < verts.length; i += 3) {
      const dx = (verts[i] * .01 - cx) / rx, dz = (verts[i + 2] * .01 - cz) / rz;
      if (dx * dx + dz * dz < 1) peak = Math.max(peak, verts[i+1] * .01);
    }
    const top = positions.length / 3;
    positions.push(cx - .17 * rx, peak, cz + .12 * rz);
    for (let i = 0; i < sides; ++i) {
      const angle = turn + i * Math.PI * 2 / sides;
      const dx = Math.cos(angle) * rx, dz = Math.sin(angle) * rz;
      const edge = .47 + .15 * Math.sin(angle * 2 + turn);
      const shoulder = peak * (.46 + .35 * Math.cos(angle + turn) + .11 * Math.sin(angle * 3));
      positions.push(cx + edge * dx - .09 * rx, shoulder, cz + edge * dz);
      positions.push(cx + dx, -1.62, cz + dz);
      const a = top + 1 + 2 * i, b = top + 1 + 2 * ((i + 1) % sides);
      indices.push(top, b, a, a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function wetBasalt(uniforms: Uniforms, time: THREE.IUniform) {
  const stone = new THREE.MeshStandardMaterial({ roughness: .79, side: THREE.DoubleSide });
  stone.customProgramCacheKey = () => 'B2-wave-cut-basalt';
  stone.onBeforeCompile = shader => {
    shader.uniforms.b2Pattern = uniforms.b2Pattern;
    shader.uniforms.b2Ready = uniforms.b2Ready;
    shader.uniforms.b2Time = time;
    shader.uniforms.d3Grit = uniforms.d3Grit;
    shader.vertexShader = 'varying vec3 b2Rock;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      b2Rock = (instanceMatrix * vec4(transformed,1.)).xyz;
    `);
    shader.fragmentShader = pacificHeader + 'varying vec3 b2Rock; uniform float b2Time; uniform sampler2D d3Grit;\n' +
      shader.fragmentShader.replace('#include <roughnessmap_fragment>', `
        #include <roughnessmap_fragment>
        vec3 face = abs(normalize(cross(dFdx(b2Rock),dFdy(b2Rock))));
        vec2 b2Uv = face.y > max(face.x,face.z) ? b2Rock.xz :
            vec2(face.x > face.z ? b2Rock.z : b2Rock.x,b2Rock.y);
        vec3 stoneMap = texture2D(b2Pattern,b2Uv / 5.8).rgb;
        float grit = texture2D(d3Grit,b2Uv.yx / 2.85).b - .5;
        float edge = b2Rock.y - .074 * sin(b2Time * 1.4 + dot(b2Rock.xz,vec2(.57,.72))) + .16 * grit;
        float dry = smoothstep(.015,.49, edge + (stoneMap.g-.5) * .46);
        vec3 colour = mix(vec3(.51,.55,.57),vec3(1.03,.93,.78),dry);
        colour *= clamp(.55 + .97 * stoneMap.g + 1.26 * grit - .47 * stoneMap.r,.21,1.62);
        vec3 spray = vec3(.09,.12,.13) * (1.-smoothstep(.02,.15,abs(edge))) * smoothstep(.38,.76,stoneMap.b);
        diffuseColor.rgb = mix(diffuseColor.rgb,diffuseColor.rgb * colour + spray,b2Ready);
        roughnessFactor = mix(roughnessFactor,.38 + .49 * dry,b2Ready);
      `).replace('#include <normal_fragment_maps>', `
        #include <normal_fragment_maps>
        vec3 chips = vec3(stoneMap.g - .5, grit, stoneMap.b - .44);
        normal = normalize(normal + mat3(viewMatrix) * chips * .38 * b2Ready);
      `);
  };
  return stone;
}
