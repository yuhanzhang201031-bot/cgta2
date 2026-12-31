// Convair F-106A visual service bay. The body loft is still isolated in the
// builder's paint bucket here. Open the actual skin, preserving shared edges.
// Local dimensions in metres are artwork estimates, not engineering data.
import * as T from 'three';

const width=.516, fold=.258, roof=-.292;

const point=(x,y,z)=>new T.Vector3(x,y,z);
const box=(b,x,y,z,w,h,d,c)=>b.add('dark',new T.BoxGeometry(w,h,d).translate(x,y,z),c);

export function bay12(group,B,{near,zN,Lb,cylBetween}){
 const yAt=x=>-.995+.131*Math.pow(Math.abs(x)/width,near?2.76:1);
 const shell=B.map.get('paint').at(-1), p=shell.attributes.position;
 // Same lattice convention as loft(): the bottom meridian is at 3/4 turn.
 const rows=near?60:14, radial=near?32:12, pitch=radial+1, mid=radial*3/4, half=near?4:1;
 if(p.count!==(rows+1)*pitch+1 || shell.index.count!==rows*radial*6+radial*3)
   throw new Error('F106 body topology changed; recheck service aperture');
 const front=zN-Lb*.338, aft=zN-Lb*.584, length=front-aft, z=(front+aft)/2;
 const nearest=target=>{
   let best=0;
   for(let i=1;i<=rows;i++)if(Math.abs(p.getZ(i*pitch)-target)<Math.abs(p.getZ(best*pitch)-target))best=i;
   return best;
 };
 const start=nearest(front), end=nearest(aft);
 // Straight longitudinal hinges. Move both boundary rings to exact stations
 // in each LOD, leaving the neighbouring rows as fairings.
 for(let i=start;i<=end;i++){
  const zi=i===start?front:i===end?aft:p.getZ(i*pitch);
  for(let j=0;j<=radial;j++)p.setZ(i*pitch+j,zi);
  for(let j=-half;j<=half;j++){
    const x=j*width/half;
    p.setXYZ(i*pitch+mid+j,x,yAt(x),zi);
  }
 }
 const keep=[];
 for(let j=0;j<shell.index.count;j+=6){
   const row=Math.floor(j/(6*radial)), col=j/6%radial;
   if(row>=start&&row<end&&col>=mid-half&&col<mid+half)continue;
   for(let k=j;k<Math.min(j+6,shell.index.count);k++)keep.push(shell.index.getX(k));
 }
 shell.setIndex(keep);shell.computeVertexNormals();
 const tub=new T.Group();tub.name='f106-service-liner';group.add(tub);
 const well=new B.constructor(B.ctx);
 const bar=(b,a,v,r,c)=>b.add('dark',cylBetween(a,v,r,r,near?8:5),c);
 box(well,0,roof+.012,z,width*2,.024,length,0x414e51);
 for(const side of [-1,1]){
  const x=width*side;
  box(well,x+side*.009,(roof+yAt(x))/2,z,.018,roof-yAt(x),length,0x667877);
  // Bulkhead lower rim follows the same section as the aperture.
  const tz=side>0?front:aft, wall=[];
  for(let j=-half;j<half;j++){
   const a=width*j/half,b=width*(j+1)/half;
   const A=point(a,yAt(a),tz),D=point(b,yAt(b),tz),U=point(a,roof,tz),V=point(b,roof,tz);
   wall.push(...(side>0?[A,U,D,D,U,V]:[A,D,U,D,V,U]));
  }
  well.add('dark',new T.BufferGeometry().setFromPoints(wall),0x536461);
  if(near){
    for(const r of [.34,.39]){
      const u=side*r;
      bar(well,point(u,roof-.079,aft+.042),point(u,roof-.079,front-.042),.012,r>.36?0xb38a50:0xbac2bb);
    }
    for(const f of [.055,.174,.306,.469,.53,.694,.826,.945]){
      const t=aft+length*f;
      box(well,x-side*.019,-.552,t,.038,.498,.042,0x96a19b);
      box(well,side*.363,roof-.052,t,.16,.091,.033,0x818d87);
      box(well,x-side*.056,-.692,t,.036,.068,.099,0x42484a);
    }
    for(const f of [.133,.348,.653,.867]){
      const t=aft+length*f;
      box(well,side*.187,roof-.016,t,.189,.032,.539,0x293436);
      box(well,side*.187,roof-.038,t,.149,.012,.448,0x647370);
    }
  }
  let parent=group, origin=point(0,0,0);
  for(const outer of [true,false]){
    const hinge=side*(outer?width:fold), tip=outer?side*fold:0;
    const pivot=new T.Group(), anchor=point(hinge,yAt(hinge),z);
    pivot.name='f106-'+(outer?'upper':'lower')+'-'+side;
    pivot.userData={role:'payloadDoor',side:side*(outer ? .81 : .93)};
    pivot.position.subVectors(anchor,origin);parent.add(pivot);
    const leaf=new B.constructor(B.ctx), strips=near?2:1, paint=[],inside=[];
    const quad=(a,b,c,d)=>{
      paint.push(a,b,d,b,c,d);
      const lift=v=>v.clone().add(point(0,.018,0));
      inside.push(lift(a),lift(d),lift(b),lift(b),lift(d),lift(c));
      for(const [u,v] of [[a,b],[b,c],[c,d],[d,a]])
        inside.push(u,lift(u),v,v,lift(u),lift(v));
    };
    const lo=Math.min(hinge,tip), hi=Math.max(hinge,tip);
    const xy=(u,t)=>point(u,yAt(u),t);
    for(let j=0;j<strips;j++){
      const a=lo+(hi-lo)*j/strips,b=lo+(hi-lo)*(j+1)/strips;
      quad(xy(a,aft),xy(b,aft),xy(b,front),xy(a,front));
    }
    leaf.add('paint',new T.BufferGeometry().setFromPoints(paint),undefined,true);
    leaf.add('dark',new T.BufferGeometry().setFromPoints(inside),0x7a8987);
    bar(leaf,xy(hinge,aft),xy(hinge,front),.008,0x364042);
    if(!outer&&side>0)bar(leaf,xy(0,aft),xy(0,front),.006,0x34383b);
    if(near){
      const at=(u,h,t)=>{const x=hinge+(tip-hinge)*u;return point(x,yAt(x)+h,t)};
      for(const u of [.14,.86])bar(leaf,at(u,.028,aft+.018),at(u,.028,front-.018),.012,0xa4ada6);
      for(const f of [.02,.103,.193,.299,.381,.482,.518,.619,.701,.807,.897,.98]){
        const t=aft+length*f;
        bar(leaf,at(.09,.033,t),at(.91,.033,t),.014,0xc1c8c2);
        bar(leaf,at(0,0,t-.036),at(0,0,t+.036),.015,0x6b7475);
      }
    }
    leaf.build(pivot);
    for(const m of pivot.children)m.geometry.translate(-anchor.x,-anchor.y,-anchor.z);
    parent=pivot;origin=anchor;
  }
 }
 for(const f of (near?[.024,.174,.306,.469,.53,.694,.826,.976]:[.478,.522]))
   box(well,0,roof-.024,aft+length*f,width*2,.048,.044,0x96a29f);
 well.build(tub);
}

// Canberra B.2. Replace only the closed-bay strips and four pairs of pads
// from world.js. Retain the circumferential joints outside the aperture.
const noseEdge=5.559,tailEdge=12.311;
export function oldCanberraSeam(ex){
 if(ex.kind==='box')return ex.at[0]===.388&&ex.at[1]===-.873;
 if(ex.kind!=='cyl'||ex.color!==0x434b51)return false;
 const [x,y,d]=ex.from, t=ex.to[2];
 if(d!==t)return d>=noseEdge-1e-5&&t<=tailEdge+1e-5;
 return (Math.abs(d-noseEdge)<1e-5||Math.abs(d-tailEdge)<1e-5)&&y<0&&x<.76;
}

export function canberra12(group,B,{near,Ei,cylBetween}){
 const shell=B.map.get('paint').at(-1),p=shell.attributes.position;
 const rows=near?60:14,n=near?32:12,step=n+1,mid=n*3/4,half=near?5:2;
 if(p.count!==(rows+1)*step+2||shell.index.count!==(rows+1)*n*6)
   throw Error('Canberra B.2 loft changed, check belly opening');
 const front=Ei(noseEdge),aft=Ei(tailEdge),length=front-aft,z=(front+aft)/2;
 const w=.754,h=-.515,top=-.131;
 const profile=u=>-.937+.422*(.73*u*u+.27*u**4);
 const rim=(u,t,dy=0)=>point(w*u,profile(u)+dy,t);
 const closest=t=>{
   let j=0;
   for(let i=1;i<=rows;i++)if(Math.abs(p.getZ(i*step)-t)<Math.abs(p.getZ(j*step)-t))j=i;
   return j;
 };
 const first=closest(front),last=closest(aft);
 const keep=[];
 for(let i=0;i<=rows;i++){
   if(i>=first&&i<=last){
     const t=i===first?front:i===last?aft:p.getZ(i*step);
     for(let j=0;j<=n;j++)p.setZ(i*step+j,t);
     for(let j=-half;j<=half;j++)p.setXYZ(i*step+mid+j,w*j/half,profile(j/half),t);
   }
   // Last row contains the two circular end caps.
   for(let j=0;j<n;j++){
     if(i>=first&&i<last&&Math.abs(j+.5-mid)<half)continue;
     for(let k=0;k<6;k++)keep.push(shell.index.getX((i*n+j)*6+k));
   }
 }
 shell.setIndex(keep);shell.computeVertexNormals();
 const tub=new T.Group();tub.name='canberra-liner';group.add(tub);
 const bucket=()=>new B.constructor(B.ctx),well=bucket();
 const bar=(b,a,v,r,c)=>b.add('dark',cylBetween(a,v,r,r,near?8:5),c);
 const plate=(a,b,c,d)=>new T.BufferGeometry().setFromPoints([a,b,d,b,c,d]);
 const lined=(b,a,v,c,d,tint)=>b.add('dark',plate(a,v,c,d),tint);
 box(well,0,top+.015,z,2*w,.03,length,0x394344);
 const frames=[.019,.106,.195,.282,.391,.478,.522,.609,.718,.805,.894,.981];
 for(const s of [-1,1]){
   const x=s*w,t=s>0?front:aft;
   box(well,x+s*.009,(top+h)/2,z,.018,top-h,length,0x687264);
   for(let j=-half;j<half;j++){
     const a=s*j/half,b=s*(j+1)/half;
     lined(well,rim(a,t),point(a*w,top,t),point(b*w,top,t),rim(b,t),0x5b655c);
   }
   if(near){
     for(const r of [.54,.61]){
       const q=s*r;
       bar(well,point(q,top-.083,aft+.021),point(q,top-.083,front-.021),.014,r>.6?0xb5aca0:0x98734a);
     }
     for(const f of frames){
       const u=aft+f*length;
       box(well,x-s*.023,-.301,u,.046,.342,.057,0xa2ac9a);
       box(well,s*.582,top-.068,u,.16,.073,.032,0x859281);
       box(well,x-s*.036,-.436,u,.072,.07,.102,0x454e49);
     }
     for(const f of [.117,.364,.636,.883]){
       const u=aft+f*length;
       box(well,s*.286,top-.014,u,.381,.028,1.28,0x222e30);
       box(well,s*.286,top-.031,u,.336,.012,1.21,0x647065);
     }
   }
   const door=new T.Group(),leaf=bucket();
   door.name='canberra-leaf-'+s;door.userData={role:'payloadDoor',side:s*.6875};
   door.position.set(x,h,z);group.add(door);
   const lo=s<0?-1:0,th=.022;
   for(let j=0;j<half;j++){
     const a=lo+j/half,b=lo+(j+1)/half;
     // Intermediate axial rows keep the livery continuous across long doors.
     for(let i=first;i<last;i++){
       const u=p.getZ((i+1)*step),v=p.getZ(i*step);
       leaf.add('paint',plate(rim(a,u),rim(b,u),rim(b,v),rim(a,v)),undefined,true);
     }
     lined(leaf,rim(a,aft,th),rim(a,front,th),rim(b,front,th),rim(b,aft,th),0x77847b);
     lined(leaf,rim(a,aft),rim(a,aft,th),rim(b,aft,th),rim(b,aft),0x495650);
     lined(leaf,rim(a,front),rim(b,front),rim(b,front,th),rim(a,front,th),0x495650);
   }
   for(const a of [lo,lo+1]){
     const u=a===lo?aft:front,v=a===lo?front:aft;
     lined(leaf,rim(a,u),rim(a,v),rim(a,v,th),rim(a,u,th),0x3c4946);
   }
   bar(leaf,rim(s,aft),rim(s,front),.011,0x263231);
   if(s>0)bar(leaf,rim(0,aft),rim(0,front),.007,0x253031);
   if(near){
     for(let j=1;j<15;j++){
       const a=s*j/15;
       bar(leaf,rim(a,aft+.018,.033),rim(a,front-.018,.033),.011,0xa9b3a7);
     }
     for(const f of frames){
       const u=aft+length*f;
       bar(leaf,rim(s,u-.065),rim(s,u+.065),.022,0x89938c);
       if(f===frames[0]||f===frames.at(-1)||Math.abs(f-.5)<.03){
         for(let j=0;j<half;j++)bar(leaf,rim(s*j/half,u,.046),rim(s*(j+1)/half,u,.046),.018,0xc2c9b7);
       }
     }
   }
   leaf.build(door);
   for(const m of door.children)m.geometry.translate(-x,-h,-z);
 }
 for(const f of near?frames:[.478,.522])
   box(well,0,top-.024,aft+length*f,2*w,.048,.047,0x9eab99);
 well.build(tub);
}
