import A from 'node:assert/strict';
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import * as T from 'three';
import {rotorCraft} from '../src/client/rotorCraft';
import {RotorState,rotorIdle,rotorPads} from '../src/client/rotorState';
import {OrthoStudy} from '../src/client/render/ortho';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{document:{createElement:()=>createCanvas(1,1)}});
const fixed=(s:RotorState,c:Partial<typeof rotorIdle>,n:number,deltaSeconds=1/60)=>{for(let i=0;i<n;i++)s.step({...rotorIdle,...c},deltaSeconds)};
for(const hz of [30,60,120]){
 const s=new RotorState(),dt=1/hz;
 fixed(s,{forward:1},hz,dt);A.equal(s.z,0);A(s.onGround);
 fixed(s,{lift:1},hz*2,dt);A(s.y>8&&!s.onGround);
 const y=s.y;fixed(s,{},hz*2,dt);A(s.vy===0&&s.y>y&&s.y<y+3);
 fixed(s,{turn:1},hz/2,dt);A(s.yaw>.5);
 s.yaw=0;
 for(const goal of [1,0] as const){
  const target=rotorPads[goal];
  for(let i=0;i<hz*10;i++){
   const fraction=(a:number,b:number)=>Math.max(-1,Math.min(1,(a-b)*.16));
   s.step({...rotorIdle,forward:fraction(target.z,s.z),side:fraction(target.x,s.x)},dt);
  }
  A(Math.hypot(s.x-target.x,s.z-target.z)<.8);
  while(s.y>2) s.step({...rotorIdle,lift:-.4},dt);
  while(s.y>0){
   for(let j=0;j<4&&s.y>0;j++)s.step({...rotorIdle,lift:-1},dt);
   for(let j=0;j<5&&s.y>0;j++)s.step(rotorIdle,dt);
  }
  A(!s.hardLanding);A.notEqual(s.goal,goal);if(goal===1)fixed(s,{lift:1},hz*2,dt);
 }
 A.equal(s.landings,2);s.reset();A.equal(s.landings,0);A(s.onGround);
 fixed(s,{lift:1},hz*3,dt);fixed(s,{lift:-1},hz*10,dt);A(s.hardLanding&&s.onGround);
}
const m=rotorCraft(),sheet=createCanvas(1400,660),ctx=sheet.getContext('2d');
ctx.fillStyle='#0b1927';ctx.fillRect(0,0,1400,660);
ctx.fillStyle='#85d9ce';ctx.font='bold 18px sans-serif';ctx.fillText('STEEL HORIZON   /   ROTOR PRACTICE',25,33);
ctx.fillStyle='#f3f6fa';ctx.font='bold 43px sans-serif';ctx.fillText('Lark H-2 · Civil trainer',25,89);
let triangles=0,meshes=0;
m.root.traverse(o=>{if(!(o instanceof T.Mesh))return;meshes++;const g=o.geometry,p=g.getAttribute('position');
 A(p.count>0);for(let i=0;i<p.count;i++) A(Number.isFinite(p.getX(i)+p.getY(i)+p.getZ(i)));
 triangles+=(g.index?.count??p.count)/3;});
A(meshes<=18&&triangles<27000);
const positions=[{az:.75,elev:.31},{az:2.1,elev:.42}];
for(const [i,pose] of positions.entries()){
 const f=createCanvas(656,475);m.rotor.rotation.y=i*.53; m.tailRotor.rotation.x=i*.42;
 new OrthoStudy(m.root,10,true).draw(f,{...pose,zoom:.84});
 const rgba=f.getContext('2d').getImageData(0,0,656,475).data;let painted=0;
 for(let j=3;j<rgba.length;j+=4) if(rgba[j]>0)painted++;
 A(painted>5500);
 const x=22+i*697;
 const shade=ctx.createLinearGradient(x,105,x+656,580);shade.addColorStop(0,'#496e83');shade.addColorStop(1,'#203545');
 ctx.fillStyle=shade;ctx.fillRect(x,111,656,476);ctx.drawImage(f,x,111);
 ctx.fillStyle='#e8f2f7';ctx.font='bold 18px sans-serif';ctx.fillText(i?'Tail rotor · second rotor pose':'Glazed cabin · rescue livery · skids',x+6,619);
}
if(process.argv[2])writeFileSync(process.argv[2],sheet.toBuffer('image/jpeg',91));
console.log({checkedRates:[30,60,120],testLandings:6,hardLandingChecks:3,meshes,triangles,viewChecks:2});
