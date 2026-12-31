import {strict as assert} from 'node:assert';
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import * as T from 'three';
import {buildWorld} from '../src/shared/world';
import {MAPS} from '../src/shared/maps';
import {PRESETS} from '../src/client/settings';
import {MetroGarden} from '../src/client/street/metroGarden';
import {pocketParks} from '../src/client/street/pocketParks';
import {metroLayer,metroLocal} from '../src/client/render/metroGround';
import {streetReserve} from '../src/client/street/grid';

const w=buildWorld(MAPS.find(x=>x.id==='metro')!,true), reserve=streetReserve(w,true), parks=pocketParks(w);
const key=()=>JSON.stringify([w.roads,w.heights,w.surf,w.buildings,w.trees]);
const prior=key(), results=[];
const colors=[0x3f4d49,0xbb8b59,0xb58652,0xc59863,0x916a48,0xc79b65,0xd0a371]
 .map(x=>new T.Color(x));
const matches=(c:T.Color)=>colors.some(x=>Math.abs(x.r-c.r)+Math.abs(x.g-c.g)+Math.abs(x.b-c.b)<1e-6);
const projections:{wood:T.Color;vertices:T.Vector3[]}[][]=[];
for(const preset of ['low','high'] as const){
 const garden=new MetroGarden(w,reserve,parks,{preset,...PRESETS[preset]});
 const seen=new Map<number,typeof projections[number]>();let tris=0;
 for(const mesh of garden.group.children as T.Mesh<T.BufferGeometry>[]){
  const {position,color}=mesh.geometry.attributes, ix=mesh.geometry.index!;
  for(let i=0;i<ix.count;i+=3){
   const indices=[ix.getX(i),ix.getX(i+1),ix.getX(i+2)];
   const c=new T.Color().fromBufferAttribute(color,indices[0]);
   if(!matches(c))continue;
   assert(indices.every(k=>matches(new T.Color().fromBufferAttribute(color,k))));
   const vertices=indices.map(k=>new T.Vector3().fromBufferAttribute(position,k));
   const m=vertices[0];
   const k=parks.findIndex(p=>Math.hypot(p.x-m.x,p.z-m.z)>51&&Math.hypot(p.x-m.x,p.z-m.z)<57);
   assert(k>=0);
   assert(vertices.every(v=>!reserve.paved(v.x,v.z,.3)&&v.y>=w.heightAt(v.x,v.z)-.001));
   if(!seen.has(k))seen.set(k,[]);seen.get(k)!.push({wood:c,vertices});tris++;
  }
 }
 assert.equal(tris,preset==='low'?0:512);
 assert.equal(seen.size,preset==='low'?0:16);
 for(const faces of seen.values())assert.equal(faces.length,32);
 projections.push(...seen.values());results.push({preset,parksWithSeats:seen.size,addedTriangles:tris,batches:garden.group.children.length});
 garden.dispose();
}
assert.equal(key(),prior);console.log(results);
if(process.argv[2]){
 const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
 const W=960,H=340,canvas=createCanvas(W,H),ctx=canvas.getContext('2d');
 const faces=projections[0], target=faces[0].vertices[0].clone();
 const p=parks.find(p=>Math.hypot(p.x-target.x,p.z-target.z)<57)!;
 const toward=new T.Vector3(target.x-p.x,0,target.z-p.z).normalize();
 const camera=new T.PerspectiveCamera(42,W/2/H,.1,110);
 camera.position.copy(target).addScaledVector(toward,17).addScaledVector(new T.Vector3(-toward.z,0,toward.x),-6);camera.position.y=target.y+2.25;
 camera.lookAt(target.clone().add(new T.Vector3(0,.5,0)));camera.updateMatrixWorld();
 const project=(v:T.Vector3)=>{const u=v.clone().project(camera);return [(u.x+1)*W/4,(1-u.y)*H/2,u.z]};
 const sorted=faces.map(o=>({...o,screen:o.vertices.map(project)})).sort((a,b)=>b.screen.reduce((s,x)=>s+x[2],0)-a.screen.reduce((s,x)=>s+x[2],0));
 const plate=ctx.createImageData(W/2,H), mask=metroLayer(w), data=mask.image.data as Uint8Array, dim=mask.image.width;
 const cam=camera.position, ray=new T.Vector3();
 for(let j=0;j<H;j++)for(let i=0;i<W/2;i++){
  ray.set((i+.5)/(W/4)-1,1-(j+.5)/(H/2),.5).unproject(camera).sub(cam);
  let d=-1,x=0,z=0;
  if(ray.y<-.00001){
   d=(target.y-cam.y)/ray.y;
   for(let k=0;k<3&&d>0;k++){
    x=cam.x+ray.x*d;z=cam.z+ray.z*d;d=(w.heightAt(x,z)-cam.y)/ray.y;
   }
  }
  let c=[182,193,196];
  if(d>0&&Math.hypot(x-cam.x,z-cam.z)<90){
   const [u,v]=metroLocal(x,z), ix=Math.floor(u*dim), iz=Math.floor(v*dim);
   const pave=(data[2*(iz*dim+ix)]??0)*(data[2*(iz*dim+ix)+1]??0)/65025;
   const edge=Math.min(Math.abs((x-450)/150-Math.round((x-450)/150)),Math.abs((z-100)/150-Math.round((z-100)/150)))*150;
   const grit=3*Math.sin(x*4.31)*Math.sin(z*3.91), pp=Math.max(0,Math.min(1,(pave-.15)*1.35));
   c=(edge<8.5?[78,81,82]:[112,128,98].map((n,k)=>n*(1-pp)+[161,155,135][k]*pp)).map(n=>n+grit);
  }
  const k=4*(j*W/2+i);plate.data[k]=c[0];plate.data[k+1]=c[1];plate.data[k+2]=c[2];plate.data[k+3]=255;
 }
 mask.dispose();
 for(let n=0;n<2;n++){
  ctx.save();ctx.translate(n*W/2,0);ctx.beginPath();ctx.rect(0,0,W/2,H);ctx.clip();
  ctx.putImageData(plate,n*W/2,0);
  if(n===1)for(const o of sorted){
   ctx.fillStyle='#'+o.wood.getHexString();
   ctx.beginPath();ctx.moveTo(o.screen[0][0],o.screen[0][1]);ctx.lineTo(o.screen[1][0],o.screen[1][1]);ctx.lineTo(o.screen[2][0],o.screen[2][1]);ctx.closePath();ctx.fill();
  }
  ctx.fillStyle='#243235';ctx.fillRect(0,0,W/2,62);
  ctx.fillStyle='#f5f4e9';ctx.font='20px sans-serif';ctx.fillText(n?'AFTER · path-side seating':'BEFORE · no seating model',18,27);
  ctx.font='13px sans-serif';ctx.fillText('Fixed roadside-distance model projection, not a gameplay screenshot',18,48);ctx.restore();
 }
 ctx.fillStyle='#ddd';ctx.fillRect(W/2-1,0,2,H);
 writeFileSync(process.argv[2],canvas.toBuffer('image/jpeg'));
}
