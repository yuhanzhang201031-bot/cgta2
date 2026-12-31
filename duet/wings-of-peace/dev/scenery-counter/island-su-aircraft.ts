// Paint-only exterior display shapes for the isolated, unarmed Two Islands routes.
// Original meshes in arbitrary art units, not technical or real performance models.
// Public silhouette references, no photographic pixels embedded:
// Su-30SM, MAKS 2013 photo by Doomych:
// https://commons.wikimedia.org/wiki/File:Sukhoi_Su-30SM_at_the_MAKS-2013_(01).jpg
// J-20, Changchun 2025 aircraft photo by 颐园居:
// https://commons.wikimedia.org/wiki/File:J-20_at_China%27s_Air_Force_Aviation_Open_Day_20250921%E2%80%8C.jpg
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export type IslandSuAircraftId='su30'|'j20';
export function isIslandSuAircraft(v:string|undefined):v is IslandSuAircraftId{return v==='su30'||v==='j20';}
export type IslandSuAircraft=ReturnType<typeof newIslandSuAircraft>;
type SkinRow=[x:number,y:number,top:number,bottom:number,width:number,power?:number];
type WingRow=[span:number,lead:number,trail:number,y:number,depth:number];
type Tone='shell'|'shade'|'edge'|'ink'|'frame'|'glass'|'seal'|'mark';
type Art={
 body:SkinRow[];glazing:SkinRow[]; wings:WingRow[]; fore:WingRow[]; tail?:WingRow[];
 fin:WingRow[];finY:number;finCant:number;fairing:SkinRow[];fairingZ:number;tailMask:SkinRow[];
 paint:{[k in Tone]:number};bows:number[];glassSill:number;
};
const su30:Art={
 body:[[9.18,-.15,.018,.015,.020],[8.89,-.133,.149,.109,.171],[8.32,-.09,.283,.232,.325],[7.38,-.041,.39,.379,.505],[6.08,.035,.50,.48,.616],[4.62,.075,.64,.55,.833],[3.10,.072,.68,.64,1.071],[1.72,.102,.68,.59,1.365],[-.74,.13,.67,.59,1.64],[-2.35,.084,.61,.57,1.677],[-4.55,.103,.523,.47,1.49],[-6.35,.092,.46,.378,1.17],[-7.25,.057,.36,.304,.785],[-8.13,.02,.16,.12,.37],[-8.79,.006,.052,.065,.11],[-9.08,-.015,.015,.018,.03]],
 glazing:[[6.95,.47,.035,.02,.092],[6.65,.53,.17,.03,.297],[6.20,.60,.329,.04,.451],[5.67,.64,.422,.03,.497],[5.03,.67,.48,.028,.547],[4.32,.70,.486,.04,.56],[3.63,.70,.411,.04,.525],[2.83,.66,.307,.035,.416],[2.18,.61,.183,.03,.268],[1.65,.57,.060,.015,.103],[1.41,.56,.018,.01,.04]],
 wings:[[1.20,2.35,-5.10,.10,.21],[1.95,1.49,-5.08,.105,.22],[3.11,.45,-4.92,.13,.20],[4.15,-.63,-4.81,.15,.154],[5.42,-1.78,-4.69,.18,.106],[6.48,-2.86,-4.55,.20,.067],[6.85,-3.34,-4.48,.235,.024]],
 fore:[[.89,4.09,2.14,.31,.097],[1.34,3.94,2.03,.33,.081],[2.12,3.57,2.04,.36,.049],[2.45,3.12,2.18,.37,.024]],
 tail:[[1.22,-5.5,-8.43,.086,.126],[1.85,-5.96,-8.49,.11,.113],[2.95,-6.87,-8.54,.165,.075],[4.16,-7.72,-8.63,.23,.026]],
 fin:[[.12,-4.42,-8.66,0,.185],[.49,-4.63,-8.72,0,.172],[1.15,-5.13,-8.70,0,.125],[2.20,-5.94,-8.70,0,.078],[2.96,-6.54,-8.72,0,.054],[3.14,-6.79,-8.63,0,.026]],finY:.29,finCant:.10,
 fairing:[[2.45,-.33,.04,.045,.08],[1.87,-.39,.46,.36,.465],[1.12,-.43,.578,.54,.524],[.16,-.39,.63,.62,.553],[-1.1,-.37,.66,.658,.61],[-2.55,-.337,.645,.652,.645],[-4.22,-.278,.608,.541,.61],[-5.68,-.20,.553,.486,.551],[-6.76,-.156,.518,.451,.52],[-7.43,-.104,.462,.45,.504]],
 fairingZ:.884,tailMask:[[-7.18,-.111,.486,.47,.519],[-7.48,-.10,.456,.444,.512],[-7.78,-.089,.426,.418,.484]],
 paint:{shell:0x99aab1,shade:0x708894,edge:0x586e78,ink:0x33474f,frame:0xb7c6c8,glass:0x305d72,seal:0x465e68,mark:0x87999e},
 bows:[6.04,4.75,2.83],glassSill:1.35,
};
const j20:Art={
 body:[[9.55,-.045,.019,.022,.021],[9.28,-.045,.079,.093,.18,2.7],[8.72,-.052,.166,.199,.413,2.95],[7.89,-.034,.270,.315,.68,3.28],[6.89,.00,.39,.436,.829,3.38],[5.74,.024,.467,.507,.985,3.25],[4.01,.053,.492,.55,1.31,3.4],[2.60,.073,.505,.594,1.49,3.7],[1.09,.095,.514,.619,1.66,3.94],[-1.10,.094,.497,.621,1.71,4.06],[-3.32,.071,.473,.558,1.60,3.85],[-5.48,.049,.389,.48,1.47,3.63],[-6.91,.049,.325,.385,1.35,3.25],[-8.05,.047,.281,.33,1.25,2.98],[-8.90,.036,.255,.298,1.18,2.97]],
 glazing:[[6.75,.401,.032,.02,.099],[6.51,.466,.149,.02,.288],[6.17,.503,.301,.02,.403],[5.53,.53,.422,.03,.495],[4.75,.556,.445,.024,.531],[3.94,.544,.371,.019,.495],[3.17,.513,.248,.021,.378],[2.52,.501,.117,.02,.214],[2.09,.472,.025,.01,.045]],
 wings:[[1.20,1.77,-6.08,.09,.17],[2.15,.88,-6.48,.096,.162],[3.16,-.32,-6.62,.103,.146],[4.44,-1.8,-6.81,.116,.103],[5.88,-3.33,-7.04,.141,.058],[6.39,-3.91,-6.93,.164,.04],[6.52,-4.19,-6.72,.173,.016]],
 fore:[[.98,4.65,2.25,.31,.09],[1.45,4.30,1.98,.33,.077],[2.45,3.83,1.82,.39,.05],[3.28,3.18,1.91,.45,.028]],
 fin:[[.07,-4.96,-8.66,0,.142],[.44,-5.29,-8.76,0,.124],[1.13,-5.94,-8.78,0,.100],[1.94,-6.68,-8.83,0,.07],[2.61,-7.29,-8.83,0,.036],[2.75,-7.50,-8.78,0,.024]],finY:.34,finCant:.41,
 fairing:[[3.45,-.23,.025,.03,.071,3.2],[2.58,-.277,.358,.272,.351,3.25],[1.82,-.291,.442,.371,.432,3.3],[.50,-.324,.505,.418,.475,3.4],[-1.56,-.31,.509,.46,.47,3.2],[-3.95,-.269,.477,.447,.452,2.88],[-5.38,-.202,.411,.425,.44,2.78],[-6.93,-.156,.377,.40,.411,2.45],[-8.53,-.102,.363,.374,.406,2.12],[-8.93,-.098,.338,.34,.36]],
 fairingZ:.790,tailMask:[[-8.73,-.098,.351,.355,.379],[-8.98,-.098,.339,.347,.363],[-9.26,-.091,.316,.323,.342]],
 paint:{shell:0x83919b,shade:0x606e7a,edge:0x4c5d68,ink:0x2e3f49,frame:0x98adb1,glass:0x3c545f,seal:0x455e67,mark:0x71818a},
 bows:[6.01,2.50],glassSill:1.36,
};

const TAU=2*Math.PI;
const pwr=(a:number,q:number)=>Math.sign(a)*Math.pow(Math.abs(a),q);
function grid(pos:number[],rows:number,cols:number,flip=false){
 const idx:number[]=[];
 for(let i=0;i<rows-1;i++)for(let j=0;j<cols-1;j++){
  const v=i*cols+j,n=v+cols;
  if(flip)idx.push(v,n,v+1,v+1,n,n+1); else idx.push(v,v+1,n,v+1,n+1,n);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();return g;
}
function ring(r:SkinRow,a:number,side=0,lift=0){
 const [x,y,top,bottom,w,p]=r,q=2/(p??2),cs=Math.cos(a),sn=Math.sin(a);
 return [x,y+(cs>=0?top+lift:bottom+lift)*pwr(cs,q),side+(w+lift)*pwr(sn,q)] as const;
}
function loft(rows:SkinRow[],side=0,A=-Math.PI,B=Math.PI,n=26,lift=0){
 const pts:number[]=[];
 for(const r of rows)for(let i=0;i<=n;i++)pts.push(...ring(r,A+(B-A)*i/n,side,lift));
 return grid(pts,rows.length,n+1,true);
}
function sample(rows:SkinRow[],x:number):SkinRow{
 const j=rows.findIndex(r=>r[0]<=x);
 if(j<=0)return j===0?rows[0]:rows.at(-1)!;
 const a=rows[j-1],b=rows[j],t=(a[0]-x)/Math.max(1e-6,a[0]-b[0]);
 const v=(k:1|2|3|4|5)=>T.MathUtils.lerp(a[k]??2,b[k]??2,t);
 return [x,v(1),v(2),v(3),v(4),v(5)];
}
const crossSection=[[0,.0],[.07,.43],[.18,.77],[.34,1],[.53,.86],[.72,.57],[.90,.23],[1,.0],[.90,-.15],[.72,-.38],[.53,-.55],[.34,-.65],[.18,-.51],[.07,-.26],[0,0]];
function wingAt(row:WingRow,u:number,h:number,s:number,tailBase:number|undefined,cant:number){
 const [sp,a,b,y,d]=row,x=T.MathUtils.lerp(a,b,u),h0=y+d*h;
 return tailBase===undefined?[x,h0,s*sp]:[x,tailBase+sp,s*(1.26+sp*cant+h0)];
}
function foil(rows:WingRow[],side:number,tailBase?:number,cant=0){
 const P:number[]=[];
 for(const r of rows)for(const [u,h] of crossSection)P.push(...wingAt(r,u,h,side,tailBase,cant));
 // Span/cross-section front faces are consistently outward on both halves.
 return grid(P,rows.length,crossSection.length,tailBase===undefined?side<0:side>0);
}
function inset(rows:WingRow[],side:number,tailBase?:number,cant=0){
 const P:number[]=[],aa=rows.slice(-3);
 for(const r of aa)for(const [u,v] of [[.38,.950],[.48,.896],[.55,.846]])P.push(...wingAt(r,u,v,side,tailBase,cant));
 return grid(P,aa.length,3,tailBase===undefined?side<0:side>0);
}
function upperWingPaint(rows:WingRow[],side:number,from:number,to:number,lo:number,hi:number){
 const p:number[]=[], uGrid=[from,...crossSection.slice(1,7).map(q=>q[0]).filter(u=>u>from&&u<to),to];
 const sGrid=[lo,...rows.map(r=>r[0]).filter(u=>u>lo&&u<hi),hi];
 function section(span:number):WingRow {
  const j=rows.findIndex(r=>r[0]>=span);
  const a=rows[Math.max(0,j-1)],b=rows[Math.max(0,j)];
  const f=a===b?0:(span-a[0])/(b[0]-a[0]);
  return [span,T.MathUtils.lerp(a[1],b[1],f),T.MathUtils.lerp(a[2],b[2],f),T.MathUtils.lerp(a[3],b[3],f),T.MathUtils.lerp(a[4],b[4],f)];
 }
 for(const span of sGrid)for(const u of uGrid){
  const j=crossSection.slice(0,8).findIndex(q=>q[0]>=u);
  const a=crossSection[Math.max(0,j-1)],b=crossSection[j];
  const v=a===b?a[1]:T.MathUtils.lerp(a[1],b[1],(u-a[0])/(b[0]-a[0]));
  const pt=wingAt(section(span),u,v,side,undefined,0);pt[1]+=.010;p.push(...pt);
 }
 return grid(p,sGrid.length,uGrid.length,side<0);
}
function oval(r:SkinRow,spot:number,t=1) {
 const [x,y,up,dn,w]=r,C=new T.CircleGeometry(1,36);C.rotateY(-Math.PI/2);
 return C.scale(1,(up+dn)*.5*t,w*t).translate(x-.006,y+(up-dn)*.5,spot);
}
export function newIslandSuAircraft(id:IslandSuAircraftId){
 const art=id==='su30'?su30:j20;
 const root=new T.Group(),pose=new T.Group();
 root.name='two-islands:'+id;pose.name='scenery-pose';pose.userData.variant=id;
 root.add(pose);
 const parts=new Map<Tone,T.BufferGeometry[]>();
 const set=(tone:Tone,mesh:T.BufferGeometry)=>{
  const items=parts.get(tone)??[];
  items.push(mesh);parts.set(tone,items);
 };
 function cap(rows:SkinRow[],s:number){
  const tail=rows.at(-1)!;
  set('seal',loft(rows,s,-Math.PI,Math.PI,28));
  set('ink',oval(tail,s));
  set('edge',loft([sample(rows,tail[0]+.052),tail],s,-Math.PI,Math.PI,28,.011));
 }
 // No old match mesh, no extra nodes beyond the painted and sealed outer craft.
 set('shell',loft(art.body,0,-1.55,1.55,29));
 set('shade',loft(art.body,0,1.55,TAU-1.55,29));
 set('frame',loft(art.body.slice(0,id==='su30'?4:3),0,-1.47,1.47,29,.006));
 for(const edge of [1.55,-1.55])set('edge',loft(art.body.slice(2,-1),0,edge-.016,edge+.016,3,.008));
 for(const s of [-1,1]){
  set('shell',loft(art.fairing,art.fairingZ*s,-Math.PI,Math.PI,28));
  set('shade',loft(art.fairing.slice(1,-1),art.fairingZ*s,1.63,TAU-1.63,18,.006));
  cap(art.tailMask,s*art.fairingZ);
  for(const [k,deck] of [['wing',art.wings],['fore',art.fore],['tail',art.tail]] as const){
   if(!deck)continue;
   set(k==='fore'?'edge':'shell',foil(deck,s));
   if(k==='wing'){
    set('mark',inset(deck,s));
    // Quiet painted panel marks make the new silhouette readable in close
    // inspection. These are only surface art with no movable hardware.
    const rootSpan=deck[0][0],lastSpan=deck.at(-1)![0],width=lastSpan-rootSpan;
    const line=(a:number,b:number,x:number,y:number)=>
      set('mark',upperWingPaint(deck,s,a,b,rootSpan+width*x,rootSpan+width*y));
    line(.715,.727,.14,.94);
    line(.726,.738,.27,.82);
    line(.24,.252,.23,.83);
    for(const at of (id==='su30'?[.38,.64]:[.34,.72]))line(.28,.715,at,at+.009);
   }
  }
  set('shade',foil(art.fin,s,art.finY,art.finCant));
  set('mark',inset(art.fin,s,art.finY,art.finCant));
  const sideK=s===1?.91:-.91;
  for(const c of [4.16,3.47,-5.13,-6.44]){
   const rows=[sample(art.body,c+.024),sample(art.body,c-.024)];
   set('edge',loft(rows,0,sideK-.18,sideK+.18,10,.014));
  }
  // Simple painted perimeter, no actuators or mechanical parts.
  const shoulder=art.glazing.map((r):SkinRow=>[r[0],r[1],r[2]+.012,r[3],r[4]+.012,r[5]]);
  set('seal',loft(shoulder,0,s*art.glassSill-.041,s*art.glassSill+.041,4));
 }
 set('glass',loft(art.glazing,0,-art.glassSill,art.glassSill,32));
 for(const x of art.bows){
  const a=sample(art.glazing,x+.035),b=sample(art.glazing,x-.035);
  set('frame',loft([a,b],0,-art.glassSill,art.glassSill,30,.016));
 }
 for(const [tone,gs] of parts){
  const normalised=gs.map(g=>g.index?g.toNonIndexed():g.clone());
  const joined=mergeGeometries(normalised);
  gs.forEach(g=>g.dispose());normalised.forEach(g=>g.dispose());
  if(!joined)throw new Error('Scenic exterior batch did not merge');
  const mesh=new T.Mesh(joined,new T.MeshStandardMaterial({color:art.paint[tone],side:T.DoubleSide,roughness:tone==='glass'?.23:.60,metalness:tone==='frame'?.19:.08}));
  mesh.name='island-exterior:'+tone;pose.add(mesh);
 }
 let bank=0,climb=0;
 const target=new T.Vector3();
 // The same scenery-only gestures on both visual assets. Map weather, pace
 // and movement continue to come from the independent scenic game clock.
 function motion(dt:number,turn:number,rise:number,running:boolean,_tempo:number){
  if(!running)return;
  const mix=1-Math.exp(-T.MathUtils.clamp(dt,0,.075)*5.3);
  bank=T.MathUtils.lerp(bank,-T.MathUtils.clamp(turn,-1,1)*.33,mix);
  climb=T.MathUtils.lerp(climb,T.MathUtils.clamp(rise,-1,1)*.09,mix);
  pose.rotation.set(bank,0,climb,'ZXY');
 }
 function resetPose(){bank=0;climb=0;pose.rotation.set(0,0,0);}
 function camera(c:T.PerspectiveCamera,x:number,y:number,z:number,heading:number){
  root.position.set(x,y,z);root.rotation.y=-heading;
  const dx=Math.cos(heading),dz=Math.sin(heading),sx=-dz,sz=dx;
  const back=Math.min(73,Math.max(28,26.5/Math.max(.35,c.aspect))),off=Math.min(4.6,back*.12);
  c.position.set(x-dx*back+sx*off,y+10+back*.036,z-dz*back+sz*off);
  target.set(x+dx*3.4,y+1.11,z+dz*3.4);c.lookAt(target);
  c.rotateZ(bank*.12);
  return Math.atan2(target.z-c.position.z,target.x-c.position.x);
 }
 return {root,pose,motion,resetPose,camera};
}
