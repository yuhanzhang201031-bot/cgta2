import {panel10} from './panel10.js';
// Original surface fitting. Rib stations, service strip, shoulder section,
// visible fastener count, and optional closed ventral panel. Art estimates.
import * as T from 'three';
// Additional rows use channel count, service rail extent, and inspection cover positions.
// Plate and wheel proportions are art direction, not restoration measurements.
const plates={
 t38a:[[.21,.37,.58,.76,.93],.19,.89,6,null,2,.61,[.29,.66]],
 f89d:[[.09,.23,.38,.52,.67,.81,.945],.25,1.12,10,null,4,.59,[.16,.45,.739,.875]],
 f94c:[[.13,.31,.49,.63,.76,.92],.27,1.01,8,null,3,.62,[.22,.56,.84]],
 f102a:[[.1,.24,.39,.51,.67,.78,.91],.15,1.04,10,[.327,.588,.78,6],4,.57,[.32,.59,.72,.84]],
 a4e:[[.19,.35,.54,.71,.86],.205,.98,8,null,3,.585,[.265,.445,.785]],
 yak23:[[.18,.31,.58,.83],.235,.90,6,null,2,.62,[.25,.7]],
 il28:[[.13,.24,.37,.55,.7,.84,.95],.285,1.08,10,[.33,.589,.712,2],4,.64,[.18,.465,.625,.77]],
 su15tm:[[.16,.29,.46,.62,.81],.185,1,8,null,3,.565,[.22,.54,.72]],
 mig23ml:[[.15,.4,.58,.78,.94],.225,1.03,10,null,4,.58,[.27,.68,.86]],
 mig25p:[[.11,.32,.49,.63,.85,.92],.21,1.13,12,null,5,.59,[.215,.405,.56,.74]],
 j29f:[[.12,.33,.49,.69,.9],.24,.99,8,null,3,.625,[.23,.59,.8]],
 amxa1a:[[.14,.26,.43,.64,.89],.19,1.06,9,null,4,.56,[.195,.53,.77]],
 l39c:[[.17,.47,.66,.87],.22,.87,6,null,2,.62,[.32,.76]],
 superetendard:[[.21,.35,.55,.77,.91],.21,.97,10,null,3,.6,[.28,.45,.66,.84]],
 alphajeta:[[.18,.36,.53,.72,.88],.25,.94,7,null,2,.615,[.27,.44,.8]],
 f80c:[[.19,.42,.65,.88],.23,.92,6],
 f84g:[[.22,.37,.53,.79,.92],.27,.95,8],
 f100d:[[.15,.44,.68,.91],.21,1,8],
 f105d:[[.24,.38,.59,.76,.95],.25,1.08,10,[.37,.61,.59,2]],
 f106a:[[.14,.27,.48,.66,.81,.94],.17,.97,10,[.31,.59,.83,4]],
 mig19s:[[.28,.54,.74,.89],.26,.98,8],
 su7b:[[.16,.38,.62,.82,.93],.22,1.09,10],
 su9fishpot:[[.18,.32,.52,.72,.88],.19,1.02,8],
 yak15:[[.21,.49,.81],.31,.86,5],
 mig9:[[.26,.51,.72,.9],.29,.94,6],
 hunterf6:[[.12,.31,.53,.78,.93],.25,.99,7],
 canberrab2:[[.12,.23,.43,.58,.72,.84,.94],.27,1.05,10],
 md450:[[.18,.41,.69,.91],.3,.9,6],
 g91r3:[[.27,.53,.77,.93],.24,.96,8],
 j35f:[[.11,.28,.47,.61,.8,.95],.18,.91,8]
};
const trace=(B,fn,n=16,r=.005)=>{
 const curve=new T.CatmullRomCurve3(Array.from({length:n+1},(_,j)=>fn(j/n)));
 B.add('dark',new T.TubeGeometry(curve,n,r,4),0x50585e);
};
export function seams(id,B,d,side,{surfPt}){
 if(panel10(id,B,d,side,surfPt))return;
 const [ribs,strip,,,,channels,rail,ports]=plates[id];
 const at=(u,v,f)=>{let p=surfPt(d,u,v,f);p.x*=side;p.y+=f*.002;return p};
 for(const f of [-1,1]){
   if(channels){
     for(const u of ribs)trace(B,t=>at(u,strip+(rail-strip)*t,f),12,.004);
     for(const v of [strip,rail])trace(B,t=>at(.055+t*.903,v,f),54,.004);
     // Draw circular service covers in metres, compensating for sweep and taper.
     for(const u of ports){
       const v=f===1?strip+.105:rail-.09;
       const P=at(u,v,f),R=Math.min(.079,.051*Math.abs(at(u,0,f).z-at(u,1,f).z));
       trace(B,t=>{
         const a=t*2*Math.PI,q=u+R*Math.cos(a)/(d.tipX-d.rootX),z=at(q,0,f).z;
         return at(q,(z-P.z-R*Math.sin(a))/(z-at(q,1,f).z),f);
       },20,.004);
     }
     continue;
   }
   for(const u of ribs)trace(B,t=>at(u,strip+.39*t,f),10);
   trace(B,t=>at(.06+t*.91,strip,f),30);
   for(const u of ribs.slice(1,-1))trace(B,t=>at(u+.038+.015*Math.cos(6.283*t),strip+.14+.033*Math.sin(6.283*t),f));
 }
}
export function belly(s,B,{station,ring,Lb,zN}){
 const bay=plates[s.id][4];if(!bay)return;
 const [a,b,w,count]=bay;
 function pt(u,v){
  const f=a+(b-a)*v,p=ring(station(s.body,f),1.5*Math.PI+w*u);
  p.y-=.003;p.z=zN-Lb*f;return p;
 }
 for(let j=0;j<=count;j++)trace(B,t=>pt(2*j/count-1,t),28,.009);
 for(const v of [0,1])trace(B,t=>pt(2*t-1,v),24,.009);
}
export function tyre(id,B,p,r,width,near,nose){
 const [,,factor,bolts]=plates[id],w=width*factor*.5;
 const section=near?[[-1,.53],[-1,.75],[-.94,.89],[-.79,.968],[-.55,.996],[-.33,1],[-.29,.975],[-.25,1],[.25,1],[.29,.975],[.33,1],[.55,.996],[.79,.968],[.94,.89],[1,.75],[1,.53]]:[[-1,.53],[-1,.84],[-.6,1],[.6,1],[1,.84],[1,.53]];
 if(near&&plates[id][5]){
   const n=Math.max(2,plates[id][5]-(nose?1:0)),tread=[];
   for(let i=0;i<n;i++){
     const x=(i-(n-1)*.5)*1.02/n;
     tread.push([x-.044,1],[x-.019,.973],[x+.019,.973],[x+.044,1]);
   }
   section.splice(5,6,...tread);
 }
 B.add('tire',new T.LatheGeometry(section.map(([x,y])=>new T.Vector2(r*y,x*w)),near?36:16).rotateZ(-Math.PI/2).translate(...p.toArray()));
 const hub=(x,y,z,R,h,c,n)=>B.add('metal',new T.CylinderGeometry(R,R,h,n).rotateZ(Math.PI/2).translate(x+p.x,y+p.y,z+p.z),c);
 hub(0,0,0,r*.568,2.04*w,0x858d90,near?28:14);
 if(!near)return;
 hub(0,0,0,r*.224,2.32*w,0xbfc4c6,24);
 const count=nose?Math.max(4,bolts-2):bolts;
 for(let i=0;i<count;i++){
   const a=i*2*Math.PI/count;
   hub(0,r*.39*Math.sin(a),r*.39*Math.cos(a),r*.058,2.11*w,0x42494c,6);
 }
}

// Register after the builder has finished loading, avoiding circular imports.
export function registerPlate(id,layout){
 if(Object.hasOwn(plates,id)||!layout||layout.length!==8)throw Error('Invalid panel layout '+id);
 plates[id]=layout;
}
