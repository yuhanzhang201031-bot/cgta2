import {DistrictYard,districtBody} from './districtYard';
import type {CrewGear} from './groundCrew';

/** An isolated, unarmed arcade yard. No game room, tank simulation, combat, or network state. */
export type Ride = 'tank'|'jet';
export type FootControl = { forward:number; right:number; run:boolean; lift:number };
export const noFootInput:FootControl={forward:0,right:0,run:false,lift:0};
export type Point={x:number;z:number};
export type Pose=Point & {yaw:number};
export type Vehicle=Pose & {kind:Ride; speed:number; y:number; turn:number; lift:number};
type Transfer={kind:Ride; enter:boolean; t:number; outside:Pose; seat:Point};
export type Gate=Point & {kind:Ride; distance:number; side:1|-1};
export type ParkedCheckpoint={
  foot:Pose;view:number;pitch:number;
  rides:Record<Ride,Vehicle>;badges:Record<Ride,boolean>;
};
const clip=(x:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,x));
const approach=(v:number,to:number,step:number)=>v+clip(to-v,-step,step);
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
const unit=(v:number)=>Number.isFinite(v)?clip(v,-1,1):0;
export const turnDelta=(end:number,start:number)=>Math.atan2(Math.sin(end-start),Math.cos(end-start));
export const limit=388;
export const boardRadius=1.95;
const ease=(t:number)=>t*t*(3-2*t);
function parked(kind:Ride):Vehicle{
  return {kind,x:kind==='tank'?3.6:-7.25,z:kind==='tank'?.25:-1.4,y:0,yaw:0,speed:0,turn:0,lift:0};
}
export const toWorld=(p:Pose,x:number,z:number):Point=>{
  const c=Math.cos(p.yaw),s=Math.sin(p.yaw);
  return {x:p.x+c*x+s*z,z:p.z-s*x+c*z};
};
export const footBody={
  tank:{side:2.30,along:4.47},
  jet:{body:1.66,length:7.04,wing:5.5,tail:3.45,tip:2.14,root:-4.1},
} as const;
// The walking guide and the handover use the same local hull envelopes.
type Rect=readonly [number,number,number,number]; // min/max x, min/max z in vehicle space
export type WalkBody={pose:Vehicle;cos:number;sin:number;boxes:readonly Rect[]};
const {tank,jet}=footBody;
const hull:Record<Ride,readonly Rect[]>={
  tank:[[-tank.side,tank.side,-tank.along,tank.along]],
  jet:[[-jet.body,jet.body,-jet.length,jet.length],[-jet.wing,jet.wing,jet.root,jet.tip],[-jet.tail,jet.tail,-jet.length,jet.root]],
};
const inBox=(x:number,z:number,b:Rect,pad:number)=>x>b[0]-pad&&x<b[1]+pad&&z>b[2]-pad&&z<b[3]+pad;
const eps=1e-6;
function crosses(ax:number,az:number,bx:number,bz:number,r:Rect,pad:number){
  const minX=r[0]-pad,maxX=r[1]+pad,minZ=r[2]-pad,maxZ=r[3]+pad;
  const x=bx-ax,z=bz-az;
  let lo=0,hi=1;
  if(Math.abs(x)<eps){if(ax<=minX||ax>=maxX)return false;}
  else{
    const l=(minX-ax)/x,h=(maxX-ax)/x;
    lo=Math.max(lo,Math.min(l,h));hi=Math.min(hi,Math.max(l,h));
    if(lo>hi)return false;
  }
  if(Math.abs(z)<eps){if(az<=minZ||az>=maxZ)return false;}
  else{
    const l=(minZ-az)/z,h=(maxZ-az)/z;
    lo=Math.max(lo,Math.min(l,h));hi=Math.min(hi,Math.max(l,h));
  }
  return lo+eps<hi;
}
function walkBody(pose:Vehicle):WalkBody{return {pose,cos:Math.cos(pose.yaw),sin:Math.sin(pose.yaw),boxes:hull[pose.kind]};}
export function clearWalkSegment(a:Point,b:Point,bodies:readonly WalkBody[],pad=0){
  for(const {pose,cos,sin,boxes} of bodies){
    const ax=a.x-pose.x,az=a.z-pose.z,bx=b.x-pose.x,bz=b.z-pose.z;
    const x0=ax*cos-az*sin,z0=ax*sin+az*cos,x1=bx*cos-bz*sin,z1=bx*sin+bz*cos;
    for(const box of boxes){
      // If already touching a wing, permit the first step out of its buffer
      // but never allow crossing the actual collision body.
      const clearance=inBox(x0,z0,box,pad)||inBox(x1,z1,box,pad)?0:pad;
      if(crosses(x0,z0,x1,z1,box,clearance))return false;
    }
  }
  return true;
}
export const walkBodies=(rides:GroundState["rides"]):WalkBody[]=>[walkBody(rides.tank),walkBody(rides.jet)];

// Clearance surrounds the displayed body only. The jet's forward entrance
// sits ahead of the wide wing; walking beside the nose must remain possible.
function inside(p:Point,v:Vehicle){
  const x=p.x-v.x,z=p.z-v.z,c=Math.cos(v.yaw),s=Math.sin(v.yaw);
  const side=Math.abs(x*c-z*s),along=x*s+z*c;
  const {tank,jet}=footBody;
  if(v.kind==='tank')return side<tank.side&&Math.abs(along)<tank.along;
  return Math.abs(along)<jet.length&&(side<jet.body||(along<jet.tip&&along>jet.root&&side<jet.wing)||(along<=jet.root&&side<jet.tail));
}
const halfX={tank:2.02,jet:5.22},halfZ={tank:4.2,jet:6.72};
function tooClose(a:Vehicle,b:Vehicle){
  if(distance(a,b)>14)return false;
  const s=Math.abs(Math.sin(a.yaw-b.yaw)),c=Math.abs(Math.cos(a.yaw-b.yaw));
  function separated(v:Vehicle,other:Vehicle){
    const dx=v.x-other.x,dz=v.z-other.z,co=Math.cos(v.yaw),si=Math.sin(v.yaw);
    return Math.abs(dx*co-dz*si)>halfX[v.kind]+halfX[other.kind]*c+halfZ[other.kind]*s+.16
      ||Math.abs(dx*si+dz*co)>halfZ[v.kind]+halfX[other.kind]*s+halfZ[other.kind]*c+.16;
  }
  return !(separated(a,b)||separated(b,a));
}
function door(v:Vehicle,side:1|-1){
  return v.kind==='tank'?toWorld(v,2.75*side,.12):toWorld(v,2.5*side,3.26);
}
export const rangeRide=(r:Ride)=>r==='jet'?'tank':'jet';

export class GroundState {
  gear:CrewGear='vest';
  choosing=true;
  foot:Pose={x:0,z:-11.5,yaw:0};
  rides={tank:parked('tank'),jet:parked('jet')};
  active:Ride|null=null;
  transfer:Transfer|null=null;
  walkSpeed=0;
  private vx=0;
  private vz=0;
  private side:1|-1=-1;
  private trip=0;
  qualified=false;
  district:DistrictYard|null=null;
  startDistrict(){
    this.district=new DistrictYard();
    this.rides.tank.x=40;this.rides.tank.z=0;this.foot={x:36.95,z:.12,yaw:0};this.view=0;
  }
  /** The first grounded substep, not where the trainer has rolled by the next frame. */
  lastJetTouchdown:Point|null=null;
  badges={tank:false,jet:false};
  // View heading during free walk; during a drive it is an orbit offset.
  view=0;
  pitch=0;
  returning=false;
  blocked=false;

  reset(){
    const gear=this.gear;
    Object.assign(this,new GroundState());
    this.gear=gear;
  }
  exportCheckpoint():ParkedCheckpoint|null{
    if(this.choosing||this.active||this.transfer||!this.canStand(this.foot))return null;
    const {tank,jet}=this.rides;
    if(tank.y||tank.speed||tank.turn||jet.y||jet.speed||jet.turn)return null;
    return {foot:{...this.foot},view:this.view,pitch:this.pitch,rides:{tank:{...tank},jet:{...jet}},badges:{...this.badges}};
  }
  resumeCheckpoint(stop:ParkedCheckpoint){
    this.reset();
    this.choosing=false;
    this.foot={...stop.foot};this.view=stop.view;this.pitch=stop.pitch;
    this.rides={tank:{...stop.rides.tank},jet:{...stop.rides.jet}};this.badges={...stop.badges};
  }
  outfit(gear:CrewGear){
    if(this.choosing)this.gear=gear;
  }
  begin(){
    if(this.choosing){this.choosing=false;this.halt();}
  }
  changeGear(){
    if(this.active||this.transfer)return;
    this.choosing=true;this.halt();
  }
  halt(){
    this.walkSpeed=this.vx=this.vz=0;
  }
  look(dx:number,dy:number){
    if(this.transfer||!Number.isFinite(dx+dy))return;
    this.view=turnDelta(this.view-dx,0);
    this.pitch=clip(this.pitch+dy,-.16,.65);
  }
  inBody(p:Point){return inside(p,this.rides.tank)||(!this.district&&inside(p,this.rides.jet));}
  canStand(p:Point){
    return Math.hypot(p.x,p.z)<=limit&&!this.inBody(p)&&(!this.district||this.district.clear(p,districtBody(false)));
  }
  entrances(kind?:Ride):Gate[]{
    const doors:Gate[]=[];
    if(this.active||this.transfer||this.choosing)return doors;
    for(const v of [this.rides.tank,this.rides.jet]){
      if((kind&&v.kind!==kind)||(this.district&&v.kind!=='tank')||v.y>0||v.speed!==0)continue;
      for(const side of [-1,1] as const){
        const p=door(v,side);
        if(!this.canStand(p))continue;
        doors.push({...p,kind:v.kind,side,distance:distance(p,this.foot)});
      }
    }
    return doors;
  }
  closest(kind?:Ride):Gate|null {
    let best:Gate|null=null;
    for(const gate of this.entrances(kind))if(!best||gate.distance<best.distance)best=gate;
    return best;
  }
  boardingGate(kind?:Ride):Gate|null {
    const close=this.entrances(kind).filter(gate=>gate.distance<=boardRadius);
    if(!close.length)return null;
    const bodies=walkBodies(this.rides);
    let best:Gate|null=null;
    for(const gate of close)if((!best||gate.distance<best.distance)&&clearWalkSegment(this.foot,gate,bodies))best=gate;
    return best;
  }
  get canLeave(){
    if(!this.active||this.transfer)return false;
    const v=this.rides[this.active];
    return v.y===0&&Math.abs(v.speed)<.22&&Math.abs(v.turn)<.09;
  }
  /** State, not HUD text, owns eligibility. There is no airborne dismount. */
  swap(preferred?:Ride){
    if(this.choosing||this.transfer)return false;
    const enter=!this.active;
    let ride:Vehicle;
    if(enter){
      const gate=this.boardingGate(preferred);
      if(!gate)return false;
      ride=this.rides[gate.kind];
      this.side=gate.side;
      if(ride.kind==='jet')this.lastJetTouchdown=null;
      this.qualified=false;this.trip=0;
    }else{
      if(!this.canLeave)return false;
      ride=this.rides[this.active!];
      if(!this.canStand(door(ride,this.side)))this.side=this.side===1?-1:1;
      if(!this.canStand(door(ride,this.side)))return false;
      ride.speed=ride.turn=0;
    }
    const p=door(ride,this.side);
    const outside=enter?{...this.foot}:{...p,yaw:ride.yaw};
    const seat=toWorld(ride,0,ride.kind==='tank'?.12:2.78);
    this.transfer={kind:ride.kind,enter,t:0,outside,seat};
    this.halt();
    this.returning=this.blocked=false;
    return true;
  }
  get boarding(){
    const t=this.transfer;
    return t?ease(t.enter?t.t:1-t.t):this.active?1:0;
  }
  /** Smooth hand-over: approach surface first, then step up and lean inside. */
  get avatar(){
    const tr=this.transfer;
    if(!tr)return {...this.foot,y:0,visible:!this.active};
    const k=this.boarding,ride=this.rides[tr.kind];
    const edge=door(ride,this.side);
    const step=ease(clip(k/.34,0,1)),climb=ease(clip((k-.28)/.72,0,1));
    const lerp=(a:number,b:number,c:number)=>(a+(b-a)*step)*(1-climb)+c*climb;
    const face=ride.yaw-this.side*Math.PI/2;
    return {x:lerp(tr.outside.x,edge.x,tr.seat.x),z:lerp(tr.outside.z,edge.z,tr.seat.z),
      yaw:tr.outside.yaw+turnDelta(face,tr.outside.yaw)*step+turnDelta(ride.yaw,face)*climb,
      y:(tr.kind==='tank'?1.43:2.05)*climb+.5*Math.sin(Math.PI*climb),visible:k<.91};
  }
  step(c:FootControl,dt:number){
    if(this.choosing||!Number.isFinite(dt))return;
    let left=clip(dt,0,.12);
    this.blocked=false;
    while(left>1e-7){
      const h=Math.min(1/60,left);left-=h;
      this.district?.tick(h);
      if(this.transfer){
        const t=this.transfer;
        t.t=Math.min(1,t.t+h/1.16);
        if(t.t===1){
          if(t.enter){this.active=t.kind;this.view=0;}
          else{
            if(this.qualified)this.badges[t.kind]=true;
            this.active=null;
            this.foot={...t.outside};this.view=t.outside.yaw;
          }
          this.pitch=0;this.transfer=null;
        }
        continue;
      }
      if(!this.active){
        const f=unit(c.forward),r=unit(c.right);
        const scale=(c.run?7.7:3.45)/Math.max(1,Math.hypot(f,r));
        const co=Math.cos(this.view),si=Math.sin(this.view);
        this.vx=approach(this.vx,(si*f-co*r)*scale,h*32);
        this.vz=approach(this.vz,(co*f+si*r)*scale,h*32);
        const x=this.foot.x+h*this.vx,z=this.foot.z+h*this.vz;
        // Opening is driven by an actual attempted move, never by checking UI or camera.
        if(this.district&&(this.vx||this.vz))this.district.clear({x,z},districtBody(false),true);
        if(this.canStand({x,z:this.foot.z}))this.foot.x=x;else this.vx=0;
        if(this.canStand({x:this.foot.x,z}))this.foot.z=z;else this.vz=0;
        this.walkSpeed=Math.hypot(this.vx,this.vz);
        if(this.walkSpeed>.08)this.foot.yaw+=turnDelta(Math.atan2(this.vx,this.vz),this.foot.yaw)*(1-Math.exp(-15*h));
      }else this.drive(this.rides[this.active],c,h);
      if(this.district){
        const ride=this.active?this.rides[this.active]:null;
        this.district.visit(ride??this.foot,ride?Math.abs(ride.speed)<.20&&Math.abs(ride.turn)<.09:this.walkSpeed<.16,h);
      }
    }
  }
  private drive(v:Vehicle,c:FootControl,h:number){
    const jet=v.kind==='jet',thrust=unit(c.forward),steer=unit(c.right),up=unit(c.lift);
    const oldX=v.x,oldZ=v.z,oldAngle=v.yaw;
    const wasAirborne=jet&&v.y>0;
    let turn=-steer*(jet?.93:1.4);
    // The sky lane curves around the yard rather than wrapping from one edge to another.
    if(jet&&v.y>0){
      const edge=Math.hypot(v.x,v.z);
      this.returning=edge>300||(this.returning&&edge>254);
      if(this.returning)turn=clip(3*turnDelta(Math.atan2(-v.x,-v.z),v.yaw),-1.2,1.2);
    }else this.returning=false;
    v.turn=approach(v.turn,turn,h*6);
    v.yaw=turnDelta(v.yaw+v.turn*h,0);
    if(jet){
      const airborne=v.y>0;
      const descending=up<-.2||thrust<-.35;
      const target=thrust>0?Math.max(airborne?16:0,thrust*49):airborne?descending?16:Math.max(16,v.speed):0;
      v.speed=approach(v.speed,target,h*(thrust<0?22:thrust>0?11:7));
      const rise=up>.2&&v.speed>14?8:0;
      v.lift=approach(v.lift,descending?-10:rise,h*23);
      const newHeight=clip(v.y+v.lift*h,0,67);
      if(newHeight<5.2&&tooClose(v,this.rides.tank)){
        // Don't descend through a parked vehicle; move beyond it first.
        if(v.y>=5.2){v.lift=0;this.blocked=true;}
      }else v.y=newHeight;
      if(v.y===0||v.y===67)v.lift=0;
      if(v.y>4)this.qualified=true;
    }else v.speed=approach(v.speed,thrust*(thrust<0?6:14),h*(thrust===0?15:9));
    v.x+=Math.sin(v.yaw)*v.speed*h;v.z+=Math.cos(v.yaw)*v.speed*h;
    if(!jet&&this.district&&!this.district.clear(v,districtBody(true,v.yaw),Math.abs(v.speed)>.001)){
      v.x=oldX;v.z=oldZ;v.yaw=oldAngle;v.speed=0;v.turn=0;this.blocked=true;
    }
    if(Math.hypot(v.x,v.z)>limit-9||(!this.district&&v.y<5.2&&tooClose(v,this.rides[rangeRide(v.kind)]))){
      v.x=oldX;v.z=oldZ;
      if(v.y<5.2&&tooClose(v,this.rides[rangeRide(v.kind)])){v.yaw=oldAngle;v.turn=0;}
      v.speed=0;this.blocked=true;
    }
    if(jet){
      if(v.y>0)this.lastJetTouchdown=null;
      else if(wasAirborne)this.lastJetTouchdown={x:v.x,z:v.z};
    }
    this.trip+=Math.hypot(v.x-oldX,v.z-oldZ);
    if(!jet&&this.trip>=8)this.qualified=true;
  }
}
