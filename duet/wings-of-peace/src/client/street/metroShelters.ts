import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type {Graphics} from '../settings';
import type {Road} from '../../shared/world';
import type {Reserve} from './grid';

type Shelter = {x:number;y:number;z:number;turn:number;line:number;road:Road};
const maxStops=12, separation=176, reach=145;
const halfLength=4.18, halfDepth=1.04;
const ink=[0x277b83,0x426c9a,0x9a6339,0x4e805d] as const;
const samples=[-halfLength,-3,-2,-1,0,1,2,3,halfLength];

/** Metro street furniture, not stops on the live traffic routes. Plan only
 * after the existing lamps, parking and movement paths have been reserved. */
export function metroShelterSites(grid:Reserve):Shelter[]{
 const w=grid.w, out:Shelter[]=[];
 if(w.def.id!=='metro')return out;
 // Walk through distinct blocks before repeating a corridor. Interleave
 // the two road axes; this keeps the first few stops off one single avenue.
 const streets=w.roads.filter(r=>r.kind==='street'&&!r.deck&&r.width===18&&r.pts.length>=3);
 for(let k=0;k<5;k++)for(const [j,rd] of streets.entries()){
  const [a,b]=rd.pts[0],[u,v]=rd.pts[rd.pts.length-1],L=Math.hypot(u-a,v-b);
  if(L<145)continue;
  const dx=(u-a)/L,dz=(v-b)/L;
  if(Math.min(Math.abs(dx),Math.abs(dz))>.002 || rd.pts.some(([x,z])=>Math.abs((x-a)*dz-(z-b)*dx)>.12))continue;
  // Skip the last metres near intersections; the cross-street reserve
  // below also rejects side streets, deck approaches and turns.
  for(const shift of [0,13,-13,23,-23])for(const flip of [1,-1]){
   const at=L*([.49,.31,.69,.17,.83][k])+shift;
   if(at<45||at>L-45)continue;
   const side=(j%2===0?1:-1)*flip,ox=dz*side,oz=-dx*side;
   const x=a+dx*at+ox*13.46,z=b+dz*at+oz*13.46;
   if(Math.hypot(x-450,z-100)>1055 || (Math.abs(z-124)<13 && Math.abs(x-300)<106))continue;
   if(out.some(s=>Math.hypot(s.x-x,s.z-z)<separation))continue;
   // The metro's pedestrian trails lie at curb+1.55. Here the
   // unobstructed road-side walkway remains at least 3.4 m wide.
   let min=Infinity,max=-Infinity,clear=true;
   for(const along of samples)for(const across of [-halfDepth,-.25,.5,halfDepth]){
    const px=x+along*dx+across*ox,pz=z+along*dz+across*oz,h=w.heightAt(px,pz);
    min=Math.min(min,h);max=Math.max(max,h);
    if(grid.paved(px,pz,1.6)||grid.obstacle(px,pz,.64)||h<2)clear=false;
   }
   if(!clear||max-min>.19)continue;
   // The individual pads sink to the actual contour, while columns, roof
   // and glass stay vertical and the same height from one post to the next.
   out.push({x,y:max+.01,z,turn:Math.atan2(-ox,-oz),line:out.length+1,road:rd});
   if(out.length>=maxStops)return out;
  }
 }
 return out;
}

function deck(length:number,thickness:number,depth:number,corner:number){
 const x=length*.5,z=depth*.5,p=[[-x+corner,-z],[x-corner,-z],[x,-z+corner],[x,z-corner],
  [x-corner,z],[-x+corner,z],[-x,z-corner],[-x,-z+corner]];
 // The built roof is a closed chamfered tray, not a plane. Its outer
 // corners do not vanish when seen from the sidewalk below it.
 const coord:number[]=[],index:number[]=[];
 for(const y of [0,thickness])for(const [a,b] of p)coord.push(a,y,b);
 for(let i=1;i<7;i++)index.push(0,i,i+1,8,9+i,8+i);
 for(let i=0;i<8;i++){
  const j=(i+1)%8;index.push(i,i+8,j,j,i+8,j+8);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(coord,3));g.setIndex(index);
 const flat=g.toNonIndexed();g.dispose();flat.computeVertexNormals();
 flat.setIndex(Array.from({length:flat.attributes.position.count},(_,i)=>i));
 return flat;
}

const glyph=['111101101101111','010110010010111','111001111100111','111001111001111','101101111001001',
 '111100111001111','111100111101111','111001010010010','111101111101111','111101111001111'];
export function metroShelterArt(site:Shelter, grid:Reserve){
 const body:T.BufferGeometry[]=[],glass:T.BufferGeometry[]=[];
 const paint=(g:T.BufferGeometry,c:number,items=body)=>{
  // Preserve indexed faces and normals on the box/plane primitives.
  // The canopy has flat, split normals at each folded edge.
  g.deleteAttribute('uv');
  const col=new T.Color(c),values=new Float32Array(g.attributes.position.count*3);
  for(let i=0;i<values.length;i+=3){values[i]=col.r;values[i+1]=col.g;values[i+2]=col.b;}
  g.setAttribute('color',new T.BufferAttribute(values,3));items.push(g);
 };
 const b=(x:number,y:number,z:number,w:number,h:number,d:number,c:number)=>paint(new T.BoxGeometry(w,h,d).translate(x,y,z),c);
 const q=(x:number,y:number,z:number,w:number,h:number,c:number,items=body)=>paint(new T.PlaneGeometry(w,h).translate(x,y,z),c,items);
 const strip=(x:number,y:number,z:number,w:number,h:number,c:number)=>{
  q(x,y,z,w,h,c);paint(new T.PlaneGeometry(w,h).rotateY(Math.PI).translate(x,y,-z-1.4),c);
 };
 const stopColor=ink[(site.line-1)%ink.length],frame=0x414e50,trim=0xa6b6b4,glassTone=0x81aeb3;
 const localGround=(u:number,v:number)=>{
   const c=Math.cos(site.turn),s=Math.sin(site.turn);
   return grid.w.heightAt(site.x+u*c+v*s,site.z-u*s+v*c)-site.y;
 };
 // Large steel frame set back from the curb. Short leveling plinths
 // meet uneven pavement. Thin relief panels don't occlude the bench.
 for(const u of [-2.35,-.78,.78,2.35]){
  const z=-.70,h=localGround(u,z);
  b(u,(h-.04)/2,z,.26,-h+.13,.32,0x767974);
  b(u,1.27,z,.094,2.48,.086,frame);
  b(u,.11,z,.142,.07,.132,trim);
 }
 for(const u of [-2.35,2.35]){
  const z=.70,h=localGround(u,z);
  b(u,(h-.04)/2,z,.26,-h+.13,.32,0x767974);
  b(u,1.27,z,.088,2.48,.084,frame);
  b(u,.11,z,.142,.07,.132,trim);
  paint(new T.PlaneGeometry(1.33,1.84).rotateY(Math.PI/2).translate(u,1.43,.005),glassTone,glass);
  for(const y of [.51,1.29,2.35])b(u,y,.005,.048,.027,1.34,y===1.29?trim:frame);
 }
 paint(deck(5.38,.10,2.07,.22).translate(0,2.46,0),0x647173);
 paint(deck(5.16,.045,1.94,.20).translate(0,2.57,0),0x3c5054);
 paint(deck(4.89,.025,1.72,.20).translate(0,2.435,0),0xcbd1c2);
 b(0,2.49,.995,4.96,.066,.068,stopColor);
 b(0,2.41,.12,3.32,.04,.086,0xecebdc);
 b(0,2.39,.12,3.05,.014,.063,0xf2efcf);
 for(const u of [-1.565,0,1.565]){
  q(u,1.43,-.70,1.47,1.84,glassTone,glass);
  // A printed safety band, drawn against both faces of each back pane.
  strip(u,1.29,-.688,1.43,.042,0xb3c9c6);
 }
 for(const y of [.50,2.35])b(0,y,-.70,4.72,.035,.048,frame);
 // Timber seat and frame, timetable cabinet and waste bin.
 for(const u of [-1.83,.10]){
  const y=localGround(u,-.34);b(u,(.52+y)*.5,-.34,.069,.52-y,.075,frame);
  b(u,.43,-.34,.078,.07,.54,frame);
 }
 for(const z of [-.53,-.355,-.18])b(-.86,.483,z,2.42,.069,.14,0xb38457);
 b(-.86,.711,-.575,2.42,.106,.044,0xc79c69);
 b(-.86,.853,-.589,2.42,.105,.045,0xb88a5e);
 const hy=localGround(-3.12,-.40);
 const bin=new T.CylinderGeometry(.252,.226,.75,8).translate(-3.12,hy+.393,-.40);
 paint(bin,0x526866);
 paint(new T.CylinderGeometry(.268,.268,.068,8).translate(-3.12,hy+.793,-.40),frame);
 b(-3.12,hy+.71,-.143,.19,.075,.02,0x253232);
 b(1.66,1.57,-.49,1.01,1.13,.072,frame);
 q(1.66,1.58,-.45,.915,1.024,0xe2e5d9);
 q(1.66,2.012,-.446,.915,.16,stopColor);
 // Recessed schematic on the existing timetable panel. This is a
 // fictional local route diagram, not a layer on the real road network.
 const mx=1.66,my=1.625,mz=-.444;
 const dash=(ax:number,ay:number,bx:number,by:number,c:number,w=.026)=>{
  const dx=bx-ax,dy=by-ay;
  paint(new T.PlaneGeometry(Math.hypot(dx,dy),w).rotateZ(Math.atan2(dy,dx))
   .translate(mx+(ax+bx)*.5,my+(ay+by)*.5,mz+.001),c);
 };
 q(mx,my,mz,.82,.49,0xbec9bc);
 for(const ey of [-.177,.163])q(mx,my+ey,mz+.0006,.72,.011,0xa8b4aa);
 for(const ex of [-.32,-.11,.16,.32])q(mx+ex,my,mz+.0006,.009,.44,0xa8b4aa);
 const route:[number,number][]=[[-.33,-.12],[-.20,-.12],[-.09,.013],[.081,.013],[.183,.13],[.325,.13]];
 const branch:[number,number][]=[[-.323,.122],[-.178,.122],[-.09,-.022],[.081,-.022],[.182,-.135],[.318,-.135]];
 for(const [i,[x,y]] of branch.entries())if(i>0)dash(...branch[i-1],x,y,0xa55236);
 for(const [i,[x,y]] of route.entries())if(i>0)dash(...route[i-1],x,y,stopColor,.040);
 for(const [i,[x,y]] of route.entries()){
  q(mx+x,my+y,mz+.003,i===2?.061:.047,i===2?.061:.047,0x465b56);
  q(mx+x,my+y,mz+.004,i===2?.039:.028,i===2?.039:.028,0xf3ebd1);
 }
 for(const [x,y] of [branch[0],branch[5]]){
  q(mx+x,my+y,mz+.003,.041,.041,0x633d33);
  q(mx+x,my+y,mz+.004,.024,.024,0xf3ebd1);
 }
 for(const [i,c] of [stopColor,0xa55236].entries()){
  const x=1.30+i*.38;
  q(x,1.304,mz+.002,.087,.026,c);
  q(x+.145,1.304,mz+.002,.156,.019,0x87948a);
 }
 q(1.67,1.228,mz+.002,.69,.019,0xa1aaa0);
 // Two readable route digits and a tiny bus silhouette. Geometry in
 // place of text textures: no requests, atlas, or extra shader batch.
 const u=3.64,z=-.30,h=localGround(u,z);
 b(u,(2.79+h)/2,z,.084,2.85-h,.084,frame);
 b(u,h+.04,z,.28,.12,.27,0x767974);
 b(u,2.47,z,.76,.77,.10,frame);
 for(const side of [-1,1]){
  const face=(x:number,y:number,w:number,h:number,c:number,d=.055)=>
   paint(new T.PlaneGeometry(w,h).rotateY(side===1?0:Math.PI).translate(u+side*x,y,z+side*d),c);
  face(0,2.47,.69,.697,stopColor);
  face(0,2.657,.35,.137,0xe4e9dc,.058);
  face(0,2.68,.27,.067,frame,.060);
  for(const x of [-.103,.103])face(x,2.574,.056,.04,0xe4e9dc,.058);
  for(const [i,n] of [Math.floor(site.line/10),site.line%10].entries())
   for(const [j,bit] of [...glyph[n]].entries())if(bit==='1')
    face((i-.5)*.22+(j%3-1)*.052,2.494-Math.floor(j/3)*.044,.048,.041,0xf1f2e6,.059);
 }
 const merge=(set:T.BufferGeometry[])=>{
  const g=mergeGeometries(set)!;
  for(const a of set)a.dispose();
  g.computeBoundingSphere();
  return g;
 };
 return {body:merge(body),glass:merge(glass)};
}

export class MetroShelters{
 readonly group=new T.Group();
 readonly sites:Shelter[];
 private materials:T.Material[]=[];
 private fixtures:{node:T.Group; point:T.Vector3}[]=[];
 constructor(grid:Reserve,gfx:Graphics){
  this.group.name='Metro | street shelters';
  this.sites=gfx.effects==='low'?[]:metroShelterSites(grid);
  if(!this.sites.length)return;
  const structure=new T.MeshStandardMaterial({vertexColors:true,roughness:.72,metalness:.09});
  const glass=new T.MeshStandardMaterial({vertexColors:true,roughness:.31,side:T.DoubleSide,
    transparent:true,opacity:.33,depthWrite:false,forceSinglePass:true});
  this.materials.push(structure,glass);
  for(const m of this.materials){
   m.customProgramCacheKey=()=> 'metro-shelters-fade';
   m.onBeforeCompile=sh=>{
    sh.fragmentShader=sh.fragmentShader.replace('#include <alphatest_fragment>',
      '#include <alphatest_fragment>\n float cut=smoothstep(113.,145.,length(vViewPosition));\n'+
      ' if(cut>0. && fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))<cut)discard;');
   };
  }
  for(const site of this.sites){
   const {body,glass:pane}=metroShelterArt(site,grid),node=new T.Group();
   const m=new T.Mesh(body,structure);
   m.receiveShadow=true;node.add(m,new T.Mesh(pane,glass));
   node.position.set(site.x,site.y,site.z);node.rotation.y=site.turn;
   node.visible=false;node.updateMatrix();node.matrixAutoUpdate=false;
   this.fixtures.push({node,point:new T.Vector3(site.x,site.y+1.3,site.z)});
   this.group.add(node);
  }
 }
 update(camera:T.Vector3){
  for(const {node,point} of this.fixtures)node.visible=point.distanceToSquared(camera)<(reach+5)**2;
 }
 dispose(){
  this.group.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose();});
  this.materials.forEach(m=>m.dispose());this.group.removeFromParent();this.group.clear();
 }
}
