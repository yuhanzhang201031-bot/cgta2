import type {Explorer,Route,Point} from './fleet';
export const clamp=(x:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,x));
const gap=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);
export type Action='hold'|'guide'|'point'|'surface'|'observe'|'lift'|'flat';
export type EventKind='lift'|'ring'|'low'|'floor'|'home'|'done'|'empty'|'clear'|'scope'|'far'|'power';
export class Expedition {
 x=20; y=0; vx=0; vy=0; facing=1; t=0; battery=100;
 phase:Action='hold';next=0;recovery=0;wp:Point={x:0,y:0};
 rings=new Set<number>(); usedGuide=false;emergencies=0;done=false;
 helper={x:0,y:10};sceneEvents:{kind:EventKind,t:number}[]=[];
 lastBump=-10;warned=false;seenScope=false;
 constructor(readonly sub:Explorer,readonly route:Route){}
 floor(x:number){const s=this.route.tone;return this.route.water+Math.sin(x*.017+3)*10+Math.sin(x*.033+s)*6+5*Math.cos(x*.074+s)-Math.pow((1+Math.sin(x*.026+s))*.5,3)*11;}
 pod(i:number):Point {
  const r=this.route;
  if(i>=r.pods.length)return {x:r.length,y:0};
  const b=r.pods[i];
  return {x:b.x+Math.cos(this.t*.59+i*2)*r.tone*6,y:b.y+Math.sin(this.t*.94+i*4)*(2+r.tone*2)};
 }
 get goal(){return this.pod(this.next);}
 get final(){return this.next>=this.route.pods.length}
 get ready(){return !this.final&&gap(this.goal,this)<this.sub.radius}
 get scope(){return this.phase==='observe'&&this.y<12.22}
 get stars(){return 1+Number(this.rings.size>=Math.ceil(this.route.rings.length*.6))+Number(this.t<=this.route.budget&&this.emergencies===0)}
 get score(){return this.next*500+this.rings.size*200+Math.round(900*Math.min(1,this.route.budget/Math.max(1,this.t)))+120*(this.emergencies===0?1:0);}
 event(kind:EventKind){this.sceneEvents.push({kind,t:this.t});if(this.sceneEvents.length>14)this.sceneEvents.shift();}
 get cue(){return this.sceneEvents[this.sceneEvents.length-1]}
 // P / observation and R / ascent are explicit, reversible movement orders.
 command(order:'guide'|'surface'|'observe'|'pick'|'hold') {
   if(this.done||this.phase==='lift'||this.phase==='flat')return;
   if(order==='pick'){
    if(this.ready){this.phase='lift';this.recovery=0;this.event('lift');return;}
    this.event('far');return;
   }
   if(order==='guide'&&this.phase!=='guide')this.usedGuide=true;
   this.phase=this.phase===order?'hold':order;
   if(this.phase==='observe')this.seenScope=false;
 }
 plot(x:number,y:number){
   if(this.phase==='flat'||this.phase==='lift'||this.done)return;
   this.wp={x:clamp(x,0,this.route.length+44),y:clamp(y,0,this.floor(x)-8)};
   this.phase='point';
 }
 step(seconds:number,ax=0,ay=0) {
   if(this.done||!Number.isFinite(seconds)||!(seconds>0))return;
   const n=Math.ceil(seconds*90);
   for(let i=0;i<n&&!this.done;i++)this.advance(seconds/n,ax,ay);
 }
 private advance(dt:number,ax:number,ay:number) {
   const sub=this.sub,route=this.route;
   this.t+=dt;
   const goal=this.goal;
   const forced=this.phase==='lift'||this.phase==='flat';
   if(!forced&&Math.abs(ax)+Math.abs(ay)>.06){
    if(this.phase!=='observe'||Math.abs(ay)>.1)this.phase='hold';
   }
   if(forced)ax=ay=0;
   if(this.phase==='observe'){
    ay=clamp((8-this.y)*.13,-1,1);
    if(this.y<12.2&&!this.seenScope){this.seenScope=true;this.event('scope');}
   }else if(this.phase==='surface'||this.phase==='flat'){
    ax=0;ay=-1;
   }else if(this.phase==='guide'||this.phase==='point'||this.phase==='lift'){
    const p=this.phase==='point'?this.wp:goal;
    const dx=p.x-this.x,dy=p.y-this.y;
    const speed=this.phase==='lift'?.43:this.phase==='guide'?.89:1;
    ax=clamp(dx/24,-speed,speed);ay=clamp(dy/17,-speed,speed);
    if(this.phase==='point'&&Math.hypot(dx,dy)<5)this.phase='hold';
   }
   let cx=0,cy=0;
   for(const f of route.flow) {
    const factor=Math.max(0,1-gap(f,this)/f.r)*(this.phase==='lift'?.18:1);
    cx+=f.dx*factor;cy+=f.dy*factor;
   }
   const align=1-Math.exp(-dt*7/sub.boost);
   this.vx+=(sub.speed*ax+cx-this.vx)*align;
   this.vy+=(sub.vertical*ay+cy-this.vy)*align;
   if(Math.abs(this.vx)>6)this.facing=this.vx>0?1:-1;
   this.x=clamp(this.x+this.vx*dt,-12,route.length+44);
   this.y=clamp(this.y+this.vy*dt,0,route.water+45);
   const floor=this.floor(this.x)-11;
   if(this.y>=floor){this.y=floor;this.vy=Math.min(this.vy,0);if(this.t-this.lastBump>4){this.lastBump=this.t;this.event('floor');}}
   if(this.y<=.002){
     this.y=0;this.vy=Math.max(0,this.vy);
     if(this.phase==='surface'){this.phase='hold';this.event('power');}
   }
   if(this.y<=3.1){
    this.battery=clamp(this.battery+dt*17,0,100);
    if(this.phase==='flat'&&this.battery>=36){this.phase='hold';this.event('power');}
    if(this.battery>40)this.warned=false;
   }else{
    const cost=(1.04+this.y/route.water*.74+.35*Math.abs(ay))*(route.tone===2?1.54:1);
    this.battery=Math.max(0,this.battery-(100/sub.charge)*dt*cost);
    if(!this.warned&&this.battery<24){this.warned=true;this.event('low');}
    if(!this.battery&&this.phase!=='flat'&&this.phase!=='lift'){
     this.phase='flat';this.emergencies++;this.event('empty');
    }
   }
   for(let i=0;i<route.rings.length;i++)if(!this.rings.has(i)&&gap(this,route.rings[i])<19){
    this.rings.add(i);this.battery=Math.min(100,this.battery+22);this.event('ring');
   }
   if(this.phase==='lift'){
    this.recovery+=dt;
    if(this.recovery>=1.05){this.recovery=0;this.next++;this.phase='hold';this.event(this.final?'home':'clear');}
   }
   if(this.final&&Math.abs(this.x-route.length)<30&&this.y<=3.6){this.done=true;this.event('done');}
   // Civilian companion: follows the boat and swims to the next rescue light
   // if it gets close. It never changes the player’s controls or energy.
   const v=this.goal;
   const reach=clamp(1-gap(this,v)/114,0,.82);
   const h=1-Math.exp(-dt*2.8);
   this.helper.x+=((this.x-this.facing*26)*(1-reach)+v.x*reach-this.helper.x)*h;
   this.helper.y+=(clamp((this.y+13+Math.sin(this.t*3)*3)*(1-reach)+(v.y-9)*reach,6,this.floor(this.x)-15)-this.helper.y)*h;
 }
}

