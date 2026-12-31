// Su-35S exterior art for Steel Horizon. No actual canopy material or
// dimensions reproduced; this adapts the existing fictional render mesh.
import * as T from 'three';
import {Brushwork} from './studioBrush';

type Profile=(u:number,a:number)=>T.Vector3;
/** Shallow inset-looking windscreen seal following the existing canopy.
 * The three bands are joined and fused into the appearance geometry. */
export function su35WindscreenSeal(dst:Brushwork,pt:Profile,origin?:T.Vector3,far=false){
  const curve=(s:number,q:number)=>{
    const a=.055+q*(Math.PI-.11), toe=Math.abs(Math.cos(a))**3;
    const u=.271+.021*toe+s*(.008+.008*toe);
    const v=pt(u,a);
    const rise=(far?.017:.009)+.006*(1-Math.abs(s));
    v.x+=rise*Math.cos(a);v.y+=rise*Math.sin(a);
    if(origin)v.sub(origin);
    return v;
  };
  const n=far?10:18;
  dst.patch(curve,-1,0,-.47,1,0x17232b,1,n);
  dst.patch(curve,-.47,0,.28,1,0x657578,1,n);
  dst.patch(curve,.28,0,1,1,0x25313a,1,n);
}
export function su35GlassTint(rise:number,f:number,shoulder:number){
  const rim=T.MathUtils.smoothstep(rise,.02,.91);
  const glint=Math.exp(-((shoulder-.40)**2)*42-((f-.46)**2)*6);
  const pane=.88+.12*T.MathUtils.smoothstep(f,.23,.36);
  const v=(.36+.38*rim+.16*glint)*pane;
  return [v*.85,v*.963,v] as const;
}
export function su35Glaze(m:T.MeshPhysicalMaterial){
  m.color.setHex(0x8ca6b0);
  m.opacity=.55;
  m.metalness=.11;
  m.roughness=.16;
  m.envMapIntensity=1.25;
  m.clearcoatRoughness=.20;
  m.iridescence=.055;
}
