/** Original low-budget static exterior art for the peaceful Double Islands ride.
 * Dimensions are arbitrary model units. No payload, clearances, flight model,
 * radar, operating data or movable hardware is authored here. +X is the nose. */
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export type NorthernScenicId='mig31'|'f15ex';
const paint={
 mig31:[0xb6bec4,0x7a8990,0x2b465d,0x263b44,0xb25149,0xcad5d8,0x233742],
 f15ex:[0x8598aa,0x4b5970,0x273d52,0x154459,0xc7a16e,0xd0d9cc,0x263446]
} as const;
type Finish='skin'|'shade'|'dark'|'glaze'|'stripe'|'framing'|'seam';
const names=['skin','shade','dark','glaze','stripe','framing','seam'] as const;
type Ring=[longitudinal:number,height:number,side:number,halfWidth:number,halfHeight:number];
type Foil=[distance:number,lead:number,trail:number,height:number,thickness:number];
const arc=Math.PI*2;
function mesh(p:number[],ix:number[]){
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();return g;
}
function grid(p:number[],n:number,r:number,closed=false) {
 const ix:number[]=[];
 for(let k=0;k<r-1;k++)for(let j=0;j<(closed?n:n-1);j++){
  const a=k*n+j,b=k*n+(j+1)%n;ix.push(a,b,a+n,b,b+n,a+n);
 }
 if(closed)for(let j=1;j<n-1;j++)ix.push(0,j+1,j,(r-1)*n,(r-1)*n+j,(r-1)*n+j+1);
 return mesh(p,ix);
}
function skin(rs:Ring[],n=22,power=1,alpha=0,span=arc){
 const p:number[]=[],closed=span===arc;
 for(const [x,y,z,w,h] of rs)for(let j=0;j<n;j++){
  const t=alpha+span*j/(closed?n:n-1),c=Math.cos(t),s=Math.sin(t);
  p.push(x,y+h*Math.sign(c)*Math.abs(c)**power,z+w*Math.sign(s)*Math.abs(s)**power);
 }
 return grid(p,n,rs.length,closed);
}
function wing(rs:Foil[],s:number,vertical=false,root=0){
 const p:number[]=[],profile=[[0,0],[.18,.86],[.40,1],[.75,.52],[1,0],[.78,-.26],[.43,-.48],[.16,-.31]];
 for(const [o,lead,trail,y,t] of rs)for(const [u,v] of profile){
  p.push(T.MathUtils.lerp(lead,trail,u),vertical?o:y+t*v,s*(vertical?root+y+t*v:o));
 }
 return grid(p,profile.length,rs.length,true);
}
function box(x:number,y:number,z:number,a:number,b:number,c:number){return new T.BoxGeometry(a,b,c).translate(x,y,z);}
function disc(x:number,y:number,z:number,r:number,h:number){return new T.CylinderGeometry(r,r,h,20,1).rotateZ(Math.PI*.5).translate(x,y,z);}
function ring(x:number,y:number,z:number,r:number,w:number){return new T.TorusGeometry(r,w,6,28).rotateY(Math.PI*.5).translate(x,y,z);}
const A=(n:number)=>n*Math.PI/180;

// Draw only recessed-looking paint on the model's own loft, not cutouts.
function wingInk(rs:Foil[],side:number,z0:number,z1:number,u0:number,u1:number,elevation=.038) {
 const p:number[]=[], ix:number[]=[];
 const profile=[[0,0],[.18,.86],[.40,1],[.75,.52],[1,0]];
 const interp=(u:number)=>{
  const j=Math.min(3,Math.max(0,profile.findIndex(([p])=>p>u)-1));
  const [x,y]=profile[j],[X,Y]=profile[j+1];
  return T.MathUtils.lerp(y,Y,(u-x)/(X-x));
 };
 const vertex=(z:number,u:number)=>{
  const j=Math.min(rs.length-2,Math.max(0,rs.findIndex(([p])=>p>=z)-1));
  const f=T.MathUtils.clamp((z-rs[j][0])/(rs[j+1][0]-rs[j][0]),0,1);
  const [,lead,trail,y,h]=rs[j].map((v,i)=>T.MathUtils.lerp(v,rs[j+1][i],f));
  return [T.MathUtils.lerp(lead,trail,u),y+h*interp(u)+elevation,side*z];
 };
 for(let i=0;i<11;i++){
  const z=T.MathUtils.lerp(z0,z1,i/10),k=i*2;
  p.push(...vertex(z,u0),...vertex(z,u1));
  if(i)ix.push(k-2,k,k-1,k-1,k,k+1);
 }
 return mesh(p,ix);
}
export function buildNorthernScenicExterior(id:NorthernScenicId){
 const fox=id==='mig31',batches=new Map<Finish,T.BufferGeometry[]>();
 const add=(f:Finish,g:T.BufferGeometry)=>{const q=batches.get(f)??[];q.push(g);batches.set(f,q);};
 const main:Ring[]=fox?
 [[-9.05,.16,0,.49,.53],[-8.32,.13,0,1.56,.81],[-7.24,.08,0,2.13,.87],[-4.7,.05,0,2.27,.94],[-.9,.09,0,2.01,1.0],[1.48,.15,0,1.56,1.05],[3.1,.11,0,1.03,.98],[4.92,.08,0,.93,.78],[6.01,.08,0,.77,.61],[7.32,.02,0,.40,.35],[8.64,.01,0,.12,.14],[9.12,.01,0,.024,.027]]:
 [[-8.42,.14,0,.38,.43],[-7.61,.22,0,1.56,.75],[-6.56,.25,0,2.03,.89],[-3.8,.22,0,2.12,1.00],[-1.0,.16,0,1.93,.99],[.99,.13,0,1.53,1.10],[2.72,.15,0,1.18,1.05],[4.15,.11,0,.94,.86],[5.68,.065,0,.68,.62],[6.86,.028,0,.41,.40],[7.93,.015,0,.12,.145],[8.46,.01,0,.022,.027]];
 const hood=fox?8:9,curve=fox?.78:.85;
 // The paint changes at a shared section instead of using an overlapping shell.
 add('skin',skin(main.slice(0,hood+1),26,curve));
 add('dark',skin(main.slice(hood),26,curve));
 for(const station of (fox?[2,4,6]:[2,3,5])){
  const [x,y,z,w,h]=main[station];
  add('seam',skin([[x-.021,y,z,w+.031,h+.028],[x+.021,y,z,w+.031,h+.028]],16,curve,-A(38),A(76)));
 }
 const glass:Ring[]=fox?[[1.22,.69,0,.42,.36],[1.79,.78,0,.58,.63],[2.64,.78,0,.59,.77],[3.38,.72,0,.57,.71],[4.14,.68,0,.51,.68],[4.87,.60,0,.42,.57],[5.50,.54,0,.27,.36]]:
 [[.69,.72,0,.40,.44],[1.42,.83,0,.65,.63],[2.23,.96,0,.72,.86],[3.26,.88,0,.66,.87],[4.24,.68,0,.50,.64],[4.86,.56,0,.34,.37]];
 add('glaze',skin(glass,24,.9,-A(69),A(138)));
 for(const i of (fox?[1,3,5]:[1,3,4])){
  const [x,y,z,w,h]=glass[i];
  add('framing',skin([[x-.052,y,z,w+.018,h+.018],[x+.052,y,z,w+.018,h+.018]],22,.9,-A(69),A(138)));
 }
 for(const a of [-A(68),A(65)])add('framing',skin(glass.map(([x,y,z,w,h]):Ring=>[x,y,z,w+.011,h+.015]),3,.90,a,A(3)));
 const mainWing:Foil[]=fox?[[1.93,1.72,-4.42,.21,.29],[2.87,.94,-4.51,.29,.26],[4.04,-.14,-4.48,.37,.23],[6.37,-2.13,-4.39,.44,.134],[7.05,-2.87,-4.28,.46,.065]]:
 [[1.72,2.78,-4.72,.27,.31],[2.7,2.09,-4.85,.31,.27],[4.20,.68,-4.91,.37,.23],[6.28,-.89,-5.06,.43,.16],[7.10,-1.62,-4.65,.45,.08],[7.49,-1.98,-4.16,.43,.034]];
 const tail:Foil[]=fox?[[1.79,-5.32,-8.07,.27,.19],[2.68,-5.67,-8.40,.27,.16],[4.00,-6.88,-8.68,.26,.11],[4.33,-7.36,-8.50,.25,.051]]:
 [[1.75,-5.17,-8.17,.22,.14],[2.74,-5.52,-8.45,.18,.14],[4.26,-6.78,-8.60,.12,.092],[4.72,-7.39,-8.47,.10,.038]];
 const fin:Foil[]=fox?[[.52,-4.72,-7.95,0,.24],[1.55,-5.35,-8.05,.12,.213],[3.08,-6.63,-8.21,.31,.137],[4.19,-7.33,-8.24,.52,.048]]:
 [[.61,-4.82,-7.32,0,.23],[1.52,-5.79,-7.62,.023,.196],[3.12,-6.61,-7.83,.11,.12],[3.87,-6.90,-7.88,.24,.051]];
 for(const s of [-1,1]){
  add('skin',wing(mainWing,s));add('shade',wing(tail,s));add('skin',wing(fin,s,true,fox?1.69:1.59));
  add('seam',wingInk(mainWing,s,2.88,fox?6.68:7.17,fox?.787:.76,fox?.801:.773));
  add('shade',wingInk(mainWing,s,fox?3.14:2.75,fox?4.27:4.19,.427,.47,.041));
  add('framing',wingInk(mainWing,s,fox?5.72:5.38,fox?6.17:5.71,fox?.265:.28,fox?.3:.34));
  const tip=mainWing.at(-1)!;
  const t1=mainWing.at(-2)!;
  const inner=t1.map((val,i)=>T.MathUtils.lerp(val,tip[i],.63)) as Foil;
  add('stripe',wing([inner.map((v,i)=>i===3?v+.016:i===4?v+.004:v) as Foil,tip.map((v,i)=>i===3?v+.016:i===4?v+.004:v) as Foil],s));
  const last=fin.at(-1)!;
  const near=fin.at(-2)!.map((val,i)=>T.MathUtils.lerp(val,last[i],.77)) as Foil;
  add('stripe',wing([near,last].map(([o,l,t,y,b]):Foil=>[o,l+.008,t-.008,y,b+.009]),s,true,fox?1.69:1.59));
  // The exterior nacelle silhouette is completely closed with a shallow paint disk.
  // It contains no actual inlet, flow path, moving outlet or functional machinery.
  const center=s*(fox?1.41:1.27);
  const nacelle:Ring[]=fox?[[-8.94,-.02,center,.84,.83],[-7.91,-.03,center,.95,.88],[-5.35,-.08,center,1.0,.91],[-2.56,-.10,center,.96,.93],[.25,-.12,center,1.02,.99],[1.87,-.05,center,1.06,1.04],[2.48,.01,center,1.03,.91]]:
  [[-8.86,.03,center,.76,.76],[-7.66,.09,center,.85,.80],[-5.28,.12,center,.91,.92],[-2.45,.06,center,.92,.89],[.37,-.05,center,.87,.80],[2.00,-.03,center,.89,.83],[2.93,.04,center,.83,.79]];
  add('shade',skin(nacelle,20,fox?.52:.75));
  const [noseX,cy,cz,w,h]=nacelle.at(-1)!;
  const planar=[.01,.059,.086].map((xx,i):Ring=>[noseX+xx,cy,cz,w*(.88-i*.042),h*(.86-i*.045)]);
  add('dark',skin(planar,18,fox?.37:.62));
  // Exterior outline only: a squared paint surround and two aft metal rings.
  add('framing',skin([[noseX+.023,cy,cz,w+.031,h+.021],[noseX+.075,cy,cz,w+.023,h+.014]],18,fox?.52:.75, -A(65), A(130)));
  const [ax,ay,az,aw,ah]=nacelle[0];
  add('seam',disc(ax-.029,ay,az,Math.min(aw,ah)*.83,.048));
  add('framing',ring(ax-.058,ay,az,Math.min(aw,ah)*.88,.060));
  add('shade',ring(ax+.035,ay,az,Math.min(aw,ah)*.92,.043));
  for(let j=0;j<5;j++){
   const station=1.45-j*.36, z=s*(fox?2.45:2.14);
   add('seam',box(station,.40,z,.238,.022,.014));
  }
  const pz=s*tip[0];
  add('framing',new T.SphereGeometry(.074,8,5).translate((tip[1]+tip[2])*.5,tip[3]+.036,pz));
 }
 const group=new T.Group();group.name='northern-exterior/'+id;
 for(const [f,items] of batches){
  const prepared=items.map(g=>{const m=g.index?g.toNonIndexed():g.clone();m.deleteAttribute('uv');return m;});
  const g=mergeGeometries(prepared)!;prepared.forEach(m=>m.dispose());items.forEach(m=>m.dispose());
  const shade=new T.MeshPhongMaterial({color:paint[id][names.indexOf(f)],side:T.DoubleSide,shininess:f==='glaze'?91:f==='framing'?48:23,
   specular:f==='glaze'?0x8c9ea5:f==='framing'?0x596472:0x2e3945});
  const m=new T.Mesh(g,shade);m.name='exterior/'+f;group.add(m);
 }
 return group;
}

/** Matches the scenic renderer's sole visual adapter; does not reimplement
 * its route, timebase, flight keys or any game/server model. */
export function newNorthernScenicAircraft(id:NorthernScenicId){
 const root=new T.Group(),pose=buildNorthernScenicExterior(id),aim=new T.Vector3();
 root.name='two-islands:'+id;pose.name='scenery-pose';root.add(pose);
 let bank=0,pitch=0;
 function motion(dt:number,turn:number,rise:number,running:boolean,_tempo:number){
  if(!running)return;
  const mix=1-Math.exp(-Math.min(.075,dt)*5.3);
  bank=T.MathUtils.lerp(bank,-T.MathUtils.clamp(turn,-1,1)*.36,mix);
  pitch=T.MathUtils.lerp(pitch,T.MathUtils.clamp(rise,-1,1)*.10,mix);
  pose.rotation.set(bank,0,pitch,'ZXY');
 }
 function resetPose(){bank=0;pitch=0;pose.rotation.set(0,0,0);}
 function camera(c:T.PerspectiveCamera,x:number,y:number,z:number,heading:number){
  root.position.set(x,y,z);root.rotation.y=-heading;
  const dx=Math.cos(heading),dz=Math.sin(heading);
  const back=Math.min(73,Math.max(28,26.5/Math.max(.35,c.aspect))),off=Math.min(4.6,back*.12);
  c.position.set(x-dx*back-dz*off,y+10+back*.036,z-dz*back+dx*off);
  aim.set(x+dx*6,y+1.6,z+dz*6);c.lookAt(aim);c.rotateZ(bank*.12);
  return Math.atan2(aim.z-c.position.z,aim.x-c.position.x);
 }
 return {root,pose,motion,resetPose,camera};
}
