import {Vector3} from 'three';
import {clamp} from '../shared/noise';
import type {PhysState} from '../shared/physics';
import type {Lang} from './i18n';

const G=9.81;
type TelemetryState=Pick<PhysState,'q'|'vx'|'vy'|'vz'|'thr'|'onGround'|'crashed'>;

/** Display-only estimate from the arcade model's own motion. It does not
 * set any flight or damage limits, and its engine value is not rotor RPM. */
export class PracticeTelemetry{
 private last?:TelemetryState;
 private previous=new Vector3();
 private up=new Vector3();
 private apparent=new Vector3();
 private sample={load:1,output:0};
 frame(s:TelemetryState,dt:number){
   const valid=Number.isFinite(dt)&&dt>0&&dt<=.15;
   if(this.last!==s||!valid||s.onGround||s.crashed)this.sample.load=s.crashed?0:1;
   else{
     this.up.set(0,1,0).applyQuaternion(s.q);
     this.apparent.set(s.vx-this.previous.x,s.vy-this.previous.y,s.vz-this.previous.z)
       .multiplyScalar(1/dt);
     this.apparent.y+=G;
     const raw=this.apparent.dot(this.up)/G;
     if(Number.isFinite(raw))this.sample.load+=(clamp(raw,-12,12)-this.sample.load)*(1-Math.exp(-dt/.16));
   }
   this.previous.set(s.vx,s.vy,s.vz);this.last=s;
   this.sample.output=s.crashed?0:Math.round(100*clamp(s.thr,0,1));
   return this.sample;
 }
}

export function practiceTelemetryLabel(lang:Lang,t:{load:number;output:number}){
 const g=Math.abs(t.load)<.05?'0.0':t.load.toFixed(1);
 return lang==='zh-CN'?`游戏过载 ${g} g · 引擎 ${t.output}%`:
   lang==='ja'?`ゲーム荷重 ${g} g · 出力 ${t.output}%`:`Arcade load ${g} g · Engine ${t.output}%`;
}
