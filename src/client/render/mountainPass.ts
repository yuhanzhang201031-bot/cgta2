/** Alpine road shoulder dressing. Reads only the unchanged vehicle ground surface. */
import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {HALF,segParam,type Road,type World} from '../../shared/world';
import {roadRibbon} from '../../shared/roadmesh';
import {alpineGravel,gravelCoords,gravelUniform,gravelPaint} from './alpineGround';
const TILE=512;
const tile=(x:number,z:number)=>Math.floor((x+HALF)/TILE)+':'+Math.floor((z+HALF)/TILE);
type Point={x:number;z:number;dx:number;dz:number};
export interface PassRun{road:Road;parts:Point[];length:number}
export function passRuns(w:World):PassRun[]{
 if(w.def.id!=='alpine')return [];
 return w.roads.filter(r=>!r.deck&&r.kind==='road'&&r.pts.length>2&&[[760,430],[-350,1250]].some(([x,z])=>
  Math.hypot(x-r.pts[0][0],z-r.pts[0][1])<.8))
 .map(road=>{
   const points=road.pts,len=[0];
   for(let i=1;i<points.length;i++)len.push(len.at(-1)!+Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]));
   const length=len.at(-1)!;
   const at=(d:number)=>{d=Math.min(length,Math.max(0,d));let j=1;while(j<len.length-1&&len[j]<d)j++;
    const t=(d-len[j-1])/Math.max(.01,len[j]-len[j-1]);return points[j-1].map((v,i)=>v+(points[j][i]-v)*t);};
   const parts:Point[]=[];
   for(let s=12;s<=length-12;s+=7){
     const [x,z]=at(s),a=at(s-7),b=at(s+7),dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1;
     parts.push({x,z,dx:dx/l,dz:dz/l});
   }
   return {road,parts,length};
 });
}
type Vertex=[number,number,number,number];
const shade=(g:T.BufferGeometry,c:T.Color)=>{
 const n=g.attributes.position.count,colors=new Float32Array(n*3);
 for(let i=0;i<n;i++)c.toArray(colors,i*3);
 g.setAttribute('color',new T.BufferAttribute(colors,3));return g;
};
const loose=new T.Color(0x8e877b), packed=new T.Color(0x65656a);
const dusty=(x:number,z:number)=>.47+.23*Math.sin(x*.078+z*.109)+.17*Math.sin(x*.235-z*.150);
const steel=new T.Color(0x85959b),postColor=new T.Color(0x657076),white=new T.Color(0xe0dfcc),reflect=new T.Color(0xe5a45e),
 dark=new T.Color(0x313943),yellow=new T.Color(0xffc76a);
export function dressPass(w:World,finishEnds=true){
 const group=new T.Group();group.name='Alpine Pass roadside';
 const runs=passRuns(w), all=new Map<string,T.BufferGeometry[]>(), stone=new Map<string,{p:number[];c:number[]}>();
 const posts:number[][]=[], rails:number[][]=[], signs:number[][]=[], terminals:number[][]=[];
 const add=(x:number,z:number,m:T.BufferGeometry,c:T.Color)=>{
   const g=m.index?m.toNonIndexed():m;if(g!==m)m.dispose();
   g.deleteAttribute('uv');const k=tile(x,z),parts=all.get(k)??[];parts.push(shade(g,c));all.set(k,parts);
 };
 const outside=(road:Road,x:number,z:number,margin:number)=>!w.roads.some(r=>r!==road&&r.kind!=='dirt'&&r.pts.some(([a,b],j)=>{
   if(!j)return false;const [c,d]=r.pts[j-1];const q=segParam(x,z,c,d,a,b);return (q.t<0?Math.hypot(x-c,z-d):q.t>1?Math.hypot(x-a,z-b):q.d)<r.width*.5+margin;
 }));
 const ground=(x:number,z:number)=>w.heightAt(x,z);
 for(const {road,parts} of runs){
  const rib=roadRibbon(w,{...road,width:road.width+3.2});
  const edge = 1.66/(road.width+3.2);
  for(let i=0;i<rib.idx.length;i+=3){
   const poly=rib.idx.slice(i,i+3).map(j=>[rib.pos[j*3],rib.pos[j*3+1]-.055,rib.pos[j*3+2],rib.uv[j*2]] as Vertex);
   for(const side of [-1,1]){
    const cut=side===-1?edge:1-edge,accept=(v:Vertex)=>side*(v[3]-cut)>=0;
    const clip:Vertex[]=[];
    for(let j=0;j<3;j++){
     const a=poly[j],b=poly[(j+1)%3],ia=accept(a),ib=accept(b);
     if(ia)clip.push(a);
     if(ia!==ib){const t=(cut-a[3])/(b[3]-a[3]);clip.push(a.map((v,k)=>v+(b[k]-v)*t) as Vertex);}
    }
    for(let j=1;j<clip.length-1;j++){
     const tri=[clip[0],clip[j],clip[j+1]],x=(tri[0][0]+tri[1][0]+tri[2][0])/3,z=(tri[0][2]+tri[1][2]+tri[2][2])/3;
     if(!outside(road,x,z,.15))continue;
     const k=tile(x,z),data=stone.get(k)??{p:[],c:[]};
     for(const v of tri){
      data.p.push(v[0],v[1],v[2]);
      const t=dusty(v[0],v[2]);
      data.c.push(packed.r+(loose.r-packed.r)*t,packed.g+(loose.g-packed.g)*t,packed.b+(loose.b-packed.b)*t);
     }
     stone.set(k,data);
    }
   }
  }
  for(const side of [-1,1]){
   let prev:T.Vector3|undefined, run=0,lastPost:T.Vector3|undefined;
   const ends=new Map<string,{tip:T.Vector3;toward:T.Vector3;hits:number}>();
   const countEnd=(tip:T.Vector3,toward:T.Vector3)=>{
    const key=tip.toArray().join(',');
    const entry=ends.get(key);
    if(entry)entry.hits++;
    else ends.set(key,{tip,toward,hits:1});
   };
   for(let i=0;i<parts.length;i++){
    const v=parts[i],off=(road.width*.5+1.08)*side;
    const x=v.x+v.dz*off,z=v.z-v.dx*off;
    const y=ground(x,z),down=y-ground(x+v.dz*side*16,z-v.dx*side*16);
    if(down<.74||!outside(road,x,z,3)||!outside(road,v.x,v.z,6)||Math.abs(y-ground(v.x,v.z))>.86){
     prev=undefined;run=0;lastPost=undefined;continue;
    }
    const top=new T.Vector3(x,y+.84,z);
    if(!prev){prev=top;continue;}
    const len=prev.distanceTo(top);
    if(len<4||len>10||Math.abs(top.y-prev.y)>.17*len){prev=top;run=0;lastPost=undefined;continue;}
    const middle=top.clone().lerp(prev,.5),direction=top.clone().sub(prev).normalize();
    const bar=new T.BoxGeometry(.19,.28,len+.045);
    bar.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),direction));bar.translate(...middle.toArray());
    add(middle.x,middle.z,bar,steel);
    rails.push([...prev.toArray(),...top.toArray()]);
    if(finishEnds){countEnd(prev,top);countEnd(top,prev);}
    for(const q of [prev,top]){
     if(lastPost?.distanceToSquared(q)===0)continue;
     const height=q.y-ground(q.x,q.z)+.20;
     add(q.x,q.z,new T.BoxGeometry(.19,height,.21).translate(q.x,q.y-height*.5,q.z),postColor);
     add(q.x,q.z,new T.BoxGeometry(.26,.115,.245).translate(q.x,q.y+.145,q.z),run%2===0?reflect:white);
     lastPost=q;posts.push([q.x,ground(q.x,q.z),q.z]);
    }
    run++;
    const a=parts[Math.max(0,i-2)],b=parts[Math.min(parts.length-1,i+2)];
    const bend=a.dx*b.dz-a.dz*b.dx;
    if(run>=4&&(Math.abs(bend)>.08||run===4)&&signs.length<12&&signs.every(p=>Math.hypot(x-p[0],z-p[2])>47)){
     const sx=x+v.dz*side*.42,sz=z-v.dx*side*.42,sy=ground(sx,sz),ang=Math.atan2(v.dx,v.dz);
     add(sx,sz,new T.BoxGeometry(.11,2.18,.11).translate(sx,sy+1.03,sz),steel);
     add(sx,sz,new T.BoxGeometry(1.02,.53,.085).rotateY(ang).translate(sx,sy+1.9,sz),dark);
     for(const face of [-1,1])for(const j of [-1,1]){
       const off=face*.052;
       const arrow=new T.BoxGeometry(.354,.092,.035).rotateZ((Math.sign(bend)||side)*j*.61).translate(j*.095,j*.08,off).rotateY(ang).translate(sx,sy+1.9,sz);
       add(sx,sz,arrow,yellow);
     }
     signs.push([sx,sy,sz]);
    }
    prev=top;
   }
   // Finish exposed rail ends. Only add a short tapered nose where the
   // verge remains clear; at intersections use a flush cap instead.
   for(const {tip,toward,hits} of ends.values()){
    if(hits!==1)continue;
    const dir=tip.clone().sub(toward).normalize();
    const flat=new T.Vector3(dir.x,0,dir.z).normalize();
    const next=tip.clone().addScaledVector(flat,2.25);
    const y=ground(next.x,next.z);
    const room=[.25,.50,.75,1].every(t=>{
     const p=tip.clone().lerp(next,t);
     return outside(road,p.x,p.z,1.45)&&Math.abs(ground(p.x,p.z)-(tip.y-.84))<.48&&
       !road.pts.slice(1).some(([b,c],i)=>{
        const [a,d]=road.pts[i],hit=segParam(p.x,p.z,a,d,b,c);
        return hit.t>=0&&hit.t<=1&&hit.d<road.width*.5+.40;
       });
    });
    if(room){
     next.y=y+.38;
     const off=next.clone().sub(tip),centre=tip.clone().lerp(next,.5);
     const lean=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),off.clone().normalize());
     const nose=new T.BoxGeometry(.224,.234,off.length()+.052);
     nose.applyQuaternion(lean).translate(...centre.toArray());
     add(tip.x,tip.z,nose,steel);
     add(tip.x,tip.z,new T.BoxGeometry(.16,.43,.20).translate(next.x,y+.175,next.z),postColor);
    }
    const face=room?next:tip;
    const rot=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),flat);
    const cap=new T.BoxGeometry(.31,.32,.095).applyQuaternion(rot);
    cap.translate(...face.clone().addScaledVector(flat,.017).toArray());
    add(tip.x,tip.z,cap,dark);
    const inset=new T.BoxGeometry(.21,.18,.028).applyQuaternion(rot);
    inset.translate(...face.clone().addScaledVector(flat,.067).toArray());
    add(tip.x,tip.z,inset,reflect);
    terminals.push([...tip.toArray(),...dir.toArray(),+(room)]);
   }
  }
 }
 if(!runs.length)return group;
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.87,metalness:.03,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
 let gravel:T.Texture|undefined;
 mat.addEventListener('dispose', () => { gravel?.dispose(); gravel = undefined; });
 mat.customProgramCacheKey = () => 'alpine-gravel';
 mat.onBeforeCompile = (shader) => {
  shader.vertexShader = gravelCoords + shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\nvPassGravel = transformed.xz;');
  shader.uniforms.uPassGravel = { value:gravel ??= alpineGravel().clone() };
  shader.fragmentShader = gravelCoords + gravelUniform + shader.fragmentShader.replace('#include <color_fragment>',
   '#include <color_fragment>\n'+gravelPaint);
 };
 for(const [k,s] of stone){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(s.p,3));g.setAttribute('color',new T.Float32BufferAttribute(s.c,3));g.computeVertexNormals();
  const mesh=new T.Mesh(g,mat);mesh.receiveShadow=true;mesh.name='Draped gravel shoulder '+k;group.add(mesh);
 }
 const railMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.66,metalness:.28});
 for(const [k,parts] of all){
  const g=mergeGeometries(parts)!;parts.forEach(p=>p.dispose());
  const mesh=new T.Mesh(g,railMat);mesh.receiveShadow=true;mesh.name='Alpine railing and direction markers '+k;group.add(mesh);
 }
 group.userData={posts,rails,signs,terminals,routeLength:runs.reduce((a,b)=>a+b.length,0)};
 return group;
}
