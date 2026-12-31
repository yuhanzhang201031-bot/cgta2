// Rolling measured frame intervals from the active device, not an estimate.
export class FrameMeter {
 private samples=new Float64Array(120);
 private cursor=0;
 private count=0;
 private elapsed=0;
 reset(){this.cursor=this.count=this.elapsed=0;}
 collect(dt:number){
   if(!Number.isFinite(dt)||dt<=0)return null;
   if(dt>.25){this.reset();return null;}
   this.samples[this.cursor]=dt;this.cursor=(this.cursor+1)%this.samples.length;
   this.count=Math.min(this.samples.length,this.count+1);this.elapsed+=dt;
   if(this.count<12||this.elapsed<.8)return null;
   this.elapsed=0;
   const sort=Array.from(this.samples.subarray(0,this.count)).sort((a,b)=>a-b);
   return {fps:Math.round(this.count/sort.reduce((n,d)=>n+d,0)),p95:Math.round(1000*sort[Math.ceil(.95*sort.length)-1])};
 }
}
