import * as T from 'three';
import { Noise2D, clamp, smoothstep } from '../../shared/noise';
import { Surf, type World } from '../../shared/world';
import { junctionPavers } from './metroCrossings';
import { metroWalks, walkDistance } from './metroFringe';
import {parkPath,pocketParks} from '../street/pocketParks';

// This is a paint layer. Never change the surface used for tyre contact,
// building placement, vegetation, roads, replay or collision checks.
const cx = 450, cz = 100, span = 2560, pixels = 1024;
const loX = cx - span * .5, loZ = cz - span * .5, pitch = span / pixels;
export const metroLocal = (x:number, z:number) => [(x-loX)/span, (z-loZ)/span];

// Downtown was one solid grey 1,250 m radius disk, even beyond the last
// streets. Continue the same soil/grass field as the surrounding mainland.
// Keep the harbour paving, other towns, airfields and asphalt untouched.
export function metroUnderlay(land:Noise2D, s:Surf, x:number, z:number) {
  if (s!==Surf.Urban || Math.abs(x-cx)>=span/2 || Math.abs(z-cz)>=span/2) return s;
  return land.noise(x*.003,z*.003)>.1 ? Surf.Grass : Surf.Dirt;
}

// Local RG8 signed hardscape distance + influence, with mipmaps for flight.
// At 2.5 m/texel the packed layer is ~2.67 MiB including mipmaps. It shares
// the terrain's UVs, lighting and depth; no overlapping street geometry.
export function metroLayer(w:World) {
  const bytes=new Uint8Array(pixels*pixels*2);
  const pixel=(a:number)=>clamp(Math.floor(a/pitch),0,pixels-1);
  function raster(x:number,z:number,rx:number,rz:number,paint:(i:number,x:number,z:number)=>void){
    if (x+rx<=loX||x-rx>=loX+span||z+rz<=loZ||z-rz>=loZ+span) return;
    const xa=pixel(x-rx-loX), xb=pixel(x+rx-loX);
    const za=pixel(z-rz-loZ), zb=pixel(z+rz-loZ);
    for(let j=za;j<=zb;j++){
      const dz=loZ+(j+.5)*pitch-z;
      for(let k=xa;k<=xb;k++)paint((j*pixels+k)*2,loX+(k+.5)*pitch-x,dz);
    }
  }
  function ink(i:number,distance:number,weight:number) {
    if(weight<=0)return;
    bytes[i]=Math.max(bytes[i],Math.round(255*clamp(.5-distance*.1,0,1)));
    bytes[i+1]=Math.max(bytes[i+1],Math.round(255*weight));
  }
  // Rectangular aprons follow the actual towers. Taller offices get forecourts,
  // apartments smaller garden paths, with a different axis and setback per lot.
  const streets=w.roads.filter(r=>r.kind==='street'&&r.width===18&&r.pts.length>=2&&!r.deck);
  for (const b of w.buildings) {
    if ((b.type!=='apartment'&&b.type!=='skyscraper')||b.w<50) continue;
    const office=b.type==='skyscraper';
    const seed=Math.abs(Math.floor(b.x*2)^Math.floor(b.z*97)^Math.floor(b.h*83));
    const hw=b.w*.5+4+seed%4, hd=b.d*.5+(office?10:5);
    const alongX=(seed&1)===0, flip=(seed&2)?-1:1, style=seed%5;
    const offset=(seed&4)?-18:18;
    raster(b.x,b.z,80,80,(i,dx,dz)=>{
      const u=dx*b.cos-dz*b.sin,v=dx*b.sin+dz*b.cos;
      const x=Math.abs(u), z=Math.abs(v);
      const apron=Math.max(x-hw,z-hd,(x+z-hw-hd+(office?9:4))*.7071);
      const across=alongX?v:u, along=(alongX?u:v)*flip;
      const a=Math.abs(across), side=Math.abs(along);
      let paving=apron;
      // Chamfered plaza, paired paths, single side garden, angled entry or
      // offset walkway. All meet the pavement inside the real curb line.
      if (style===0) paving=Math.min(paving,Math.max(a-(office?43:26),-along,along-64));
      if (style===1) paving=Math.min(paving,Math.max(Math.abs(a-17)-(office?7:4),side-64));
      if (style===2) paving=Math.min(paving,Math.max(a-6,side-64),Math.max(side-6,a-64));
      if (style===3) paving=Math.min(paving,Math.max(Math.abs(across-.42*along)-6,side-64));
      if (style===4) paving=Math.min(paving,Math.max(Math.abs(across-offset)-6,side-64));
      if (office) {
        // Open forecourt flanked by planted pockets rather than a second
        // road or raised collision surface.
        const plaza=Math.max(a-57,-along,along-62);
        const bed=Math.max(Math.abs(a-35)-13,Math.abs(along-53)-6);
        paving=Math.min(paving,Math.max(plaza,-bed));
      }
      const influence=1-smoothstep(58,77,Math.max(x,z));
      ink(i,paving,influence);
    });
  }
  // Unoccupied blocks enclosed by four real streets become pocket parks.
  // Never add paths on an unserved parcel or on the outer fields.
  for(const {x,z,style} of pocketParks(w)){
    raster(x,z,75,75,(i,u,v)=>{
      const edge=Math.max(Math.abs(u),Math.abs(v));
      ink(i,parkPath(u,v,style),1-smoothstep(65,75,edge));
    });
  }
  // The 30 downtown streets are straight, clipped to different lengths.
  // End each sidewalk at its actual endpoint, not at the edge of a circle.
  for (const r of streets) {
    const [a,b]=r.pts[0],[x,z]=r.pts[r.pts.length-1], half=r.width*.5;
    const rx=Math.abs(x-a)*.5,rz=Math.abs(z-b)*.5;
    raster((a+x)*.5,(b+z)*.5,rx+32,rz+32,(i,u,v)=>{
      const dx=Math.max(0,Math.abs(u)-rx),dz=Math.max(0,Math.abs(v)-rz);
      const edge=Math.sqrt(dx*dx+dz*dz)-half;
      ink(i,edge-5.5,1-smoothstep(10,23,edge));
    });
  }
  // Continue selected curb ends into the green belt on this same paint
  // layer. The maximum reach fits within the existing 1280 m half extent.
  for (const walk of metroWalks(w)) {
    const reach = walk.length + walk.end + 11;
    raster(walk.x, walk.z, reach, reach, (i, u, v) => {
      const d = walkDistance(walk, walk.x + u, walk.z + v);
      ink(i, d, .78 * (1 - smoothstep(2, 10, d)));
    });
  }
  // Mask actual road beds, including expressways added after the lots.
  // Their separate painted asphalt and intersection markings remain intact.
  for (const r of w.roads) {
    if(r.deck)continue;
    const stride=streets.includes(r)?r.pts.length-1:1;
    for(let j=stride;j<r.pts.length;j+=stride){
      const [a,b]=r.pts[j-stride],[x,z]=r.pts[j],dx=x-a,dz=z-b;
      const l2=dx*dx+dz*dz,half=r.width*.5;
      if(!l2)continue;
      raster((a+x)*.5,(b+z)*.5,Math.abs(dx)*.5+half+1,Math.abs(dz)*.5+half+1,(i,u,v)=>{
        const t=clamp((u*dx+v*dz)/l2,-.5,.5);
        const m=u-t*dx,n=v-t*dz;
        bytes[i+1]=Math.round(bytes[i+1]*smoothstep(half-2,half+.5,Math.sqrt(m*m+n*n)));
      });
    }
  }
  const tex=new T.DataTexture(bytes,pixels,pixels,T.RGFormat,T.UnsignedByteType);
  tex.name='Metro | paving and gardens';
  tex.minFilter=T.LinearMipmapLinearFilter;
  tex.magFilter=T.LinearFilter;
  tex.generateMipmaps=true;
  tex.needsUpdate=true;
  return tex;
}

// The world-space paving grid fades before a tile becomes sub-pixel.
// Sample the small local mask only over the district; explicit gradients
// keep mip selection stable at the box boundary and at grazing angles.
export const metroPaint = `
#ifdef USE_MAP
  vec2 metroXZ = vMapUv * 22.0;
  vec2 metroUV = (metroXZ - vec2(${loX}.0, ${loZ}.0)) / ${span}.0;
  vec2 metroDx = dFdx(metroUV), metroDy = dFdy(metroUV);
  vec2 metroPx = (abs(metroDx) + abs(metroDy)) * ${span}.0;
  if (max(abs(metroUV.x-.5),abs(metroUV.y-.5)) < .5) {
    vec2 lot = textureGrad(uMetroGround,metroUV,metroDx,metroDy).rg;
    float footprint = max(metroPx.x,metroPx.y);
    float aa = clamp(.025 + .07 * footprint, .025, .49);
    float paved = smoothstep(.5-aa,.5+aa,lot.r);
    float trim = 1.0 - smoothstep(.028,.082+aa,abs(lot.r-.5));
    float nearTile = 1.0 - smoothstep(.07,.37,footprint);
    float wear = .80 + .23*dBroad + .08*dMid;
    vec3 lawn = mix(vec3(.075,.147,.047),vec3(.135,.213,.076),dBroad);
    vec2 grid = metroXZ - vec2(0.,100.);
    vec2 axis = abs(mod(grid + 75., 150.)-75.);
    float crossSt = min(axis.x,axis.y);
    vec2 blockID = floor(grid / 150.);
    float variety = fract(dot(blockID,vec2(.6851,.3483)) + blockID.x*blockID.y*.1377);
    variety = mix(.48,variety,smoothstep(.2,7.5,crossSt));
    lawn *= mix(vec3(.81,.85,.78), vec3(1.07,1.1,1.02), variety);
    vec3 stone = mix(vec3(.225,.249,.246),vec3(.397,.356,.302),variety)*wear;
    if (footprint < 1.8) {
      vec2 slab = vec2(1.65,1.1);
      vec2 seam = abs(fract((metroXZ + vec2(.2,.3)) / slab+.5)-.5)*slab;
      vec2 joint = 1.0 - smoothstep(vec2(.006),vec2(.019)+metroPx,seam);
      float cut = max(joint.x,joint.y);
      float fade = nearTile * (.018 / (.018 + footprint));
      stone *= 1.0 - .58*cut*fade;
      // Break up the regular sidewalk with a tactile strip and recessed
      // drain grilles. Fade fine lines first; no glitter at high angles.
      float alongSt = max(axis.x,axis.y);
      float acrossPx = axis.x < axis.y ? metroPx.x : metroPx.y;
      float alongPx = axis.x < axis.y ? metroPx.y : metroPx.x;
      float edgePx = clamp(acrossPx, .002, .3);
      float lane = 1.0-smoothstep(.15,.22+edgePx,abs(crossSt-12.15));
      float lineStrength = smoothstep(15.,16.,alongSt) * (1.-smoothstep(.14,.45,acrossPx))
                         * (1.-smoothstep(.5,1.8,alongPx));
      float cord = abs(fract(crossSt/.045)-.5);
      float rib = (1.-smoothstep(.11,.28,cord))*(1.-smoothstep(.005,.035,acrossPx));
      stone = mix(stone,vec3(.49,.32,.109)*(.92+.23*rib),lane*lineStrength);
      float gutter = 1.-smoothstep(.045,.065+edgePx,abs(crossSt-9.62));
      float grate = 1.-smoothstep(.18,.21+edgePx,abs(crossSt-9.96));
      grate *= 1.-smoothstep(.4,.43+alongPx,abs(mod(alongSt+1.,32.)-16.));
      float bars = smoothstep(.14,.29,abs(fract(alongSt/.082)-.5))*(1.-smoothstep(.02,.065,alongPx));
      stone *= 1.-max(.46*gutter,grate*(.55+.34*bars)*nearTile)*lineStrength;
    }
    ${junctionPavers}
    vec3 painted = mix(lawn,stone,paved);
    painted *= 1.0 - .34*trim*(1.0-smoothstep(.3,3.4,footprint));
    diffuseColor.rgb = mix(diffuseColor.rgb, painted * diffuse * dTex, lot.g);
  }
#endif`;
