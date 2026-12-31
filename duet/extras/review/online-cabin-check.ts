// Online path: own seat of every online-roster aircraft, as hud.ts now passes it (no transport.local gate).
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import * as T from 'three';
import {AIRCRAFT} from '../src/shared/vehicles';
import {createModel,disposeModel} from '../src/client/render/models';
import {FlightPanel,panelStyle,PANEL_ID} from '../src/client/render/flightPanel';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)},matchMedia:()=>({matches:false})});
const fl={speed:235,y:1570,yaw:1.2,pitch:.16,roll:.34,thr:.72,gear:false,vx:0,vy:0,vz:235,q:new T.Quaternion(),mach:.7,ab:false,brk:false,onGround:false,sink:0};
const res:string[]=[];let bad=0;
for(const detail of [0,1] as const){
 const panels=new FlightPanel();panels.interiorDetail=detail;
 for(const def of AIRCRAFT){
  const m=createModel(def.id,'factory',true);
  const before=new Set<T.Object3D>();m.root.traverse(o=>before.add(o));
  assert.ok(m.cockpit,def.id+' cockpit');
  for(let i=0;i<5;i++)panels.show(m.root,panelStyle(def.id,'factory'),fl,1+i*.06,false,undefined,{id:def.id,seat:m.cockpit!,hinge:m.canopyHinge});
  const panel=m.root.getObjectByName(PANEL_ID)!;
  let hud=0,interior=0;m.root.traverse(o=>{if(o.name==='gallery-hud')hud++;if(o.name.startsWith('cockpit-interior:'))interior++;});
  const ok=!panel.visible&&panels.hasHud===(hud>0);
  if(!ok)bad++;
  if(detail===0)res.push(`${def.id}: newCabin=${!panel.visible} hud=${hud} interior=${interior} hasHud=${panels.hasHud}`);
  panels.hide();
  const left:string[]=[];m.root.traverse(o=>{if(!before.has(o))left.push(o.name);});
  if(left.length){bad++;res.push(def.id+' LEFT '+left.slice(0,4).join(','));}
  assert.ok(panel.visible,def.id+' old panel restored');
  disposeModel?.(m as any);
 }
}
console.log(res.join('\n'));console.log(bad?`FAIL ${bad}`:'online cockpit: all passed');process.exitCode=bad?1:0;
