import * as T from 'three';
import { clamp, Noise2D, RNG, smoothstep } from '../../shared/noise';
import { CELL, GRID, HALF, Surf, type World } from '../../shared/world';
import {fjordExposure} from './fjordBanks';

const width = GRID + 1;
export const alpineUV = (x:number,z:number) => [((x+HALF)/CELL+.5)/width,((z+HALF)/CELL+.5)/width];
export const naturalAlpine = (s:Surf) =>
  s===Surf.Rock || s===Surf.Snow || s===Surf.Dirt || s===Surf.Forest || s===Surf.Grass;

// A visual mask only; the same road, heightfield and surface are still used
// by collision and vehicles. R: exposed rock, G: powder, B: damp rock/scree,
// A: where the treatment is allowed. One small texture, no geometry pass.
export function alpineLayer(w:World,normal:Float32Array){
  const creek=new Noise2D(w.def.seed+237), wind=new Noise2D(w.def.seed+1831), h=w.heights;
  const data=new Uint8Array(width*width*4);
  const at=(x:number,z:number)=>h[clamp(x,0,GRID)+width*clamp(z,0,GRID)];
  for(let z=0;z<=GRID;z++)for(let x=0;x<=GRID;x++){
    const i=x+z*width,s=w.surf[i],y=h[i];
    if(!naturalAlpine(s))continue;
    const edge=Math.min(x,z,GRID-x,GRID-z)*CELL;
    const X=x*CELL-HALF,Z=z*CELL-HALF;
    const nx=normal[3*i],ny=normal[3*i+1],nz=normal[3*i+2];
    const slope=Math.sqrt(Math.max(0,1-ny*ny));
    const fjord=fjordExposure(X,Z,y,slope);
    const strength=smoothstep(16,460,edge)*Math.max(smoothstep(15,85,y),fjord*.92);
    if(strength<=0)continue;
    const exposure=.57*nx-.82*nz;
    // Convex rock stands proud while drifted snow follows the protected
    // gullies. The exposure axis is map-space fixed, not camera dependent.
    const concave=(at(x-5,z)+at(x+5,z)+at(x,z-5)+at(x,z+5)+
      .6*(at(x-4,z-4)+at(x+4,z-4)+at(x-4,z+4)+at(x+4,z+4)))/6.4-y;
    const gully=clamp(concave/125,-1,1);
    const broad=wind.fbm(X*.0039,Z*.0039,3);
    const streak=creek.noise((X+Z*.39)*.013,(Z-X*.20)*.005);
    const wet=clamp(.39+.43*gully+.29*streak-.23*exposure,0,1);
    const varied=.09*broad+.06*streak;
    const grade=smoothstep(.17,.72,slope+varied);
    const high=smoothstep(420,855,y);
    const shelter=.64*gully+.36*Math.max(0,gully);
    const rawSnow=y-(893+149*exposure-162*shelter+45*broad+16*streak);
    const hold=1-smoothstep(.59,.995,slope-.26*Math.max(0,gully));
    const powder=smoothstep(-52,74,rawSnow)*hold*smoothstep(550,670,y);
    const rock=clamp(grade*(.68+.32*high)+high*.43+
       (s===Surf.Rock?.11:0)+(1-grade)*.11*wet,0,1);
    const j=i*4;
    data[j]=Math.round(255*Math.min(1,Math.max(rock,.86*fjord+.44*Math.sqrt(fjord))));
    data[j+1]=Math.round(255*powder);
    data[j+2]=Math.round(255*wet);
    data[j+3]=Math.round(255*strength);
  }
  const t=new T.DataTexture(data,width,width,T.RGBAFormat,T.UnsignedByteType);
  t.name='Alpine | snow drift and exposed strata';
  t.minFilter=T.LinearMipmapLinearFilter;
  t.magFilter=T.LinearFilter;
  t.generateMipmaps=true;t.needsUpdate=true;
  return t;
}

export const alpineHeight = `
varying float vAlpineY;
`;
export const alpinePaint = `
#ifdef USE_MAP
  // Geology is mapped in 3D, aligned to the rock rather than projected as
  // a 2D checkerboard. The same material shades every LOD and its skirts.
  vec2 alpXZ = vMapUv * 22.0;
  vec2 alpUV = ((alpXZ + ${HALF}.0) / ${CELL}.0 + .5) / ${width}.0;
  vec2 alpDx = dFdx(alpUV), alpDy = dFdy(alpUV);
  float shear = (1.-abs(fract(alpXZ.x*.0031+alpXZ.y*.0028)*2.-1.))*2.-1.;
  float flex = (1.-abs(fract(alpXZ.y*.0050-vAlpineY*.0034)*2.-1.))*2.-1.;
  shear *= .6 + .4*(1.-shear*shear);
  flex *= .6 + .4*(1.-flex*flex);
  float phase = vAlpineY*.071 + alpXZ.x*.016 + alpXZ.y*.028 + .86*shear + .63*flex;
  float phaseDx = fwidth(phase), solidPhase = phase + (dBroad-.54)*.76;
  float slideA=abs(fract((alpXZ.x+alpXZ.y*.52)*.00078+vAlpineY*.0011)*2.-1.);
  float slideB=abs(fract((alpXZ.y-alpXZ.x*.71)*.00085-vAlpineY*.00082)*2.-1.);
  float fault = (1.-2.*slideA)*(1.-2.*slideB);
  float face = .29 + .64*smoothstep(-.62,.55,fault+1.27*(dBroad-.58));
  float fold = alpXZ.x*.037 - alpXZ.y*.051 + vAlpineY*.016 + .98*flex + .45*shear;
  float foldDx = fwidth(fold);
  float alpRough = 1.;
  if (max(abs(alpUV.x-.5),abs(alpUV.y-.5))<.5) {
    vec4 alpine = textureGrad(uAlpineGround,alpUV,alpDx,alpDy);
    if (alpine.a > .001) {
      float dry = 1.0-alpine.b;
      float patchEdge = (dMid-.57)*.13+(dBroad-.57)*.24;
      float exposed = smoothstep(.23,.93,alpine.r+patchEdge);
      // Noise can break up the fringe but never creates low-altitude snow.
      float frost = smoothstep(.09,.82,alpine.g+patchEdge*alpine.g);
      float crisp = 1.-smoothstep(.028,.46,phaseDx);
      // Tilt and pinch each deposit; projected regular stripes look like
      // corrugated paper at grazing angles. Rock is grey where detached
      // fragments dominate, with only short veins illuminated by the sun.
      float dropout = smoothstep(.27,.82,abs(fract(solidPhase*.17+fold*.14)*2.-1.));
      float seam = abs(fract(solidPhase+.19*flex)- .5);
      float cleft = (1.-smoothstep(.028,.10+phaseDx,seam))*crisp*dropout*face;
      float band = smoothstep(.07,.51,fract(solidPhase*.42 + .4*shear));
      float joint = 1.-smoothstep(.029,.108+foldDx,abs(fract(fold)-.5));
      joint *= (.28+.65*dropout) * (1.-smoothstep(.045,.29,foldDx));
      float bumps = .88+(dMid-.57)*.37 + (dFine-.57)*nearK*.37;
      float ridges = bumps+(.17*(band-.4)*face-.24*cleft)*crisp-.16*joint;
      vec3 darkSlate = vec3(.073,.102,.127);
      vec3 tanSlate = vec3(.174,.155,.124);
      float colourShift = clamp(.12+.72*dry+.36*fault+.18*(dBroad-.57),0.,1.);
      vec3 rock = mix(darkSlate,tanSlate,colourShift)*ridges;
      // Dark damp pockets show below bright faces; a little lichen is
      // visible at road level, never a neon outline or a moving glint.
      float lichen = smoothstep(.59,.73,dFine*.38+dMid*.23+dBroad*.39) * (1.-frost);
      rock = mix(rock,vec3(.235,.252,.13),lichen*nearK*.35);
      float compressed = .30+.35*alpine.b+.17*cleft;
      vec3 winter = mix(vec3(.675,.746,.809),vec3(.922,.944,.948),1.-compressed);
      winter *= .965+.06*dBroad+.055*(dFine-.61)*nearK-.10*cleft;
      vec3 grass = diffuseColor.rgb;
      vec3 ground = mix(grass,rock*diffuse*mix(.67,.94,dTex),exposed);
      ground = mix(ground,winter*diffuse*.67,frost);
      diffuseColor.rgb = mix(grass,ground,alpine.a);
      alpRough = mix(1.,mix(1.,.78,frost),alpine.a);
    }
  }
#endif`;

// Shared, seamless 256px rock aggregate. Render one mipmapped sample,
// rather than hashing candidates at every visible pixel on a low-end phone.
let gravelTile:T.DataTexture|undefined;
export function alpineGravel(){
  if(gravelTile) return gravelTile;
  const n=256, p=new Uint8Array(n*n), r=new RNG(12011);
  for(let i=0;i<p.length;i++)p[i]=Math.round(r.range(117,149));
  const stones=Array.from({length:720},()=>({
    x:r.range(0,n),z:r.range(0,n),a:r.range(0,Math.PI*2),rad:1.5+6.9*r.next()**2.6,
    shape:r.range(.64,1.20),tone:r.range(146,201),chip:r.range(.78,1.12),
  }));
  for(const st of stones){
    const C=Math.cos(st.a),S=Math.sin(st.a),size=Math.ceil(st.rad*1.87)+2;
    const x0=Math.floor(st.x),z0=Math.floor(st.z);
    for(let y=z0-size;y<=z0+size;y++) for(let x=x0-size;x<=x0+size;x++){
      const u=x+.5-st.x,v=y+.5-st.z;
      const a=u*C-v*S,b=(u*S+v*C)*st.shape;
      const d=Math.max(Math.sqrt(a*a+b*b),Math.abs(a*.75+b*.63)*st.chip);
      const sh=Math.max(Math.sqrt((a-.42)**2+(b-1.11)**2),Math.abs(a*.74+b*.64)*st.chip);
      const i=(x&(n-1))+(y&(n-1))*n;
      const shade=(1-smoothstep(st.rad-.65,st.rad+1.65,sh))*.37;
      const face=1-smoothstep(st.rad-.70,st.rad+.75,d);
      const cap=st.tone+18*(-a/st.rad)+8*(-b/st.rad)+5*(r.next()-.5);
      const dark=p[i]*(1-shade);
      p[i]=clamp(Math.round(dark+(cap-dark)*face),0,255);
    }
  }
  const tex=new T.DataTexture(p,n,n,T.RedFormat,T.UnsignedByteType);
  tex.name='Alpine | road aggregate';
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.minFilter=T.LinearMipmapLinearFilter; tex.magFilter=T.LinearFilter;
  tex.generateMipmaps=true;tex.anisotropy=8;tex.needsUpdate=true;
  return gravelTile=tex;
}

export const gravelCoords = 'varying vec2 vPassGravel;\n';
export const gravelUniform = 'uniform sampler2D uPassGravel;\n';
export const gravelPaint = `
  vec2 gravelXZ = vec2(.84*vPassGravel.x+.54*vPassGravel.y,
                      -.54*vPassGravel.x+.84*vPassGravel.y);
  vec2 uv=gravelXZ * .48;
  vec2 gx=dFdx(uv), gz=dFdy(uv);
  float gravelSpan=max(abs(gx.x)+abs(gz.x),abs(gx.y)+abs(gz.y));
  float pebbleFade=1.-smoothstep(.022,.15,gravelSpan);
  if(pebbleFade>.001) {
    float grit=textureGrad(uPassGravel,uv,gx,gz).r;
    diffuseColor.rgb*=mix(1.,.53+.87*grit,pebbleFade);
  }
`;


// Low keeps the coverage mask and slate colours, but drops folded veins
// and the sub-metre texture tap. Broad variation still reads from a plane.
export const alpinePaintLow = `
#ifdef USE_MAP
  vec2 alpUV = ((vMapUv * 22.0 + ${HALF}.0) / ${CELL}.0 + .5) / ${width}.0;
  vec2 alpDx = dFdx(alpUV), alpDy = dFdy(alpUV);
  if (max(abs(alpUV.x-.5),abs(alpUV.y-.5))<.5) {
    vec4 alp = textureGrad(uAlpineGround,alpUV,alpDx,alpDy);
    if (alp.a > .001) {
      float rock = smoothstep(.25,.93,alp.r);
      float snow = smoothstep(.09,.82,alp.g+(dBroad-.56)*alp.g*.18);
      float tint = clamp(.88-.84*alp.b+(dBroad-.56)*.39,0.,1.);
      vec3 shale = mix(vec3(.067,.095,.121),vec3(.163,.154,.132),tint);
      shale *= mix(.81,1.17,dMid);
      vec3 slush = mix(vec3(.68,.748,.815),vec3(.91,.94,.953),dBroad);
      vec3 paint = mix(mix(diffuseColor.rgb,shale*diffuse,rock),.67*slush*diffuse,snow);
      diffuseColor.rgb = mix(diffuseColor.rgb,paint,alp.a);
    }
  }
#endif`;
