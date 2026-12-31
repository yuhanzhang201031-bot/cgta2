/** Verify Aster's eye morph and compare real gait/art to a saved baseline.
 * npm run typecheck ; npx tsx scripts/ground-face-check.ts
 * Optional before/after comparison: baseline OUT (old checkout), compare OUT.
 */
import A from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import * as T from 'three';
import {createGroundCrew,type CrewGear} from '../src/client/groundCrew';

const crew=createGroundCrew(),mode=process.argv[2]??'check',state=process.argv[3];
const {root}=crew,hat=root.getObjectByName('helmet') as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>;
const panes=root.getObjectByName('visor') as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>;
const head=root.getObjectByName('crew/head')!,gear=['vest','pack','binoculars'] as const;
A(hat.isMesh&&panes.isMesh&&head);
function digestParts(){
 const h=createHash('sha256'),lengths:number[]=[];
 root.traverse(o=>{
  if(!(o instanceof T.Mesh)||o===hat||o===panes)return;
  h.update(o.name);
  for(const k of ['position','normal','color']){
   const buffer=o.geometry.getAttribute(k).array as TypedArray;
   h.update(Buffer.from(buffer.buffer,buffer.byteOffset,buffer.byteLength));
  }
  const data=o.geometry.index.array as TypedArray;
  h.update(Buffer.from(data.buffer,data.byteOffset,data.byteLength));
  lengths.push(data.length/3);
 });
 return {hash:h.digest('hex'),parts:lengths.length,triangles:lengths.reduce((a,b)=>a+b,0)};
}
type TypedArray=Uint32Array|Uint16Array|Float32Array|Float64Array;
function geometry(kit:CrewGear) {
 crew.setGear(kit);
 const mats=new Set<T.Material>();let all=0,vis=0,tri=0;
 root.traverse(o=>{if(o instanceof T.Mesh){all++;mats.add(o.material)}});
 root.traverseVisible(o=>{if(o instanceof T.Mesh){vis++;tri+=o.geometry.index.count/3;}});
 return {kit,draws:vis,all,tri,materials:mats.size};
}
function gait(hz:number){
 const c=createGroundCrew(),h=createHash('sha256'),joints:T.Object3D[]=[];
 c.root.traverse(o=>{if(o.name.startsWith('crew/'))joints.push(o);});
 for(let i=0;i<12*hz;i++){
  const t=i/hz;
  const speed=t<2?0:t<5?3.45:t<8?7.7:0;
  const board=t<9?0:t<10?(t-9):t<11?11-t:0;
  if(i%hz===0)c.setGear(gear[Math.floor(i/hz)%gear.length]);
  c.update(1/hz,speed,board);
  c.root.updateMatrixWorld(true);
  for(const n of joints)h.update(JSON.stringify(n.matrixWorld.elements));
 }
 c.dispose();
 return h.digest('hex');
}
const sizes=gear.map(geometry),motion=[30,60,120].map(gait),outside=digestParts();
const metrics={sizes,motion,outside};
if(mode==='baseline'){
 A(state&&!hat.morphTargetInfluences);writeFileSync(state,JSON.stringify(metrics));crew.dispose();
 console.log(metrics);process.exit(0);
}
A(hat.morphTargetInfluences?.length===1&&hat.morphTargetDictionary?.Blink===0,'one named head blend shape');
A(panes.material.transparent&&panes.material.opacity<=.24&&!panes.material.depthWrite&&!panes.castShadow);
A(sizes.every(s=>s.draws===15&&s.materials===2&&s.tri<18000));
const position=hat.geometry.getAttribute('position'),closed=hat.geometry.morphAttributes.position?.[0];
A(closed&&position.count===closed.count);
const altered=[[] as number[],[] as number[]];
for(let i=0;i<position.count;i++){
 const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
 A(Number.isFinite(closed.getX(i)+closed.getY(i)+closed.getZ(i)));
 if(Math.abs(y-closed.getY(i))+Math.abs(z-closed.getZ(i))<1e-7)continue;
 A(Math.abs(x)>.015&&Math.abs(x)<.0475&&y>.004&&y<.018&&z>.068,'blink only moves eyelid or eye vertices');
 A(Math.abs(x-closed.getX(i))<1e-7);
 altered[x<0?0:1].push(i);
}
A(altered.every(g=>g.length>=100));
const range=(i:number[],g:T.BufferAttribute|T.InterleavedBufferAttribute)=>{
 let lo=1,hi=-1;for(const n of i){lo=Math.min(lo,g.getY(n));hi=Math.max(hi,g.getY(n));}
 return hi-lo;
};
const closure=altered.map(ix=>range(ix,closed)/range(ix,position));
A(closure.every(v=>v<.28),'both eyelids fully close');
const visibleStates:{hz:number;blinks:number;openFrames:number;transitionFrames:number}[]=[];
for(const hz of [30,60,120]){
 const c=createGroundCrew(),m=c.root.getObjectByName('helmet') as T.Mesh;
 let blinks=0,openFrames=0,transitionFrames=0,shut=false,worstJump=0,previous=0;
 for(let i=0;i<hz*20;i++){
  c.update(1/hz,0,0);
  const u=m.morphTargetInfluences![0];
  A(Number.isFinite(u)&&u>=0&&u<=1);
  if(u===0)openFrames++;
  if(u>=.96){if(!shut){blinks++;shut=true;}}
  if(u<.35)shut=false;
  if(u>0&&u<.96)transitionFrames++;
  worstJump=Math.max(worstJump,Math.abs(u-previous));previous=u;
 }
 A(blinks>=4&&blinks<=6&&openFrames>hz*18&&transitionFrames>hz*.48);
 A(worstJump<.66);
 c.dispose();visibleStates.push({hz,blinks,openFrames,transitionFrames});
}
root.updateMatrixWorld(true);
const ray=new T.Raycaster(),v=new T.Vector3(),z=new T.Vector3(0,0,-1).transformDirection(head.matrixWorld);
let validated=0;
for(const x of [-.0323,.0323])for(const y of [.009,.010,.011]){
 ray.set(v.set(x,y,.28).applyMatrix4(head.matrixWorld),z);
 const lensHit=ray.intersectObject(panes,false)[0],eye=ray.intersectObject(hat,false)[0];
 A(lensHit&&eye&&lensHit.distance<eye.distance);
 const local=head.worldToLocal(eye.point.clone()),surface=eye.face;
 A(local.z>.077&&surface);
 const col=hat.geometry.getAttribute('color');
 A([surface.a,surface.b,surface.c].some(i=>col.getX(i)<.22),'matte eye or eyelid intersects before skin');
 validated++;
}
if(mode==='compare'){
 A(state);
 const b=JSON.parse(readFileSync(state,'utf8')) as typeof metrics;
 A.deepEqual(metrics.outside,b.outside,'three outfits and rest of figure are byte-identical');
 A.deepEqual(metrics.motion,b.motion,'unchanged limb, head, gear transform traces');
 A(sizes.every((m,i)=>m.draws===b.sizes[i].draws&&m.tri<=b.sizes[i].tri+220));
 console.log('baseline',b.sizes);
}
crew.dispose();
console.log({...metrics,blinkEyeVertices:altered.map(v=>v.length),closedOpening:closure,visibleStates,paneEyeRays:validated});
