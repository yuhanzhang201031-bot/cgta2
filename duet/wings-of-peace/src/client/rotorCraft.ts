import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export type LarkFit='rescue'|'survey';
export const larkPhoto='https://www.airbus.com/en/products-services/helicopters/civil-helicopters/h125';
const profiles={
 rescue:{coat:0xdf873b,lower:0x803539,line:0xf4e8d0,glass:0x345766},
 survey:{coat:0x348393,lower:0x173c55,line:0xefc778,glass:0x405a70},
} as const;
const P=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
const smooth=(a:number,b:number,t:number)=>T.MathUtils.lerp(a,b,t);
const half=Math.PI/2;

type Surface=(u:number,v:number)=>T.Vector3;
type Point=readonly [number,number];
// z, centre height, half width, crown, belly, lower/upper glazing boundaries.
// The shape is original scene art, not measured aircraft geometry.
const sections=[
 [2.62,1.246,.073,.072,.06,.69,1.14],[2.45,1.293,.477,.246,.224,.54,1.21],
 [2.27,1.357,.699,.452,.328,.402,1.375],[2.05,1.456,.881,.588,.45,.274,1.505],
 [1.78,1.523,.975,.698,.536,.211,1.536],[1.44,1.560,1.023,.760,.613,.186,1.534],
 [1.10,1.590,1.054,.785,.657,.187,1.452],[.82,1.597,1.081,.785,.667,.213,1.047],
 [.49,1.587,1.088,.803,.634,.225,.982],[.17,1.567,1.08,.792,.612,.238,.94],
 [-.20,1.550,1.063,.755,.584,.222,.96],[-.52,1.544,1.015,.700,.558,.233,.918],
 [-.79,1.546,.921,.614,.502,.270,.802],[-1.09,1.554,.804,.524,.431,.367,.761],
 [-1.38,1.555,.623,.435,.349,.437,.728],[-1.66,1.565,.458,.353,.253,.506,.741],
 [-1.96,1.596,.305,.249,.180,.527,.756],
] as const;
const rows=[2.62,2.54,2.45,2.34,2.25,2.16,2.05,1.92,1.78,1.62,1.44,1.28,1.173,1.105,.96,.82,.65,.49,.34,.241,.170,.025,-.20,-.37,-.52,-.665,-.742,-.79,-.93,-1.09,-1.25,-1.38,-1.53,-1.66,-1.80,-1.96];
function section(z:number,j:number){
 let i=0;while(i<sections.length-2&&z<sections[i+1][0])i++;
 const a=sections[Math.max(0,i-1)][j],b=sections[i][j],c=sections[i+1][j],d=sections[Math.min(i+2,sections.length-1)][j];
 const f=T.MathUtils.clamp((sections[i][0]-z)/(sections[i][0]-sections[i+1][0]),0,1);
 const ff=f*f,fff=ff*f;
 return .5*(2*b+(-a+c)*f+(2*a-5*b+4*c-d)*ff+(-a+3*b-3*c+d)*fff);
}
function modelPoint(z:number,angle:number,side:number,lift=0){
 const s=Math.sin(angle),c=Math.cos(angle),x=section(z,2)*Math.pow(Math.max(0,c),.78);
 const y=section(z,1)+Math.sign(s)*Math.pow(Math.abs(s),.91)*section(z,s>=0?3:4);
 return P(side*(x+lift*c),y+lift*s,z);
}
function hull(z:number,a:number,s:number,lift=0):[T.Vector3,T.Vector3]{
 const unit=modelPoint(z,a+.001,s).sub(modelPoint(z,a-.001,s))
  .cross(modelPoint(z+.001,a,s).sub(modelPoint(z-.001,a,s))).multiplyScalar(s).normalize();
 if(unit.lengthSq()<1e-5)unit.set(s*Math.cos(a),Math.sin(a),0);
 return [modelPoint(z,a,s).addScaledVector(unit,lift),unit];
}
const shellSide=(side:number,lift=.012):Surface=>(u,v)=>hull(u,v,side,lift)[0];

class Batch{
 private parts=new Map<T.Material,T.BufferGeometry[]>();
 add(m:T.Material,g:T.BufferGeometry,colour:number|T.Color=0xffffff){
  const raw=g.index?g.toNonIndexed():g;
  raw.deleteAttribute('uv');
  if(!raw.attributes.normal)raw.computeVertexNormals();
  if(!raw.attributes.color){
   const {r,g,b}=colour instanceof T.Color?colour:new T.Color(colour),values=new Float32Array(raw.attributes.position.count*3);
   for(let i=0;i<values.length;i+=3){values[i]=r;values[i+1]=g;values[i+2]=b;}
   raw.setAttribute('color',new T.BufferAttribute(values,3));
  }
  let dest=this.parts.get(m);if(!dest)this.parts.set(m,dest=[]);dest.push(raw);
  if(raw!==g)g.dispose();
 }
 build(target:T.Group,name:string){
  const meshes:T.Mesh<T.BufferGeometry,T.Material>[]=[];
  for(const [m,geos] of this.parts){
   const g=mergeGeometries(geos,false);
   geos.forEach(x=>x.dispose());
   if(!g)throw new Error('Lark art mesh could not be merged');
   g.computeBoundingSphere();
   const mesh=new T.Mesh(g,m);
   mesh.name=name;target.add(mesh);meshes.push(mesh);
  }
  this.parts.clear();
  return meshes;
 }
}
class PaintInk{
 private p:number[]=[];
 private c:number[]=[];
 private n:number[]=[];
 tri(a:T.Vector3,b:T.Vector3,c:T.Vector3,n:T.Vector3,tone:number,end=tone,smooth?:[T.Vector3,T.Vector3,T.Vector3]){
  const face=b.clone().sub(a).cross(c.clone().sub(a)).normalize();
  if(face.dot(n)<0){[b,c]=[c,b];face.negate();if(smooth)[smooth[1],smooth[2]]=[smooth[2],smooth[1]];}
  for(const [i,p] of [a,b,c].entries()){
   const normal=smooth?.[i]??face;
   this.p.push(p.x,p.y,p.z);this.n.push(normal.x,normal.y,normal.z);
   const t=new T.Color(i===2?end:tone);this.c.push(t.r,t.g,t.b);
  }
 }
 ribbon(at:Surface,path:Point[],w:number,tone:number,out:T.Vector3){
  for(let i=1;i<path.length;i++){
   const [a,b]=path[i-1],[c,d]=path[i],dx=c-a,dy=d-b,q=w/(2*Math.max(1e-5,Math.hypot(dx,dy)));
   const x=-dy*q,y=dx*q,A=at(a+x,b+y),B=at(c+x,d+y),C=at(c-x,d-y),D=at(a-x,b-y);
   this.tri(A,B,C,out,tone);this.tri(A,C,D,out,tone);
  }
 }
 stamp(batch:Batch,m:T.Material){
  if(!this.p.length)return;
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(this.n,3));
  g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));batch.add(m,g);
 }
}
function band(q:Batch,m:T.Material,side:number,z0:number,z1:number,a0:readonly number[],a1:readonly number[],count:number,tint0:number,tint1=tint0){
 const p:number[]=[],n:number[]=[],c:number[]=[],ix:number[]=[];
 const one=new T.Color(tint0),two=new T.Color(tint1),col=new T.Color();
 for(const [row,z] of [z0,z1].entries()){
  for(let i=0;i<=count;i++){
   const f=i/count, [point,unit]=hull(z,smooth(a0[row],a1[row],f),side);
   p.push(point.x,point.y,point.z);n.push(unit.x,unit.y,unit.z);
   col.copy(one).lerp(two,f);c.push(col.r,col.g,col.b);
  }
 }
 const w=count+1;
 for(let i=0;i<count;i++){
  if(side>0)ix.push(i,i+w,i+1,i+1,i+w,i+w+1);
  else ix.push(i,i+1,i+w,i+1,i+w+1,i+w);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));
 g.setAttribute('normal',new T.Float32BufferAttribute(n,3));
 g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setIndex(ix);q.add(m,g);
}
const palette={seal:0x263438,belly:0x23313c,step:0x9aabb0,edge:0xbdcbd0,thread:0x8c876f,shadow:0x4a5c60};
function skin(q:Batch,coat:T.Material,lower:T.Material,line:T.Material,ink:T.Material,glass:T.Material){
 for(const side of [-1,1])for(let i=1;i<rows.length;i++){
  const z0=rows[i-1],z1=rows[i],mid=(z0+z1)/2;
  const pane=mid<2.25&&mid>1.173||mid<1.105&&mid>.241||mid<.17&&mid>-.665;
  const a=[section(z0,5),section(z1,5)],b=[section(z0,6),section(z1,6)];
  const add=(m:T.Material,x:number[]|number,y:number[]|number,n:number,c=0xffffff,d=c)=>{
   band(q,m,side,z0,z1,typeof x==='number'?[x,x]:x,typeof y==='number'?[y,y]:y,n,c,d);
  };
  add(lower,0,.068,1,0xe8e8e7,0xf5f4f0);
  add(coat,.068,a,2,0xeeedeb,0xffffff);
  const left=a.map(v=>v+.025),right=b.map(v=>v-.024);
  add(pane?ink:coat,a,left,1,pane?palette.seal:0xffffff);
  add(pane?glass:coat,left,right,8,pane?0xc8d4d4:0xfafafa,0xffffff);
  add(pane?ink:coat,right,b,1,pane?palette.seal:0xffffff);
  add(coat,b,half,4,0xf2f1ef,0xffffff);
  add(lower,-.406,0,4,0xeeeeee,0xffffff);
  add(line,-.454,-.406,1,0xcacac8,0xf9f7f3);
  add(ink,-half,-.454,6,0x111b22,palette.belly);
 }
 for(const [z,front] of [[2.62,true],[-1.96,false]] as const){
  const edge=new PaintInk(),center=P(0,section(z,1),z);
  for(let i=0;i<24;i++){
   const vec=(j:number)=>{const t=j*Math.PI/12;return modelPoint(z,Math.asin(Math.sin(t)),Math.cos(t)>=0?1:-1);};
   edge.tri(center,vec(i),vec(i+1),P(0,0,front?1:-1),front?0x252d31:0x9ba4a7);
  }
  edge.stamp(q,ink);
 }
}
function ball(x:number,y:number,z:number,w:number,h:number,d:number,detail=12){
 return new T.SphereGeometry(1,detail,Math.max(5,detail>>1)).scale(w,h,d).translate(x,y,z);
}
const square=(x:number,y:number,z:number,w:number,h:number,d:number)=>new T.BoxGeometry(w,h,d).translate(x,y,z);
function bar(a:T.Vector3,b:T.Vector3,r:number,t=r,count=8){
 const d=b.clone().sub(a),q=new T.Quaternion().setFromUnitVectors(P(0,1,0),d.clone().normalize());
 return new T.CylinderGeometry(t,r,d.length(),count).applyQuaternion(q).translate(...a.clone().add(b).multiplyScalar(.5).toArray());
}
function tube(path:T.Vector3[],r:number,n=12,m=6){
 return new T.TubeGeometry(new T.CatmullRomCurve3(path),n,r,m,false);
}
function foil(path:Point[],depth:number){
 const sh=new T.Shape();path.forEach(([x,y],i)=>i?sh.lineTo(x,y):sh.moveTo(x,y));sh.closePath();
 return new T.ExtrudeGeometry(sh,{depth,bevelEnabled:true,bevelSegments:1,steps:1,bevelThickness:depth*.26,bevelSize:Math.min(.035,depth*.36)}).translate(0,0,-depth/2);
}
const tags:Record<string,Point[][]>={
 L:[[[0,1],[0,0],[1,0]]],H:[[[0,1],[0,0]],[[1,1],[1,0]],[[0,.52],[1,.52]]],
 A:[[[0,0],[.43,1],[.57,1],[1,0]],[[.22,.38],[.78,.38]]],
 R:[[[0,0],[0,1],[.8,1],[1,.79],[1,.62],[.81,.49],[0,.49]],[[.48,.49],[1,0]]],
 K:[[[0,1],[0,0]],[[1,1],[.05,.46],[1,0]]],
 '0':[[[.16,0],[0,.17],[0,.83],[.16,1],[.84,1],[1,.83],[1,.17],[.84,0],[.16,0]]],
 '2':[[[0,.9],[.14,1],[.88,1],[1,.84],[1,.64],[.89,.52],[.12,.28],[0,.14],[0,0],[1,0]]],
 '-':[[[.13,.48],[.86,.48]]]
};
function write(ink:PaintInk,at:Surface,word:string,start:number,w:number,bottom:number,h:number,out:T.Vector3){
 const c=w/word.length;
 for(const [i,v] of [...word].entries()){
  const glyph=tags[v];if(!glyph)continue;
  const map:Surface=(u,s)=>at(start+(i+u*.71)*c,bottom+s*h);
  for(const path of glyph)ink.ribbon(map,path,.093,0xf4e9d5,out);
 }
}
function badge(inK:PaintInk,at:Surface,n:T.Vector3,rescue:boolean) {
 if(rescue){
  inK.ribbon(at,[[-.12,.14],[.0,.267],[.10,.17],[.163,.23],[.253,.14]],.024,0xfcf0d7,n);
  inK.ribbon(at,[[-.10,.105],[.235,.105]],.019,0xfcf0d7,n);
 }else{
  for(const y of [.119,.184,.249])inK.ribbon(at,[[-.12,y],[.021,y+.018],[.12,y-.018],[.234,y+.017]],.021,0xfbf0d8,n);
 }
}
function exterior(q:Batch,coat:T.Material,lower:T.Material,accent:T.Material,ink:T.Material,lamps:T.Material){
 const art=new PaintInk();
 for(const side of [-1,1]){
  const x=side*1.11,s=side,p= shellSide(s,.015),n=P(s,.12,0);
  q.add(ink,tube([P(x,.155,-1.81),P(x,.145,-1.47),P(x,.146,.03),P(x,.155,1.74),P(x,.218,2.054),P(x,.328,2.29)],.069,16,8),0x242d31);
  for(const z of [-.91,1.016]){
   // Rounded saddle collars and slim replaceable heel plates are visual only.
   // Keep them inside the original flight model's height and width envelope.
   q.add(ink,bar(P(x,.155,z-.103),P(x,.155,z+.103),.084,.084,9),0x47565c);
   q.add(ink,square(x,.107,z,.111,.047,.25),0x303536);
   q.add(ink,square(x+s*.082,.165,z,.009,.029,.074),0xabb1a8);
   q.add(ink,bar(P(s*1.09,.183,z),P(s*.64,.982,z+.12),.059,.077),palette.step);
   q.add(ink,bar(P(s*1.018,.257,z+.022),P(s*.718,.83,z+.122),.037,.039),0x56686b);
   q.add(ink,square(s*1.109,.213,z,.205,.049,.304),0x555a53);
  }
  // Warm paint band on the turned-up toe, fitted to the original curved rail.
  q.add(ink,bar(P(x,.234,2.085),P(x,.268,2.165),.076,.076,8),0xd1a35e);
  q.add(ink,square(s*1.044,.32,.53,.246,.066,.64),0x5b6765);
  for(let j=0;j<6;j++)q.add(ink,square(s*1.044,.362,.292+j*.10,.205,.012,.019),0xc5cebd);
  for(const z of [1.138,.207,-.717]){
   const b=section(z,5);
   art.ribbon(p,[[z,b-.02],[z,.088],[z+.023,-.131],[z-.06,-.292]],.014,0x484544,n);
   art.ribbon(p,[[z+.012,b-.02],[z+.014,.092],[z+.035,-.128]],.008,0xd5c0a0,n);
  }
  // Flush-looking grab handles, long lower sill and little metal latches.
  for(const z of [.598,-.482]) {
   const pts=[p(z-.11,-.04),p(z-.045,-.015),p(z+.086,-.016)];
   const lift=P(s*.032,0,0);
   q.add(ink,bar(pts[0],pts[0].clone().add(lift),.020,.018),palette.shadow);
   q.add(ink,bar(pts[2],pts[2].clone().add(lift),.018,.019),palette.shadow);
   q.add(ink,bar(pts[0].clone().add(lift),pts[2].clone().add(lift),.021,.019),0xd0d7cd);
  }
  for(const [z0,z1] of [[1.08,.252],[.142,-.672]]){
   const pts=Array.from({length:9},(_,i)=>{const z=smooth(z0,z1,i/8);return p(z,section(z,5)-.034);});
   q.add(ink,tube(pts,.013,10,5),0x919384);
  }
  for(let j=0;j<13;j++){
   const z=smooth(-1.49,1.64,j/12),a=-.34;
   const at=(u:number,v:number)=>p(z+u,a+v);
   for(let k=0;k<4;k++){
    const phi=k*Math.PI/2,psi=(k+1)*Math.PI/2;
    art.tri(p(z,a),at(.012*Math.cos(phi),.014*Math.sin(phi)),at(.012*Math.cos(psi),.014*Math.sin(psi)),n,0x949084);
   }
  }
  write(art,(u,v)=>shellSide(s,.024)(s>0?-u:u,v),'LARK H-2',-.88,1.75,-.324,.140,n);
  const lamp=hull(-.90,.020,s,.049)[0];
  q.add(ink,ball(...lamp.toArray(),.079,.078,.11,8),0x344049);
  q.add(lamps,ball(lamp.x+s*.044,lamp.y+.008,lamp.z,.045,.052,.061,8),s>0?0xe26b61:0x50cba0);
 }
 art.stamp(q,ink);
 // Small fairing and glazed inspection lights on the low nose. No lighting
 // emitter is attached to the scene; these are only coloured lenses.
 q.add(ink,ball(0,1.14,2.461,.359,.146,.137,10),0x343b3a);
 for(const s of [-1,1])q.add(lamps,ball(s*.127,1.16,2.553,.074,.06,.040,8),0xffe1a8);
 // Shaped cap for the raised top silhouette, with service panel strips.
 const cowl=new PaintInk();
 const sheet=[[.442,.187,2.334,2.212],[.247,.390,2.421,2.10],[-.021,.573,2.607,2.065],[-.32,.609,2.658,2.07],[-.72,.601,2.644,2.027],[-1.07,.532,2.594,2.046],[-1.40,.325,2.426,2.081],[-1.55,.147,2.309,2.143]];
 const curve=(j:number,k:number)=>{
  const [z,w,top,bottom]=sheet[j],a=k*Math.PI/6,c=Math.cos(a),si=Math.sin(a);
  return P(w*Math.sign(c)*Math.abs(c)**.69,(top+bottom)/2+(top-bottom)/2*Math.sign(si)*Math.abs(si)**.74,z);
 };
 const last=sheet.length-1;
 const normal=(j:number,k:number)=>curve(j,k+.05).sub(curve(j,k-.05))
  .cross(curve(Math.max(0,j-1),k).sub(curve(Math.min(last,j+1),k))).normalize();
 for(let i=0;i<=last;i++)for(let k=0;k<12;k++){
  const a=(k+.5)*Math.PI/6,n=P(Math.cos(a),Math.sin(a),0);
  if(i>0){
   cowl.tri(curve(i-1,k),curve(i-1,k+1),curve(i,k+1),n,0xf8f6ee,0xf8f6ee,[normal(i-1,k),normal(i-1,k+1),normal(i,k+1)]);
   cowl.tri(curve(i,k+1),curve(i,k),curve(i-1,k),n,0xf8f6ee,0xf8f6ee,[normal(i,k+1),normal(i,k),normal(i-1,k)]);
  }
  if(i===0||i===last)cowl.tri(P(0,(sheet[i][2]+sheet[i][3])/2,sheet[i][0]),curve(i,k),curve(i,k+1),P(0,0,i===0?1:-1),0xf9f8f5);
 }
 cowl.stamp(q,coat);
 q.add(ink,ball(0,2.604,-.302,.308,.141,.339,12),0x424e54);
 for(const s of [-1,1]){
  for(let i=0;i<6;i++){
   const z=-.907+i*.138,x=s*(.58-(i===0?.025:0)-(i===5?.026:0));
   q.add(ink,new T.BoxGeometry(.043,.088,.052).rotateZ(s*.20).translate(x,2.444,z),0x394751);
  }
  q.add(accent,bar(P(s*.31,2.34,.306),P(s*.579,2.231,-.575),.022,.025),0xe8dfd0);
 }
 q.add(ink,bar(P(0,2.623,-.29),P(0,2.96,-.29),.074,.084),0x667986);
}
function tail(q:Batch,coat:T.Material,lower:T.Material,accent:T.Material,ink:T.Material,lamps:T.Material){
 const axis=[[1.58,-1.54,.385,.269],[1.625,-1.92,.348,.237],[1.694,-2.38,.302,.206],[1.77,-3.02,.229,.176],[1.866,-3.74,.160,.141],[1.95,-4.51,.114,.102],[1.977,-4.79,.091,.087]];
 const ring=(i:number,j:number)=>{
  const [y,z,rx,ry]=axis[i],a=j*Math.PI/8;
  return P(rx*Math.cos(a),y+ry*Math.sin(a),z);
 };
 const normal=(j:number,k:number)=>ring(j,k+.125).sub(ring(j,k-.125))
  .cross(ring(Math.max(0,j-1),k).sub(ring(Math.min(axis.length-1,j+1),k))).normalize();
 const shell=new PaintInk(),rib=new PaintInk();
 for(let i=1;i<axis.length;i++)for(let j=0;j<16;j++){
  const a=ring(i-1,j),b=ring(i-1,j+1),c=ring(i,j+1),d=ring(i,j),n=P(Math.cos((j+.5)*Math.PI/8),Math.sin((j+.5)*Math.PI/8),0);
  const r=j<8?0xffffff:0xe5e5e5;
  shell.tri(a,b,c,n,r,r,[normal(i-1,j),normal(i-1,j+1),normal(i,j+1)]);
  shell.tri(c,d,a,n,r,r,[normal(i,j+1),normal(i,j),normal(i-1,j)]);
  if(i===2||i===4){
   const w=ring(i-1,j).lerp(d,.11),u=ring(i-1,j+1).lerp(c,.11),a1=a.clone().addScaledVector(n,.007),b1=b.clone().addScaledVector(n,.007);
   rib.tri(a1,b1,u.addScaledVector(n,.009),n,0xb0b3a6);rib.tri(a1,u,w.addScaledVector(n,.009),n,0xb0b3a6);
  }
 }
 shell.stamp(q,coat);rib.stamp(q,ink);
 // Long taillight strip and rounded exterior side plate.
 const profile:Point[]=[[-4.905,1.86],[-4.866,2.57],[-4.58,3.202],[-4.145,3.176],[-4.27,2.765],[-3.86,1.925]];
 q.add(lower,foil(profile,.106).rotateY(-half),0xf8f8f3);
 q.add(accent,foil([[-4.558,3.199],[-4.151,3.171],[-4.211,2.966],[-4.665,2.998]],.128).rotateY(-half),0xffffff);
 q.add(lamps,ball(0,3.204,-4.33,.076,.061,.094,8),0xdb5450);
 q.add(lamps,ball(0,1.984,-4.804,.086,.063,.063,8),0xeff0ce);
 const wing:Point[]=[[-.86,-3.37],[-.755,-3.64],[-.172,-3.76],[.172,-3.76],[.755,-3.64],[.86,-3.37],[.697,-3.30],[-.697,-3.30]];
 q.add(coat,foil(wing,.072).rotateX(half).translate(0,1.98,0),0xf7f5ef);
 q.add(ink,bar(P(-.727,2.022,-3.44),P(.727,2.022,-3.44),.014,.014),0x889791);
 // Painted end caps and recessed join line on the fictional tailplane.
 const tipPaint=new PaintInk();
 for(const s of [-1,1])for(const face of [-1,1]){
  const y=1.98+face*.056,n=P(0,face,0),at=(x:number,z:number)=>P(s*x,y,z);
  const a=at(.645,-3.322),b=at(.792,-3.363),c=at(.728,-3.613),d=at(.645,-3.630);
  tipPaint.tri(a,b,c,n,0x506773,0x293e47);tipPaint.tri(c,d,a,n,0x293e47,0x506773);
  tipPaint.ribbon(at,[[.642,-3.324],[.642,-3.632]],.014,0xcbba91,n);
  tipPaint.ribbon(at,[[.262,-3.524],[.514,-3.516],[.624,-3.50]],.011,0x786f59,n);
 }
 tipPaint.stamp(q,ink);
 for(const s of [-1,1]){
  q.add(ink,ball(s*.835,1.979,-3.405,.040,.035,.074,10),0x415762);
 }

}
function standardCabin(q:Batch,m:T.Material){
 q.add(m,square(0,.973,.45,1.61,.081,2.57),0x354047);
 q.add(m,square(.0,1.09,-.59,1.57,.16,.50),0x5f6661);
 q.add(m,ball(0,1.42,1.66,.74,.263,.434,16),0x333d43);
 for(const side of [-1,1]){
  const x=side*.430;
  q.add(m,square(x,1.216,.820,.390,.137,.49),0x3c535e);
  q.add(m,new T.BoxGeometry(.377,.52,.09).rotateX(.175).translate(x,1.52,.58),0x405968);
  q.add(m,ball(x,1.798,.526,.162,.112,.068,10),0x39525e);
  for(const s of [-1,1]){
   q.add(m,square(x+s*.093,1.656,.633,.038,.30,.022),0xc5ba9b);
   q.add(m,square(x+s*.111,1.104,.818,.041,.133,.377),0x7c8582);
  }
  q.add(m,bar(P(x,1.073,1.03),P(x,1.423,1.162),.015,.018),0x434a43);
  q.add(m,ball(x,1.426,1.161,.052,.044,.039,8),0x202c34);
  q.add(m,bar(P(side*.817,1.011,1.19),P(side*.817,1.024,-.395),.014,.014),0x9caaa3);
 }
 q.add(m,new T.BoxGeometry(.744,.245,.027).rotateX(-.21).translate(0,1.506,1.339),0x202c30);
 for(const side of [-1,1]){
  q.add(m,new T.BoxGeometry(.254,.116,.032).rotateX(-.21).translate(side*.184,1.552,1.295),0x4c7077);
  for(let i=0;i<3;i++)q.add(m,square(side*.116+i*.041,1.428,1.281,.019,.025,.012),0xb4b49d);
 }
}
function fitExteriorAndCabin(q:Batch,m:T.Material,fit:LarkFit){
 const rescue=fit==='rescue',art=new PaintInk();
 for(const side of [-1,1]){
  const p=shellSide(side,.02);
  badge(art,(u,v)=>p(-.957+u,v),P(side,0,0),rescue);
 }
 art.stamp(q,m);
 if(rescue){
  q.add(m,new T.BoxGeometry(.42,.16,1.36).rotateY(.058).translate(-.495,1.20,-.24),0xce783e);
  q.add(m,new T.BoxGeometry(.36,.078,1.22).rotateY(.058).translate(-.481,1.315,-.239),0xd9bc86);
  q.add(m,ball(-.448,1.405,.198,.184,.085,.167,10),0xe5c997);
  q.add(m,square(.47,1.239,-.65,.40,.428,.36),0xb65439);
  for(const z of [-.752,-.539])q.add(m,square(.47,1.463,z,.37,.034,.045),0xd7ba78);
  q.add(m,bar(P(-.69,1.056,-.927),P(-.69,1.052,.41),.021,.021),0x7a8682);
 }else{
  for(const x of [-.49,.46]){
   q.add(m,square(x,1.207,-.32,.484,.32,.57),x>0?0x485d5a:0x72938d);
   q.add(m,square(x,1.385,-.32,.479,.073,.56),0x768982);
   q.add(m,bar(P(x-.091,1.44,-.339),P(x+.091,1.44,-.339),.018,.018),0x273f42);
   for(const z of [-.500,-.16])q.add(m,square(x,1.43,z,.45,.017,.034),0xc59849);
  }
  q.add(m,square(.43,1.15,-.83,.51,.081,.232),0x596f74);
 }
}
function rotorTrim(fan:T.Group,tail:T.Group,m:T.Material){
 const q=new Batch(),t=new Batch();
 q.add(m,new T.CylinderGeometry(.199,.227,.111,14),0x7e939b);
 for(let k=0;k<3;k++){
  const a=k*Math.PI*2/3;
  const blade:Point[]=[[-.067,.29],[-.104,.81],[-.115,2.54],[-.123,4.24],[-.093,4.60],[.074,4.65],[.15,4.41],[.149,3.73],[.161,.87],[.064,.255]];
  q.add(m,foil(blade,.044).rotateX(half).rotateY(a),0x2a3339);
  q.add(m,foil([[-.10,4.26],[-.100,4.476],[-.074,4.579],[.10,4.61],[.148,4.42],[.15,4.274]],.048).rotateX(half).rotateY(a),0xe8dcbd);
  q.add(m,bar(P(0,.031,.15),P(0,.031,.42),.050,.044).rotateY(a),0x789195);
 }
 q.build(fan,'main rotor appearance');
 t.add(m,new T.CylinderGeometry(.127,.142,.105,12).rotateZ(half),0xa4b0aa);
 for(let i=0;i<2;i++){
  const a=i*Math.PI/2;
  t.add(m,new T.BoxGeometry(.042,1.27,.119).rotateX(a),0x273038);
  for(const s of [-1,1])t.add(m,new T.BoxGeometry(.045,.14,.120).translate(0,s*.565,0).rotateX(a),0xd4ab79);
 }
 t.build(tail,'tail rotor appearance');
}

/** Copyright-original unarmed utility trainer; +Z is forward. No handling data. */
export function rotorCraft(initial:LarkFit='rescue'){
 const root=new T.Group(),rotor=new T.Group(),tailRotor=new T.Group(),rescue=new T.Group(),survey=new T.Group();
 root.name='Lark H-2';rotor.name='main rotor';tailRotor.name='tail rotor';
 rescue.name='rescue fit';survey.name='survey fit';
 const solid=(roughness:number,metalness:number)=>new T.MeshStandardMaterial({vertexColors:true,roughness,metalness});
 const coat=solid(.443,.28),lower=solid(.52,.23),stripe=solid(.57,.14),bodyInk=solid(.63,.19),cabinInk=solid(.81,.12);
 const material=new T.MeshPhysicalMaterial({vertexColors:true,transparent:true,opacity:.48,side:T.FrontSide,roughness:.14,metalness:.21,clearcoat:1,clearcoatRoughness:.13,depthWrite:false});
 const lamp=new T.MeshStandardMaterial({vertexColors:true,roughness:.24,metalness:.13,emissive:0x212527,emissiveIntensity:.24});
 const main=new Batch();
 skin(main,coat,lower,stripe,bodyInk,material);exterior(main,coat,lower,stripe,bodyInk,lamp);tail(main,coat,lower,stripe,bodyInk,lamp);
 const transparent=main.build(root,'exterior').find(o=>o.material===material)!;
 transparent.name='continuous cabin glazing';transparent.renderOrder=3;
 const cabin=new Batch();standardCabin(cabin,cabinInk);cabin.build(root,'visible cabin');
 for(const [id,g] of [['rescue',rescue],['survey',survey]] as const){
  const fit=new Batch();fitExteriorAndCabin(fit,cabinInk,id);fit.build(g,id+' trim');
 }
 rotor.position.set(0,2.94,-.29);tailRotor.position.set(.145,2.52,-4.66);
 rotorTrim(rotor,tailRotor,bodyInk);root.add(rescue,survey,rotor,tailRotor);
 const blur=new T.Mesh(new T.CircleGeometry(4.64,64).rotateX(-half),new T.MeshBasicMaterial({color:0x26323c,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide}));
 blur.position.copy(rotor.position);root.add(blur);
 const setFit=(fit:LarkFit)=>{
  const p=profiles[fit];
  coat.color.setHex(p.coat);lower.color.setHex(p.lower);stripe.color.setHex(p.line);material.color.setHex(p.glass);
  rescue.visible=fit==='rescue';survey.visible=fit==='survey';
 };
 setFit(initial);
 return {root,rotor,tailRotor,blur,setFit,setCabinCutaway:(open:boolean)=>{transparent.visible=!open;}};
}
