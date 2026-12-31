// The baked strip is wider than the asphalt mesh. Reuse the existing terrain
// samples for a graded subbase, a channel and the mown or windblown verge.
// No decal planes: terrain UVs are continuous across skirts and adaptive LODs.
import {Color,Vector4,Vector2} from 'three';
import type {World} from '../../shared/world';
import {carrierFor} from '../carrierPractice';

export function fieldVerge(w:World) {
  const tint:Record<string,number> = {
    alpine:0x777a58, desert:0xc6a674, metro:0x788357, pacific:0x647735
  };
  const fields=w.airfields.filter(f=>!carrierFor(f));
  if (!fields.length || !(w.def.id in tint)) return;
  const axis=fields.map(f=>new Vector4(f.x,f.z,Math.cos(f.heading),Math.sin(f.heading)));
  const extent=fields.map(f=>new Vector2(f.width*.5,f.length*.5));
  return {
    key:'-verge-pad-'+fields.length,
    uniforms:{
      uFieldAxis:{value:axis}, uFieldSize:{value:extent},
      uFieldTint:{value:new Color(tint[w.def.id])},
    },
    header:`uniform vec4 uFieldAxis[${fields.length}];
uniform vec2 uFieldSize[${fields.length}];
uniform vec3 uFieldTint;
`,
    paint:`
#ifdef USE_MAP
{
  vec2 site = vMapUv*22.0;
  vec2 pixel = fwidth(site);
  float px = max(pixel.x,pixel.y);
  for(int i=0;i<${fields.length};i++){
    vec4 frame = uFieldAxis[i];
    vec2 d = site-frame.xy;
    vec2 p = vec2(dot(d,vec2(frame.z,-frame.w)),dot(d,frame.wz));
    // The original baked strip extends 60 m beyond each runway end.
    // Reserve 40 m for a painted blast pad and taper into the existing field.
    vec2 deltaEnd = abs(p)-uFieldSize[i];
    vec2 excess = deltaEnd-vec2(0.0,40.0);
    if(max(excess.x,excess.y)<31.0 && max(deltaEnd.x,deltaEnd.y)>-1.0){
      float edge = length(max(excess,vec2(0.0))) + min(max(excess.x,excess.y),0.0);
      float smear = (dBroad-.56)*12.0 + (dMid-.56)*3.7;
      float grade = edge + smear;
      float fade = (1.0-smoothstep(16.0,29.0,grade))*(1.0-smoothstep(24.0,30.0,edge));
      float aa = clamp(px,.015,1.6);
      float joint = abs(mod(p.y+3.0,6.0)-3.0);
      float seam = (1.0-smoothstep(.015,.038+aa,joint))*(.04/(.04+px));
      float lip = 1.0-smoothstep(.055,.13+aa,abs(edge-3.6));
      float drain = 1.0-smoothstep(.11,.20+aa,abs(edge-3.93));
      float inlet = 1.0-smoothstep(.47,.53+aa,abs(mod(p.y+12.0,24.0)-12.0));
      float detail = 1.0-smoothstep(.18,1.2,px);
      float side = 1.0-smoothstep(-1.0,0.0,excess.y);
      vec3 slab = vec3(.141,.144,.141)*(1.0-.60*side*seam);
      slab *= 1.0+detail*(.43*lip-drain*(.35+.48*side*inlet));
      vec3 gravel = mix(vec3(.185,.158,.124),uFieldTint,.27);
      vec3 bank = mix(gravel,uFieldTint,smoothstep(6.5,13.5,grade));
      bank *= 1.0-.18*(1.0-smoothstep(.3,2.8,abs(grade-10.7)));
      vec3 cover = mix(slab,bank,smoothstep(4.25-aa,4.65+aa,edge+smear*.09));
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
      diffuseColor.rgb = mix(diffuseColor.rgb,cover*diffuse*dTex,fade);
    }
  }
}
#endif`
  };
}
