/**
 * Paper-comet skins, modelled for an inventory turntable + 2-D HUD sprite.
 * Pure display meshes (not entities). A sculpted paper feather / constellation
 * silhouette with porcelain paint, ceramic bands, a jewel and a carnival halo.
 */
import * as T from 'three';
import {box,Part,cylZ,loftZ,prism,sphere} from '../render/kit';
import {OrthoStudy} from '../render/ortho';
import type {Card} from './catalog';
const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.61,metalness:.26,side:T.DoubleSide});
const base=0xc3c6c5, dark=0x283542, blue=0x465763,mid=0x93a6a9,ink=0x182632;
const hues=[0xb88040,0xaf5c47,0xbe733f,0xa84e40,0x489a97,0x53899e,0x479699,0x4686a3,0xb54e33,0x9e7fbc,0xcb703a,0x4a97aa,0xa36b52,0x51a796,0xcc8d49,0x4798c2,0xc16e59,0x799eb7];
const tau=Math.PI*2;
export function comet(card:Card){
 const group=new T.Group(),k=card.shape,variant=k%4,sky=card.side==='sky';
 group.name='Crosswake · '+card.id;group.userData.studio='arcade';
 const a=hues[k],trim=card.flag.trim,gold=sky?0x99c3c1:0xd3ac6d;
 const r=[.33,.37,.41,.43][variant];
 const p=new Part(),put=(c:number,g:T.BufferGeometry)=>p.add(mat,g,c);
 const band=(z:number,w:number,c:number,sc=1)=>put(c,cylZ(r*sc,r*sc,w,20,true).translate(0,0,z));
 const gem=(x:number,y:number,z:number,sx:number,sy:number,sz:number,c:number)=>put(c,sphere(1,12,7).scale(sx,sy,sz).translate(x,y,z));
 const pennant=(angle:number,c:number,poly:[number,number][],thick=.045)=>{
  put(c,prism(poly,thick,0,-thick/2,.009).rotateZ(angle));
 };
 const hoop=(z:number,size:number,thick:number,c:number,tilt=0)=>put(c,new T.TorusGeometry(size,thick,5,30).rotateY(tilt).translate(0,0,z));
 const tab=(angle:number,z:number,len:number,height:number,dist:number,c:number)=>put(c,box(.016,height,len).translate(dist,0,z).rotateZ(angle));
 // Ivory lacquer and contrasting, slightly proud panel stripes.
 put(variant===3?blue:base,loftZ([[-3.79,.1],[-3.76,.8],[-3.52,.92],[-3.4,.99],[2.18,.99],[2.55,.93],[2.74,.7],[2.78,.015]],r,r,20));
 put(dark,loftZ([[2.64,.04],[2.64,.9],[2.895,.83],[3.32,.65],[3.61,.4],[3.85,.02]],r,r,20));
 put(a,loftZ([[3.17,.746],[3.46,.571],[3.78,.3],[3.98,.04]],r,r,20));
 gem(0,0,3.82,.076,.076,.25,gold);
 band(-3.12,.49,dark,1.014);band(-3.33,.09,a,1.034);band(-2.85,.105,gold,1.05);
 band(-2.66,.12,ink,1.02);band(-2.17,.64,a);band(-1.79,.05,dark);
 band(-1.608,.024,mid);band(-1.50,.018,mid);
 band(-.04,.23,trim,1.025);band(.107,.062,ink);band(.257,.056,a);
 band(1.18,.021,mid);band(1.94,.48,sky?trim:dark);band(2.104,.052,gold,1.04);
 band(2.33,.16,a,1.005);band(2.5,.197,dark,.985);
 for(const angle of [0,Math.PI]){
  tab(angle,-.84,.96,.136,r,sky?dark:trim);
  tab(angle,-.61,.345,.065,r+.017,base);
  for(let i=0;i<3;i++)tab(angle,-1.16+i*.1,.038,.078,r+.017,gold);
  tab(angle,.77,.52,.026,r,variant===3?base:dark);
  tab(angle,1.34,.41,.048,r,a);
  for(let i=0;i<=card.flag.motif;i++)tab(angle,.47+i*.15,.084,.064,r,trim).rotateZ(-.31);
 }
 // Feather profiles are intentionally fantastical; the halos float clear.
 const tail:number[][][]=[
  [[.19,-3.35],[.72,-3.93],[.86,-3.83],[.79,-3.34],[.34,-1.65]],
  [[.26,-3.5],[.94,-3.78],[1.04,-3.39],[.46,-2.4],[.31,-1.31]],
  [[.25,-3.39],[.85,-4.08],[1.1,-3.78],[.73,-2.74],[.39,-1.56]],
  [[.27,-3.54],[.89,-3.93],[1.05,-3.09],[.79,-2.16],[.39,-1.76]]
 ];
 for(let j=0;j<4;j++){
  const angle=(j+.22)*tau/4;
  const f=tail[variant] as [number,number][];
  pennant(angle,j%2?dark:trim,f,.064);
  pennant(angle,a,f.map(([x,z])=>[x*.78+.124,z*.78-.64]),.078);
  pennant(angle,base,[[.38,-3.41],[.74,-3.64],[.61,-3.1],[.45,-2.57]],.088);
  if(variant!==0){
   const h=variant===1?.69:variant===2?.95:1.11;
   const c=sky?base:a;
   pennant(angle,c,[[.29,-.99],[h,-1.64],[h-.119,-.99],[.4,variant===1?.41:1.01]],.037);
   pennant(angle,sky?a:base,[[.39,-.78],[h-.04,-1.46],[h-.16,-.95],[.44,.20]],.054);
  }
  if(sky||variant===2)pennant(angle+Math.PI/4,sky?trim:dark,[[.28,1.22],[.65,1.39],[.34,2.12]],.036);
  tab(angle,-2.102,.38,.101,r+.015,gold);
 }
 if(variant===2||sky)hoop(-2.61,.70,.045,gold,.25);
 if(variant===3||sky&&variant===1){
  hoop(-2.49,.825,.034,a,.25);
  for(let j=0;j<6;j++){
   const angle=j*tau/6;
   gem(.80*Math.cos(angle),.82*Math.sin(angle),-2.48-.2*Math.cos(angle),.052,.052,.12,base);
  }
 }
 if(variant===0||variant===3){
  for(const s of [-1,1]){
   const angle=s*1.27;
   pennant(angle,sky?dark:trim,[[.26,1.43],[.63,.76],[.56,1.11],[.27,2.15]]);
  }
 }
 gem(0,0,-3.78,.244,.244,.089,ink);gem(0,0,-3.84,.191,.191,.07,gold);
 // Coloured planet charms float around the ten signature styles.
 if(card.crest!==undefined){
  const n=3+card.crest, size=.755+.034*card.crest, tilt=sky?-.38:.38;
  hoop(.23,size,.039,gold,tilt);
  const axis=new T.Vector3(0,1,0);
  for(let i=0;i<n;i++){
   const t=tau*i/n,v=new T.Vector3(size*Math.cos(t),size*Math.sin(t),0).applyAxisAngle(axis,tilt);
   put(i%2?a:gold,new T.OctahedronGeometry(.111).scale(.94,.94,1.21).translate(v.x,v.y,v.z+.23));
  }
  for(let i=0;i<=card.crest;i++)band(1.29+i*.095,.045,i%2?gold:a,1.04);
 }
 p.build(group,false);group.rotation.z=.19;return group;
}
export function display(c:Card){
 const group=comet(c);
 const study=new OrthoStudy(group,8.2);
 group.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose();});
 return study;
}
const miniatures=new Map<string,string>();
export const readyThumb=(c:Card)=>miniatures.get(c.id);
let request=0;
/** Work on at most one thumbnail per idle turn while choosing a ship.
 * No synchronous geometry creation is permitted in combat feedback. */
export function prepare(items:Card[],needed:()=>boolean,notify?:(c:Card,url:string)=>void){
 const id=++request;
 const q=Array.from(new Set(items)).filter(c=>!readyThumb(c));
 function step(){
  if(id!==request||!q.length||!needed())return;
  const next=q.shift()!;
  const url=thumb(next);notify?.(next,url);
  if(q.length)schedule();
 }
 function schedule(){
  if(typeof requestIdleCallback==='function')requestIdleCallback(step,{timeout:140});
  else requestAnimationFrame(step);
 }
 if(q.length)schedule();
}
export function thumb(c:Card){
 const copy=miniatures.get(c.id);if(copy)return copy;
 const canvas=document.createElement('canvas');canvas.width=256;canvas.height=68;
 display(c).draw(canvas,{az:Math.PI-.23,elev:.19,fast:true,zoom:.99});
 const s=canvas.toDataURL();miniatures.set(c.id,s);
 if(miniatures.size>32)miniatures.delete(miniatures.keys().next().value!);
 return s;
}
