// Shape vocabulary for static miniatures. All coordinates are unitless.
export const cream=0xfff3d6, black=0x192532, alloy=0x9aabb0, rim=0xe0eae9, ink=0x22384a,
  rubber=0x202730, glass=0x1c495f, red=0xe53928, gold=0xf8b442, sides=[-1,1];
const TAU=Math.PI*2, sp=(n,e)=>Math.sign(n)*Math.pow(Math.abs(n),e), lerp=(a,b,f)=>a+(b-a)*f;
const V=(a,b)=>a.map((x,i)=>x-b[i]), add=(a,b)=>a.map((x,i)=>x+b[i]);
const cross=([a,b,c],[d,e,f])=>[b*f-c*e,c*d-a*f,a*e-b*d], len=a=>Math.hypot(...a);
const unit=a=>a.map(x=>x/(len(a)||1)), times=(v,n)=>v.map(x=>x*n);
const darken=(hex,k)=>[16,8,0].reduce((h,i)=>h+(Math.round(((hex>>i)&255)*k)<<i),0);

export function studio(T,far) {
  const batches=new Map(),colors=new Map();
  // Accumulate one draw per surface finish. Creases are split before averaging.
  function surface(v,faces,paint,finish='lacquer',crease=.56) {
    const normals=v.map(()=>[]),tri=[];
    faces.forEach((f,i)=>{
      for(let j=2;j<f.length;j++){
        const idx=[f[0],f[j-1],f[j]], [a,b,c]=idx.map(k=>v[k]);
        const n=cross(V(b,a),V(c,a));
        if(len(n)<1e-9)continue;
        const u=unit(n), col=typeof paint==='function'?paint(a,b,c,i):paint;
        tri.push({idx,u,col});for(const k of idx)normals[k].push(u);
      }
    });
    for(const {idx,u,col} of tri){
      const [hex,kind]=Array.isArray(col)?col:[col,finish];
      const key=far?'lacquer':kind;
      if(!batches.has(key))batches.set(key,{p:[],n:[],c:[]});
      const buf=batches.get(key);
      if(!colors.has(hex))colors.set(hex,new T.Color(hex).toArray());
      for(const k of idx){
        const avg=far?u:unit(normals[k].reduce((s,t)=>t[0]*u[0]+t[1]*u[1]+t[2]*u[2]>crease?add(s,t):s,[0,0,0]));
        buf.p.push(...v[k]);buf.n.push(...avg);buf.c.push(...colors.get(hex));
      }
    }
  }
  function pack(name){
    const root=new T.Group();root.name=name;
    for(const [finish,{p,n,c}] of batches){
      const geo=new T.BufferGeometry();
      for(const [a,b] of [['position',p],['normal',n],['color',c]])
        geo.setAttribute(a,new T.Float32BufferAttribute(b,3));
      geo.computeBoundingBox();geo.computeBoundingSphere();
      const [metalness,roughness]=({lacquer:[.13,.48],silver:[.46,.31],glass:[.27,.17],matte:[.02,.82]})[finish];
      const mat=new T.MeshStandardMaterial({vertexColors:true,roughness,metalness,side:T.DoubleSide});
      const mesh=new T.Mesh(geo,mat);mesh.name=name+'-'+finish;
      mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);
    }
    return root;
  }
  function skin(rows,col,finish,cap=true,reverse=false){
    const n=rows[0].length, v=rows.flat(),idx=[];
    for(let i=0;i<rows.length-1;i++)for(let j=0;j<n;j++){
      const a=i*n+j,b=i*n+(j+1)%n;idx.push([a,a+n,b+n,b]);
    }
    if(cap){
      const edge=(s)=>Array.from({length:n},(_,i)=>s+i);
      idx.push(edge(0),edge(v.length-n).reverse());
    }
    if(reverse)idx.forEach(f=>f.reverse());
    surface(v,idx,col,finish);
  }
  function path(points,radius,color,finish='silver',n=far?4:7){
    let t;const rows=points.map((p,i)=>{
      const axis=unit(V(points[Math.min(i+1,points.length-1)],points[Math.max(i-1,0)]));
      const b=unit(cross(axis,t|| (Math.abs(axis[1])>.9?[1,0,0]:[0,1,0])));
      t=unit(cross(b,axis));
      return Array.from({length:n},(_,j)=>{
        const a=j*TAU/n,r=Array.isArray(radius)?radius[i]:radius;
        return add(p,add(times(t,Math.cos(a)*r),times(b,Math.sin(a)*r)));
      });
    });
    skin(rows,color,finish,true,true);
  }
  function rod(a,b,r,c=ink,f){path([a,b],r,c,f)}
  function ball([x,y,z],[rx,ry,rz],c,f,detail=far?6:14){
    const m=detail>>1;
    const rows=Array.from({length:m+1},(_,j)=>{
      const a=(j/m-.5)*Math.PI;
      return Array.from({length:detail},(_,k)=>[x+rx*Math.cos(a)*Math.cos(TAU*k/detail),
        y+ry*Math.cos(a)*Math.sin(TAU*k/detail),z-rz*Math.sin(a)]);
    });skin(rows,c,f,false);
  }
  // Each profile is a sequence of [longitudinal position, half width, floor, roof].
  function hull(profile,color,belly,exp=.84,x=0,finish='lacquer'){
    const n=far?8:24;
    function sample(z){
      let i=1;while(i<profile.length-1&&profile[i][0]>z)i++;
      const a=profile[i-1], b=profile[i];
      return a.map((v,j)=>lerp(v,b[j],Math.min(1,Math.max(0,(a[0]-z)/(a[0]-b[0])))));
    }
    function point(s,z,h,d=0){
      const [,w,b,t]=sample(z), u=Math.min(.999,Math.abs(h));
      return [x+s*(d+w*(1-u**(2/exp))**(exp/2)),(b+t)/2+h*(t-b)/2,z];
    }
    const rows=profile.map(([z,w,b,t])=>Array.from({length:n},(_,i)=>{
      const p=TAU*i/n;
      return [x+w*sp(Math.cos(p),exp),(b+t)/2+(t-b)*sp(Math.sin(p),exp)/2,z];
    }));
    skin(rows,(a,b,c,i)=>{
      const z=(a[2]+b[2]+c[2])/3,j=i%n;
      if(i<(profile.length-1)*n&&j>=Math.ceil(n*.55)&&j<Math.floor(n*.95))return belly;
      return typeof color==='function'?color(z,i):color;
    },finish);
    // Patches follow the cross-section and stop at every change in the profile.
    function patch(front,rear,bottom,top,col,d=.005,finish='lacquer',segments=1) {
      const cuts=[front,...profile.map(p=>p[0]).filter(z=>z<front&&z>rear),rear];
      const interp=(p,z)=>Array.isArray(p)?lerp(...p,(front-z)/(front-rear)):p;
      for(const s of sides) {
        const verts=[],faces=[];
        cuts.forEach((z,i)=>{
          for(let j=0;j<=segments;j++){
            const h=lerp(interp(bottom,z),interp(top,z),j/segments);
            verts.push(point(s,z,h,d));
            const a=i*(segments+1)+j;
            if(i&&j)faces.push([a-segments-2,a-1,a,a-segments-1]);
          }
        });
        surface(verts,faces,col,finish);
      }
    }
    function pane(front,rear,b,t,frame=rim){
      const width=front-rear;
      if(!far)patch(front+.017,rear-.017,b-.033,t+.032,frame,.018,'silver',4);
      patch(front,rear,b,t,glass,.024,'glass',far?2:5);
      if(!far&&width>.16)patch(front-.015,rear+.015,t-.067,t-.026,0x72a7b6,.031);
    }
    function row(start,step,count,width,b=.0,t=.36){
      for(let i=0;i<count;i++){
        const z=start-step*i;
        if(far)patch(z,z-width,b,t,glass,.016);else pane(z,z-width,b,t);
      }
    }
    function band(front,rear,low,high,col,d=.009){
      patch(front,rear,low,high,col,d,'lacquer',far?3:4);
    }
    function screen(front,rear,breaks){
      const zs=[front,...profile.map(p=>p[0]).filter(z=>z<front&&z>rear),rear], n=far?6:16;
      const at=(i,z)=>{
        const a=.22+(Math.PI-.44)*i/n,[,w,b,t]=sample(z);
        return [x+(w+.009)*sp(Math.cos(a),exp),(b+t)/2+((t-b)/2+.012)*sp(Math.sin(a),exp),z];
      };
      const v=[],faces=[];
      zs.forEach((z,j)=>{for(let i=0;i<=n;i++){
        v.push(at(i,z));const k=j*(n+1)+i;
        if(i&&j)faces.push([k-n-2,k-1,k,k-n-1]);
      }});
      surface(v,faces,glass,'glass');
      if(far)return;
      for(const z of [front,rear,...breaks])path(Array.from({length:n+1},(_,i)=>at(i,z)),.013,rim);
      for(const i of [0,4,8,12,16])path(zs.map(z=>at(i,z)),.012,alloy);
    }
    return {point,patch,band,pane,row,screen};
  }
  // span, top or bottom baseline, leading and trailing edges, half thickness.
  let mainWing,verticalTail;
  // Project the two-colour markings back onto the local sculpted surface.
  function foil(profile,col,under,tip,vertical=false,origin=0,detail=true){
    const crossSection=far?[[0,0],[.3,1],[1,0],[.3,-.6]]:
      [[0,0],[.025,.5],[.11,.84],[.29,1],[.54,.79],[.73,.51],[.765,.45],[.985,.08],[1,0],[.765,-.28],[.4,-.51],[.14,-.52],[.025,-.29]];
    const p=profile, end=p.at(-1)[0], n=crossSection.length;
    const height=(a,z)=>{
      let k=1;
      while(k<p.length-1&&p[k][0]<a)k++;
      const f=(a-p[k-1][0])/(p[k][0]-p[k-1][0]);
      const [,y,l,r,w]=p[k-1].map((v,j)=>lerp(v,p[k][j],f));
      const q=Math.min(1,Math.max(0,(l-z)/(l-r)));
      let m=1;while(crossSection[m][0]<q)m++;
      const [t1,h1]=crossSection[m-1],[t2,h2]=crossSection[m];
      return y+w*lerp(h1,h2,(q-t1)/(t2-t1));
    };
    if(vertical)verticalTail={origin,height};else if(detail)mainWing=height;
    const convert=(s,a,y,z)=>vertical?[origin+y,a,z]:[s*a,y,z];
    for(const s of vertical?[1]:sides) {
      const rows=p.map(([a,y,z,q,t])=>crossSection.map(([u,h])=>convert(s,a,y+h*t,lerp(z,q,u))));
      skin(rows,(a,b,c,i)=>{
        const k=Math.floor(i/n),j=i%n;
        if(k>=p.length-1)return tip||col;
        if(tip&&p[k][0]>=end*.84)return tip;
        if(!far&&detail&&j===5)return darken(col,.64);
        if(!far&&detail&&j===0)return [alloy,'silver'];
        if(!vertical&&j>=(far?2:8))return under;
        return !far&&k%2&&detail?darken(col,.974):col;
      },undefined,true,vertical||s===-1);
      if(!far&&detail&&!vertical) {
        for(const [a,y,z,q,t] of p.slice(1,-2)){
          if(a<.55)continue;
          path(crossSection.slice(1,8).map(([u,h])=>convert(s,a,y+t*h,lerp(z,q,u))),.005,darken(col,.70),'matte',4);
        }
      }
    }
  }
  function wing(p,col,under,tip){foil(p,col,under,tip)}
  function fin(p,c,tip,x=0){foil(p,c,c,tip,true,x,false)}
  function tail(p,c,tip){foil(p,c,alloy,tip,false,0,false)}
  function wheel(x,y,z,r){
    const dx=.32*r;
    const at=f=>[x+f*dx,y,z];
    path([-1,-.67,.67,1].map(at),[.8*r,r,r,.8*r],rubber,'matte',far?7:18);
    if(!far) {
      path([at(-1.08),at(1.08)],.57*r,alloy,'silver',16);
      path([at(-1.16),at(1.16)],.42*r,ink,'matte',16);
      path([at(-1.2),at(1.2)],.23*r,rim,'silver',12);
    }
  }
  function gear(x,y,z,spread,drop,r,c=alloy){
    for(const s of sides){
      const w=[s*spread,y-drop,z+.07];wheel(...w,r);
      rod([s*x,y,z],w,.045,c);
      if(!far){rod([s*x,y,z-.5],w,.026);rod([s*x*.33,y,z+.14],w,.023)}
    }
  }
  function badge(location,r,plane,s=1) {
    const shape=(x,y,offset)=>{
      const [a,b,z]=location;
      if(plane==='side'){
        const h=verticalTail.height(b+y,z+x);
        return [verticalTail.origin+s*(h+.005+offset),b+y,z+x];
      }
      return [a+x,mainWing(Math.abs(a+x),z+y)+.007+offset,z+y];
    };
    for(const [k,col,d] of [[1.14,cream,0],[1,red,.006]]){
      const v=[shape(0,0,d)],f=[];
      for(let i=1;i<=4;i++)for(let j=0;j<10;j++){
        const a=j*TAU/10,t=k*r*(j%2?.43:1)*i/4;
        const n=v.length,m=n+(j===9?-9:1);
        v.push(shape(Math.sin(a)*t,Math.cos(a)*t,d));
        f.push(i===1?[0,n,m]:[n-10,n,m,m-10]);
      }
      surface(v,f,col);
    }
  }
  function prop(x,y,z,r,count,c,tilt=.31) {
    for(let k=0;k<count;k++){
      const a=k*TAU/count+tilt;
      const at=(h,u,d)=>[x+r*(h*Math.sin(a)+u*Math.cos(a)),y+r*(h*Math.cos(a)-u*Math.sin(a)),z+d*r];
      const sections=far?[[.1,0,.035],[.87,.019,.055],[1,.015,.01]]:[[.10,0,.028],[.35,.005,.056],[.62,.026,.062],[.89,.018,.044],[.98,0,.031],[1,-.013,.008]];
      const rows=sections.map(([h,u,w])=>[[u-w,0],[u,.026],[u+w,0],[u,-.019]].map(([i,d])=>at(h,i,d)));
      skin(rows,(p,q,t,i)=>!far&&i>=12?gold:black,'matte');
    }
    ball([x,y,z+.033],[r*.155,r*.155,r*.19],c,'silver');
    if(!far)ball([x,y,z+.031+r*.18],[.042,.042,.044],rim,'silver');
  }
  function pod(x,y,z,r,rear,c,trim,pr,count=3,tilt=.24){
    const make=(a,w,off=0)=>[a,r*w,y-r*w+off,y+r*w+off];
    const prof=[make(z,.77),make(z-r*.21,1),make(z-r*.57,1),make(z-r*1.7,.98),
      make(z-r*2.4,.82),make(rear+r*.23,.25),make(rear,.04)];
    hull(prof,t=>t>=z-r*.21?trim:t>=z-r*.57?rim:c,alloy,1,x,'silver');
    path([[x,y,z],[x,y,z+.022]],r*.74,ink,'matte',far?8:22);
    if(!far)path([[x,y,z+.022],[x,y,z+.065]],r*.41,black,'silver',18);
    prop(x,y,z+.11,pr,count,trim,tilt);
  }
  return {surface,rod,path,ball,hull,foil,wing,fin,tail,gear,wheel,badge,prop,pod,pack,far};
}
