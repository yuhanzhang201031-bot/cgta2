// Two Islands arcade gate contest. No combat, damage, network or aircraft specs.
export type RaceSize='131'|'500';
export type Point={x:number;y:number;z:number};
export type Gate=Point&{nx:number;nz:number;radius:number};
export type Claim='player'|'rival'|'draw';
export type Phase='countdown'|'running'|'round-end'|'match-end';
type Course={spawn:Point;gates:Gate[];rivalPath:Point[];opponentPace:number;seconds:number};
const distance=(a:Point,b:Point)=>Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z);
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
const rounding=.0000001;

const paths={
 '131':[
  [[1060,-160,0],[2330,200,28],[3640,590,74],[4920,280,128],[6550,-300,42]],
  [[1150,270,24],[2400,590,70],[3630,220,21],[4920,-480,99],[6500,-250,59]]
 ],
 '500':[
  [[1170,180,40],[2530,-160,72],[3850,-690,18],[5270,-480,113],[6870,210,72]],
  [[1120,-260,20],[2440,-590,65],[3800,-240,112],[5300,390,97],[6810,200,21]]
 ],
} as const;

export function gateCourse(size:RaceSize,round:number):Course{
 const anchor=size==='131'?{x:-51500,y:1110,z:-9300}:{x:-228800,y:1350,z:-29600};
 if(round){anchor.x+=1750;anchor.z+=1300;anchor.y+=90;}
 const theta=(size==='131'?(round?.51:-.19):(round?-.34:.28)),c=Math.cos(theta),s=Math.sin(theta);
 const point=(f:number,r:number,h:number):Point=>({x:anchor.x+c*f-s*r,y:anchor.y+h,z:anchor.z+s*f+c*r});
 let prev=anchor;
 const gates=paths[size][round?1:0].map(([f,l,h],i)=>{
  const p=point(f,l,h),dx=p.x-prev.x,dz=p.z-prev.z,d=Math.hypot(dx,dz);
  prev=p;return {...p,nx:dx/d,nz:dz/d,radius:i%2?164:193};
 });
 const start=point(76,42,-9);
 const rivalPath=[start,...gates,point(size==='131'?7240:7580,round?-140:200,68)];
 return {spawn:anchor,gates,rivalPath,opponentPace:round===0?(size==='131'?258:269):(size==='131'?284:291),seconds:46};
}

// Continuous plane crossing. Score only by going through the coloured ring
// from its front, including between simulated frames. Touching outside the
// circular opening or approaching backwards earns no score.
export function crossing(a:Point,b:Point,g:Gate):number|undefined{
 const signed=(p:Point)=>(p.x-g.x)*g.nx+(p.z-g.z)*g.nz;
 const from=signed(a),to=signed(b);
 if(from>0||to<=0)return;
 const t=-from/(to-from),x=lerp(a.x,b.x,t),y=lerp(a.y,b.y,t),z=lerp(a.z,b.z,t);
 if(Math.hypot(x-g.x,y-g.y,z-g.z)<=g.radius)return t;
}

function cat(a:number,b:number,c:number,d:number,t:number){
 return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)));
}
function sample(path:Point[]){
 const out:{p:Point;len:number}[]=[{p:path[0],len:0}];
 for(let i=0;i<path.length-1;i++){
  const a=path[Math.max(0,i-1)], b=path[i],c=path[i+1],d=path[Math.min(path.length-1,i+2)];
  for(let k=1;k<=24;k++){
   const t=k/24,p={x:cat(a.x,b.x,c.x,d.x,t),y:cat(a.y,b.y,c.y,d.y,t),z:cat(a.z,b.z,c.z,d.z,t)};
   const prior=out[out.length-1];out.push({p,len:prior.len+distance(p,prior.p)});
  }
 }
 return out;
}
const headingTo=(a:Point,b:Point)=>Math.atan2(b.z-a.z,b.x-a.x);

export class IslandRace {
 round=0; phase:Phase='countdown'; countdown=3; remaining=46; gateIndex=0;
 overall={player:0,rival:0}; stage={player:0,rival:0}; claims:Claim[]=[];
 winner:null|Claim=null; roundWinner:null|Claim=null;
 rival:Point; rivalHeading:number; course:Course;
 private path:ReturnType<typeof sample>;
 private cursor=1; private runTime=0;
 constructor(readonly size:RaceSize){
  this.course=gateCourse(size,0);this.path=sample(this.course.rivalPath);
  this.rival=this.course.rivalPath[0];this.rivalHeading=headingTo(this.rival,this.course.gates[0]);
 }
 get gate(){return this.course.gates[this.gateIndex];}
 get spawnHeading(){return headingTo(this.course.spawn,this.course.gates[0]);}
 get running(){return this.phase==='running';}
 get playing(){return this.running||this.phase==='countdown';}
 retry(advance:boolean){
  const round=advance&&this.phase==='round-end';
  this.round=round?1:0;if(!round)this.overall={player:0,rival:0};
  this.course=gateCourse(this.size,this.round);this.path=sample(this.course.rivalPath);
  this.rival=this.course.rivalPath[0];this.rivalHeading=headingTo(this.rival,this.course.gates[0]);
  this.stage={player:0,rival:0};this.gateIndex=0;this.claims=[];this.winner=this.roundWinner=null;
  this.phase='countdown';this.countdown=3;this.remaining=this.course.seconds;this.cursor=1;this.runTime=0;
 }
 private advanceOpponent(dt:number){
  this.runTime+=dt;
  const len=Math.min(this.path[this.path.length-1].len,this.runTime*this.course.opponentPace);
  while(this.cursor<this.path.length-1&&this.path[this.cursor].len<len)this.cursor++;
  const b=this.path[this.cursor],a=this.path[this.cursor-1];
  const t=(len-a.len)/(b.len-a.len),previous=this.rival;
  this.rival={x:lerp(a.p.x,b.p.x,t),y:lerp(a.p.y,b.p.y,t),z:lerp(a.p.z,b.p.z,t)};
  this.rivalHeading=headingTo(a.p,b.p);
  return previous;
 }
 private closeRound(){
  this.roundWinner=this.stage.player>this.stage.rival?'player':this.stage.player<this.stage.rival?'rival':'draw';
  if(this.round===0){this.phase='round-end';return;}
  this.phase='match-end';
  this.winner=this.overall.player>this.overall.rival?'player':this.overall.player<this.overall.rival?'rival':'draw';
 }
 step(dt:number,before:Point,after:Point){
  if(this.phase==='countdown'){
   this.countdown=Math.max(0,this.countdown-dt);
   if(this.countdown<=rounding){this.countdown=0;this.phase='running';}
   return;
  }
  if(!this.running)return;
  this.remaining=Math.max(0,this.remaining-dt);
  const oppBefore=this.advanceOpponent(dt),g=this.gate;
  if(g){
   const p=crossing(before,after,g),r=crossing(oppBefore,this.rival,g);
   if(p!==undefined||r!==undefined){
    const claim:Claim=p===undefined?'rival':r===undefined?'player':
      Math.abs(p-r)<.13?'draw':p<r?'player':'rival';
    this.claims.push(claim);this.gateIndex++;
    if(claim!=='draw'){this.stage[claim]++;this.overall[claim]++;}
   }
  }
  if(this.gateIndex===this.course.gates.length||this.remaining<=rounding)this.closeRound();
 }
}
