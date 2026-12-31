import type { VModel } from './models';

/** An unarmed Kestrel exhibition effect: wash the existing liner in warm
 * colour while the throttle is held, then leave a brief red afterimage.
 * These are art timing constants, never inputs to the simulation. */
export class PracticeTailPaint {
  private warmth=0;
  clear(){this.warmth=0;}
  frame(id:string,m:Pick<VModel,'glowMats'|'anim'|'flames'>,throttle:number,dt:number,visible:boolean) {
    if(id!=='kestrel'){this.clear();return;}
    if(!visible){
      this.clear();
      for(const g of m.glowMats)g.emissiveIntensity=0;
      for(const f of m.flames)f.visible=false;
      return;
    }
    const safe=(v:number)=>Number.isFinite(v)?Math.max(0,Math.min(1,v)):0;
    const demand=safe((throttle-.07)/.93);
    const target=demand*(.62+.38*safe(m.anim.abT));
    const seconds=Number.isFinite(dt)?Math.max(0,Math.min(dt,.1)):0;
    const response=target>this.warmth?2.8:1.65;
    this.warmth+=(target-this.warmth)*(-Math.expm1(-response*seconds));
    if(target===0 && this.warmth<.006)this.warmth=0;
    const w=this.warmth;
    for(const g of m.glowMats){
      // Values are in linear colour space; the middle band turns amber at
      // high demand instead of bleaching the surrounding metal white.
      g.emissive.setRGB(1,.035+.32*w*w,.008+.068*w*w);
      // Preserve the hot idle established by animateAir when the throttle is closed.
      g.emissiveIntensity=Math.max(.82*safe(m.anim.thrT/.12),w*(.66+1.58*w));
    }
  }
}
