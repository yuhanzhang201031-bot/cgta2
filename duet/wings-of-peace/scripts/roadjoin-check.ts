/** Ground-view QA for the Alpine pass's real road mesh joins. No match or GPU. */
import { strict as A } from 'node:assert';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import * as T from 'three';
import { MAPS } from '../src/shared/maps';
import { buildWorld, CELL, type Road } from '../src/shared/world';
import * as roadMesh from '../src/shared/roadmesh';
import { Environment3D } from '../src/client/render/env';
import { roadTexture } from '../src/client/render/textures';
import { OrthoStudy } from '../src/client/render/ortho';

const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{window:globalThis,document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const w=buildWorld(MAPS.find(m=>m.id==='alpine')!,true);
const baseHash=hash([w.heights,w.roads,w.bridges,w.tunnels]);
const spots=[[1900,-1350],[2000,-300],[1996,240],[-350,1250]] as const;
const EPS=2e-4;
const near=(a:number,b:number)=>Math.abs(a-b)<EPS;
const at=(p:[number,number], q:readonly number[])=>near(p[0],q[0])&&near(p[1],q[1]);
const capture=(r:Road, useJoin=false)=>roadMesh.roadRibbon(w,r,useJoin?joined.get(r):undefined);
const joined=roadMesh.roadJoins(w);
function hash(o:unknown){return createHash('sha256').update(JSON.stringify(o)).digest('hex');}

type Rib=roadMesh.RoadRibbon;
function geo(r:Rib,x:number,z:number,extent=30,h=0){
  const p:number[]=[],uv:number[]=[];
  for(let i=0;i<r.idx.length;i+=3){
    const ids=r.idx.slice(i,i+3);
    if(!ids.some(k=>Math.abs(r.pos[k*3]-x)<extent&&Math.abs(r.pos[k*3+2]-z)<extent))continue;
    for(const k of ids){
      p.push(r.pos[k*3]-x,r.pos[k*3+1]-h,r.pos[k*3+2]-z);
      uv.push(r.uv[k*2],r.uv[k*2+1]);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.computeVertexNormals();
  return g;
}
const mat=new T.MeshBasicMaterial();
const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
function coverage(ribs:Rib[],x:number,z:number){
  const ms=ribs.map(r=>new T.Mesh(geo(r,x,z),mat));
  let holes=0, overlap=0,samples=0,maxGap=0, firstHole:[number,number]|undefined;
  const probe=(u:number,v:number)=>{
    ray.ray.origin.set(u,1800,v);
    const hits=ms.filter(m=>ray.intersectObject(m,false).length>0).length;
    if(hits===0){holes++;firstHole??=[x+u,z+v];}
    overlap+=Number(hits>1);samples++;
  };
  // Check full interior down to the sub-metre ridge between opposing edges.
  for(const k of [.7,1.4,2.1,2.8,3.5,4.2,4.7]){
    for(let i=0;i<240;i++){
      const theta=(i+.37)/240*2*Math.PI;
      probe(k*Math.cos(theta),k*Math.sin(theta));
    }
  }
  for(const m of ms){
    const p=m.geometry.getAttribute('position');
    for(let i=0;i<p.count;i+=3){
      const u=(p.getX(i)+p.getX(i+1)+p.getX(i+2))/3;
      const v=(p.getZ(i)+p.getZ(i+1)+p.getZ(i+2))/3;
      if(Math.hypot(u,v)>14)continue;
      const y=(p.getY(i)+p.getY(i+1)+p.getY(i+2))/3;
      maxGap=Math.max(maxGap,Math.abs(y-w.heightAt(x+u,z+v)-roadMesh.ROAD_LIFT));
    }
    m.geometry.dispose();
  }
  return {holes,overlap,samples,maxGap,firstHole};
}

const results=spots.map((point)=>{
  const roads=w.roads.filter(r=>[r.pts[0],r.pts.at(-1)!].some(p=>at(p,point)));
  A.equal(roads.length,2,'actual split pair '+point);
  const [x,z]=point,old=roads.map(r=>capture(r)),next=roads.map(r=>capture(r,true));
  return {x,z,roads,old,next,before:coverage(old,x,z),after:coverage(next,x,z)};
});
for(const {x,z,before,after} of results)console.log({x,z,before,after});
if(process.argv.includes('--observe'))process.exit(0);
A.equal(joined.size,5,'only the Alpine continuations are in the join plan');
for(const {roads,before,after} of results){
  if (before.holes>0) {
    A(before.overlap>0,'the V56 corner probe must reproduce both defects');
    A(roads.every(r=>joined.has(r)&&!r.deck&&r.kind==='road'));
  }
  A.equal(after.holes,0,'missing asphalt at the join');
  A.equal(after.overlap,0,'coincident conflicting asphalt at the join');
  A(after.maxGap<.07,'pavement does not follow the displayed ground');
}
A.equal(results.filter(r=>r.before.holes>0).length,3);
A.equal(hash([w.heights,w.roads,w.bridges,w.tunnels]),baseHash,'pure art pass');
for(const m of MAPS.filter(m=>m.id!=='alpine')){
  const same=buildWorld(m,true);
  A.equal(roadMesh.roadJoins(same).size,0,'must not edit real intersections or bridge decks');
}

// Independently raycast the actual merged Environment3D road batch, not
// just the helper. No other environment code or gameplay state is needed.
const env=Object.assign(Object.create(Environment3D.prototype),{
  w,gfx:{effects:"low"},group:new T.Group(),tiles:[],materials:[],district:{reserve:{paved:()=>false}}
});
env.buildRoads();
const finalRoad=env.group.children.filter((m:T.Mesh)=>m.geometry.getAttribute('keepStripe'));
for(const {x,z,before} of results){
  const [a,b]=before.firstHole??[x,z];
  ray.ray.origin.set(a,1800,b);
  const hit=ray.intersectObjects(finalRoad,false)[0];
  A(hit,'formerly missing asphalt still absent from the actual renderer');
  A(Math.abs(hit.point.y-w.heightAt(a,b)-roadMesh.ROAD_LIFT)<.07);
}
let delta=0,done=0;
for(const r of joined.keys()){
  const old=capture(r),next=capture(r,true);
  delta+=(next.idx.length-old.idx.length)/3;
  const start=r.pts[0],last=r.pts.at(-1)!;
  for(let i=0;i<old.pos.length;i+=3){
    // The final fold pass can change appended vertex indices. The original
    // strip vertices are the prefix; their UVs are row-monotone before folds.
    if(i>0&&old.uv[i*2/3+1]<old.uv[i*2/3-1])break;
    const x=old.pos[i],z=old.pos[i+2];
    if(Math.hypot(x-start[0],z-start[1])<30||Math.hypot(x-last[0],z-last[1])<30)continue;
    A.deepEqual(next.pos.slice(i,i+3),old.pos.slice(i,i+3),'unrelated stretch changed');
    done++;
  }
}
A(delta<=40&&done>1000);
console.log({joinedRoads:joined.size,trianglesAdded:delta,unchangedFarVertices:done});

function ground(x:number,z:number){
  const pos:number[]=[],col:number[]=[],idx:number[]=[];
  const n=9,s=2*CELL,k=Math.floor(x/CELL)*CELL-2*s,l=Math.floor(z/CELL)*CELL-2*s;
  for(let v=0;v<n;v++)for(let u=0;u<n;u++){
    const a=k+u*CELL,b=l+v*CELL;
    pos.push(a-x,w.heightAt(a,b)-w.heightAt(x,z),b-z);
    const f=Math.sin(a*.042)*Math.sin(b*.056)*.48+.52;
    col.push(...new T.Color(0x405047).lerp(new T.Color(0x716f59),f).toArray());
  }
  for(let v=0;v<n-1;v++)for(let u=0;u<n-1;u++){
    const i=v*n+u;idx.push(i,i+n+1,i+1,i,i+n,i+n+1);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(col,3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true}));
}
const outPath=process.argv.find(s=>s.startsWith('/tmp/')&&s.endsWith('.jpg'));
if(outPath){
  const canvas=createCanvas(1520,990),ctx=canvas.getContext('2d');
  ctx.fillStyle='#101b22';ctx.fillRect(0,0,1520,990);
  ctx.fillStyle='#f5f7f5';ctx.font='bold 44px sans-serif';ctx.fillText('ALPINE COAST  /  ROAD JOINTS',35,59);
  ctx.font='21px sans-serif';ctx.fillStyle='#c0d0d5';
  ctx.fillText('Identical terrain and camera · actual game meshes projected in software',38,94);
  for(const [row,j] of [0,3].entries()){
    const {x,z,old,next}=results[j],ref=w.heightAt(x,z),yy=170+row*407;
    for(const [i,ribs] of [old,next].entries()){
      const xx=35+i*745;
      const scene=new T.Group();
      scene.add(ground(x,z));
      const color=new T.MeshStandardMaterial({map:roadTexture('road'),roughness:.88});
      for(const r of ribs)scene.add(new T.Mesh(geo(r,x,z,66,ref),color));
      const c=createCanvas(705,348),cctx=c.getContext('2d');
      cctx.fillStyle='#566859';cctx.fillRect(0,0,705,348);
      new OrthoStudy(scene,34,true).draw(c,{az:.78,elev:1.22,zoom:2.6,fast:true});
      ctx.fillStyle='#4c6558';ctx.fillRect(xx,yy,705,348);
      ctx.drawImage(c,xx,yy);
      ctx.textAlign='left';ctx.fillStyle='#e8f1ed';ctx.font='bold 24px sans-serif';
      ctx.fillText(i?'V57  /  shared edges':'V56  /  separate edges',xx,yy-15);
      ctx.textAlign='right';ctx.font='18px sans-serif';ctx.fillStyle='#9fb5bd';
      ctx.fillText(row?'South pass':'East shore road',xx+704,yy-15);
      // Inset reconstructs exact overhead coverage for a six-metre close-up.
      const zoom=160,radius=7,hx=xx+530,hy=yy+169;
      ctx.fillStyle='#cbd8c4';ctx.fillRect(hx-3,hy-3,zoom+6,zoom+6);
      ctx.fillStyle='#627756';ctx.fillRect(hx,hy,zoom,zoom);
      ctx.save();ctx.beginPath();ctx.rect(hx,hy,zoom,zoom);ctx.clip();
      for(const [k,r] of ribs.entries()){
        ctx.fillStyle=k?'#303a42':'#37434d';
        const m=geo(r,x,z,15,ref),p=m.getAttribute('position');
        ctx.beginPath();
        for(let id=0;id<p.count;id++){
          const gx=hx+zoom*(.5+p.getX(id)/(2*radius)),gz=hy+zoom*(.5+p.getZ(id)/(2*radius));
          if(id%3===0)ctx.moveTo(gx,gz);else ctx.lineTo(gx,gz);
          if(id%3===2)ctx.closePath();
        }
        ctx.fill();
        m.dispose();
      }
      ctx.restore();
      ctx.fillStyle='#111d20';ctx.fillRect(hx,hy+zoom-21,zoom,21);
      ctx.font='14px sans-serif';ctx.textAlign='left';ctx.fillStyle='#dce4dd';ctx.fillText('Overhead / 14 m',hx+8,hy+zoom-6);
    }
  }
  writeFileSync(outPath,canvas.toBuffer('image/jpeg',94));
}
console.log('Road seams passed: exact mesh coverage, drape, actual render batch and unchanged map data.');
