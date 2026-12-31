// The nose must not hunt around the aim point after take-off (F-16C nodded 14 times in six seconds before V178).
import {buildWorld} from '../src/shared/world';import {MAP_BY_ID} from '../src/shared/maps';import {VEHICLES} from '../src/shared/vehicles';
import * as P from '../src/shared/physics';import {PhysicsFlight} from '../src/shared/flight/v165';import {Vector3} from 'three';
const w=buildWorld(MAP_BY_ID.pacific,false),af=w.airfields[0];
const K=1,DP=undefined,DR=undefined;const list=(Array.isArray(VEHICLES)?VEHICLES:Object.values(VEHICLES)) as any[];
const air=list.filter(d=>['jet','prop','bomber','heli'].includes(d.cls)&&d.stall!==undefined||d.cls==='jet');
function sim(def:any,mode:string){const g0=mode==='to';const x=g0?af.x-Math.sin(af.heading)*af.length*.45:0,z=g0?af.z-Math.cos(af.heading)*af.length*.45:0;
 const s=P.newState(def,x,g0?w.groundAt(x,z,50)+P.gearHeight(def):1500,z,af.heading);s.onGround=g0;s.gear=g0;if(!g0){s.speed=(def.maxSpeed??250)*.7;s.vx=Math.sin(af.heading)*s.speed;s.vz=Math.cos(af.heading)*s.speed;s.thr=.85}
 const pf=new PhysicsFlight(def,'half');const dt=1/60;let revP=0,revR=0,ap1=0,ar1=0,sp=0,sr=0,off0=0,settle=0,amp=0,mn=9,mx=-9;
 const dir=mode==='to'?new Vector3(Math.sin(af.heading)*Math.cos(.2),Math.sin(.2),Math.cos(af.heading)*Math.cos(.2)):mode==='up'?new Vector3(Math.sin(af.heading)*Math.cos(.25),Math.sin(.25),Math.cos(af.heading)*Math.cos(.25)):new Vector3(Math.sin(af.heading+.6),0.02,Math.cos(af.heading+.6));let air=0;
 for(let i=0;i<60*14;i++){const inp:any=P.newInput();const a=P.airAutopilot(s,dir);
  inp.pitch=a.pitch;inp.roll=a.roll;inp.yaw=a.yaw;if(!s.onGround&&K>0)(pf as any).calm?(pf as any).calm(inp,dt,DP,DR):0;
  if(!s.onGround&&K>0&&!(pf as any).calm){const q=pf.body.w as any;inp.pitch=Math.max(-1,Math.min(1,a.pitch*K-DP*q.y));inp.roll=Math.max(-1,Math.min(1,a.roll-DR*q.x))}
  inp.throttle=1;inp.ab=g0;const p0=s.pitch,r0=s.roll;if(pf.owns(s,inp))pf.step(s,inp,dt,w);else{pf.release();P.stepAir(s,inp,def,dt,w)}
  if(!s.onGround)air+=dt;if(s.crashed)return 'CRASH';const f=P.forwardOf(s.q,new Vector3());const off=Math.acos(Math.min(1,f.dot(dir.clone().normalize())));if(off>.02)settle=air;
  if(air>4&&air<10){const a=Math.sign(+(s.pitch-p0).toFixed(5));if(a&&a!==sp){revP++;sp=a}const b=Math.sign(+(s.roll-r0).toFixed(5));if(b&&b!==sr){revR++;sr=b}mn=Math.min(mn,s.pitch);mx=Math.max(mx,s.pitch)}}
 return [revP,revR,((mx-mn)*57).toFixed(1),settle.toFixed(1)].join('/')}
let bad=0;for(const d of air)for(const m of ['to','up']){const r=sim(d,m);if(r==='CRASH'||+r.split('/')[0]>3){bad++;console.log(d.id,m,r)}}
console.log(bad?bad+' unsteady':'nose steady: '+air.length+' aircraft');process.exit(bad?1:0);
