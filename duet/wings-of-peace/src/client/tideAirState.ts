// Fictional two-lane coastal air rally. All numbers are game-space units;
// no aircraft performance table, armament, combat hitbox or network transport.
export const RALLY_HASH='#offline-missions/tide-run';
export const rallyUrl=(hash:string,search:string)=>hash===RALLY_HASH&&!new URLSearchParams(search).has('room');
export const craftTune={kestrel:{acc:1.20,side:1.0},ternjet:{acc:.54,side:.76}} as const;
export type Flyer=keyof typeof craftTune;
export const gates=[{x:0,z:88},{x:-44,z:205},{x:48,z:334},{x:15,z:458},{x:-46,z:580},{x:20,z:704}] as const;
export const opening=20;
export type Phase='select'|'racing'|'paused'|'finish';
const clamp=(x:number,l:number,h:number)=>Math.min(h,Math.max(l,x));
export class TideAirState{
 phase:Phase='select'; craft:Flyer='kestrel'; gate=0; elapsed=0; x=0; z=0; speed=0; bank=0; splits:number[]=[]; misses=0; cue=0;
 retry(){this.phase='racing';this.gate=0;this.elapsed=0;this.x=this.z=this.speed=this.bank=this.misses=this.cue=0;this.splits=[];}
 pick(id:Flyer){if(this.phase!=='select')return;this.craft=id;}
 pause(){if(this.phase==='racing')this.phase='paused';}
 resume(){if(this.phase==='paused')this.phase='racing';}
 tick(dt:number,steer:number,boost:boolean){
  if(this.phase!=='racing'||!Number.isFinite(dt)||dt<=0)return;
  let left=Math.min(dt,.35);while(left>0&&this.phase==='racing'){
   const d=Math.min(1/120,left);left-=d;
   const tune=craftTune[this.craft],v=boost?1:.46;this.speed+=(v-this.speed)*(1-Math.exp(-tune.acc*d));
   this.bank+=(clamp(steer,-1,1)-this.bank)*(1-Math.exp(-7.5*d));this.x=clamp(this.x+this.bank*56*tune.side*d,-74,74);
   const dz=(11+25*this.speed)*d;const g=gates[this.gate];this.elapsed+=d;this.cue=Math.max(0,this.cue-d);
   if(this.z+dz>=g.z){
    if(Math.abs(this.x-g.x)<=opening){this.splits.push(this.elapsed);this.gate++;this.z+=dz;this.cue=.9;if(this.gate===gates.length)this.phase='finish';}
    else {this.z=Math.max(0,g.z-37);this.speed=Math.min(.32,this.speed);this.misses++;this.cue=1.6;}
   }else this.z+=dz;
  }
 }
}
