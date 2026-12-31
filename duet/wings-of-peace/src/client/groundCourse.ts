import type {GroundState,ParkedCheckpoint,Point,Ride} from './groundState';

export type GroundMode='free'|'inspection'|'landing'|'air-gates'|'survey'|'district';
export const groundModes=['free','inspection','landing','air-gates','survey','district'] as const;
export type InspectionPhase='tank'|'jet'|'complete';
export type CourseZone=Point & {w:number;d:number;ride:Ride;letter:'A'|'B';color:number};
export type InspectionResult={time:number;approach:number;tank:number;air:number};
export const courseZones:Readonly<Record<Ride,Readonly<CourseZone>>>={
  tank:{ride:'tank',letter:'A',color:0xffbf56,x:3.6,z:35,w:11,d:18},
  jet:{ride:'jet',letter:'B',color:0x81edd6,x:-7.25,z:125,w:24,d:118},
};
export function inCourseZone(p:Point,ride:Ride){
  const r=courseZones[ride];
  return Math.abs(p.x-r.x)<=r.w/2&&Math.abs(p.z-r.z)<=r.d/2;
}
export function courseTime(seconds:number){
  const hundredths=Math.max(0,Math.round(seconds*100));
  return Math.floor(hundredths/6000)+':'+String(Math.floor(hundredths/100)%60).padStart(2,'0')+'.'+String(hundredths%100).padStart(2,'0');
}

/** Observe ordinary solo handovers; only a requested retry restores an earlier parked checkpoint. */
export class InspectionCourse{
  phase:InspectionPhase='tank';
  elapsed=0;
  private approached:number|undefined;
  private parked:number|undefined;
  private previousRide:Ride|null=null;
  private rose=false;
  private checkpoint:ParkedCheckpoint|null=null;
  private retryAt=-Infinity;
  retries=0;
  touchedInZone=false;
  touchdownAttempted=false;
  result:InspectionResult|null=null;
  constructor(readonly bestBefore: number|null=null){}
  get count(){return this.phase==='tank'?0:this.phase==='jet'?1:2;}
  get best(){return this.result&&this.retries===0?Math.min(this.bestBefore??Infinity,this.result.time):this.bestBefore;}
  get record(){return this.retries===0&&!!this.result&&this.result.time<(this.bestBefore??Infinity);}
  get canRetryB(){return this.phase==='jet'&&!!this.checkpoint;}
  get justRetriedB(){return this.elapsed-this.retryAt<2.4;}
  get climbed(){return this.rose;}
  retryB(s:GroundState){
    if(!this.canRetryB||!this.checkpoint||s.choosing||s.transfer)return false;
    s.resumeCheckpoint(this.checkpoint);
    this.previousRide=null;this.rose=false;
    this.touchedInZone=this.touchdownAttempted=false;
    this.retryAt=this.elapsed;this.retries++;
    return true;
  }
  tick(s:GroundState,dt:number){
    if(this.phase==='complete'||s.choosing||!Number.isFinite(dt))return;
    this.elapsed+=Math.min(.12,Math.max(0,dt));
    if(s.transfer)return;
    const dismounted=this.previousRide&&!s.active;
    if(this.phase==='tank'){
      if(s.active==='tank'&&this.approached===undefined)this.approached=this.elapsed;
      if(dismounted&&this.previousRide==='tank'&&s.badges.tank&&inCourseZone(s.rides.tank,'tank')){
        // The generic eight-metre stamp alone does not finish this leg.
        this.checkpoint=s.exportCheckpoint();
        this.parked=this.elapsed;this.phase='jet';
      }
    }else if(this.phase==='jet'){
      if(s.active==='jet'){
        // Both landmarks are latched by the yard's physics substeps. Roll
        // after contact does not turn a missed approach into a valid landing.
        this.rose=s.qualified;
        const contact=s.lastJetTouchdown;
        this.touchdownAttempted=!!contact;
        this.touchedInZone=this.rose&&!!contact&&inCourseZone(contact,'jet');
      }
      if(dismounted&&this.previousRide==='jet'&&s.badges.jet&&this.touchedInZone&&inCourseZone(s.rides.jet,'jet')){
        const approach=this.approached??0,parked=this.parked??approach;
        this.result={time:this.elapsed,approach,tank:parked-approach,air:this.elapsed-parked};
        this.phase='complete';
      }
    }
    this.previousRide=s.active;
  }
}


export type LandingEntry='straight'|'offset';
export const landingEntries=['straight','offset'] as const;
export type LandingResult={contact:Point;parked:Point;contactInB:boolean;parkedInB:boolean};

/** Static debrief plot for the fictional training area. The goal box occupies
 * 66% of its width and 46% of its height. Pin extreme misses to the plot edge. */
export function landingMarker(p:Point){
  const z=courseZones.jet,dx=p.x-z.x,dz=p.z-z.z;
  const rawX=50+66*dz/z.d,rawY=50-46*dx/z.w;
  const pin=(v:number)=>Math.max(5,Math.min(95,v));
  return {left:pin(rawX),top:pin(rawY),clipped:rawX!==pin(rawX)||rawY!==pin(rawY),
    distance:Math.round(Math.hypot(dx,dz))};
}

/** An unscored, repeatable arcade approach. No timings or inspection records. */
export class LandingPractice{
  result:LandingResult|null=null;
  constructor(s:GroundState,readonly entry:LandingEntry){
    s.reset();
    s.begin();
    s.active='jet';
    // Both scenarios use identical controls. Only the starting position differs.
    Object.assign(s.rides.jet,{x:courseZones.jet.x-(entry==='offset'?18:0),z:48,y:20,speed:24});
    s.qualified=true;
  }
  tick(s:GroundState){
    if(this.result||s.active!=='jet'||!s.canLeave||!s.lastJetTouchdown)return;
    const contact={...s.lastJetTouchdown},parked={x:s.rides.jet.x,z:s.rides.jet.z};
    this.result={contact,parked,contactInB:inCourseZone(contact,'jet'),parkedInB:inCourseZone(parked,'jet')};
  }
}

export type AirGate=Readonly<Point & {y:number;halfX:number;halfY:number}>;
export const airGates:readonly AirGate[]=[
  {x:0,z:-15,y:26,halfX:13,halfY:9},
  {x:-39,z:66,y:26,halfX:13,halfY:9},
  {x:15,z:149,y:26,halfX:13,halfY:9},
];
type AirPoint=Point & {y:number};
export type AirCourseResult=Readonly<{time:number;gates:number;complete:boolean;crossings:readonly number[]}>;

/** Keep centisecond checkpoints so displayed splits add to the displayed result. */
export function airGateSplits(crossings:readonly number[]){
  return crossings.map((v,i)=>v-(crossings[i-1]??0));
}

export function crossAirGate(a:AirPoint,b:AirPoint,g:AirGate){
  if(![a.x,a.y,a.z,b.x,b.y,b.z].every(Number.isFinite)||a.z>=g.z||b.z<g.z)return null;
  const t=(g.z-a.z)/(b.z-a.z);
  const dx=(a.x+(b.x-a.x)*t-g.x)/g.halfX,dy=(a.y+(b.y-a.y)*t-g.y)/g.halfY;
  return dx*dx+dy*dy<=1?t:null;
}

/** Ordered floating markers in the unarmed arcade yard. No steering assist or shared scores. */
export class AirGatePractice{
  elapsed=0;
  count=0;
  result:AirCourseResult|null=null;
  private previous:AirPoint;
  private crossings:number[]=[];
  gateSplit(i:number){return this.crossings[i]===undefined?undefined:this.crossings[i]-(this.crossings[i-1]??0);}
  constructor(s:GroundState){
    s.reset();
    s.begin();
    s.active='jet';
    this.previous={x:0,z:-86,y:26};
    Object.assign(s.rides.jet,this.previous,{speed:25});
    s.qualified=true;
  }
  tick(s:GroundState,dt:number){
    if(this.result||s.choosing||s.active!=='jet'||s.transfer||!Number.isFinite(dt)||dt<=0)return;
    const g=airGates[this.count],b=s.rides.jet;
    const f=b.y>0?crossAirGate(this.previous,b,g):null;
    const elapsed=Math.min(dt,.12);
    this.previous={x:b.x,y:b.y,z:b.z};
    if(f!==null){
      const at=this.elapsed+f*elapsed;
      this.crossings.push(Math.round(at*100));
      if(++this.count===airGates.length){
        this.elapsed=at;
        this.result={time:at,gates:this.count,complete:true,crossings:[...this.crossings]};
        return;
      }
    }
    this.elapsed+=elapsed;
    if(b.y===0)this.result={time:this.elapsed,gates:this.count,complete:false,crossings:[...this.crossings]};
  }
}

export const surveyPosts=[
  {id:'A',x:-15,z:-16},
  {id:'B',x:0,z:-34},
  {id:'C',x:16,z:-23},
] as const;
export type SurveyId=(typeof surveyPosts)[number]['id'];
const surveyRadius=1.85;

/** No timer, boarding, simulated hazards or device permissions: make a note on foot. */
export class FieldSurvey{
  readonly logged=new Set<SurveyId>();
  get complete(){return this.logged.size===surveyPosts.length;}
  preferred:SurveyId|null=null;
  guide(s:GroundState){
    if(s.active||s.choosing||s.transfer)return null;
    const post=surveyPosts.find(p=>p.id===this.preferred&&!this.logged.has(p.id));
    return post?{...post,distance:Math.hypot(s.foot.x-post.x,s.foot.z-post.z)}:this.nearest(s);
  }
  nearest(s:GroundState){
    if(s.active||s.choosing||s.transfer)return null;
    let closest:null|{id:SurveyId;distance:number;x:number;z:number}=null;
    for(const post of surveyPosts){
      if(this.logged.has(post.id))continue;
      const distance=Math.hypot(s.foot.x-post.x,s.foot.z-post.z);
      if(!closest||distance<closest.distance)closest={...post,distance};
    }
    return closest;
  }
  canLog(s:GroundState, distance=this.guide(s)?.distance??Infinity){
    return distance<=surveyRadius&&s.walkSpeed<=.32;
  }
  log(s:GroundState){
    const post=this.guide(s);
    if(!post||!this.canLog(s,post.distance))return false;
    this.logged.add(post.id);
    if(this.preferred===post.id)this.preferred=null;
    return true;
  }
}
