// F15 · Eight static exhibition miniatures. Y up / +Z nose. Units are arbitrary.
// The caller provides Three.js. No game imports, state changes, textures or network.
export const catalogue = Object.freeze([
  ['fabre',1910,'法布尔水上机','Fabre Hydravion','水上试验','三枚浅浮筒托起裸露的木桁架，前方两道小翼与后翼相对。'],
  ['deperdussin',1913,'德佩尔迪桑单壳竞速机','Deperdussin Monocoque','竞速','圆钝的铜红机首接入细长木壳。奶油色中单翼下，两只大轮格外醒目。'],
  ['benoist',1914,'贝诺伊斯特 XIV','Benoist XIV','水上客运','短船首、并排座舱、宽长的双翼与细尾撑，拼成早期渡湾客机的轮廓。'],
  ['junkers',1919,'容克 F 13','Junkers F 13','客运','深蓝机首之后是后移的方窗客舱。低翼从宽厚的翼根向两端收窄。'],
  ['caproni',1921,'卡普罗尼九翼飞船','Caproni Ca.60','客运试验','长窗客舱上方立着三列三层机翼，中央一列略低，两侧浮筒伸出船身。'],
  ['peyret',1922,'佩雷串翼滑翔机','Peyret Tandem','无动力竞赛','两副近等宽的翼面一前一后。短舱与露天座位藏在高高的翼根之间。'],
  ['sealion',1922,'超马林海狮 II','Supermarine Sea Lion II','水上竞速','细长的蓝色船身贴近下翼，后缘上方悬着外露木桨，白色竖尾字母清晰可见。'],
  ['jabiru',1924,'法曼贾比鲁客机','Farman F.121 Jabiru','客运','直立的窗墙接住高置大翼。两侧串列短舱与扁平的后身形成鲜明反差。']
].map(([key,year,zh,name,category,note]) => Object.freeze({id:'f15-'+key,year,zh,name,category,note})));

const linen=0xf6dfad, yarn=0xc6a475, white=0xfff7de, oak=0xa45629, amber=0xd99142;
const dark=0x24272d, wire=0x4a4241, hide=0x592e28, brass=0xeeb361, chrome=0xc1ced0;
const ink=0x14242e, glass=0x204d65, gleam=0x80b8c8, rubber=0x292832;
const sides=[-1,1], tau=2*Math.PI, pow=(a,n)=>Math.sign(a)*Math.abs(a)**n;

// Shape tools keep seams, cap normals and highlight bands separate. Pool by finish.
function atelier(T, far) {
  const pools=new Map(), colours=new Map();
  const round=far?10:20;
  function paint(c,finish=0) {
    const k=far?0:finish;
    if (!pools.has(k)) pools.set(k,{p:[],c:[],i:[]});
    if (!colours.has(c)) colours.set(c,new T.Color(c).toArray());
    const pool=pools.get(k),rgb=colours.get(c);
    return {
      point(a){ pool.p.push(...a);pool.c.push(...rgb);return pool.p.length/3-1; },
      tri(a,b,c){pool.i.push(a,b,c);}
    };
  }
  // Each row is a closed loop. End caps get a hard normal at the rim.
  function skin(rows,c,m=0,cap=true){
    const p=paint(c,m),n=rows[0].length;
    let prev;
    for(const row of rows){
      const ring=row.map(p.point);
      if(prev) for(let i=0;i<n;i++){
        const j=(i+1)%n;
        p.tri(prev[i],prev[j],ring[j]); p.tri(prev[i],ring[j],ring[i]);
      }
      prev=ring;
    }
    if(cap) for(const [ring,flip] of [[rows[0],true],[rows.at(-1),false]]){
      const verts=(flip?ring.slice().reverse():ring).map(p.point);
      for(let i=2;i<n;i++)p.tri(verts[0],verts[i-1],verts[i]);
    }
  }
  const loop=(n,f)=>Array.from({length:n},(_,i)=>f(Math.cos(tau*i/n),Math.sin(tau*i/n)));
  // Section tuple = forward, half breadth, lower and upper edge.
  function shell(c,sections,exp=1,x=0,m=0,n=round){
    skin(sections.map(([z,w,b,t])=>loop(n,(u,v)=>[x+w*pow(u,exp),(b+t+(t-b)*pow(v,exp))/2,z])),c,m);
  }
  function oval(c,x,y,z,a,b,d,m=0){
    const count=far?4:8;
    shell(c,Array.from({length:count+1},(_,i)=>{
      const t=(i/count-.5)*3.04,r=Math.cos(t);
      return [z+d*Math.sin(t),a*r,y-b*r,y+b*r];
    }),1,x,m,far?6:14);
  }
  function box(c,x,y,z,a,b,d,m=0){
    const row=k=>sides.flatMap(j=>[[x+j*a/2,y+j*b/2,z+k*d/2],[x-j*a/2,y+j*b/2,z+k*d/2]]);
    skin([row(-1),row(1)],c,m);
  }
  function rod(c,a,b,r,s=r,m=0,n=far?3:6){
    const v=new T.Vector3(...b).sub(new T.Vector3(...a)).normalize();
    const e=new T.Vector3(Math.abs(v.x)<.8?1:0,Math.abs(v.x)<.8?0:1,0);
    e.cross(v).normalize();const f=v.clone().cross(e);
    const row=(q,w)=>loop(n,(u,t)=>q.map((k,i)=>k+w*(e.getComponent(i)*u+f.getComponent(i)*t)));
    skin([row(a,r),row(b,s)],c,m);
  }
  function line(c,ps,w,m=0,n=far?3:5){
    for(let j=1;j<ps.length;j++)rod(c,ps[j-1],ps[j],w,w,m,n);
  }
  // Curved chord, folded hem, raised stitching. No hinges or moving parts.
  function wing(c,y,z,span,chord,opts={}){
    const {taper=.92,sweep=0,rise=.06,thick=.075,edge=.075,tip=.74,arc=.028,
      offset=0,hem=yarn,bands=[],ribs=10,finish=0,root=0}=opts;
    const sideAt=(u,h,v)=>{
      const r=Math.abs(u), end=Math.max(0,(r+edge-1)/edge);
      const width=chord*(1-r*(1-taper))*(1-(1-tip)*end**2);
      return [u*span+offset,y+rise*r+(1-v*v)*arc*width+thick*h*(1-.45*r),z-sweep*r+width*v*.5];
    };
    const n=far?8:16;
    const knots=far?[0,1-edge,1]:[0,.27,.60,1-edge,1-edge*.45,1];
    const slice=u=>loop(n,(h,v)=>sideAt(u,h,v));
    for(const sign of sides){
      const path=knots.map(u=>sign*(root+(1-root)*u));
      skin((sign===1?path:path.reverse()).map(slice),c,finish);
      if(!far){
        const samples=Array.from({length:9},(_,i)=>Math.PI*(i/8-.5));
        for(let j=1;j<ribs;j++){
          const u=sign*(root+(1-root)*j/ribs);
          const rib=samples.map(t=>sideAt(u,Math.cos(t),Math.sin(t)));
          line(hem,rib,Math.min(.0065,chord*.006),finish,3);
        }
        for(const v of [-1,1])line(hem,path.map(u=>sideAt(u,0,v)),v===1?.012:.008,finish,4);
      }
      for(const [a,b,k] of bands){
        if(far&&b-a<.037)continue;
        const limit=[sign*a,sign*b].sort((a,b)=>a-b);
        const rows=limit.map(u=>loop(n,(h,v)=>sideAt(u,h*1.048,v*1.006)));
        skin(rows,k,finish,false);
      }
    }
  }
  function fin(c,st,x=0,m=0){
    skin(st.map(([y,z0,z1,r=.043])=>loop(far?6:12,(u,v)=>[x+r*v,y,(z1+z0)/2+(z1-z0)*u/2])),c,m);
  }
  function disk(c,x,y,z,w,r,m=0,n=round){
    rod(c,[x-w/2,y,z],[x+w/2,y,z],r,r,m,n);
  }
  function wheels(x,y,z,r,c,anchors,spoked=false){
    rod(wire,[-x,y,z],[x,y,z],.032,.032,1);
    for(const s of sides){
      const p=[x*s,y,z];
      for(const [a,b,d] of anchors)rod(c,[s*a,b,d],p,.035,.044);
      const w=r*.31;
      disk(rubber,...p,w,r,0,far?10:26);
      for(const h of (far?[s]:sides)){
        const u=p[0]+w*h*.5;
        disk(spoked?wire:c,u,y,z,.021,r*.83,0,far?9:26);
        if(far)continue;
        disk(spoked?dark:linen,u+.012*h,y,z,.011,r*.72,0,20);
        if(spoked)for(let j=0;j<12;j++){
          const a=tau*j/12;
          rod(chrome,[u+.041*h,y,z],[u+.02*h,y+r*.74*Math.sin(a),z+r*.74*Math.cos(a)],.006,.006,1,3);
        }
        disk(brass,u+.027*h,y,z,.063,r*.18,1,10);
      }
    }
  }
  // Raised, hand-drawn period lettering. The callback follows a curved surface.
  function mark(text,c,plot,size){
    if(far)return;
    const strokes={
      '1':['011014','0424'],'2':['002022020424'],'3':['00202404','0222'],
      '4':['000222','2024'],'7':['002004'],'-':['0222'],
      'G':['200004242212'],'E':['20000424','0212'],'B':['00041423221202','0010211202'],
      'A':['0401102124','0222'],'H':['0004','2024','0222'],'F':['200004','0212'],
      'S':['200002222404'],'R':['0400202202','1224'],'C':['20000424']
    };
    for(const [j,k] of Array.from(text).entries())for(const stroke of strokes[k]){
      const ps=[];
      for(let i=0;i<stroke.length;i+=2){
        const u=3.33*(j-(text.length-1)/2)+Number(stroke[i])-1,v=2-Number(stroke[i+1]);
        ps.push(plot(u*size,v*size));
      }
      line(c,ps,.26*size,0,5);
    }
  }
  function prop(x,y,z,r,angle=.52,back=1){
    rod(wire,[x,y,z],[x,y,z-back*r*.36],.057*r,.078*r,1,far?5:10);
    for(const s of sides){
      const make=([u,w,drift])=>loop(far?4:8,(a,b)=>[
        x+s*r*(u*Math.sin(angle)+(drift+w*b)*Math.cos(angle)),
        y+s*r*(u*Math.cos(angle)-(drift+w*b)*Math.sin(angle)),
        z+r*(a*.018+b*w*.26)
      ]);
      const profile=far?[[.03,.028,0],[.65,.081,.022],[1,.035,0]]:
        [[.04,.04,0],[.24,.047,-.01],[.60,.083,.011],[.84,.078,.026],[.95,.053,.016],[.997,.021,.008]];
      skin(profile.map(make),oak);
      if(!far)skin([[.84,.082,.026],[.94,.061,.017]].map(make),brass,1,false);
    }
    rod(brass,[x,y,z-.10*r],[x,y,z+.10*r],.106*r,.106*r,1,far?6:14);
    if(!far)oval(ink,x,y,z+back*.105*r,.059*r,.059*r,.038*r,1);
  }
  function cockpit(x,y,z,a,b){
    oval(hide,x,y,z,a,.062,b);
    oval(ink,x,y+.023,z,a*.86,.056,b*.89);
    if(!far){
      oval(oak,x,y+.055,z-b*.62,a*.65,.113,b*.14);
      const screen=[[-1,0,0],[-.65,1,.17],[.65,1,.17],[1,0,0]];
      const ps=screen.map(([i,j,k])=>[x+a*.87*i,y+.04+j*a*.7,z+b*(.51+k)]);
      line(brass,ps,.013,1);
      const p=paint(gleam,2),u=ps.map(p.point);
      p.tri(u[0],u[1],u[2]);p.tri(u[2],u[3],u[0]);
    }
  }
  function windows(x,y,zs,w,h,frame=brass){
    for(const s of sides)for(const z of zs){
      if(!far)box(frame,x*s,y,z,.035,h+.042,w+.042,1);
      box(glass,(x+.017)*s,y,z,.038,h,w,2);
      if(!far){
        box(gleam,(x+.037)*s,y+h*.34,z,.009,h*.125,w*.92,2);
        box(ink,(x+.037)*s,y-h*.4,z,.01,h*.09,w*.92);
      }
    }
  }
  function float(x,y,z,w,l,c,belly){
    const path=[[-1,.05,.03],[-.65,.77,0],[-.08,1,-.05],[.58,.88,.005],[.91,.48,.11],[1,.055,.17]];
    const row=(p,q)=>path.map(([u,f,v])=>[z+l*u,w*f,y+v+w*p*f,y+v+w*q*f]);
    shell(c,row(0,.61),.6,x);shell(belly,row(-.82,0),.74,x);
    if(!far)for(const s of sides)line(brass,path.map(([u,f,v])=>[x+s*w*f,y+v,z+l*u]),.011,1);
  }
  function bays(y0,y1,z0,z1,width,xs,coat=oak,detail=true){
    for(const s of sides)for(let i=0;i<xs.length;i++){
      const x=s*xs[i];
      for(const k of sides){
        rod(coat,[x,y0,z0+k*width],[x,y1,z1+k*width],.024,.021);
        if(far||!detail)continue;
        if(i>0)rod(wire,[s*xs[i-1],y0,z0+k*width],[x,y1,z1+k*width],.007,.007,0,3);
        if(i%2===1)rod(wire,[x,y0,z0+k*width],[x,y1,z1-k*width],.007,.007,0,3);
      }
    }
  }
  function finish(id){
    const g=new T.Group();g.name=id+(far?'/far':'/near');g.userData={artId:id,detail:far?'far':'near'};
    for(const [k,b] of pools){
      const geom=new T.BufferGeometry();
      for(const [key,data] of [['position',b.p],['color',b.c]])geom.setAttribute(key,new T.Float32BufferAttribute(data,3));
      geom.setIndex(b.i);geom.computeVertexNormals();geom.computeBoundingBox();geom.computeBoundingSphere();
      const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:[.68,.38,.19][k],
        metalness:[.035,.46,.27][k],side:T.DoubleSide});
      const mesh=new T.Mesh(geom,mat);mesh.name=['silk-wood','metal','glazing'][k];
      mesh.castShadow=mesh.receiveShadow=true;g.add(mesh);
    }
    return g;
  }
  return {far,mark,shell,oval,box,rod,line,wing,fin,wheels,prop,cockpit,windows,float,bays,finish};
}

// Le Canard. Two bare wooden trusses replace the conventional body.
function fabre({far,wing,float,box,rod,line,prop,oval,fin}){
  const wood=0xbd7737;
  wing(white,.54,-1.75,4.35,1.38,{taper:.86,rise:.55,sweep:-.08,ribs:13,tip:.83,hem:yarn});
  for(const y of [.24,1.04])wing(linen,y,2.72,1.52,.59,{rise:.02,tip:.92,ribs:5,hem:yarn});
  for(const y of [-.59,.43]){
    rod(wood,[0,y,-2.13],[0,y,2.95],.045,.045);
    rod(wood,[0,y+.19,-2.13],[0,y+.19,2.95],.027,.027);
    for(let j=0;j<28;j++){
      const z=-2.13+j*5.08/28;
      rod(oak,[0,y+(j%2?.19:0),z],[0,y+(j%2?0:.19),z+5.08/28],.015,.015,0,far?3:4);
    }
  }
  rod(wood,[0,-.98,2.88],[0,1.12,2.88],.044);
  rod(wood,[0,-.6,.97],[0,.62,.97],.042);
  rod(wood,[0,-.60,-1.82],[0,1.66,-1.82],.057);
  float(0,-1,2.85,.30,.78,linen,oak);
  for(const s of sides){
    float(s*1.49,-1,-1.7,.35,.89,linen,oak);
    for(const z of [-2.02,-1.33])line(wood,[[0,.53,z],[s*1.49,-.91,z],[s*1.5,.74,z]],.031);
    rod(wood,[0,-.55,-1.7],[s*1.49,-.94,-1.7],.036);
    rod(wood,[0,.57,-1.09],[s*4.18,1.07,-1.09],.037);
    line(wire,[[0,1.63,-1.82],[s*3.72,1,-1.8],[s*1.49,-.96,-1.67],[0,.55,.91]],.008);
    if(!far){
      line(wire,[[0,.27,2.85],[s*1.47,1.04,2.77],[0,.52,.68]],.008);
      line(wire,[[0,.43,2.84],[s*2.30,.83,-1.17],[0,1.59,-1.83]],.008);
    }
  }
  box(hide,0,.615,1.02,.37,.075,.4);box(oak,0,.70,.84,.39,.19,.05);
  rod(wood,[0,-.34,-2.09],[0,.48,-2.09],.047);
  fin(linen,[[-.44,-2.72,-2.01],[-.30,-2.83,-1.99],[.22,-2.77,-1.98]],0);
  if(!far)for(let i=0;i<7;i++){
    const t=tau*i/7;
    rod(wire,[0,.61,-2.37],[.32*Math.cos(t),.61+.32*Math.sin(t),-2.37],.057,.067,1);
  }
  rod(dark,[0,.61,-2.5],[0,.61,-1.93],.21,.18,1,far?6:14);
  prop(0,.62,-2.59,.97,.97,-1);
  oval(brass,0,.61,-2.32,.23,.23,.13,1);
}

// Monocoque racer. Shellac body, dark cowl band and exposed upper pylon.
function deperdussin({far,mark,wing,shell,rod,line,fin,wheels,prop,cockpit,oval}){
  const red=0xa43523, oxide=0x6f211b;
  shell(red,[[-3.13,.054,-.11,.018],[-2.76,.10,-.136,.093],[-1.82,.18,-.19,.204],[-.70,.30,-.29,.355],
    [.12,.397,-.36,.47],[.98,.48,-.41,.57],[1.55,.524,-.43,.62],[1.95,.529,-.425,.63],[2.11,.51,-.416,.60]]);
  shell(oxide,[[1.85,.543,-.44,.64],[2.08,.538,-.427,.63],[2.27,.478,-.388,.583]],1,0,1);
  shell(brass,[[1.838,.546,-.447,.645],[1.91,.546,-.446,.646]],1,0,1);
  shell(dark,[[2.26,.445,-.35,.548],[2.30,.442,-.35,.548]],1,0,1);
  prop(0,.103,2.39,1.19,.43);
  shell(red,[[2.405,.391,-.292,.499],[2.57,.33,-.226,.435],[2.70,.207,-.10,.31],[2.777,.032,.071,.136]],1,0,1);
  wing(linen,.18,.77,3.87,1.43,{taper:.87,tip:.30,edge:.16,rise:.08,sweep:.17,bands:[[.78,.84,red],[.86,.885,oxide]],ribs:14});
  wing(linen,.022,-2.54,1.30,.91,{taper:.68,tip:.21,sweep:.14,rise:0,edge:.31,ribs:5,thick:.043});
  fin(red,[[-.16,-3.19,-2.78],[.12,-3.28,-2.52],[.61,-3.28,-2.77],[.72,-3.14,-2.89]]);
  cockpit(0,.434,.053,.235,.333);
  wheels(.63,-.84,1.1,.419,oxide,[[.23,-.16,.28],[.28,-.178,1.86]]);
  line(oak,[[0,-.119,-2.39],[0,-.372,-2.79],[0,-.38,-3.04]],.032);
  for(const s of sides){
    line(wire,[[s*.195,.409,.62],[0,1.08,.93],[s*.2,.466,1.36]],.022,1);
    for(const z of (far?[.79]:[.25,1.09]))line(wire,[[0,1.08,.93],[s*2.84,.244,z],[s*.52,-.81,1.08]],.008);
    if(far)continue;
    line(brass,[[s*.103,.003,-2.76],[s*.313,.04,-.70],[s*.462,.086,.79],[s*.533,.11,1.89]],.014,1);
    oval(linen,s*.396,.11,.02,.025,.168,.179);
    mark('7',oxide,(u,v)=>[s*.423,.11+v,.02-s*u],.049);
  }
}

// Benoist airboat. Low keel, broad side-by-side cockpit and narrow raised tail.
function benoist({far,mark,wing,shell,bays,rod,line,fin,float,cockpit,prop,box,oval}){
  const green=0x206655,pine=0x123c3a;
  const h=[[-3.69,.055,.04,.24],[-2.72,.124,-.07,.20],[-1.40,.24,-.26,.20],
    [-.52,.42,-.53,.155],[.66,.537,-.632,.21],[1.48,.55,-.54,.24],[2.18,.493,-.397,.28],
    [2.65,.33,-.184,.254],[2.94,.12,.019,.193],[3.02,.025,.122,.17]];
  shell(green,h,.56);
  shell(pine,h.map(([z,w,b,t])=>[z,w*.91,b-(t-b)*.18,b+(t-b)*.22]),.67);
  shell(amber,h.map(([z,w,b,t])=>[z,w*1.01,t-.044,t+.018]),.64);
  wing(linen,.075,.23,4.87,1.48,{rise:.03,ribs:15,tip:.9,taper:.97});
  wing(white,1.55,.25,4.94,1.54,{rise:.03,ribs:15,tip:.92,taper:.98,bands:[[.84,.887,green]]});
  bays(.08,1.56,.23,.25,.466,[.62,1.85,3.13,4.39],oak);
  for(const s of sides){
    cockpit(s*.245,.251,1.532,.21,.316);
    float(s*4.39,-.292,.25,.20,.755,green,pine);
    for(const z of [-.17,.67])rod(oak,[s*4.39,-.22,z],[s*4.39,.113,z],.021);
    line(wire,[[s*.52,.105,-.11],[s*.2,.86,-.32],[s*.51,1.56,-.13]],.031);
    if(!far){
      line(amber,[[s*.13,.047,-2.65],[s*.42,-.098,-.52],[s*.544,-.128,.70],[s*.565,-.07,1.48],[s*.505,.01,2.18],[s*.342,.101,2.65]],.015,1);
      mark('43',white,(u,v)=>{
        const z=1.76-s*u;return [s*(.554-(z-1.48)*.08),.079+v,z];
      },.049);
      for(let j=0;j<6;j++)box(brass,s*(.50+.009*j),.09,.23+j*.218,.024,.038,.105,1);
      rod(wire,[s*1.54,.094,-.25],[0,.162,-3.04],.009);
    }
  }
  box(dark,0,.83,-.12,.45,.41,.68,1);
  oval(chrome,0,.84,.24,.189,.18,.126,1);
  if(!far)for(const s of sides)for(let i=0;i<4;i++)rod(brass,[s*.19,.9,-.34+.147*i],[s*.252,1.12,-.34+.147*i],.047,.047,1);
  prop(0,.878,-.62,.747,.94,-1);
  wing(linen,.25,-3.118,1.376,.70,{taper:.87,tip:.69,rise:0,thick:.044,ribs:5});
  fin(linen,[[.16,-3.77,-2.73],[.74,-3.77,-2.84],[.85,-3.69,-2.96]]);
  fin(green,[[.85,-3.69,-2.96],[.976,-3.61,-3.10]]);
}

// Silver fluted metal along a faceted cabin, with a very different low wing.
function junkers({far,mark,wing,shell,rod,line,fin,prop,cockpit,windows,wheels,box}){
  const metal=0xc7d0cb,blue=0x173754,shade=0x839496;
  const h=[[-3.55,.053,-.055,.16],[-2.67,.149,-.147,.30],[-1.39,.296,-.256,.517],
    [-.37,.46,-.359,.782],[.89,.46,-.37,.802],[1.26,.421,-.34,.554],[1.60,.37,-.31,.508],[2.65,.29,-.233,.451]];
  shell(metal,h,.35,0,1);
  shell(blue,[[1.51,.394,-.313,.533],[1.93,.379,-.311,.535],[2.70,.30,-.234,.465],[2.814,.252,-.19,.42]],.47,0,1);
  shell(dark,[[2.81,.24,-.17,.406],[2.839,.227,-.158,.383]],.63,0,1);
  prop(0,.111,2.985,1.036,.94);
  wing(metal,-.214,.39,4.87,2.30,{taper:.40,sweep:.30,rise:.40,tip:.29,thick:.184,edge:.115,hem:shade,ribs:34,finish:1,bands:[[.854,.894,blue]]});
  wing(metal,.133,-2.94,1.51,1.077,{taper:.55,sweep:.33,rise:.036,tip:.25,edge:.24,ribs:9,finish:1});
  fin(blue,[[.054,-3.664,-2.06],[.46,-3.726,-2.499],[1.033,-3.72,-2.97],[1.114,-3.58,-3.11]]);
  windows(.461,.414,[-.053,.522],.404,.332,blue);
  cockpit(0,.536,1.373,.329,.229);
  wheels(.795,-.959,1.237,.333,blue,[[.305,-.225,1.971],[.296,-.23,.30],[1.07,-.19,.718]],true);
  line(wire,[[0,-.1,-2.805],[0,-.387,-3.226],[0,-.409,-3.423]],.033);
  if(!far)for(const s of sides){
    line(blue,[[s*.075,.048,-3.4],[s*.16,.024,-2.67],[s*.305,-.014,-1.39],[s*.47,-.063,-.37],[s*.47,-.073,.86],[s*.39,-.05,1.6]],.042,1);
    for(let i=0;i<14;i++){
      const y=-.208+.026*i;
      line(shade,[[s*.15,.055+y*.31,-2.67],[s*.30,.022+y*.63,-1.39],[s*.462,y,-.37],[s*.465,y,.886]],.006,1,3);
    }
    for(let i=0;i<8;i++)box(chrome,s*(.382-i*.0067),.212,1.89+i*.069,.024,.169,.029,1);
    mark('13',white,(u,v)=>[s*.045,.672+v,-3.238-s*u],.078);
    line(blue,[[s*.47,.187,.24],[s*.469,-.258,.24],[s*.464,-.25,.805],[s*.467,.675,.805],[s*.466,.68,.24],[s*.47,.187,.24]],.01,1);
  }
}

// Noviplano. Three separate triplane banks and a high, windowed passenger hull.
function caproni({far,shell,wing,bays,float,rod,line,fin,prop,windows,box}){
  const umber=0x704332,rust=0xa03924,ivory=0xffe7ba;
  const h=[[-4.96,.055,-.438,-.32],[-4.4,.289,-.72,-.127],[-3.71,.433,-.845,-.079],
    [-3.24,.478,-.899,-.068],[3.208,.478,-.899,-.068],[3.88,.399,-.845,-.073],[4.378,.294,-.729,-.09],[4.65,.067,-.522,-.20]];
  shell(white,h,.345);
  shell(umber,h.map(([z,w,b,t])=>[z,w*.967,b-(t-b)*.417,b+(t-b)*.185]),.624);
  shell(rust,h.map(([z,w,b,t])=>[z,w*.995,b+(t-b)*.205,b+(t-b)*.274]),.4);
  windows(.477,-.384,Array.from({length:far?9:22},(_,i)=>far?-2.88+.72*i:-3.045+.29*i),far?.581:.178,.246,umber);
  box(umber,0,-.05,3.894,.574,.186,.432);
  box(glass,0,-.021,4.113,.49,.096,.02,2);
  for(const s of sides){
    float(s*2.76,-.974,0,.201,1.12,umber,rust);
    for(const z of [-.48,.48])line(umber,[[s*2.32,-.029,z],[s*2.76,-.912,z],[s*3.139,-.018,z]],.022);
    if(!far){
      line(oak,[[s*.48,-.127,3.195],[s*.405,-.124,3.88],[s*.304,-.154,4.378],[s*.041,-.253,4.66]],.02);
      line(oak,[[s*.477,-.605,3.2],[s*.411,-.548,3.88],[s*.303,-.48,4.37],[s*.061,-.383,4.65]],.011);
      for(const z of [-2.93,2.93]){
        rod(umber,[s*.41,-.145,z],[s*1.09,.484,z],.024);
        rod(umber,[s*1.09,.484,z],[s*2.82,-.012,0],.023);
      }
    }
  }
  for(const z of [-3.07,0,3.07]){
    const y=z?.427:-.047;
    for(let j=0;j<3;j++){
      wing(ivory,y+.751*j,z,5.19,1.136,{ribs:9,rise:.004,sweep:0,thick:.046,taper:.994,tip:.69,edge:.039,hem:0xd3a673,bands:[[.918,.958,rust]]});
    }
    bays(y,y+1.502,z,z,.353,far?[.67,2.59,4.62]:[.67,1.63,2.59,3.61,4.62],umber);
    if(z===0)continue;
    const s=Math.sign(z);
    for(const x of [-1.57,0,1.57]){
      const Y=y+1.127, two=x===0;
      const a=two?.64:.395;
      shell(umber,[[z-a,.102,Y-.094,Y+.095],[z-.22,.153,Y-.146,Y+.157],[z+.22,.153,Y-.146,Y+.157],[z+a,.101,Y-.094,Y+.095]],.68,x,1,far?6:12);
      for(const d of (two?sides:[s]))prop(x,Y,z+d*(a+.122),.481,.7+x*.22,d);
      for(const d of sides)line(wire,[[x+.24*d,Y+.368,z],[x,Y,z],[x+.24*d,Y-.37,z]],.018);
    }
    for(const d of sides){
      fin(rust,[[y+.011,z-.49,z+.04,.026],[y+1.489,z-.491,z+.04,.026]],d*3.612);
      rod(umber,[d*.366,-.18,z],[d*.659,.455,z],.041);
      rod(amber,[d*.45,-.116,z],[d*1.639,.42,z],.026);
    }
  }
}

// Unpowered tandem. Equal forward and rear sails with distinctly bowed tips.
function peyret({far,mark,wing,shell,fin,cockpit,wheels,line,rod}){
  const cedar=0x79422b, moss=0x296452, silk=0xebe3c1;
  shell(cedar,[[-3.21,.068,.092,.361],[-2.51,.143,-.034,.421],[-1.73,.217,-.17,.393],
    [.24,.29,-.349,.312],[1.62,.346,-.444,.431],[2.25,.32,-.359,.399],[2.554,.184,-.194,.214],[2.683,.04,-.056,.067]],.49);
  for(const z of [-2.073,1.78]){
    wing(silk,.491,z,3.986,1.248,{rise:.447,taper:.915,sweep:-.133,tip:.87,edge:.072,thick:.082,
      hem:0xb79860,ribs:13,bands:[[.81,.863,moss],[.889,.915,cedar]]});
    for(const s of sides){
      const a=z<0?.105:.209;
      line(cedar,[[s*a,.051,z-.25],[s*1.77,.728,z],[s*a,.048,z+.27]],.028);
      for(const d of sides)rod(cedar,[a*s,.173,z+.279*d],[.306*s,.557,z+.279*d],.023);
      if(!far){
        rod(wire,[s*.202,-.105,z],[s*2.595,.803,z+.106],.009);
        if(z<0)line(amber,[[s*.164,.047,-2.483],[s*.228,-.027,-1.73],[s*.301,-.091,.24],[s*.35,-.14,1.61],[s*.326,-.133,2.25]],.014);
      }
    }
  }
  fin(moss,[[.077,-3.397,-2.783],[.313,-3.407,-2.645],[.803,-3.404,-2.865],[.962,-3.26,-3.021]]);
  cockpit(0,.34,.628,.21,.341);
  for(const s of sides)mark('22',white,(u,v)=>[s*.046,.607+v,-3.106-s*u],.053);
  wheels(.526,-.602,1.639,.269,cedar,[[.241,-.212,1.021],[.242,-.189,2.198]],true);
  line(oak,[[0,-.036,-2.394],[0,-.29,-2.837],[0,-.344,-3.218]],.032);
}

// Sea Lion II. Two unequal decks, a high single pusher, flared keel and a raised tail.
function sealion({far,mark,wing,shell,fin,bays,float,cockpit,rod,line,box,prop}){
  const navy=0x11437a,azure=0x28649a, blueblack=0x102842;
  const h=[[-3.68,.066,.139,.411],[-2.739,.142,-.013,.393],[-1.30,.282,-.288,.316],
    [-.06,.397,-.466,.348],[.92,.423,-.499,.395],[1.766,.401,-.433,.421],[2.58,.324,-.269,.372],
    [3.014,.211,-.12,.242],[3.28,.031,.104,.169]];
  shell(navy,h,.739);
  shell(blueblack,h.map(([z,w,b,t])=>[z,w*.9,b-(t-b)*.34,b+(t-b)*.22]),.68);
  wing(azure,.038,.428,3.717,1.385,{taper:.88,rise:.129,ribs:12,edge:.158,tip:.358,hem:navy,bands:[[.769,.853,white]]});
  wing(azure,1.729,.375,4.196,1.47,{taper:.92,rise:.033,ribs:14,edge:.136,tip:.31,hem:navy,bands:[[.779,.855,white],[.873,.89,brass]]});
  bays(.145,1.74,.425,.375,.426,[1.89,3.047],blueblack);
  for(const s of sides){
    float(s*2.681,-.437,.531,.157,.713,azure,blueblack);
    for(const z of [.229,.843]){
      rod(blueblack,[s*2.681,-.382,z],[s*2.681,.159,z],.026);
      line(blueblack,[[s*.294,.234,z],[s*.16,1.211,z],[s*.584,1.75,z]],.041);
    }
    if(!far){
      line(white,h.map(([z,w,b,t])=>[s*w*.976,(b+t)/2-.103*(t-b),z]),.018);
      mark('G-EBAH',white,(u,v)=>{
        const z=-1.776-s*u;
        const w=z< -1.30?.282+(z+1.30)*.097:.282+(z+1.30)*.093;
        return [s*(w+.006),.177+v-.023*(z+1.76),z];
      },.058);
      line(white,[[s*.034,1.129,-3.429],[s*.036,1.179,-3.292],[s*.045,1.128,-3.173],[s*.052,.774,-3.173],[s*.048,.72,-3.316],[s*.042,.752,-3.443]],.029);
      for(let i=0;i<5;i++)box(brass,s*.229,1.253,.176+i*.117,.029,.187,.054,1);
    }
  }
  shell(blueblack,[[-.268,.139,1.043,1.399],[.082,.244,.996,1.49],[.779,.239,1.011,1.472],[.972,.146,1.092,1.395]],.62,0,1);
  box(brass,0,1.242,.985,.291,.33,.052,1);
  prop(0,1.227,-.52,1.013,1.024,-1);
  cockpit(0,.395,1.703,.253,.305);
  fin(navy,[[.29,-3.788,-2.28],[.884,-3.799,-2.781],[1.247,-3.678,-2.93],[1.34,-3.516,-3.123]]);
  wing(azure,.507,-3.038,1.523,.786,{taper:.691,sweep:.138,edge:.275,tip:.38,rise:0,ribs:6,thick:.047,hem:navy});
}

// Jabiru. Unusually tall blunt-ended cabin and two fore-and-aft nacelles.
function jabiru({far,mark,wing,shell,fin,box,line,rod,wheels,windows,prop}){
  const claret=0x792333, sepia=0x482e30, gold=0xdeb479, sand=0xf0d3a0;
  const h=[[-4.226,.063,-.119,.042],[-3.45,.192,-.204,.138],[-2.415,.314,-.37,.228],
    [-.79,.459,-.547,.425],[.53,.513,-.66,.999],[2.22,.513,-.676,1.032],[2.672,.465,-.616,1.014],[2.836,.39,-.57,.948]];
  shell(claret,h,.24);
  shell(sand,[[.21,.511,-.16,.799],[.52,.521,-.17,.851],[2.219,.521,-.17,.875],[2.673,.47,-.136,.846],[2.842,.401,-.104,.801]],.256);
  windows(.519,.262,[.65,1.044,1.438,1.832,2.226],.251,.356,sepia);
  for(const s of sides){
    box(sepia,s*.185,.292,2.851,.342,.502,.039);
    box(glass,s*.185,.296,2.878,.285,.413,.026,2);
    if(!far){
      box(gleam,s*.184,.424,2.898,.27,.057,.013,2);
      line(gold,[[s*.186,-.03,-3.42],[s*.313,-.118,-2.415],[s*.463,-.196,-.79],[s*.521,-.229,.532],[s*.519,-.236,2.223],[s*.457,-.207,2.68]],.021);
    }
    mark('F-ESAR',linen,(u,v)=>{
      const z=-1.445-s*u;
      const w=z<-.79?.459+(z+.79)*.089:.459+(z+.79)*.041;
      return [s*(w+.007),.045+v,z];
    },.072);
    for(let j=0;j<2;j++)rod(sepia,[s*.417,.054+j*.473,.517+j*.89],[s*3.87,1.16,.188+j*1.259],.037);
    const x=s*1.593;
    shell(sepia,[[-.279,.142,-.166,.157],[.048,.217,-.255,.214],[1.479,.222,-.254,.221],[1.873,.167,-.157,.16]],.38,x,1);
    for(const d of sides){
      const z=.784+1.229*d;
      prop(x,0,z,.876,d*.81+s*.159,d);
      for(const k of [-.23,.23])rod(sepia,[x,-.04,z-.404*d],[x+k,1.136,z-.669*d],.033);
      if(!far)for(let i=0;i<5;i++)box(brass,x+s*.225,.026,z-d*(.448+i*.094),.029,.179,.043,1);
    }
    rod(sepia,[x,-.168,1.07],[s*1.081,-.931,1.468],.058);
  }
  wing(sand,1.066,.742,5.763,2.236,{taper:.884,tip:.93,edge:.047,rise:.061,thick:.135,sweep:.127,
    ribs:18,hem:0xb59161,bands:[[.80,.869,claret],[.883,.916,sepia]]});
  wheels(1.081,-.961,1.468,.408,sepia,[[.431,-.49,1.914],[.421,-.462,.49]],true);
  line(oak,[[0,-.219,-3.271],[0,-.503,-3.88],[0,-.527,-4.177]],.041);
  wing(sand,.096,-3.711,1.982,.964,{taper:.875,tip:.891,edge:.073,ribs:6,thick:.069});
  fin(claret,[[-.296,-4.478,-3.631],[.11,-4.489,-3.011],[.857,-4.437,-3.442],[1.039,-4.266,-3.701]]);
}

const sculptors=[fabre,deperdussin,benoist,junkers,caproni,peyret,sealion,jabiru];

export function createF15(T,id,detail='near'){
  const i=catalogue.findIndex(row=>row.id===id);
  if(i<0)throw new RangeError('Unknown F15 art ID '+id);
  if(!['near','far'].includes(detail))throw new RangeError('Use near or far');
  const kit=atelier(T,detail==='far');
  sculptors[i](kit);
  return kit.finish(id);
}

export function createF15LOD(T,id,cut=36){
  if(!Number.isFinite(cut)||cut<=0)throw new RangeError('Positive art distance required');
  const lod=new T.LOD();
  lod.name=id;
  lod.addLevel(createF15(T,id),0);
  lod.addLevel(createF15(T,id,'far'),cut,.08);
  lod.levels[1].object.visible=false;
  return lod;
}

export function disposeF15(root){
  root.traverse(p=>{if(p.isMesh){p.geometry.dispose();p.material.dispose();}});
  root.removeFromParent();
}

