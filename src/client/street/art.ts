/** Small, instanced pieces for the passing street life. No simulation
 * object is attached to these meshes. All props are made in local axes. */
import * as T from 'three';
import {metroCommuter} from './metroCommuter';
import {harborSedan} from './harborSedan';
import {detailSedan} from '../ext/e14-ground-vehicles/detail';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
export class Parts{
 private chunks:T.BufferGeometry[]=[];
 add(g:T.BufferGeometry,hex:number){
  const a=g.index?g.toNonIndexed():g;
  if(a!==g)g.dispose();
  const n=a.attributes.position.count,c=new T.Color(hex);
  const t=new Float32Array(n*3);for(let i=0;i<n;i++)c.toArray(t,i*3);
  a.setAttribute('color',new T.BufferAttribute(t,3));
  if(a.attributes.uv)a.deleteAttribute('uv');this.chunks.push(a);
 }
 box(x:number,y:number,z:number,w:number,h:number,d:number,hex:number){
  this.add(new T.BoxGeometry(w,h,d).translate(x,y,z),hex);
 }
 // Chamfered profile in five or six horizontal rings, each with its own
 // front and rear offsets. The windscreen and tail differ in every van.
 body(rings:number[][],palette:number[]){
  const verts:number[]=[],colors:number[]=[];
  const ring=([y,w,m,p]:number[])=>{
   const b=.17;
   return [[-w+b,y,p],[w-b,y,p],[w,y,p-b],[w,y,m+b],[w-b,y,m],[-w+b,y,m],[-w,y,m+b],[-w,y,p-b]];
  };
  const tri=(a:number[],b:number[],c:number[],h:number)=>{
   verts.push(...a,...b,...c);const shade=new T.Color(h);for(let i=0;i<3;i++)colors.push(shade.r,shade.g,shade.b);
  };
  let before=ring(rings[0]);
  for(let n=1;n<rings.length;n++){
   const after=ring(rings[n]),tone=palette[n-1];
   for(let k=0;k<8;k++){
    const j=(k+1)%8;
    tri(before[k],before[j],after[j],tone);tri(before[k],after[j],after[k],tone);
   }
   before=after;
  }
  for(let k=1;k<7;k++)tri(before[0],before[k],before[k+1],palette[palette.length-1]);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();this.chunks.push(g);
 }
 done(){const all=mergeGeometries(this.chunks)!;for(const g of this.chunks)g.dispose();return all;}
}
export const carWidths=[.94,1.01,.94,.91,1.02,1],carLengths=[2.1,2.46,2.35,1.92,2.35,2.31];
// Close street silhouettes use fitted lenses and weather strips rather than
// extra materials or separate meshes. Low detail retains the original shell.
function commuterTrim(c:Parts,h:number,w:number,L:number,back:number,front:number,hatch:boolean){
 const surface=(p:number[][],normal:number[],paint:number)=>{
  const [a,b,d]=p.map(v=>new T.Vector3(...v));
  const flip=b.sub(a).cross(d.sub(a)).dot(new T.Vector3(...normal))<0;
  const order=flip?[0,2,1,0,3,2]:[0,1,2,0,2,3];
  const g=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(order.flatMap(i=>p[i]),3));
  g.computeVertexNormals();c.add(g,paint);
 };
 const sidePane=(side:number,lo:number,hi:number,a:number,b:number,c1:number,d:number,paint:number)=>{
  const at=(u:number,z:number)=>[side*(w-.08-.14*u+.004),1.04+(h-.095-1.04)*u,z];
  surface([at(lo,a),at(lo,b),at(hi,c1),at(hi,d)],[side,0,0],paint);
 };
 for(const side of [-1,1]){
  const rear=(u:number)=>(-L+.24)*(1-u)+back*u+.17;
  const nose=(u:number)=>1.12*(1-u)+front*u-.17;
  const pillar=hatch?-.20:-.34;
  sidePane(side,.08,.94,pillar+.035,nose(.08)-.01,nose(.94)-.01,pillar-.015,0x435f70);
  sidePane(side,.08,.94,rear(.08)+.025,pillar-.037,pillar-.085,rear(.94)+.04,0x395761);
  sidePane(side,.77,.89,pillar+.014,nose(.77)-.04,nose(.89)-.04,pillar+.005,0x597887);
  const f=(x:number,y:number)=>[side*x,y,L-.011];
  surface([f(.38,.846),f(.76,.862),f(.70,.786),f(.41,.775)],[0,0,1],hatch?0xf1e3bc:0xd4ebee);
  surface([f(.43,.787),f(.68,.800),f(.65,.775),f(.46,.762)],[0,0,1],0xc2a87a);
  const r=(x:number,y:number)=>[side*x,y,-L-.011];
  surface([r(.39,.780),r(.76,.821),r(.71,.741),r(.42,.715)],[0,0,-1],hatch?0xaf4338:0x982f3b);
  c.box(side*(w+.010),.843,hatch?-.34:-.48,.026,.026,.171,0x5f6d71);
  c.box(side*(w+.010),.843,hatch?.47:.38,.026,.026,.171,0xa1b0b5);
 }
 if(hatch)c.box(0,.66,-L+.01,.51,.038,.055,0x586464);
 else c.box(0,.623,L-.02,.91,.03,.045,0x384b51);
}
export function smallCar(type:number,finished=false,harborCity=false){
 if(harborCity&&type===0&&finished)return detailSedan(harborSedan());
 const c=new Parts(),van=type===1,taxi=type===2,hatch=type===3,suv=type===4,ev=type===5;
 const paint=[0x6091a0,0xe3dad0,0xd99d45,0xbb6559,0x728388,0xd8d8df][type];
 const h=[1.47,2.11,1.52,1.47,1.76,1.52][type],L=carLengths[type],w=carWidths[type];
 const back=van?-L+.27:hatch?-L+.37:suv?-L+.40:ev?-L+.64:taxi?-1.12:-1.47;
 const front=van?.78:suv?.76:ev?.63:.52;
 const detail=finished&&(hatch||ev);
 c.body([
  [.22,w-.12,-L+.07,L-.08],[.38,w,-L,L],[.9,w,-L,L-.07],
  [1,w-.06,-L+.08,L-.29],[1.04,w-.08,-L+.24,van?1.2:suv?1.37:1.12],
  [h-.095,w-.22,back,front],
  [h,w-.29,back+.05,front-.04]
 ],[0x2b3740,paint,paint,paint,0x34485b,paint]);
 for(const side of [-1,1]){
  if(!detail){
   c.box(side*.57,.712,L-.014,.35,.135,.08,0xfff3cf);
   c.box(side*.57,.76,-L,.33,.13,.064,0xbc5246);
   c.box(side*(w-.125),h*.5+.47,-.27,.12,h-1.02,.084,paint);
  }
  c.box(side*w,1.03,.92,.21,.13,.17,0x47545e);
  c.box(side*w,.378,0,.055,.082,2*(L-1.01),0x394853);
  if(!detail)c.box(side*(w-.008),.839,.21,.044,.05,.264,0xb3bbbf);
  if(taxi)c.box(side*w,.656,0,.023,.086,2*(L-1.01),0xf9efcf);
  if(van)c.box(side*(w-.43),h+.141,-1.05,.065,.06,1.79,0x657077);
 }
 c.box(0,.5,L,.77,ev?.065:.138,.073,0x33414a);
 if(ev){c.box(0,.74,L-.018,1.26,.06,.08,0xcaddeb);c.box(0,.76,-L+.028,1.30,.055,.082,0xa52f38);}
 if(suv){c.box(0,.41,L,.98,.22,.058,0x555d61);for(const a of [-1,1])c.box(a*.60,h+.032,-.27,.055,.066,1.47,0x555c63);}
 if(hatch)c.box(0,h-.026,back+.024,.46,.033,.080,0xbf4b46);
 c.box(0,.49,-L,.56,.145,.048,0xded5b9);
 if(detail)commuterTrim(c,h,w,L,back,front,hatch);
 if(taxi)c.box(0,h+.073,-.08,.52,.15,.25,0xffe6a5);
 if(van){
  c.box(0,.732,-L,.032,.501,.027,0x5c6467);
  c.box(.102,.855,-L,.114,.054,.039,0x32393e);
  for(const s of [-1,1])c.box(s*(w-.107),1.504,-1.245,.155,.965,1.62,paint);
  c.box(0,h+.067,-1.05,1.38,.13,1.57,0xa4b1b3);
 }
 return c.done();
}
export const jackets=[0xcc8344,0x498583,0x944852];
export const skin=[0xb78263,0xd7aa87,0xbe9074];
export function walker(type:number,finished=false){
 const p=new Parts(),coat=jackets[type],face=skin[type],hair=[0x493425,0x393a42,0x6a4631][type];
 const cap=type===1,scarf=type===2;
 const layer=(y:number,z:number,u:number,v:number,height:number,top:number,hex:number)=>{
  p.add(new T.CylinderGeometry(top,1,height,8).scale(u,1,v).translate(0,y,z),hex);
 };
 layer(.77,0,.196,.134,.158,.97,0x3c4956);
 layer(1.04,0,.205,.151,.584,1.043,coat);
 layer(1.331,0,.213,.158,.085,.64,coat);
 layer(.785,0,.209,.155,.046,.975,0x43535b);
 p.box(0,1.06,.151,.016,.508,.015,0x40494b);
 layer(1.398,0,finished&&cap?.073:.098,finished&&cap?.073:.09,.171,.924,face);
 if(finished&&cap)layer(1.36,0,.125,.127,.073,.78,0xc1c8b9);
 else layer(1.372,0,.158,.151,.092,.83,scarf?0xe4bd84:0xd7d8cc);
 if(scarf)p.box(.093,1.291,.145,.086,.243,.04,0xc29b67);
 if(finished&&cap)metroCommuter(p,face);
 else{
 layer(1.548,.016,.097,.103,.224,1.19,face);
 layer(1.654,-.012,.127,.135,.112,.78,hair);
 if(cap)p.box(0,1.63,.11,.225,.025,.178,0x41566a);
 }
 if(scarf)layer(1.506,-.099,.083,.061,.24,1.19,hair);
 if(type!==2){
  const bag=type===0?0x435760:0x6b5140;
  layer(1.11,-.18,.177,.10,.397,.86,bag);
  p.box(0,1.043,-.264,.225,.148,.044,0x34434a);
  p.box(0,1.101,-.289,.191,.018,.012,0xaeac9a);
  for(const side of [-1,1])p.box(.115*side,1.174,.118,.043,.351,.042,bag);
 }
 return p.done();
}
// A single tinted instancing pool for articulated limbs. Both ends overlap
// the joint slightly so the silhouette stays closed even when walking uphill.
export function sleeve(){
 const p=new Parts();
 p.add(new T.CylinderGeometry(.525,.428,1,6),0xffffff);
 return p.done();
}
export function shoe(){
 const p=new Parts();
 p.box(0,.014,.022,.131,.028,.256,0x545354);
 p.box(0,.059,.012,.133,.078,.227,0x272e35);
 p.box(0,.098,-.02,.121,.062,.139,0x313843);
 return p.done();
}
export class Pool {
 public node:T.InstancedMesh;
 private alpha:T.InstancedBufferAttribute;
 constructor(parent:T.Group,label:string,geometry:T.BufferGeometry,cap:number,shadow=false){
  this.alpha=new T.InstancedBufferAttribute(new Float32Array(cap),1).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('districtAlpha',this.alpha);
  const m=shadow?new T.MeshBasicMaterial({color:0x171c20,transparent:true,opacity:.35,depthWrite:false}):
   new T.MeshStandardMaterial({vertexColors:true,metalness:.035,roughness:.81});
  m.customProgramCacheKey=()=>shadow?'neighbour-shadow-01':'neighbour-matte-01';
  m.onBeforeCompile=s=>{
   s.vertexShader='attribute float districtAlpha; varying float vStreet;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvStreet=districtAlpha;');
   s.fragmentShader='varying float vStreet;\n'+s.fragmentShader.replace('#include <alphatest_fragment>',
    '#include <alphatest_fragment>\nif(vStreet<.999 && fract(dot(floor(gl_FragCoord.xy),vec2(.75487,.56984)))>vStreet)discard;');
  };
  this.node=new T.InstancedMesh(geometry,m,cap);this.node.name=label;this.node.count=0;
  this.node.instanceMatrix.setUsage(T.DynamicDrawUsage);this.node.receiveShadow=!shadow;
  this.node.frustumCulled=false;this.node.visible=false;parent.add(this.node);
 }
 add(matrix:T.Matrix4,a:number,tint?:T.Color) {
  const n=this.node.count;if(n>=this.alpha.count)return;
  if(tint)this.node.setColorAt(n,tint);
  this.alpha.setX(n,a);this.node.setMatrixAt(n,matrix);this.node.count++;
 }
 update(){
  const n=this.node.count;
  this.node.visible=n>0;
  if(n>0){
   this.alpha.clearUpdateRanges();this.alpha.addUpdateRange(0,n);this.alpha.needsUpdate=true;
   const c=this.node.instanceColor;
   if(c){c.clearUpdateRanges();c.addUpdateRange(0,3*n);c.needsUpdate=true}
   const m=this.node.instanceMatrix;m.clearUpdateRanges();m.addUpdateRange(0,16*n);m.needsUpdate=true;
  }
 }
}
