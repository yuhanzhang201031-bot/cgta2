// F18 studio tools. Surface coordinates [right, up, aft] are turned to Three's +Z nose once.
// Each finish gets a single vertex-coloured buffer. No loaders or global state.
const {sin,cos,PI,pow,abs,sign}=Math, tau=2*PI;
const mix=(a,b,t)=>a+(b-a)*t;
const signed=(v,k)=>sign(v)*pow(abs(v),k);
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x];
const unit=a=>{const m=Math.hypot(...a)||1;return a.map(x=>x/m)};
const range=(n,a=0,b=1)=>Array.from({length:n+1},(_,i)=>mix(a,b,i/n));
const blend=(a,b,t)=>a.map((x,i)=>mix(x,b[i],t));
const sample=(rows,x)=>{
  let k=1;while(k<rows.length-1&&rows[k][0]<x)k++;
  const a=rows[k-1],b=rows[k];
  return blend(a,b,Math.min(1,Math.max(0,(x-a[0])/(b[0]-a[0]))));
};
const sparse=(a,d)=>d===2&&a.length>6?a.filter((_,i)=>i<2||i>=a.length-2||i%2===0):a;
const cream=0xffefd0, dark=0x243945, ink=0x354952, brass=0xdcb275;

export function atelier(T,entry,d){
  const near=d===0, far=d===2, sides=[1,-1];
  const [coat,second,belly,trim]=entry.palette,root=new T.Group();
  const buffers={},colors=new Map();
  const rgb=(v)=>{
    if(!colors.has(v))colors.set(v,new T.Color(v).toArray());
    return colors.get(v);
  };
  const rgbMul=(v,k)=>rgb(v).map(a=>a*k);
  const metal=0x9ca9a9;
  function face(points,normals,color,material=0,flip=false){
    const b=buffers[material]??={pos:[],col:[],nor:[],idx:[]};
    let begin=b.pos.length/3;
    for(let i=0;i<points.length;i++){
      let [x,y,z]=points[i],n=normals[i];
      b.pos.push(x,y,-z);b.nor.push(n[0],n[1],-n[2]);
      b.col.push(...(Array.isArray(color)?color:rgb(color)));
    }
    for(let i=1;i<points.length-1;i++){
      // Change winding after reflection in Z.
      if(flip)b.idx.push(begin,begin+i,begin+i+1);
      else b.idx.push(begin,begin+i+1,begin+i);
    }
  }
  function flat(points,c,m=0){
    const n=unit(cross(sub(points[1],points[0]),sub(points[2],points[0])));
    face(points,points.map(()=>n),c,m);
  }
  // Closed cross sections with continuous vertex normals, sharp colour boundaries.
  function loft(rows,n,point,paint,material=0,flip=false,caps=true){
    const rings=rows.map(r=>Array.from({length:n},(_,j)=>point(r,j*tau/n)));
    const norms=rings.map((ring,i)=>ring.map((p,j)=>{
      const a=sub(rings[Math.min(i+1,rows.length-1)][j],rings[Math.max(0,i-1)][j]);
      const b=sub(ring[(j+1)%n],ring[(j+n-1)%n]);
      return unit(flip?cross(b,a):cross(a,b));
    }));
    for(let i=1;i<rows.length;i++)for(let j=0;j<n;j++){
      const k=(j+1)%n,pts=[[i-1,j],[i,j],[i,k],[i-1,k]];
      const c=typeof paint==='function'?paint(i-1,(j+.5)*tau/n,blend(rows[i-1],rows[i],.5)):paint;
      face(pts.map(([a,b])=>rings[a][b]),pts.map(([a,b])=>norms[a][b]),c,material,flip);
    }
    if(caps){
      const c=typeof paint==='function'?paint(0,0,rows[0]):paint;
      flat(flip?rings[0]:rings[0].slice().reverse(),c,material);
      flat(flip?rings.at(-1).slice().reverse():rings.at(-1),c,material);
    }
  }
  function line(pts,r,c,m=0,n=5){
    if(far&&r<.05)return;
    if(far)n=3;
    // Parallel-transport a narrow painted seam along a polyline.
    let last; const frames=pts.map((p,i)=>{
      const tangent=unit(sub(pts[Math.min(i+1,pts.length-1)],pts[Math.max(0,i-1)]));
      const u=unit(cross(tangent,last??(abs(tangent[1])>.85?[1,0,0]:[0,1,0])));
      const v=unit(cross(tangent,u));last=v.map(a=>-a);
      return [p,u,v];
    });
    loft(pts.map((_,i)=>[i]),n,([i],a)=>{
      let [p,u,v]=frames[i];return p.map((w,j)=>w+r*(u[j]*cos(a)+v[j]*sin(a)));
    },c,m,true,false);
  }
  function hull(rows,{x=0,k=.9,base=coat,under=belly,ribbon=false,bands=[],small=false,glass=false,panels=[],n}={}){
    const ring=n??(small?[16,10,6]:[28,16,ribbon?12:8])[d];
    const p=([s,w,l,h],a,pad=0)=>[x+(w+pad)*signed(cos(a),k),(h+l)/2+((h-l)/2+pad)*signed(sin(a),k),s];
    const at=(s,a,pad=0)=>p(sample(rows,s),a,pad);
    const stations=sparse(rows,d);
    function section(row,a){
      // Give the waist band the same width even on the coarsest silhouette.
      if(ribbon&&abs(abs(sin(a))-sin(tau/ring))<.00001)
        a=Math.atan2(sign(sin(a))*sin(tau/28),sign(cos(a))*cos(tau/28));
      return p(row,a);
    }
    loft(stations,ring,section,(i,a,[s])=>{
      const band=bands.find(([u,v])=>s>=u&&s<=v);
      if(band)return band[2];
      if(glass)return sin(a)>.65?0x6398ad:0x17435b;
      if(ribbon&&abs(sin(a))<.27)return trim;
      if(sin(a)<-.26)return under;
      return rgbMul(base,near?1-.028*(i%3):1);
    },glass?1:0);
    if(near)for(const u of panels){
      line(range(ring,0,tau).map(a=>at(u,a,.004)),small?.007:.009,ink,0,4);
      if(!small)for(const a of range(18,0,tau).slice(1)){
        line([at(u+.038,a,.006),at(u+.05,a,.006)],.012,metal,2,4);
      }
    }
    return at;
  }
  function windows(at,from,to,count,width=.24,height=.23,offset=.08){
    if(far)return;
    for(const side of sides)for(const u of range(count-1,from,to)){
      const a=side>0?offset:PI-offset;
      const edge=range(near?12:8,0,tau).map(t=>at(u+width*signed(cos(t),.42)/2,a+side*height*signed(sin(t),.42),.023));
      flat(edge.slice(0,-1),0x112c3c,1);
      if(near){
        line(edge,.016,metal,2,5);
        line([at(u-width*.28,a+side*height*.6,.032),at(u+width*.23,a+side*height*.6,.032)],.012,0x8bb8c5,1);
      }
    }
  }
  function cabin(rows,{x=0,bars=[],k=.77}={}){
    const at=hull(rows,{x,k,glass:true,n:[20,12,8][d]});
    if(!far){
      const m=rows[0][0],M=rows.at(-1)[0];
      for(const u of [mix(m,M,.12),...bars,mix(m,M,.9)]){
        line(range(14,-.23,PI+.23).map(a=>at(u,a,.008)),near?.03:.036,second,0,6);
      }
      for(const a of [0,PI/2,PI])line(rows.map(([s])=>at(s,a,.012)),.024,second,0,5);
      if(near)for(const a of [.77,PI-.77]){
        line(rows.slice(1,-1).map(([s])=>at(s,a,.014)),.014,0xb5e5e8,1,5);
      }
    }
  }
  function wing(rows,{base=coat,plain=false,tail=false,emblem=true,pitch=.8}={}){
    if(rows[0][0]>.001)rows=[[0,...rows[0].slice(1)],...rows];
    const w=rows.at(-1)[0],n=(tail?[12,8,6]:[20,12,6])[d];
    for(const side of sides){
      const point=([r,front,back,h,t],a,pad=0)=>[r*side,h+(t+pad)*sin(a),mix(front,back,.5-.5*cos(a))];
      const sections=sparse(rows,d);
      loft(sections,n,point,(i,a,[r])=>{
        const f=r/w;
        if(!plain&&f>.904)return trim;
        if(!plain&&f>.825&&f<.90)return cream;
        if(a>PI)return belly;
        if(!plain&&cos(a)>.84)return second;
        return rgbMul(base,near?.97+(i%2)*.04:1);
      },0,side<0);
      if(far||plain)continue;
      function top(r,u){
        let [x,y,z]=point(sample(rows,r),Math.acos(Math.max(-1,Math.min(1,1-2*u))),.012);
        return [x,y+.005,z];
      }
      if(near){
        for(const u of [tail?.7:.15,.78]){
          line(range(16,Math.max(rows[0][0],w*.16),w*.955).map(r=>top(r,u)),.009,ink,0,4);
        }
        for(const f of range(tail?4:9,tail?.27:.2,.925)){
          if(f*w<=rows[0][0])continue;
          line(range(11,.07,.91).map(u=>top(f*w,u)),.007,ink,0,4);
          if(!tail)for(const u of [.17,.73]){
            line([top(f*w+.036,u),top(f*w+.073,u)],.013,metal,2,4);
          }
        }
      }
      if(near&&!tail){
        // Underside seams and two shallow enamel inspection discs.
        const underside=(r,u)=>{
          const [x,y,z]=point(sample(rows,r),-Math.acos(1-2*u),.01);
          return [x,y-.004,z];
        };
        for(const f of [.19,.36,.54,.71,.86]){
          line(range(10,.11,.9).map(u=>underside(f*w,u)),.006,ink,0,4);
        }
        for(const u of [.19,.77])line(range(16,.125*w,.96*w).map(r=>underside(r,u)),.008,ink,0,4);
        for(const f of [.41,.656]){
          const r=w*f,[,a,b]=sample(rows,r);
          const R=Math.min((b-a)*.085,.15);
          const outline=range(14,0,tau).map(t=>underside(r+R*cos(t),.49+R*sin(t)/(b-a)));
          line(outline,.009,second,0,4);
          line([underside(r-.045,.49),underside(r+.045,.49)],.014,metal,2);
        }
      }
      if(!tail&&near){
        // Polished cap at the tip, with an inlaid bead of coloured glass.
        const r=.966*w,[,l,b,y,t]=sample(rows,r),u=mix(l,b,.218);
        const v=Math.min((b-l)*.092,.093),c=side<0?0xde4822:0x21a786;
        line([top(.94*w,.08),top(.97*w,.08)],.014,metal,2);
        hull([[-1,.12],[-.6,.63],[0,.77],[.58,.63],[1,.12]].map(([j,f])=>
          [u+v*j,v*f,y+t*.76-v*f*.79,y+t*.76+v*f*.79]),{x:r*side,base:c,under:c,small:true,n:10});
      }
      if(tail||!emblem)continue;
      // Inlaid pale gull on an enamel disc.
      const pos=w*pitch, [,l,b]=sample(rows,pos),R=Math.min((b-l)*.235,w*.06);
      const stamp=(x,y,pad)=>{
        let p=top(pos+side*x*R,.46+y*R/(b-l));p[1]+=pad;return p;
      };
      for(const [r,c,h] of [[1,cream,.02],[.85,trim,.03],[.68,second,.04]]){
        const ring=range(24,0,tau).map(a=>stamp(r*cos(a),r*sin(a),h));
        for(let j=0;j<24;j++)flat([stamp(0,0,h),ring[j],ring[j+1]],c);
      }
      for(const dir of sides)flat([[0,.31],[dir*.56,-.22],[dir*.31,-.17],[0,.04]].map(([x,y])=>stamp(x,y,.054)),cream);
    }
  }
  function fin(rows,x=0,down=false){
    const n=[14,10,6][d];
    const point=([y,l,b,w],a)=>[x+w*sin(a),down?-y:y,mix(l,b,.5-.5*cos(a))];
    loft(rows,n,point,(i,a)=>i===rows.length-2?trim:i===rows.length-3?cream:cos(a)<-.62?second:coat,0,down);
    if(near)for(const side of sides)line(rows.map(r=>point(r,side*2.23)),.012,ink);
  }
  function prop(x,y,s,r,count=3,reverse=false,phase=.17){
    let dir=reverse?-1:1;
    for(let i=0;i<count;i++){
      const a=phase+i*tau/count;
      const pts=(far?[[.13,.022],[.64,.088],[.99,.052]]:[[.1,.032],[.27,.053],[.59,.084],[.82,.072],[.91,.055],[.975,.042],[1,.009]]);
      const axis=([t,w],b)=>{
        let q=.065*t*t+w*cos(b);
        return [x+r*(t*cos(a)-q*sin(a)),y+r*(t*sin(a)+q*cos(a)),s+r*(sin(b)*w*.35+cos(b)*w*.19)];
      };
      loft(pts,[8,5,3][d],axis,(j,b,[t])=>t>.913?0xffcb69:0x222e38,0,true);
    }
    const profile=[[-.3,.018],[-.27,.093],[-.19,.153],[-.095,.18],[-.045,.19],[.04,.195],[.11,.19],[.19,.135]];
    const rows=profile.map(([u,t])=>[s+u*r*dir,t*r,y-t*r,y+t*r]);
    if(reverse)rows.reverse();
    hull(rows,{x,k:1,base:trim,under:trim,small:true,bands:[[s-.06*r,s+.06*r,cream]]});
  }
  function pod(x,y,s,end,r,blade,opts={}){
    const dir=opts.push?-1:1;
    const p=[[0,.69],[.07,.95],[.16,1],[.26,1],[.58,.9],[.85,.55],[1,.08]];
    const rows=p.map(([t,w])=>[mix(s,end,t),r*w,y-r*w,y+r*w]);
    if(dir<0)rows.reverse();
    const band=(a,b,c)=>[Math.min(mix(s,end,a),mix(s,end,b)),Math.max(mix(s,end,a),mix(s,end,b)),c];
    hull(rows,{x,k:1,small:true,base:second,bands:[band(0,.07,metal),band(.07,.16,trim),band(.16,.26,cream)],panels:[mix(s,end,.29),mix(s,end,.48)]});
    if(!far){
      const lip=side=>[s+side*r*dir,.718*r,y-.718*r,y+.718*r];
      const lips=[lip(-.075),lip(-.015),lip(.076)];
      if(opts.push)lips.reverse();
      hull(lips,{x,small:true,base:dark,under:dark,k:1});
      if(near){
        const ring=(s0,q)=>range(28,0,tau).map(a=>[x+q*r*cos(a),y+q*r*sin(a),s+s0*dir*r]);
        line(ring(-.069,.69),.022,metal,2,6);
        line(ring(-.089,.53),.011,brass,2,5);
        for(const v of range(16,0,tau).slice(1)){
          line([.56,.65].map(q=>[x+q*r*cos(v),y+q*r*sin(v),s-dir*r*.087]),.012,metal,2,4);
        }
      }
    }
    prop(x,y,s-dir*r*.35,blade,opts.count??3,opts.push,opts.phase??(.87+x*.22));
  }
  function wheel(x,y,u,r){
    if(far){
      loft([[-.33],[.33]],6,([t],a)=>[x+t*r,y+r*sin(a),u-r*cos(a)],0x24303a);
      return;
    }
    const rows=[[-.41,.68],[-.33,.89],[-.18,1],[.18,1],[.33,.89],[.41,.68]];
    loft(near?rows:[rows[0],rows[2],rows[5]],near?16:8,([t,v],a)=>[x+t*r,y+v*r*sin(a),u-v*r*cos(a)],0x24303a);
    if(!far)for(const side of sides)flat(range(12,0,tau).slice(0,-1).map(a=>[x+side*.415*r,y+.55*r*sin(a),u+.55*r*cos(a)]),metal,2);
  }
  function finish(){
    root.name=entry.id+' / '+['near','mid','far'][d];
    for(const [key,b] of Object.entries(buffers)){
      let g=new T.BufferGeometry();
      for(const [attr,arr] of [['position',b.pos],['normal',b.nor],['color',b.col]])g.setAttribute(attr,new T.Float32BufferAttribute(arr,3));
      g.setIndex(b.idx);g.computeBoundingSphere();
      const m=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,
        roughness:[.47,.2,.34][key],metalness:[.23,.34,.65][key]});
      const mesh=new T.Mesh(g,m);mesh.name=['enamel','glazing','alloy'][key];
      mesh.castShadow=mesh.receiveShadow=true;root.add(mesh);
    }
    return root;
  }
  return {sides,near,far,coat,second,belly,trim,cream,dark,brass,hull,wing,fin,prop,pod,cabin,windows,line,wheel,finish};
}
