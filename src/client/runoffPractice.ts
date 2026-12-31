/** Arcade-only runway excursion feedback. No structural or aircraft performance data. */
import {clamp} from '../shared/noise';
import type {World,Airfield} from '../shared/world';
import {Surf} from '../shared/world';
import {deckPoint} from './carrierPractice';

export function runoff(world:World,f:Airfield,x:number,z:number,speed:number,steer:number,dt:number,level:number) {
  const p=deckPoint(f,x,z);
  const margin=Math.max(Math.abs(p.side)-f.width*.5,Math.abs(p.along)-f.length*.5);
  const surf=world.surfAt(x,z);
  const paved=surf===Surf.Runway||surf===Surf.Road||surf===Surf.Urban;
  const rough=margin>1&&margin<150&&!paved&&world.groundAt(x,z)>.5;
  const snow=rough&&surf===Surf.Snow;
  const active=rough&&speed>7;
  if(!active) return {active:false,snow:false,level:Math.max(0,level-dt*.36),drag:0,fail:false,lean:0};
  const r=clamp((speed-13)/53,0,1), edge=clamp(margin/9,0,1);
  const next=clamp(level+dt*(r*r*(snow?.79:.61)*edge+Math.abs(steer)*r*.30-.12),0,1);
  return {active,snow,level:next,drag:dt*(snow?4.9:3.3)*(1+r)*edge,fail:next>=1,lean:(p.side<0?-1:1)*next};
}
