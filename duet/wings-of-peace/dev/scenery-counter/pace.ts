// Arcade scenery readout. A game second is the unit of simulated ground
// motion; the UI clock only determines how fast those seconds pass.
export const STEP=1/120;
export type Tempo=1|2|4;
export const readTempo=(n:number):Tempo=>n===2||n===4?n:1;
export const kph=(mps:number)=>Math.max(0,Math.round(3.6*(Number.isFinite(mps)?mps:0)));

export class ScenicClock {
 private remainder=0;
 private visibleMps=0;
 get measuredMps(){return this.visibleMps;}
 reset(){this.remainder=0;this.visibleMps=0;}
 // Step an identical number of fixed quanta in an equal amount of
 // simulated time, even if frames arrive differently in real time.
 update(wall:number,tempo:Tempo,inMotion:boolean,distance:()=>number,step:(dt:number)=>void){
   if(!inMotion){this.reset();return 0;}
   if(wall<=0)return 0;
   this.remainder+=Math.min(.075,wall)*tempo;
   const frames=Math.floor((this.remainder+1e-10)/STEP);
   if(!frames)return 0;
   this.remainder-=frames*STEP;
   const before=distance();
   for(let frame=0;frame<frames;frame++)step(STEP);
   this.visibleMps=Math.min(480,Math.max(0,(distance()-before)/(frames*STEP)));
   return frames;
 }
}
