import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {saplings} from '../render/grove';
import type {Graphics} from '../settings';
import {RNG} from '../../shared/noise';
import type {World} from '../../shared/world';
import type {Reserve} from './grid';
import {parkPath,type ParkLot} from './pocketParks';
import {cycleCourtArt,cycleCourtSite} from './metroBikeCourt';

type Island={x:number;y:number;z:number;r:number;turn:number;seed:number;park:ParkLot;kind:'grove'|'bed'};
const corners=[[-1,-1],[1,1],[1,-1],[-1,1]] as const;

// Gardens are scenery only. The park's path, road, existing lots and
// street traffic all retain their previous contact polygons and points.
export function gardenIslands(w:World,reserve:Reserve,lots:readonly ParkLot[],low:boolean){
 const out:Island[]=[];
 for(const park of lots){
  const r=new RNG(w.def.seed+1433+park.a*651+park.b*91);
  for(let i=0;i<corners.length;i++){
   const [sx,sz]=corners[(i+park.style)%4];
   const k=park.style===0?32:27;
   for(const kind of ['grove','bed'] as const){
    if(low&&kind==='grove'&&i>1)continue;
    const radius=kind==='grove'?3.62:2.84;
    const u=sx*(kind==='grove'?k:55)+r.range(-3.1,3.1);
    const v=sz*(kind==='grove'?k:22)+r.range(-2.9,2.9),x=park.x+u,z=park.z+v;
    const y=w.heightAt(x,z);
    if(y<2 || parkPath(u,v,park.style)<radius+1.35 || reserve.paved(x,z,radius+1.4)||reserve.obstacle(x,z,radius+1.7))continue;
    let good=true;
    for(let j=0;j<8;j++){
     const a=Math.PI*j*.25,dx=Math.cos(a)*(radius+.7),dz=Math.sin(a)*(radius+.7);
     if(parkPath(u+dx,v+dz,park.style)<1.35 || Math.abs(w.heightAt(x+dx,z+dz)-y)>.58)good=false;
    }
    if(good)out.push({x,y,z,r:radius,turn:r.next()*Math.PI*2,seed:r.int(0,99999),park,kind});
   }
  }
 }
 return out;
}

function entranceSeat(w:World,reserve:Reserve,park:ParkLot,islands:readonly Island[]){
 // The far end is beside the sidewalk yet outside the existing paved lane.
 // Rotate which approach has seating so the lots don't repeat mechanically.
 for(let i=0;i<4;i++){
  const [a,b]=[[0,1],[-1,0],[0,-1],[1,0]][(i+park.style+park.a+16)%4];
  const x=park.x+54*a+7*b,z=park.z+54*b-7*a,y=w.heightAt(x,z);
  if(y<2||reserve.paved(x,z,2)||reserve.obstacle(x,z,1.5)||islands.some(n=>Math.hypot(n.x-x,n.z-z)<n.r+2))continue;
  if([[-1,-.36],[-1,.36],[1,-.36],[1,.36]].some(([u,v])=>Math.abs(w.heightAt(x+u*b+v*a,z-u*a+v*b)-y)>.17))continue;
  const pos:number[]=[],color:number[]=[],uv:number[]=[],idx:number[]=[];
  const vertex=(u:number,h:number,v:number,c:T.Color)=>{
   const px=x+u*b+v*a,pz=z-u*a+v*b;
   idx.push(pos.length/3);pos.push(px,w.heightAt(px,pz)+h,pz);color.push(c.r,c.g,c.b);uv.push(0,0);
  };
  const face=(a:number[],b:number[],c:number[],d:number[],t:number)=>{
   const k=new T.Color(t || 0x3f4d49);
   for(const p of [a,b,c,a,c,d])vertex(p[0],p[1],p[2],k);
  };
  // Two metal end frames, three seat slats and two slightly tilted backboards.
  for(const u of [-.84,.84]){
   face([u,0,-.23],[u,0,.23],[u,.46,.22],[u,.46,-.21],0);
   for(const side of [-1,1])face([u-.04,0,side*.21],[u+.04,0,side*.21],
    [u+.04,.47,side*.21],[u-.04,.47,side*.21],0);
   face([u-.04,.43,.18],[u+.04,.43,.18],[u+.04,1,.29],[u-.04,1,.29],0);
  }
  for(const [v,c] of [[-.28,0xbb8b59],[-.087,0xb58652],[.106,0xc59863]]){
   face([-1.03,.49,v],[1.03,.49,v],[1.03,.49,v+.168],[-1.03,.49,v+.168],c);
   face([-1.03,.448,v],[1.03,.448,v],[1.03,.49,v],[-1.03,.49,v],0x916a48);
  }
  for(const [h,v,c] of [[.72,.19,0xc79b65],[.895,.235,0xd0a371]]){
   face([-1.03,h,v],[1.03,h,v],[1.03,h+.138,v+.04],[-1.03,h+.138,v+.04],c);
  }
  const geo=new T.BufferGeometry();
  for(const [key,array,width] of [['position',pos,3],['color',color,3],['uv',uv,2]] as const)
   geo.setAttribute(key,new T.Float32BufferAttribute(array,width));
  geo.setIndex(idx);geo.computeVertexNormals();return {x,z,geo};
 }
}

export class MetroGarden {
 readonly group=new T.Group();
 readonly islands:Island[];
 private material?:T.MeshStandardMaterial;
 private readonly distance:number;
 private courtBatches=new Map<T.Mesh,{base:number;full:number;points:T.Vector3[]}>();

 constructor(w:World,grid:Reserve,lots:readonly ParkLot[],gfx:Graphics){
  this.group.name='Metro | pocket garden planting';
  const low=gfx.effects==='low';
  this.distance=low?260:435;
  this.islands=gardenIslands(w,grid,lots,low);
  if(!this.islands.length)return;
  this.material=new T.MeshStandardMaterial({vertexColors:true,roughness:.88,side:T.DoubleSide});
  const distance=this.distance.toFixed(1), start=(this.distance*.76).toFixed(1);
  this.material.customProgramCacheKey=()=>low?'metro-garden-low':'metro-garden-court';
  this.material.onBeforeCompile=sh=>{
    if(!low){
      sh.vertexShader='varying float vCycleCourt;\n'+sh.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nvCycleCourt=uv.x;');
      sh.fragmentShader='varying float vCycleCourt;\n'+sh.fragmentShader;
    }
    sh.fragmentShader=sh.fragmentShader.replace('#include <alphatest_fragment>', `#include <alphatest_fragment>
      float cut=smoothstep(${start},${distance},length(vViewPosition));
      ${low?'':'if(vCycleCourt>.5)cut=max(cut,smoothstep(84.0,114.0,length(vViewPosition)));'}
      if(cut>0.0){
        float grain=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))));
        if(grain<cut)discard;
      }`);
  };
  // Budget (metro-garden-check): the high preset was 40k triangles against 31.5k. The pocket-garden tree uses seven
  // larger leaf masses instead of twelve, beds are ten-sided, and each bed carries one plant fewer.
  const kit=saplings(low?'far':'mid',w.def.palette.forest,low?{}:{treeLobes:7,lobeScale:1.15});
  const bedding=low?kit:saplings('far',w.def.palette.forest);
  const tree=kit[1], shrub=bedding[3];
  const piles=new Map<string,T.BufferGeometry[]>();
  const tint=(g:T.BufferGeometry,c:number)=>{
   const col=new T.Color(c),at=g.attributes.color;
   for(let i=0;i<at.count;i++)
    at.setXYZ(i,at.getX(i)*col.r,at.getY(i)*col.g,at.getZ(i)*col.b);
  };
  // The same shrub mesh reads as shaded leaves below and fresh growth
  // above, rather than a single flat tint. Work on existing vertex colors
  // and reuse the chosen plant/roughed-out positions without extra draws.
  const gradeShrub=(g:T.BufferGeometry,baseY:number,height:number,a:Island,slot:number)=>{
   const col=g.attributes.color,p=g.attributes.position;
   const accent=a.kind==='bed'&&(a.seed+slot*3)%5===0;
   for(let i=0;i<col.count;i++){
    const h=Math.min(1,Math.max(0,(p.getY(i)-baseY)/height));
    // Harder lower-face shade and irregular late-season tips.
    const top=h*h*(3-2*h),grain=.5+.5*Math.sin(p.getX(i)*12.31+p.getZ(i)*7.13);
    const mix=top*(.65+.35*grain);
    col.setXYZ(i,col.getX(i)*(.63+mix*(accent?.98:.75)),
     col.getY(i)*(.79+mix*(accent?.25:.59)),col.getZ(i)*(.75+mix*.37));
   }
  };
  for(const a of this.islands){
   const rng=new RNG(a.seed),key=Math.floor(a.x/510)+':'+Math.floor(a.z/510);
   let batch=piles.get(key);if(!batch)piles.set(key,batch=[]);
   const steps=low?9:10;
   // An irregular, terrain-draped soil/stone bed rather than a hovering
   // round slab. Keep the low lip flush enough to remain non-solid scenery.
   const pos:number[]=[],color:number[]=[],uv:number[]=[],index:number[]=[];
   const center=new T.Color(a.kind==='grove'?0x504738:0x68513d),edge=new T.Color(a.kind==='grove'?0x858474:0x958678);
   const pairs=Array.from({length:steps},(_,j)=>a.r*(.91+.08*Math.sin(j*2.4+a.turn)));
   const v=(j:number,f:number,lift:number,c:T.Color)=>{
    const t=j*2*Math.PI/steps+a.turn, r=pairs[j%steps]*f;
    const x=a.x+Math.sin(t)*r,z=a.z+Math.cos(t)*r*(a.kind==='grove'?.9:.75);
    pos.push(x,w.heightAt(x,z)+lift,z);color.push(c.r,c.g,c.b);uv.push(0,0);
   };
   v(0,0,.046,center);
   for(let i=0;i<steps;i++)v(i,.90,.046,center);
   for(let i=0;i<steps;i++)v(i,.90,.051,edge);
   for(let i=0;i<steps;i++)v(i,1,.016,edge);
   for(let i=0;i<steps;i++){
    const j=(i+1)%steps,r=steps+1,c=steps*2+1;
    index.push(0,i+1,j+1,r+i,c+i,r+j,c+i,c+j,r+j);
   }
   const soil=new T.BufferGeometry();
   for(const [name,d,width] of [['position',pos,3],['color',color,3],['uv',uv,2]] as const)
    soil.setAttribute(name,new T.Float32BufferAttribute(d,width));
   soil.setIndex(index);soil.computeVertexNormals();batch.push(soil);
   if(a.kind==='grove'){
    const shade=tree.clone(),s=rng.range(.55,.76);
    shade.scale(s,s*(.93+.11*rng.next()),s).rotateY(a.turn).translate(a.x,a.y-.07,a.z);
    tint(shade,rng.pick([0xf1ffdb,0xe6ffdc,0xfff6cf]));
    batch.push(shade);
   }
   const count=a.kind==='grove'?2:4;
   for(let i=0;i<count;i++){
    const ang=a.turn+i*2.399963,r=a.r*(.24+.37*Math.sqrt((i+1)/count));
    const x=a.x+Math.sin(ang)*r,z=a.z+Math.cos(ang)*r*.72;
    const p=shrub.clone(),sc=a.kind==='grove'?rng.range(.37,.60):rng.range(.49,.79);
    const sy=sc*rng.range(.54,.85),baseY=w.heightAt(x,z)+.036;
    p.scale(sc,sy,sc).rotateY(ang).translate(x,baseY,z);
    tint(p,rng.pick([0xd0eac5,0xfeffc3,0xb9d5b6,0xe7f2a8]));
    if(!low)gradeShrub(p,baseY,sy*1.7,a,i);
    batch.push(p);
   }
  }
  // Reset the UV badge before appending scenery with the close-detail tag.
  if(!low)for(const batch of piles.values())for(const g of batch){
   const at=g.attributes.uv;for(let i=0;i<at.count;i++)at.setX(i,0);
  }
  const bikePiles=new Map<string,{geometry:T.BufferGeometry[];points:T.Vector3[]}>();
  if(!low)for(const park of lots){
   const seat=entranceSeat(w,grid,park,this.islands);
   if(seat){
    const batch=piles.get(Math.floor(seat.x/510)+':'+Math.floor(seat.z/510));
    if(batch)batch.push(seat.geo);else seat.geo.dispose();
   }
   const court=cycleCourtSite(w,grid,park,this.islands,seat);
   if(court){
    const key=Math.floor(court.x/510)+':'+Math.floor(court.z/510);
    if(!piles.has(key))continue;
    let batch=bikePiles.get(key);
    if(!batch)bikePiles.set(key,batch={geometry:[],points:[]});
    batch.geometry.push(...cycleCourtArt(w,court));
    batch.points.push(new T.Vector3(court.x,court.y+.65,court.z));
   }
  }
  for(const [key,sorted] of piles){
   const bike=bikePiles.get(key);
   const base=bike?sorted.reduce((n,g)=>n+g.index!.count,0):0;
   const set=bike?[...sorted,...bike.geometry]:sorted;
   const b=mergeGeometries(set);
   for(const g of set)g.dispose();
   if(!b)continue;
   if(low)b.deleteAttribute('uv');
   b.computeBoundingSphere();
   const m=new T.Mesh(b,this.material);m.receiveShadow=true;
   if(bike){
    const full=b.index!.count;b.setDrawRange(0,base);
    this.courtBatches.set(m,{base,full,points:bike.points});
   }
   this.group.add(m);
  }
  kit.forEach(k=>k.dispose());
  if(bedding!==kit)bedding.forEach(k=>k.dispose());
 }

 update(camera:T.Vector3){
  for(const m of this.group.children as T.Mesh[]){
   const b=m.geometry.boundingSphere;
   m.visible=!!b&&b.center.distanceToSquared(camera)<(this.distance+b.radius)**2;
   const bike=this.courtBatches.get(m);
   if(bike){
    const near=m.visible&&bike.points.some(p=>p.distanceToSquared(camera)<118*118);
    const count=near?bike.full:bike.base;
    if(m.geometry.drawRange.count!==count)m.geometry.setDrawRange(0,count);
   }
  }
 }

 dispose(){
  this.group.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose();});
  this.material?.dispose();
  this.courtBatches.clear();
  this.group.removeFromParent();
  this.group.clear();
 }
}
