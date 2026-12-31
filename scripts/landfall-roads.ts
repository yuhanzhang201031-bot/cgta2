// Every non-deck road triangle is sampled against the displayed game
// terrain, not a second copy of the road height function. Four distance
// fields plus the full-resolution reference, and independent ray checks.
import {strict as assert}from 'node:assert';
import {createRequire}from 'node:module';
import * as T from 'three';
import {Terrain}from '../src/client/render/terrain';
import {Environment3D}from '../src/client/render/env';
import {settings}from '../src/client/settings';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{window:globalThis,document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
import {buildWorld,HALF,CELL,GRID} from '../src/shared/world';
import {MAPS} from '../src/shared/maps';
import {roadRibbon,ROAD_LIFT} from '../src/shared/roadmesh';
import {writeFileSync}from 'node:fs';
const round=(n:number)=>+n.toFixed(3),out:any[]=[];
const clamp=(x:number,l:number,h:number)=>Math.max(l,Math.min(h,x));
for(const map of MAPS){
 const w=buildWorld(map,true),bridges:any[]=[];
 for(const b of w.bridges){
  const ends=[0,1].map(side=>{
   const x=side?b.x2:b.x1,z=side?b.z2:b.z1,y=side?b.y2:b.y1;
   const L=Math.hypot(b.x2-b.x1,b.z2-b.z1);
   const dx=(b.x2-b.x1)/L,dz=(b.z2-b.z1)/L;
   const rows=[0,5,10,20,40,60,100,160].map(len=>{
    const d=side?len:-len;
    return round(w.heightAt(x+dx*d,z+dz*d)-y)
   });
   return {x:round(x),z:round(z),y:round(y),rows};
  });
  const water=Array.from({length:33},(_,i)=>w.heightAt(b.x1+(b.x2-b.x1)*i/32,b.z1+(b.z2-b.z1)*i/32)).filter(h=>h<0).length;
  const matches=ends.map(e=>w.roads.some(rd=>!rd.deck&&[rd.pts[0],rd.pts.at(-1)!].some(([x,z])=>Math.hypot(x-e.x,z-e.z)<.01)));
  assert(matches.every(Boolean),'unconnected bridge '+map.id);
  assert(ends.every(e=>Math.abs(e.rows[0]-.08)<.04),'height join');
  if(map.id!=='desert')assert(water>10);
  bridges.push({ends,water,matches});
 }
 const runways:any[]=[];
 for(const a of w.airfields){
  const gaps=[];
  for(let j=0;j<=60;j++)for(const b of [-.5,0,.5]){
    const d=a.length*(j/60-.5),x=a.x+d*Math.sin(a.heading)+b*a.width*Math.cos(a.heading),z=a.z+d*Math.cos(a.heading)-b*a.width*Math.sin(a.heading);
    gaps.push(a.y-w.heightAt(x,z));
  }
  assert(gaps.every(g=>Math.abs(g)<.01));runways.push([round(Math.min(...gaps)),round(Math.max(...gaps))]);
 }
 const bridgeEnv:any=Object.assign(Object.create(Environment3D.prototype),{group:new T.Group(),w,materials:[]});
 bridgeEnv.buildBridges();bridgeEnv.group.updateMatrixWorld(true);
 let legs=0,abutments=0;
 bridgeEnv.group.traverse((o:T.Object3D)=>{
  const u=o.userData.support;if(!u)return;
  legs++;abutments+=Number(u.end);
  const bb=new T.Box3().setFromObject(o);
  assert(Math.abs(bb.min.y-u.bottom)<.001&&Math.abs(bb.max.y-u.top)<.001,'pier endpoints');
  assert.equal(w.heightAt(u.wx,u.wz),u.floor);assert(u.bottom<u.floor-.9);
 });
 assert.equal(abutments,2*w.bridges.length);
 const terrain=new Terrain(w,{...settings.gfx,viewDistance:50000,detailNormals:false});
 const always={intersectsBox:()=>true}as unknown as T.Frustum;
 const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
 const rays:number[]=[];
 const ribbons=w.roads.filter(r=>!r.deck&&r.pts.length>1).map(r=>roadRibbon(w,r));
 const pts=[[-650,30,-900],[2600,1200,-1760],[-3000,800,2300],[0,0,0]];
 const lod:any[]=[];
 for(const li of [-1,0,1,2,3]){
  if(li>=0)terrain.update(new T.Vector3(...pts[li]),always);
  const at=(x:number,z:number)=>li===-1?w.heightAt(x,z):terrain.renderedHeightAt(x,z);
  const cost=terrain.chunks.reduce((sum,c)=>sum+(c.mesh.geometry.index?.count??0)/3,0);
  const histogram=terrain.chunks.reduce((m,c)=>{m[c.level]=(m[c.level]||0)+1;return m},{}as Record<number,number>);
  let max=-Infinity,min=Infinity,xyz=[],n=0,over=0,wet=0,anchor=0,unset=0,worstXYZ=[];
  ribbons.forEach((r,id)=>{
   const {pos,idx,drape}=r;
   const points=Array.from({length:pos.length/3},(_,i)=>pos[i*3+1]);
   for(let i=0;i<idx.length;i+=3){
    const a=idx[i],b=idx[i+1],c=idx[i+2];
    const x=(pos[3*a]+pos[3*b]+pos[3*c])/3,z=(pos[3*a+2]+pos[3*b+2]+pos[3*c+2])/3,y=(points[a]+points[b]+points[c])/3;
    if(drape[a]<.5||drape[b]<.5||drape[c]<.5){anchor++;continue}
    const gap=y-at(x,z)-ROAD_LIFT;
    if(li>=0&&n%811===0){
     const c=terrain.chunks[(Math.floor((z+HALF)/640))*16+Math.floor((x+HALF)/640)];
     ray.ray.origin.set(x,5000,z);
     const hit=ray.intersectObject(c.mesh,false)[0];
     if(hit){rays.push(Math.abs(hit.point.y-y-(-ROAD_LIFT)));assert(Math.abs(hit.point.y-at(x,z))<.002,'actual mesh vs sampled surface');}
    }
    if(gap>max){max=gap;xyz=[id,round(x),round(y),round(z)]}
    if(gap<min){min=gap;worstXYZ=[id,round(x),round(y),round(z)]}
    if(Math.abs(gap)>.25)over++;
    if(y<-.1)wet++;
    n++;
   }
  });
  lod.push({li,cost,histogram,n,anchor,over,wet,max:round(max),xyz,min:round(min),worstXYZ});
 }
 out.push({map:map.id,road:w.roads.length,bridges,runways,lod,legs,abutments,rayChecks:rays.length,maxRay:round(Math.max(...rays))});terrain.dispose();
 console.log(map.id,w.roads.length,lod[0].n,'tris /',legs,'piers /',rays.length,'rays',lod.map(v=>[v.max,v.min,v.over,v.wet,v.cost].join('/')).join(' '));
}
if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(out,null,2));

for(const m of out)for(const l of m.lod){assert(l.over===0&&l.wet===0);assert(l.max<.07&&l.min>-.07);assert(l.n>3000);}
