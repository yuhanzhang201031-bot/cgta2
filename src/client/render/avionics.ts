/** Display-only avionics for the local cockpit. Everything here is derived from
 * the local aircraft state the game already simulates (speed, height, velocity,
 * attitude, throttle, afterburner, gear, air brake) plus the published engine
 * data in ext/engines. Nothing is sent anywhere and nothing feeds back into the
 * simulation. No target, contact, range or weapon state is read.
 *
 * Values that the game does not simulate directly are estimated and named so:
 * - load factor (G) is measured from the change of the velocity vector between
 *   frames (plus gravity) along the aircraft's own up axis;
 * - angle of attack follows the game's own lift rule (lift available grows with
 *   (speed / stall speed)², see shared/physics.ts) scaled by each type's
 *   published maximum AoA, plus the sink angle the game does simulate;
 * - engine rpm, temperature, nozzle and fuel flow follow the engine thread's
 *   spool and afterburner model (ext/engines/enginePerf.js);
 * - fuel is the reference half-fuel load the game's tuning is built on. The game
 *   does not burn fuel, so the gauge does not drain. */
import * as T from 'three';
import {VEHICLES} from '../../shared/vehicles';
import {BY_ID} from '../ext/engines/engineData.js';
import {spoolStep,abStep,atmosphere} from '../ext/engines/enginePerf.js';
import {CW_ENGINES} from './galleryCabinColdWar';
import {HERITAGE_ENGINES} from './heritageCabins';

export type FlightIn=Readonly<{
 speed:number;y:number;yaw:number;pitch:number;roll:number;thr:number;gear:boolean;hook?:boolean;
 vx?:number;vy?:number;vz?:number;q?:T.Quaternion;mach?:number;ab?:boolean;brk?:boolean;onGround?:boolean;sink?:number;
 /** radians: measured angle of attack when the flight model simulates one (solo practice physics model) */ aoa?:number;
}>;
export type Avio={
 /** m/s: the game speed is true airspeed; indicated = true × √σ (standard atmosphere) */ ias:number;tas:number;mach:number;vs:number;
 /** degrees */ aoa:number;g:number;gMax:number;gMin:number;
 /** per engine, % */ rpm:number[];egt:number[];noz:number[];
 /** kg/h, all engines */ ff:number;fuel:number;fuelCap:number;engines:number;
 ab:boolean;brk:boolean;ground:boolean;
 /** flight path angle and drift (radians) for HUD velocity vector */ fpa:number;drift:number;
 /** metres above the ground, deck or sea below (radio altimeter), set by FlightPanel */ agl?:number;
 /** HUD helpers */ hasAB:boolean;tLimit:number;
};

/** Maximum usable angle of attack per type (deg), from public flight manuals and
 * type articles; rounded. Used to scale the AoA estimate. */
const AOA_MAX:Record<string,number>={
 f22:60,f35a:50,f15ex:30,f15a:30,f15c:30,f15e:30,f16c:25,f16a:25,f16b:25,f16d:25,fa18e:45,f14d:30,typhoon:35,rafale:32,
 gripen:35,m2000:29,su57:60,su35:60,su27:30,su27ub:30,su30sm:60,su33:30,j11b:30,j15:30,j16:30,mig31:20,j20:40,j35:40,
 j10c:30,su34:26,f4e:22,meteorf8:18,mirage3c:25,t4:18,h6k:14,h6n:14,tu22m:16,b1b:16,b2:15,b21:15,
 mig29:26,mig21:28,su25:20,a10:25,av8b:22,tornado:21,f117:18,f5e:24,viggen:24,kf21:30,
};
/** Exhaust/turbine temperature at MIL power (°C) per engine family, display only. */
const EGT_MIL:Record<string,number>={centrifugal:600,turbojet:690,turbojet_dry:640,lbtf_ab:900,lbtf_ab_hm:860,fadec_ab:950,lbtf_dry:780,mbtf:780,hbtf:820,pegasus:740};
/** Specific fuel consumption, kg per N per hour (dry / wet), by family; typical published values. */
const TSFC:Record<string,[number,number]>={centrifugal:[.11,.11],turbojet:[.095,.2],turbojet_dry:[.09,.09],lbtf_ab:[.078,.2],lbtf_ab_hm:[.08,.21],
 fadec_ab:[.074,.19],lbtf_dry:[.075,.075],mbtf:[.07,.07],hbtf:[.06,.06],pegasus:[.074,.074]};
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
const _q=new T.Quaternion(),_v=new T.Vector3(),_u=new T.Vector3();

export class Avionics{
 private id='';private eng?:any;private stall=50;private gLim=9;private aoaMax=25;
 private spool=0;private abT=0;private lastT=NaN;private lv=new T.Vector3();private haveV=false;
 private gf=1;private aoaF=0;
 readonly out:Avio={ias:0,tas:0,mach:0,vs:0,aoa:0,g:1,gMax:1,gMin:1,rpm:[],egt:[],noz:[],ff:0,fuel:0,fuelCap:1,engines:1,ab:false,brk:false,ground:false,fpa:0,drift:0,hasAB:false,tLimit:900};
 /** Choose the aircraft. Resets followers (G max/min) like a fresh sortie. */
 select(id:string,fallbackVid?:string){
  if(id===this.id)return;
  this.id=id;this.eng=BY_ID[id]??(CW_ENGINES[id]??HERITAGE_ENGINES[id]?{id,...(CW_ENGINES[id]??HERITAGE_ENGINES[id])}:undefined)??(fallbackVid?BY_ID[fallbackVid]:undefined);
  const def=(VEHICLES as Record<string,any>)[id]??(fallbackVid?(VEHICLES as Record<string,any>)[fallbackVid]:undefined);
  this.stall=def?.stall??50;this.gLim=this.eng?.g??def?.gmax??8;this.aoaMax=AOA_MAX[id]??25;
  const n=this.eng?.n??1,o=this.out;
  o.engines=n;o.rpm=new Array(n).fill(0);o.egt=new Array(n).fill(0);o.noz=new Array(n).fill(0);
  o.fuelCap=this.eng?.fuel??3000;o.fuel=o.fuelCap*.5;o.hasAB=!!this.eng?.ab;
  o.tLimit=(EGT_MIL[this.eng?.cls]??800)+60;o.gMax=1;o.gMin=1;
  this.lastT=NaN;this.haveV=false;this.gf=1;this.spool=0;this.abT=0;
 }
 /** Call every frame with the game clock (seconds). Cheap: a handful of vector ops. */
 update(f:FlightIn,time:number){
  const o=this.out,dt=Number.isFinite(this.lastT)?clamp(time-this.lastT,0,.25):0;this.lastT=time;
  const vx=f.vx??0,vy=f.vy??0,vz=f.vz??0,hasV=f.vx!==undefined&&!!f.q;
  const atm=atmosphere(Math.max(0,f.y));o.tas=Math.max(0,f.speed);o.ias=o.tas*Math.sqrt(atm.sigma);o.mach=f.mach??o.tas/atm.a;o.vs=f.vy??f.speed*Math.sin(f.pitch);
  o.ab=!!f.ab;o.brk=!!f.brk;o.ground=!!f.onGround;
  // load factor: (dv/dt + g·up_world) projected on the aircraft's up axis
  let n=1;
  if(hasV&&dt>1e-4&&this.haveV){
   _v.set(vx,vy,vz).sub(this.lv).divideScalar(dt);_v.y+=9.81;
   _u.set(0,1,0).applyQuaternion(f.q!);n=_v.dot(_u)/9.81;
  }else if(!hasV)n=Math.cos(f.roll)>.2?1/Math.max(.2,Math.cos(f.roll)):1;
  if(o.ground)n=1;
  if(hasV){this.lv.set(vx,vy,vz);this.haveV=true;}
  if(dt>0){const k=1-Math.exp(-dt/.18);this.gf+=(clamp(n,-4,12)-this.gf)*k;}
  o.g=this.gf;o.gMax=Math.max(o.gMax,o.g);o.gMin=Math.min(o.gMin,o.g);
  // AoA estimate from the game's lift rule and the simulated sink angle
  const V=Math.max(1,o.tas),need=clamp(this.gf*(this.stall/V)**2,0,1.4);
  const sinkA=Math.atan2(f.sink??0,V)*180/Math.PI;
  // The physics flight model gives the real AoA (post-stall too); the classic model only allows the estimate.
  const measured=f.aoa!==undefined&&Number.isFinite(f.aoa);
  const aoa=measured?f.aoa!*180/Math.PI:o.ground&&V<this.stall?0:need*this.aoaMax*.8+sinkA;
  if(dt>0)this.aoaF+=(aoa-this.aoaF)*(1-Math.exp(-dt/(measured?.08:.25)));
  o.aoa=measured?clamp(this.aoaF,-30,90):clamp(this.aoaF,-10,this.aoaMax*1.2);
  // flight path relative to the nose, for the HUD velocity vector
  if(hasV&&V>2){
   _q.copy(f.q!).invert();_v.set(vx,vy,vz).applyQuaternion(_q);
   o.fpa=Math.atan2(_v.y,Math.max(.1,_v.z));o.drift=Math.atan2(-_v.x,Math.max(.1,_v.z));
  }else{o.fpa=-o.aoa*Math.PI/180;o.drift=0;}
  // engines
  const e=this.eng,thr=clamp(f.thr,0,1);
  if(e&&dt>0){this.spool=spoolStep(e,this.spool,thr,dt);this.abT=abStep(e,this.abT,o.ab&&this.spool>.95?1:0,dt);}
  else if(!e){this.spool=thr;this.abT=o.ab?1:0;}
  const s=this.spool,ab=this.abT,cls=e?.cls??'lbtf_ab';
  const rpm=(cls==='centrifugal'?35:cls==='hbtf'?24:62)+(100-(cls==='centrifugal'?35:cls==='hbtf'?24:62))*s**.8+ab*1.5;
  const mil=EGT_MIL[cls]??800,egt=Math.round(350+(mil-350)*s**1.6+ab*25);
  // convergent nozzle: open at idle, closes toward MIL, opens again with reheat
  const noz=e?.ab?clamp(80*(1-s)**1.3+ab*95,0,100):clamp(30*(1-s),0,100);
  for(let k=0;k<o.engines;k++){o.rpm[k]=rpm+(k%2?.4:0);o.egt[k]=egt+(k%2?6:0);o.noz[k]=noz;}
  const [ts,tw]=TSFC[cls]??[.08,.2];
  const dryN=(e?.dry??60)*1000*(o.engines),wetN=(e?.ab??0)*1000*(o.engines);
  const thrustN=dryN*(.05+.95*s**1.5)+(wetN>0?(wetN-dryN)*ab:0);
  o.ff=Math.round(thrustN*(ab>.05?tw:ts));
  return o;
 }
}
