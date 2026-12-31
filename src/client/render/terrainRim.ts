/**
 * Visual extension past the fixed playable square.  Each row runs around all
 * four sides exactly once; corners and the last seam share indexed vertices.
 * The first row uses the exact positions, colours and normals from Terrain,
 * including its final +x/+z samples (World.heightAt treats those as outside).
 * This is scenery only; never feed it back to World or navigation.
 */
import * as T from 'three';
import { sculptAlpineSpine, spineCover } from './alpineSpine';
import { CELL, GRID, HALF, type World } from '../../shared/world';
import { lerp, Noise2D, smoothstep } from '../../shared/noise';

// [metres from play area, original grid stride]. Each step doubles at most.
// Keep the 20m silhouette only at the seam, then decimate in the fog.
const rings = [
  [0, 1], [42, 2], [122, 4], [258, 8], [482, 8],
  [800, 16], [1240, 16], [1820, 16], [2570, 16],
  [3550, 16], [4870, 32], [6610, 32], [8920, 32],
  [12000, 32], [16300, 32], [23000, 32], [40000 - HALF, 32],
] as const;

const perimeter = GRID * 4;
function edgeIndex(s: number) {
  s = (s + perimeter) % perimeter;
  const side = Math.floor(s / GRID), t = s % GRID, w = GRID + 1;
  if (side === 0) return t * w + GRID;
  if (side === 1) return GRID * w + (GRID - t);
  if (side === 2) return (GRID - t) * w;
  return t;
}

export function terrainRim(w: World, colors: Float32Array, normals: Float32Array) {
  const seed = new Noise2D(w.def.seed + 4242);
  const alpine = w.def.id === 'alpine', desert = w.def.id === 'desert';
  const pal = w.def.palette;
  const land = new T.Color(desert ? pal.sand : pal.grass);
  const low = new T.Color(desert ? pal.dirt : pal.forest);
  const rock = new T.Color(pal.rock), snow = new T.Color(pal.snow);
  const sand = new T.Color(pal.sand), sea = new T.Color(pal.seabed).multiplyScalar(.65);
  const pos: number[] = [], col: number[] = [], uv: number[] = [], idx: number[] = [];
  const paint = new T.Color(), tint = new T.Color();
  const alpineLand: number[] = [];
  // Beyond the join, continue the valley rather than putting a wall of
  // uniformly high hills across its northern mouth. Warped, directionally
  // stretched ridges leave alternate peaks and broader saddle shapes.
  const ridgeRelief = (x:number,z:number,d:number) => {
    const a = x*.91+z*.415, b = z*.91-x*.415;
    const warp = seed.noise(a*.00030,b*.00029);
    const trunk = seed.ridged(a*.00058+warp*.48,b*.00029,3);
    const spur = seed.ridged((x-z*.37)*.00062,(z+x*.37)*.00049,3);
    const pass = Math.abs(x-(730+630*Math.sin((z-HALF)*.00039)+
      340*seed.noise(z*.00024,9.24)));
    const valley = smoothstep(430,1900,pass);
    const north = smoothstep(HALF-600,HALF+1400,z)*(1-smoothstep(8400,12000,d));
    const crag = 380+970*trunk**2.75+330*spur**3.5+150*warp;
    return lerp(crag,lerp(150+82*warp,crag,valley),north);
  };
  let prev = 0, prevCount = 0;
  for (const [distance, stride] of rings) {
    const start = pos.length / 3, count = perimeter / stride;
    const scale = 1 + distance / HALF;
    const soften = smoothstep(0, 680, distance);
    const replace = smoothstep(0, 2700, distance);
    const edgeFade = smoothstep(0, 530, distance);
    for (let s = 0; s < perimeter; s += stride) {
      const k = edgeIndex(s);
      const x = ((k % (GRID + 1)) * CELL - HALF) * scale;
      const z = (Math.floor(k / (GRID + 1)) * CELL - HALF) * scale;
      let y = w.heights[k];
      paint.fromArray(colors, k * 3);
      if (distance) {
        // Low-pass the outgoing relief to avoid stretching a single narrow
        // ridge into a wall. Broad rolling hills replace this profile gently.
        const mean = (w.heights[edgeIndex(s - stride)] + y * 2 + w.heights[edgeIndex(s + stride)]) * .25;
        const h = lerp(y, mean, soften * .92);
        const noise = seed.fbm(x * .00047, z * .00047, 4);
        const ridge = seed.ridged(x * .00063, z * .00063, 4);
        const spurs = seed.ridged(x * .0022, z * .0022, 3) - .53;
        const inland = smoothstep(-24, 29, h);
        const hills = alpine ? 100 + 900 * ridge + 320 * noise
                    : desert ? 64 + 112 * ridge + 92 * noise
                    : 32 + 143 * ridge + 120 * noise;
        const upland = Math.max(5, .28 * h + hills);
        y = lerp(h, lerp(-76, upland, inland), replace)
          + inland * noise * (alpine ? 115 : 33) * soften * (1 - replace)
          + inland * spurs * (alpine ? 370 : 85) * edgeFade * (1 - replace);
        const range = alpine ? smoothstep(482,2380,distance)*inland : 0;
        if (range>0) y=lerp(y,ridgeRelief(x,z,distance),range);
        if(alpine)alpineLand.push(range);
        // Carry the map's own palette out to its hinterland, including dry
        // ochre mesas, the dark tree line, snowcaps and a narrow littoral.
        tint.copy(land).lerp(low, smoothstep(-.3, .36, noise) * .78)
          .lerp(rock, smoothstep(alpine ? 360 : 145, alpine ? 720 : 270, y + noise * 85));
        if (alpine) {
          // Steep faces shed snow. Estimate cross-ridge grade at this row
          // rather than painting every high vertex white.
          const rise = w.heights[edgeIndex(s + stride)] - w.heights[edgeIndex(s - stride)];
          const grade = Math.abs(rise) / (2 * CELL * stride * scale);
          const retention = 1 - smoothstep(.26, .72, grade + .33 * Math.abs(spurs));
          tint.lerp(snow, retention * smoothstep(837, 982, y + spurs * 187 + noise * 86));
        }
        tint.lerp(sand, 1 - smoothstep(-1, 12, y)).lerp(sea, 1 - smoothstep(-36, 0, y));
        tint.multiplyScalar(.91 + noise * .17);
        paint.lerp(tint, edgeFade);
      } else if(alpine)alpineLand.push(0);
      pos.push(x, y, z); uv.push(x / 22, z / 22);
      col.push(paint.r, paint.g, paint.b);
    }
    if (prevCount) {
      // Zip every fine edge to the next row, never skipping an inner vertex.
      const ratio = prevCount / count;
      for (let i = 0; i < count; i++) {
        const a = prev + i * ratio, b = prev + ((i + 1) * ratio % prevCount);
        const c = start + i, d = start + (i + 1) % count;
        if (ratio === 2) idx.push(a, a + 1, c, a + 1, d, c, a + 1, b, d);
        else idx.push(a, b, c, b, d, c);
      }
    }
    prev = start; prevCount = count;
  }
  const indices=alpine ? sculptAlpineSpine(pos,col,uv,alpineLand,idx) : idx;
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  const n = g.getAttribute('normal');
  if(alpine) {
    // Grade from the final rendered geometry, not from the map-edge
    // samples: exposed ridges are slate; sheltered tops hold powder.
    const c = g.getAttribute('color'), rockFog = rock.clone().lerp(new T.Color(0x6a8190),.30);
    const foldedRock=new T.Color(0x545760), chuteSnow=new T.Color(0xe3eaf0);
    for(let i=perimeter;i<n.count;i++){
      const a=alpineLand[i];if(a<=0)continue;
      const x=pos[i*3],y=pos[i*3+1],z=pos[i*3+2];
      if(y<40)continue;
      const drift=seed.noise(x*.00046,z*.00046)*100;
      const grade=Math.sqrt(Math.max(0,1-n.getY(i)**2));
      const lee=0.34*n.getX(i)-0.52*n.getZ(i);
      paint.setRGB(c.getX(i),c.getY(i),c.getZ(i));
      tint.copy(paint).lerp(rockFog,smoothstep(.25,.69,grade)*.78);
      const frost=smoothstep(865,1060,y+drift+138*lee)*
         (1-.90*smoothstep(.31,.74,grade));
      tint.lerp(snow,frost*.93);
      paint.lerp(tint,a);
      const [wall,powder]=spineCover(x,y,z,grade);
      if(wall||powder)paint.lerp(foldedRock,wall).lerp(chuteSnow,powder);
      c.setXYZ(i,paint.r,paint.g,paint.b);
    }
  }
  for (let s = 0; s < perimeter; s++) {
    const i = edgeIndex(s) * 3;
    n.setXYZ(s, normals[i], normals[i + 1], normals[i + 2]);
  }
  return g;
}
