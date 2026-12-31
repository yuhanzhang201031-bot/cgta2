/**
 * Render-only resolution controller. It never changes world step, camera, UI,
 * resolution slider, input or the size of the HUD. Two sustained slow windows
 * trigger one small adjustment; recovery deliberately takes longer. A steady
 * 30 Hz screen by itself isn't a reason to trade detail for fewer pixels.
 */
export class FrameBudget {
  private grade=0;
  private elapsed=0; private n=0;
  private slow=0;private headroom=0;private locked=0;
  private over=0; private under=0;
  get factor(){return this.grade===0?1:this.grade===1?.9:.8;}
  private flush(){this.elapsed=this.n=this.slow=this.headroom=this.locked=0;}
  reset(){this.flush();this.over=this.under=this.grade=0;}
  /** Returns true only if a new drawing-buffer size is needed. */
  sample(dt:number,running=true):boolean {
    if(!running||!Number.isFinite(dt)||dt>=.245||dt<=0){
      this.flush();this.over=this.under=0;return false;
    }
    this.n++;this.elapsed+=dt;
    if(dt>.027)this.slow++;
    if(dt<.020)this.headroom++;
    if(dt>=.0317&&dt<=.035)this.locked++;
    if(this.elapsed<1.35||this.n<7)return false;
    const locked=this.locked>=this.n*.88;
    this.over=!locked&&this.slow>this.n*.54?this.over+1:0;
    this.under=this.headroom>this.n*.90?this.under+1:0;
    this.flush();
    if(this.over>=2&&this.grade<2){this.grade++;this.over=0;return true;}
    if(this.under>=5&&this.grade>0){this.grade--;this.under=0;return true;}
    return false;
  }
  scale(requested:number){
    return Math.max(Math.min(.56,requested),requested*this.factor);
  }
}
