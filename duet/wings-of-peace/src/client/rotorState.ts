/** Bounded fictional game movement, intentionally not a rotorcraft dynamics model. */
export type RotorControl={lift:number;forward:number;side:number;turn:number};
export const rotorIdle: RotorControl={lift:0,forward:0,side:0,turn:0};
export const rotorPads = [{x:0,z:0},{x:46,z:52}] as const;
const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));
const approach=(x:number,to:number,amount:number)=>x<to?Math.min(to,x+amount):Math.max(to,x-amount);
export class RotorState {
 x=0;y=0;z=0;vx=0;vy=0;vz=0;yaw=0;spin=.23;phase=0;pitch=0;roll=0;
 hardLanding=false; goal:0|1=1; landings=0; onGround=true;
 reset(){Object.assign(this,new RotorState())}
 step(control:RotorControl,dt:number){
  let left=clamp(dt,0,.10);
  while(left>1e-7){const h=Math.min(1/60,left);this.tick(control,h);left-=h;}
 }
 private tick(c:RotorControl,dt:number){
  const lift=clamp(c.lift,-1,1),f=clamp(c.forward,-1,1),side=clamp(c.side,-1,1);
  this.spin=approach(this.spin,(lift>0||!this.onGround)?.96:.24,dt*.9);
  this.phase=(this.phase+dt*(2+this.spin*19))%(2*Math.PI);
  this.yaw=(this.yaw+dt*clamp(c.turn,-1,1)*1.33)%(2*Math.PI);
  const s=Math.sin(this.yaw),co=Math.cos(this.yaw);
  const grounded=this.onGround&&lift<=0;
  const pad=rotorPads[this.goal];
  const easeContact=this.y<2.3&&Math.hypot(this.x-pad.x,this.z-pad.z)<5.8&&Math.hypot(this.vx,this.vz)<4.4;
  this.vy=approach(this.vy,grounded?0:lift>0?6.2:lift<0?(easeContact?-1.8:-5.7):0,dt*(easeContact?15:10));
  this.vx=approach(this.vx,grounded?0:(f*s+side*co)*12,dt*14);
  this.vz=approach(this.vz,grounded?0:(f*co-side*s)*12,dt*14);
  this.x=clamp(this.x+dt*this.vx,-85,110);this.z=clamp(this.z+dt*this.vz,-70,120);
  this.y=clamp(this.y+dt*this.vy,0,52);if(this.y>=52&&this.vy>0)this.vy=0;
  if(this.y===0){
   if(!this.onGround){
    this.hardLanding=this.vy< -4.8 || Math.hypot(this.vx,this.vz)>4.4;
    const p=rotorPads[this.goal];
    if(!this.hardLanding&&Math.hypot(this.x-p.x,this.z-p.z)<5.8){this.landings++;this.goal=this.goal===1?0:1;}
   }
   this.vy=0;
  }
  if(this.y>.1)this.hardLanding=false;
  this.onGround=this.y===0;
  this.pitch=approach(this.pitch,-.12*f*(this.onGround?0:1),dt*.75);
  this.roll=approach(this.roll,-.16*side*(this.onGround?0:1),dt*.75);
 }
}
