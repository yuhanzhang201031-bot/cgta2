import * as T from 'three';
import {gridGeo,superRing,curve,cosSpace,linspace,nacaT,nacaC,lerp,clamp} from './muster.js';
import {sec,secPt,rsBot,rsHW,rsTop} from './muster.js';
import {planform,wingPt} from './muster.js';
import {vStation,hStation} from './muster.js';
import {types} from './types.js';
import {paint} from './paint.js';
import {pack} from './glb.js';
const pi=Math.PI, tau=pi*2,V=(...x)=>new T.Vector3(...x),X=V(1,0,0),Y=V(0,1,0),Z=V(0,0,1),sides=[-1,1];
const seq=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
const uniq=a=>[...new Set(a.map(v=>+v.toFixed(5)))].sort((a,b)=>a-b);
const tables=rows=>{let f=rows[0].slice(1).map((_,i)=>curve(rows.map(r=>[r[0],r[i+1]])));return k=>[k,...f.map(fn=>fn(k))]};
const smooth=(rows,n)=>uniq([...rows.map(v=>v[0]),...linspace(rows[0][0],rows.at(-1)[0],n)]);
const black='#101c24',silver='#afb9bb',brass='#d5b570',yellow='#f8bd37',rubber='#192128';
window.list=types.map(({id,type,name,en,role,L,W},i)=>({id,type,name,en,role,side:i<4?'US':'JP',length:L,span:W}));
/** Browser-only. Returns a Uint8Array in GLB 2.0 format. */
export function buildGLB(modelId,low=false) {
const index=types.findIndex(d=>d.id===modelId);
if(index<0)throw new RangeError('Unknown A8 aircraft '+modelId);
const t={...types[index]},{id,L,W,canopy:cs,paint:skin,under,prop,radial}=t,semi=W*.5;
const jp=t.jp=index>=4, p51=!!t.metal,twin=t.twin;
const k=(a,b)=>low?b:a;
const batches={},S=(x,y,s)=>V(x,y,s-L*.5);
let b;
function group(name,pivot){
 b=batches[name]??={p:[],n:[],uv:[],co:[],i:[],pivot:pivot?.toArray()};
}
group('Airframe');
function push(g,color,uv){
 const {position:p,normal:n}=g.attributes,off=b.p.length/3,c=new T.Color(color||'#ffffff');
 for(let i=0;i<p.count;i++){
  b.p.push(p.getX(i)-(b.pivot?.[0]||0),p.getY(i)-(b.pivot?.[1]||0),p.getZ(i)-(b.pivot?.[2]||0));
  let v=V().fromBufferAttribute(n,i).normalize();if(!v.lengthSq())v.copy(Y);
  b.n.push(...v.toArray()); b.co.push(c.r,c.g,c.b,1); b.uv.push(...(uv?.[i]||[1830,1942]));
 }
 for(let i=0;i<(g.index?.count||p.count);i++)b.i.push((g.index?g.index.getX(i):i)+off);
 g.dispose()
}
function loft(rows,c,opts={},uv){
 let g=gridGeo(rows,opts);
 if(opts.seam){
   let nc=rows[0].length;
   for(let i=0;i<rows.length;i++){
    let a=i*nc, d=a+nc-1,n=g.attributes.normal;
    let m=V().fromBufferAttribute(n,a).add(V().fromBufferAttribute(n,d)).normalize();
    n.setXYZ(a,m.x,m.y,m.z);n.setXYZ(d,m.x,m.y,m.z)
   }
 }
 push(g,c,uv)
}
const cap={capStart:true,capEnd:true};
function tube(p,q,r,color,r2=r,n=k(8,5)){
 let dir=q.clone().sub(p),g=new T.CylinderGeometry(r2,r,dir.length(),n);
 g.applyQuaternion(new T.Quaternion().setFromUnitVectors(Y,dir.normalize())).translate(...p.clone().lerp(q,.5).toArray());
 push(g,color)
}
function trace(pts,r,c,n=5){
 let path=new T.CatmullRomCurve3(pts);
 push(new T.TubeGeometry(path,Math.max(4,pts.length-1),r,n,false),c)
}
function egg(p,x,y,z,c,n=k(16,8),m=k(10,5)){push(new T.SphereGeometry(1,n,m).scale(x,y,z).translate(...p.toArray()),c)}
function block(p,x,y,z,c){push(new T.BoxGeometry(x,y,z).translate(...p.toArray()),c)}
function pod(rows,c,x=0,ex=2,n=k(24,10),opts=cap){
 loft(rows.map(([s,w,y,z])=>superRing(S(x,(y+z)/2,s),X,Y,w,(y-z)/2,ex,n)),c,opts)
}
const span=t.span=p51?f=>{let a=semi*f,{le,te}=planform(a);return [f,le,te,wingPt(a,0,true).y]}:tables(t.wing);
const shape=p51?s=>{let a=sec(s);return [s,a.hw,a.yT,a.yB]}:tables(t.body);
const atlas=paint(t,low,shape);
const stations=p51?uniq([...linspace(.84,9.62,k(40,16)),1.1,3.3,3.6,5.3,8.8]):smooth(t.body,k(32,4));
let uv=[],nr=k(36,14);
const skinRows=stations.map(s=>{
 let [,w,h,d]=shape(s);
 return seq(nr+1,j=>{
  const f=j/nr,th=tau*f;
  uv.push(atlas.bodyUV(s,f));
  if(p51){let [x,y]=secPt(sec(s),th);return S(x,y,s)}
  let sn=Math.sin(th),co=Math.cos(th),n=(twin||s<(radial?.[1]||0))?1:.943;
  return S(w*Math.sign(sn)*Math.abs(sn)**n,(h+d)/2+(h-d)*.5*Math.sign(co)*Math.abs(co)**n,s)
 })
});
for(let j of [0,stations.length-1]){
 let center=atlas.bodyUV(stations[j],.25);
 for(let i=0;i<nr+2;i++)uv.push(center)
}
loft(skinRows,null,{...cap,closedU:false,seam:true},uv);
// Wing, stabiliser and fin rings are continuous across their leading edge.
const nt=k(15,7);
const section=[...cosSpace(nt).reverse().map(u=>[u,true]),...cosSpace(nt).slice(1).map(u=>[u,false])];
function surface(keys,point,closeBase=false){
 let uv=[];
 let rows=keys.map(a=>section.map(([u,top])=>{let [v,coord]=point(a,u,top);uv.push(coord);return v}));
 loft(rows,null,{closedU:false},uv);
 for(let start of (closeBase?[false,true]:[false])){
 const last=(start?rows[0]:rows.at(-1)).slice(0,-1),far=start?rows[1]:rows.at(-2);
 const center=last.reduce((v,p)=>v.add(p),V()).divideScalar(last.length);
 const v=center.clone().sub(far.reduce((v,p)=>v.add(p),V()).divideScalar(far.length));
 let g=new T.BufferGeometry(),ix=[];
 const vs=[...last,center];
 g.setFromPoints(vs);
 for(let i=0;i<last.length;i++){let j=(i+1)%last.length,k=last.length;
   if(last[i].clone().sub(center).cross(last[j].clone().sub(center)).dot(v)>0)ix.push(i,j,k);else ix.push(j,i,k)}
 g.setIndex(ix);g.computeVertexNormals();push(g,skin)}
}
for(let side of sides){
 const fs=p51?uniq([0,.13,.251,.924,.961,.987,.998,.99994,...linspace(.1,.9,k(11,3))]):smooth(t.wing,k(14,4));
 surface(fs,(f,u,top)=>{
  let [,le,te,h]=span(f),s=lerp(le,te,u),x=side*semi*f;
  let y=p51?wingPt(Math.abs(x),u,top).y:h+(te-le)*(nacaC(u,.019,.39)+(top?1:-1)*nacaT(u,lerp(.158,.093,f))-(u-.29)*lerp(.028,-.009,f));
  return [S(x,y,s),atlas.wingUV(x,s,top)]
 });
 let [wid,a,d,y,sweep,cut,round]=t.tail;
 surface(uniq([0,.23,.57,round||.829,.906,.965,.992,.9998,...(low?[]:[.12,.41,.72,.864,.944])]),(f,u,top)=>{
   let x=wid*f,le,te;
   if(p51)({le,te}=hStation(x));
   else {
    le=a+x*sweep;te=d-x*cut;
    let r=f>round?Math.sqrt(1-((f-round)/(1-round))**2):1,m=lerp(le,te,.56);
    le=lerp(m,le,r);te=lerp(m,te,r)
   }
   let h=y+(top?1:-1)*(te-le)*nacaT(u,.102);
   return [S(side*x,h,lerp(le,te,u)),[1060+484*f,1858+177*u]]
 });
 if(!low){
   let f=.986,[,le,te,h]=span(f);
   egg(S(side*semi*f,h+.015,lerp(le,te,.334)),.041,.041,.112,side>0?'#1ae985':'#ff413e',10,6);
   if(side===-1){let [,a,d,y]=span(.819);tube(S(side*semi*.819,y,a+.18),S(side*semi*.819,y,a-.494),.018,silver,.011)}
   for(let ax of t.guns||[]){
    let [,a,d,h]=span(ax/semi);let y=p51?wingPt(ax,0,true).y:h+.29*(d-a)*lerp(.028,-.009,ax/semi);
    let l=jp?.336:.071;
    tube(S(side*ax,y,a+.088),S(side*ax,y,a-l),jp?.049:.043,rubber,jp?.035:.041,10);
    tube(S(side*ax,y,a-l-.002),S(side*ax,y,a-l-.007),.024,'#040509');
   }
 }
}
const fv=tables(t.fin);
surface(p51?uniq([-.129,.11,.284,.449,.532,.8,1.199,1.41,1.506,1.56,1.58,...linspace(.2,1.38,k(9,2))]):smooth(t.fin,k(13,4)),(h,u,positive)=>{
 let [,le,te]=fv(h);
 if(p51){let v=vStation(h);le=h<.31?8.981:v.le;te=v.te}
 let s=lerp(le,te,u),side=positive?1:-1;
 return [S(side*nacaT(u,.101)*Math.min(te-le,L*.191),h,s),atlas.finUV(s,h,side)]
},true);
// Pilot glazing: reflection colour transitions and raised metal hoops.
function glazed(fn,ff,w,base,ring=true){
 let m=k(16,8),rows=[];
 for(let f of ff){
  const pts=seq(m+1,j=>fn(f,-pi/2+pi*j/m));
  rows.push(pts.concat([pts.at(-1).clone().addScaledVector(Y,-.06),pts[0].clone().addScaledVector(Y,-.06)]))
 }
 if(!low)group('Canopy');
 loft(rows,'#3a647a',cap);
 group('Airframe');
 if(!low){
  for(let f of w)trace(seq(17,i=>fn(f,-pi/2+pi*i/16)),base,skin);
  for(let theta of [-1.53,1.53,...(ring?[-.65,.65]:[])])trace(ff.map(f=>fn(f,theta)),base*(Math.abs(theta)>1?1.29:.76),skin)
 }
}
let cockpit=tables(cs), glass=(s,theta)=>{
 let [,w,y,h]=cockpit(s),ang=a=>Math.sign(a)*Math.abs(a)**(p51?.94:.79);
 return S(w*ang(Math.sin(theta)),y+(h-y)*ang(Math.cos(theta)),s)
};
glazed(glass,smooth(cs,k(14,3)),t.frames.map(v=>lerp(cs[Math.floor(v)][0],cs[Math.ceil(v)][0],v%1)),twin?.041:.023,t.rails);
if(!low&&!t.rails)for(let side of sides)trace(linspace(cs[0][0],cs[1][0],6).map(s=>glass(s,side*.75)),.016,skin);
if(t.turret){
 const [s,y,r]=t.turret;
 tube(S(0,y-.231,s),S(0,y+.022,s),r,skin,r*.962,18);
 if(!low)group('Canopy');egg(S(0,y,s),r*.967,r,r*.972,'#496878');group('Airframe');
 if(!low){
  for(let a of [0,pi/2,-.72,.72])trace(linspace(-1.53,1.53,17).map(f=>S(r*.961*Math.cos(a)*Math.sin(f),y+r*Math.cos(f),s+r*.97*Math.sin(a)*Math.sin(f))),.029,skin);
  tube(S(0,y+.256,s+.459),S(0,y+.581,s+1.503),.042,black,.029)
 }
}
if(!low){
 const [s,h]=t.mast;
 tube(S(0,shape(s)[2]-.071,s),S(0,h,s+.085),.039,skin,.018);
 if(jp||id==='tbm3')tube(S(0,h,s+.085),S(0,t.fin.at(-1)[0]-.064,t.fin.at(-1)[1]),.0063,black,.0063,4)
}
// Engine installations. Twin nacelles are separate from the G4M's glass nose.
for(const pos of (twin?[-twin,twin]:[0])){
 const [plane,radius,count,sl,sr]=prop,cy=twin?.426:0;
 if(radial){
  const [nose,end,r]=radial,paint=jp?'#1b2932':skin;
  if(twin){
   const ff=[[nose,.635],[nose+.12,r*.975],[nose+.38,r],[end-.13,r],[end,r*.872],[6.049,.712],[7.737,.65],[8.582,.528],[9.45,.28],[9.802,.023]];
   pod(ff.map(([s,w])=>[s,w,cy+w,cy-w-(s>6&&s<9?.19:0)]),skin,pos);
   pod([[nose-.023,.642],[nose+.108,r*.989],[nose+.53,r+.021],[end-.15,r+.035],[end,r*.938]].map(([s,w])=>[s,w,cy+w,cy-w]),paint,pos)
  }
  const n=k(32,12);
  tube(S(pos,cy,nose+.011),S(pos,cy,nose-.011),r*.778,'#0c141a',r*.779,n);
  if(!low){
   for(let i=0;i<14;i++){
    let ang=tau*i/14;
    const p=(l,s)=>S(pos+Math.sin(ang)*l,cy+Math.cos(ang)*l,nose+s);
    tube(p(.227,-.023),p(r*.68,-.023),.064,'#35434b',.081,6);
    tube(p(r*.573,-.024),p(r*.645,-.024),.089,'#6a7477',.088,6)
   }
   if(id==='f6f5')egg(S(0,-.611,nose-.022),.386,.139,.051,black);
   if(id==='f4u1d')for(let side of sides){
    let [,a,d,y]=span(.197);
    egg(S(side*1.207,y+.037,a+.061),.452,.126,.158,black);
    for(let i=0;i<4;i++)block(S(side*(1+i*.124),y+.058,a-.061),.017,.115,.088,skin)
   }
   for(let side of sides)for(let j=0;j<3;j++){
    let y=cy-.238+j*.124;
    tube(S(pos+side*r*.838,y,end-.172),S(pos+side*r*1.008,y-.029,end+.092),.051,'#473a30',.043)
   }
   push(new T.TorusGeometry(r*.777,.024,6,n).translate(pos,cy,nose-L/2-.016),paint)
  }
  tube(S(pos,cy,nose-.124),S(pos,cy,nose+.18),r*.324,'#454e52',r*.409,n)
 }
 if(!jp&&!p51){
   tube(S(pos,cy,plane-.122),S(pos,cy,sl+.045),.134,silver,.162,k(16,8))
 }
 let name=twin?(pos<0?'Propeller_L':'Propeller_R'):'Propeller';
 group(name,S(pos,cy,plane));
 let sp=p51?t.trim:jp?(id==='a6m5'?'#c1b59f':'#703e2a'):silver;
 const front=twin?plane-.418:0,end=twin?plane+.429:sl;
 for(let i=0;i<count;i++){
  let th=tau*i/count+(p51?.49:.272),dir=V(Math.sin(th),Math.cos(th),0),right=V(Math.cos(th),-Math.sin(th),0);
  let points=[[.068,.038],[.211,.065],[.461,.144],[.795,.138],[.949,.099],[.991,.05],[1,.013]];
  let rows=points.map(([f,w])=>{
   let a=.87-.671*f,u=right.clone().multiplyScalar(Math.cos(a)).addScaledVector(Z,Math.sin(a)),v=Z.clone().multiplyScalar(Math.cos(a)).addScaledVector(right,-Math.sin(a));
   return superRing(S(pos,cy,plane).addScaledVector(dir,radius*f).addScaledVector(right,f*f*.036),u,v,w*radius/1.899,.036-f*.021,2,k(8,4))
  });
  loft(rows.slice(0,5),jp?'#533129':'#182029',{capStart:true});
  loft(rows.slice(4),yellow,{capEnd:true})
 }
 let spinner=(jp||p51)?[[0,.048],[.081,.378],[.221,.622],[.492,.847],[.791,.986],[1,1]]:[[0,.125],[.209,.82],[.416,.966],[.724,1],[1,.78]];
 pod(spinner.map(([s,f])=>[lerp(front,end,s),sr*f,cy+sr*f,cy-sr*f]),sp,pos,2,k(24,10));
 if(!low&&(jp||p51))tube(S(pos,cy,end-.039),S(pos,cy,end+.003),sr+.003,black,sr+.003,24);
 group('Airframe')
}
if(!radial){
 let chin=p51?[[.93,.145,-.39,-.555],[1.29,.159,-.36,-.585],[1.89,.184,-.254,-.611],[2.75,.2,-.176,-.642]]:[[.842,.269,-.254,-.703],[1.034,.323,-.28,-.79],[1.968,.366,-.342,-.869],[2.903,.272,-.368,-.774]];
 pod(chin,under,0,3.3,k(16,8));let [s,w,h,d]=chin[0];pod([[s-.018,w*.888,h-.019,d+.017],[s+.019,w*.88,h,d]],black,0,3.16,k(16,8));
 if(p51){
  pod(linspace(4.75,6.86,k(11,5)).map(s=>[s,rsHW(s),rsTop(s),rsBot(s)]),under,0,3.4,k(20,8));
  pod([[4.739,.26,-.762,-1.03],[4.791,.261,-.759,-1.039]],black,0,3.3,k(20,8))
 }
 if(!low)for(let side of sides)for(let j=0;j<6;j++){
   let z=1.173+j*.16,wx=shape(z)[1];tube(S(side*wx*.929,.118,z),S(side*(wx+.097),.081,z+.149),.062,'#614b3f',.051)
 }
}
return pack(t,low,batches,atlas.jpg)
}
