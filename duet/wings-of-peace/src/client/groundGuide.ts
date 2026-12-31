import {clearWalkSegment,walkBodies,type Gate,type GroundState,type Point,type Ride,type WalkBody} from './groundState';

/** Local walking guidance for the two parked, unarmed practice vehicles. */
export type WalkGuide={gate:Gate;points:readonly Point[];length:number};
const len=(p:Point,q:Point)=>Math.hypot(p.x-q.x,p.z-q.z);
function plan(s:GroundState,bodies:WalkBody[],gates:Gate[],pad:number){
  const nodes:Point[]=[{x:s.foot.x,z:s.foot.z},...gates];
  for(const {pose,boxes,cos,sin} of bodies)for(const box of boxes)
    for(const x of [box[0]-pad-.12,box[1]+pad+.12])for(const z of [box[2]-pad-.12,box[3]+pad+.12]){
      const p={x:pose.x+x*cos+z*sin,z:pose.z-x*sin+z*cos};
      if(!s.canStand(p))continue;
      nodes.push(p);
    }
  // At most 21 nodes. Each edge references the same envelopes as player
  // collision. Dijkstra once gives the best path to both sides of either ride.
  const n=nodes.length,d=Array(n).fill(Infinity),prev=Array(n).fill(-1),done=Array(n).fill(false);
  d[0]=0;
  let remaining=gates.length;
  for(let k=0;k<n&&remaining;k++){
    let j=-1,best=Infinity;
    for(let i=0;i<n;i++)if(!done[i]&&d[i]<best){j=i;best=d[i];}
    if(j<0)break;
    done[j]=true;
    if(j&&j<=gates.length)remaining--;
    for(let i=1;i<n;i++)if(!done[i]){
      const candidate=best+len(nodes[j],nodes[i]);
      if(candidate<d[i]&&clearWalkSegment(nodes[j],nodes[i],bodies,pad)){d[i]=candidate;prev[i]=j;}
    }
  }
  const results:Partial<Record<Ride,WalkGuide>>={};
  for(const [i,gate] of gates.entries()){
    if(!Number.isFinite(d[i+1])||d[i+1]>=(results[gate.kind]?.length??Infinity))continue;
    const path:Point[]=[];
    for(let j=i+1;j>=0;j=prev[j])path.push(nodes[j]);
    path.reverse();
    results[gate.kind]={gate,points:path,length:d[i+1]};
  }
  return results;
}
export function guideGroundRides(s:GroundState):Partial<Record<Ride,WalkGuide>>{
  if(s.active||s.transfer||s.choosing)return {};
  const gates=s.entrances();
  if(!gates.length)return {};
  const bodies=walkBodies(s.rides);
  const normal=plan(s,bodies,gates,.44);
  if(gates.some(g=>!normal[g.kind])){
    const wide=plan(s,bodies,gates,.08);
    return {...wide,...normal};
  }
  return normal;
}
