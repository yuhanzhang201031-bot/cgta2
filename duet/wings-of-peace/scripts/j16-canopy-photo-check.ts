import {strict as A} from 'node:assert';
import {createRequire} from 'node:module';
import {writeFileSync,readFileSync} from 'node:fs';
import * as T from 'three';
import {OrthoStudy} from '../src/client/render/ortho';
import {createModel,disposeModel} from '../src/client/render/models';
import {localAircraft,practiceAircraft,deckReady} from '../src/client/flightRoster';
import {AIRCRAFT,VEHICLES} from '../src/shared/vehicles';
import {buildPracticeWorld} from '../src/client/practiceFields';
import {FlightPracticeState} from '../src/client/flightPracticeState';
import type {Input} from '../src/client/input';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const mode=process.argv[2]||'after',dir=process.env.J16_PROOF??'.';
const menu=readFileSync('src/client/ui.ts','utf8'),screen=readFileSync('src/client/flightPractice.ts','utf8'),main=readFileSync('src/client/main.ts','utf8');
A(menu.includes("this.on('#b-flight-practice', 'click', () => this.host.startFlightPractice());"));
A(screen.includes("practiceAircraft.find(a=>a.id===vid)") && screen.includes("createModel(def.id, ownSkin(def.id, settings.skins[def.id]), true, false)") /* skins round 2 wraps the saved skin in ownSkin() */);
A(main.includes('const practiceId=location.hash.match('));
A.equal(practiceAircraft.find(x=>x.id==='j16'),VEHICLES.j16);A.equal(practiceAircraft.length,AIRCRAFT.length+Object.keys(localAircraft).length);A(!deckReady('j16'));
const world=buildPracticeWorld(true,'isles');
const controls={throttleAxis:0,pitch:0,roll:0,yaw:0,steer:0,brake:false};const input={poll(){},takeActions(){return [];},consumeLook(){return {dx:0,dy:0,w:0};},releaseAll(){},c:controls} as unknown as Input;
const state=new FlightPracticeState(world,VEHICLES.j16,input);state.reset('runway');A.equal(state.stage,'parked');
const solo=createModel(state.plane.id,'factory',true,false);A.equal(solo.root.userData.air.appearance,'j16');
A.equal(solo.stores?.children.length??0,0);A(solo.cockpit);A(solo.canopyHinge);
const noOptional=createModel('j16','factory',true,true);
const meshes=(m:T.Object3D)=>{const a:T.Mesh[]=[];m.traverse(o=>{if((o as T.Mesh).isMesh)a.push(o as T.Mesh)});return a};
const soloGlass=meshes(solo.canopyHinge).find(m=>(m.material as T.MeshPhysicalMaterial).transparent&&m.renderOrder===2)!;
const defaultGlass=meshes(noOptional.canopyHinge!).find(m=>(m.material as T.MeshPhysicalMaterial).transparent&&m.renderOrder===2)!;
const S=soloGlass.material as T.MeshPhysicalMaterial,D=defaultGlass.material as T.MeshPhysicalMaterial;
A.equal(soloGlass.geometry,defaultGlass.geometry);A.equal(soloGlass.renderOrder,defaultGlass.renderOrder);
A.equal(S.transparent,D.transparent);A.equal(S.opacity,D.opacity);
if(mode==='after'){A.notEqual(S.color.getHex(),D.color.getHex());A.equal(defaultGlass.material.name,'');}
else A.equal(S.color.getHex(),D.color.getHex());
const stage=state.stage,trace:number[][]=[];
controls.throttleAxis=1;
for(let i=0;i<240;i++){state.frame(1/60);if(i%24===0)trace.push([state.state.x,state.state.y,state.state.z,state.state.speed,state.state.q.x,state.state.q.y,state.state.q.z,state.state.q.w]);}
A(trace[9][3]>trace[0][3]);A(!state.state.crashed);
const sig=meshes(noOptional.root).map(m=>[m.geometry.index?.count??m.geometry.attributes.position.count,(m.material as any).color?.getHex?.()??null,m.visible]);
writeFileSync(dir+'/unchanged-'+mode+'.json',JSON.stringify({trace,sig,roster:practiceAircraft.map(p=>p.id)}));disposeModel(noOptional);
solo.flames.forEach(f=>f.visible=false);
if(solo.stores)solo.stores.visible=false;
const L=solo.root.userData.air.L,W=1020,H=560;
// Project the exact selected practice aircraft, not a replacement cutaway model.
const V=new OrthoStudy(solo.root,L,true);
for(const [id,az,elev,sc,x,y,z] of [['forward',.58,.38,112,0,1.00,3.56],['side',0,.05,124,0,1.08,3.58]] as const){
 const cv=createCanvas(W,H),cx=.5-sc*(Math.sin(az)*x-Math.cos(az)*z)/W;
 const cy=.5-sc*(Math.sin(elev)*(Math.cos(az)*x+Math.sin(az)*z)-Math.cos(elev)*y)/H;
 V.draw(cv,{az,elev,zoom:1,dx:0,dy:0,frame:[cx-sc*L/(2*W),cx+sc*L/(2*W),cy]});
 writeFileSync(dir+'/'+id+'-'+mode+'.png',cv.toBuffer('image/png'));
}
console.log({mode,path:'#flight-practice/isles/j16',plane:state.plane.id,stage,roster:practiceAircraft.length,soloGlass:S.color.getHexString(),unmodifiedGlass:D.color.getHexString(),mesh:soloGlass.geometry.uuid});
disposeModel(solo);
