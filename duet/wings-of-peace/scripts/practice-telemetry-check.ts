import {strict as a} from 'node:assert';
import {Quaternion,Vector3} from 'three';
import {PracticeTelemetry,practiceTelemetryLabel} from '../src/client/practiceTelemetry';
const live={q:new Quaternion(),vx:1,vy:0,vz:0,thr:.74,onGround:true,crashed:false};
const t=new PracticeTelemetry();
a.deepEqual({...t.frame(live,.02)},{load:1,output:74});
live.onGround=false;
for(let i=0;i<90;i++){live.vy+=9.81/60;t.frame(live,1/60);}
a.ok(Math.abs(t.frame({...live,q:new Quaternion(),thr:.13},.02).load-1)<1e-8,'new checkpoint does not spike');
const gain=[30,60,120].map(hz=>{
 const x=new PracticeTelemetry(),s={...live,vy:0};x.frame(s,1/hz);
 for(let i=0;i<hz;i++){s.vy+=9.81/hz;x.frame(s,1/hz);}
 s.vy+=9.81/hz;return x.frame(s,1/hz).load;
});
a.ok(gain.every(e=>e>1.995&&e<2.005));
const rev={...live,q:new Quaternion().setFromAxisAngle(new Vector3(0,0,1),Math.PI)};
for(let i=0;i<120;i++)t.frame(rev,1/60);
const inverted={...t.frame(rev,1/60)};a.ok(inverted.load<-.99);
a.ok(practiceTelemetryLabel('zh-CN',inverted).includes('游戏过载 -1.0 g'));
a.deepEqual({...t.frame({...rev,crashed:true},.02)},{load:0,output:0});
console.log({sameLoadAtRates:gain,inverted:inverted.load,checkpointNoSpike:true,hudOnly:true});
