import {kph,STEP} from './pace';
export type Arrival={distance:number;quantum:number;guided:boolean};
export class TripLedger {
 private quanta=0;
 private wall=0;
 private distance=0;
 private mode:null|'manual'|'guided'=null;
 private departed=false;
 get arrived(){return this.mode!==null;}
 reset(){this.quanta=0;this.wall=0;this.distance=0;this.mode=null;this.departed=false;}
 // Measure an active viewing frame only. Background/pause never calls this.
 // Capture the model's first arrival, not the viewer's next DOM refresh.
 frame(wall:number,steps:number,distance:number,arrival?:Arrival){
  if(this.arrived||wall<=0)return;
  this.departed||=steps>0;
  const used=arrival?.quantum??steps;
  this.quanta+=used;
  this.wall+=wall*(arrival&&steps>0?used/steps:1);
  this.distance=arrival?.distance??distance;
  if(arrival)this.mode=arrival.guided?'guided':'manual';
 }
 snapshot(){
  const sim=this.quanta*STEP;
  return {departed:this.departed,mode:this.mode,elapsedGame:sim,elapsedWall:this.wall,
          kilometers:this.distance/1000,avgKph:kph(sim>0?this.distance/sim:0)};
 }
}
export function duration(seconds:number){
 const s=Math.floor(seconds+1e-7), h=Math.floor(s/3600), m=Math.floor(s/60)%60;
 return (h?h+'时 ':'')+m+'分 '+String(s%60).padStart(2,'0')+'秒';
}
