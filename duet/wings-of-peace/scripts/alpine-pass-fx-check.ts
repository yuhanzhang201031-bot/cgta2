import {strict as assert} from 'node:assert';
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import * as T from 'three';
import {MAPS} from '../src/shared/maps';
import {buildWorld,segParam} from '../src/shared/world';
import {roadRibbon} from '../src/shared/roadmesh';
import {dressPass,passRuns} from '../src/client/render/mountainPass';
import {OrthoStudy} from '../src/client/render/ortho';
import {FX} from '../src/client/render/fx';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{document:{createElement:()=>createCanvas(1,1)}});
const w=buildWorld(MAPS.find(m=>m.id==='alpine')!,true);
const runs=passRuns(w);assert.equal(runs.length,2);
const originalHeights=w.heights.slice(),originalRoads=JSON.stringify(w.roads);
const layer=dressPass(w), u=layer.userData;
assert.deepEqual(w.heights,originalHeights);assert.equal(JSON.stringify(w.roads),originalRoads);
console.log({length:u.routeLength,rails:u.rails.length,posts:u.posts.length,signs:u.signs.length,meshes:layer.children.length});assert(u.routeLength>3000);assert(u.rails.length>25);
function distance(road:typeof runs[0]['road'],x:number,z:number){
 let min=Infinity;for(let j=1;j<road.pts.length;j++){const a=road.pts[j-1],b=road.pts[j],p=segParam(x,z,...a,...b);min=Math.min(min,p.t<0?Math.hypot(x-a[0],z-a[1]):p.t>1?Math.hypot(x-b[0],z-b[1]):p.d);}return min;
}
let tris=0,anchors=0,far=0,near=0;
for(const p of u.posts){
 const [x,y,z]=p;assert(Math.abs(y-w.heightAt(x,z))<1e-6);
 assert(runs.some(a=>distance(a.road,x,z)>=a.road.width*.5+.25&&distance(a.road,x,z)<=a.road.width*.5+1.8));anchors++;
}
for(const [ax,ay,az,bx,by,bz] of u.rails){
  const x=(ax+bx)/2,z=(az+bz)/2,y=(ay+by)/2, h=w.heightAt(x,z);
  assert(y-h>.35&&y-h<1.34,'Rail leaves the edge: '+[x,z,y-h]);
  assert(runs.some(a=>distance(a.road,x,z)>=a.road.width*.5+.15));
}
for(const m of layer.children){
 assert(m instanceof T.Mesh);
 const {position,color,normal}=m.geometry.attributes;
 assert(position.count===color.count&&normal.count===position.count);
 assert(position.array.every(Number.isFinite));tris+=position.count/3;
 if(m.name.startsWith('Draped'))for(let i=0;i<position.count;i++){
   const x=position.getX(i),z=position.getZ(i),gap=position.getY(i)-w.heightAt(x,z);
   assert(gap>-.03&&gap<.12,'Shoulder separates from road '+gap);
   far=Math.max(far,gap);near=Math.min(near,gap);
 }
}
assert(tris<100000&&layer.children.length<=28);
assert.equal(dressPass(buildWorld(MAPS[0],true)).children.length,0);
console.log({routeMeters:Math.round(u.routeLength),guardrailSections:u.rails.length,anchoredPosts:anchors,bendMarkers:u.signs.length,triangles:tris,meshBatches:layer.children.length,shoulderRange:[near,far]});
// Exercise the actual game particle pools without entering combat.
const cam=new T.PerspectiveCamera(62,1,1,10000);
const fx:any=new FX({def:{id:'alpine'},groundAt:()=>21} as any,320,new T.Scene());
function pulse(near:boolean,own:boolean){
 fx.tankFlash(0,24,0,.7,.1,.707,near,own);
 for(let i=0;i<9;i++)fx.update(1/60,cam);
}
pulse(false,true);assert.equal(fx.add.n,0);assert.equal(fx.blend.n,0);
pulse(true,true);assert.equal(fx.blend.n,12);assert(fx.lights.every((o:any)=>o.l.intensity===0));
for(let i=0;i<145;i++)fx.update(1/60,cam);
assert.equal(fx.blend.n,0);fx.setLevel('low');
for(let i=0;i<400;i++)fx.tankFlash(0,24,0,.7,.1,.707,true,false);
fx.update(1/60,cam);
assert(fx.lights.every((o:any)=>o.l.intensity===0));assert(fx.blend.n<=176&&fx.add.n<=144);
assert(fx.add.pos.every(Number.isFinite)&&fx.blend.pos.every(Number.isFinite));
for(let i=0;i<156;i++)fx.update(1/60,cam);assert.equal(fx.blend.n,0);assert.equal(fx.add.n,0);
const wet:any=new FX({def:{id:'alpine'},groundAt:()=>-7} as any,320,new T.Scene());
wet.tankFlash(0,24,0,.7,.1,.707,true,false);
assert.equal(wet.blend.n,6);
console.log('FX: near/far, water, owner glare, low setting, bounded burst and expiry verified');
// Use actual pass meshes and road ribbons in a small side-by-side software proof.
const bounds=u.signs[0]??u.posts[Math.floor(u.posts.length*.55)];
const cut=60;
function clipGeo(p:ArrayLike<number>,ids:ArrayLike<number>|null,col:ArrayLike<number>|null,c:number){
 const pos:number[]=[],colors:number[]=[],rgb=new T.Color(c);
 for(let j=0;j<(ids?.length??p.length/3);j+=3){
  const a=[0,1,2].map(k=>(ids?.[j+k]??j+k)*3);
  if(a.some(i=>Math.abs(p[i]-bounds[0])>cut||Math.abs(p[i+2]-bounds[2])>cut))continue;
  for(const i of a){pos.push(p[i]-bounds[0],p[i+1]-bounds[1],p[i+2]-bounds[2]);colors.push(col?.[i]??rgb.r,col?.[i+1]??rgb.g,col?.[i+2]??rgb.b);}
 }
 if(!pos.length)return null;
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();return new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true}));
}
const base=new T.Group(),p:number[]=[],ind:number[]=[],col:number[]=[];
const X=Math.floor(bounds[0]/20)*20,Z=Math.floor(bounds[2]/20)*20;
for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++){
 const x=X+20*i,z=Z+20*j,y=w.heightAt(x,z);p.push(x,y,z);
 const q=Math.abs(Math.sin(x*.032+z*.074));const c=new T.Color().setHex(q>.58?0x626b55:0x506244);col.push(...c.toArray());
}
for(let j=0;j<6;j++)for(let i=0;i<6;i++){const a=j*7+i;ind.push(a,a+8,a+1,a,a+7,a+8);}
base.add(clipGeo(p,ind,col,0x506244)!);
for(const {road} of runs){const r=roadRibbon(w,road),m=clipGeo(r.pos,r.idx,null,0x454d55);if(m)base.add(m);}
const canvas=createCanvas(1450,625),ctx=canvas.getContext('2d');
ctx.fillStyle='#112638';ctx.fillRect(0,0,1450,625);ctx.fillStyle='#ecf4fa';ctx.font='bold 43px sans-serif';ctx.fillText('Alpine Coast  /  Mountain Pass',29,70);
ctx.fillStyle='#9bbac7';ctx.font='20px sans-serif';ctx.fillText('Same camera and terrain · actual game meshes · roadside upgrade',31,105);
for(let q=0;q<2;q++){
 if(q)for(const m of layer.children as any[]){const a=m.geometry.attributes,newM=clipGeo(a.position.array,null,a.color.array,0x739092);if(newM)base.add(newM);}
 const c=createCanvas(680,440);try{new OrthoStudy(base,125,true).draw(c,{az:.73,elev:.39,zoom:1.14,fast:true});}catch(err){console.error(err);throw err;}
 const x=28+q*713;ctx.fillStyle='#78939d';ctx.fillRect(x,128,680,440);ctx.drawImage(c,x,128);
 ctx.fillStyle='#e6f5fa';ctx.font='bold 22px sans-serif';ctx.fillText(q?'V30  /  Gravel, rails, markers':'V29  /  Road only',x+12,600);
}
writeFileSync('/tmp/steel-alpine-v30.jpg',canvas.toBuffer('image/jpeg',94));
