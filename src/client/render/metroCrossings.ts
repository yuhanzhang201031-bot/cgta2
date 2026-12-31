import * as T from 'three';
import { segParam, type Road, type World } from '../../shared/world';

const spacing=150, baseZ=100, pad=8, cells=17;
const safeArm=24, edge=9;
export type Junction={x:number;z:number;style:number;streets:[Road,Road]};
type Straight={isX:boolean; at:number; low:number; high:number; road:Road};
/** Visual plan only. Find ready-made four-way intersections rather than
 * placing a blanket pattern across the real gameplay map. */
export function metroJunctions(w:World){
 const list:Junction[]=[];
 if(w.def.id!=='metro')return list;
 const streets:Straight[]=[];
 for(const r of w.roads){
   if(r.kind!=='street'||r.width!==edge*2||r.deck||r.pts.length<2)continue;
   const [ax,az]=r.pts[0],[bx,bz]=r.pts[r.pts.length-1];
   const isX=Math.abs(bx-ax)>Math.abs(bz-az),at=isX?az:ax;
   if(r.pts.some(p=>Math.abs(p[isX?1:0]-at)>.035))continue;
   const q=[r.pts[0][isX?0:1],r.pts[r.pts.length-1][isX?0:1]];
   streets.push({isX,at,low:Math.min(...q),high:Math.max(...q),road:r});
 }
 const real=new Set(streets.map(s=>s.road)), seen=new Set<number>();
 const obstructions=w.roads.filter(r=>!real.has(r));
 const touches=(x:number,z:number, r:Road)=>{
   for(let i=1;i<r.pts.length;i++){
     const [a,b]=r.pts[i-1],[u,v]=r.pts[i],limit=17+r.width*.5;
     if(x<Math.min(a,u)-limit||x>Math.max(a,u)+limit||z<Math.min(b,v)-limit||z>Math.max(b,v)+limit)continue;
     const q=segParam(x,z,a,b,u,v);
     const distance=q.t<0?Math.hypot(x-a,z-b):q.t>1?Math.hypot(x-u,z-v):q.d;
     if(distance<limit)return true;
   }
   return false;
 };
 for(const h of streets)for(const v of streets){
   if(!h.isX||v.isX)continue;
   const x=v.at,z=h.at;
   if(x<h.low+safeArm||x>h.high-safeArm||z<v.low+safeArm||z>v.high-safeArm)continue;
   const a=Math.round(x/spacing),b=Math.round((z-baseZ)/spacing);
   if(Math.abs(x-a*spacing)>.025||Math.abs(z-baseZ-b*spacing)>.025||Math.abs(a)>pad||Math.abs(b)>pad)continue;
   const id=a+pad+(b+pad)*cells;
   if(seen.has(id)||obstructions.some(r=>touches(x,z,r)))continue;
   // The existing fictional shuttle at (300,124) has its own separate
   // crossing equipment. Leave the approaches around it unpainted.
   if(Math.abs(z-124)<32 && Math.abs(x-300)<102)continue;
   const height=w.heightAt(x,z);
   if(height<1.4 || [[-17,0],[17,0],[0,-17],[0,17]].some(([a,b])=>Math.abs(height-w.heightAt(x+a,z+b))>1.9))continue;
   seen.add(id);
   const seed=Math.abs((a*73471)^(b*19107)^w.def.seed);
   list.push({x,z,style:1+seed%3,streets:[h.road,v.road]});
 }
 return list;
}
export function junctionTexture(w:World){
 const bytes=new Uint8Array(cells*cells);
 for(const j of metroJunctions(w)){
  const a=Math.round(j.x/spacing)+pad,b=Math.round((j.z-baseZ)/spacing)+pad;
  bytes[a+b*cells]=j.style*60;
 }
 const t=new T.DataTexture(bytes,cells,cells,T.RedFormat,T.UnsignedByteType);
 t.name='Metro | authored junctions';t.minFilter=T.NearestFilter;t.magFilter=T.NearestFilter;
 t.generateMipmaps=false;t.needsUpdate=true;return t;
}

export const junctionUniform='uniform sampler2D uMetroJunctions;\n';
export const worldJunction='varying vec2 vJunctionXZ;\n';
export const junctionLookup=`
float cityJunction(vec2 p) {
  vec2 ij=floor((p-vec2(0.,${baseZ}.)) / ${spacing}. + .5);
  if(max(abs(ij.x),abs(ij.y))>${pad}.) return 0.;
  return texelFetch(uMetroJunctions,ivec2(ij)+ivec2(${pad}),0).r;
}
float junctionRect(vec2 p,vec2 ext,vec2 aa) {
  vec2 f=1.-smoothstep(ext-aa,ext+aa,abs(p));
  return f.x*f.y;
}
`;
export const junctionAsphalt=`
  vec2 jXY=mod(vJunctionXZ-vec2(0.,${baseZ}.)+75.,150.)-75.;
  vec2 jAbs=abs(jXY), jPix=abs(dFdx(vJunctionXZ))+abs(dFdy(vJunctionXZ));
  float jlong=max(jAbs.x,jAbs.y);
  float jwidth=min(jAbs.x,jAbs.y);
  float jfoot=max(jPix.x,jPix.y);
  if(jlong<24.5 && jwidth<9. && jfoot<3.1) {
    float style=cityJunction(vJunctionXZ);
    if(style>.1) {
      // Paint lives on the existing asphalt. Both overlapping road strips
      // have identical coverage and tone, irrespective of their draw order.
      bool eastWest = jAbs.x>jAbs.y;
      float cross = eastWest ? jXY.y : jXY.x;
      float along = eastWest ? jXY.x : jXY.y;
      float flip=eastWest ? -sign(along) : sign(along);
      float pixA=eastWest ? jPix.x : jPix.y, pixC=eastWest ? jPix.y : jPix.x;
      vec2 aa = clamp(vec2(pixC,pixA)*.57,vec2(.009),vec2(.82));
      float vanishes=1.-smoothstep(.46,2.85,jfoot);
      float setBack = style<.34 ? 12.02 : style<.62 ? 12.25 : 12.1;
      float crossW = style<.34 ? 1.73 : style<.62 ? 1.45 : 1.92;
      float q = junctionRect(vec2(cross,abs(along)-setBack),vec2(8.58,crossW),aa);
      float tick = abs(fract((cross+.71)/1.42)-.5)*1.42;
      float width = style>.62?.349:.376;
      float tooth=1.-smoothstep(width-aa.x,width+aa.x,tick);
      float ladder = q * tooth * (1.-smoothstep(.26,1.01,pixC));
      float bar = junctionRect(vec2(flip*cross-4.46,abs(along)-17.05),vec2(3.91,.23),aa);
      // Subtle resurfacing softens the empty black square of rare
      // overlapping triangles; no changes to asphalt outside the junction.
      float joint=1.-smoothstep(8.20,10.4,jlong);
      float ash=.059+.004*sin(vJunctionXZ.x*.813+vJunctionXZ.y*.624);
      float stripeEnd=smoothstep(8.8,10.2,jlong)*(1.-smoothstep(15.3,19.4,jlong))*(1.-smoothstep(.25,.62+pixC,jwidth));
      vec3 asphalt = mix(diffuseColor.rgb,vec3(ash,ash+.003,ash+.006),joint*.52);
      asphalt=mix(asphalt,vec3(.073,.076,.079),stripeEnd*.93);
      float chips=.93 - .23*smoothstep(.13,.77,abs(sin(along*6.84+cross*3.91)*cos(cross*4.78+along)));
      float paint = max(ladder,bar)*vanishes*chips;
      vec3 white = mix(vec3(.54,.535,.48),vec3(.64,.638,.568),style);
      diffuseColor.rgb = mix(asphalt,white,paint*.84);
    }
  }
`;

export const junctionPavers=`
    // At a real crosswalk, replace the random edge of the SDF with a
    // continuous platform. All shapes below are shading, not raised solids.
    if (axis.x>8.92 && axis.y>8.92 && max(axis.x,axis.y)<17.4 && footprint<3.3) {
      float style = cityJunction(metroXZ);
      if(style>.1) {
        vec2 corner=min(axis,vec2(18.)) - 9.;
        float f=1.-smoothstep(.52,2.7,footprint);
        vec2 aa=clamp(metroPx*.57,vec2(.008),vec2(.62));
        float across = min(corner.x,corner.y);
        float outer = max(corner.x,corner.y);
        // Soft triangular fillet only on the land-side corners. The
        // asphalt ribbon is not moved, lifted, widened or redrawn.
        float skirt = (1.-smoothstep(5.2,6.72,outer)) *
          (1.-smoothstep(9.15,11.1,length(corner)));
        paved=max(paved,skirt*f);
        lot.g=max(lot.g,skirt*f);
        float laneA = junctionRect(corner-vec2(3.11,4.25),vec2(.16,3.66),aa);
        float laneB = junctionRect(corner-vec2(4.25,3.11),vec2(3.66,.16),aa);
        float padA = junctionRect(corner-vec2(3.11,.79),vec2(1.41,.62),aa);
        float padB = junctionRect(corner-vec2(.79,3.11),vec2(.62,1.41),aa);
        float grain=.84+.15*(.4+.6*cos(corner.x*74.3)*cos(corner.y*63.5))*(1.-smoothstep(.025,.12,footprint));
        float caution=max(max(laneA,laneB), max(padA,padB))*f;
        stone = mix(stone,vec3(.44,.291,.095)*grain,caution*.90);
        float inset=1.-smoothstep(.14,.37+footprint,across);
        float face=1.-smoothstep(.037,.127+footprint,abs(across-.22));
        float ramp=max(padA,padB);
        stone *= 1.-.45*inset*f*(1.-.82*ramp);
        stone += vec3(.079,.072,.064)*face*f*(1.-ramp);
      }
    }
`;
