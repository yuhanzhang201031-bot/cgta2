/** CPU museum portraits + unarmed, local-only practice regression. No WebGL required. */
import A from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import * as T from 'three';
import {VEHICLES,AIRCRAFT} from '../src/shared/vehicles';
import {heritage,heritageChapters,heritageIds} from '../src/client/heritageCatalog';
import {localAircraft,deckReady,practiceAircraft} from '../src/client/flightRoster';
import {airSpec} from '../src/client/render/models_air';
import {airStudyModel,studyJets,studioPose,studioProjection,type StudyFocus} from '../src/client/render/airStudyMesh';
import {createModel,disposeModel} from '../src/client/render/models';
import {FlightPracticeState} from '../src/client/flightPracticeState';
import {buildPracticeWorld} from '../src/client/practiceFields';
import {panelStyle} from '../src/client/render/flightPanel';
import {setLang,t} from '../src/client/i18n';
import type {Input} from '../src/client/input';

const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
A.equal(new Set(studyJets).size,studyJets.length);
A.deepEqual([...studyJets].sort(),practiceAircraft.map(a=>a.id).sort());
A.deepEqual([...new Set(heritageIds.map(id=>heritage[id].chapter))],heritageChapters);
for(const locale of ['zh-CN','en','ja'] as const){
  setLang(locale,false);
  for(const k of heritageChapters){
    const key='fp.filter.'+k,label=t(key);
    A(!label.includes('fp.')&&label.includes(k==='heritage50'?'1950':'1960'));
  }
}
const map=buildPracticeWorld(true,'mist');
const ctl={brake:false,pitch:0,roll:0,yaw:0,steer:0,throttleAxis:0};
const inp={poll(){},takeActions:()=>[],c:ctl,consumeLook:()=>({dx:0,dy:0,w:0}),releaseAll:()=>Object.assign(ctl,{brake:false,pitch:0,throttleAxis:0})} as unknown as Input;
const views=['gallery','side','top','tail','front','nose','cheek','detail','belly'] as StudyFocus[];
const signatures=new Set<string>();
const sheet=createCanvas(1650,1288),ctx=sheet.getContext('2d');
ctx.fillStyle='#0c1724';ctx.fillRect(0,0,sheet.width,sheet.height);
ctx.fillStyle='#7dcdc6';ctx.font='bold 18px sans-serif';
ctx.fillText('STEEL HORIZON    /    HERITAGE COLLECTION',28,36);
const counts:Record<string,number[]>={};
let flights=0;
for(const [index,id] of heritageIds.entries()){
  const a=heritage[id],d=localAircraft[id],r=airSpec(d.shape.kind);
  A(d&&!VEHICLES[id]&&!AIRCRAFT.find(x=>x.id===id)&&!d.weapons.length&&!d.loadouts?.length&&!d.radar&&!d.flares&&!r.hp.length&&!deckReady(id));
  A.notEqual(r,airSpec('f16'));A.notEqual(r,airSpec('m2000'));
  A(panelStyle(id).analog);
  const m=createModel(id,'factory',true,false);
  A.equal(m.root.userData.air.appearance,id);
  A(m.cockpit&&m.gear&&m.cs.length&&m.lod.length&&m.lodFar.length);
  A(!m.stores||!m.stores.children.length);
  A.equal(m.flames.length,id==='meteorf8'?2:1);
  A.equal(!!r.stab,id==='meteorf8');
  m.root.updateMatrixWorld(true);
  m.root.traverse(o=>A(o.matrixWorld.elements.every(Number.isFinite)));
  const sizes=counts[id]=[m.lod[0],m.lodFar[0]].map(root=>{
    let tris=0;
    root.traverse(o=>{
      const g=(o as T.Mesh).geometry;if(!g)return;
      for(const attr of Object.values(g.attributes))A(attr.array.every(Number.isFinite));
      tris+=(g.index?.count??g.attributes.position.count)/3;
    });
    return tris;
  });
  A(sizes[0]<50000&&sizes[0]>sizes[1]&&sizes[1]>200&&sizes[1]<4500,id+' triangle budget '+sizes);
  disposeModel(m);
  for(const hz of [30,60,120]){
    const clock=new FlightPracticeState(map,d,inp);
    clock.reset('runway');ctl.pitch=1;ctl.throttleAxis=1;
    for(let i=0;i<30*hz&&clock.state.onGround&&!clock.state.crashed;i++)clock.frame(1/hz);
    A(clock.stage==='flying'&&!clock.state.crashed,id+' solo takeoff '+hz);
    clock.reset('approach');
    for(let i=0;i<25*hz&&!(clock.state.crashed||clock.stage==='stopped');i++){ctl.brake=clock.state.onGround;clock.frame(1/hz);}
    A(clock.landed&&!clock.state.crashed&&clock.stage==='stopped',id+' solo stop '+hz);
    flights++;
  }
  const model=airStudyModel(id,'factory','neutral');
  const x=28+index*812;
  ctx.fillStyle='#f1f7fd';ctx.font='bold 30px sans-serif';ctx.fillText(a.en,x,89);
  ctx.fillStyle='#8fbdc8';ctx.font='bold 18px sans-serif';ctx.fillText(index?'1960s   /   FRANCE':'1950s   /   BRITAIN',x,119);
  for(const [k,focus] of views.entries()){
    const w=k===0?781:384,h=k===0?308:189;
    const px=k===0?x:x+397*((k-1)%2),py=k===0?139:461+Math.floor((k-1)/2)*206;
    const f=createCanvas(w,h),camera={...studioPose(focus,true),zoom:.92,dx:0,dy:0,focus};
    model.model.draw(f,studioProjection(model,camera,w,h));
    const raw=f.getContext('2d').getImageData(0,0,w,h).data;
    let pixels=0;
    for(let i=3;i<raw.length;i+=4)if(raw[i]>16)pixels++;
    A(pixels>670,id+' '+focus+' empty region '+pixels);
    signatures.add(createHash('sha256').update(raw).digest('hex'));
    const g=ctx.createLinearGradient(px,py,px,py+h);
    g.addColorStop(0,'#445e73');g.addColorStop(1,'#1d3044');
    ctx.fillStyle=g;ctx.fillRect(px,py,w,h);ctx.drawImage(f,px,py);
    ctx.fillStyle='#e4f3fc';ctx.font='bold 12px sans-serif';ctx.fillText(focus.toUpperCase(),px+10,py+20);
  }
}
A.equal(signatures.size,views.length*heritageIds.length);
if(process.argv[2])writeFileSync(process.argv[2],sheet.toBuffer('image/jpeg',93));
console.log({models:studyJets.length,views:signatures.size,unarmedSoloFlights:flights,trianglesNearFar:counts});
