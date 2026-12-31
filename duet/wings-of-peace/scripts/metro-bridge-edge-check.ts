import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import * as T from 'three';
import {buildWorld} from '../src/shared/world';
import {MAPS} from '../src/shared/maps';
import {Environment3D} from '../src/client/render/env';
import {OrthoStudy} from '../src/client/render/ortho';
import {roadRibbon,roadJoins} from '../src/shared/roadmesh';
import {roadTexture} from '../src/client/render/textures';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{document:{createElement:()=>createCanvas(1,1)}});
const worlds=MAPS.map(d=>buildWorld(d,true)),w=worlds.find(x=>x.def.id==='metro')!;
function build(W:typeof w,C:any=Environment3D){
  const group=new T.Group();Object.assign(Object.create(C.prototype),{group,w:W,materials:[]}).buildBridges();
  group.updateMatrixWorld(true);return group;
}
function all(root:T.Group){const a:T.Mesh[]=[];root.traverse(o=>{if((o as T.Mesh).isMesh)a.push(o as T.Mesh)});return a}
const b=w.bridges[0],L=Math.hypot(b.x1-b.x2,b.z1-b.z2);
const collision=()=>Array.from({length:101},(_,i)=>[-8,0,8].map(d=>{
  const t=i/100, x=b.x1+(b.x2-b.x1)*t+(b.z2-b.z1)*d/L,z=b.z1+(b.z2-b.z1)*t-(b.x2-b.x1)*d/L;
  return w.groundAt(x,z);
}));
const ground=collision(),after=build(w);
const rails=all(after).filter(o=>o.geometry.userData.metroEdge);
assert.equal(rails.length,2);
const deck=after.getObjectByName('Causeway · deck') as T.Group;
let triangles=0,farTriangles=0;
for(const rail of rails){
  const g=rail.geometry;g.computeBoundingBox();
  const bound=g.boundingBox!,side=Math.sign(rail.position.x),edge=g.userData.metroEdge;
  assert(Math.abs(rail.position.x)-Math.max(Math.abs(bound.min.x),Math.abs(bound.max.x))>b.width/2+.25);
  assert(bound.min.z>=-L/2-.01 && bound.max.z<=L/2+.01 && bound.max.y<=1.17);
  assert(edge.posts>=180 && edge.reflectors>=90);
  triangles+=edge.nearCount/3;farTriangles+=edge.farCount/3;
  const camera=new T.PerspectiveCamera();
  for(const [local,want] of [[[0,4,L/2],true],[[0,400,0],false],[[0,260,0],false],[[0,14,L/2+80],true]] as const){
    camera.position.fromArray(local).applyMatrix4(rail.matrixWorld);camera.updateMatrixWorld();
    rail.onBeforeRender(null as any,null as any,camera,g,rail.material as T.Material,null as any);
    assert.equal(g.drawRange.start,want?0:edge.nearCount);assert.equal(g.drawRange.count,want?edge.nearCount:edge.farCount);
  }
  // At eye level there must be actual empty space, not opaque geometry painted as openings.
  const step=L/edge.bays, z=-L/2+step*.33;
  for(const [y,clear] of [[.18,false],[.50,true],[.69,false],[.88,true],[1.11,false]] as const){
    const v=new T.Vector3(rail.position.x-side,y,z).applyMatrix4(deck.matrixWorld);
    const dir=new T.Vector3(side,0,0).transformDirection(deck.matrixWorld);
    assert.equal(!new T.Raycaster(v,dir,0,2).intersectObject(rail).length,clear);
  }
}
assert(triangles<16500 && farTriangles===72);assert.deepEqual(collision(),ground);
for(const W of worlds.filter(W=>W!==w))assert.equal(all(build(W)).filter(o=>o.geometry.userData.metroEdge).length,0);
// In a normal isolated checkout, recover the exact old two box models; QA can optionally
// point this test at a clean previous revision for an independent comparison.
let before:T.Group;
if(process.env.BRIDGE_BASE)before=build(w,(await import(process.env.BRIDGE_BASE+'/src/client/render/env.ts')).Environment3D);
else{
  before=build(w);for(const o of all(before).filter(o=>o.geometry.userData.metroEdge)){
    o.geometry=new T.BoxGeometry(.35,1.1,L);
    o.material=new T.MeshStandardMaterial({color:0xb04a32,roughness:.5,metalness:.6});
    o.position.y=.55;
  }before.updateMatrixWorld(true);
}
assert.equal(all(before).length,all(after).length);
const deckRoad=w.roads.find(r=>r.deck)!,rib=roadRibbon(w,deckRoad,roadJoins(w).get(deckRoad));
function scene(src:T.Group,target:number[],far:boolean){
  const container=new T.Group();container.add(src.clone(true));
  for(const o of all(container)){
    const edge=o.geometry.userData.metroEdge;if(!edge)continue;
    const fresh=o.geometry.clone(),indices=fresh.index!.array;
    fresh.setIndex(new T.BufferAttribute(indices.slice(far?edge.nearCount:0,far?edge.nearCount+edge.farCount:edge.nearCount),1));
    fresh.setDrawRange(0,Infinity);o.geometry=fresh;
  }
  const road=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(rib.pos,3))
    .setAttribute('uv',new T.Float32BufferAttribute(rib.uv,2)).setIndex(rib.idx);road.computeVertexNormals();
  container.add(new T.Mesh(road,new T.MeshStandardMaterial({map:roadTexture('highway'),roughness:.88})));
  const study=new T.Group();container.applyMatrix4(new T.Matrix4().copy(deck.matrixWorld).invert());
  container.position.sub(new T.Vector3(...target));study.add(container);return study;
}
const views=[
  {label:'01  Roadside joint',target:[9.6,.57,-L/2+L/50],field:11,az:.22,elev:.13},
  {label:'02  Inside the roadside barrier',target:[-9.6,.54,-L*.29],field:22,az:.86,elev:.19},
  {label:'03  Approach and shoulder',target:[0,.1,-L/2+12],field:47,az:-1.29,elev:.40},
  {label:'04  Full span at distance',target:[0,3,0],field:1260,az:.28,elev:.20},
];
const proof=createCanvas(1140,1088),p=proof.getContext('2d');p.fillStyle='#142531';p.fillRect(0,0,1140,1088);
p.font='bold 18px sans-serif';p.fillStyle='#f5e7c5';p.fillText('EAST ASIA PORT  /  CAUSEWAY EDGE STUDY',18,26);
p.font='14px sans-serif';p.fillStyle='#c5d4d9';p.fillText('V132   /   BEFORE',18,52);p.fillText('CANDIDATE   /   AFTER',580,52);
const differences=[];
for(const [vi,v]of views.entries()){
 const images=[];
 for(const [col,src] of [before,after].entries()){
  const plate=createCanvas(904,320);
  new OrthoStudy(scene(src,v.target,vi===3),v.field,true).draw(plate,{az:v.az,elev:v.elev,frame:[0,1,.54],fast:true});
  const ctx=plate.getContext('2d');ctx.globalCompositeOperation='destination-over';
  const sky=ctx.createLinearGradient(0,0,0,320);sky.addColorStop(0,'#a4c4d2');sky.addColorStop(1,'#728e9b');
  ctx.fillStyle=sky;ctx.fillRect(0,0,904,320);
  const x=18+col*561,y=70+vi*252;
  p.drawImage(plate,x,y,541,202);p.fillStyle='#d8e3e5';p.fillText(v.label,x,y+224);
  images.push(ctx.getImageData(0,0,904,320).data);
 }
 let count=0;for(let i=0;i<images[0].length;i+=4){
   if([0,1,2].some(c=>Math.abs(images[0][i+c]-images[1][i+c])>8))count++;
 } differences.push(count);assert(count>(vi===3?5:100));
}
if(process.argv[2])writeFileSync(process.argv[2],proof.toBuffer('image/png'));
console.log({span:L,baysPerSide:rails[0].geometry.userData.metroEdge,trianglesBefore:24,trianglesNear:triangles,trianglesFar:farTriangles,meshCount:all(after).length,driveSamples:ground.flat().length,viewPixelsChanged:differences});
