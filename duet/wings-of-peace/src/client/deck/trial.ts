/** Turn-based card table; no aiming, no exposure of physical game parameters. */
import {Volley,play,type Side} from './catalog';
const ROUNDS=[[150,70],[60,210],[210,80],[90,120],[170,110],[100,190],[190,100],[110,170],[120,90],[80,210],[210,60],[70,150]];
export const totalTurns=ROUNDS.length;
export class Trial {
 turn=0;
 bonus=0;shield=0;spent=0;
 history:{side:Side|'skip';gain:number;round:number}[]=[];
 constructor(public hand:Volley){}
 get t(){return this.turn*5;}
 get done(){return this.turn>=totalTurns;}
 get pair(){return ROUNDS[this.turn]??[0,0];}
 ready(s:Side){return this.hand.wait(s,this.t)<=0&&this.hand.remaining[s]&&!this.done;}
 act(s:Side|'skip'){
  if(this.done||s!=='skip'&&!this.ready(s))return false;
  const [out,inc]=this.pair;
  const gain=s==='surf'?play(this.t,out,false,this.hand).extra:s==='sky'?play(this.t,inc,true,undefined,this.hand).saved:0;
  if(s==='surf')this.bonus+=gain;if(s==='sky')this.shield+=gain;
  if(s!=='skip')this.spent++;
  this.history.push({side:s,gain,round:++this.turn});
  return true;
 }
}
