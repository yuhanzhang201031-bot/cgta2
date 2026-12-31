/* F12 • Wings of Peace • original, static exhibition miniatures.
 * No game state, animation or external assets. Distances are arbitrary art units.
 * +Y is up and +Z points to the painted nose. The sculpting helpers use aft-positive s.
 */
(function (root, make) {
  const art = make();
  if (typeof module !== 'undefined' && module.exports) module.exports = art;
  else root.F12Art = art;
})(globalThis, function () {
  'use strict';
  const PI = Math.PI, TAU = 2*PI, {cos, sin, abs, sqrt} = Math;
  const catalog = Object.freeze([
    {id:'f12-tu95', name:'图-95', latin:'Tupolev Tu-95', finish:'银灰蒙皮 · 琥珀桨尖', alias:'Bear'},
    {id:'f12-vulcan', name:'火神', latin:'Avro Vulcan', finish:'苔绿迷彩 · 象牙白腹面', alias:'Avro 698'}
  ].map(Object.freeze));
  const lerp=(a,b,t)=>a+(b-a)*t, sq=x=>x*x;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const plus=(a,b,f=1)=>a.map((v,i)=>v+f*b[i]);
  const mul=(a,f)=>a.map(v=>v*f);
  const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x];
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const unit=v=>mul(v,1/(Math.hypot(...v)||1));
  const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
  const range=(n,a=0,b=1)=>Array.from({length:n+1},(_,i)=>lerp(a,b,i/n));
  const split=(arr,n)=>arr.flatMap((x,i)=>i?range(n,arr[i-1],x).slice(1):[x]);
  const rgb=c=>[(c>>16)/255,((c>>8)&255)/255,(c&255)/255];
  const paint=(c,r=.55,m=.12,pattern=0)=>[...rgb(c),r,m,pattern];
  const tint=(p,k)=>[...p.slice(0,3).map(x=>clamp(x*k)),...p.slice(3)];
  const silver=paint(0xb9c8cd,.39,.58), shell=paint(0xd1dadd,.41,.45);
  const edge=paint(0xedf3ec,.34,.56), steel=paint(0x71848e,.46,.56);
  const stripe=paint(0x334959,.44,.26), seam=paint(0x627783,.55,.38);
  const glass=paint(0x133747,.16,.45), sky=paint(0x246077,.19,.37);
  const night=paint(0x152330,.56,.15), voidPaint=paint(0x0c151a,.86,0);
  const orange=paint(0xc84326,.43,.2), amber=paint(0xffb23d,.4,.22);
  const ivory=paint(0xe1dfcd,.65,.09), light=paint(0xf7efe0,.59,.11);
  const camo=paint(0xffffff,.67,.08,1), moss=paint(0x536148,.64,.1);
  const slate=paint(0x515e68,.58,.12), dark=paint(0x333e3d,.53,.14);
  const both=[-1,1];

  // One coherent two-colour textile across the fin, the spine and the delta.
  function field(x,s) {
    return .73*sin(2.05*x+.78*s+.48*sin(3*s))+
      .58*cos(2.39*s-1.08*x+.55*cos(1.95*x))+
      .22*sin(4.61*x+1.96*s)+.21*cos(4.3*s-2.15*x)+.084*sin(8*x-4.6*s);
  }
  function swatch(far) {
    const size=far?128:768, data=new Uint8Array(size*size*4);
    for (let j=0;j<size;j++) for (let i=0;i<size;i++) {
      const a=field((i+.5)*16/size-8,(j+.5)*16/size-8);
      const f=clamp(.5+a*(far?5:14)), idx=(i+j*size)*4;
      for(let k=0;k<3;k++) data[idx+k]=Math.round(255*lerp(slate[k],moss[k],f));
      data[idx+3]=255;
    }
    return {size,data};
  }
  // Non-overshooting interpolation for hand-drawn cross sections.
  function profile(rows,soft=true) {
    return s=>{
      let i=1;
      while(i<rows.length-1 && rows[i][0]<s)i++;
      const a=rows[i-1], b=rows[i], d=b[0]-a[0], t=clamp((s-a[0])/d);
      const out=[s];
      for(let k=1;k<a.length;k++){
        const slope=(u,v)=>(v[k]-u[k])/(v[0]-u[0]);
        const mid=(x,y)=>x*y<=0?0:2*x*y/(x+y);
        const m=slope(a,b);
        const da=i===1?m:mid(slope(rows[i-2],a),m);
        const db=i===rows.length-1?m:mid(m,slope(b,rows[i+1]));
        out.push(soft?lerp(a[k],b[k],t*t*(3-2*t))+t*(1-t)*d*((1-t)*da-t*db):lerp(a[k],b[k],t));
      }
      return out;
    };
  }
  function build(id,lod='near') {
    if(!catalog.some(r=>r.id===id)||!['near','far'].includes(lod))throw Error('Unknown F12 exhibit or LOD');
    const far=lod==='far', vertices=[], pieces=[];
    
    function label(name){pieces.push({name,first:vertices.length/12});}
    function tri(a,b,c,p) {
      // The scene's z flip changes winding. Keep only non-degenerate faces.
      const v=cross(sub(b[0],a[0]),sub(c[0],a[0]));
      if(dot(v,v)<1e-19)return;
      if(dot(v,plus(plus(a[1],b[1]),c[1]))>0)[b,c]=[c,b];
      for(const [xyz,n] of [a,b,c])vertices.push(xyz[0],xyz[1],-xyz[2],n[0],n[1],-n[2],...p);
    }
    function grid(us,vs,point,out,mat) {
      const du=(us[us.length-1]-us[0])*.0005, dv=(vs[vs.length-1]-vs[0])*.0005;
      const rows=us.map(u=>vs.map(v=>{
        const pos=point(u,v),up=out(u,v);
        const a=sub(point(u+du,v),point(u-du,v)), b=sub(point(u,v+dv),point(u,v-dv));
        let n=unit(cross(a,b));
        if(dot(n,n)<.1)n=unit(up);
        else if(dot(n,up)<0)n=mul(n,-1);
        return [pos,n];
      }));
      for(let i=1;i<us.length;i++)for(let j=1;j<vs.length;j++){
        const a=rows[i-1][j-1],b=rows[i][j-1],c=rows[i][j],d=rows[i-1][j];
        const p=typeof mat==='function'?mat((us[i-1]+us[i])/2,(vs[j-1]+vs[j])/2):mat;
        tri(a,b,c,p);tri(a,c,d,p);
      }
    }
    function lid(center,points,out,p){
      const a=[center,unit(out)];
      for(let i=0;i<points.length-1;i++)tri(a,[points[i],a[1]],[points[i+1],a[1]],p);
    }
    const signedPow=(x,e)=>Math.sign(x)*Math.pow(abs(x),e);
    // [s, half breadth, crown, keel, vertical centre]. A continuous painted skin.
    function spindle(rows,x,mat,segments=far?9:32,steps=far?1:3,exponent=1,ends) {
      const prof=profile(rows), us=split(rows.map(v=>v[0]),steps), vs=range(segments,0,TAU);
      function at(s,a,lift=0) {
        const [,w,t,b,y]=prof(s), sn=sin(a),cs=cos(a);
        return [x+(w+lift)*signedPow(cs,exponent),y+((sn<0?b:t)+lift)*signedPow(sn,exponent),s];
      }
      const radial=(s,a)=>[cos(a),sin(a),0];
      grid(us,vs,at,radial,mat);
      for(const k of both){
        const s=k<0?us[0]:us[us.length-1];
        lid([x,prof(s)[4],s],vs.map(a=>at(s,a)),[0,0,k],ends?.[k<0?0:1]||(typeof mat==='function'?mat(s,0):mat));
      }
      function patch(s0,s1,a0,a1,p,lift=.008,ns=1,na=2,slant=0) {
        const atS=(s,a)=>s+(a-a0)/(a1-a0)*slant;
        grid(range(ns,s0,s1),range(na,a0,a1),(s,a)=>at(atS(s,a),a,lift),radial,p);
      }
      function ring(s,w,p,lift=.006){patch(s,s+w,0,TAU,p,lift,1,segments);}
      function windowPair(s0,s1,a,b,p,slant=0,level=.014) {
        patch(s0,s1,a,b,p,level,3,5,slant);
        patch(s0,s1,PI-a,PI-b,p,level,3,5,slant);
      }
      return {at,patch,ring,windowPair,prof};
    }
    // [distance from centre, front, back, baseline, thickness]. Both faces wrap the rim.
    function panel(rows,side,top,under,vertical=false,soft=false,n=far?1:3) {
      const shape=profile(rows,soft), us=split(rows.map(r=>r[0]),n);
      const angles=range(far?8:24,0,TAU);
      function skin(u,v,k=1,lift=0) {
        const [,f,b,h,r]=shape(u);
        const depth=r*sqrt(Math.max(0,4*v*(1-v)))*(1.23-.73*v);
        const t=h+k*(depth+lift);
        return vertical?[t,u,lerp(f,b,v)]:[u*side,t,lerp(f,b,v)];
      }
      const normal=k=>vertical?[k,0,0]:[0,k,0];
      const edgeAt=(u,a)=>skin(u,.5-.5*cos(a),sin(a)<0?-1:1);
      grid(us,angles,edgeAt,(u,a)=>plus(normal(sin(a)),[0,0,-cos(a)]),
        (u,a)=>{
          const k=sin(a)>0, v=.5-.5*cos(a),p=k?top:under;
          return typeof p==='function'?p(u,v):p;
        });
      for(const k of both){
        const u=k<0?us[0]:us[us.length-1], [,f,b,h]=shape(u);
        lid(vertical?[h,u,(f+b)/2]:[u*side,h,(f+b)/2],angles.map(a=>edgeAt(u,a)),vertical?[0,k,0]:[k*side,0,0],typeof top==='function'?top(u,.5):top);
      }
      function stripe(u0,u1,v0,v1,p,k=1,h=.01,nu=1,nv=3) {
        grid(range(nu,u0,u1),range(nv,v0,v1),(u,v)=>skin(u,v,k,h),()=>normal(k),p);
      }
      function round(u,s,r,p,k=1,raise=.013){
        const pt=(d,a)=>{
          const l=u+d*cos(a),[,f,b]=shape(l);
          return skin(l,(s+sin(a)*d-f)/(b-f),k,raise);
        };
        grid([0,r*.55,r],range(28,0,TAU),pt,()=>normal(k),p);
      }
      return {skin,stripe,round,shape};
    }
    function diskFeather(pane,u,s,r,k,colors) {
      for(let i=0;i<3;i++)pane.round(u,s,r*[1,.70,.41][i],colors[i],k,.014+i*.005);
    }
    // Fixed luminous panes on a curved painted brow, with mullions left in relief.
    function glazing(body,s0,s1,a,b,shift,count) {
      body.windowPair(s0-.025,s1+.025,a-.028,b+.028,stripe,shift,.011);
      for(let j=0;j<count;j++){
        const t=j/count,g=(j+1)/count;
        body.windowPair(lerp(s0,s1,t)+.017,lerp(s0,s1,g)-.017,a,b,j?glass:sky,shift,.019);
      }
    }
    function silverBody(){
      label('tu95 / spindle');
      const body=spindle([
        [-5.78,.055,.063,.058,-.13],[-5.66,.18,.145,.146,-.12],[-5.41,.254,.225,.22,-.092],
        [-5.05,.317,.30,.29,-.042],[-4.71,.37,.455,.329,-.014],[-4.36,.394,.489,.362,0],
        [-3.93,.402,.421,.39,0],[-2.88,.404,.407,.39,0],[-.45,.41,.415,.403,0],
        [1.52,.391,.39,.38,.015],[2.38,.36,.377,.349,.052],[3.54,.292,.313,.26,.136],
        [4.53,.208,.239,.19,.19],[5.23,.169,.18,.145,.201],[5.65,.079,.098,.087,.21]
      ],0,(s,a)=>far && s > -5.05 && s < -4.19 && sin(a)>.24 ? glass :
        s< -5.43?night:s>5.41?steel:sin(a)<-.38?shell:sin(a)>.76?edge:silver,far?10:36);
      if(far)return;
      label('tu95 / glazing and trim');
      body.ring(-5.434,.032,edge);
      body.windowPair(-5.62,-5.46,-.36,.6,sky,.01,.012);
      body.windowPair(-5.35,-4.91,.54,1.56,stripe,.10,.012);
      body.windowPair(-5.326,-5.032,.606,1.474,night,.076,.019);
      glazing(body,-4.96,-4.21,.38,1.515,.165,3);
      body.windowPair(-4.13,-2.92,.2,.31,stripe,-.064);
      body.windowPair(-4.12,-3.29,.08,.145,orange,-.038);
      for(const s of [-3.67,-3.21,-2.92,1.98,2.31,3.93]){
        body.windowPair(s,s+.106,.385,.67,steel,0,.014);
        body.windowPair(s+.012,s+.094,.416,.641,glass,0,.022);
      }
      for(const s of [-4.04,-3.9,-3.39,-2.8,-2.19,-1.78,-1.32,-.59,.24,1.04,1.73,2.57,3.21,3.72,4.2,4.9]){
        body.ring(s,.011,tint(steel,1.25));
        body.ring(s+.014,.008,edge);
      }
      for(const s of [-3.8,-2.68,-1.7,-.45,.41,1.16,2.67]){
        body.windowPair(s,s+.28,-.55,-.37,tint(silver,.9));
        body.windowPair(s+.01,s+.27,-.52,-.41,tint(silver,1.03),0,.021);
      }
      body.windowPair(3.1,4.58,-.025,.056,stripe,-.07);
      body.windowPair(3.47,4.59,.08,.154,orange,-.07);
    }
    // Two rows of broad lacquered petals. All petals are part of the fixed sculpture.
    function rosette(x,y,s,phase,row) {
      const steps=far?[.085,.8,.924]:[.078,.175,.32,.58,.80,.853,.912,.936];
      const width=profile([[.078,.027],[.175,.045],[.32,.076],[.61,.071],[.86,.052],[.936,.028]]);
      for(let i=0;i<4;i++){
        const a=phase+i*PI/2, C=cos(a),S=sin(a);
        const face=(r,t)=>{
          const b=width(r)[1]*t+row*.087*r*r;
          return [x+C*r-S*b,y+S*r+C*b,s+row*t*.02*(1.1-r)-.023*r*r];
        };
        const ink=(r,t)=>r>.855?amber:r>.8?orange:!far&&t<-.7?steel:row>0?night:stripe;
        const ts=far?[-1,1]:[-1,-.68,.25,1];
        for(const side of both)grid(steps,ts,(r,t)=>plus(face(r,t),[0,0,.006*side]),()=>[0,0,side],ink);
        if(!far)for(const k of both){
          grid(steps,[-.006,.006],(r,h)=>plus(face(r,k),[0,0,h]),()=>[-S*k,C*k,0],(r)=>ink(r,k));
          const r=k<0?.078:.936;
          grid([-1,1],[-.006,.006],(t,h)=>plus(face(r,t),[0,0,h]),()=>[C*k,S*k,0],ink(r,0));
        }
      }
    }
    function nacelle(x,s,large) {
      const y=large?.022:-.035, offset=large?0:-.06;
      const outline=[[-.1,.102,.103,.105],[-.02,.193,.193,.198],[.17,.226,.233,.231],
        [.42,.227,.246,.242],[.84,.209,.26,.234],[1.26,.19,.246,.179],
        [1.71,.17,.173,.132],[large?2.26:1.94,.08,.097,.061],[large?2.64:2.04,.025,.033,.024]];
      const pod=spindle(outline.map(([d,w,t,b])=>[s+d,w,t,b,y+offset*clamp(d)]),x,
        (a,t)=>a<s+.14?stripe:a<s+.42?steel:sin(t)<-.3?shell:silver,far?8:22,far?1:2);
      if(!far){
        for(const d of [.045,.145,.39,.74,1.15,1.67])pod.ring(s+d,.019,d<.39?edge:seam);
        pod.windowPair(s+.49,s+.85,-.53,-.31,stripe);
        pod.windowPair(s+.495,s+.84,-.30,-.21,edge,0,.016);
        pod.windowPair(s+.82,s+1.43,.62,.765,tint(silver,.86));
      }
      const hub=spindle([[-.51,.022],[-.45,.082],[-.35,.119],[-.22,.134],[-.12,.128],[-.065,.103]].map(([a,r])=>[s+a,r,r,r,y]),x,
        (a)=>a<s-.43?orange:a<s-.23?shell:steel,far?7:18,far?1:2);
      if(!far)hub.ring(s-.235,.018,night);
      const phase=large?.31:.63;
      rosette(x,y,s-.31,phase,1);
      rosette(x,y,s-.158,phase+PI*.25,-1);
    }
    function bear() {
      silverBody();
      for(const k of both) {
        label('tu95 / swept wing '+k);
        const plan=[[.17,-1.79,.65,.068,.208],[.64,-1.58,.77,.094,.181],[1.64,-.91,1.19,.114,.148],
          [3.55,.395,1.965,.074,.112],[5.49,1.815,2.799,.049,.072],[6.53,2.50,3.195,.036,.038],
          [6.72,2.66,3.19,.04,.021],[6.765,2.752,3.123,.037,.014]];
        const wing=panel(plan,k,(u,v)=>u>6.48?orange:v<.055?steel:v>.775?tint(silver,.96):silver,shell);
        const tail=panel([[.11,3.11,4.82,.286,.085],[.59,3.41,4.97,.348,.078],[1.995,4.71,5.248,.406,.042],[2.15,4.89,5.26,.397,.024]],k,
          (u,v)=>u>1.975?orange:v<.1?steel:silver,shell);
        if(!far){
          for(const u of [.68,1.21,2.23,2.91,3.91,4.51,5.02,5.57,6.12,6.46]){
            wing.stripe(u,u+.012,.028,.98,seam,1,.008,1,16);
          }
          for(let i=1;i<plan.length;i++){
            const u=plan[i-1][0],v=plan[i][0];
            wing.stripe(u,v,.741,.751,seam,1,.009);
            wing.stripe(u,v,.112,.12,edge);
            if(i<6)wing.stripe(u,v,.76,.768,seam,-1,.013);
          }
          wing.stripe(6.34,6.46,.001,.996,ivory,1,.008,2,18);
          wing.stripe(2.33,2.79,.49,.68,tint(silver,.92));
          wing.stripe(4.0,4.39,.25,.47,edge);
          diskFeather(wing,4.96,2.055,.328,1,[ivory,orange,ivory]);
          diskFeather(wing,4.96,2.055,.328,-1,[ivory,orange,ivory]);
          tail.stripe(.65,1.962,.742,.759,seam);
          tail.stripe(1.89,1.962,.018,.992,ivory,1,.01,1,16);
        }
        label('tu95 / static nacelles '+k);
        nacelle(1.613*k,-1.818,true);
        nacelle(3.49*k,-.432,false);
      }
      label('tu95 / fin');
      const finColor=(u,v)=>u>1.823?orange:u>1.743?stripe:v<.077?steel:silver;
      const fin=panel([[.263,1.925,5.21,0,.126],[.556,2.731,5.18,0,.116],[.79,3.241,5.14,0,.092],
        [1.764,4.148,5.135,0,.051],[2.058,4.447,5.144,0,.032],[2.087,4.504,5.082,0,.026]],1,finColor,finColor,true);
      if(!far)for(const k of both) {
        fin.stripe(.825,1.73,.763,.78,seam,k);
        fin.stripe(1.717,1.764,.021,.99,ivory,k,.009,1,12);
        diskFeather(fin,1.332,4.463,.272,k,[ivory,orange,ivory]);
      }
    }

    function delta(){
      label('vulcan / raised spine');
      const belly=(s,a)=>s< -4.65?dark:sin(a)<-.37?ivory:camo;
      const body=spindle([
        [-5.345,.048,.061,.062,-.13],[-5.194,.213,.205,.188,-.106],[-4.788,.353,.31,.28,-.072],
        [-4.292,.429,.465,.348,-.011],[-3.917,.459,.52,.383,.012],[-3.42,.47,.473,.41,0],
        [-2.18,.495,.469,.417,.015],[-.472,.52,.459,.438,0],[1.36,.504,.437,.39,.031],
        [2.83,.398,.327,.299,.081],[3.69,.255,.27,.221,.124],[4.262,.238,.212,.166,.154],
        [4.91,.189,.149,.158,.166],[5.32,.041,.071,.061,.188]
      ],0,belly,far?12:40,far?1:4);
      const hood=spindle([[-4.549,.14,.095,.125,.261],[-4.287,.303,.24,.21,.379],
        [-4.002,.331,.261,.21,.406],[-3.66,.329,.222,.195,.405],[-3.115,.243,.139,.155,.387],[-2.828,.057,.06,.118,.386]],
        0,(s,a)=>s< -3.876&&sin(a)>.14?glass:camo,far?10:26);
      if(!far){
        label('vulcan / visor and ribbons');
        glazing(hood,-4.423,-3.87,.117,1.32,.077,3);
        hood.windowPair(-3.786,-3.583,.19,.67,stripe,.034,.012);
        hood.windowPair(-3.749,-3.615,.26,.59,sky,.034,.024);
        for(const s of [-4.703,-3.393,-2.787,-1.826,-.42,.78,1.47,2.33,3.17,4.106,4.661])
          body.ring(s,.012,(s,a)=>sin(a)<-.37?tint(ivory,.81):dark,.008);
        body.windowPair(-3.826,-3.436,.068,.146,ivory,0,.015);
        body.windowPair(-3.779,-3.435,.075,.132,orange,0,.019);
        body.windowPair(-4.17,-3.95,-.36,-.23,steel,0,.015);
        body.windowPair(-3.37,-3.05,.238,.52,slate,.042,.019);
        body.windowPair(-3.352,-3.072,.275,.484,glass,.042,.03);
        body.ring(4.873,.046,dark);
      }
      for(const k of both){
        label('vulcan / crescent delta '+k);
        const outline=[
          [.176,-2.69,3.831,.012,.314],[.516,-2.389,3.898,.006,.305],
          [1.04,-2.279,3.934,-.043,.292],[1.561,-2.084,3.933,-.043,.269],
          [2.017,-1.719,3.913,-.012,.225],[2.493,-.872,3.876,.015,.193],
          [3.397,.172,3.808,.044,.163],[4.568,1.529,3.76,.11,.128],
          [5.146,2.344,3.804,.145,.091],[5.55,3.043,3.845,.19,.06],
          [5.816,3.418,3.842,.247,.044],[5.875,3.552,3.763,.257,.031]
        ];
        const wing=panel(outline,k,(u,v)=>v<.017?dark:v>.979?tint(camo,.81):camo,ivory,false,true,far?1:4);
        if(!far){
          for (let i=1;i<outline.length;i++){
            const a=outline[i-1][0],b=outline[i][0];
            wing.stripe(a,b,.829,.832,tint(camo,.55),1,.008,5,1);
            wing.stripe(a,b,.081,.084,tint(camo,.7),1,.009,5,1);
            wing.stripe(a,b,.844,.848,tint(ivory,.72),-1,.008,4,1);
            if(i>3){
              wing.stripe(a,b,.839,.843,tint(camo,1.16),1,.009,5,1);
              wing.stripe(a,b,.691,.694,tint(camo,.73),1,.01,5,1);
            }
          }
          for(const u of [1.87,2.51,3.244,3.96,4.544,5.163,5.539]){
            wing.stripe(u,u+.012,.032,.979,tint(camo,.66),1,.007,1,22);
            wing.stripe(u,u+.012,.22,.98,tint(ivory,.76),-1,.007,1,15);
          }
          for(const u of [2.016,2.223,2.43]){
            wing.stripe(u,u+.124,.508,.552,tint(camo,.62));
            wing.stripe(u+.009,u+.115,.512,.548,tint(camo,.89),1,.014);
          }
          diskFeather(wing,4.255,2.55,.405,1,[stripe,ivory,orange]);
          diskFeather(wing,4.255,2.55,.405,-1,[stripe,ivory,orange]);
          wing.stripe(5.654,5.726,.12,.88,k===1?orange:sky,1,.008,2,10);
        }
        label('vulcan / closed shoulder relief '+k);
        // Black enamel faces set into sculpted shoulders. The wells are solid.
        const cheek=(s,a)=>sin(a)<-.51?ivory:s< -2.44?slate:camo;
        const pod=spindle([[-2.53,.499,.218,.179,-.078],[-2.451,.546,.256,.23,-.094],
          [-2.124,.588,.301,.282,-.086],[-1.38,.583,.35,.304,-.085],[-.021,.588,.37,.319,-.062],
          [1.595,.578,.349,.281,-.04],[2.991,.519,.269,.245,-.003],[3.66,.415,.132,.12,.025]],
          1.033*k,cheek,far?10:32,far?1:3,.77,[voidPaint,dark]);
        if(!far){
          pod.ring(-2.47,.019,ivory,.009);
          pod.ring(-1.923,.013,tint(camo,.72),.008);
          pod.ring(.834,.013,tint(camo,.72),.008);
          pod.ring(2.622,.011,tint(camo,.72),.006);
          spindle([[-2.557,.023,.216,.171,-.078],[-2.427,.033,.204,.169,-.103]],k*1.052,steel,10,1,.65);
        }
        for(const u of [.805,1.303]){
          const cap=spindle([[2.299,.278,.266,.219,.021],[3.12,.247,.243,.216,.025],
            [3.697,.224,.218,.189,.026],[3.932,.19,.183,.17,.031],[4.155,.148,.149,.14,.037]],
            u*k,(s,a)=>s<3.699?(sin(a)<-.36?ivory:camo):s<3.94?steel:stripe,far?8:20,far?1:2,1,[slate,voidPaint]);
          if(!far){cap.ring(3.768,.033,tint(steel,.85));cap.ring(4.108,.048,steel);}
        }
      }
      label('vulcan / swept fin');
      const f=(u,v)=>u>1.953?dark:v<.088?slate:camo;
      const fin=panel([[.278,.634,4.224,0,.148],[.57,1.341,4.206,0,.132],[.726,1.926,4.178,0,.105],
        [1.346,2.633,4.089,0,.07],[1.946,3.291,4.039,0,.039],[2.033,3.451,3.97,0,.033]],1,f,f,true,true,far?1:5);
      if(!far)for(const k of both){
        fin.stripe(.758,1.965,.717,.727,tint(camo,.55),k,.011,16,1);
        for(let i=0;i<3;i++)fin.stripe(1.207,1.544,.32+i*.096,.418+i*.096,[orange,ivory,stripe][i],k,.016,7,3);
        fin.stripe(.721,.739,.167,.67,slate,k,.01,1,10);
      }
    }
    if(id==='f12-tu95')bear();else delta();
    const data=new Float32Array(vertices);
    pieces.forEach((p,i)=>{p.count=(pieces[i+1]?.first??data.length/12)-p.first;});
    return {id,lod,data,pieces,triangles:data.length/36,texture:id==='f12-vulcan'?swatch(far):null};
  }

  // Adapter for a host-provided Three.js instance. No global registration or scene mutation.
  function makeThree(THREE,id,lod='near'){
    const {data,texture}=build(id,lod), group=new THREE.Group();
    group.name=id+'/'+lod;
    const linear=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
    const sets=new Map();
    for(let i=0;i<data.length;i+=12){
      const [x,y,z,nx,ny,nz,r,g,b,roughness,metalness,pattern]=data.subarray(i,i+12);
      const key=[roughness,metalness,pattern].join('/');
      if(!sets.has(key))sets.set(key,{roughness,metalness,pattern,positions:[],normals:[],colors:[],uv:[]});
      const part=sets.get(key);
      part.positions.push(x,y,z);part.normals.push(nx,ny,nz);
      part.colors.push(linear(r),linear(g),linear(b));
      if(pattern)part.uv.push(.5+(x+y*.39)/16,.5-z/16);
    }
    let map;
    if(texture){
      map=new THREE.DataTexture(texture.data,texture.size,texture.size,THREE.RGBAFormat);
      map.colorSpace=THREE.SRGBColorSpace;
      map.magFilter=THREE.LinearFilter; map.minFilter=THREE.LinearMipmapLinearFilter;
      map.generateMipmaps=true;map.needsUpdate=true;
    }
    for(const [key,p] of sets){
      const geo=new THREE.BufferGeometry();
      for(const [name,buffer,n] of [['position',p.positions,3],['normal',p.normals,3],['color',p.colors,3],['uv',p.uv,2]]){
        if(buffer.length)geo.setAttribute(name,new THREE.Float32BufferAttribute(buffer,n));
      }
      geo.computeBoundingSphere();
      const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:p.roughness,metalness:p.metalness,
        map:p.pattern?map:null,side:THREE.DoubleSide});
      const surface=new THREE.Mesh(geo,material);
      surface.name=id+'/'+key;surface.castShadow=surface.receiveShadow=true;group.add(surface);
    }
    return group;
  }
  function disposeThree(group) {
    const textures=new Set();
    for(const mesh of group.children){
      mesh.geometry.dispose();
      if(mesh.material.map)textures.add(mesh.material.map);
      mesh.material.dispose();
    }
    for(const tex of textures)tex.dispose();
  }
  return Object.freeze({catalog,build,makeThree,disposeThree});
});
