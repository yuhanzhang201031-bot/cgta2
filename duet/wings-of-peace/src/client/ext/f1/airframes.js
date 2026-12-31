/* Wings of Peace · F1. Original display miniatures, arbitrary art units.
 * X from nose to tail, Y up, Z across. No animation or physical properties.
 * One private key lets the same file run offline and via index.mjs. */
(() => {
  'use strict';
  const key = Symbol.for('WingsOfPeace.F1.exhibit.1');
  if (Object.prototype.hasOwnProperty.call(globalThis, key)) return;
  const cards = [
    { id:'f1-j6', title:'歼-6', code:'J-6', paint:'银铝 · 朱红', caption:'宽后掠翼与圆钝前缘，短而饱满的机身以双圆尾面收束。', tags:['后掠翼','分色环口','双圆尾面'] },
    { id:'f1-j7', title:'歼-7', code:'J-7', paint:'雾银 · 松绿', caption:'短三角翼贴近机身，座舱后方是低矮的背脊，尾端收成单圆。', tags:['紧凑三角翼','低背脊','单圆尾面'] },
    { id:'f1-j8', title:'歼-8', code:'J-8', paint:'瓷白 · 褐金', caption:'早期正面环口与修长机身相连，高耸垂尾下方并列两枚圆形尾面。', tags:['长三角翼','高垂尾','双圆尾面'] }
  ].map(c=>Object.freeze({...c,tags:Object.freeze(c.tags)}));
  // Shell sections [along, half-width, half-height, lift].
  // These are loose arrangements of surfaces, not scaled measurements.
  const forms = [
    {
      shell:[[-4.65,.495,.495,.02],[-4.44,.54,.54,.018],[-3.91,.60,.61,0],[-3.28,.62,.66,0],[-2.45,.645,.695,0],[-1.24,.679,.712,0],[-.4,.75,.712,0],[.48,.814,.697,0],[1.45,.805,.643,0],[2.58,.732,.562,.01],[3.55,.683,.48,.028],[4.27,.663,.413,.02],[4.42,.655,.385,.02]],
      wing:[[.30,-1.95,1.29,.04],[.93,-1.29,1.58,.044],[2.34,.20,2.24,.035],[3.51,1.53,2.85,.008],[3.83,1.95,2.97,0],[3.94,2.19,2.86,0],[3.98,2.36,2.69,0]],
      tail:[[.22,2.20,4.10,.15],[.94,2.89,4.36,.15],[1.98,4.05,4.84,.21],[2.11,4.31,4.78,.21]],
      sail:[[.26,1.18,4.16],[.68,1.99,4.21],[1.98,3.54,4.62],[2.31,3.99,4.70],[2.38,4.15,4.57]],
      belly:[[.27,1.94,3.65],[.96,3.03,3.92],[1.05,3.32,3.86]],
      glass:[[-3.52,.03,.54,.03],[-3.28,.25,.58,.21],[-2.96,.33,.593,.43],[-2.60,.36,.61,.488],[-2.08,.35,.62,.44],[-1.69,.285,.634,.31],[-1.26,.15,.64,.145],[-1.02,.044,.66,.05]],
      ridge:[[-1.96,.24,.62,.26],[-1.27,.255,.665,.20],[-.47,.21,.68,.133],[.69,.177,.64,.112],[2.84,.135,.51,.205],[3.79,.087,.42,.109]],
      coating:0xb3c0c8, lower:0x98aaba, edge:0xc63b34, trim:0xf2c987, cap:0x9f312c, seam:0x71808a,
      badge:[.46,.565,.303], finBadge:[.625,.53,.265], number:[-3.00,.14,.294,'06'], twin:true, aft:.311, canopyFrames:[.30,.79], fences:[.277,.689], tip:.88
    },
    {
      shell:[[-4.52,.394,.395,.018],[-4.27,.433,.43,.014],[-3.70,.494,.495,.008],[-3.19,.529,.537,0],[-2.55,.555,.58,0],[-1.71,.555,.587,0],[-.45,.583,.602,0],[.64,.62,.608,0],[1.8,.574,.548,0],[3.08,.475,.476,.02],[3.93,.42,.423,.017],[4.38,.403,.402,.002]],
      wing:[[.22,-2.00,1.94,-.076],[.88,-1.08,1.99,-.056],[1.95,.47,2.12,-.037],[2.85,1.74,2.19,-.03],[2.94,1.94,2.175,-.026]],
      tail:[[.22,2.14,4.02,-.094],[.73,2.75,4.13,-.106],[1.67,3.95,4.33,-.106],[1.72,4.055,4.29,-.106]],
      sail:[[.28,.73,4.26],[.72,1.98,4.28],[1.94,3.47,4.22],[2.17,3.8,4.16],[2.22,3.92,4.13]],
      belly:[[.32,1.92,4.12],[.83,2.97,4.30],[1.05,3.66,4.3]],
      glass:[[-3.21,.045,.445,.065],[-2.92,.238,.475,.292],[-2.56,.289,.495,.41],[-2.1,.291,.511,.392],[-1.77,.26,.535,.293],[-1.50,.153,.54,.18],[-1.28,.057,.543,.087]],
      ridge:[[-1.94,.236,.507,.28],[-1.42,.226,.538,.24],[-.11,.16,.553,.184],[1.84,.134,.505,.18],[3.18,.114,.427,.115],[3.68,.055,.38,.055]],
      coating:0xc5d8d9, lower:0xa7c2c7, edge:0x28635c, trim:0xf6e5cb, cap:0x347762, seam:0x768c94,
      badge:[.411,.564,.257], finBadge:[.508,.575,.242], number:[-2.91,.08,.277,'07'], twin:false, aft:.392, canopyFrames:[.317,.775], fences:[.621], tip:.902
    },
    {
      shell:[[-4.54,.364,.37,.012],[-4.19,.393,.403,.012],[-3.55,.407,.428,.012],[-2.85,.42,.456,.012],[-1.88,.45,.49,0],[-.8,.485,.501,0],[.30,.547,.512,0],[1.47,.60,.477,.013],[2.19,.622,.438,.022],[3.47,.576,.378,.022],[4.10,.549,.317,.022],[4.43,.538,.293,.022]],
      wing:[[.21,-1.54,2.25,.04],[.79,-.57,2.235,.045],[1.92,1.14,2.29,.023],[2.45,1.94,2.34,.016],[2.54,2.12,2.315,.015]],
      tail:[[.24,2.43,4.22,-.067],[.68,2.95,4.38,-.079],[1.45,3.99,4.59,-.077],[1.54,4.16,4.57,-.07]],
      sail:[[.17,.87,4.22],[.577,1.57,4.27],[1.70,3.14,4.33],[2.048,3.66,4.30],[2.08,3.72,4.23]],
      belly:[[.125,2.25,4.25],[.568,3.32,4.35],[.659,3.69,4.33]],
      glass:[[-3.54,.028,.38,.042],[-3.27,.182,.391,.197],[-3.03,.233,.403,.305],[-2.72,.23,.42,.329],[-2.32,.21,.42,.262],[-2.03,.18,.43,.17],[-1.82,.11,.44,.122]],
      ridge:[[-2.53,.197,.41,.216],[-2.15,.221,.435,.205],[-1.75,.20,.448,.18],[-.36,.172,.462,.16],[.72,.164,.434,.17],[1.8,.17,.41,.21],[2.46,.132,.37,.171],[3.15,.082,.364,.098],[3.63,.029,.357,.032]],
      coating:0xecebe3, lower:0xc8d2d3, edge:0xa86935, trim:0xefe0be, cap:0x607946, seam:0x98a1a4,
      badge:[.378,.598,.216], finBadge:[.506,.54,.225], number:[-3.22,.035,.239,'08'], twin:true, aft:.246, canopyFrames:[.303,.72], fences:[.605], tip:.927
    }
  ];
  const TAU=Math.PI*2, {sin,cos}=Math, clamp=x=>Math.max(0,Math.min(1,x));
  const mix=(a,b,t)=>a+(b-a)*t, lerp=(a,b,t)=>a.map((p,i)=>mix(p,b[i],t));
  const sub=(a,b)=>a.map((p,i)=>p-b[i]), add=(a,b)=>a.map((p,i)=>p+b[i]);
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const mul=(a,k)=>a.map(p=>p*k);
  const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u];
  const norm=a=>mul(a,1/(Math.hypot(...a)||1));
  const rgb=c=>[c>>16,(c>>8)&255,c&255].map(v=>v/255);
  const tint=(c,k)=>rgb(c).map(v=>clamp(v*k));
  function row(table,x) {
    let j=1;
    while(j<table.length-1 && x>table[j][0])j++;
    const a=table[j-1], b=table[j];
    return lerp(a,b,clamp((x-a[0])/(b[0]-a[0])));
  }
  function build(id,lod='near') {
    const type=cards.findIndex(c=>c.id===id);
    if(type<0 || !['near','far'].includes(lod))throw new RangeError('Unknown F1 exhibit or LOD');
    const f=forms[type], near=lod==='near', sides=near?36:12, buffers=new Map();
    const steel=0x68747c, ink=0x273237, rim=0xc8cacc, gold=0xf1b34b, red=0xb82125;
    function part(material) {
      if(!buffers.has(material)) buffers.set(material,{material,positions:[],normals:[],colors:[],indices:[]});
      return buffers.get(material);
    }
    function vertex(b,p,n,c) {
      b.positions.push(...p);b.normals.push(...n);b.colors.push(...(typeof c==='number'?rgb(c):c));
      return b.positions.length/3-1;
    }
    function tri(b,i,j,k) {
      const a=b.positions.slice(3*i,3*i+3), d=sub(b.positions.slice(j*3,j*3+3),a), e=sub(b.positions.slice(k*3,k*3+3),a);
      const face=cross(d,e);
      if(dot(face,face)<1e-18)return;
      if(dot(face,b.normals.slice(3*i,3*i+3))<0)b.indices.push(i,k,j);
      else b.indices.push(i,j,k);
    }
    function quad(p,q,r,s,n,c,mat='enamel') {
      const b=part(mat),i=vertex(b,p,n,c);
      for(const point of [q,r,s])vertex(b,point,n,c);
      tri(b,i,i+1,i+2);tri(b,i,i+2,i+3);
    }
    function grid(u,v,point,color,mat='skin') {
      const b=part(mat);
      for(let j=0;j<=v;j++)for(let i=0;i<=u;i++){
        const [p,n]=point(i/u,j/v), index=vertex(b,p,n,typeof color==='function'?color(i/u,j/v):color);
        if(i && j){tri(b,index-u-2,index-u-1,index);tri(b,index-u-2,index,index-1)}
      }
    }
    function path(points,n,w,c,mat='enamel'){
      if(points.length<2)return;
      const edges=points.map((p,i)=>{
        const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)];
        const v=mul(norm(cross(n,sub(b,a))),w/2);
        return [add(p,v),sub(p,v)];
      });
      for(let i=1;i<edges.length;i++)quad(edges[i-1][0],edges[i-1][1],edges[i][1],edges[i][0],n,c,mat);
    }
    const nose=f.shell[0][0], tail=f.shell.at(-1)[0];
    function bodyAt(x,t,d=0) {
      const [,w,h,y]=row(f.shell,x);
      const a=row(f.shell,x-.26),b=row(f.shell,x+.26);
      const n=norm([((a[1]-b[1])*sin(t)**2+(a[2]-b[2])*cos(t)**2)/.52,cos(t),sin(t)*h/w]);
      return [[x,y+(h+d)*cos(t),(w+d)*sin(t)],n];
    }
    function band(x0,x1,t0,t1,color,lift=.007,mat='enamel',steps=sides) {
      grid(1,steps,(u,v)=>bodyAt(mix(x0,x1,u),mix(t0,t1,v),lift),color,mat);
    }
    for(let i=1;i<f.shell.length;i++){
      const a=f.shell[i-1][0],b=f.shell[i][0];
      grid(1,sides,(u,v)=>bodyAt(mix(a,b,u),v*TAU),
        (u,v)=>mul(lerp(rgb(f.coating),rgb(f.lower),clamp(.34-cos(v*TAU)*1.3)),near?[.991,1.015,1,.966][i%4]:1));
      if(near && i<f.shell.length-1)band(b-.005,b+.005,0,TAU,tint(f.seam,1.24));
    }
    // Sealed relief medallions, including the dark centers. No interior geometry.
    function lathe(rings,z=0,y=0) {
      for(let i=1;i<rings.length;i++){
        const [x0,r0]=rings[i-1], [x1,r1,c,m='alloy']=rings[i],dx=x1-x0,dr=r1-r0;
        grid(1,sides,(u,v)=>{
          const r=mix(r0,r1,u),t=TAU*v;
          return [[mix(x0,x1,u),y+r*cos(t),z+r*sin(t)],norm([-dr,dx*cos(t),dx*sin(t)])]
        },c,m);
      }
    }
    const R=f.shell[0][1],ny=f.shell[0][3];
    lathe([[nose-.085,0],[nose-.085,.86*R,ink,'enamel'],[nose-.11,.89*R,steel],[nose-.12,.952*R,rim],[nose-.069,R,0xe7e5d9],[nose+.03,R*1.01,steel]],0,ny);
    band(nose,nose+(type===0?.243:.082),0,TAU,type===0?f.edge:rim,.008,'alloy');
    if(type===0){
      quad([nose-.109,-.43,-.043],[nose-.109,.465,-.043],[nose-.109,.465,.043],[nose-.109,-.43,.043],[-1,0,0],0xe1ddce);
      band(nose+.24,nose+.275,0,TAU,f.trim);
    }else{
      const p=type===1?.398:.42;
      lathe([[nose-p,0],[nose-p+.035,.061,f.cap,'skin'],[nose-.17,R*.55,f.cap,'skin'],[nose-.079,R*.62,f.cap,'skin']],0,ny);
    }
    const end=f.shell.at(-1);
    grid(1,sides,(u,v)=>[[tail,end[3]+u*end[2]*cos(v*TAU),u*end[1]*sin(v*TAU)],[1,0,0]],steel,'alloy');
    for(const s of f.twin?[-1,1]:[0]){
      const r=f.aft;
      lathe([[tail-.20,r],[tail+.053,r,steel],[tail+.188,.919*r,0x716960],[tail+.20,r*.879,rim],[tail+.20,r*.783,0x625951],[tail+.185,r*.728,0x393e40],[tail+.185,0,0x22272b,'enamel']],s*r*1.013,end[3]);
      if(near)lathe([[tail+.05,r*1.013],[tail+.074,r*1.008,0xafa798]],s*r*1.013,end[3]);
    }
    // Dome and spine contact the skin below the visible sill.
    function crown(rows,glass) {
      const step=near?16:6, count=rows.length-1;
      function section(u,v,d=0) {
        const j=Math.min(count-1,Math.floor(u*count)),a=rows[j],b=rows[j+1];
        const [x,w,h,r]=lerp(a,b,u*count-j);
        const t=Math.PI*(v-.5)*1.31, slope=(b[3]+b[2]-a[3]-a[2])/(b[0]-a[0]);
        return [[x,h+(r+d)*cos(t),(w+d)*sin(t)],norm([-slope*cos(t),cos(t),sin(t)*r/w])];
      }
      grid(count,step,section,glass?(u,v)=>lerp(rgb(0x142939),rgb(0x447d91),clamp(.84-1.14*Math.abs(v-.5)-.28*u)):tint(f.coating,.95),glass?'glass':'skin');
      if(near && glass) {
        for(const u of f.canopyFrames){
          grid(1,step,(i,v)=>section(u+(i-.5)*.027,v,.006),0x26363e,'alloy');
          grid(1,step,(i,v)=>section(u+(i-.5)*.016,v,.012),tint(f.coating,.85),'alloy');
        }
        for(const v of [.213,.787])grid(count,1,(u,i)=>section(u,v+(i-.5)*.046,.01),steel,'alloy');
        grid(count,1,(u,i)=>section(u,.5+(i-.5)*.016,.012),0xabc4c6,'alloy');
      }
    }
    crown(f.ridge,false);
    crown(f.glass,true);
    // Original gold-edged star and stripe motif. Unit numbers are exhibit numbers.
    function mark(at,n,r,rot=1) {
      const p=(a,b,h)=>at(a*r*rot,b*r,h);
      const bar=(a,b,c,d,h,col)=>quad(p(a,c,h),p(a,d,h),p(b,d,h),p(b,c,h),n,col);
      if(near)bar(-1.75,1.75,-.307,.307,.013,gold);
      bar(-1.71,1.71,-.239,.239,.017,red);
      for(const [rad,dep,color] of near?[[1,.020,gold],[.829,.025,red]]:[[.96,.023,red]]){
        const b=part('enamel'),v=vertex(b,p(0,0,dep),n,color);
        for(let j=0;j<10;j++){
          const t=j*Math.PI/5, l=rad*(j%2?.438:1);
          vertex(b,p(l*sin(t),l*cos(t),dep),n,color);
        }
        for(let j=0;j<10;j++)tri(b,v,v+1+j,v+1+(j+1)%10);
      }
      if(near)bar(-.25,.25,-.039,.039,.027,gold);
    }
    function stencil(s) {
      const [x,y,size,digits]=f.number;
      const n=[0,0,s],strokes=[
        [[.07,1],[.56,1]],[[.56,.94],[.56,.57]],[[.56,.43],[.56,.066]],
        [[.49,0],[.064,0]],[[0,.063],[0,.44]],[[0,.56],[0,.94]],[[.055,.5],[.51,.5]]];
      const shape={'0':[0,1,2,3,4,5],'6':[0,2,3,4,5,6],'7':[0,1,2],'8':[0,1,2,3,4,5,6]};
      for(let i=0;i<digits.length;i++){
        for(const seg of shape[digits[i]]){
          path(strokes[seg].map(([a,b])=>{
            const u=x+(a+.894*i-.71)*size*s, [,w,h,k]=row(f.shell,u),v=y+(b-.5)*size;
            return [u,v,s*(w*Math.sqrt(1-((v-k)/h)**2)+.013)];
          }),n,size*.136,red);
        }
      }
    }
    function blade(table,kind,s,offset=0) {
      const vertical=kind==='sail'||kind==='belly', isWing=kind==='wing',up=kind==='belly'?-1:1;
      const root=table[0][0],tip=table.at(-1)[0],thick=isWing?.082:vertical?.057:.044;
      const normal=d=>vertical?[0,0,d]:[0,d,0];
      const chord=near?[0,.05,.215,.54,.803,1]:[0,.27,1];
      const span=table.map(r=>(r[0]-root)/(tip-root));
      function at(a,t,d=1,lift=0){
        const [r,x1,x2,k=0]=row(table,mix(root,tip,a));
        const z=d*(thick*(1-.72*a)*(.15+.85*Math.sin(Math.PI*Math.sqrt(clamp(t))))+lift);
        return vertical?[mix(x1,x2,t),up*r,offset+z]:[mix(x1,x2,t),k+z,s*r];
      }
      const outward=d=>normal(d);
      function surface(a,t,d,lift) {
        const dv=sub(at(a+.0001,t,d),at(a-.0001,t,d));
        const du=sub(at(a,t+.0001,d),at(a,t-.0001,d));
        let n=norm(cross(du,dv));
        if(dot(n,outward(d))<0)n=mul(n,-1);
        return [at(a,t,d,lift),n];
      }
      function patch(a,b,u,v,d,lift,color,nu=1,nv=1){
        grid(nu,nv,(x,y)=>surface(mix(a,b,x),mix(u,v,y),d,lift),color,'enamel');
      }
      for(const d of [-1,1]){
        const base=vertical?f.coating:d>0?f.coating:f.lower;
        grid(span.length-1,chord.length-1,(x,y)=>surface(span[Math.round(x*(span.length-1))],chord[Math.round(y*(chord.length-1))],d,0),
          (x,y)=>tint(base,(.88+.123*Math.min(1,x*2.3))*(.99+.018*cos(y*8))));
        const n=outward(d);
        if(isWing||kind==='sail'){
          patch(f.tip,1,.008,.995,d,.006,f.edge,2,near?6:2);
          if(near)patch(f.tip-.025,f.tip-.008,.01,.991,d,.006,f.trim,1,5);
          if(d===1 || vertical){
            const [a,t,r]=isWing?f.badge:f.finBadge;
            const center=at(a,t,d,.012);
            mark((x,y,lift)=>{
              const extent=mix(root,tip,a)+(vertical?y:x*s),[w,x0,x1]=row(table,extent);
              const u=(w-root)/(tip-root),v=((vertical?x:center[0]-y)+(vertical?center[0]:0)-x0)/(x1-x0);
              return at(u,v,d,vertical?lift*.58:lift);
            },n,r);
          }
        }
        if(near) {
          const seam=tint(f.seam,1.08);
          const a0=isWing?.11:.15, a1=kind==='sail'?.908:.88;
          const stripe=(v0,v1,u0,u1,w=.009,c=seam)=>{
            path(Array.from({length:13},(_,i)=>at(mix(v0,v1,i/12),mix(u0,u1,i/12),d,.007)),n,w,c);
          };
          stripe(a0,a1,.765,.792,.013);stripe(a0,a1,.054,.075,.008);
          for(const a of isWing?[.23,.55,.809]:[.44,.805])stripe(a,a,.06,.986);
          if(isWing){
            stripe(.174,.825,.352,.338,.008);
            stripe(.31,.32,.77,.987,.013);
            stripe(.61,.63,.781,.99,.013);
            patch(.115,.252,.49,.63,d,.006,tint(base,.85),3,2);
            if(d===1)for(const a of f.fences){
              const edge=(t,h)=>add(at(a,t),[0,h,0]);
              const h=type===0?.104:.064;
              for(const [l,m,h1,h2] of [[.005,.06,.007,h],[.06,.30,h,h*.85],[.30,.59,h*.85,.004]]){
                const P=edge(l,-.012),Q=edge(l,h1),R=edge(m,h2),S=edge(m,-.012);
                const N=norm(cross(sub(Q,P),sub(S,P)));
                quad(P,Q,R,S,N,tint(base,.78),'skin');
                path([Q,R],N,.014,0xf1ece0,'alloy');
              }
            }
            for(let j=0;j<20;j++){
              const a=.255+j*.026;
              patch(a,a+.005,.729,.739,d,.008,f.seam);
            }
          }
        }
      }
      function edge(a,b,t,u){
        const p=at(a,t),q=at(b,u),r=at(b,u,-1),v=at(a,t,-1);
        let n=norm(cross(sub(q,p),sub(v,p)));
        if(dot(n,sub(p,at(.4,.44)))<0)n=mul(n,-1);
        quad(p,q,r,v,n,a>=f.tip?f.edge:t===0?rim:steel,'alloy');
      }
      for(let i=1;i<span.length;i++)for(const t of [0,1])edge(span[i-1],span[i],t,t);
      for(let i=1;i<chord.length;i++)edge(1,1,chord[i-1],chord[i]);
    }
    for(const s of [-1,1]){
      blade(f.wing,'wing',s);
      blade(f.tail,'tail',s);
      if(type===2)blade(f.belly,'belly',s,s*.25);
      if(near){
        stencil(s);
        for(let j=1;j<f.shell.length;j++){
          const x0=f.shell[j-1][0],x1=f.shell[j][0];
          for(const t of [1.02,2.22])band(x0,x1,s*t,s*(t+.012),tint(f.seam,1.13),.005,'enamel',1);
          if(j%2===0 && j<10){
            for(let i=0;i<14;i++){
              const t=.22+i*.19;
              band(x1-.041,x1-.024,s*t,s*(t+.026),f.seam,.007,'enamel',1);
            }
          }
        }
        const details=[
          [[-1.12,.36],[.14,.25],[1.22,.38],[2.45,.29],[3.65,.26]],
          [[-1.39,.18],[-1.18,.18],[.93,.27],[1.3,.27],[2.58,.38]],
          [[-1.59,.25],[-1.27,.25],[.38,.32],[1.59,.36],[3.83,.30]]
        ];
        for(const [x,w] of details[type]){
          const t=1.35;
          band(x,x+w,s*(t-.17),s*(t+.17),tint(f.coating,.811),.007,'enamel',4);
          band(x+.013,x+w-.013,s*(t-.139),s*(t+.139),tint(f.coating,.96),.013,'enamel',4);
          for(let j=0;j<3;j++)band(x+.049+j*.053,x+.069+j*.053,s*(t-.057),s*(t+.058),steel,.018,'alloy',1);
        }
        for(const x of [[2.87,3.05,3.23],[3.64,3.78],[2.25,2.36,2.47,2.58]][type])
          band(x,x+.055,s*1.09,s*1.67,steel,.009,'alloy',6);
        for(const x of [-3.84,-3.77])band(x,x+.036,s*1.285,s*1.58,f.edge,.009,'enamel',3);
        band(-2.05,-1.77,s*1.29,s*1.36,gold,.009,'enamel',1);
        band(-2.04,-1.72,s*1.39,s*1.432,ink,.009,'enamel',1);
      }
    }
    blade(f.sail,'sail',1);
    if(type!==2)blade(f.belly,'belly',1);
    if(type===0) {
      if(near)for(const [a,b] of [[-4.36,-3.91],[-3.91,-3.28],[-3.28,-3.22]])
        band(a,b,-.46,.46,0x3a474b,.015,'enamel',8);
      band(3.40,3.53,0,TAU,f.edge,.012);
      // Small raised, rounded spine end, a visible shape cue in profile.
      lathe([[3.58,.046],[3.85,.114,tint(f.coating,.90)],[4.49,.101,f.coating],[4.55,.068,rim],[4.56,0,steel]],0,.525);
    }
    if(type===1){
      band(3.052,3.279,0,TAU,f.edge,.009);
      if(near){
        band(3.33,3.37,0,TAU,f.edge,.010);
        band(3.283,3.32,0,TAU,f.trim,.01);
        for(const [a,b] of [[-4.37,-4.27],[-4.27,-3.70],[-3.70,-3.19],[-3.19,-3.06]])
          band(a,b,-.43,.43,0x305250,.015,'enamel',9);
      }
    }
    if(type===2){
      band(2.908,3.067,0,TAU,f.edge,.012);
      if(near){
        band(2.866,2.906,0,TAU,f.trim,.012);
        band(3.079,3.122,0,TAU,red,.012);
        for(const s of [-1,1])for(let j=1;j<8;j++){
          const x0=f.shell[j-1][0],x1=f.shell[j][0];
          band(x0,x1,s*1.896,s*1.948,f.edge,.009,'enamel',1);
        }
      }
    }
    const groups=Array.from(buffers.values(),b=>({
      material:b.material,positions:new Float32Array(b.positions),normals:new Float32Array(b.normals),
      colors:new Float32Array(b.colors),indices:new Uint16Array(b.indices)
    }));
    return {id,lod,groups,triangles:groups.reduce((n,b)=>n+b.indices.length/3,0)};
  }
  Object.defineProperty(globalThis,key,{value:Object.freeze({cards:Object.freeze(cards),build})});
})();
