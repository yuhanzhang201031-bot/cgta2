import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import * as T from 'three';
import {MAPS} from '../src/shared/maps';
import {buildWorld,segParam} from '../src/shared/world';
import {roadRibbon} from '../src/shared/roadmesh';
import {dressPass,passRuns} from '../src/client/render/mountainPass';
import {OrthoStudy} from '../src/client/render/ortho';
const w=buildWorld(MAPS.find(({id})=>id==='alpine')!,true);
const beforeWorld=JSON.stringify({roads:w.roads,heights:w.heights});
const old=dressPass(w,false),fresh=dressPass(w),a=old.userData,b=fresh.userData;
assert.deepEqual(b.rails,a.rails);assert.deepEqual(b.posts,a.posts);assert.deepEqual(b.signs,a.signs);
assert.equal(old.children.length,fresh.children.length);
assert.equal(beforeWorld,JSON.stringify({roads:w.roads,heights:w.heights}));
const ends=new Map<string,number>();
for(const rail of a.rails)for(const i of [0,3]){
 const k=rail.slice(i,i+3).join(',');ends.set(k,(ends.get(k)??0)+1);
}
const exposed=[...ends.entries()].filter(x=>x[1]===1).length;
assert(exposed>20);assert.equal(b.terminals.length,exposed);assert.equal(a.terminals.length,0);
for(const [x,y,z,dx,dy,dz] of b.terminals){
 const key=[x,y,z].join(',');assert.equal(ends.get(key),1);ends.delete(key);
 assert(Math.abs(Math.hypot(dx,dy,dz)-1)<1e-10);
 const neighbor=(b.rails as number[][]).filter(v=>[0,3].some(i=>v.slice(i,i+3).join(',')===key))[0];
 const inner=neighbor.slice(neighbor.slice(0,3).join(',')===key?3:0);
 assert((x-inner[0])*dx+(y-inner[1])*dy+(z-inner[2])*dz>0);
 assert(Math.abs(y-w.heightAt(x,z)-.84)<1e-6);
 assert(passRuns(w).some(({road})=>road.pts.slice(1).some(([rx,rz],i)=>{
  const [px,pz]=road.pts[i],d=segParam(x,z,px,pz,rx,rz);
  return d.t>=0&&d.t<=1&&d.d>road.width/2+.56&&d.d<road.width/2+1.6;
 })));
}
const tris=(group:T.Group)=>group.children.reduce((n,c)=>n+(c as T.Mesh).geometry.attributes.position.count/3,0);
const added=tris(fresh)-tris(old);const extended=(b.terminals as number[][]).filter(v=>v[6]);assert(extended.length>12);assert.equal(added,24*(exposed+extended.length));
console.log({rails:b.rails.length,completedEnds:exposed,taperedEnds:extended.length,drawBatches:fresh.children.length,addedTriangles:added});
if(process.argv[2]){
 const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
 Object.assign(globalThis,{document:{createElement:()=>createCanvas(1,1)}});
 const [x,y,z,dx,,dz]=extended[Math.floor(extended.length*.45)];
 const R=13;
 function clip(pos:ArrayLike<number>,idx:ArrayLike<number>|null,col:ArrayLike<number>|null,ink:number){
  const coords:number[]=[],colors:number[]=[],tint=new T.Color(ink);
  for(let k=0;k<(idx?.length??pos.length/3);k+=3){
   const rows=[0,1,2].map(j=>(idx?.[k+j]??(k+j))*3);
   if(rows.some(j=>Math.abs(pos[j]-x)>R||Math.abs(pos[j+2]-z)>R))continue;
   for(const j of rows){
    coords.push(pos[j]-x,pos[j+1]-y,pos[j+2]-z);
    colors.push(col?.[j]??tint.r,col?.[j+1]??tint.g,col?.[j+2]??tint.b);
   }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(coords,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.computeVertexNormals();
  return new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.83}));
 }
 function scene(layer:T.Group){
  const result=new T.Group(),floor:number[]=[],ix:number[]=[];
  for(let j=-13;j<=13;j++)for(let i=-13;i<=13;i++){
   floor.push(x+i,w.heightAt(x+i,z+j),z+j);
   if(i<13&&j<13){const k=(j+13)*27+i+13;ix.push(k,k+27,k+1,k+1,k+27,k+28);}
  }
  result.add(clip(floor,ix,null,0x536052));
  for(const {road} of passRuns(w)){
   const r=roadRibbon(w,road);
   result.add(clip(r.pos,r.idx,null,0x3e464c));
  }
  for(const obj of layer.children as T.Mesh[]){
   const {position,color}=obj.geometry.attributes;
   result.add(clip(position.array,null,color.array,0));
  }
  return result;
 }
 const c=createCanvas(1120,475),ctx=c.getContext('2d');
 ctx.fillStyle='#17242c';ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle='#e5edf1';ctx.font='bold 26px sans-serif';
 ctx.fillText('STEEL HORIZON  /  ALPINE ROADSIDE',24,41);
 const panels=[old,fresh].map(layer=>{
  const img=createCanvas(530,346),g=img.getContext('2d');
  g.fillStyle='#909da8';g.fillRect(0,0,530,346);
  new OrthoStudy(scene(layer),5.5,true).draw(img,{az:Math.atan2(dx,dz)+.40,elev:.31,zoom:1.05});
  return img;
 });
 const aImg=panels[0].getContext('2d').getImageData(0,0,530,346).data,bImg=panels[1].getContext('2d').getImageData(0,0,530,346).data;
 let changedPixels=0;
 for(let i=0;i<aImg.length;i+=4)if(Math.abs(aImg[i]-bImg[i])+Math.abs(aImg[i+1]-bImg[i+1])+Math.abs(aImg[i+2]-bImg[i+2])>12)changedPixels++;
 assert(changedPixels>120);console.log({softwareCameraChangedPixels:changedPixels});
 for(const [i,img] of panels.entries()){
  const x=22+i*546;ctx.drawImage(img,x,66);
  ctx.font='bold 18px sans-serif';ctx.fillStyle='#e5edf1';ctx.fillText(i?'AFTER   /   REFLECTOR END':'BEFORE   /   BARE BEAM',x,443);
 }
 writeFileSync(process.argv[2],c.toBuffer('image/jpeg',91));
}
