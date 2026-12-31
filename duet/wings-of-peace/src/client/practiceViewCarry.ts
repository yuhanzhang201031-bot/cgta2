// Transient presentation state of the unarmed local practice viewer. The new
// map / airframe gets its own checkpoint. Nothing here carries flight input,
// speed, position, or world-space heading from one scene to the other.
import type {FlightPracticeState} from './flightPracticeState';
import type {PracticeRegion} from './practiceFields';

export type PracticeViewCarry = {
  wide:boolean; cockpit:boolean; inspect:boolean; yaw:number; pitch:number; inspectDelta:number;
};
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
export function capturePracticeView(s:FlightPracticeState):PracticeViewCarry {
  return {wide:s.wide,cockpit:s.cockpit,inspect:s.inspectView,yaw:s.lookYaw,pitch:s.lookPitch,
    inspectDelta:s.inspectView?wrap(s.inspectBearing-s.state.yaw):0};
}
export function carryPracticeView(s:FlightPracticeState,v:PracticeViewCarry|undefined,hasSeat:boolean){
  if(!v)return;
  s.wide=v.wide; s.cockpit=v.cockpit&&hasSeat; s.inspectView=v.inspect;
  s.cameraYaw=s.state.yaw; s.inspectBearing=s.state.yaw+v.inspectDelta;
  s.lookYaw=v.yaw; s.lookPitch=v.pitch;
}
// replaceState never fires hashchange or adds a separate Back stop for each
// dropdown choice. Use only the actual, successfully constructed airframe.
export function recordPracticeRoute(region:PracticeRegion,vid:string){
  if(!/^[a-z0-9_]+$/.test(vid))return;
  try{
    const hash='#flight-practice/'+region+'/'+vid;
    if(location.hash!==hash)history.replaceState(history.state,'',location.pathname+location.search+hash);
  }catch{/* parent embeds and some file viewers do not allow local URL writes */}
}
