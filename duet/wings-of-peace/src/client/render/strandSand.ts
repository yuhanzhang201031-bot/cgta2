import * as T from 'three';
import {CELL, GRID, Surf, type World} from '../../shared/world';

// Paint just the two sandy fictional coasts; city and rock/snow terrain are
// left alone. This is a static damp-sand finish, not a change to water level.
export const STRAND_DISTANCE = 128;
export const STRAND_HEIGHT = 2.85;
export const STRAND_BOTTOM = -.37;
const size = GRID + 1;

export function strandMask(w: World): T.DataTexture | undefined {
  if(w.def.id!=='pacific' && w.def.id!=='desert')return;
  const mask = new Uint8Array(size * size);
  const h = w.heights, s = w.surf;
  for(let i=0;i<h.length;i++){
    // Both ends of a low ground triangle can feed the interpolated littoral
    // sample. Tag the shallow bottom too, not the coast's roads or rocks.
    if((s[i]===Surf.Sand && h[i]<24) || (s[i]===Surf.Seabed && h[i]>-25))mask[i]=255;
  }
  const texture = new T.DataTexture(mask,size,size,T.RedFormat,T.UnsignedByteType);
  texture.name='Terrain | sand boundary';
  texture.magFilter=texture.minFilter=T.LinearFilter;
  texture.needsUpdate=true;
  return texture;
}

export const strandVertex = 'varying float strandHeight;\n';
export const strandHeader = strandVertex + 'uniform sampler2D uSandBoundary;\nfloat dampSand=0.0;\n';
export const strandPaint = /* glsl */ `
  // The old wet shade came entirely from 20 m vertices. Keep that broad
  // colour, but place the damp margin and its fine variation at the actual
  // ground height where it meets the water. Upload no new mesh attributes.
  if (strandHeight > ${STRAND_BOTTOM} && strandHeight < ${STRAND_HEIGHT} && camD < ${STRAND_DISTANCE}.0) {
    vec2 strandUV = vec2(0.5) + vMapUv * (22.0 / ${size*CELL}.0);
    float sandMask = textureLod(uSandBoundary,strandUV,0.0).r;
    float inside = step(max(abs(strandUV.x-.5),abs(strandUV.y-.5)),0.5);
    float beach = inside * smoothstep(0.26, 0.74, sandMask);
    float closeSand = 1.0 - smoothstep(52.0,${STRAND_DISTANCE}.0,camD);
    float waterline = strandHeight + (dBroad - 0.52) * 0.67 + (dMid - 0.55) * 0.48;
    float exposed = smoothstep(${STRAND_BOTTOM},0.08,strandHeight);
    dampSand = beach * closeSand * exposed * (1.0 - smoothstep(0.32,1.46,waterline));
    float tack = beach * closeSand * exposed * (1.0 - smoothstep(1.04,2.28,waterline));
    float silt=beach*closeSand*(1.0 - smoothstep(0.09,0.26,abs(waterline-1.27))) * smoothstep(0.39,0.69,dMid);
    // Saturated sand is darker and less mottled than loose dry grains.
    float compressed = mix(1.0,0.54/max(dMid,0.34),0.28*dampSand);
    diffuseColor.rgb *= mix(vec3(1.0),vec3(0.55,0.60,0.56),dampSand)
       * (1.0 - 0.10*tack + 0.105*silt) * compressed;
  }
`;

/** Phones keep the height-defined edge and original grain, rather than an
 * extra grain profile and variable specular response. Same ordered mask. */
export const strandPaintLow = /* glsl */ `
  if (strandHeight > ${STRAND_BOTTOM} && strandHeight < 2.56 && camD < 96.0) {
    vec2 strandUV = vec2(0.5) + vMapUv * (22.0 / ${size*CELL}.0);
    float inside = step(max(abs(strandUV.x-.5),abs(strandUV.y-.5)),0.5);
    float beach = inside * smoothstep(0.26,0.74,textureLod(uSandBoundary,strandUV,0.0).r);
    float line = strandHeight + (dMid-0.55)*0.48 + (dBroad-0.52)*0.67;
    float wash = (1.0-smoothstep(0.31,1.79,line))*smoothstep(${STRAND_BOTTOM},0.08,strandHeight);
    dampSand = beach * wash * (1.0-smoothstep(48.0,96.0,camD));
    diffuseColor.rgb *= mix(vec3(1.0),vec3(0.52,0.56,0.53),dampSand);
  }
`;
