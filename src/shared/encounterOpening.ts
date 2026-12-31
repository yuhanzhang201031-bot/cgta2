/** Offline-only arcade accessibility. Holds the entire NPC/goal schedule,
 * not individual actions or any weapon/vehicle behavior. */
export const ENCOUNTER_OPENING_CHOICES=[0,15,30] as const;
export function openingPreset(value:unknown):number{
  const n=typeof value==='string'?Number(value):value;
  return n===15||n===30?n:0;
}
export class EncounterOpening {
  private deployed=false;
  private elapsed=0;
  readonly seconds:number;
  constructor(seconds:number){this.seconds=openingPreset(seconds);}
  get waiting(){return !this.deployed;}
  get remaining(){return Math.max(0,Math.ceil(this.seconds-this.elapsed-1e-8));}
  noteDeployment(){this.deployed=true;}
  reset(){this.deployed=false;this.elapsed=0;}
  /** Advances only with the actual local scene, not loading or wall time. */
  holdStep(dt:number){
    if(!this.deployed)return true;
    if(this.remaining===0)return false;
    this.elapsed=Math.min(this.seconds,this.elapsed+dt);
    return true;
  }
}
