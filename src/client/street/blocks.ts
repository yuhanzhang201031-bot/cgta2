/**
 * Lot bookkeeping for destructible town scenery. With a BuildingCollapse attached (the default, see district.ts)
 * a building hit hands the lot to the physics collapse (collapse/collapse.ts): this class then only hides the lot's
 * baked mesh, keeps the offline collision height in step and raises dust. Without it the old behaviour below runs:
 *
 * A tiny arcade state machine for regular town scenery. It reacts to the
 * game's existing "building" scene cue; it never examines a vehicle, source,
 * impact direction, material strength, structural path, or real-world data.
 * All supported buildings have the same two art swaps. No debris simulation.
 */
import * as T from 'three';
import type {Building, World} from '../../shared/world';
import {RNG} from '../../shared/noise';
import {nearLot} from './grid';
import {CHIPS, FACES, crownArt, dressLot, plasterChunk} from './lotArt';
import type {Traffic} from './traffic';
import type {BuildingCollapse} from './collapse/collapse';
type Span={geo:T.BufferGeometry;offset:number;size:number;base?:Float32Array;color?:Float32Array};
type Chip={m:T.Matrix4;c:T.Color};
type Stage={b:Building;n:number;original:number;phase:0|1|2;due:number;last:number;silhouette:number;chips:Chip[];wear:T.Matrix4[]};
type Puff={start:number;x:number;y:number;z:number;scale:number};
const allowed=new Set(['apartment','house','chalet','skyscraper','tower','mudhouse','shed','factory','warehouse']);
const M=new T.Matrix4(),V=new T.Vector3(),S=new T.Vector3(),Q=new T.Quaternion(),E=new T.Euler();
const d2=(x:number,z:number)=>x*x+z*z;
// One little painted decal per facade instead of opaque rectangles.
// Stains, scraped plaster and hand-drawn fissures; simply an art overlay.
function wearMap(){
 const c=document.createElement('canvas');c.width=c.height=192;
 const g=c.getContext('2d')!,r=new RNG(7342);
 g.translate(96,96);
 const h=g.createRadialGradient(0,0,9,0,0,94);
 h.addColorStop(0,'rgba(30,26,26,.81)');h.addColorStop(.73,'rgba(53,43,38,.48)');h.addColorStop(1,'rgba(55,43,37,0)');
 g.fillStyle=h;g.fillRect(-96,-96,192,192);
 for(let i=0;i<50;i++){
  const a=r.next()*Math.PI*2,len=r.next()*50,x=Math.cos(a)*len,y=Math.sin(a)*len;
  g.save();g.translate(x,y);g.rotate(a);
  g.fillStyle=r.pick(['#463e38ad','#2a2726b6','#85746487','#1f1f22ac']);
  g.beginPath();g.moveTo(-7,-7);g.lineTo(4,3);g.lineTo(12,4);g.lineTo(r.range(6,20),9);
  g.lineTo(1,11);g.lineTo(-6,5);g.closePath();g.fill();g.restore();
 }
 for(let i=0;i<15;i++){
  const a=r.range(0,.32)+2*Math.PI*i/15;
  g.save();g.rotate(a);g.lineJoin='round';g.beginPath();
  let x=15,z=0;g.moveTo(x,z);
  for(let n=0;n<6;n++){
   x+=r.range(5,12);z+=r.range(-10,10);g.lineTo(x,z);
   if(n===3){g.moveTo(x+9,z+11);g.lineTo(x,z)}
  }
  g.lineWidth=r.range(2.6,5);g.strokeStyle='#a2937e90';g.stroke();
  g.lineWidth=r.range(1,2.7);g.strokeStyle='#302d29f0';g.stroke();g.restore();
 }
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t;
}
class Dust {
 private clouds:Puff[]=[];
 private mesh:T.InstancedMesh;
 private alpha:T.InstancedBufferAttribute;
 constructor(group:T.Group,private count:number){
  const pixels=new Uint8Array(32*32*4);
  for(let y=0;y<32;y++)for(let x=0;x<32;x++){
   const u=x/15.5-1,v=y/15.5-1,a=Math.max(0,1-u*u-v*v);
   pixels.set([255,255,255,Math.round(165*a*a*(.95+.05*Math.sin(x*y+x*3+y*13)))],(x+32*y)*4);
  }
  const tex=new T.DataTexture(pixels,32,32);tex.magFilter=T.LinearFilter;tex.needsUpdate=true;
  const mat=new T.MeshBasicMaterial({map:tex,color:0xb7a592,transparent:true,depthWrite:false,side:T.DoubleSide});
  mat.customProgramCacheKey=()=> 'street-haze-v1';
  mat.onBeforeCompile=s=>{
   s.vertexShader='attribute float softness;varying float dustFade;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ndustFade=softness;');
   s.fragmentShader='varying float dustFade;\n'+s.fragmentShader.replace('#include <alphatest_fragment>','#include <alphatest_fragment>\ndiffuseColor.a*=dustFade;');
  };
  const g=new T.PlaneGeometry(1,1);
  this.alpha=new T.InstancedBufferAttribute(new Float32Array(count),1).setUsage(T.DynamicDrawUsage);
  g.setAttribute('softness',this.alpha);
  this.mesh=new T.InstancedMesh(g,mat,count);this.mesh.name='street/dust';this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  this.mesh.frustumCulled=false;this.mesh.visible=false;this.mesh.count=0;group.add(this.mesh);
 }
 add(t:number,b:Building,last:boolean){
  const n=last?10:5,r=new RNG(Math.abs(Math.trunc(b.x*1231+b.z*11))+1);
  for(let i=0;i<n;i++){
   const x=(r.next()-.5)*b.w,z=(r.next()-.5)*b.d;
   this.clouds.push({start:t+.025*i,x:b.x+x*b.cos+z*b.sin,z:b.z-x*b.sin+z*b.cos,
    y:b.y+(last?2:b.h*.66+r.range(-1,1)),scale:Math.min(35,Math.max(5,Math.min(b.w,b.d)*r.range(.56,.95)))*(last?1:.65)});
  }
  if(this.clouds.length>this.count)this.clouds.splice(0,this.clouds.length-this.count);
 }
 reset(){this.clouds.length=0;this.mesh.count=0;this.mesh.visible=false;}
 update(t:number,cam:T.Camera){
  let n=0;
  for(let i=this.clouds.length-1;i>=0;i--){
   const h=this.clouds[i],f=(t-h.start)/1.6;
   if(f>=1){this.clouds.splice(i,1);continue;}
   if(f<0||d2(h.x-cam.position.x,h.z-cam.position.z)>1200**2)continue;
   const a=h.scale*(.62+f);
   this.alpha.setX(n,.84*(1-f*f));
   this.mesh.setMatrixAt(n++,M.compose(V.set(h.x+a*.15*f,h.y+f*a*.38,h.z),cam.quaternion,S.set(a*1.4,a,1)));
  }
  this.mesh.visible=n>0;this.mesh.count=n;
  if(n){this.mesh.instanceMatrix.needsUpdate=true;this.alpha.needsUpdate=true;}
 }
}
export class Blocks {
 private ids=new Map<Building,number>();
 private owners=new WeakMap<T.BufferGeometry,Building>();
 private spans=new Map<Building,Span[]>();
 private states=new Map<Building,Stage>();
 private clock=0;private dirty=false;
 private dust:Dust;
 private batch?:T.InstancedMesh;
 private decals?:T.InstancedMesh;
 private origin={x:1e9,z:1e9};
 private near:Building[]=[];
 /** real-time physics collapse; when set it replaces the two-step art swap */
 physics?:BuildingCollapse;
 private hidden=new Set<Building>();
 /** hangars never collapse, so they are kept apart from spans: only a stand-in model hides them (airfrontScenery.ts) */
 private sheds=new Map<Building,Span[]>();
 reskin(b:Building){
  for(const {geo,offset,size} of this.sheds.get(b)??[]){
   const pos=geo.getAttribute('position') as T.BufferAttribute,a=pos.array as Float32Array;
   for(let j=0;j<size;j+=3){a[offset+j]=b.x;a[offset+j+1]=b.y;a[offset+j+2]=b.z}
   pos.addUpdateRange(offset,size);pos.needsUpdate=true;
  }
  this.sheds.delete(b);
 }
 private origH=new Map<Building,number>();
 /** room is the offline in-memory match world (collision); undefined online, where only the picture changes */
 constructor(private w:World,private room:World|undefined,private group:T.Group,private traffic:Traffic,low:boolean){
  w.buildings.forEach((b,i)=>this.ids.set(b,i));
  this.dust=new Dust(group,low?20:42);
 }
 tag(g:T.BufferGeometry,b:Building){this.owners.set(g,b)}
 /** Lots drawn as instanced models (render/metroTowers.ts) have no baked mesh here: `show` gets the part that stands. */
 private models=new Map<Building,(part:number)=>void>();
 standin(b:Building,show:(part:number)=>void){if(allowed.has(b.type)){this.spans.set(b,[]);this.models.set(b,show)}}
 tile(g:T.BufferGeometry,parts:T.BufferGeometry[]){
  let off=0;
  for(const p of parts){
   const b=this.owners.get(p),n=(p.index?.count??p.attributes.position.count)*3;
   if(b&&allowed.has(b.type)){
    const a=this.spans.get(b)??[];a.push({geo:g,offset:off,size:n});this.spans.set(b,a);
   }else if(b?.type==='hangar'){
    const a=this.sheds.get(b)??[];a.push({geo:g,offset:off,size:n});this.sheds.set(b,a);
   }
   off+=n;
  }
 }
 eligible(b:Building){return this.spans.has(b)}
 phase(b:Building){return this.states.get(b)?.phase??0}
 /**
  * A building impact from the match events. energy/radius describe the blast (game.ts blastOf); the old art swap
  * ignores them.
  */
 cue(x:number,y:number,z:number,energy=30,radius=2.2) {
  if(!Number.isFinite(x+y+z))return;
  const b=this.w.buildingsNear(x,z,this.near).find(p=>this.spans.has(p)&&nearLot(p,x,z,1.25)&&y>=p.y-3&&y<=p.y+p.h+1.5);
  if(!b)return;
  if(this.physics?.eligible(b)){
   if(!this.physics.damaged(b))this.traffic.clearSpace(b.x,b.z,Math.hypot(b.w,b.d)*.5+23,true);
   this.physics.hit(b,x,y,z,energy,radius);
   return;
  }
  if(!this.room)return;
  const prev=this.states.get(b);
  if(prev) {
   // Coalesce identical cues in a packet. A distinct later cue arms
   // the final visual state after the first one has been readable.
   if(prev.phase===2||prev.due!==Infinity||this.clock-prev.last<.15)return;
   prev.due=Math.max(this.clock+.41,prev.last+.95);return;
  }
  this.traffic.clearSpace(b.x,b.z,Math.hypot(b.w,b.d)*.5+23,true);
  this.states.set(b,{b,n:this.ids.get(b)!,phase:0,due:this.clock+.23,last:this.clock,original:b.h,silhouette:0,chips:[],wear:[]});
 }
 /** Hide the lot's baked mesh: the physics pieces are drawn in its place. Restored by reset(). */
 hideOriginal(b:Building){
  if(this.hidden.has(b))return;this.hidden.add(b);this.models.get(b)?.(0);
  for(const span of this.spans.get(b)??[]){
   const {offset,size}=span,pos=span.geo.getAttribute('position') as T.BufferAttribute,a=pos.array as Float32Array;
   const col=span.geo.getAttribute('color') as T.BufferAttribute;
   if(!span.base){span.base=a.slice(offset,offset+size);span.color=(col.array as Float32Array).slice(offset,offset+size)}
   for(let j=0;j<size;j+=3){a[offset+j]=b.x;a[offset+j+1]=b.y;a[offset+j+2]=b.z}
   pos.addUpdateRange(offset,size);pos.needsUpdate=true;
  }
 }
 /** Offline only: the lot's collision height follows what still stands (camera and room use the same value). */
 footprint(b:Building,h:number){
  const n=this.ids.get(b);if(n===undefined||!this.room)return;
  const f=this.room.buildings[n];if(!f||f.x!==b.x||f.z!==b.z)return;
  if(!this.origH.has(b))this.origH.set(b,b.h);
  const base=Math.max(0,this.w.heightAt(b.x,b.z)-b.y);
  b.h=f.h=Math.max(base+1.45,Math.min(b.h,h));
 }
 burst(b:Building,big:boolean){this.dust.add(this.clock,b,big)}
 private change(st:Stage,phase:0|1|2) {
  const {b,n,original}=st;
  if(!this.room)return;
  const footprint=this.room.buildings[n];
  if(!footprint||footprint.x!==b.x||footprint.z!==b.z)return;
  // Local movement uses the SAME height in the camera and offline room.
  // A collapsed lot remains a clearly visible low obstacle, never an
  // invisible tower or a debris field on the carriageway.
  const base=Math.max(0,this.w.heightAt(b.x,b.z)-b.y);
  const h=phase===2?base+1.45:phase===1?Math.max(base+2.5,original*.73):original;
  b.h=footprint.h=h;
  // Only the rendered facade shifts to make room for open upper bays.
  // The existing scene height, collision and transition timing are unchanged.
  const relief=phase===1?crownArt(b,original).gap:0;
  st.phase=phase;st.last=this.clock;st.due=Infinity;st.chips=[];st.wear=[];
  this.models.get(b)?.(phase===0?1:phase===1?Math.max(.05,(h-relief)/original):0);
  for(const span of this.spans.get(b)!){
   const {offset,size}=span,pos=span.geo.getAttribute('position') as T.BufferAttribute,col=span.geo.getAttribute('color')as T.BufferAttribute;
   const a=pos.array as Float32Array,c=col.array as Float32Array;
   if(!span.base){span.base=a.slice(offset,offset+size);span.color=c.slice(offset,offset+size)}
   if(phase===0){
    a.set(span.base,offset);c.set(span.color!,offset);span.base=undefined;span.color=undefined;
   }else for(let j=0;j<size;j+=3){
    const i=offset+j;
    if(phase===2){a[i]=b.x;a[i+1]=b.y;a[i+2]=b.z;continue}
    const v=span.base[j+1]-b.y;
    a[i+1]=span.base[j+1]+h-original-relief;
    const dim=.36+.24*Math.max(0,1-v/original);
    c[i]=span.color![j]*dim;c[i+1]=span.color![j+1]*dim;c[i+2]=span.color![j+2]*dim;
   }
   pos.addUpdateRange(offset,size);pos.needsUpdate=true;
   if(phase!==2){col.addUpdateRange(offset,size);col.needsUpdate=true}
  }
  this.dirty=true;if(!phase)return;
  Object.assign(st,dressLot(b,original,n,phase));
  this.dust.add(this.clock,b,phase===2);
 }
 // A short vertical wipe between two prefabs. Recede behind dust
 // without stretching windows or changing neighboring lots. No moving
 // rubble or projectiles: only this lot changes, and it stays blocked.
 private settle(st:Stage){
  const {b,n,original}=st;
  const relief=crownArt(b,original).gap;
  const u=Math.max(0,(st.due-this.clock)/.36);
  const base=Math.max(0,this.w.heightAt(b.x,b.z)-b.y);
  const low=base+1.45,high=Math.max(base+2.5,original*.73);
  const h=low+(high-low)*u*u*(3-2*u);
  if(!Number.isFinite(h)||h>=b.h)return;
  const shift=h-b.h;
  if(b.h===high)this.dust.add(this.clock,b,true);
  if(this.room)this.room.buildings[n].h=h;b.h=h;
  this.models.get(b)?.(Math.max(0,(h-relief)/original));
  for(const s of this.spans.get(b)!){
   const p=s.geo.getAttribute('position')as T.BufferAttribute,a=p.array as Float32Array;
   for(let j=1;j<s.size;j+=3)a[s.offset+j]=s.base![j]+h-original-relief;
   p.addUpdateRange(s.offset,s.size);p.needsUpdate=true;
  }
  M.makeTranslation(0,shift,0);
  for(const p of st.chips)p.m.premultiply(M);
  for(const f of st.wear)f.premultiply(M);
  this.dirty=true;
 }
 update(dt:number,cam:T.Camera){
  this.clock+=dt;
  for(const st of this.states.values()){
   if(this.clock>=st.due)this.change(st,st.phase===0?1:2);
   else if(st.phase===1&&dt>0&&st.due-this.clock<.36)this.settle(st);
  }
  this.dust.update(this.clock,cam);
  if(!this.states.size)return;
  const {x,z}=cam.position;
  if(!this.dirty&&d2(x-this.origin.x,z-this.origin.z)<40**2)return;
  this.origin={x,z};this.dirty=false;
  // Grow only on demand: the first changed lot does not allocate an
  // entire city's worth of instance transforms and colours.
  const cap=Math.min(this.w.buildings.length,Math.max(16,T.MathUtils.ceilPowerOfTwo(this.states.size)));
  if(this.batch&&this.batch.instanceMatrix.count<cap*CHIPS){
   const previous=[this.batch,this.decals!];
   for(const p of previous){
    this.group.remove(p);p.dispose();p.geometry.dispose();
    const mat=p.material as T.MeshBasicMaterial;mat.map?.dispose();mat.dispose();
   }
   this.batch=undefined;this.decals=undefined;
  }
  if(!this.batch){
   const b=new T.InstancedMesh(plasterChunk(),new T.MeshStandardMaterial({vertexColors:true,roughness:.94,metalness:.023}),cap*CHIPS);
   b.name='street/stage';b.count=0;b.frustumCulled=false;b.receiveShadow=true;
   b.instanceMatrix.setUsage(T.DynamicDrawUsage);this.batch=b;this.group.add(b);
   const mat=new T.MeshBasicMaterial({map:wearMap(),transparent:true,depthWrite:false,alphaTest:.04});
   const deco=new T.InstancedMesh(new T.PlaneGeometry(1,1),mat,cap*FACES);
   deco.name='street/plaster';deco.count=0;deco.frustumCulled=false;
   deco.instanceMatrix.setUsage(T.DynamicDrawUsage);this.decals=deco;this.group.add(deco);
  }
  let n=0,m=0;const deco=this.decals!;
  for(const st of this.states.values()){
   const distance2=d2(st.b.x-x,st.b.z-z);
   if(distance2>2000**2)continue;
   for(const k of st.wear)deco.setMatrixAt(m++,k);
   // Only near views need individual window edges and tiny loose tiles.
   // At distance keep the facade marks or the low perimeter and centre.
   const count=distance2<650**2?st.chips.length:st.phase===2?13:st.silhouette;
   for(let i=0;i<count;i++){
    const p=st.chips[i];this.batch.setMatrixAt(n,p.m);this.batch.setColorAt(n++,p.c);
   }
  }
  deco.count=m;deco.visible=!!m;
  if(m){deco.instanceMatrix.clearUpdateRanges();deco.instanceMatrix.addUpdateRange(0,m*16);deco.instanceMatrix.needsUpdate=true}
  this.batch.count=n;this.batch.visible=!!n;
  for(const a of [this.batch.instanceMatrix,this.batch.instanceColor])if(a&&n){a.clearUpdateRanges();a.addUpdateRange(0,n*a.itemSize);a.needsUpdate=true}
 }
 reset(){
  for(const st of this.states.values())if(st.phase)this.change(st,0);
  // lots the physics took over: put the baked mesh and the original height back
  for(const b of this.hidden){
   this.models.get(b)?.(1);
   for(const span of this.spans.get(b)??[]){
    if(!span.base)continue;
    const pos=span.geo.getAttribute('position') as T.BufferAttribute,col=span.geo.getAttribute('color') as T.BufferAttribute;
    (pos.array as Float32Array).set(span.base,span.offset);(col.array as Float32Array).set(span.color!,span.offset);
    pos.addUpdateRange(span.offset,span.size);pos.needsUpdate=true;col.addUpdateRange(span.offset,span.size);col.needsUpdate=true;
    span.base=undefined;span.color=undefined;
   }
  }
  this.hidden.clear();
  for(const [b,h] of this.origH){b.h=h;const n=this.ids.get(b),f=n===undefined?undefined:this.room?.buildings[n];if(f&&f.x===b.x&&f.z===b.z)f.h=h}
  this.origH.clear();
  this.physics?.reset();
  this.states.clear();this.clock=0;this.dust.reset();
  if(this.batch){this.batch.visible=false;this.batch.count=0}
  if(this.decals){this.decals.visible=false;this.decals.count=0}
 }
}
