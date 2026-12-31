/**
 * Three original, unarmed rescue vessels. The editable meshes are the same in
 * the game, refit bay, photo exports and dock. All distances are art units.
 */
import * as T from 'three';
import { box, cylX, cylY, cylZ, loftZ, sphere } from '../render/kit';
import { joinMarine,compactShipGeometry } from '../render/marinePack';
import type {Explorer} from './fleet';
import {OrthoStudy} from '../render/ortho';
type V=[number,number,number];
const TAU=Math.PI*2;
const common={ink:0x152e3f,iron:0x445c66,rim:0xd5e1df,white:0xf3f2df,gold:0xffaf38,orange:0xf26738,
  visor:0x194560,deep:0x0d283a,foam:0xa0f3f9,line:0x87abb9};
export type ResearchModel={root:T.Group,length:number,beam:number,polys:number};
const known=new Map<string,ResearchModel>();
const studies=new Map<string,OrthoStudy>();
export function researchCraft(sub:Explorer):ResearchModel{
 const found=known.get(sub.id);if(found)return found;
 const root=new T.Group();root.name='Expedition / '+sub.code;
 const buckets:T.BufferGeometry[][]=[[],[],[]];
 const {ink,iron,rim,white,gold,orange,visor,deep,foam,line}=common;
 const colour=sub.hull;
 const add=(color:number,g:T.BufferGeometry,kind=0)=>{
   const n=g.attributes.position.count,c=new T.Color(color);
   const tint=new Float32Array(n*3);for(let k=0;k<tint.length;k+=3){tint[k]=c.r;tint[k+1]=c.g;tint[k+2]=c.b}
   if(!g.attributes.normal)g.computeVertexNormals();
   for(const a of Object.keys(g.attributes))if(a!=='position'&&a!=='normal')g.deleteAttribute(a);
   if(kind===1&&g.attributes.normal){
     // Broad coloured reflections baked into the acrylic, never face coplanar
     // overlays. They stay legible on small devices as well as in the dock.
     const normal=g.attributes.normal;
     for(let i=0;i<n;i++){
       const yy=normal.getY(i),zz=normal.getZ(i),xx=Math.abs(normal.getX(i));
       const sky=Math.max(0,yy)*.176;
       const glint=.38*Math.pow(Math.max(0,yy*.58+zz*.49+xx*.651),46);
       const edge=Math.max(0,Math.min(1,(yy+.52)/.95));
       const scatter=Math.min(1,sky+glint);
       tint[3*i]=c.r*(.31+.74*edge)+scatter*.46;
       tint[3*i+1]=c.g*(.4+.65*edge)+scatter*.92;
       tint[3*i+2]=c.b*(.36+.64*edge)+scatter;
     }
   }
   g.setAttribute('color',new T.BufferAttribute(tint,3));buckets[kind].push(g);
 };
 const ball=(c:number,x:number,y:number,z:number,w:number,h:number,d:number,k=0,n=20)=>
    add(c,sphere(1,n,Math.ceil(n*.63)).scale(w,h,d).translate(x,y,z),k);
 const bar=(c:number,x:number,y:number,z:number,w:number,h:number,d:number,rx=0,ry=0,rz=0,k=0)=>
   add(c,box(w,h,d).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z),k);
 const rod=(c:number,a:V,b:V,r:number,n=7,k=0)=>{
   const A=new T.Vector3(...a),B=new T.Vector3(...b),delta=B.clone().sub(A),axis=A.lerp(B,.5);
   const g=cylY(r,r,delta.length(),n,true);
   g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize()));
   add(c,g.translate(...axis.toArray()),k);
 };
 const rimZ=(c:number,x:number,y:number,z:number,w:number,h:number,rad:number,n=22,k=0)=>{
   add(c,new T.TorusGeometry(1,rad/w,5,n).scale(w,h,w).translate(x,y,z),k);
 };
 const rib=(c:number,s:number,z:number,y:number,r:number)=>{
   add(c,cylX(r,.12,14).translate(s,y,z));
   add(visor,cylX(r*.78,.13,14).translate(s+Math.sign(s)*.034,y,z),1);
   rod(foam,[s+Math.sign(s)*.108,y+r*.28,z-r*.42],[s+Math.sign(s)*.108,y+r*.48,z+r*.25],r*.057,5,2);
 };
 const hatch=(x:number,y:number,z:number,r:number)=>{
   add(ink,cylY(r*1.03,r*1.1,.13,20).translate(x,y,z));
   add(rim,cylY(r,r,.12,20).translate(x,y+.084,z));
   add(iron,cylY(r*.82,r*.793,.087,16).translate(x,y+.15,z));
   add(colour,cylY(r*.68,r*.67,.09,16).translate(x,y+.177,z));
   for(let i=0;i<6;i++)bar(white,x+r*.915*Math.cos(i*TAU/6),y+.16,z+r*.915*Math.sin(i*TAU/6),.088,.04,.088);
 };
 const porthole=(s:number,x:number,y:number,z:number,r:number)=>rib(rim,x*s,z,y,r);
 const streamer=(x:number,y:number,z:number,angle=0)=>{
   rod(ink,[x,y-.14,z],[x,y+.66,z+angle],.064);
   add(foam,cylY(.11,.11,.21,9).translate(x,y+.69,z+angle),2);
   add(colour,cylY(.116,.116,.09,9).translate(x,y+.84,z+angle));
 };
 const lamp=(x:number,y:number,z:number,width:number)=>{
   add(ink,cylZ(width*.84,width,.31,12).translate(x,y,z));
   add(rim,cylZ(width*1.04,width*1.04,.089,12).translate(x,y,z+.145));
   add(foam,cylZ(width*.8,width*.8,.077,12).translate(x,y,z+.19),2);
 };
 const cap=(x:number,y:number,z:number,w:number,h:number,d:number,c:number)=>{
  const shape:[number,number][]=[[-.5,.01],[-.475,.6],[-.408,.968],[-.292,1],[.29,1],[.416,.914],[.473,.6],[.5,.001]];
  add(c,loftZ(shape.map(([pos,r])=>[pos*d,r]),w,h,18).translate(x,y,z));
 };
 const skid=(side:number,x:number,y:number,z0:number,z1:number)=>{
   const X=side*x;
   rod(iron,[X,y,z0],[X,y,z1],.087);
   rod(iron,[X,y,z1],[X,y+.21,z1+.36],.084);
   for(const z of [z0+.29,z1-.6]){
    rod(rim,[X*.73,y+.78,z-.33],[X,y,z],.067);
    rod(iron,[X,y+.06,z],[X*.78,y+.83,z+.33],.051);
    bar(ink,X,y-.047,z,.24,.15,.49);
   }
 };
 if(sub.id==='oh_orbit'){
   // Glimmer: a ceramic pressure pod on an ochre frame. Wide, round nose.
   const skin:[number,number][]=[[-5.43,.01],[-5.35,.41],[-4.95,.73],[-4.02,1.12],[-2.95,1.5],[-1.76,1.7],[-.45,1.76],[1.28,1.75],[2.26,1.59],[2.89,1.24],[3.17,.1]];
   add(colour,loftZ(skin,1.12,.96,32));
   ball(ink,0,.08,2.37,1.711,1.46,1.57,0,32);
   ball(visor,0,.1,2.77,1.75,1.51,1.82,1,36);
   rimZ(ink,0,.06,2.56,1.812,1.57,.136);
   rimZ(white,0,.06,2.77,1.81,1.58,.112);
   rimZ(gold,0,.063,3.85,1.423,1.232,.098,30);
   rimZ(ink,0,0,.88,1.982,1.705,.146);
   rimZ(white,0,0,.99,2.014,1.746,.063);
   rimZ(ink,0,0,-2.37,1.821,1.564,.12);
   rimZ(white,0,0,-2.31,1.848,1.566,.061);
   for(const s of [-1,1]){
    cap(1.856*s,-.47,-.85,.55,.53,6.97,white);
    for(const z of [-3.05,.73])rimZ(ink,1.856*s,-.47,z,.554,.526,.066,16);
    porthole(s,1.917,.46,-.17,.36);
    porthole(s,1.834,.39,-1.29,.279);
    for(let i=0;i<5;i++)bar(iron,s*2.395,-.44,-2.5+.22*i,.06,.292,.08,.19);
    lamp(s*1.90,-.46,2.573,.303);
    lamp(s*.66,1.33,2.37,.18);
    for(const dz of [-3.28,-2.81])bar(ink,1.72*s,.23,dz,.072,.36,.12,.26);
    for(let j=0;j<7;j++){
     const a=Math.PI*.142+(j/7)*.6,b=a+.6/7;
     const pip=(u:number):V=>[s*1.155*Math.cos(u),.1+1.19*Math.cos(u),2.68+1.951*Math.sin(u)];
     rod(white,pip(a),pip(b),.044,5);
    }
    for(let j=0;j<7;j++){
     const a=.05+j*.088,b=a+.088;
     const ribAt=(u:number):V=>[s*1.77*Math.cos(u),.31,2.73+1.945*Math.sin(u)];
     rod(ink,ribAt(a),ribAt(b),.068,6);
    }
    rod(rim,[s*1.4,-.86,2.71],[s*1.065,-.78,3.85],.055);
    // Deck handrails, split stripes, ceramic inspection panels and skids.
    for(const z of [-1.86,.59])rod(rim,[s*.88,1.23,z],[s*.88,1.89,z],.047);
    rod(white,[s*.88,1.89,-1.86],[s*.88,1.89,.59],.045);
    bar(ink,s*.59,.48,-4.45,.16,1.51,1.42,-.48);bar(colour,s*.59,1.055,-4.81,.19,.307,1.42,-.48);
    rod(ink,[s*.59,.22,-4.13],[s*.59,1.39,-5.27],.127);
    rod(iron,[s*.59,.326,-4.917],[s*.59,1.2,-5.27],.07);
    for(let i=0;i<3;i++)bar(white,s*2.392,-.447,-.55+i*.226,.058,.355,.106,-.22);
    for(let i=0;i<7;i++){
      const t=(i/6-.5)*1.42;ball(white,s*1.824*Math.cos(t),.09+1.626*Math.sin(t),2.83,.054,.054,.054,0,6);
    }
    skid(s,1.33,-1.966,-3.15,2.41);
   }
   cap(0,1.57,-.85,.753,.35,2.94,white);
   hatch(0,1.87,-.42,.65);streamer(0,1.865,-1.57,-.14);
   for(const z of [-4.54,-4.32,-4.10])rimZ(iron,0,0,z,.896+(z+4.54)*.48,.82+(z+4.54)*.36,.043,18);
 }else if(sub.id==='oh_ray'){
   // Manta: asymmetric side-lit facets, broad swept wings and a smoked canopy.
   const skin:[number,number][]=[[-7.78,.02],[-7.21,.32],[-5.35,.59],[-3.2,.96],[-1.3,1.23],[1.2,1.45],[3.48,1.33],[5.07,1.06],[6.31,.71],[6.87,.28],[6.96,0]];
   add(colour,loftZ(skin,1.37,.837,28));
   ball(ink,0,.31,2.51,1.54,1.17,3.204,0,32);
   ball(visor,0,.397,2.616,1.559,1.239,3.37,1,34);
   for(const s of [-1,1]){
     const points=[[.72,.1,2.99],[2.31,-.02,1.8],[3.91,-.27,-.12],[5.84,-.02,-3.51],[6.44,.68,-4.96],[4.02,-.26,-3.02],[1.44,-.09,-2.37],[.74,.03,-1.91]];
     const v=points.map(t=>[s*t[0],t[1],t[2]] as V);
     const peak:V=[2.97*s,.495,-1.03],base:V=[2.97*s,-.645,-1.03];
     for(let i=0;i<v.length;i++){
      const q=v[(i+1)%v.length];
      for(let j=0;j<2;j++){
       const g=new T.BufferGeometry();
       const order=(s>0)===(j===1)?[v[i],q]:[q,v[i]];
       g.setAttribute('position',new T.Float32BufferAttribute([...(j?base:peak),...order[0],...order[1]],3));
       add(j?iron:i===3?white:i===2?0x81e3df:i>=5?0x298798:colour,g);
      }
      rod(i<4?line:ink,v[i],q,i<4?.071:.047,5);
     }
     rod(foam,[s*5.89,.06,-3.64],[s*6.43,.67,-4.92],.067,6,2);
     cap(2.18*s,-.19,-1.84,.46,.41,6.03,ink);
     lamp(s*2.18,-.16,1.174,.236);
     lamp(s*.64,-.13,6.42,.15);
     for(const z of [-2.86,-2.51,-2.16,-1.81]){
      bar(0x90dad5,2.183*s,.208,z,.37,.049,.143);
     }
     bar(white,s*.59,.42,-5.32,.154,1.51,2.06,-.67,0,-s*.45);
     rod(ink,[s*.48,.27,-4.32],[s*.974,.983,-6.41],.095);
     rod(iron,[s*1.46,.704,3.93],[s*1.34,.8,1.12],.075);
     skid(s,.82,-1.37,-3.45,3.28);
   }
   for(const p of [[.14,1.03,.995],[2.46,1.56,1.23],[4.52,1.28,1.02]])rimZ(ink,0,.412,p[0],p[1],p[2],.065,22);
   hatch(0,1.067,-1.47,.642);streamer(0,.793,-3.2,-.33);
 }else{
   // Beluga: a raised truss, twin pontoons and a two-level observation room.
   cap(0,.15,-.8,1.89,1.839,12.15,white);
   cap(0,1.54,.75,1.74,.98,8.52,iron);
   cap(0,1.65,.79,1.788,.712,8.56,visor);
   cap(0,2.284,.69,1.644,.45,7.88,white);
   ball(ink,0,.18,3.62,1.809,1.609,1.684,0,28);
   ball(visor,0,.265,4.03,2.016,1.733,1.989,1,28);
   for(const z of [3.98,5.16])rimZ(z<5?orange:white,0,.23,z,z<5?2.08:1.68,z<5?1.81:1.46,.128,28);
   for(const s of [-1,1]){
    const x=s*2.04;
    cap(x,-.731,-.68,.906,.906,11.63,orange);
    cap(x,-.714,-.605,.917,.752,11.94,white);
    for(const z of [-4.1,-1.21,2.52])rimZ(iron,x,-.696,z,.91,.936,.099,19);
    for(let j=0;j<5;j++)bar(white,s*1.79,1.769,-1.69+j*.99,.156,1.33,.142);
    for(let j=0;j<3;j++)porthole(s,2.92,-.68,-.47+j*.951,.298);
    for(let j=0;j<4;j++)bar(iron,s*2.936,-.681,-3.56+j*.337,.114,.644,.106,-.33);
    lamp(x,-.74,5.236,.479);lamp(x*.824,1.62,3.36,.211);
    rod(iron,[s*1.97,-.17,4.83],[s*1.97,.58,4.21],.073);
    for(const k of [-1,1]){
     rod(orange,[x,.055,-3.41+k*1.18],[x*.83,3.51,-3.04+k*.21],.17,9);
     rod(iron,[x,.21,-3.64+k*1.48],[x,1.771,-3.29+k*.53],.065,7);
    }
    bar(ink,x,.094,-3.47,.823,.497,3.27);
    skid(s,2.168,-1.975,-4.88,3.98);
   }
   bar(orange,0,3.56,-3.04,3.93,.411,.99);
   bar(iron,0,3.56,-2.528,3.01,.236,.085);
   for(let i=-3;i<=3;i++)bar(foam,i*.387,3.56,-2.453,.245,.16,.049,0,0,0,2);
   hatch(0,2.696,1.69,.79);streamer(0,2.612,-.645,-.055);
   bar(orange,0,1.79,-4.94,2.364,.281,1.924);
   for(const s of [-1,1])bar(iron,s*.887,1.471,-4.91,.18,.614,1.124);
 }
 let polys=0;
 for(let i=0;i<3;i++){
  const g=joinMarine(buckets[i]);
  compactShipGeometry(g);
  const mat=new T.MeshStandardMaterial({vertexColors:true,metalness:i===1?.48:.25,roughness:i===1?.14:.45,
    side:T.DoubleSide,emissive:i===1?0x0d2633:i===2?0xbfffff:0x000000,emissiveIntensity:1});
  const mesh=new T.Mesh(g,mat);mesh.name=['Paint','Acrylic','Lamps'][i];mesh.castShadow=mesh.receiveShadow=true;
  root.add(mesh);polys+=g.index!.count/3;
  for(const p of buckets[i])p.dispose();
 }
 const a=new T.Box3().setFromObject(root,true),size=a.getSize(new T.Vector3()),o=a.getCenter(new T.Vector3());
 root.position.z=-o.z;root.updateMatrixWorld(true);
 const model={root,length:size.z,beam:size.x,polys};known.set(sub.id,model);return model;
}
export function exploreStudy(sub:Explorer) {
 const m=researchCraft(sub);
 let v=studies.get(sub.id);
 if(!v){v=new OrthoStudy(m.root,m.length);studies.set(sub.id,v);}
 return v;
}


