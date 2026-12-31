import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import * as T from 'three';
import {practiceCarriers} from '../src/client/carrierPractice';
import {carrierArt,disposeCarrier,showHook} from '../src/client/render/practiceCarrierArt';
import {practiceAircraft,deckReady} from '../src/client/flightRoster';
import {airStudyModel,studioProjection,studioPose,type StudyFocus,type SurfaceStudy} from '../src/client/render/airStudyMesh';
import {OrthoStudy} from '../src/client/render/ortho';
import {createModel,disposeModel} from '../src/client/render/models';
import {FlightPanel,panelStyle,PANEL_ID} from '../src/client/render/flightPanel';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const out=createCanvas(1480,1100),ctx=out.getContext('2d');
ctx.fillStyle='#0b1521';ctx.fillRect(0,0,out.width,out.height);
ctx.font='bold 22px sans-serif';ctx.fillStyle='#68cdc8';ctx.fillText('STEEL HORIZON  /  V33',36,37);
ctx.font='bold 40px sans-serif';ctx.fillStyle='#e9f8ff';ctx.fillText('Carrier practice & underside details',36,91);
const panels=new FlightPanel();
function insert(frame:any,col:number,row:number,name:string){
 const x=col*730+31,y=row*306+118;
 const grad=ctx.createLinearGradient(x,y,x+694,y+269);
 grad.addColorStop(0,'#263f54');grad.addColorStop(1,'#162635');
 ctx.fillStyle=grad;ctx.fillRect(x,y,688,258);
 ctx.drawImage(frame,x+5,y+1,678,256);
 ctx.fillStyle='#cae8f1';ctx.font='bold 18px sans-serif';ctx.fillText(name,x+7,y+283);
}
let moved=0;
for(const d of practiceAircraft){
 const m=createModel(d.id,'factory',true,false);
 const h=m.root.getObjectByName('practice-arrest-hook');
 assert.equal(!!h,deckReady(d.id));
 if(h){const start=h.rotation.x;showHook(m.root,1);assert(h.rotation.x<start-.8);moved++;}
 // same exceptions as air-art-check: no generic flame on the propeller trainers, the bombers and the swivel-nozzle jump jets
 assert(m.cockpit&&m.gear&&m.cs.length&&(m.flames.length||['horizon','heron','b1a','b1b','b2','b21','av8b','yak38'].includes(d.id)));
 disposeModel(m);
}
for(const [i,c] of practiceCarriers.entries()){
 const g=carrierArt(c);g.position.set(0,0,0);g.rotation.y=0;
 const frame=createCanvas(688,260);
 assert.equal(g.getObjectByName('flight-deck')!.position.y,-.55);
 new OrthoStudy(g,c.strip.length,true).draw(frame,{az:-.28,elev:.43,zoom:1.08});
 assert(frame.getContext('2d').getImageData(0,0,688,260).data.some((n:number)=>n!==0));
 insert(frame,i,0,i?'South Bay · stationary training carrier':'North Tide · stationary training carrier');
 disposeCarrier(g);
}
for(const [i,[id,pose,focus,label]] of ([
 ['j35','hook','belly','J-35 · extended hook and aft underside'],['j20','neutral','belly','J-20 · its own aft body, no hook'],
 ['f14d','hook','belly','F-14D · recessed mount, hook and under-tail panels']
] as [string,SurfaceStudy,StudyFocus,string][]).entries()){
 const frame=createCanvas(688,260), model=airStudyModel(id,'factory',pose);
 const p=studioProjection(model,{...studioPose(focus,true),focus,zoom:.83,dx:0,dy:0},688,260);
 model.model.draw(frame,p);
 const bytes=frame.toBuffer('image/png');
 if(pose==='hook'){
   const b=airStudyModel(id),c=createCanvas(688,260);b.model.draw(c,p);
   assert(!c.toBuffer('image/png').equals(bytes),id+' hook must be visible in gallery');
 }
 insert(frame,i%2,1+(i>>1),label);
}
const m=createModel('j35','factory',true,false);
const f={speed:23,y:19,yaw:1.1,pitch:.02,roll:0,thr:0,gear:true,hook:true,caught:true};
panels.show(m.root,panelStyle('j35'),f,1);
const dash=(m.root.getObjectByName(PANEL_ID) as T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>).material.map!.image as any;
const live=dash.toBuffer('image/png');
panels.show(m.root,panelStyle('j35'),{...f,hook:false,caught:false},2);
assert(!live.equals(dash.toBuffer('image/png')));
panels.show(m.root,panelStyle('j35'),f,3);
const frame=createCanvas(688,260);frame.getContext('2d').drawImage(dash,13,29,662,220);
insert(frame,1,2,'J-35 · instrument status: GEAR / HOOK / DECK');
panels.dispose();disposeModel(m);
if(process.argv[2])writeFileSync(process.argv[2],out.toBuffer('image/jpeg',88));
console.log({galleryHooksVisible:2,airframeHooks:moved,carrierModels:2});
