// Same debris load in cannon-es and Rapier (compat build): N dynamic boxes falling onto a plane and a static remnant.
import * as CANNON from 'cannon-es';
import RAPIER from '@dimforge/rapier3d-compat';
const N=+process.argv[2]||250, STAT=150, STEPS=360, dt=1/60;
function rng(s){return()=>(s=(s*16807)%2147483647)/2147483647}
function scene(r){const dyn=[],st=[];for(let i=0;i<N;i++)dyn.push({x:(r()-.5)*14,y:4+r()*20,z:(r()-.5)*10,hx:.25+r()*.9,hy:.15+r()*.4,hz:.25+r()*.9});for(let i=0;i<STAT;i++)st.push({x:-8+(i%15)*1.1,y:.6+Math.floor(i/15)*1.2,z:-6,hx:.5,hy:.55,hz:.3});return{dyn,st}}
function stats(a){a.sort((x,y)=>x-y);const s=a.reduce((p,c)=>p+c,0);return{avg:+(s/a.length).toFixed(3),p95:+a[Math.floor(a.length*.95)].toFixed(3),max:+a[a.length-1].toFixed(3)}}
{ const r=rng(7),{dyn,st}=scene(r);const w=new CANNON.World({gravity:new CANNON.Vec3(0,-9.81,0)});w.broadphase=new CANNON.SAPBroadphase(w);w.allowSleep=true;w.solver.iterations=6;
  w.addBody(new CANNON.Body({mass:0,shape:new CANNON.Plane(),quaternion:new CANNON.Quaternion().setFromEuler(-Math.PI/2,0,0)}));
  for(const b of st)w.addBody(new CANNON.Body({mass:0,shape:new CANNON.Box(new CANNON.Vec3(b.hx,b.hy,b.hz)),position:new CANNON.Vec3(b.x,b.y,b.z)}));
  const bodies=dyn.map(b=>{const B=new CANNON.Body({mass:b.hx*b.hy*b.hz*8*1800,shape:new CANNON.Box(new CANNON.Vec3(b.hx,b.hy,b.hz)),position:new CANNON.Vec3(b.x,b.y,b.z)});B.sleepSpeedLimit=.25;B.sleepTimeLimit=.6;w.addBody(B);return B});
  const t=[];for(let i=0;i<STEPS;i++){const a=performance.now();w.step(dt);t.push(performance.now()-a)}
  console.log(JSON.stringify({engine:'cannon-es 0.20.0',N,STAT,...stats(t),asleepAtEnd:bodies.filter(b=>b.sleepState===2).length}));}
{ await RAPIER.init(); const r=rng(7),{dyn,st}=scene(r);const w=new RAPIER.World({x:0,y:-9.81,z:0});w.integrationParameters.dt=dt;
  w.createCollider(RAPIER.ColliderDesc.cuboid(100,.1,100).setTranslation(0,-.1,0));
  for(const b of st)w.createCollider(RAPIER.ColliderDesc.cuboid(b.hx,b.hy,b.hz).setTranslation(b.x,b.y,b.z));
  const bodies=dyn.map(b=>{const rb=w.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(b.x,b.y,b.z));w.createCollider(RAPIER.ColliderDesc.cuboid(b.hx,b.hy,b.hz).setDensity(1800),rb);return rb});
  const t=[];for(let i=0;i<STEPS;i++){const a=performance.now();w.step();t.push(performance.now()-a)}
  console.log(JSON.stringify({engine:'rapier3d-compat 0.21.0',N,STAT,...stats(t),asleepAtEnd:bodies.filter(b=>b.isSleeping()).length}));}
