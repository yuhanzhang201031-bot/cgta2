// The baked strip is wider than the asphalt mesh. Reuse the existing terrain
// samples for a graded subbase, a channel and the mown or windblown verge.
// No decal planes: terrain UVs are continuous across skirts and adaptive LODs.
import {Color,Vector4,Vector2} from 'three';
import type {World} from '../../shared/world';
import {carrierFor} from '../carrierPractice';

// Shared by the gap on the apron side and the two outer shoulders.
export const fieldTones:Record<string,number> = {
  alpine:0x626b51, desert:0xbfa582, metro:0x656a50, pacific:0x4f6041
};

export function fieldVerge(w:World, low=false) {
  const fields=w.airfields.filter(f=>!carrierFor(f));
  if (!fields.length || !Object.hasOwn(fieldTones, w.def.id)) return;
  const axis=fields.map(f=>new Vector4(f.x,f.z,Math.cos(f.heading),Math.sin(f.heading)));
  const extent=fields.map(f=>new Vector2(f.width*.5,f.length*.5));
  return {
    key:'-b6-edge-'+fields.length+(low ? '-low' : ''),
    uniforms:{
      uFieldAxis:{value:axis}, uFieldSize:{value:extent},
      uFieldTint:{value:new Color(fieldTones[w.def.id])},
    },
    header:`uniform vec4 uFieldAxis[${fields.length}];
uniform vec2 uFieldSize[${fields.length}];
uniform vec3 uFieldTint;
float b6Line(float offset, float radius, float pixel) {
  vec2 coverage = clamp(vec2(radius+offset, radius-offset)/pixel+.5,0.,1.);
  return max(0., coverage.x+coverage.y-1.);
}
`,
    paint:`
#ifdef USE_MAP
{
  vec2 site = vMapUv*22.0;
  vec2 dx = dFdx(site), dy = dFdy(site);
  vec2 pixel = abs(dx)+abs(dy);
  float px = max(pixel.x,pixel.y);
  for(int i=0;i<${fields.length};i++){
    vec4 frame = uFieldAxis[i];
    vec2 d = site-frame.xy;
    vec2 p = vec2(dot(d,vec2(frame.z,-frame.w)),dot(d,frame.wz));
    vec2 dp = max(fwidth(p),vec2(.006));
    // The original baked strip extends 60 m beyond each runway end.
    // Reserve 40 m for a painted blast pad and taper into the existing field.
    vec2 deltaEnd = abs(p)-uFieldSize[i];
    vec2 excess = deltaEnd-vec2(0.0,40.0);
    if(max(excess.x,excess.y)<25.0 && max(deltaEnd.x,deltaEnd.y)>-1.0){
      float edge = length(max(excess,vec2(0.0))) + min(max(excess.x,excess.y),0.0);
      // The terrain mask is coarse. Rebuild the local surface under the
      // narrow aggregate edge without turning the whole mask into a stripe.
      float smear = (dBroad-.56)*12.0 + (dMid-.56)*3.7;
      float fleck = dMid-.58;
      float wander = clamp(.32*smear + .55*(dFine-.58),-1.0,1.0);
      float aa = clamp(px*.50,.012,1.0);
      float grade = edge + wander;
      float fade = 1.0-smoothstep(12.0,22.0,grade);
      float side = 1.0-smoothstep(-1.0,0.0,excess.y);
      float detail = 1.0-smoothstep(.18,1.2,px);

      // Integrate each hairline independently along its normal. A shallow
      // view of a long joint does not turn the entire slab into a dark band.
      float joint = abs(mod(p.y+3.0,6.0)-3.0);
      float seam = b6Line(joint,.026,dp.y);
      float bevel = b6Line(joint-.055,.016,dp.y);
      float tar = b6Line(edge-.085,.044,dp.x);
      float lip = b6Line(edge-3.59,.066,dp.x);
      float drain = b6Line(edge-3.91,.131,dp.x);
      float inlet = 1.0-smoothstep(.42,.52+aa,abs(mod(p.y+12.0,24.0)-12.0));
      float slots = ${low ? '.55' : 'b6Line(mod(p.y+.065,.13)-.065,.032,dp.y)'};
      float pour = mix(.5,fract(floor((p.y+3.0)/6.0)*.618),detail);
      vec3 slab = vec3(.136,.139,.138)*(.96+.08*pour+.32*fleck);
      slab *= 1.0+side*(.18*bevel-.73*seam-.63*tar);
      slab *= 1.0+detail*(.35*lip-drain*(.31+.63*side*inlet*slots));

      // Weathered cream inlay and two small ochre paint tabs by each
      // existing fixture. Their contact shading is baked into the ground.
      float spacing = 2.0*uFieldSize[i].y/max(1.0,floor(uFieldSize[i].y/30.0)-1.0);
      float row = abs(mod(p.y+uFieldSize[i].y+.5*spacing,spacing)-.5*spacing);
      float lamp = length(vec2(edge-1.5,row));
      float foot = 1.0-smoothstep(.12,.44+aa,lamp);
      float tabs = b6Line(row-.55,.105,dp.y)*b6Line(edge-1.5,.28,dp.x);
      float inlay = b6Line(edge-3.08,.067,dp.x);
      float wear = clamp(.68+1.34*fleck+.36*(dFine-.58),.25,.92);
      float ends = 1.0-smoothstep(1.0,1.5,deltaEnd.y);
      slab = mix(slab,vec3(.48,.461,.372),inlay*side*wear);
      slab = mix(slab,vec3(.69,.37,.072),tabs*wear*ends);
      slab *= 1.0-.68*foot*detail*ends;

      vec3 gravel = mix(vec3(.176,.157,.132),uFieldTint,.24);
      gravel *= 1.0 + .92*fleck+.64*(dFine-.58);
      vec3 turf = mix(uFieldTint,vColor.rgb,.24);
      turf *= clamp(1.0+.93*fleck+.63*(dBroad-.58)+.47*(dFine-.58),.54,1.46);
      float verge = smoothstep(5.25-aa,6.85+aa,grade);
      vec3 bank = mix(gravel,turf,verge);
      // D1 applies its grain after the edge artwork. The coarse pavement
      // mask also covers grass, so redirect its colour and relief together
      // to the existing grass or sand layer on the unpaved margin only.
#if defined(D1_PACIFIC) || defined(D1_ALPINE) || defined(D1_METRO) || defined(D1_DESERT)
      if (verge > 0.0) {
        #ifdef D1_DESERT
          const float layer = 5.0;
        #else
          const float layer = 0.0;
        #endif
        vec4 soil = textureGrad(d1Scans,vec3(site*.161,layer),dx*.161,dy*.161);
        soil.rgb = clamp(1.0 + 1.56*(soil.rgb-.502),vec3(.48),vec3(1.68));
        d1Sample = mix(d1Sample,soil,verge*fade);
      }
#endif
      vec3 cover = mix(slab,bank,smoothstep(4.19-aa,4.44+aa,edge+wander*.085));
      ${low ? '' : `
      if (deltaEnd.y > 0.0 && edge < 1.6) {
        float along = deltaEnd.y;
        float across = abs(p.x);
        // Panel grid, twin exhaust stains and faded amber exclusion chevrons.
        // Keep both Vs facing inwards even when the runway axis is reversed.
        float cut = min(abs(mod(across,7.5)-3.75),abs(mod(along+2.5,5.0)-2.5));
        float groove = (1.0-smoothstep(.02,.05+aa,cut))*(.08/(.08+px));
        float rub = 1.0-smoothstep(.7,4.9,abs(across-3.55+smear*.21));
        vec3 pad = vec3(.115,.117,.111)*(1.0-.53*groove-.30*rub*(1.0-smoothstep(2.0,37.0,along)));
        float chevron = abs(abs(along-.8*across-11.0)-8.0);
        float ink = (1.0-smoothstep(.65-aa,.85+aa,chevron)) *
                    (1.0-smoothstep(-2.5-aa,-2.0+aa,deltaEnd.x)) *
                    (1.0-smoothstep(.55,3.5,px)) * clamp(.88+1.5*(dMid-.56),.46,.97);
        pad = mix(pad,vec3(.75,.435,.046)*(1.0-.4*groove),ink);
        cover = mix(pad,cover,smoothstep(-aa,aa,edge));
      }
      `}
      diffuseColor.rgb = mix(diffuseColor.rgb,cover*diffuse*dTex,fade);
    }
  }
}
#endif`
  };
}
