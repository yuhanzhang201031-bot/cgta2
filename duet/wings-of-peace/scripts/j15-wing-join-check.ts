import {strict as A} from 'node:assert';
import {createRequire} from 'node:module';
import {writeFileSync,readFileSync} from 'node:fs';
import * as T from 'three';
import {airStudyModel} from '../src/client/render/airStudyMesh';
import {createModel,disposeModel} from '../src/client/render/models';
import {localAircraft,practiceAircraft,deckReady} from '../src/client/flightRoster';
import {VEHICLES} from '../src/shared/vehicles';
import {buildPracticeWorld} from '../src/client/practiceFields';
import {FlightPracticeState} from '../src/client/flightPracticeState';
import {carrierFor} from '../src/client/carrierPractice';
import type {Input} from '../src/client/input';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const mode=process.argv[2]||'after',dir=process.argv[3]||'.';
const main=readFileSync('src/client/main.ts','utf8'),screen=readFileSync('src/client/flightPractice.ts','utf8');
A(main.includes("const practiceId=location.hash.match("));A(screen.includes("practiceAircraft.find(a=>a.id===vid)")&&screen.includes("deckReady(d.id)?'carrier'"));
A.equal(practiceAircraft.find(x=>x.id==='j15'),localAircraft.j15);A.equal(VEHICLES.j15,undefined);
A.equal(localAircraft.j15.weapons.length,0);A.equal(localAircraft.j15.loadouts.length,0);A(deckReady('j15'));
const world=buildPracticeWorld(true,'pacific');
const controls={throttleAxis:0,pitch:0,roll:0,yaw:0,steer:0,brake:false};
const input={poll(){},takeActions(){return [];},consumeLook(){return {dx:0,dy:0,w:0};},releaseAll(){},c:controls} as unknown as Input;
const flight=new FlightPracticeState(world,localAircraft.j15,input);
const carrier=world.airfields.findIndex(f=>!!carrierFor(f));
A(carrier!==-1);flight.selectField(carrier);flight.reset('runway');A.equal(flight.stage,'parked');
const model=createModel(flight.plane.id,'factory',true,false); A.equal(model.root.userData.air.appearance,'j15');
const layer=model.root.getObjectByName('j15:fixed-wing-join');
let added=0,min=.99,max=0,meshes=0;
model.root.updateMatrixWorld(true);
if(mode==='after'){
 A(layer);A.equal(layer.children.length,1);A.equal(layer.parent?.name,'near');A.equal(model.stores?.children.length??0,0);
 const part=layer.children[0] as T.Mesh;const p=part.geometry.getAttribute('position'),n=part.geometry.getAttribute('normal');
 const vertices = [...Array(p.count).keys()].map(i=>new T.Vector3().fromBufferAttribute(p,i));
 added=(part.geometry.index?.count??p.count)/3;
 A.equal(added,432);A(vertices.every(v=>Math.abs(v.x)>5.7&&Math.abs(v.x)<6.1));
 const body:T.Mesh[]=[];const near=layer.parent!;
 near.traverseVisible(o=>{const m=o as T.Mesh;if(m.isMesh&&m!==part&&o.parent?.name!=='gear'&&!Array.isArray(m.material)&&!m.material.transparent)body.push(m)});
 // Every selected point faces an existing opaque wing face and sits close
 // enough to read as a marking on that skin rather than floating geometry.
 let hits=0;
 for(let i=0;i<p.count;i+=3){
  const v=vertices[i],np=new T.Vector3().fromBufferAttribute(n,i);
  if(Math.abs(np.y)<.7)continue;
  const sign=Math.sign(np.y);const ray=new T.Raycaster(v.clone().add(new T.Vector3(0,sign*.002,0)),new T.Vector3(0,-sign,0),0,.07);
  const hit=ray.intersectObjects(body,false)[0];
  A(hit,`missing skin under ${i} at ${v.toArray()}`);
  min=Math.min(min,hit.distance);max=Math.max(max,hit.distance);hits++;
 }
 A(hits>=150);A(max<=.031);
}else A.equal(layer,undefined);
model.root.traverse(o=>{if((o as T.Mesh).isMesh)meshes++});
disposeModel(model);
const count=(id:string)=>{const m=createModel(id,'factory',true,false),list:number[]=[];m.root.traverse(o=>{const x=o as T.Mesh;if(x.isMesh){list.push(x.geometry.index?.count??x.geometry.attributes.position.count)}});disposeModel(m);return list};
const c=count('su33'),other=count('j20');
writeFileSync(dir+'/mesh-'+mode+'.json',JSON.stringify({c,other}));
const data=airStudyModel('j15','factory');
const frames=[
 ['context',900,660,0,Math.PI/2,27,0,0],
 ['wingtop',900,480,0,Math.PI/2,140,5.91,-3.27],
 ['wingbelow',900,480,0,-Math.PI/2,140,5.91,-3.27],
] as const;
for (const [name,w,h,az,elev,zoom,focusx,focusz] of frames){
 const cv=createCanvas(w,h), L=data.length;
 const centerX=.5+zoom*focusz/w,centerY=.5-zoom*Math.sin(elev)*focusx/h;
 data.model.draw(cv,{az,elev,zoom:1,dx:0,dy:0,frame:[centerX-zoom*L/(2*w),centerX+zoom*L/(2*w),centerY]});
 writeFileSync(dir+'/'+name+'-'+mode+'.png',cv.toBuffer('image/png'));
}
console.log({mode,id:flight.plane.id,groundState:flight.stage,stagePath:'#flight-practice/pacific/j15',batchesIncludingHidden:meshes,oneWingDetailBatch:!!layer,artTriangles:added,skinDistance:[min,max]});
