// Exterior surfaces only. Geometry is baked into existing material buckets.
import * as T from 'three';
const V=T.Vector3,tau=Math.PI*2,sides=[-1,1];
const seq=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n));
function sheet(rows,rev=false){
 const pts=[],ix=[],w=rows[0].length;
 for(const row of rows)for(const v of row)pts.push(v.x,v.y,v.z);
 for(let i=0;i<rows.length-1;i++)for(let j=0;j<w-1;j++){
   const a=i*w+j,b=a+1,c=a+w,d=c+1;
   if(rev)ix.push(a,b,c,b,d,c);else ix.push(a,c,b,b,c,d);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setIndex(ix);g.computeVertexNormals();return g;
}
function line(B,pts,r=.008,c=0x444d55){
 B.add('dark',new T.TubeGeometry(new T.CatmullRomCurve3(pts),pts.length-1,r,4,false),c);
}
export function throat(s,B,a,rake,n,{ring,Lb,zN,near}){
 const z=zN-a.f*Lb;
 const loop=(r,d)=>seq(n,t=>{
   const p=ring(a,t*tau);
   p.x=a.x+r*(p.x-a.x);p.y=a.y+r*(p.y-a.y);p.z=z+rake*(a.y-p.y)*(1-d/.62)-d;
   return p;
 });
 const outer=loop(1,0),inner=loop(.91,.024),end=loop(.78,.38);
 B.add('metal',sheet(near?[outer,loop(.973,-.016),loop(.928,-.012),inner]:[outer,inner],true),0x818990);
 B.add('dark',sheet([inner,end],true),0x353f49);
 B.add('dark',sheet([end,end.map(()=>new V(a.x,a.y,z-.5))],true),0x0c1217);
 if(s.id==='f104c'){
   const side=Math.sign(a.x);
   B.add('metal',new T.ConeGeometry(.338,1.027,near?26:10).rotateX(Math.PI/2).translate(side*.634,a.y,z-.023),0x42484e);
   B.add('metal',new T.BoxGeometry(.039,.847,.762).translate(.645*side,a.y,z-.012),0x91979a);
 }
 if(near&&['mig29','kf21','tornado'].includes(s.id))for(const f of [.35,.53])
   B.add('dark',new T.BoxGeometry(a.w*1.38,.021,.105).rotateX(.31).translate(a.x,a.y+f*a.t,z-.29),0x48515a);
}
export function rim(n,B,L,{near,lathe}){
 const r=n.r,t=r*(n.exit??.86),N=n.segments?n.segments[near?0:1]:near?32:10;
 B.add('metal',lathe([[L-.028,t*1.015],[L+.012,t],[L+.015,t*.93],[L-.055,t*.91]],N),0x8d8a81);
 if(!near)return;
 B.add('metal',lathe([[.01*L,r*1.008],[.075*L,r*1.055],[.17*L,r*1.036],[.21*L,r*.988]],N),0x505458);
 B.add('metal',lathe([[.18*L,r*1.033],[.214*L,r*1.032]],N),0xbbb9ad);
 if(n.plain){
   B.add('metal',lathe([[L*.59,r*.946],[L*.59,r*.99],[L*.628,r*.99],[L*.64,r*.952]],N),0x666665);
   return;
 }
 if(n.kind==='swivel'){
   for(let i=-2;i<=2;i++){
     const y=t*.30*i;
     B.add('metal',new T.BoxGeometry(1.76*Math.sqrt(t*t-y*y),.022,.095).rotateX(.22).translate(0,y,-L+.043),0x65635d);
   }
   return;
 }
 // Recessed concentric liner and segmented heat shield, finished behind the petals.
 B.add('dark',lathe([[L*.687,r*.54],[L*.638,r*.542],[L*.634,r*.603],[L*.688,r*.62]],N),0x504641);
 B.add('metal',lathe([[L*.715,r*.19],[L*.656,r*.224],[L*.63,r*.21]],N),0x383533);
 const count=n.r<.4?12:16;
 for(let i=0;i<count;i++){
   const row=(u,half,lift)=>seq(4,f=>{
     const a=(i+(f-.5)*half)*tau/count,R=(r*(1-u)+t*u)*(1+lift+.016*Math.sin(Math.PI*f));
     return new V(Math.cos(a)*R,Math.sin(a)*R,-L*u);
   });
   B.add('metal',sheet([row(.2,.97,.014),row(.46,.945,.023),row(.9,.89,.012),row(.985,.78,.004)]),[0x565659,0x757175,0x525761,0x676463][i%4]);
   B.add('dark',sheet([row(.4,.8,-.184),row(.94,.81,-.082)],true),i%2?0x343233:0x262427);
 }
}
export function gearDetail(B,top,axle,wheels,r,w,{cylBetween},custom=false){
 const p=f=>top.clone().lerp(axle,f),knee=p(.64);knee.z-=r*.54;
 const mount=top.clone();mount.z-=Math.min(.41,top.distanceTo(axle)*.49);
 B.add('metal',cylBetween(mount,p(.526),.033,.038,9),0x798687);
 B.add('metal',cylBetween(top,mount,.046,.035,9),0x838f93);
 for(const wheel of wheels)B.add('metal',cylBetween(axle,wheel,.071,.062,8),0x677178);
 B.add('metal',cylBetween(p(.21),p(.45),.122,.12,12),0xa4adad);
 B.add('dark',cylBetween(p(.45),p(.49),.123,.123,12),0x363e44);
 B.add('metal',cylBetween(knee,p(.43),.032,.038,6));
 B.add('metal',cylBetween(knee,p(.86),.034,.032,6));
 if(custom)return;
 for(const a of wheels)for(const sign of sides){
   const x=a.x+sign*w*.51;
   B.add('tire',new T.TorusGeometry(r*.79,r*.201,8,22).rotateY(Math.PI/2).translate(a.x+sign*(w*.5-r*.16),a.y,a.z),0x272a2c);
   B.add('metal',new T.TorusGeometry(r*.51,r*.046,6,22).rotateY(Math.PI/2).translate(x,a.y,a.z),0xd0d2cb);
   B.add('metal',new T.CylinderGeometry(.216*r,.216*r,.055,12).rotateZ(Math.PI/2).translate(x,a.y,a.z),0x626968);
   for(let i=0;i<8;i++){
     const b=i*tau/8;
     B.add('dark',new T.CircleGeometry(.074*r,7).rotateY(sign*Math.PI/2).translate(x+.014*sign,a.y+.365*r*Math.sin(b),a.z+.365*r*Math.cos(b)),0x36393e);
   }
 }
}
// Root saddle. Walk the full airfoil perimeter from the nose over the
// crown and back along the belly. Each row approaches the actual wing
// tangent, and the inner row penetrates the superelliptic body.
function saddle(s,B,def,sd,{surfPt,near,station,zN,Lb}){
 const low=s.sabre, span=def.tipX-def.rootX;
 const N=near?64:32, M=near?14:8;
 const point=(v,theta)=>{
   const t=(1-Math.cos(theta))*.5, sign=Math.sin(theta)>=0?1:-1;
   const nose=Math.pow(1-t,9), aft=t**5;
   const x=low?.875-.152*t*t+.038*nose:.989-.086*t*t+.013*nose;
   const u=(x-def.rootX)/span;
   const ref=surfPt(def,u,t,sign), y=ref.y;
   const flare=(low?.15:.124)*(1-.37*t)*Math.sin(theta);
   const start=ref.z+((low?.346:.325)*nose-(low?.452:.378)*aft+
     (low?.157:.194)*(1-t));
   const a=station(s.body,(zN-start)/Lb);
   const fy=y+flare+(low?.023:0)*(1-t);
   const exp=fy>a.y?a.n:a.nb;
   const frac=Math.min(.995,Math.abs(fy-a.y)/(fy>a.y?a.t:a.b));
   const inX=a.w*Math.pow(1-Math.pow(frac,exp),1/exp)-.021-.017*nose;
   const X=inX+(x-inX)*v;
   // Relax the extension into the actual local sweep with zero end slope.
   const local=surfPt(def,(X-def.rootX)/span,t,sign);
   const inner=surfPt(def,(inX-def.rootX)/span,t,sign);
   const dy=local.y, z=local.z+(start-inner.z)*(1-v)**2.35;
   // Bury the last strip in the tessellated panel, including coarse LOD.
   const mid=surfPt(def,(X-def.rootX)/span,t,0).y;
   const inset=(near?.036:.125)*v**9;
   const height=dy+(fy-dy)*(1-v)**2.5+(mid-dy)*inset;
   return new V(sd*X,height,z-.004*nose*v**8+.007*aft*v**8);
 };
 const rows=seq(M,v=>seq(N,t=>point(v,t*tau)));
 B.add('paint',sheet(rows,sd<0));
 if(near){
   // Riveted join on the crown. The return edge stays clear of the well.
   const joint=t=>point(.689,.327+2.464*t).add(new V(0,.003,0));
   line(B,seq(38,joint),.0042,0x6c7477);
   for(let i=0;i<18;i++){
     const p=joint((i+.5)/18);p.x+=sd*.019;
     B.add('metal',new T.SphereGeometry(.006,6,4).translate(...p.toArray()),0x737b7f);
   }
 }
}
// Single closed section around both toes of the flange and the rounded crown.
// Each toe sits on its own chord, accounting for sweep and dihedral.
function formedFence(s,B,def,sd,tools,u,end,height){
 const {near,surfPt}=tools,span=def.tipX-def.rootX;
 const start=s.sabre?.00055:.00084;
 const skin=(x,t)=>{
   const p=surfPt(def,u+sd*x/span,t,1);p.x*=sd;return p;
 };
 const smooth=a=>{a=Math.max(0,Math.min(1,a));return a*a*(3-2*a)};
 const width=q=>(s.sabre?.018:.016)*(.4+.6*smooth(q/.075)*smooth((1-q)/.088));
 const rise=q=>{
   const r=Math.min(1,q/(s.sabre?.195:.044));
   const crown=Math.sqrt(r*(2-r));
   const run=s.sabre?.548:u<.5?.74:.785;
   return .003+height*crown*(1-smooth((q-run)/(1-run)));
 };
 const sections=seq(near?72:36,a=>{
   const q=.5-.5*Math.cos(a*Math.PI),t=start+(end-start)*q;
   const w=width(q),h=rise(q),g=Math.min(.003,h*.23);
   const foot=(x,y)=>{const p=skin(x,t);p.y+=y;return p};
   const sink=Math.min(.007,.002+.12*q);
   if(!near)return [foot(-.0039,-sink),foot(-.0039,h-.001),foot(.0039,h-.001),foot(.0039,-sink)];
   const ledge=Math.min(.0025,h*.37);
   const rib=f=>[foot(f*w,-sink),foot(f*w,ledge*.52),foot(f*w*.9,ledge*.88),
     foot(f*.005,ledge),foot(f*.0034,Math.min(h*.59,.0058)),foot(f*g,h-g),foot(f*g*.71,h-g*.293)];
   return [...rib(-1),foot(0,h),...rib(1).reverse()];
 });
 const count=sections[0].length;
 for(let i=0;i<count;i++){
   const j=(i+1)%count;
   const color=near?(i<=3||i>=10?0x969fa1:i>=5&&i<=8?0xc3cbcd:0x919da2):0x96a1a6;
   B.add('metal',sheet([sections.map(row=>row[i]),sections.map(row=>row[j])]),color);
 }
 for(const row of [sections[0],sections.at(-1)]){
   const fan=[],rev=row===sections[0];
   const tri=(a,b,c)=>fan.push(row[a],row[rev?c:b],row[rev?b:c]);
   for(let i=0;i<Math.floor(count/2)-1;i++){
     const j=count-1-i;
     tri(i,i+1,j);tri(i+1,j-1,j);
   }
   if(count%2)tri(6,7,8);
   const geo=new T.BufferGeometry().setFromPoints(fan);
   geo.computeVertexNormals();B.add('metal',geo,0x879399);
 }
 if(near)for(const f of sides){
   const n=s.sabre?6:14;
   for(let i=0;i<n;i++){
     const q=.092+.81*i/(n-1);
     const p=skin(f*width(q)*.645,start+q*(end-start));p.y+=.0024;
     B.add('metal',new T.SphereGeometry(.0034,8,5).scale(1,.58,1).translate(...p.toArray()),0x69777e);
   }
 }
}
export function wingDetail(s,B,def,sd,tools,place){
 const {surfPt,near}=tools;
 if(s.recess)saddle(s,B,def,sd,tools);
 const top=(u,v)=>{const p=surfPt(def,u,v,1);p.x*=sd;p.y+=.004;return p};
 for(const [u,end,h] of s.wings[0].fences||[]){
   if(s.recess){formedFence(s,B,def,sd,tools,u,end,h);continue}
   // Continuous pressed web: march from the lower skin, around the nose
   // radius and aft along the crown. Both LODs retain the folded return.
   const rows=[], n=near?32:14;
   const point=(t,face)=>{const p=surfPt(def,u,t,face);p.x*=sd;return p};
   const section=(t,face,dy,dz,foot)=>{
     const p=point(t,face),a=p.clone(),b=p.clone();
     a.y-=face*foot;b.y+=dy;b.z+=dz;
     rows.push([a,b]);
   };
   const wrap=s.sabre?.048:.063;
   for(let i=near?7:4;i>0;i--){
     const f=i/(near?7:4);
     section(wrap*f*f,-1,-h*(.225-.18*f),.027*(1-f)**2,.012);
   }
   const lead=point(0,1),inner=lead.clone();inner.z-=.014;
   rows.push([inner,lead.clone().add(new V(0,.004,.034))]);
   for(let i=1;i<=n;i++){
     const f=i/n,t=f*f;
     const taper=s.sabre?Math.min(1,(1-t)*2.38):Math.min(1,(1-t)*5.1)*(1-.46*t);
     const dy=h*(1-Math.exp(-f*10))*taper;
     section(t*end,1,dy+.003,.033*Math.exp(-f*15),.017);
   }
   const offset=(p,x)=>p.clone().add(new V(x,0,0));
   const strips=[[-.005,0],[-.005,1],[.005,1],[.005,0]].map(([dx,j])=>rows.map(r=>offset(r[j],dx)));
   for(let i=0;i<4;i++)B.add('metal',sheet([strips[i],strips[(i+1)%4]]),0x89959c);
   for(const i of [0,rows.length-1])B.add('metal',sheet([[strips[0][i],strips[1][i]],[strips[3][i],strips[2][i]]],i!==0),0x899497);
   if(near){
     line(B,strips[1],.0045,0xbfc6c7);
     // Wide flange follows the local sweep. Sample each edge on its own section.
     const base=(dx,t)=>{
       const p=surfPt(def,u+sd*dx/(def.tipX-def.rootX),t*end,1);
       p.x*=sd;p.y+=.005;return p;
     };
     const foot=[-.022,.022].map(x=>seq(28,t=>base(x,.032+.947*t)));
     B.add('metal',sheet(foot),0x9ba4a6);
     for(const side of sides)for(let i=1;i<9;i++){
       const p=base(side*.014,i/9);
       B.add('metal',new T.SphereGeometry(.005,6,4).translate(...p.toArray()),0x596469);
     }
   }
 }
 if(s.mig15&&s.recess&&sd>0){
   // Keep the probe captive at its local swept leading edge in both meshes.
   const x=2.669,u=(x-def.rootX)/(def.tipX-def.rootX),p=surfPt(def,u,0,0);
   // Turned socket and probe, with the root buried inside the wing.
   const tip=tools.Ei(2.401)-p.z;
   const profile=[[-.158,.018],[-.107,.042],[-.052,.049],[-.015,.047],[.018,.041],
     [.037,.037],[.052,.035],[.092,.029],[.171,.021],[.21,.018],[.224,.016],
     [1.244,.012],[1.271,.012],[1.279,.0098],[tip-.015,.008],[tip,.0077]];
   const axis=(d,r,t)=>p.clone().add(new V(r*Math.cos(t*tau),r*Math.sin(t*tau)-.008*d,d));
   const ring=(d,r)=>seq(near?24:12,t=>axis(d,r,t));
   const tube=rows=>sheet(rows.map(([d,r])=>ring(d,r)),true);
   B.add('metal',tube(profile),0x88969f);
   for(const [d,r] of [profile[0],profile.at(-1)]){
     const edge=ring(d,r),points=[];
     for(let n=1;n<edge.length;n++)points.push(axis(d,0,0),edge[d<0?n:n-1],edge[d<0?n-1:n]);
     B.add('metal',new T.BufferGeometry().setFromPoints(points),0x515c63);
   }
   if(near)for(const [d,r,b] of [[.037,.037,.009],[.21,.018,.007],[1.271,.012,.006]]){
     B.add('metal',tube([[d-b,.84*r],[d-b,r+.002],[d-b*.65,r+.003],[d+b*.65,r+.003],[d+b,r+.002],[d+b,.72*r]]),0x536168);
   }
 }
 if(s.recess&&near){
   // Spanwise end cap with a separate seam at the outboard rib.
   const section=s.sabre?(s.wings[0].slat?.956:.953):.936;
   for(const face of sides){
     const cap=t=>{const p=surfPt(def,section,t,face);p.x*=sd;p.y+=face*.002;return p};
     line(B,seq(36,t=>cap(.5-.498*Math.cos(t*Math.PI))),.004,0x6d7577);
     for(const d of [.083,.27,.466,.642,.789,.909]){
       const p=cap(d);p.x+=sd*.012;
       B.add('metal',new T.SphereGeometry(.006,7,4).translate(...p.toArray()),0x767e82);
     }
   }
 }
 if(s.recess){
   // Project the lamp and bezel onto the curved wing skin. Keep the
   // entire footprint behind the leading edge even in the last tip strip.
   const N=near?24:12,span=def.tipX-def.rootX;
   for(const face of sides){
     const rim=(radius,h)=>seq(N,i=>{
       const angle=tau*i,a=radius*Math.cos(angle),b=radius*Math.sin(angle);
       const u=1-(.089-.062*a*(1-.14*b))/span;
       const t=(s.sabre?.213:.247)+b*.124/tools.surfAt(def,u).c;
       const p=surfPt(def,u,t,face);
       p.x*=sd;p.y+=face*h;
       return p;
     });
     const frame=[rim(1,-.012),rim(1,.004),rim(.876,.008)];
     B.add('metal',sheet(frame,sd*face>0),0x69747a);
     const lens=[frame[2],rim(.71,.014),rim(.38,.019),rim(.001,.021)];
     const glass=sheet(lens,sd*face>0);
     const idx=Array.from(glass.index.array);
     for(let i=1,j=3*(N+1);i<N-1;i++)idx.push(j,...(sd*face>0?[j+i,j+i+1]:[j+i+1,j+i]));
     glass.setIndex(idx);glass.computeVertexNormals();
     B.add('light',glass,sd>0?0xe14f39:0x56d9ab);
   }
 }
 if(s.wings[0].slat&&near){
   const [lo,hi,t]=s.wings[0].slat;
   for(const face of [-1,1]){
     const slatPt=(a,b)=>{
       const p=surfPt(def,a,b,face);p.x*=sd;p.y+=face*.002;return p;
     };
     const track=[lo,.2972,.369,.657,.778,hi];
     for(const u of track)line(B,seq(12,v=>slatPt(u,.003+v*(t-.003))),.0045,0x535d62);
     for(const u of [.22,.413,.583,.75,.879]){
       const p=slatPt(u,.09);line(B,[p,slatPt(u,.117)],.006,0x777f85);
     }
   }
   for(const u of [.884,.938])line(B,seq(22,t=>top(u,.037+.94*t)),.005,0x424c52);
 }
 if(!near)return;
 const seam=(a,b,c,d,n=12)=>{
   const pts=seq(n,t=>top(a+(c-a)*t,b+(d-b)*t));
   B.add('dark',place(new T.TubeGeometry(new T.CatmullRomCurve3(pts),n,.0065,4,false)),0x474e55);
 };
 if(!s.facet){
   if(s.w4041){
     const point=(u,t)=>{const p=surfPt(def,u,t,-1);p.y-=.004;p.x*=sd;return p};
     const edges=[[.083,.205],[.287,.262],[.293,.56],[.182,.604],[.091,.581]];
     edges.forEach(([a,b],i)=>{
       const [c,d]=edges[(i+1)%edges.length];
       line(B,seq(15,t=>point(a+(c-a)*t,b+(d-b)*t)),.006,0x5c5238);
     });
     for(const u of [.312,.461,.716,.852])line(B,seq(13,t=>point(u,.15+.557*t)),.005,0x62553e);
     line(B,seq(26,t=>point(.306+.611*t,.17)),.006,0x696147);
     for(const u of [.194,.279,.511,.814]){
       line(B,seq(22,t=>top(u+.013*Math.sin(t*tau),.412+.032*Math.cos(t*tau))),.005,0x464c39);
     }
   }
   if(s.sabre||s.mig15){
     // Wheel well perimeter in local, swept airfoil coordinates.
     const bottom=(u,t)=>{const p=surfPt(def,u,t,-1);p.y-=.003;p.x*=sd;return p};
     const trace=(a,b,c,d,r=.006)=>{
       line(B,seq(14,t=>bottom(a+(c-a)*t,b+(d-b)*t)),r,0x535e64);
     };
     const bay=s.fresco?[[.057,.691],[.17,.612],[.38,.489],[.407,.517],[.388,.66],[.27,.792],[.063,.927]]:s.sabre
       ?[[.072,.686],[.166,.566],[.204,.563],[.234,.611],[.211,.739],[.174,.81],[.085,.902]]
       :[[.046,.496],[.243,.327],[.305,.352],[.321,.477],[.281,.613],[.223,.602],[.186,.538],[.052,.63]];
     if(s.recess){
       const edges=s.recess.map(([x,fore])=>[x,fore]);
       for(const [x,fore,aft] of s.recess.slice().reverse())edges.push([x,aft]);
       const at=([x,d])=>{
         const u=(x-def.rootX)/(def.tipX-def.rootX),r=tools.surfAt(def,u);
         return bottom(u,(r.le-tools.Ei(d))/r.c);
       };
       edges.forEach(([x,d],i)=>{
         const [X,D]=edges[(i+1)%edges.length];
         line(B,seq(9,t=>at([x+(X-x)*t,d+(D-d)*t])),.006,0x515959);
       });
     }else bay.forEach(([a,b],i)=>trace(a,b,...bay[(i+1)%bay.length],.009));
     trace(.132,.144,.93,.144);trace(.341,.661,.916,.661);trace(.44,.146,.44,.666);trace(.87,.146,.87,.669);
     for(const u of [.379,.518,.709,.825]){
       line(B,seq(24,t=>bottom(u+.017*Math.cos(t*tau),.528+.041*Math.sin(t*tau))),.006,0x616565);
     }
   }
   if(!s.wings[0].slat)seam(.042,.14,.965,.14,30);seam(.048,.63,.937,.63,24);
   for(const u of [.178,.463,.818,.934])seam(u,.145,u,.637);
   for(const u of [.26,.39,.56]){
     const pts=seq(16,t=>top(u+.017*Math.sin(t*tau),.351+.037*Math.cos(t*tau)));
     B.add('dark',place(new T.TubeGeometry(new T.CatmullRomCurve3(pts),16,.006,4,false)),0x485860);
   }
 }
 if(s.recess)return;
 const tip=top(.991,.19);
 B.add('light',place(new T.SphereGeometry(.038,10,6).scale(.74,.6,1.76).translate(tip.x,tip.y,tip.z)),sd>0?0xe14f39:0x56d9ab);
}
export function sculpt(s,B,{near,Ei,loft,tubeRows,Lb,zN,lathe,station,ring,disc,k}){
 const pair=(rows,twin=true,mat='paint',color,open=false)=>{
   for(const side of twin?sides:[1]){
     const frames=tubeRows(rows.map(([d,x,...a])=>[d/s.L,x*side,...a]));
     B.add(mat,loft(frames,Lb,zN,near?24:s.w4041&&!twin?18:10,near?Math.max(14,rows.length*3):6,{openTail:open,stationsOnly:!near&&s.w4041&&!twin}),color);
   }
 };
 const pod=(x,y,d,profile,mat='paint',color)=>B.add(mat,lathe(profile.map(([a,b])=>[a*k,b]),near?40:24).translate(x,y,Ei(d)),color);
 const box=(x,y,d,w,h,l,mat='paint',color,angle=0)=>B.add(mat,new T.BoxGeometry(w,h,l*k).rotateX(angle).translate(x,y,Ei(d)),color);
 const spine=rows=>pair(rows.map(([d,y,w,h])=>[d,0,y,w,h,.13,2.3]),false);
 const band=(x,y,d,r)=>{if(near)line(B,seq(40,t=>new V(x+r*Math.cos(t*tau),y+r*Math.sin(t*tau),Ei(d))),.009,0x3b4146)};
 if(s.id==='f104c'){
   spine([[4.41,.487,.22,.137],[5.235,.548,.305,.182],[6.5,.619,.244,.114],[8.966,.633,.215,.103],[11.637,.617,.181,.144],[13.292,.602,.104,.169]]);
   pair([[7.66,.612,-.04,.089,.037,.092],[8.713,.752,-.03,.313,.129,.169],[10.634,.693,-.048,.35,.128,.131],[11.664,.594,-.035,.16,.096,.115]]);
   pod(0,.174,13.709,[[0,.545],[.298,.511],[.783,.473],[.985,.443]],'metal',0x74787b);
   band(0,.174,14.021,.517);band(0,.174,14.438,.486);
   if(near)for(const sign of sides){
     for(let i=0;i<6;i++)box(sign*.709,.146,9.529+i*.078,.023,.123,.038,'dark',0x323b43,.21);
     for(let i=0;i<4;i++)box(sign*.998,.188,6.981+i*.116,.036,.122,.034,'dark',0x424e52);
   }
 }
 if(s.id==='f104c'&&near){
   // Sheet breaks follow the local taper, including the underslung ventral fillet.
   for(const d of [2.14,3.889,5.819,8.14,11.767,12.634,13.586]){
     const st=station(s.body,d/s.L);
     line(B,seq(48,t=>{const p=ring(st,t*tau);p.multiplyScalar(1.007);p.z=Ei(d);return p}),.006,0x687177);
   }
   for(const sign of sides){
     for(let i=0;i<3;i++)box(.649*sign,.102,6.61+i*.143,.027,.706,.029,'metal',0x515860);
     const q=(d,a)=>{const p=ring(station(s.body,d/s.L),a);p.x*=sign*1.01;p.z=Ei(d);return p};
     for(const d of [4.112,5.153,11.981]){
       const path=[[0,.03],[.085,.166],[.669,.166],[.764,.048],[.754,-.291],[.642,-.413],[.078,-.413],[0,-.306],[0,.03]];
       for(let i=0;i<path.length-1;i++){
         const [u,v]=path[i],[w,z]=path[i+1];
         line(B,seq(4,t=>q(d+u+(w-u)*t,v+(z-v)*t)),.007,0x555e67);
       }
     }
   }
 }
 if(s.w4041){
   const n=near?48:20,st=s.body[0];
   // The inner skin curves into paired inlet passages ahead of the cockpit.
   const loop=(z,w,h,y)=>seq(n,t=>new V(w*Math.cos(t*tau),y+h*Math.sin(t*tau),Ei(z)));
   const first=seq(n,t=>{const p=ring(st,t*tau);p.z=Ei(0);return p});
   const inboard=loop(.051,.283,.267,-.046);
   B.add('metal',sheet([first,loop(-.008,.302,.283,-.044),loop(.002,.291,.272,-.044),inboard],true),0x81867d);
   B.add('dark',sheet([inboard,loop(.304,.325,.299,-.067),loop(.623,.388,.312,-.077),loop(.864,.411,.338,-.091)],true),0x303637);
   B.add('dark',disc(.449,n).translate(0,-.091,Ei(.858)),0x10151a);
   for(const side of sides){
     const divider=(z,x,h)=>seq(near?12:5,t=>new V(side*(x+.042*z*Math.sin(t*Math.PI)),(2*t-1)*h-.065,Ei(z)));
     B.add('dark',sheet([divider(.239,0,.285),divider(.294,.047,.296),divider(.533,.174,.327),divider(.874,.247,.354)],side<0),0x1c2225);
   }
   if(s.id==='e2839late'){
     pair([[6.597,1.365,.389,.009,.012,.013],[6.701,1.365,.397,.051,.053,.053],
           [6.898,1.365,.393,.048,.05,.053],[7.123,1.365,.381,.031,.041,.043],[7.19,1.365,.38,.006,.007,.008]]);
     if(near)for(const side of sides){
       for(const d of [6.771,6.964,7.056])for(const y of [.329,.452])
         B.add('metal',new T.SphereGeometry(.009,6,4).translate(1.383*side,y,Ei(d)),0x535747);
     }
   }
   // Tall turtledeck aft of the framed hood, narrowing to a low ridge.
   pair([[2.289,0,.411,.268,.382,.24,2.26],[2.352,0,.434,.343,.516,.21,2.40],[2.485,0,.446,.341,.495,.23,2.38],
          [2.721,0,.478,.323,.414,.241,2.3],[3.14,0,.547,.288,.261,.221,2.24],
          [3.497,0,.518,.211,.181,.208,2.2],[3.984,0,.501,.145,.101,.186,2.12],[4.351,0,.484,.074,.049,.14,2.08]],false);
   pair([[2.143,.437,-.347,.068,.102,.146],[2.376,.565,-.375,.241,.175,.198],[2.742,.636,-.364,.371,.193,.203],
     [3.365,.678,-.365,.327,.158,.188],[4.101,.607,-.372,.254,.127,.148],[4.517,.486,-.351,.158,.094,.106],[4.944,.361,-.293,.072,.068,.051]]);
   pair([[6.108,.082,.344,.066,.117,.107],[6.455,.145,.363,.124,.102,.124],[6.961,.124,.373,.092,.069,.084],[7.37,.073,.364,.057,.034,.061]]);
   pair([[5.381,0,.433,.08,.053,.098],[5.783,0,.398,.124,.124,.119],[6.174,0,.373,.123,.184,.128],[6.957,0,.275,.094,.17,.104],[7.372,0,.173,.043,.066,.112]],false);
   pod(0,.027,7.363,[[0,.195],[.078,.182],[.118,.176],[.174,.165]],'metal',0x777268);
   band(0,.027,7.523,.171);
   if(near){
     const cell=(d,a)=>{
       const p=ring(station(s.body,d/s.L),a);
       p.x+=.004*Math.cos(a);p.y+=.004*Math.sin(a);p.z=Ei(d);return p;
     };
     for(const d of [.408,1.179,2.261,3.547,4.408,5.028,5.711,6.306,7.082])line(B,seq(48,t=>cell(d,t*tau)),.0046,0x41423c);
     for(const side of sides){
       const pt=(d,a)=>cell(d,side>0?a:Math.PI-a);
       const edge=(z,a,d,b)=>line(B,seq(19,t=>pt(z+t*(d-z),a+t*(b-a))),.005,0x353931);
       edge(.116,-.214,2.263,-.477);edge(2.263,.206,5.654,.128);edge(4.438,-.479,6.321,-.49);
       const hatch=v=>v.forEach(([d,a],i)=>edge(d,a,...v[(i+1)%v.length]));
       hatch([[.212,-1.55],[.291,-1.148],[.935,-1.251],[1.047,-1.55]]);
       hatch([[2.627,.655],[3.41,.711],[3.513,.328],[2.681,.277]]);
       hatch([[4.551,.064],[4.928,.063],[4.925,-.273],[4.552,-.259]]);
       for(const d of [1.84,3.729,5.314,6.044]){
         line(B,seq(22,t=>pt(d+.047*Math.cos(t*tau),-.09+.096*Math.sin(t*tau))),.006,0x393b30);
       }
       for(let i=0;i<3;i++)edge(3.621+.123*i,.391,3.641+.123*i,.464);
     }
   }
   return;
 }

 if(s.id==='he162a2'){
   // Rounded perimeter follows the flare of the detachable nose section.
   for(const side of sides){
     const x=side*.302;
     pod(x,-.192,.972,[[0,.012],[.094,.049],[.402,.076],[.771,.032],[.924,.01]]);
   }
   // Offset pod sections are independent of the fuselage and terminate
   // in a short exposed annular tailpipe. The lip and spinner are separate.
   const axial=1.023, inlet=2.845;
   const frames=tubeRows([
     [2.845,0,axial,.344,.333,.346,2],[2.939,0,1.052,.377,.374,.379,2],
     [3.287,0,1.069,.421,.421,.423,2],[3.676,0,1.081,.432,.432,.439,2],
     [4.34,0,1.052,.408,.403,.42,2],[4.969,0,1.002,.373,.368,.387,2],
     [5.527,0,.978,.357,.327,.358,2],[5.856,0,.971,.322,.298,.321,2],
     [6.044,0,.97,.283,.25,.271,2]
   ].map(([d,...r])=>[d/s.L,...r]));
   B.add('paint',loft(frames,Lb,zN,near?48:20,near?42:16,{openNose:true,openTail:true}));
   // Use the exact leading station for the lip, including unequal radii.
   const count=near?48:20;
   const rim0=seq(count,t=>{
     const v=ring(frames[0],tau*t);v.z=Ei(inlet);return v;
   });
   const lip=(d,r)=>seq(count,t=>new V(r*Math.cos(tau*t),axial+r*Math.sin(tau*t),Ei(inlet+d)));
   B.add('metal',sheet([rim0,lip(-.017,.323),lip(-.018,.309),lip(-.005,.292),lip(.043,.28)],true),0x7c817e);
   B.add('dark',sheet([lip(.043,.28),lip(.297,.272),lip(.59,.264)],true),0x282e31);
   B.add('dark',disc(.281,32).translate(0,axial,Ei(3.345)),0x101519);
   pod(0,axial,2.996,[[0,.011],[.064,.065],[.243,.092],[.361,.103]],'metal',0x707273);
   if(near)for(let i=0;i<28;i++){
     const pt=(r,f,d)=>new V(r*Math.cos((i+f)*tau/28),axial+r*Math.sin((i+f)*tau/28),Ei(d));
     B.add('metal',sheet([[pt(.091,0,3.283),pt(.091,.7,3.336)],[pt(.274,.69,3.264),pt(.274,1.42,3.324)]]),0x464e50);
   }
   pod(0,.97,5.884,[[0,.288],[.133,.284],[.185,.241],[.388,.222],[.41,.219],[.418,.197],[.113,.19]],'metal',0x525652);
   B.add('dark',disc(.206,24).rotateY(Math.PI).translate(0,.97,Ei(6.012)),0x10151a);
   pod(0,.97,6.012,[[0,.112],[.239,.091],[.276,.064]],'metal',0x696e69);
   B.add('dark',disc(.064,18).rotateY(Math.PI).translate(0,.97,Ei(6.288)),0x363832);
   // Bridge the dorsal engine saddle over the shoulder and into the tail boom.
   spine([[2.408,.491,.283,.163],[2.719,.544,.33,.107],[2.95,.573,.302,.12],
     [3.53,.56,.327,.185],[4.69,.548,.293,.196],[5.56,.479,.283,.228],[6.074,.407,.261,.232],
     [6.639,.35,.228,.186],[6.818,.329,.166,.084],[7.169,.271,.073,.038]]);
   pair([[3.424,.364,.439,.07,.136,.104],[3.573,.446,.499,.191,.137,.152],[3.856,.493,.48,.219,.173,.154],
         [4.162,.511,.48,.179,.141,.153],[4.534,.461,.51,.112,.11,.109],[5.671,.345,.386,.048,.065,.103]]);
   pair([[8.025,1.532,.607,.015,.011,.012],[8.152,1.545,.608,.077,.079,.066],
         [8.652,1.551,.61,.064,.055,.049],[8.956,1.552,.611,.012,.016,.014]]);
   pair([[.98,.299,-.253,.024,.033,.025],[1.19,.325,-.25,.083,.066,.064],[1.47,.366,-.248,.089,.083,.068],[1.653,.376,-.218,.043,.048,.041]]);
   if(near){
     const shell=(d,a)=>{
       const p=ring(station(frames,d/s.L),a);
       p.x+=.003*Math.cos(a);p.y+=.003*Math.sin(a);p.z=Ei(d);return p;
     };
     for(const d of [3.036,3.627,4.244,4.776,5.487,5.879])line(B,seq(48,t=>shell(d,t*tau)),.0056,0x333a37);
     for(const sd of sides){
       const pt=(d,a)=>shell(d,sd===1?a:Math.PI-a);
       line(B,seq(32,t=>pt(3.044+2.731*t,.32)),.005,0x454937);
       for(const d of [3.24,4.501,5.611]){
         line(B,seq(24,t=>pt(d+.063*Math.cos(t*tau),-.061+.162*Math.sin(t*tau))),.006,0x373d35);
       }
       for(const d of [3.164,3.558,4.339,4.717,5.62]){
         const p=pt(d,.312);
         B.add('metal',new T.BoxGeometry(.017,.061,.038).translate(p.x,p.y,p.z),0x858579);
       }
       for(const a of [.059,.258])line(B,seq(17,t=>pt(5.511+t*.097,a)),.009,0x2a302f);
     }
     band(0,.97,6.197,.233);
     for(const sd of sides){
       const stations=[[1.02,.298,.296],[1.536,.384,.315],[2.147,.381,.371],[2.411,.303,.407]];
       line(B,stations.map(([d,x,y])=>new V(sd*x,y,Ei(d))),.013,0x313931);
     }
     const body=(d,a)=>{
       const p=ring(station(s.body,d/s.L),a);p.z=Ei(d);p.x*=1.012;p.y+=.005*Math.sin(a);return p;
     };
     for(const d of [2.261,3.114,3.74,5.406,6.084,7.244,8.042])line(B,seq(48,t=>body(d,t*tau)),.005,0x41453f);
     for(const sd of sides){
       const pt=(d,a)=>body(d,sd>0?a:Math.PI-a);
       const seal=(z,a,d,b)=>line(B,seq(19,t=>pt(z+(d-z)*t,a+(b-a)*t)),.0058,0x373f3a);
       seal(.959,-.413,2.612,-.35);seal(2.611,-.35,2.31,.692);
       seal(3.912,-.126,5.303,-.105);seal(5.303,-.105,5.301,-1.36);seal(5.301,-1.36,4.275,-1.41);
       seal(4.275,-1.41,3.912,-.664);seal(3.912,-.664,3.912,-.126);
       seal(5.4,-.139,8.021,-.19);
       for(const d of [.838,2.032,5.681,7.417])line(B,seq(20,t=>pt(d+.047*Math.cos(t*tau),-.264+.122*Math.sin(t*tau))),.006,0x434941);
     }
   }
 }

 if(s.id==='me262a'){
   spine([[4.848,.508,.307,.257],[5.485,.567,.394,.177],[6.614,.44,.248,.159],[7.56,.334,.134,.061]]);
   pair([[2.858,.596,-.331,.102,.098,.162],[3.744,.618,-.313,.614,.235,.246],[5.542,.621,-.314,.435,.221,.215],[6.32,.392,-.272,.173,.118,.145]]);
   for(const sign of sides){
     const x=sign*2.248,y=-.827;
     const cowl=[[0,.345],[.131,.396],[.463,.464],[1.282,.486],[2.466,.469],[3.29,.433],[3.673,.367],[3.848,.262]];
     pod(x,y,2.161,cowl);
     if(near){
       // Inspection covers follow the changing radius of the nacelle.
       const onCowl=(d,a,dr=.003)=>{
         const i=cowl.findIndex(([z])=>z>=d);
         const [p,r]=cowl[i-1],[q,t]=cowl[i];
         const radius=r+(t-r)*(d-p)/(q-p)+dr;
         return new V(x+sign*radius*Math.cos(a),y+radius*Math.sin(a),Ei(2.161+d));
       };
       const seam=(p,a,q,b)=>line(B,seq(18,f=>onCowl(p+f*(q-p),a+f*(b-a))),.005,0x343932);
       for(const angle of [-.867,.421,Math.PI+.641])seam(.459,angle,3.211,angle);
       for(const [start,end] of [[.858,1.354],[1.412,2.212],[2.271,2.919]]){
         for(const u of [start,end])seam(u,-.824,u,.363);
         for(const a of [-.824,.363])seam(start,a,end,a);
         for(const u of [start+.057,end-.057]){
           const p=onCowl(u,.292,.007);
           B.add('metal',new T.SphereGeometry(.017,7,5).translate(p.x,p.y,p.z),0x70736d);
         }
       }
       for(let i=0;i<4;i++){
         const u=.533+i*.065;
         line(B,seq(9,t=>onCowl(u,-.452+.397*t,.004)),.014,0x262d28);
         line(B,seq(9,t=>onCowl(u-.018,-.452+.397*t,.009)),.009,0x767863);
       }
     }
     pod(x,y,2.161,[[.352,.298],[.05,.302],[-.017,.322],[.005,.346],[.147,.409]],'metal',0x838787);
     B.add('dark',disc(.315,32).translate(x,y,Ei(2.481)),0x181f22);
     pod(x,y,2.223,[[.001,.021],[.062,.076],[.184,.125],[.332,.149]],'metal',0x959389);
     pod(x,y,5.372,[[0,.451],[.41,.384],[.661,.266],[.692,.224],[.43,.216]],'metal',0x535857);
     B.add('dark',disc(.284,24).rotateY(Math.PI).translate(x,y,Ei(5.887)),0x181f22);
     pod(x,y,5.864,[[0,.151],[.208,.135],[.363,.072],[.447,.005]],'metal',0x7d7c71);
     for(const [d,r] of [[2.615,.47],[2.982,.486],[5.31,.448],[5.79,.379]])band(x,y,d,r);
   }
   pair([[3.13,2.248,-.393,.116,.071,.128],[3.526,2.248,-.322,.312,.17,.217],[3.963,2.248,-.342,.389,.231,.203],[4.723,2.248,-.347,.367,.179,.223],[5.363,2.248,-.351,.282,.164,.24],[5.667,2.248,-.408,.097,.061,.106]]);
   if(near){
     for(const d of [.931,1.493,2.391,2.94,5.933,6.77,7.513,8.274]){
       const st=station(s.body,d/s.L);
       line(B,seq(48,t=>{const p=ring(st,t*tau);p.x*=1.009;p.y*=1.009;p.z=Ei(d);return p}),.006,0x373e3a);
     }
     for(const sign of sides){

       for(const d of [2.614,3.024,3.186,4.921,5.217]){
         const a=station(s.body,d/s.L),pt=ring(a,.07);
         B.add('metal',new T.CircleGeometry(.042,12).rotateY(sign*Math.PI/2).translate((pt.x+.007)*sign,pt.y,Ei(d)),0x474e43);
       }
     }
   }
   if(near)line(B,[new V(0,1.027,Ei(4.873)),new V(0,1.872,Ei(9.945))],.005,0x151d24);
 }
 if(s.mig15||s.sabre){
   const sabre=s.sabre, st=s.body[0], n=near?48:24;
   // Stations around each rolled mouth. The lower portion of the Sabre
   // recedes independently of the extended eyebrow above the opening.
   const loop=(r,d)=>seq(n,t=>{
     const a=t*tau, p=ring(st,a), u=Math.sin(a);
     p.x*=r;p.y=st.y+(p.y-st.y)*r;
     p.z=Ei(st.f*s.L+d-(sabre&&!s.dog?.043*Math.max(0,u)*Math.sin(Math.min(1,(1-r)*8)*Math.PI/2):0));
     return p;
   });
   const contour=[loop(1,0),loop(.979,-.021),loop(.931,-.024),loop(.884,.012),loop(.846,.108)];
   B.add('metal',sheet(contour,true),sabre?0xc2c9c9:0xb9bdb8);
   B.add('dark',sheet([contour[4],loop(.813,.235),loop(.728,.511),loop(.663,.905)],true),0x333d43);
   B.add('dark',disc(.378,n).translate(0,st.y,Ei(st.f*s.L+.892)),0x0a1015);
   if(s.dog){
     // Ogival radome and rising shoulders over the recessed chin duct.
     pod(0,.224,0,[[0,.004],[.023,.074],[.068,.133],[.174,.211],[.326,.283],[.527,.347],[.761,.401],[.899,.421]],'dark',0x222a30);
     B.add("dark",disc(.004,16).translate(0,.224,Ei(0)),0x222a30);
     band(0,.224,.896,.42);
     pair([[.888,0,.224,.418,.42,.416,2],[.96,0,.225,.443,.433,.389,2],
          [1.241,0,.218,.516,.46,.329,2.03],[1.671,0,.186,.582,.519,.294,2.04],
          [2.062,0,.152,.616,.566,.239,2.103],[2.556,0,.097,.631,.572,.18,2.11]],false);
     spine([[4.65,.823,.249,.185],[4.973,.85,.22,.126],[5.408,.836,.171,.071],[5.837,.835,.044,.018]]);
     pair([[3.412,.409,-.519,.022,.053,.08],[3.863,.528,-.531,.303,.147,.212],
       [4.621,.637,-.547,.407,.216,.244],[5.568,.645,-.544,.448,.17,.211],
       [6.246,.568,-.548,.357,.149,.184],[6.92,.427,-.529,.183,.072,.092]]);
     pair([[7.94,0,.801,.08,.041,.118],[8.896,0,.798,.13,.107,.18],[9.611,0,.79,.161,.179,.208],
       [10.292,0,.749,.137,.229,.218],[11.409,0,.695,.099,.124,.091],[12.216,0,.626,.013,.017,.021]],false);
     pair([[9.408,0,.561,.047,.061,.073],[10.454,0,.578,.222,.157,.151],[11.29,0,.644,.153,.108,.058],[11.765,0,.64,.127,.083,.05],[12.075,0,.616,.086,.066,.034],[12.294,0,.601,.017,.016,.017]],false);
     for(const sd of sides){
       pod(sd*.514,.391,8.043,[[0,.006],[.196,.055],[.688,.062],[.714,.057]]);
       if(near)B.add('dark',disc(.047,16).rotateY(Math.PI).translate(sd*.514,.391,Ei(8.758)),0x293035);
     }
   }else if(sabre){
     // The shallow ranging fairing is integral with the lip. Its front
     // lens lies in a sloping elliptical seat rather than an exposed sphere.
     const brow=(d,w,h,y)=>seq(n,t=>new V(w*Math.cos(t*tau),y+h*Math.sin(t*tau),Ei(d+.033-.034*Math.sin(t*tau))));
     const lip=brow(-.103,.112,.067,.346);
     const seat=brow(-.099,.092,.052,.346);
     B.add('metal',sheet([seat,lip,brow(-.044,.149,.099,.354),brow(.031,.183,.103,.374),
       brow(.213,.195,.114,.421),brow(.549,.178,.117,.497),brow(.886,.115,.092,.537)]),0xa4aeb2);
     B.add('dark',sheet([seat,brow(-.102,.062,.038,.346),brow(-.106,.001,.001,.346)],true),0x33393d);
     if(near)line(B,lip,.006,0x7c8384);
     if(s.photoBay) cameraBay(B,near,Ei,pair);
     spine([[3.452,.789,.231,.182],[3.712,.805,.271,.188],[4.133,.817,.235,.104],[4.591,.824,.176,.062],[5.149,.818,.057,.037]]);
     if(!s.recess)pair([[2.761,.348,-.511,.049,.073,.124],[3.243,.499,-.538,.336,.202,.231],[4.647,.632,-.548,.464,.19,.228],[5.894,.484,-.536,.446,.172,.144],[6.695,.349,-.498,.152,.066,.063]]);
     pair([[7.093,0,.779,.076,.058,.115],[7.691,0,.789,.124,.1,.146],[8.085,0,.789,.155,.151,.168],
       [8.324,0,.796,.163,.197,.203],[8.494,0,.814,.159,.254,.226],
       [8.651,0,.827,.149,.298,.235],[8.953,0,.8,.139,.276,.203],
       [9.332,0,.758,.12,.199,.165],[9.823,0,.715,.095,.144,.149],[10.24,0,.674,.067,.109,.128]],false);
     pair([[9.303,0,.556,.071,.034,.059],[9.693,0,.594,.203,.104,.149],[10.56,0,.619,.161,.102,.046],[10.957,0,.615,.125,.084,.046],[11.218,0,.611,.061,.043,.031],[11.321,0,.61,.009,.008,.009]],false);
     if(near){

       for(const side of sides){
         // Small corner fairings bridging the swept root and the fuselage.
         if(!s.recess)pod(side*.568,-.601,3.079,[[0,.012],[.176,.086],[.924,.123],[2.164,.079],[2.736,.023]]);
       }
     }
   }else{
     // Recessed waist blending into a flared upper and lower tunnel.
     const divider=(x,d,flare,side)=>seq(near?30:12,t=>{
       const f=2*t-1,b=Math.abs(f),root=Math.pow(b,2.55);
       return new V(side*(x+flare*root),-.013+f*.413,Ei(d-.126*root));
     });
     for(const sd of sides){
       const ribs=[[0,.24,0],[.024,.247,.024],[.046,.276,.057],[.065,.343,.123],
                   [.081,.522,.188],[.102,.718,.212],[.134,.92,.226]].map(a=>divider(...a,sd));
       B.add('metal',sheet(ribs.slice(0,4),sd<0),0x81898a);
       B.add('dark',sheet(ribs.slice(3),sd<0),0x3b444b);
       if(near){
         line(B,ribs[3],.004,0x50585c);
       }
     }
     pair([[-.013,0,.422,.078,.032,.055],[.047,0,.432,.093,.045,.073],
           [.167,0,.451,.092,.054,.07],[.34,0,.47,.041,.027,.038]],false);
     pod(0,.422,-.019,[[0,.036],[.007,.047],[.073,.052]],'metal',0x72797d);
     B.add('dark',disc(.036,near?24:12).translate(0,.422,Ei(-.020)),0x21292e);
     if(near){
       band(0,.422,-.015,.038);
       for(const side of sides)for(let i=0;i<12;i++){
         const a=-1.511+.057*i;
         B.add('metal',new T.SphereGeometry(.009,6,4).translate(side*.428*Math.cos(a),-.006+.448*Math.sin(a),Ei(-.015)),0x626766);
       }
     }
     if(s.fresco||s.trainer){
       // Starboard blade. A broad foot sits on the rounded shoulder,
       // then the section sweeps aft and tapers to a closed end.
       const [d,x,y,h,rake]=s.trainer?[3.345,-.393,.584,.344,.341]:[2.866,-.343,.563,.417,.36];
       const rings=[[0,.033,.091],[.109,.023,.064],[.91,.011,.037],[1,.009,.029],[1.012,.001,.002]].map(([t,w,l])=>
         seq(near?12:6,f=>new V(x-.014*t+w*Math.cos(f*tau),y+h*t,Ei(d+rake*t+l*Math.sin(f*tau)))));
       B.add('metal',sheet(rings,true),0x687378);
       B.add('metal',new T.SphereGeometry(1,near?20:10,near?10:6).scale(.061,.039,.149).translate(x,y,Ei(d)),0x8f999c);
       if(near)line(B,rings[1],.006,0x404b50);
     }
     if(s.fresco){
       spine([[2.868,.669,.243,.186],[3.232,.688,.226,.125],[3.591,.696,.177,.093],[4.394,.693,.122,.049],[5.12,.69,.036,.022]]);
       pair([[1.787,.553,.061,.025,.059,.03],[2.131,.638,.073,.161,.139,.103],
        [2.912,.691,.06,.328,.202,.192],[3.624,.721,.066,.276,.161,.174],
        [4.971,.699,.069,.188,.089,.112],[5.363,.615,.061,.072,.034,.037]]);
       pair([[5.704,0,.641,.042,.033,.108],[6.392,0,.631,.152,.118,.165],
         [7.249,0,.652,.173,.198,.182],[8.387,0,.767,.162,.164,.088],[8.803,0,.758,.128,.119,.061],[9.121,0,.733,.112,.113,.055],[9.638,0,.738,.065,.061,.068],[9.812,0,.798,.012,.016,.015]],false);
       pair([[8.713,0,1.56,.025,.028,.032],[9.281,0,1.563,.148,.089,.101],
         [10.411,0,1.561,.096,.069,.077],[11.076,0,1.558,.012,.014,.015]],false);
       pair([[6.358,0,-.473,.061,.066,.068],[7.083,0,-.442,.093,.099,.082],
          [8.321,0,-.365,.067,.085,.069],[8.844,0,-.333,.016,.035,.042]],false);
       if(near){
         for(const sd of sides)pod(sd*.316,-.532,.478,[[0,.022],[.217,.076],[.711,.108],[1.114,.069],[1.591,.009]]);
       }
     }else{
     if(s.trainer){
       spine([[3.35,.708,.321,.211],[3.716,.733,.301,.174],[4.079,.726,.254,.112],[4.563,.703,.155,.079],[5.29,.689,.055,.029]]);
       for(const sd of sides){
         // Rear slide rail and teardrop termination.
         pod(sd*.309,.645,3.514,[[0,.027],[.126,.042],[.447,.035],[.673,.008]],'metal',0x8b9395);
       }
     }else spine([[2.872,.665,.213,.167],[3.012,.686,.24,.164],[3.347,.706,.21,.119],[3.919,.699,.132,.066],[4.49,.695,.038,.029]]);
     if(!s.recess)pair([[2.217,.607,.046,.038,.041,.051],[2.534,.683,.041,.217,.153,.124],[3.089,.727,.027,.319,.201,.183],[4.264,.751,.039,.273,.134,.159],[4.917,.71,.036,.206,.093,.126],[5.629,.571,.038,.112,.052,.083]]);
     pair([[5.331,0,.651,.038,.027,.142],[6.224,0,.644,.157,.136,.169],[6.954,0,.691,.171,.229,.197],[7.691,0,.681,.145,.161,.091],[7.995,0,.674,.124,.118,.082],[8.226,0,.663,.086,.089,.052],[8.547,0,.635,.039,.046,.034],[8.62,0,.636,.009,.012,.01]],false);
     pair([[7.947,0,1.617,.01,.008,.012],[8.018,0,1.62,.063,.043,.056],
       [8.135,0,1.621,.114,.085,.098],[8.343,0,1.622,.164,.119,.136],
       [8.536,0,1.624,.178,.123,.144],[8.829,0,1.625,.152,.107,.121],
       [9.116,0,1.624,.113,.088,.093],[9.579,0,1.62,.073,.06,.066],
       [9.907,0,1.618,.047,.043,.047],[10.091,0,1.615,.024,.022,.023],[10.126,0,1.615,.004,.004,.004]],false);

     if(near&&!s.trainer)for(const sd of sides)pod(sd*.315,-.538,.486,[[0,.018],[.194,.074],[.625,.104],[1.275,.071],[1.681,.016]]);
     }
   }
 }

 if(s.id==='a10'){
   // Reinforced glazing sills, faired into the forward shoulders.
   pair([[1.911,.341,.419,.031,.051,.061],[2.829,.429,.687,.137,.107,.167],[3.77,.472,.679,.118,.103,.196],[4.286,.371,.741,.177,.137,.211],[4.881,.218,.807,.074,.087,.126]]);
   // Under-nose blister with a recessed aperture. The lip is the forward datum.
   pair([[.06,-.095,-.392,.16,.15,.16],[.27,-.087,-.388,.243,.22,.19],[.65,-.042,-.392,.349,.252,.255],[1.67,0,-.493,.401,.212,.246],[2.34,0,-.561,.302,.129,.144]],false);
   pod(-.095,-.392,0,[[.142,.183],[.033,.171],[0,.155],[.006,.125],[.049,.124]],'metal',0x636669);
   B.add('dark',disc(.13,24).translate(-.095,-.392,Ei(.04)),0x17191c);
   if(near)band(-.095,-.392,.026,.168);
   spine([[4.28,.84,.36,.134],[5.06,.888,.42,.144],[6.73,.75,.31,.094],[8.48,.63,.2,.045]]);
   // Thin swept pylons with flared feet at both the pod and the fuselage.
   pair([[10.094,.512,.307,.081,.082,.084],[10.461,.774,.475,.409,.136,.141],[10.891,.882,.52,.511,.154,.173],[11.744,.918,.55,.543,.144,.177],[12.357,.839,.492,.452,.097,.126],[12.854,.616,.391,.297,.057,.078],[13.17,.46,.327,.136,.029,.051]]);
   pair([[10.309,.493,.386,.088,.163,.128],[10.822,.621,.399,.215,.219,.194],[11.793,.622,.396,.192,.239,.188],[12.649,.529,.357,.171,.181,.154],[13.26,.442,.295,.044,.061,.096]]);
   for(const sign of sides){
     const x=sign*1.655,y=1.082,z=Ei(9.46);
     pod(x,y,9.46,[[0,.732],[.154,.808],[.643,.857],[1.459,.833],[2.164,.771],[2.425,.735],[2.463,.628],[2.752,.59],[2.946,.561]]);
     const rim=(d,r)=>seq(near?40:24,t=>new V(x+r*Math.cos(t*tau),y+r*Math.sin(t*tau),z-d));
     B.add('metal',sheet([rim(.162,.811),rim(.061,.785),rim(-.009,.753),rim(-.023,.718),rim(.013,.682),rim(.103,.669)],true),0x8a939a);
     B.add('dark',sheet([rim(.103,.669),rim(.231,.654),rim(.51,.648)],true),0x323a41);
     B.add('dark',disc(.654,near?40:24).translate(x,y,z-.466),0x12161b);
     pod(x,y,9.46,[[.129,.004],[.176,.08],[.213,.118],[.294,.152],[.429,.166],[.479,.165]],'metal',0x747d81);
     const count=near?28:14;
     for(let i=0;i<count;i++){
       const blade=(r,a,d)=>new V(x+r*Math.cos(a),y+r*Math.sin(a),z-d);
       const edge=(u)=>seq(near?5:2,t=>blade(.143+.515*t,(i+.82*u)*tau/count+.24*t*t,.282+.067*t+u*.088));
       B.add('metal',sheet([edge(0),edge(1)],true),i%2?0x565e63:0x414950);
       if(near)line(B,edge(0),.005,0x929a9d);
     }
     if(near){
       for(const a of [-.58,.179,.937,2.25,3.31,4.473]){
         const shell=(d,r)=>new V(x+sign*Math.cos(a)*r,y+Math.sin(a)*r,z-d);
         line(B,[shell(.644,.862),shell(1.459,.837),shell(2.164,.776)],.006,0x40464b);
       }
       for(const d of [.716,1.392,1.615,2.067]){
         const r=d<1.46?.857-.024*(d-.643)/.816:.833-.062*(d-1.459)/.705;
         for(const a of [-.424,.039,.847])B.add('metal',new T.BoxGeometry(.016,.048,.069).rotateZ(sign*a).translate(x+sign*r*Math.cos(a),y+r*Math.sin(a),z-d),0x515a60);
       }
     }
     pod(x,y,9.46,[[2.396,.741],[2.462,.725],[2.557,.619]],'metal',0x585f63);
     // Offset transition returns the outer exhaust to the existing effect socket.
     pairAft(sign);
     function pairAft(side){
       const frames=tubeRows([[12.38,1.655,1.082,.564],[12.86,1.601,1.041,.461],[13.29,1.45,.92,.375]].map(([d,a,b,r])=>[d/s.L,a*side,b,r,r,r,2]));
       B.add('metal',loft(frames,Lb,zN,near?32:14,near?11:4,{openTail:true,openNose:true}),0x515354);
     }
     pod(sign*1.45,.92,13.268,[[0,.38],[.043,.375],[.067,.333],[-.117,.324]],'metal',0x646768);
     B.add('dark',disc(.359,24).rotateY(Math.PI).translate(sign*1.45,.92,Ei(13.154)),0x171a1d);
     for(const [d,r] of [[.53,.856],[1.559,.843],[2.13,.779]])band(x,y,9.46+d,r);
   }
   pair([[5.75,2.4,-.667,.112,.13,.131],[6.45,2.4,-.701,.353,.265,.359],[7.77,2.4,-.742,.453,.346,.466],[8.977,2.4,-.67,.382,.314,.357],[9.793,2.4,-.56,.106,.113,.145]]);
 }

 if(s.id==='mig29'){
   spine([[5.5,.59,.29,.105],[6.3,.61,.46,.19],[7.4,.53,.54,.19],[10,.415,.4,.16],[12.2,.395,.24,.083],[13.1,.38,.05,.02]]);
   pair([[5.02,.49,.13,.055,.055,.086],[6.2,.77,.045,.34,.167,.26],[7.9,1.04,-.095,.566,.281,.34],[9.5,1.12,-.11,.645,.36,.32],[12.4,1.03,-.025,.585,.46,.34],[14.7,.96,-.041,.54,.42,.37],[16.3,.93,-.155,.46,.426,.4]],true,'paint',undefined,true);
   pair([[11.41,1.25,.32,.075,.07,.15],[12.86,1.25,.297,.214,.22,.18],[14.88,1.25,.243,.165,.195,.225],[15.86,1.24,.124,.068,.077,.096]]);
   if(near)for(const sd of sides)for(let i=0;i<5;i++){
     box(sd*1.065,.204+i*.003,6.84+i*.203,.412,.022,.085,'dark',0x303b40,-.23);
     box(sd*1.065,.217+i*.003,6.8+i*.203,.412,.014,.038,'metal',0x919fa3,-.23);
   }
 }
 if(s.id==='mig21'){
   spine([[4.52,.68,.24,.14],[5.48,.78,.34,.235],[6.42,.815,.37,.223],[8.6,.762,.32,.183],[10.5,.703,.236,.14],[11.64,.58,.12,.095]]);
   pair([[6,.52,-.1,.09,.18,.25],[7.6,.56,-.11,.23,.35,.416],[8.28,.58,-.13,.22,.311,.384],[9.88,.55,-.11,.11,.162,.232]]);
   pod(0,0,0,[[.33,.387],[0,.397],[-.027,.433],[0,.444],[.12,.454]],'metal',0x828b8a);
   pod(0,0,13.52,[[0,.591],[.11,.594],[.94,.568],[1.08,.533]],'metal',0x676e71);
 }
 if(s.id==='su25'){
   spine([[4.95,.67,.33,.177],[5.68,.73,.45,.247],[7.62,.64,.467,.206],[9.12,.67,.26,.081]]);
   pair([[5.12,.53,.189,.104,.161,.16],[6.55,.79,.218,.497,.297,.361],[8.81,.823,.19,.467,.27,.34],[10.77,.686,.07,.36,.283,.36],[13.21,.591,.04,.166,.182,.16]]);
   for(const sd of sides)pod(sd*6.98,.06,10.5,[[0,.202],[.1,.204],[.16,.192],[.66,.142],[.89,.05]],'metal',0x58564c);
 }
 if(s.id==='av8b'){
   spine([[4.22,.591,.31,.28],[5.3,.615,.413,.303],[7.83,.526,.334,.226],[10.8,.27,.104,.205]]);
   pair([[5.77,.823,-.245,.17,.303,.273],[6.15,1.03,-.323,.387,.371,.352],[6.35,1.17,-.357,.301,.302,.28]],true,'paint',undefined,true);
   pair([[7.72,.653,-.259,.25,.341,.247],[8.41,.96,-.315,.468,.438,.407],[8.72,1.12,-.354,.322,.35,.313]],true,'metal',0x726962,true);
   if(near)for(const side of sides)for(let i=-3;i<=3;i++){
     const a=i*.396;
     B.add('dark',new T.BoxGeometry(.036,.139,.245).rotateZ(side*a).translate(side*(.849+.331*Math.cos(a)),.023+.507*Math.sin(a),Ei(5.02)),0x3e464c);
   }
 }
 if(s.id==='tornado'){
   spine([[6.3,.73,.415,.184],[7.22,.642,.49,.344],[9,.655,.42,.235],[11.91,.615,.19,.4]]);
   pair([[9.83,.97,.199,.21,.146,.26],[11,.875,.092,.489,.451,.445],[13.94,.645,-.025,.599,.586,.637],[15.72,.602,-.131,.555,.556,.574],[16.32,.6,-.15,.495,.5,.5]],true,'paint',undefined,true);
   pair([[6.61,1.33,.251,.12,.047,.14],[8.29,1.54,.214,.648,.174,.236],[9.53,1.671,.218,.54,.11,.16],[11.64,1.33,.139,.27,.079,.111]]);
   pod(0,3.773,14.17,[[0,.016],[.35,.102],[1.844,.098],[2.15,.045],[2.18,.003]]);
   for(const sd of sides)pod(.6*sd,-.15,15.43,[[0,.563],[.45,.553],[.665,.516]],'metal',0x56585b);
 }
 if(s.id==='f5e'){
   spine([[4.68,.573,.22,.114],[5.54,.604,.323,.211],[7.62,.539,.23,.11],[9.45,.438,.16,.13],[10.68,.351,.067,.23]]);
   pair([[4.73,.493,-.02,.031,.051,.091],[5.86,.65,-.08,.231,.087,.128],[6.88,.731,-.113,.324,.189,.24],[8.113,.696,-.08,.301,.302,.359],[9.167,.535,-.015,.334,.28,.3]]);
   pair([[12,.348,.019,.388,.37,.394],[13.51,.331,-.013,.331,.347,.359],[14.23,.32,-.04,.294,.295,.3]],true,'metal',0x6d7479,true);
 }
 if(s.id==='viggen'){
   spine([[5.19,.71,.283,.102],[6.21,.77,.449,.273],[7.78,.748,.36,.144],[10.205,.66,.272,.17],[12.64,.607,.118,.159]]);
   pair([[6.07,.763,.043,.397,.503,.501],[7.78,.764,-.026,.469,.559,.523],[9.66,.719,-.04,.339,.408,.492],[11.64,.764,-.093,.142,.225,.286]]);
   pod(0,-.05,15.28,[[.21,.8],[.48,.786],[.616,.697],[.74,.664]],'metal',0x4d4f52);
   if(near)for(let j=0;j<3;j++)line(B,seq(10,t=>new V(.779*Math.cos(j*tau/3+t*1.97),-.05+.779*Math.sin(j*tau/3+t*1.97),Ei(15.816))),.026,0x33373c);
 }
 if(s.id==='kf21'){
   pair([[3.73,.596,.001,.056,.11,.132],[5.316,1.068,.023,.592,.216,.215],[7.201,1.281,.042,.664,.29,.46],[8.576,1.341,.037,.623,.307,.436],[11.22,1.221,.033,.527,.268,.375]]);
   pair([[9.38,.712,.035,.616,.518,.471],[12.19,.675,.053,.62,.523,.536],[14.48,.634,.008,.589,.557,.589],[16.36,.62,-.05,.503,.49,.49]],true,'paint',undefined,true);
   pair([[11.61,.944,.327,.091,.079,.164],[12.9,1.016,.411,.251,.181,.175],[14.82,1.053,.237,.255,.194,.184],[16.11,1.093,.03,.095,.094,.145]]);
   spine([[5.69,.538,.37,.179],[6.762,.558,.56,.212],[9.66,.479,.467,.147],[12.144,.378,.293,.115]]);
 }
 if(s.id==='f117'){
   for(const side of sides){
     const v=(x,y,d)=>new V(side*x,y,Ei(d));
     const a=v(1.003,.69,4.885),b=v(1.756,.758,6.312),c=v(2.146,.101,6.282),d=v(1.37,.086,4.866);
     const point=(u,t)=>a.clone().lerp(b,u).lerp(d.clone().lerp(c,u),t);
     const skin=(q,r,t,u,color)=>{for(const rev of [true,false])B.add('dark',sheet([[q,r],[t,u]],rev),color)};
     const j=v(.659,.783,10.543),l=v(2.85,.081,10.541);
     // Continuous canopy apron. Match the glass at each change in slope;
     // the two sides meet the same intake corners instead of overlapping caps.
     const sill=u=>v(.735*(.22+.56*Math.min(1,6*u,6*(1-u))+.22*Math.min(1,3*u,3*(1-u))),.575+.095*u+.384*Math.min(1,6*u,6*(1-u)),3.009+3.473*u);
     const rim=[0,1/6,1/3,2/3,5/6,1].map(sill);
     const shoulder=[v(.68,.087,2.803),v(1.128,.128,3.558),v(1.283,.103,4.231),d,c,v(2.269,.056,6.927)];
     const ledge=[v(.372,.367,2.929),v(.884,.647,3.566),v(.953,.684,4.213),a,b,v(1.801,.721,6.912)];
     for(let n=0;n<5;n++){
       skin(rim[n],rim[n+1],ledge[n],ledge[n+1],0x282b30);
       if(n!==3)skin(ledge[n],ledge[n+1],shoulder[n],shoulder[n+1],0x272a2e);
       skin(shoulder[n],shoulder[n+1],shoulder[n].clone().multiply(new V(.68,0,1)).setY(-.178),shoulder[n+1].clone().multiply(new V(.68,0,1)).setY(-.178),0x22252a);
       skin(rim[n],rim[n+1],rim[n].clone().setX(0).setY(rim[n].y-.041),rim[n+1].clone().setX(0).setY(rim[n+1].y-.041),0x23272b);
       if(near)line(B,[rim[n],rim[n+1]],.016,0x121519);
     }
     skin(ledge[0],rim[0],v(.071,.303,2.197),v(0,.428,2.414),0x292d31);
     skin(ledge[0],shoulder[0],v(.071,.303,2.197),v(.451,.071,2.217),0x2c3034);
     skin(ledge[5],shoulder[5],j,l,0x292d32);
     skin(rim[5],ledge[5],v(.149,.813,10.543),j,0x303339);
     const back=p=>p.clone().add(new V(-side*.062,-.004,-.019));
     skin(back(a),back(b),back(d),back(c),0x090d13);
     for(const [q,r] of [[a,b],[b,c],[c,d],[d,a]])skin(q,r,back(q),back(r),0x202328);
     if(near)line(B,[point(.5,0),point(.5,1)],.019,0x292c30);
     skin(j,l,v(.672,.304,16.362),v(2.106,.214,15.852),0x2c3034);
     // Folded belly, lateral chines and shallow trailing trays.
     const rails=[[.559,.028,-.229,-.226],[3.36,1.146,-.426,-.128],[5.107,1.952,-.475,-.141],[10.34,3.942,-.427,-.162],[14.1,2.796,-.213,-.086],[16.812,1.165,.018,.059]];
     const rail=([z,x,y,t])=>[v(0,y,z),v(.658*x,y,z),v(x,t,z)];
     for(let m=1;m<rails.length;m++){
       const r=rail(rails[m-1]),q=rail(rails[m]);
       for(let i=0;i<2;i++)skin(r[i],r[i+1],q[i],q[i+1],i?0x26292c:0x1e2024);
       if(near)line(B,[r[1],q[1]],.011,0x111416);
     }
     // A continuous trailing shelf with thickness, bounded on the inboard
     // side by the central fairing and on the outboard side by a cheek.
     const patch=(r,t,c)=>skin(r[0],r[1],t[0],t[1],c);
     const row=(l,r,y,d,e=d)=>[v(l,y,d),v(r,y,e)];
     const top=row(.389,1.958,.259,17.048),bot=row(.389,1.958,.115,17.048);
     const neck=row(.39,1.92,.338,16.32,16.18);
     const throat=row(.395,1.935,.275,16.63),floor=row(.395,1.935,.099,16.63);
     const end=row(.389,1.958,.079,17.412,17.235);
     const underside=row(.389,1.958,.042,17.412,17.235);
     patch([v(0,.618,14.049),v(2.648,.081,14.181)],neck,0x2e3035);
     patch(neck,top,0x30343a);
     patch(throat,top,0x404144);
     patch(floor,bot,0x282828);
     patch(floor,throat,0x070a10);
     patch(bot,end,0x494745);
     patch(end,underside,0x2d2d30);
     patch([v(.389,-.111,15.785),v(2.372,-.092,15.579)],underside,0x23252b);
     for(const i of [0,1]){
       patch([throat[i],floor[i]],[top[i],bot[i]],0x303235);
       const wall=i?[v(2.171,.133,16.661),v(2.176,.033,16.741)]:[v(0,.352,17.003),v(0,.085,17.463)];
       patch([top[i],bot[i]],wall,0x22252c);
       patch([bot[i],end[i]],[wall[1],underside[i]],0x282a2d);
       patch([neck[i],top[i]],i?[v(2.648,.081,14.181),wall[0]]:[v(0,.461,16.124),wall[0]],0x2a2c30);
     }
     patch([v(0,.461,16.124),neck[0]],[v(0,.352,17.003),top[0]],0x282a2f);
     patch([v(0,.352,17.003),top[0]],[v(0,.085,17.463),end[0]],0x2a2d31);
     patch([v(0,-.09,15.785),v(.389,-.111,15.785)],[v(0,.085,17.463),underside[0]],0x23252a);
     if(near){
       for(const r of [top,bot,end])line(B,r,.009,0x585755);
       for(let i=1;i<9;i++){
         const t=i/9,x=.389+1.569*t;
         box(side*x,.188,16.873,.013,.145,.329,'metal',0x373839);
         line(B,[bot[0].clone().lerp(bot[1],t),end[0].clone().lerp(end[1],t)],.005,0x282828);
       }
     }
     for(const [q,r] of [[a,b],[c,d],[a,d],[b,c]])line(B,[q,r],.021,0x393c40);
     if(near){
       for(let i=1;i<24;i++)line(B,[point(i/24,0),point(i/24,1)],.009,0x55585a);
       for(let i=1;i<4;i++)line(B,[point(0,i/4),point(1,i/4)],.005,0x363a3f);

     }
   }
 }
 if(!near||s.facet)return;
 const shell=(d,a)=>{
   const p=ring(station(s.body,d/s.L),a);
   p.x+=Math.cos(a)*.007;p.y+=Math.sin(a)*.007;p.z=Ei(d);return p;
 };
 if(s.mig15||s.sabre){
   const sabre=s.sabre;
   for(const d of s.dog?[1.31,2.311,3.012,4.578,5.939,6.756,8.019,9.92,10.936,11.481]:s.fresco?[.273,1.177,2.876,3.721,5.352,6.092,8.548]:sabre?[.429,1.852,2.748,4.474,6.433,7.495,9.638,10.512]:[.304,1.256,2.735,4.032,5.688,6.731,7.767])
     if(s.photoBay && d===1.852){
       for(const [lo,hi] of [[.552,Math.PI-.552],[Math.PI+.151,tau-.151]])
         line(B,seq(30,t=>shell(d,lo+(hi-lo)*t)),.0054,0x626d72);
     }else if(!sabre && d===6.731){
       // Stop both circumferential seams at the speed brake skin.
       for(const [lo,hi] of [[.352,Math.PI-.352],[Math.PI+.381,tau-.381]])
         line(B,seq(31,t=>shell(d,lo+(hi-lo)*t)),.0054,0x626d72);
     }else line(B,seq(58,t=>shell(d,t*tau)),.0054,0x626d72);
   for(const sd of sides){
     const skin=(d,a)=>shell(d,sd>0?a:Math.PI-a);
     const edge=(d,a,e,b,r=.006)=>line(B,seq(13,t=>skin(d+t*(e-d),a+t*(b-a))),r,0x596569);
     const hatch=(outline)=>{
       for(let i=0;i<outline.length;i++)edge(...outline[i],...outline[(i+1)%outline.length]);
     };
     // Ventral access seams, traced on each airframe's own shell.
     const mid=-Math.PI/2;
     if(s.fresco||s.dog){
       // Curved brake shell with a clipped polygonal perimeter. Corners,
       // hinge positions and cross sections differ on the two types.
       const points=s.fresco
         ?[[6.287,.108],[6.519,.361],[7.93,.40],[8.386,.328],[8.38,-.25],[8.139,-.32],[6.649,-.317],[6.287,-.147]]
         :[[8.216,.065],[8.442,.276],[9.472,.292],[9.69,.218],[9.684,-.282],[9.459,-.43],[8.546,-.46],[8.216,-.345]];
       const boundary=points.flatMap(([d,a],i)=>{
         const [e,b]=points[(i+1)%points.length];
         return seq(8,t=>[d+t*(e-d),a+t*(b-a)]).slice(0,-1);
       });
       boundary.push(points[0]);
       const [D,A]=s.fresco?[7.32,.032]:[9.023,-.091];
       const section=(scale,offset)=>boundary.map(([d,a])=>{
         const p=skin(D+scale*(d-D),A+scale*(a-A));
         p.x+=sd*offset;return p;
       });
       const bands=[section(1,-.011),section(1,.012),section(.969,.022),section(.852,.026),section(.619,.03),section(.32,.03),section(.001,.03)];
       B.add('metal',sheet(bands,sd<0),0xa8b1b2);
       line(B,bands[1],.008,0x525d64);
       for(const [d,a] of s.fresco?[[6.286,.079],[6.286,-.117]]:[[8.217,.044],[8.217,-.301]]){
         edge(d-.127,a,d+.093,a,.019);edge(d-.102,a-.05,d-.102,a+.05,.011);
       }
       if(s.fresco){
         hatch([[1.041,mid],[1.028,-1.312],[2.013,-1.324],[2.037,mid]]);
         hatch([[2.187,-1.31],[2.244,-.916],[3.503,-.878],[3.516,-1.156],[3.312,-1.31]]);
         hatch([[3.86,.951],[4.263,.941],[4.299,.542],[3.917,.531]]);
         edge(1.634,-.521,5.786,-.546);edge(3.74,-1.358,6.27,-1.313);
         for(let i=0;i<5;i++)edge(5.667+i*.091,.394,5.692+i*.091,.679,.013);
         for(let i=0;i<4;i++)edge(6.799+i*.09,-.832,6.815+i*.09,-.591,.011);
         for(const d of [4.888,7.316])line(B,seq(24,t=>skin(d+.13*Math.cos(t*tau),.829+.117*Math.sin(t*tau))),.007);
       }else{
         hatch([[1.271,mid],[1.345,-1.285],[2.611,-1.286],[2.696,mid]]);
         hatch([[1.943,.109],[2.36,.12],[2.417,-.209],[2.009,-.284]]);
         hatch([[3.069,.634],[4.329,.667],[4.438,-.236],[3.138,-.22]]);
         hatch([[4.654,.591],[5.361,.575],[5.328,.241],[4.702,.239]]);
         edge(3.014,-.606,6.248,-.633);edge(6.582,-1.214,10.626,-1.188);
         for(let i=0;i<6;i++)edge(5.62+i*.073,.252,5.66+i*.073,.469,.011);
         for(const d of [2.696,6.981,7.489])line(B,seq(24,t=>skin(d+.119*Math.cos(t*tau),-.338+.145*Math.sin(t*tau))),.007);
       }
       continue;
     }
     if(s.noseWell&&!s.parkedWell&&sd>0){
       const outline=s.noseWell.map(([x,d])=>[x,d]).concat([...s.noseWell].reverse().map(([x,,d])=>[x,d]));
       const underside=(x,d)=>{
         const st=station(s.body,d/s.L);
         return new V(x,st.y-st.b*(1-(Math.abs(x)/st.w)**st.nb)**(1/st.nb)-.005,Ei(d));
       };
       outline.forEach(([x,d],i)=>{
         const [X,D]=outline[(i+1)%outline.length];
         line(B,seq(12,t=>underside(x+(X-x)*t,d+(D-d)*t)),.005,0x596569);
       });
       line(B,seq(18,t=>underside(0,outline[2][1]+(outline.at(-3)[1]-outline[2][1])*t)),.004,0x596569);
     }
     if(sabre){
       hatch([[2.149,-1.256],[3.14,-1.243],[3.292,-1.067],[3.082,-.786],[2.139,-.762]]);
       hatch([[4.749,mid],[4.856,-1.112],[5.215,-.888],[5.716,-.837],[5.979,-1.281],[5.916,mid]]);
       edge(6.432,-1.247,9.63,-1.23);
       for(const d of [6.922,8.334])line(B,seq(22,t=>skin(d+.143*Math.cos(t*tau),-1.013+.14*Math.sin(t*tau))),.008,0x5e676b);
       hatch([[7.36,-.348],[7.55,.168],[8.312,.204],[8.383,-.396],[7.531,-.446]]);
       if(s.photoBay){
         hatch([[1.798,.553],[2.918,.541],[3.058,-.115],[1.806,-.153]]);
         for(const [d,a] of [[1.85,.51],[2.864,.5],[2.974,-.074],[1.851,-.106]]){
           B.add('metal',new T.SphereGeometry(.013,8,4).translate(...skin(d,a).toArray()),0x6c757b);
         }
       }
       hatch([[.586,.292],[1.549,.316],[1.589,-.276],[.628,-.299]]);
       if(!s.photoBay)for(let i=0;i<3;i++){
         const row=r=>seq(28,t=>skin(.887+.179*(i%2)+r*.214*Math.cos(t*tau),.155-i*.166+.048*r*Math.sin(t*tau)));
         line(B,row(1),.007,0x646b70);
         B.add('dark',sheet([row(.914),row(.562),row(.21),row(.001)],sd>0),0x262a2d);
       }
       edge(s.photoBay?2.94:2.816,.44,6.29,.445);
       hatch([[5.67,.719],[6.11,.732],[6.092,.391],[5.647,.397]]);
     }else{

       hatch([[2.055,-1.351],[2.209,-.896],[3.339,-.894],[3.337,-1.205],[3.144,-1.304]]);
       hatch([[3.429,-.707],[3.528,-.247],[4.172,-.375],[4.297,-.668],[4.145,-.929],[3.747,-.902]]);
       edge(4.031,-1.405,6.697,-1.301);
       hatch([[4.32,-1.246],[4.437,-.894],[5.226,-.906],[5.32,-1.152]]);
       for(let j=0;j<5;j++)edge(5.541+j*.086,-1.016,5.547+j*.086,-.819,.012);
       // Clipped corners and two forward hinge tabs on the curved, closed brake.
       const outline=[[6.564,.265],[6.661,.351],[7.351,.36],[7.448,.265],[7.439,-.384],
         [7.344,-.46],[6.65,-.371],[6.564,-.268],[6.564,-.223],[6.438,-.212],[6.427,-.104],[6.564,-.093],
         [6.564,.092],[6.427,.103],[6.433,.198],[6.564,.208]];
       hatch(outline);
       for(const a of [-.161,.145]){
         edge(6.435,a,6.587,a,.014);
         edge(6.498,a-.066,6.498,a+.066,.009);
       }
       const rows=seq(14,t=>seq(12,u=>{
         const p=skin(6.577+.853*t,(-.29-.098*t)+u*(.54+.145*t));
         p.x+=sd*(.002+.006*Math.sin(Math.PI*u));return p;
       }));
       B.add('metal',sheet(rows,sd<0),0xadb3b2);
       hatch([[4.43,.879],[4.82,.87],[4.914,.467],[4.486,.431]]);
       edge(1.466,-.529,5.517,-.563);
       for(let i=0;i<4;i++)edge(5.869+i*.081,.411,5.88+i*.081,.698,.014);
       line(B,seq(25,t=>skin(3.821+.129*Math.cos(t*tau),.931+.136*Math.sin(t*tau))),.009,0x565f64);
     }
   }
   return;
 }
 if(s.id==='a10'){
   for(const d of [1.069,2.192,4.545,5.807,9.679,13.183,14.17,15.772])
     line(B,seq(52,t=>shell(d,t*tau)),.0057,0x424b51);
   for(const sd of sides){
     const surface=(d,a)=>shell(d,sd>0?a:Math.PI-a);
     for(let i=0;i<7;i++)line(B,seq(7,t=>surface(4.972+i*.076+.035*t,.085+t*.178)),.014,0x303b41);
     for(let i=0;i<4;i++)line(B,seq(20,t=>surface(1.142+i*.25+.053*Math.sin(t*tau),.127+.084*Math.cos(t*tau))),.007,0x40464b);
   }
 }
 const nose=(s.livery.radomeTo||.107)*s.L;
 if(nose>.46)line(B,seq(42,t=>shell(nose,t*tau)),.009);
 for(const sign of sides){
   const offset=sign>0?0:Math.PI;
   const z=s.canopy.zf0+.07,L=Math.min(1.24,(s.canopy.zf1-z)*.42);
   const seam=(a,b,d,e)=>line(B,seq(9,t=>shell(z+(a+(b-a)*t)*L,offset+sign*(d+(e-d)*t))),.006,0x46515a);
   seam(0,1,.25,.25);seam(0,.05,.25,-.248);seam(.05,.986,-.248,-.248);seam(.986,1,-.248,.25);
   for(let j=0;j<3;j++)seam(.13,.287,.12-j*.1,.12-j*.1);
 }
}

// Long-wing reconnaissance Sabre. Model optical housings, not paint.
// The glazing has a physical setback from the skirts, each wall starts
// inside the underlying belly. The rectangular inner lip tapers aft.
function cameraBay(B,near,Ei,pair){
 pair([[1.818,.611,.183,.038,.023,.033],[1.943,.648,.184,.111,.109,.126],
   [2.184,.686,.178,.163,.174,.214],[2.422,.698,.175,.178,.19,.23],
   [2.703,.682,.183,.159,.167,.196],[2.884,.659,.19,.089,.104,.114],
   [2.993,.63,.196,.03,.029,.027]]);
 const count=near?40:16;
 const v=(x,y,d)=>new V(x,y,Ei(d));
 const signed=(x,e)=>Math.sign(x)*Math.pow(Math.abs(x),e);
 for(const side of [-1,0,1]){
   const X=side*.433,Y=side?-.885:-.966,D=2.452;
   const loop=(w,l,h,e,shift=0)=>seq(count,t=>{
     const a=t*tau,c=signed(Math.cos(a),e),s=signed(Math.sin(a),e);
     return v(X+w*c*(1-.1*s),Y+h+(side*.29*w*c),D+shift+l*s);
   });
   const rim=loop(.117,.125,0,.245),frame=loop(.134,.145,.003,.29);
   const inner=loop(.102,.11,.032,.226);
   const skirt=side?[loop(.185,.811,.545,.64,.196),loop(.178,.65,.159,.539,.154),
     loop(.164,.431,.065,.465,.068),loop(.152,.236,.022,.34,.007)]:
     [loop(.244,.641,.288,.454,.124),loop(.216,.556,.121,.35,.114),
      loop(.199,.451,.042,.362,.097),loop(.174,.327,.009,.32,.055)];
   B.add('paint',sheet([...skirt,frame]));
   B.add('metal',sheet([frame,rim]),0x939ea2);
   B.add('dark',sheet([rim,inner]),0x303838);
   // Flat glass backed by a dark optical ring.
   B.add('glass',sheet([inner,loop(.071,.071,.032,1)]),0x1a2e39);
   B.add('dark',sheet([loop(.071,.071,.032,1),loop(.056,.056,.034,1)]),0x10181c);
   // Use the actual barrel boundary: rotating an independent disc
   // shortens the projected radius and exposes the skin at the sides.
   const edge=loop(.056,.056,.034,1);
   const coords=[X,Y+.033,Ei(D)],indices=[];
   for(let i=0;i<count;i++){
     coords.push(...edge[i].toArray());
     indices.push(0,1+(i+1)%count,i+1);
   }
   const pane=new T.BufferGeometry();
   pane.setAttribute('position',new T.Float32BufferAttribute(coords,3));
   pane.setIndex(indices);pane.computeVertexNormals();
   B.add('glass',pane,0x354f60);
   if(near){
     line(B,frame,.005,0x44494b);
     for(const sx of sides)for(const sz of sides){
       const dx=sx*.111;
       B.add('metal',new T.SphereGeometry(.007,7,4).translate(...v(X+dx,Y+.003+side*.29*dx,D+sz*.123).toArray()),0xc4c7c7);
     }
   }
 }
}

// The rear skin and the first lip share their perimeter in world space.
// Each tuple is a distance from the exit, an outer radius and a surface
// colour for the band ending there. Profiles turn inward at the rolled edge.
export function tailpipe015(s,B,{near,Ei,ring,station}){
 const end=s.body.at(-1),st=station(s.body,end.f),n=s.noz[0],N=near?48:24;
 const z=Ei(n.zf+.62*n.len)-.015;
 const skin=seq(N,t=>{
   const v=ring(st,t*tau);v.z=Ei(end.f*s.L);return v;
 });
 const circle=(d,r)=>seq(N,t=>new V(r*Math.cos(t*tau),n.y+r*Math.sin(t*tau),z+d));
 const grey=0x828788,bead=0xadaea9,edge=0x696b69,slot=0x34383a;
 const profile=s.dog?[
   [.518,.402,grey],[.498,.404,bead],[.489,.399,edge],[.442,.397,0x797d7b],
   [.426,.393,slot],[.405,.39,0x969a98],[.18,.384,0x666968],[.166,.379,grey],
   [.154,.371,slot],[.146,.363,slot],[.143,.357,edge],[.125,.356,grey],
   [.024,.344,0x555858],[.006,.34,edge],[0,.334,bead], [.004,.325,edge]
 ]:s.fresco?[
   [.32,.522,grey],[.314,.521,bead],[.305,.511,edge],[.283,.504,slot],
   [.258,.504,grey],[.214,.5,0x696b6c],[.207,.49,edge],[.205,.464,slot],
   [.231,.452,slot],[.23,.445,edge],[.202,.442,grey],[.068,.439,0x606367],
   [.019,.434,edge],[.003,.428,bead],[0,.423,0x949795],[.006,.414,edge]
 ]:s.sabre?[
   [.499,.348,0x939895],[.481,.35,bead],[.474,.35,grey],[.47,.343,edge],
   [.455,.342,slot],[.441,.344,grey],[.224,.337,0x696d6d],
   [.212,.338,grey],[.201,.337,edge],[.047,.33,0x616667],
   [.014,.329,grey],[.003,.326,bead],[0,.321,0x989a99],[.006,.313,edge]
 ]:[
   [.111,.441,grey],[.093,.44,0x979b99],[.086,.438,edge],[.079,.437,grey],
   [.038,.433,0x8b908e],[.016,.43,grey],[.003,.424,bead],[0,.419,0x929694],
   [.004,.411,edge],[.019,.404,slot],[.047,.401,slot],[.047,.393,0x565958],
   [.033,.39,grey],[.015,.389,bead],[.012,.383,edge],[.015,.378,0x737473]
 ];
 let last=skin;
 function run(d,r,c){
   const next=circle(d,r);
   B.add('metal',sheet([last,next]),c);last=next;
 }
 for(const row of profile)run(...row);
 const bore=profile.at(-1)[1],depth=s.fresco?.16728:s.dog?.21954:s.sabre?.383:.36;
 for(const [d,scale,c] of [[.039,.99,0x414549],[.088,.978,0x35373a],
    [.092,.968,0x515355],[.102,.967,0x303438],[.113,.978,0x242628],
    [depth*.76,.965,0x242629],[depth*.79,.95,0x373737],[depth,.933,0x1a1c20]])run(d,bore*scale,c);
 // Reuse the exact terminal ring to keep the backing edge coincident.
 const cap=new T.BufferGeometry().setFromPoints([...last.slice(0,N),new V(0,n.y,z+depth)]);
 cap.setIndex(Array.from({length:N},(_,i)=>[N,(i+1)%N,i]).flat());
 cap.computeVertexNormals();
 B.add('dark',cap,0x0f1114);
 if(!near)return;
 // Formed lap seams on the outside of the collar. The exposed edge
 // is narrower and the inner liner is recessed on the short MiG pipe.
 const [a,b,num]=s.dog?[5,6,12]:s.fresco?[10,11,16]:s.sabre?[5,7,6]:[3,4,8];
 const sub=(i,u)=>{
   const [d,r]=profile[i],angle=tau*u;
   return new V((r+.0007)*Math.cos(angle),n.y+(r+.0007)*Math.sin(angle),z+d);
 };
 for(let j=0;j<num;j++){
   const u=(j+.5)/num;
   const path=profile.slice(a,b+1).map((_,i)=>sub(i+a,u));
   const bead=new T.TubeGeometry(new T.CatmullRomCurve3(path),6,.00185,5,false);
   const ids=Array.from(bead.index.array);
   for(let i=1;i<4;i++)ids.push(0,i+1,i,36,36+i,37+i);
   bead.setIndex(ids);
   B.add('metal',bead,0x3f4546);
 }
 for(let j=0;j<24;j++){
   const p=sub(1,(j+.5)/24);
   B.add('metal',new T.SphereGeometry(.0046,7,5).translate(p.x,p.y,p.z),0x52595b);
 }
}
