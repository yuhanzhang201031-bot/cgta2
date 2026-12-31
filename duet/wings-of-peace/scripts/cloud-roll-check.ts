// Check the actual instanced render matrices under the cockpit's rotation,
// including inverted passes and straight up/down; no WebGL mock renderer.
import * as T from 'three';
import { strict as a } from 'node:assert';
import { SkySystem } from '../src/client/render/sky';
import { cockpitEye } from '../src/client/airViewArt';

const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const seat=new T.Group(), cam=new T.PerspectiveCamera(), origin=v();
const body=new T.Quaternion(), bankRot=new T.Quaternion(), axis=v(0,0,1);
const clouds=[{x:150,y:1900,z:325,width:880,height:425,roll:0,speed:4},
 {x:14999,y:3400,z:124,width:1280,height:303,roll:-.069,speed:9},
 {x:-854,y:1690,z:-393,width:792,height:397,roll:.095,speed:4}];
const generated = clouds.map(c=>({...c,roll:new T.Quaternion().setFromAxisAngle(axis,c.roll)}));
const mesh=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial(),clouds.length);
const sky=Object.assign(Object.create(SkySystem.prototype),{
  scene:new T.Scene(),sun:new T.DirectionalLight(),sunDir:v(1,.5,0).normalize(),
  sky:{material:{uniforms:{}},position:v()},clouds:mesh,cloudData:generated,
  _m:new T.Matrix4(),_q:new T.Quaternion(),_roll:new T.Quaternion(),_p:v(),_s:v(),t:0,
}) as SkySystem;
const rad=T.MathUtils.degToRad;
let sampled=0,worstBank=0,worstLean=0,worstJump=0,time=0;
function step(yaw:number, pitch:number, roll:number, dt:number) {
  body.setFromEuler(new T.Euler(rad(pitch),rad(yaw),0,'YXZ')).multiply(bankRot.setFromAxisAngle(axis,rad(roll)));
  cockpitEye(cam.position,cam.quaternion,seat,body,0,0);
  const before=cam.quaternion.clone();
  sky.update(dt,cam,origin);time+=dt;
  a(cam.quaternion.equals(before),'cloud fix must not change the actual camera');
  const back=v(0,0,1).applyQuaternion(cam.quaternion);
  const result:T.Vector3[]=[];
  for(const [i,c] of clouds.entries()){
    const m=new T.Matrix4();mesh.getMatrixAt(i,m);
    a(m.elements.every(Number.isFinite));
    const x=v().setFromMatrixColumn(m,0), y=v().setFromMatrixColumn(m,1), z=v().setFromMatrixColumn(m,2);
    a(Math.abs(x.length()-c.width)<.001&&Math.abs(y.length()-c.height)<.001);
    a(z.distanceTo(back)<1e-5,'plane must stay camera-facing');
    a(Math.abs(x.normalize().dot(y.normalize()))<1e-5);
    a(m.determinant()>0,'UVs must not be mirrored');
    const p=v().setFromMatrixPosition(m);
    let px=c.x+(c.speed*time)%30000;if(px>15000)px-=30000;
    a(Math.abs(p.x-px)<.002&&p.y===c.y&&p.z===c.z,'unchanged drift and wrap');
    result.push(x);
    sampled++;
  }
  return result;
}
for(const yaw of [-151,-55,0,74,173])for(const pitch of [-72,-28,0,35,69]){
  const ref=step(yaw,pitch,0,0);
  for(let bank=-180;bank<=180;bank+=5){
    const observed=step(yaw,pitch,bank,1/60);
    for(let j=0;j<clouds.length;j++)worstBank=Math.max(worstBank,observed[j].distanceTo(ref[j]));
    worstLean=Math.max(worstLean,Math.abs(observed[0].y));
  }
}
for(const hz of [30,60,120])for(const sign of [-1,1]){
  let prev=step(20,60*sign,0,0)[0];
  for(let i=1;i<=2*hz;i++){
    const q=step(20,sign*(60+i/hz*30),(360*i/hz)%360,1/hz)[0];
    worstJump=Math.max(worstJump,q.angleTo(prev)*hz);
    prev=q;
  }
  for(let i=0;i<hz;i++)prev=step(20,120*sign,180,1/hz)[0];
  a(Math.abs(prev.y)<1e-4,'did not settle beyond vertical');
}
console.log({sampled,worstBank,worstLean,worstJumpRadiansPerSecond:+worstJump.toFixed(4)});
a(worstBank<.0001,'clouds bank with camera');
a(worstLean<.0001,'cloud tops do not stay horizontal');
a(worstJump<13,'puff spun on passing vertical');
