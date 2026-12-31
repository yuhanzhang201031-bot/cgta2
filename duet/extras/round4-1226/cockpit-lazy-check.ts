// Before the cockpit modules arrive the plain panel shows; once they do, the next frame builds the cockpit.
import {createRequire} from 'node:module';
import * as T from 'three';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)},matchMedia:()=>({matches:false})});
const {createModel}=await import('../src/client/render/models');
const {FlightPanel,panelStyle,PANEL_ID}=await import('../src/client/render/flightPanel');
const fl={speed:200,y:1000,yaw:0,pitch:0,roll:0,thr:.7,gear:false};
const p=new FlightPanel();const m=createModel('su35','factory',true);const panel:any=m.root.getObjectByName(PANEL_ID);
const seat={id:'su35',seat:m.cockpit!,hinge:m.canopyHinge};
p.show(m.root,panelStyle('su35','factory'),fl,1,false,undefined,seat);
const before={plainVisible:panel.visible,hasHud:p.hasHud};
await new Promise(r=>setTimeout(r,200));
p.show(m.root,panelStyle('su35','factory'),fl,1.1,false,undefined,seat);
let interior=0;m.root.traverse((o:any)=>{if(o.name.startsWith('cockpit-interior:'))interior++;});
console.log(JSON.stringify({before,after:{plainVisible:panel.visible,hasHud:p.hasHud,interior}}));
p.hide();console.log('restored plain panel',panel.visible);
