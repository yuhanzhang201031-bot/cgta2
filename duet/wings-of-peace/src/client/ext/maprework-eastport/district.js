// Geometry is batched by surface and LOD. No fetching, physics or gameplay.
const X=[-616,-492,-346,-210,-111,0,112,234,389,509,626], Z=[-550,-395,-274,-168,-71,38,159,296,426,550],WX=[12,10,20,13,11,17,12,27,16,12,14],WZ=[12,16,11,16,11,15,12,19,12,12]
const breaks=[-210,-111,108,218];
const H=x=>4+Math.max(0,218-Math.max(108,x))*.015+Math.max(0,-111-x)*.012+Math.max(0,-210-x)*.034;
let layer='all',mat='plain';
const rgb={},white=0xffffff,slate=0x434f53,steel=0x6b797c,cement=0xd0cbc0,ink=0x28383e,cream=0xfff4db,honey=0xedb645,hat=0x91a0a1;
function color(v){if(typeof v!='number')return v;return rgb[v]??=new T.Color(v).toArray()}
function dim(v,m){return color(v).map(x=>x*m)}
function finish(key){
 const a=buf[key];if(!a.p.length)return
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(a.p,3));geo.setAttribute('color',new T.Float32BufferAttribute(a.c,3));geo.setAttribute('uv',new T.Float32BufferAttribute(a.uv,2));geo.setIndex(a.i);geo.computeVertexNormals();geo.computeBoundingSphere();
 const m=new T.Mesh(geo,materials[a.m]);m.userData.tag=a.l;m.userData.surface=a.m;m.castShadow=!a.m.startsWith('inside');m.receiveShadow=true;scene.add(m);
 statistics.layers[a.l]=(statistics.layers[a.l]||0)+a.i.length/3
 a.p=[];a.c=[];a.uv=[];a.i=[]
}
function batch(m){
 const key=layer+':'+m, a=buf[key]??={l:layer,m,p:[],c:[],i:[],uv:[]}
 if(a.p.length>235000)finish(key)
 return a
}
function quad(a,b,c,d,k,m='plain',u=1,v=1,du=0,dv=0){
 const g=batch(m),i=g.p.length/3,t=color(k)
 g.p.push(...a,...b,...c,...d);g.i.push(i,i+1,i+2,i,i+2,i+3);g.c.push(...t,...t,...t,...t);
 g.uv.push(du,dv,du+u,dv,du+u,dv+v,du,dv+v)
}
const tr=(x,y,z,w,d,ang)=>[x+w*cos(ang)+d*sin(ang),y,z-w*sin(ang)+d*cos(ang)]
function box(x,y,z,w,h,d,k,a=0,m='plain',scale=4){
 const l=tr(x,y,z,-w/2,d/2,a),r=tr(x,y,z,w/2,d/2,a),t=tr(x,y,z,w/2,-d/2,a),b=tr(x,y,z,-w/2,-d/2,a)
 const f=p=>[p[0],p[1]+h,p[2]],L=f(l),R=f(r),T=f(t),B=f(b),u=w/scale,v=h/scale,s=d/scale
 quad(l,r,R,L,k,m,u,v);quad(r,t,T,R,k,m,s,v);quad(t,b,B,T,k,m,u,v);quad(b,l,L,B,k,m,s,v);quad(L,R,T,B,k,m,u,s)
 if(y>4.4)quad(l,b,t,r,dim(k,.65),m,u,s)
}
function front(x,y,z,w,h,k,a,m='plain',u=1,v=1,du=0,dv=0){
 const p=(i,j)=>tr(x,y+j,z,i,0,a)
 quad(p(-w/2,0),p(w/2,0),p(w/2,h),p(-w/2,h),k,m,u,v,du,dv)
}
function slab(x0,z0,x1,z1,h,k,m='plain',r=5){
 let p=(x,z)=>[x,H(x)+h,z]
 let l=[x0,...breaks.filter(x=>x>x0&&x<x1),x1]
 for(let i=1;i<l.length;i++){
  let a=l[i-1],b=l[i]
  quad(p(a,z1),p(b,z1),p(b,z0),p(a,z0),k,m,(b-a)/r,(z1-z0)/r,a/r,-z1/r)
 }
}
function segment(a,b,width,height,c,m='plain'){
 let [x,y,z]=a,[X,Y,Z]=b
 const ang=Math.atan2(X-x,Z-z),p=(q,k,h)=>tr(q[0],q[1]+h,q[2],k,0,ang)
 let w=width/2,h=height,L=p(b,-w,h),R=p(b,w,h),T=p(a,w,h),B=p(a,-w,h),l=p(b,-w,0),r=p(b,w,0),t=p(a,w,0),o=p(a,-w,0)
 quad(l,r,R,L,c,m);quad(r,t,T,R,c,m);quad(t,o,B,T,c,m);quad(o,l,L,B,c,m);quad(L,R,T,B,c,m);quad(l,o,t,r,dim(c,.73),m)
}
function kit(id,x,y,z,w,h,d,a=0,tint=0xe8e5db){
 const {ps,l,h:hi}=model[id],s=[w,h,d].map((e,i)=>e/(hi[i]-l[i])),off=[(l[0]+hi[0])/2,l[1],(l[2]+hi[2])/2]
 const car=['carro','carro_eletrico','onibus','caminhao'].includes(id)
 const lut={parede:tint,telhado_vermelho:0x985c4b,telhado_azul:0x607e8b,telhado_verde:0x638384,metal_escuro:slate,metal:hat,escuro:0x24282b,vidro:0x517182,vidro_escuro:0x354d56,pastilha_verde_agua:0x648382,grama:0x748461,amarelo:honey,vermelho:id==='carro'?tint:0xb4472e,concreto:0xaea99d,concreto_escuro:steel,piso:0xafa89e,asfalto:slate,laranja:0xba5e2a,verde:0x44796e,madeira:0x8f6240,flor_amarela:0xffe6a4,creme:0xe1d7bd}
 let min=1e6,max=-1e6
 for(const [v,ix,key] of ps){
  const g=batch(key.includes('vidro')?'shine':'plain'),p=g.p.length/3,cc=color(lut[key]||0xbcb8ac)
  for(let i=0;i<v.length;i+=3){
   let q=tr(x,0,z,(v[i]-off[0])*s[0],(v[i+2]-off[2])*s[2],a),Y=(v[i+1]-off[1])*s[1]
   q[1]=Y+y+(car?H(q[0])-H(x):0)
   const foot=q[1]-H(q[0]);min=Math.min(min,foot);max=Math.max(max,foot)
   g.p.push(...q);g.uv.push(0,0);g.c.push(...cc)
  }
  for(let j of ix)g.i.push(j+p)
 }
 statistics.kits[id].instances++
 if(car){statistics.support.push([id,x,z,min,max]);statistics.vehicles.push([id,x,z,w,d])}
}
function roads(){
 layer='all'
 for(let i=0;i<X.length;i++){
  const x=X[i],r=WX[i]/2;slab(x-r,-556,x+r,556,0,dim(white,.82),'asphalt_02',8.2)
  statistics.roads.push(['x',x,r])
 }
 for(let j=0;j<Z.length;j++){
  const z=Z[j],t=WZ[j]/2
  for(let i=0;i<X.length-1;i++){
   const l=X[i]+WX[i]/2,r=X[i+1]-WX[i+1]/2
   slab(l,z-t,r,z+t,0,dim(white,.82),'asphalt_02',8.2)
   statistics.joints.push([l,z,t],[r,z,t])
  }
  statistics.roads.push(['z',z,t])
 }
 for(let i=0;i<X.length-1;i++)for(let j=0;j<Z.length-1;j++){
  let x0=X[i]+WX[i]/2,x1=X[i+1]-WX[i+1]/2,z0=Z[j]+WZ[j]/2,z1=Z[j+1]-WZ[j+1]/2
  slab(x0,z0,x1,z1,0,0x9b9b91)
  layer='all'
  const near=Math.abs(i-4.5)<1.7&&j>=2&&j<6
  let pts=[]
  for(const [x,z,dx,dz] of [[x0,z0,1,1],[x1,z0,-1,1],[x1,z1,-1,-1],[x0,z1,1,-1]]){
   for(let r=0;r<=4;r++){
    let b=(r/4)*pi/2;if(dx*dz<0)b=pi/2-b
    pts.push([x+dx*(2.85-2.85*cos(b)),z+dz*(2.85-2.85*sin(b))])
   }
  }
  for(let k=0;k<pts.length;k++){
   let [x,z]=pts[k],[u,v]=pts[(k+1)%pts.length]
   let a=[x,H(x),z],b=[u,H(u),v]
   if(Math.abs(z-v)<1e-7){
    const l=[Math.min(x,u),...breaks.filter(g=>g>Math.min(x,u)&&g<Math.max(x,u)),Math.max(x,u)]
    for(let n=1;n<l.length;n++)segment([l[n-1],H(l[n-1]),z],[l[n],H(l[n]),z],.17,.165,0xc0b9a9)
   }else segment(a,b,.17,.165,0xc0b9a9)
  }
  slab(x0+2.85,z0,x1-2.85,z1,.15,white,'walk',4.5)
  slab(x0,z0+2.85,x0+2.85,z1-2.85,.15,white,'walk',4.5)
  slab(x1-2.85,z0+2.85,x1,z1-2.85,.15,white,'walk',4.5)
  for(let n=0;n<4;n++)for(let k=0;k<4;k++){
   let p=pts[n*5+k],q=pts[n*5+k+1],cx=n===1||n===2?x1-2.85:x0+2.85,cz=n>=2?z1-2.85:z0+2.85
   const f=([x,z])=>[x,H(x)+.15,z]
   quad(f([cx,cz]),f(q),f(p),f([cx,cz]),0xbab5a9)
  }
  slab(x0+5.2,z0+5.2,x1-5.2,z1-5.2,.165,0xc1bcb3,'concrete_floor_worn_001',11)
  statistics.plots.push([i,j,x0,z0,x1,z1])
  layer='city'
  for(let t of [x0+1.52,x1-1.52])slab(t,z0+1.7,t+.36,z1-1.7,.164,0xd9b767)
  if(near){
   layer='detail'
   for(let t of [x0+1.52,x1-1.52]){
    let verge=t===x0+1.52?x0+.16:x1-1.32
    slab(verge,z0+3,verge+1.16,z1-3,.156,dim(white,1.33),'PavingStones150',4.3)
    for(let l=0;l<5;l++)slab(t+.05+l*.065,z0+1.7,t+.07+l*.065,z1-1.7,.168,0xf4cf76)
    for(let z=z0+4;z<z1-3;z+=1.15)slab(t-1.61,z,t-1.4,z+.014,.17,slate)
   }
  }
  layer='all'
 }
 for(let dir of [0,1]){
  let U=dir?Z:X,W=dir?WZ:WX,S=dir?X:Z,T=dir?WX:WZ
  U.forEach((x,i)=>{
   for(let j=1;j<S.length;j++){
    const a=S[j-1]+T[j-1]/2,b=S[j]-T[j]/2,r=W[i]/2
    const mark=(u,y,w,h,c=0xf7efdd,level=.013)=>dir?slab(y,x+u-w/2,y+h,x+u+w/2,level,c):slab(x+u-w/2,y,x+u+w/2,y+h,level,c)
    for(let side of [-1,1]){
     mark(side*.13,a+5,.107,b-a-10,0xe1ab4a)
     mark(side*(r-.47),a+5,.123,b-a-10)
     if(r>6.95)for(let v=a+6;v<b-8;v+=7)mark(side*r*.53,v,.118,3.22)
     for(let v=-r+.63;v<r-.4;v+=.88)mark(v,side===1?a+1:b-4,.48,3.05)
     mark(side*r*.5,side===1?a+4.75:b-5,r-.42,.22)
    }
   }
  })
 }
}
const apartmentTones=[0xeed4b4,0xe0e6dd,0xe4dfd4,0xd8caba,0xf6efde,0xd0d9dd,0xeac5ad,0xdbc2aa,0xb4c3bc], trimTones=[0x485f65,0x985340,0xa88969,0x537d81,0x7b7f77,0x7b6a59,0xb88564,0x425564]
function streetShop(x,y,z,w,angle,ix,near){
 statistics.shops.push([x,y,z,w,angle,ix,near]);const globalHeight=H; const trig=(u,b)=>tr(x,y,z,u,b,angle)
 const rect=(u,h,b,W,H,D,k,m='plain',q=4)=>{let [l,,r]=trig(u,b);let extra=(h<=.001?Math.max(0,y-(globalHeight(l)+.15)):0);box(l,y+h-extra,r,W,H+extra,D,k,angle,m,q)}
 const label=(u,h,b,W,H,k,m,a=angle)=>{let [l,,r]=trig(u,b);front(l,y+h,r,W,H,k,a,m)}
 const bg=[0x1f4443,0xd8b782,0x842e26,0x325271,0x446652,0x422e28,0x93623e,0x176d60,0x493931,0x225280,0xd97435,0xa2362d][ix]
 layer='city'
 rect(0,2.98,.07,w-.07,1.16,.28,bg)
 label(0,3.02,.218,Math.min(w-.18,6.3),1.07,white,'logo'+ix)
 label(0,.12,.04,w-.2,2.83,white,'inside'+ix%4)
 rect(-w*.5+.1,0,.15,.2,3,.34,cement)
 rect(0,2.8,.58,w-.15,.145,1.28,bg)
 if(!near)return
 layer='detail'
 const metal=[honey,slate,ink,0x96583b][ix%4]
 rect(0,0,.1,w-.24,.18,.27,ink)
 rect(0,2.42,.147,w-.24,.082,.165,metal)
 for(let l=0;l<=5;l++)rect((l/5-.5)*(w-.31),0,.132,.065,2.86,.163,metal)
 rect(-w*.198,0,.158,w*.187,2.43,.05,0x364649,'shine')
 rect(-w*.198,.44,.19,w*.175,1.91,.022,0x627274,'shine')
 rect(-w*.136,.94,.22,.043,.59,.088,cream)
 rect(-w*.198,0,.38,w*.24,.062,.53,cement)
 rect(0,2.74,.98,w-.23,.043,.12,cream)
 for(let i=0;i<3;i++){
  let u=(i-1)*w*.27
  rect(u,4.121,.29,.054,.056,.6,slate)
  rect(u,4.024,.59,.19,.116,.16,metal)
  rect(u,4.019,.59,.164,.01,.16,cream)
 }
 for(let side of [-1,1])rect((w*.5-.3)*side,2.71,.7,.052,.1,1.12,steel)
 if(ix%3!==1){
  rect(w*.4,4.53,1.624,.25,2.76,1.05,bg)
  for(let s of [-1,1]){
   label(w*.4+s*.128,4.56,1.624,.95,2.69,white,'blade'+ix,angle+s*pi/2)
   rect(w*.4,5.81+s*.73,.54,.108,.089,1.165,slate)
  }
 }
 if(ix%2){
  for(let i=0;i<16;i++){let k=i%2?bg:cream
   rect((i-7.5)*(w-.23)/16,2.54,1.14,(w-.23)/16,.31,.15,k)}
 }
 if(ix===1||ix===8||ix===2||ix===4){
  for(let i of [-1,1]){
   rect(w*.238+i*.343,0,.76,.058,1.21,.074,metal)
   rect(w*.238+i*.343,0,1.14,.058,1.18,.074,metal)}
  rect(w*.238,.23,1.14,.77,.95,.09,ink)
  label(w*.238,.27,1.194,.674,.682,white,'menu')
  label(w*.238,.99,1.194,.71,.14,white,'logo'+ix)
 }
 if(!(ix%3)){
  rect(-w*.41,0,.58,.87,1.85,.74,0xaa3526)
  rect(-w*.41,.8,.954,.75,.9,.017,cream)
  for(let j=0;j<3;j++)for(let i=0;i<6;i++)rect(-w*.41+(i-2.5)*.12,.87+j*.28,.978,.085,.16,.04,[0x8c3122,0x3d7788,0xd9ac4a][(j*2+i)%3])
  rect(-w*.41,.19,.965,.57,.22,.025,ink)
 }
}
function ledger(zone,x,z,w,d,h,angle,key,margin=0){
 let X=w,Z=d;if(Math.abs(sin(angle))>.5)[X,Z]=[d,w]
 const l=x-X/2,r=x+X/2,t=z-Z/2,b=z+Z/2
 const pad=H(l)+.166
 const y=H(r)+.147
 const q={zone,key,x,z,l,r,t,b,h,pad,gap:pad-H(r)-.165}
 statistics.buildings.push(q)
 layer='all';box(x,y,z,X,pad-y,Z,0x85837c)
 layer='base'
 const st=zone==='工场'||zone==='仓廊'
 const high=h>34&&zone!=='坡地住宅',hash=Math.abs(sin(x*12.9898+z*78.233)*43758.5453)%1
 const tone=[0xe6e1d6,0xd8d2c4,0xf0ece2,0xc9b9a2,0xb9a58c,0xcfd3d2,0xa9b0b0,0xdcc9a8,0xb07a5c,0xe9e4da][Math.floor(hash*10)]
 const rise=st&&Math.min(X,Z)<45?Math.min(h*.45,Math.min(X,Z)*.1):0
 const roof=st?0x84959d:high?hat:0xb8afa4
 const eave=h-rise
 for(let side=0;side<4;side++){
  let [u,,v]=tr(x,0,z,0,(side%2?X:Z)/2,side*pi/2)
  const wid=side%2?Z:X
  front(u,pad,v,wid,eave,high?0xa4b5c0:tone,side*pi/2,st?'baseStore':high?'baseHigh':'baseFlat',wid/(st?8:high?24:14),eave/(st?8:high?28.8:12.8),hash,0)
 }
 if(!rise)box(x,pad+h,z,X,.16,Z,roof,0,'Concrete034')
 else{
  let p=(i,j,k)=>tr(x,pad+eave+k*rise,z,i*Math.min(X,Z)/2,j*Math.max(X,Z)/2,X>Z?pi/2:0)
  let A=p(-1,1,0),B=p(1,1,0),C=p(-1,-1,0),D=p(1,-1,0),E=p(0,1,1),F=p(0,-1,1)
  quad(A,E,F,C,roof);quad(E,B,D,F,roof);quad(A,B,E,E,tone);quad(D,C,F,F,tone)
 }
 return pad
}
function block(x,z,w,d,floors,yaw,kind,shops,zone,near,serial){
 const fl=kind===2?3.65:3.12, b=shops?4.38:3.36,h=b+fl*floors,top=ledger(zone,x,z,w,d,h,yaw,'terrace-'+kind)
 const W=choose(apartmentTones),cl=choose(trimTones),roof=choose([0xbeb7a9,0xaaa89d,0x9e9b8d,0x9dacac]),seed=Math.floor(rnd()*7)
 const q=(u,v)=>tr(x,0,z,u,v,yaw),R=(u,Y,v,ww,hh,dd,c,m='plain',scale=4)=>{let [a,,r]=q(u,v);box(a,top+Y,r,ww,hh,dd,c,yaw,m,scale)}
 if(kind===2&&floors>22&&serial%3!==1){
  statistics.buildings.at(-1).key='bevel'
  lanternTower(x,z,w,d,h,top,serial,cl)
  for(let j=0;j<4;j++)rnd()
  return
 }
 layer='city'
 R(0,0,0,w,b,d,shops?ink:cl)
 R(0,b-.16,0,w+.38,.25,d+.39,cement)
 R(0,b+.09,0,w-.09,h-b-.09,d-.09,cl)
 const recess=(kind===1?.68:.23)
 for(let j=0;j<4;j++){
  const a=yaw+j*pi/2,ww=j%2?d:w,dd=j%2?w:d,columns=Math.max(2,Math.round(ww/(kind===2?3:kind===1?3.8:3.15)))
  const [l,,r]=tr(x,0,z,0,dd*.5,a)
  front(l,top+b,r,ww,h-b,kind===2?choose([0xc6e2ed,0xdeefed,0xc3ced0]):W,a,'win'+kind,columns/8,floors/8,(seed+2*j)/8,(j+serial%4)/8)
  if(j!==0||!shops)front(l+.023*sin(a),top+.4,r+.023*cos(a),ww-.28,b-.86,kind===2?hat:0xa7b2ac,a,'win2',columns/8,.125)
 }
 if(shops){
  const n=Math.max(1,Math.round(w/6.66))
  for(let i=0;i<n;i++){
   let [l,,r]=q(w*((i+.5)/n-.5),d/2)
   streetShop(l,top,r,w/n,yaw,(serial*5+i*7)%12,near)
  }
 }
 layer='city'
 R(0,h,0,w+.43,.24,d+.43,roof,'Concrete034',6.1)
 R(0,h+.24,0,w-.38,.08,d-.37,dim(roof,1.41),'concrete_floor_worn_001',7)
 if(floors>13){
  const Y=h+.32, height=3.38*(1+serial%4)
  const width=w*(.47+.065*(serial%4))
  R(-.073*w,Y,0,width,height,d*.6,0x9eabb2)
  for(let j=0;j<4;j++){
   const a=yaw+pi*.5*j,u=q(-.073*w,0),p=tr(u[0],0,u[2],0,(j%2?width:d*.6)*.5+.032,a)
   front(p[0],top+Y,p[2],j%2?d*.6:width,height,W,a,'win2',.83,(1+serial%4)/8)
  }
  R(-.073*w,Y+height,0,width+.65,.52,d*.6+.65,cl)
  R(-.073*w,Y+height+.52,0,width*.6,1.92,d*.3,hat)
  if(serial%3===0)for(let k of [-1,1])R(-.073*w+k*width*.43,Y+height+.35,0,.37,7,.37,cream)
 }
 R(w*.21,h+.32,-d*.17,w*.26,kind===2?3.61:2.31,d*.27,W)
 if(kind===2){
  if(floors>12&&serial%3!==1){
   for(let j of [-1,1])for(let k of [-1,1])R(j*w*.491,b,k*d*.471,1.66,h-b+2.11,2.1,cl)
   if(serial%2===0)for(let t=0;t<7;t++)R((t-3)*w*.135,b,d*.5+.067,.3,h-b+.36,.35,0xe3e4de)
  }
  R(-w*.31,h+.32,0,w*.21,1.97,d*.76,steel)
  for(let k of [-1,1]){
   R(k*w*.417,b,d*.5,.75,h-b+.98,.36,cl)
   R(k*w*.5,b,-d*.29,.31,h-b+.4,d*.12,0xadb3ae)
  }
  for(let yy=3;yy<floors;yy+=5)R(0,b+yy*fl,0,w+.3,.37,d+.3,slate)
  if(floors>18){R(w*.21,h+3.92,-d*.17,.29,8,.29,steel);R(w*.21,h+11.8,-d*.17,.4,.34,.4,0xdd5431)}
 }else{
  const over=kind===1?1.03:.34
  for(let s of [-1,1])R(s*(w*.5-.45),b,d*.5,.83,h-b+.3,over,cl)
  if(kind===1||floors>=9){
   R(0,b,-d*.5,3.3,h-b+1.37,1.42,cl)
   R(0,b,d*.5,1.12,h-b+.83,over+.22,W)
   for(let Y=1;Y<=floors;Y+=near?1:2)R(0,b+Y*fl-.18,d*.5+.42,w+.17,.22,1.08,cement)
  }
 }
 if(near||Math.abs(x)<255){
  layer='detail'
  R(w*.21,h+2.63,-d*.17,w*.26+.17,.124,d*.27+.17,steel)
  R(w*.21,h+.35,-d*.034,1.1,2.01,.12,slate)
  for(let k=-1;k<=1;k+=2)R(0,h+.24,k*(d*.5-.082),w,.56,.16,W)
  for(let k=-1;k<=1;k+=2)R(k*(w*.5-.083),h+.24,0,.16,.56,d-.17,W)
  const n=Math.max(1,Math.floor(w/7))
  for(let i=0;i<n;i++){
   const u=(i/n-.45)*w*.85
   R(u,h+.32,d*.26,2.17,.86,1.26,0xa5aba9)
   R(u,h+1.18,d*.26,1.66,.061,.91,slate)
  }
  if(near){
   for(let s of [-1,1])R((w*.5-.12)*s,.1,d*.5+.058,.12,h,.12,0x87857f)
   for(let i=0;i<floors;i++){
    if(kind===1||floors>=9){
     R(0,b+i*fl+1.18,d*.5+.92,w-.81,.078,.09,ink)
     R(0,b+i*fl+.09,d*.5+.92,w-.84,.8,.052,0x829395,'shine')
     for(let c=-w/2+.52;c<w/2-.39;c+=1.53)R(c,b+i*fl,d*.5+.92,.065,1.18,.07,slate)
    }else if(kind!==2){
     R(0,b+i*fl+.6,d*.5+.12,w-.37,.12,.36,W)
     let u=(i%2?1:-1)*(w*.304)
     R(u,b+i*fl+.83,d*.5+.303,1.08,.68,.57,0xe5ded1)
     R(u,b+i*fl+.907,d*.5+.6,.82,.5,.071,slate)
     for(let j=0;j<5;j++)R(u,b+i*fl+.94+j*.094,d*.5+.65,.86,.026,.049,cement)
    }
   }
  }
 }
}
function warehouse(x,z,w,d,h,variant,zone){
 const Y=ledger(zone,x,z,w,d,h,0,'shed-'+variant)
 const top=Y+h,c=[0xa9b4bb,0xb6b5a8,0xb0b6b0,0xb6b8b6][variant],t=[0x38586c,0x516963,0x47788a,0x955537][variant]
 layer='city'
 box(x,Y,z,w,h,d,dim(c,1.34),0,variant===1?'Bricks089':'CorrugatedSteel009',variant===1?1.75:5.3)
 box(x,Y,z,w+.13,1.15,d+.13,steel)
 for(let s of [-1,1])box(x+s*w*.5,top-1.24,z,.25,.86,d+.02,t)
 const bays=variant%2?2:3,wd=w/bays
 for(let l=0;l<bays;l++){
  const u=x-w/2+wd*l,M=2.0+variant*.43
  const A=[u-.12,top,z-d/2-.34],B=[u-.12,top,z+d/2+.34],C=[u+wd/2,top+M,z+d/2+.34],E=[u+wd/2,top+M,z-d/2-.34],F=[u+wd+.12,top,z+d/2+.34],G=[u+wd+.12,top,z-d/2-.34]
  for(const [a,b,f,g] of [[B,C,E,A],[C,F,G,E]])quad(a,b,f,g,dim(c,1.17),'CorrugatedSteel009',wd/9,d/5)
  quad(B,F,C,C,t);quad(G,A,E,E,t)
  box(u+wd/2,top-.13,z,wd+.22,.178,d+.72,t)
  box(u+wd/2,top+.032,z,wd,.018,d+.2,steel)
  box(u+wd/2,top+M-.05,z,.42,.16,d+.76,t)
  box(u+wd*.71,top+M*.59,z,1,.36,d*.72,0x7795a0)
 }
 const zf=z+d/2,nb=Math.floor((w-5)/6)
 box(x,Y+5.17,zf+1.93,w-1.43,.28,4.4,t)
 box(x,Y+4.8,zf+.03,w,.36,.41,t)
 for(let i=0;i<nb;i++){
  const u=x+(i-(nb-1)/2)*6
  box(u,Y+.32,zf+.13,4.48,4.44,.27,ink)
  box(u,Y+.63,zf+.311,4.19,4.02,.16,variant%2?t:hat,0,'CorrugatedSteel009',3.4)
  box(u,Y+.1,zf+.61,4.93,.5,1.28,steel)
  front(u,Y+h-2.87,zf+.051,4.7,1.74,white,0,'win2',.27,.125)
  layer='detail'
  for(let j=1;j<13;j++)box(u,Y+.66+j*.302,zf+.405,4.2,.023,.035,slate)
  for(let j of [-1,1]){
   box(u+j*2.43,Y,zf+1.67,.153,1.21,.15,honey)
   box(u+j*2.43,Y+.87,zf+1.67,.17,.13,.17,ink)
  }
  for(let j=0;j<3;j++)box(u,Y+.14+j*.12,zf+1.45-j*.27,1.84,.137,.32,cement)
  if(i%4===1&&!(variant===1&&i===5))kit('caminhao',u,H(u)+.165,zf+6.55,2.56,3.69,8.39,pi)
  for(let e of [-1,1])slab(u+e*2.69,zf+1.2,u+e*2.69+.107,zf+11.07,.174,0xe8d8b3)
  box(u,Y+4.87,zf+2.45,.135,.29,3.17,steel)
  box(u+1.4,Y+5.01,zf+2.77,1.663,.16,.14,cream)
  box(u+1.4,Y+4.982,zf+2.77,1.539,.033,.11,white)
  layer='city'
 }
 box(x,Y+5.53,zf+.12,14.2,2.82,.26,t)
 front(x,Y+5.64,zf+.26,13.99,2.6,white,0,'logo'+(12+variant))
 layer='detail'
 for(let side of [-1,1]){
  const u=x+side*(w*.5-1.05)
  for(let j=0;j<3;j++)box(u+side*j*.21,Y+.18,zf+.195,.135,h-.36,.146,steel)
  for(let j=1;j<h;j+=1.45)box(u+side*.23,Y+j,zf+.282,.661,.074,.08,hat)
 }
 layer='city'
 for(let s of [-1,1])box(x+s*(w/2-.49),Y,zf+.146,.34,h,.35,steel)
}
function tree(x,z,r=2,y=.15){
 const b=H(x)+y,h=2.37+r*.31,t=choose([0x668740,0x657d43,0x678449,0x4f7549,0x58743b,0x78944c,0x889349,0x50704c,0x58834e])
 const close=(Math.abs(x)<162&&Math.abs(z)<220)||(Math.abs(x-460)<83&&Math.abs(z)<95)
 statistics.plant.push([x,z,r,b]);layer='city'
 box(x,b,z,.109*r,h+r*.73,.099*r,0x594835,.56)
 const n=close?8:3
 for(let i=0;i<n;i++){
  if(i>=3)layer='detail'
  const a=i*2.4+x,tx=x+r*.325*cos(a),tz=z+r*.325*sin(a)
  const d=r*(.67+.33*art())
  let height=b+h+sin(a*3)*r*.41;
  let tilt=.42*sin(3*a+.4*i)
  const q=(u,v)=>tr(tx,height+v*d*1.97,tz,u*d*1.12,d*tilt*(v-.5),a)
  quad(q(-1,0),q(1,0),q(1,1),q(-1,1),dim(t,.96+i*.078),'crowns')
  if(close){for(let l=0;l<3;l++){
   let L=d*.44,M=a+l*2,S=tx+.57*d*cos(M),Q=tz+.54*d*sin(M)
   front(S,height+d*(l*.28+.26),Q,L*2,L*2,dim(t,1.35+i*.068),M+1.6,'crowns')
  }}
  if(close){
   segment([x,b+h*.57,z],[tx+r*.32*cos(a),b+h+r*.523,tz+r*.32*sin(a)],.073,.103,0x584b3e)
  }
 }
 const f=(u,v)=>[x+r*u,b+h+r*.8,z+r*v]
 if(!close)quad(f(-1,1),f(1,1),f(1,-1),f(-1,-1),t,'crowns')
}
function lamp(x,z,s){
 let y=H(x)+.15
 layer='city'
 box(x,y,z,.117,6.48,.117,0x596165)
 box(x+s*.618,y+6.34,z,1.409,.132,.136,steel)
 box(x+s*1.45,y+6.31,z,.88,.2,.391,slate)
 layer='detail'
 box(x,y,z,.247,1.46,.243,ink)
 box(x+s*1.49,y+6.27,z,.73,.08,.342,cream)
 box(x,y+3.77,z+.37,.061,.075,.84,slate)
 box(x,y+2.12,z+.395,.049,1.63,.61,0xa1442a)
 for(let j of [-1,1])front(x+.03*j,y+2.15,z+.396,.598,1.58,white,j*pi/2,'blade'+((Math.floor(Math.abs(z)*2))%12))
}
function rail(x,z,len,steps,s,y=.15){
 let h=H(x)+y
 for(let j=0;j<=steps;j++)box(x,h,z-len/2+j*len/steps,.09,1.058,.1,slate)
 for(let j of [.23,.79,1])box(x,h+j,z,.089,.064,len,j===1?steel:ink)
}
function kitlot(id,x,z,w,h,d,zone,angle=0){
 let Y=ledger(zone,x,z,w,d,h,angle,id);layer='city';kit(id,x,Y,z,w,h,d,angle,choose(apartmentTones))
}
function allot(){
 let serial=0
 for(let [i,j,l,t,r,b] of statistics.plots){
  const dx=r-l,dz=b-t,x=(l+r)/2,z=(b+t)/2,street=i===4||i===5,core=street&&j>=2&&j<=5
  const park=(i===3&&j===4)||(i===6&&j===6)||(i===1&&j===1)||(i===7&&j===3)
  if(park){
   layer='city'
   slab(l+6,t+6,r-6,b-6,.19,0x799251)
   slab(l+6,z-2,r-6,z+2,.201,dim(white,1.64),'PavingStones150',4.3)
   slab(x-2,t+6,x+2,z-2,.201,dim(white,1.64),'PavingStones150',4.3)
   slab(x-2,z+2,x+2,b-6,.201,dim(white,1.64),'PavingStones150',4.3)
   slab(l+13,z+7,x-7,b-15,.226,0x669a9a)
   for(let k=0;k<55;k++){
    let u=l+8+rnd()*(dx-16),v=t+9+rnd()*(dz-18)
    if(Math.abs(u-x)>4&&Math.abs(v-z)>4&&!(u<x-5&&v>z+5)){
     let rad=1.8+rnd()*2.3
     if(u>x+dx*.04-6.3&&u<x+dx*.36+6.3&&v<z-dz*.055+6.3&&v>z-dz*.385-6.3){rnd();continue}
     tree(u,v,rad,.19)
    }
   }
   kitlot('pavilhao_vidro',x+dx*.2,z-dz*.22,dx*.32,9.2,dz*.33,'公园')
  }else if(i>=8){
   const zone=i===8?'工场':'仓廊',a=dx-22
   for(let k=0;k<2;k++){
    let center=t+(k+.5)*dz*.5-4.8,w=a*(.79+rnd()*.2),d=dz*.5-24
    if((j+2*i+k)%4===0){
     let id=['galpao','oficina','pavilhao_arco'][j%3]
     kitlot(id,x-a*.12,center,Math.min(w*.65,d*1.29),id==='pavilhao_arco'?14:10,d,zone)
     kitlot('oficina',r-19,center,17,7,Math.min(23,d),zone)
    }else warehouse(x+(rnd()-.5)*4,center,w,d,9.7+rnd()*4,(j*3+k+i)%4,zone)
   }
  }else if(street||i===3||i===7){
   const zone=street?'沿街商住':'支街坊'
   for(let side of [-1,1]){
    const a=side<0?-pi/2:pi/2
    let n=Math.max(2,Math.round((dz-12)/(street?21.64:28.45))),sum=0,weights=Array.from({length:n},()=>.75+rnd()*.5)
    const total=weights.reduce((u,v)=>u+v,0),D=dx*.214;
    for(let k=0;k<n;k++){
     const w0=(dz-14)*weights[k]/total,w=w0-(street?.9:2.25),d=Math.min(23,D*(.82+rnd()*.212)),on=street&&((i===5&&side===-1)||(i===4&&side===1))
     const face=(side===-1?l:r)-side*(on?5.7+rnd()*.62:7.18+rnd()*1.33),X0=face-side*d/2,v=t+7+sum+w0/2
     let kind=choose([1,0,0,3,3,1]),floors=2+Math.floor(rnd()*(on?5:7))
     if(!k&&(j+i)%3===0){kind=2;floors=9+Math.floor(rnd()*7)}
     if(on&&j===4){floors=side===-1?[5,3,5,4,6][k]??4:4+k;kind=side===-1?[1,0,3,1,0][k]??0:k%3}
     block(X0,v,w,d,floors,a,kind,on||k===0||j%2===1,zone,core&&on,++serial);sum+=w0
    }
   }
   let centerGap=dx-2*(8.6+Math.min(23,dx*.214*1.04)),w=Math.min(30,centerGap-5.6)
   if(w>13){
    for(let k=0;k<2;k++){
     const v=z+(k-.5)*dz*.433
     if(k===1&&(j+i)%4===0)kitlot('predio_misto',x,v,w,19,Math.min(w,dz*.34),zone)
     else block(x,v,w,dz*.295,8+Math.floor(rnd()*8),k?0:pi,j%3===0?2:1,false,zone,false,++serial)
    }
   }
   for(let u of [x-2,x+3])tree(u,z,2.31,.165)
  }else{
   const zone=i===6||i===2?'商务塔群':'坡地住宅'
   const tall=zone==='商务塔群'
   for(let a of [-1,1])for(let k of [-1,1]){
    const u=x+a*dx*.233+(rnd()-.5)*4.26,v=z+k*dz*.246+(rnd()-.5)*3
    const w=dx*(.266+rnd()*.064),d=(.22+rnd()*.102)*dz
    if((j+i+(a===1?2:1)+(k===1?3:1))%5===0){
     kitlot(tall?'hotel':'predio_alto',u,v,Math.min(36,w),tall?41:39,Math.min(36,d),zone,k>0?0:pi)
    }else{
     const kind=tall&&(a===1||k===1)?2:1
     const n=Math.floor((tall?10:6)+rnd()*(tall?18:11)+(tall&&j<4?7:0))
     block(u,v,w,d,n,k>0?0:pi,kind,k===1&&tall,zone,false,++serial)
    }
   }
   layer='city';slab(l+7,z-dz*.035,r-7,z+dz*.035,.188,0x71864d)
   for(let u=l+10;u<r-9;u+=8.54)tree(u,z,2.43+rnd(),.188)
  }
  for(let s of [-1,1]){
   const xp=s===1?r-.76:l+.76
   const gap=i>=8?23.01:12.74
   for(let v=t+8,n=0;v<b-6;v+=gap,n++){
    if(n%3===0)lamp(xp,v,s)
    else{
     layer='detail';slab(xp-.61,v-.79,xp+.61,v+.79,.16,0x625445)
     tree(xp,v,1.57+rnd()*.86)
    }
   }
   if(core){
    layer='detail';rail(xp,z+5,13.72,9,s)
    kit('hidrante',xp,H(xp)+.15,b-3.6,.52,.91,.52)
    kit('bicicletario',xp-s*2.08,H(xp-s*2.08)+.15,t+7.05,2.6,1.06,1.37,pi/2)
   }
  }
  for(let s of [-1,1]){
   let z0=(s===1?b:t)-s*1.4
   for(let u=l+9;u<r-8;u+=i>=8?24:14.61)tree(u,z0,2.18+rnd()*.711)
  }
 }
}
function cityExtras(){
 layer='detail'
 for(let i=1;i<X.length-1;i++)for(let j=1;j<Z.length;j++){
  for(let s of [-1,1]){
   const a=Z[j-1]+WZ[j-1]/2+12,b=Z[j]-WZ[j]/2-7
   const x=X[i]+s*(WX[i]/2-2.18)
   const count=Math.floor(1+rnd()*3)
   for(let k=0;k<count;k++){
    let z=a+(b-a)*(k+.22+rnd()*.29)/count
    let bus=i===5&&j===5&&k===0&&s===-1||i===2&&j%3===0&&k===0
    if(i===5&&j===5&&s===1)continue
    if(i===7)continue
    kit(bus?'onibus':i>7?'caminhao':k%2?'carro_eletrico':'carro',x,H(x),z,bus?2.52:i>7?2.46:1.86,bus?3.12:i>7?3.34:1.52,bus?10.8:i>7?7.27:4.47,s>0?pi:0,choose([0xcfd4d1,0xf4ede0,0x932b25,0x334552,0x66928c,0x46525b]))
   }
  }
 }
 for(let j=1;j<Z.length-1;j++){
  for(let s of [-1,1]){
   let x=s*(WX[5]/2+1),z=Z[j]+s*(WZ[j]/2+2.24),y=H(x)+.15
   box(x,y,z,.153,5.85,.153,slate);box(x-s*2.69,y+5.61,z,5.42,.152,.153,slate)
   const u=x-s*4.52
   box(u,y+5.24,z,1.44,.55,.32,ink)
   for(let k=0;k<3;k++)box(u+(k-1)*.42,y+5.35,z+s*.164,.31,.32,.064,k===2?0x54e7bf:0x273637)
  }
 }
}
function overpass(){
 const p=z=>[234+4.08*sin(z*.013),3.666+Math.min(9.83,Math.min(530+z,530-z)*.057),z]
 const at=(z,m,h)=>{let q=p(z);q[0]+=m;q[1]+=h;return q}
 layer='city'
 for(let z=-530;z<530;z+=5){
  let y=p(z)[1],u=p(z)[0]
  const a=p(z),b=p(z+5)
  const section=(d,z,h)=>[p(z)[0]+d,p(z)[1]+h,z]
  const deck=(d,w,h,l,c)=>{
   const P=(s,v,t)=>section(d+w*s*.5,z+5*v,h+l*t)
   const A=P(-1,1,0),B=P(1,1,0),C=P(1,0,0),D=P(-1,0,0),U=P(-1,1,1),V=P(1,1,1),W=P(1,0,1),F=P(-1,0,1)
   if(w===13.25)statistics.deck.push([U,V,W,F].map(p=>p.map(Math.fround)));quad(U,V,W,F,c);quad(B,C,W,V,c);quad(D,A,U,F,c);quad(A,D,C,B,c)
   if(z===-530)quad(C,D,F,W,c)
   if(z===525)quad(A,B,V,U,c)
  }
  deck(0,13.25,0,.334,0x676c70);deck(0,10.93,-1.061,1.08,0xafb2ae)
  for(let m of [-6.47,0,6.47])deck(m,.43,.327,.984,0xbec0ba)
  layer='detail'
  for(let m of [-3.47,3.47])segment(at(z,m,.341),at(z+3,m,.341),.104,.014,white)
  for(let m of [-6.47,6.47])deck(m,.078,1.31,.17,steel)
  layer='city'
  if((z+550)%20===0&&y>6.55&&!Z.some((k,j)=>Math.abs(z-k)<WZ[j]/2+6.74)){
   box(u,4,z,2.1,y-5.73,2.31,0xbbbcb9,0,'Concrete034',3)
   box(u,y-1.73,z,10.9,.68,2.79,cement)
   statistics.overpass.push([u,z,y])
  }
  if(y<6.99){
   for(let s of [-1,1]){
    const f=(v,w)=>[p(v)[0]+s*5.36,w?p(v)[1]:3.96,v]
    let q=[f(z,0),f(z,1),f(z+5,1),f(z+5,0)];if(s<0)q.reverse()
    quad(...q,0x92999a)
   }
  }
 }
}
function waterfront(){
 layer='all'
 slab(633,-556,647,556,.15,0xcfcac4,'concrete_floor_worn_001',8)
 box(646,0,0,2.35,4.159,1112,0x9a978b,0,'Concrete034')
 box(646,1.4,0,2.56,.32,1112,0x514e45)
 outside()
 layer='city'
 for(let j=0;j<5;j++){
  let z=-456+213*j,w=j%2?129:78
  box(647+w/2,.03,z,w,4.11,77,0xb6b4a9,0,'Concrete034',9)
  for(let side of [-1,1]){
   box(647+w/2,4.14,z+side*38,w,.22,.63,cement)
   for(let i=0;i<w-7;i+=9){
    box(651+i,4.14,z+side*36,.42,.59,.48,ink)
    box(651+i,4.73,z+side*36,.61,.14,.55,honey)
   }
  }
  for(let i=0;i<(w>80?7:4);i++)for(let k=0;k<8;k++){
   for(let l=0,n=Math.floor(rnd()*4);l<n;l++){
    let x=662+i*15,u=z+(k-3.5)*4.1
    const tint=choose([0x973d2c,0x844a34,0xd5c899,0x3c626f,0x405d70,0x538889,0xa08456])
    box(x,4.14+l*2.58,u,12.16,2.58,2.46,dim(tint,1.45),0,'CorrugatedSteel009',2)
    layer='detail';for(let s of [-1,1])box(x,4.19+l*2.58,u+s*1.23,12.17,.099,.071,tint)
    layer='city'
   }
  }
  if(j<4)rail(644,z+106,129,73,1)
 }
 for(let i=0;i<2;i++){
  let x=899+i*210,z=-281+476*i
  box(x,.02,z,25,6.02,111,ink);box(x,5.81,z,25.04,.63,111,0xa44632)
  box(x,6.44,z+41,22,8.6,18,0xf3f0de);box(x,15.04,z+41,23,1.8,19,0x53626a);box(x,16.84,z+41,23.45,.59,19.5,cream)
  for(let j=0;j<6;j++)for(let k=0;k<5;k++)box(x+(k-2)*4,6.44,z-46+j*13.7,3.9,4.68,12,choose([0xb55943,0x52767d,0xc69955]))
 }
 layer='all'
 // Break the horizon with invented folded ridges. No real terrain data.
 for(let j=0;j<5;j++){
  const P=(n,k)=>{
   let t=n*pi/90,r=1680+j*345+153*sin(6*t+j)+63*sin(t*13+j*4)+k*97
   let h=132+63*sin(t*8+j)+60*cos(t*13+j*2)+13*sin(t*23)+42*j
   h*=Math.min(1,Math.max(0,(.97-cos(t))/.42))
   return [r*cos(t),k===0?-8:(h*(k/4)+14*sin(t*13+k))*clamp((.89-cos(t))/.51,0,1)-1,r*sin(t)]}
  for(let n=0;n<180;n++)for(let k=0;k<4;k++){
   const a=P(n,k),b=P(n+1,k),c=P(n+1,k+1),d=P(n,k+1)
   quad(a,b,c,d,dim([0x637961,0x708476,0x788588,0x818889,0x81979d][j],.87+art()*.19))
  }
 }
 const ocean=new T.Mesh(new T.PlaneGeometry(20000,20000),new T.ShaderMaterial({
 vertexShader:'varying vec3 P;void main(){P=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}',
 fragmentShader:`varying vec3 P;
 float swell(vec2 v){return sin(v.x*1.87+cos(v.y*1.2))*cos(v.y*.81+sin(v.x*.1));}
 void main(){vec3 D=normalize(cameraPosition-P);vec2 p=P.xz;
 float a=swell(p)+.53*swell(p*2.)+.42*swell(p*4.1);
 float g=pow(1.-max(0.,D.y),3.);
 vec3 color=mix(vec3(.024,.165,.195),vec3(.33,.55,.63),.14+.78*g+.07*a);
 color+=vec3(.52,.48,.37)*smoothstep(1.5,1.89,a);
 gl_FragColor=vec4(mix(color,vec3(.675,.778,.788),smoothstep(580.,2560.,length(P-cameraPosition)*.77)),1.);
 #include <colorspace_fragment>
 }`}))
 ocean.rotation.x=-pi*.5;scene.add(ocean)
}
function build(){
 roads();allot();cityExtras();life();overpass();waterfront()
 Object.keys(buf).forEach(finish)
 statistics.paving={}
 statistics.materialFaces={}
 for(const obj of scene.children){
  const m=obj.userData.surface
  if(m)statistics.materialFaces[m]=(statistics.materialFaces[m]||0)+obj.geometry.index.count/3
 }
 for(const obj of scene.children){
  const k=obj.userData.surface
  if(!['asphalt_02','walk','concrete_floor_worn_001'].includes(k)||obj.userData.tag!=='all')continue
  let p=obj.geometry.attributes.position.array,a=statistics.paving[k]??=[]
  for(let i=0;i<p.length;i+=12)a.push(Array.from(p.slice(i,i+12)))
 }
}
function outside(){
 // Sculpted grass and cliff skirt beyond the measuring rectangle.
 layer='all'
 const offset=(x,z)=>Math.max(Math.abs(z)-556,-622-x,0)
 function point(x,z){
  let u=offset(x,z),r=Math.min(1,u/400),m=41+24*cos(.015*x+.011*z)+13*sin(.037*z-.023*x)+7*cos(.053*z-.061*x)+73*sin(.0043*x+.002*z)
  let y=H(Math.max(-622,x))+r*(m+52)+.04-2.34*Math.min(1,u/70)
  let c=Math.min(1,(Math.abs(z)-556)/260)
  if(x>395&&c>0){y-=c*(x-395)*.3;x+=c*(.5+.5*sin(z*.013))*Math.max(0,x-395)}
  return [x,y,z]
 }
 const ends=[-622,...Array.from({length:32},(_,i)=>-590+i*38).filter(x=>x<647),647]
 for(let x=-664;x>-2100;x-=42)ends.unshift(x)
 let zs=[-556,...Array.from({length:28},(_,i)=>-540+40*i),556]
 for(let k=1;k<=39;k++){zs.push(556+37*k);zs.unshift(-556-37*k)}
 for(let i=1;i<ends.length;i++)for(let j=1;j<zs.length;j++){
  let x=ends[i-1],z=zs[j-1],u=ends[i],v=zs[j]
  if(x>=-622&&z>=-556&&v<=556)continue
  const a=point(x,v),b=point(u,v),c=point(u,z),d=point(x,z)
  quad(a,b,c,d,dim(0x587444,.89+.11*sin(z*.003+x*.003)), 'plain')
  let dist=offset(x,z)
  if(dist>19&&dist<520&&x<590){
   for(let n=0;n<6;n++){
    const X=x+(u-x)*art(),Z=z+(v-z)*art(),p=point(X,Z)
    if(p[1]<2)continue
    let r=(art()*9+12)
    front(p[0],p[1]-4,p[2],r*1.99,r*1.83,0x57724a,art()*6,'crowns')
    front(p[0],p[1]-4,p[2],r*1.9,r*1.71,0x54704b,art()*6,'crowns')
   }
  }
 }
}
// Stepped, faceted office anchors. Their footprint stays within the assigned lot.
function lanternTower(x,z,w,d,h,y,serial,col){
 const count=serial%3===0?20:8
 function ring(Y,s){
  return Array.from({length:count},(_,j)=>{
   let t=(j+.5)*2*pi/count,xx=cos(t),zz=sin(t)
   let k=count===20?.87:.55
   return [x+.496*w*s*Math.sign(xx)*Math.pow(Math.abs(xx),k),Y+y,z+.496*d*s*Math.sign(zz)*Math.pow(Math.abs(zz),k)]})
 }
 const at=(v,j)=>v[j%count]
 const band=(u,v,c,m='plain',floors=1)=>{
  for(let i=0;i<count;i++){
   let a=at(u,i),b=at(u,i+1)
   quad(b,a,at(v,i),at(v,i+1),c,m,Math.max(1,Math.round(Math.hypot(a[0]-b[0],a[2]-b[2])/2.8))/8,floors/8,i/8,0)
  }
 }
 const disk=(y0,s)=>{
  let u=ring(y0,s)
  for(let i=0;i<count;i++)quad(at(u,i+1),at(u,i),[x,y+y0,z],[x,y+y0,z],hat)
 }
 layer='city'
 band(ring(0,.91),ring(7.2,.91),dim(hat,.71),'win2',2);disk(7.2,1)
 band(ring(7.16,1),ring(7.89,1),cement);disk(7.89,1)
 const n=serial%2?4:3
 let s=1
 for(let k=0;k<n;k++){
  let a=7.89+k*(h-7.89)/n,b=7.89+(k+1)*(h-7.89)/n
  let v=s-(count===20?.067:.024)
  const P=ring(a,s),Q=ring(b-.7,v)
  band(P,Q,k%2?0xd7ebe9:0xcde1ea,'win2',Math.round((b-a)/3.67))
  band(ring(b-.7,v+.014),ring(b,v+.014),k===n-1?cream:col)
  disk(b,v+.014)
  for(let i=0;i<count;i++)if(count===8||i%2===0)segment(P[i],Q[i],.29,.1,cream)
  s=v-.063
 }
 band(ring(h,s*.83),ring(h+4,s*.83),slate);disk(h+4,s*.83)
 box(x,y+h+4,z,2,1.89,2,hat)
}
function life(){
 const rand=randseed(842)
 const pt=(x,y,z,rx,ry,rz,tint,n=7)=>{
  const P=(i,j)=>{
   const a=2*pi*i/n,b=(j*.25-.5)*pi
   return [x+cos(a)*rx*cos(b),y+ry*sin(b),z+sin(a)*rz*cos(b)]
  }
  for(let i=0;i<n;i++)for(let j=0;j<4;j++)quad(P(i+1,j),P(i,j),P(i,j+1),P(i+1,j+1),tint)
 }
 layer='detail'
 function walker(x,z,size,s,tone){
  let y=H(x)+.15
  const loc=(j,h,d)=>[x+size*j,y+h*size,z+s*size*d]
  const skin=0xb48364,legs=rand()>.5?0x304155:0x493f3a
  const T=[0xc9643b,0x374657,0xccb896,0x799097,0xe4dfd0,0x57838a,0x6a4e47][tone%7]
  for(let f of [-1,1]){
   let stride=f*(.135+.057*rand())
   let foot=loc(f*.1,.063,stride),knee=loc(f*.1,.451,stride*.55+.058)
   pt(...foot,.081,.063*size,.14,0x302e2d,5)
   segment(foot,knee,.124,.15,legs);segment(knee,loc(f*.097,.878,0),.154,.127,legs)
   const elbow=loc(.218*f,1.126,-stride*.61)
   segment(elbow,loc(.192*f,1.323,.003),.107,.103,T)
   segment(loc(.198*f,.842,-stride),elbow,.093,.09,T)
   pt(...loc(.198*f,.816,-stride),.055,.085,.062,skin,5)
  }
  pt(...loc(0,1.151,0),.243*size,.377*size,.162*size,T)
  pt(...loc(0,1.586,.021),.135*size,.169*size,.128*size,skin,7)
  pt(...loc(0,1.651,-.008),.143*size,.131*size,.136*size,0x322e29,7)
  if(s<0&&tone%2===0){pt(...loc(0,1.194,-.151),.195,.24,.107,ink);box(x,y+1.134*size,z+.26,.24,.028,.023,0xaf8353)}
  if(tone%3===1)box(x+.232*size,y+.516*size,z-.081,.145,.286,.232,0xc79b66)
 }
 for(let [x,z,f,n] of [[11.62,9,-1,0],[11.89,-4,1,6],[11.64,-5.4,1,1],[10.87,-19,-1,3],[11.16,-33,-1,2],[-11.71,2,-1,6],[-11.26,6,1,1],[-12,-19,1,5],[-11.2,-22,1,0],[-11.91,-32,-1,2],[-11.24,-40,1,4],[-11.3,-49,-1,1]])walker(x,z,.94+.09*rand(),f,n)
 for(let i=0;i<32;i++){
  let z=Z[2+i%4]+WZ[2+i%4]/2+10+rand()*47
  let x=i%2?120.41:-120.25
  walker(x,z,.94+.07*rand(),i%3?1:-1,i)
 }
 for(let u of [-1,1]){
  for(let z of [-49.3,-27.6,-15.97,11.74,14.3]){
   let x=u*9.24,y=H(x)+.15
   box(x,y,z,.814,.412,1.68,0x83796a,0,'Concrete034',1.4)
   box(x,y+.41,z,.858,.066,1.74,cement)
   box(x,y+.475,z,.784,.01,1.68,0x4b4134)
   for(let j=0;j<12;j++){
    let X=x+.44*(rand()-.5),Z=z+(rand()-.5)*1.36
    for(let i=0;i<3;i++)front(X,y+.448,Z,.69,.43+rand()*.21,dim(0x6b8e3d,.64+rand()*.64),1.05*i,'crowns')
    pt(X,y+.74+rand()*.202,Z,.051,.042,.052,rand()>.55?0xffdeb0:0xe67751,5)
   }
  }
 }
 for(let k=0;k<3;k++){
  let u=9.37,z=-2.62+k*.67,y=H(u)+.15
  box(u,y,z,.11,.773,.11,steel);box(u,y+.65,z,.114,.056,.114,cream)
 }
 for(let s of [-1,1]){
  const X=s*8.07
  for(let z=-60;z<28;z+=9){
   slab(X-.158,z,X+.158,z+.83,.022,ink)
   for(let i=0;i<9;i++)slab(X-.153,z+i*.09,X+.153,z+.03+i*.09,.026,steel)
  }
 }
 // Fine front-truck components for the particular loading facade.
 for(let [id,x,z,_,h] of statistics.support)if(id==='caminhao'&&x>397&&x<498&&z>13&&z<25){
   const y=4.165
   box(x,y+.824,z+4.245,1.728,.475,.062,ink)
   for(let k=0;k<4;k++)box(x,y+.844+k*.127,z+4.28,1.66,.031,.02,steel)
   box(x,y+.497,z+4.265,.547,.19,.048,0x284e6b)
   box(x,y+1.719,z+4.155,2.156,1.038,.059,0x345164,0,'shine')
   for(let k of [-1,1]){
    box(x+1.21*k,y+2.44,z+3.91,.42,.054,.058,ink)
    box(x+1.394*k,y+1.977,z+3.91,.186,.492,.144,slate)
    box(x+k*.51,y+1.69,z+4.192,.752,.037,.029,ink)
   }
  }
}
