// F27 · static display sculpture. Local +Y up, +Z forward. No physical scale.
const tau = Math.PI*2;
const dark=0x313837, tire=0x292d2c, steel=0x67695d, rim=0x818767, dust=0x9c8f70;
const brass=0xda9141, ivory=0xefe9c9, red=0xa44833, moss=0x59664b, canvas=0x7e7556;
const shell='print', shadow='shade', edge='lip';
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=([x,y,z],[i,j,k])=>[y*k-z*j,z*i-x*k,x*j-y*i];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const center=vs=>vs.reduce((p,q)=>p.map((v,i)=>v+q[i]/vs.length),[0,0,0]);

// Sparse colour and UV channels allow a single opaque draw per level.
export function shape(T,near) {
  const pos=[],colors=[],uv=[],cache=new Map();
  function face(vs,ink,out,level=1){
    if(vs.length<3)return;
    const n=cross(sub(vs[1],vs[0]),sub(vs[2],vs[0]));
    const reverse=dot(n,out)<0;
    const flat=Math.abs(n[1])>=Math.max(Math.abs(n[0]),Math.abs(n[2]));
    const side=Math.abs(n[0])>Math.abs(n[2]);
    const paint=typeof ink==='string';
    const hue=paint?0xffffff:ink;
    if(!cache.has(hue))cache.set(hue,new T.Color(hue));
    const rgb=cache.get(hue);
    const brightness=level*(ink===shadow?.72:ink===edge?1.24:1);
    function vertex([x,y,z]){
      const a=flat||side?z:x, b=flat?x:y-1.25;
      uv.push(.5+a*.128,paint?.365+b*.151:.87+b*.052);
      const ao=brightness*(.62+Math.min(1,Math.max(y,0)*.86)*.38);
      // Pale earth caught near the hem, with a narrow painted edge on top.
      const earth=paint&&Math.abs(x)>1.5 ? Math.min(.33,Math.max(0,(1.12-y)*.62)) : 0;
      colors.push(rgb.r*ao*(1+earth),rgb.g*ao*(1+.24*earth),rgb.b*ao*(1-.26*earth));
      pos.push(x,y,z);
    }
    for(let i=1;i<vs.length-1;i++){
      const a=vs[0], b=vs[i], c=vs[i+1];
      if(Math.hypot(...cross(sub(b,a),sub(c,a)))<1e-8)continue;
      vertex(a); vertex(reverse?c:b);vertex(reverse?b:c);
    }
  }
  function bridge(a,b,ink,levels) {
    const mid=center([center(a),center(b)]);
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length,points=[a[i],a[j],b[j],b[i]];
      face(points,ink,sub(center(points),mid),levels?.[i]??1);
    }
  }
  function solid(rings,ink,levels) {
    const a=rings[0],b=rings[rings.length-1],d=sub(center(b),center(a));
    face(a,ink,d.map(v=>-v));face(b,ink,d);
    for(let i=1;i<rings.length;i++)bridge(rings[i-1],rings[i],ink,levels);
  }
  function box(x,y,z,w,h,l,ink){
    const row=dz=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>[x+w*i/2,y+h*j/2,z+l*dz/2]);
    solid([row(-1),row(1)],ink,[.55,.95,1.1,.95]);
  }
  function plank(x,y,z,w,h,l,cut,ink) {
    const u=w*.5,v=l*.5,k=Math.min(cut,.85*u,.85*v);
    const row=(dy,t)=>[[-u+k,-v],[u-k,-v],[u,-v+k],[u,v-k],[u-k,v],[-u+k,v],[-u,v-k],[-u,-v+k]]
      .map(([a,b])=>[x+a*t,y+dy*h,z+b*t]);
    solid(near?[row(-.5,1),row(.25,1),row(.5,.965)]:[row(-.5,1),row(.5,.97)],ink);
  }
  function panel(s,x,zy,depth,ink,bevel=.0){
    const outline=zy.map(([z,y])=>[s*x,y,z]), mid=center(outline);
    function row(d,k){return outline.map(p=>{const q=mix(p,mid,k); q[0]=s*(x+d); return q})}
    solid(near&&bevel?[outline,row(depth*.76,0),row(depth,bevel)]:[outline,row(depth,0)],ink);
  }
  function sideMark(s,x,zy,ink) {face(zy.map(([z,y])=>[s*x,y,z]),ink,[s,0,0]);}
  function loft(stations,ink) {
    // Hand-shaped sections of a closed, swept convex shell.
    solid(stations.map(([z,h,b,m,c,y,t])=>[[-b,h,z],[b,h,z],[c,m,z],[t,y,z],[-t,y,z],[-c,m,z]]),
      ink,[.49,.74,1,1.04,1,.74]);
  }
  function disc(s,x,y,z,r,depth,ink,n=12) {
    const ring=(d,k)=>Array.from({length:n},(_,i)=>[s*(x+d),y+r*k*Math.sin(tau*i/n),z+r*k*Math.cos(tau*i/n)]);
    solid(near && r>.1?[ring(0,.97),ring(depth*.75,1),ring(depth,.94)]:[ring(0,1),ring(depth,.98)],ink);
  }
  function medallion(x,y,z,r,h,ink) {
    const ring=(d,k)=>Array.from({length:20},(_,i)=>[x+r*k*Math.sin(tau*i/20),y+d,z+r*k*Math.cos(tau*i/20)]);
    solid([ring(0,1),ring(h*.7,1),ring(h,.94)],ink);
  }
  function band(s){
    const path=[[-2.54,.066],[2.48,.066],[2.70,.14],[3.14,.51],[3.21,.71],
      [3.14,.965],[2.91,1.08],[-2.91,1.08],[-3.14,.974],[-3.24,.692],[-3.13,.456],[-2.78,.155]];
    const ring=(x,t)=>path.map(([z,y])=>[s*x,.56+(y-.56)*t-(!near&&y<.2?.041:0),z*(1-(1-t)*.21)]);
    const outer=ring(1.51,1),inner=ring(1.51,.795),back=ring(.956,1),inset=ring(.956,.795);
    bridge(outer,back,dark);
    for(let i=0;i<path.length;i++) {
      const j=(i+1)%path.length;
      face([outer[i],outer[j],inner[j],inner[i]],steel,[s,0,0]);
      face([back[i],back[j],inset[j],inset[i]],dark,[-s,0,0]);
      face([inner[i],inset[i],inset[j],inner[j]],tire,sub([0,.56,0],center([outer[i],outer[j]])));
      if(!near || i===6)continue;
      const [z,y]=path[i], [z2,y2]=path[j], d=Math.hypot(z2-z,y2-y);
      const count=Math.max(1,Math.round(d/.171)),dy=(y2-y)/d,dz=(z2-z)/d;
      for(let k=0;k<count;k++){
        const a=(k+.5)/count,cy=y+(y2-y)*a,cz=z+(z2-z)*a;
        const tooth=(x0,x1,len,height,ink)=>{
          const slice=h=>[[x0,-len],[x0,len],[x1,len],[x1,-len]]
            .map(([x,t])=>[s*x,cy+dy*t-dz*h,cz+dz*t+dy*h]);
          solid([slice(-.006),slice(height)],ink);
        };
        tooth(.945,1.53,.42*d/count,.027,k%5?0x484a44:0x54554c);
        tooth(1.03,1.43,.19*d/count,.05,tire);
        const p=mix(outer[i],outer[j],a),q=mix(inner[i],inner[j],a);
        const patch=(p,t)=>[s*1.514,p[1]+dy*t,p[2]+dz*t];
        face([patch(p,-.026),patch(p,.026),patch(q,.021),patch(q,-.021)],dark,[s,0,0]);
      }
    }
    for(let i=0;i<6;i++){
      const z=-2.175+.863*i;
      disc(s,1.047,.575,z,.418,.347,tire,near?20:8);
      disc(s,1.387,.575,z,.337,.044,near?rim:moss,near?18:8);
      if(!near)continue;
      disc(s,1.426,.575,z,.292,.012,0x424937,18);
      disc(s,1.435,.575,z,.218,.032,moss,16);
      disc(s,1.462,.575,z,.136,.037,rim,14);
      disc(s,1.494,.575,z,.091,.015,0x656648,12);
      for(let j=0;j<6;j++){
        const a=tau*j/6+.08*i;
        disc(s,1.462,.575+Math.cos(a)*.176,z+Math.sin(a)*.176,.023,.018,dust,6);
      }
    }
    for(const z of [-2.83,2.816]){
      disc(s,1.043,.717,z,.298,.365,dark);
      disc(s,1.4,.717,z,.209,.044,steel);
      if(near)disc(s,1.438,.717,z,.117,.062,moss);
    }
  }

  // Lower body and sloping shoulders
  loft([[-3.22,.6,.79,.94,1.01,1.22,.92],[-2.66,.36,.79,.84,1.01,1.26,.96],
    [2.48,.36,.8,.86,1.025,1.27,.99],[3.28,.85,.79,1.01,1.005,1.105,.97]],shadow);
  loft([[-3.34,1.04,1.25,1.23,1.48,1.385,1.37],[-2.92,1.02,1.44,1.245,1.58,1.42,1.47],
    [1.895,1.02,1.44,1.245,1.58,1.42,1.47],[3.025,.965,1.43,1.14,1.54,1.225,1.44],
    [3.42,.96,1.14,1.036,1.29,1.09,1.19]],shell);
  plank(0,1.436,-.015,2.52,.13,3.39,.38,dark);
  plank(0,1.505,-.015,2.47,.095,3.31,.36,moss);

  // Stepped, angular crown. The front is a solid painted facet.
  loft([[-2.11,1.605,.86,1.89,1.015,2.095,.937],[-1.685,1.565,.96,1.93,1.166,2.19,.981],
    [-.955,1.536,1.056,1.965,1.267,2.37,1.003],[.665,1.536,1.086,1.985,1.285,2.37,.935],
    [1.386,1.61,.837,1.903,1.039,2.21,.698],[1.948,1.764,.434,1.89,.525,2.025,.382]],shell);
  plank(0,2.37,-.162,1.79,.06,1.532,.27,shadow);

  for(const s of [-1,1]){
    band(s);
    panel(s,1.478,[[-3.278,1.165],[-2.903,1.305],[1.981,1.303],[3.305,1.063],
      [3.26,.894],[2.459,.792],[-2.622,.759],[-3.257,.914]],.075,dark);
    const cuts=[-3.225,-2.391,-1.326,-.19,.907,1.884,2.56,3.214];
    const lower=[.953,.684,.696,.728,.769,.792,.828,.957];
    const upper=[1.285,1.327,1.327,1.327,1.327,1.327,1.226,1.103];
    if(near){
      for(let j=0;j<cuts.length-1;j++){
        const a=cuts[j]+.012,b=cuts[j+1]-.012,l=lower[j],m=lower[j+1],t=upper[j],u=upper[j+1];
        panel(s,1.546,[[a,t-.05],[a+.04,t],[b-.025,u],[b,u-.046],[b,m+.055],[b-.054,m],
          [a+.059,l],[a,l+.067]],.084,shell,.057);
        for(const z of [a+.093,b-.093])disc(s,1.629,(z<a+.1?t:u)-.109,z,.024,.015,steel,6);
        sideMark(s,1.631,[[a+.066,l+.028],[b-.072,m+.028],[b-.072,m+.046],[a+.066,l+.046]],0x8d8a69);
        // Small distressed paint chips placed in the bevel.
        for(let t=0;t<6;t++) {
          const f=.192+.573*((t*7+j*3)%13)/13,z=a+(b-a)*f,y=l+(m-l)*f+.069+(t%3)*.014;
          sideMark(s,1.632,[[z,y],[z+.012,y+.012],[z+.027+t*.004,y+.006],[z+.011,y-.003]],(j+t)%2?dust:steel);
        }
        if(j===0||j===5)sideMark(s,1.633,[[b-.3,u-.084],[b-.188,u-.084],[b-.115,m+.09],[b-.227,m+.09]],brass);
      }
      panel(s,1.507,[[-3.027,1.323],[1.886,1.323],[3.11,1.119],[3.11,1.163],[1.907,1.4],[-2.942,1.4]],.099,edge,.04);
      for(let i=0;i<5;i++){
        const z=-2.584+i*.951;
        box(s*1.555,1.354,z,.141,.113,.106,moss);
        box(s*1.632,1.354,z,.018,.064,.06,steel);
      }
      for(let j=0;j<3;j++){
        const z=-2.838+j*.445;
        plank(s*1.166,1.469,z,.53,.102,.418,.057,shell);
        box(s*1.154,1.524,z,.33,.019,.034,edge);
      }
      // A folded edge at the front and painted corner tabs
      panel(s,1.163,[[2.659,1.26],[2.798,1.303],[3.365,1.091],[3.32,.976],[2.99,1.126]],.39,shadow);
      box(s*1.034,1.08,3.401,.378,.129,.081,dark);
      box(s*1.034,1.077,3.449,.3,.073,.025,ivory);
      box(s*1.267,1.027,3.332,.098,.066,.061,brass);
      box(s*1.09,1.219,-3.359,.406,.141,.074,dark);
      box(s*1.09,1.217,-3.408,.316,.076,.031,red);
      for(let j=0;j<3;j++)box(s*(.352+j*.198),1.228,-3.372,.1,.112,.033,edge);
    }else{
      panel(s,1.547,[[-3.225,.953],[-2.391,.691],[2.56,.828],[3.214,.957],
        [3.214,1.103],[1.884,1.327],[-3.225,1.285]],.078,shell);
    }
    if(!near) {
      plank(s*.644,1.62,-2.48,.816,.358,.62,.09,canvas);
      for(const j of [0,5]) {
        const z=cuts[j+1],y=upper[j+1],h=lower[j+1];
        sideMark(s,1.633,[[z-.302,y-.084],[z-.19,y-.084],[z-.117,h+.09],[z-.229,h+.09]],brass);
      }
    }
    // Recessed shadow under each cream stencil
    panel(s,1.092,[[-1.668,1.791],[-1.583,2.07],[-1.042,2.197],[.646,2.205],[1.148,1.979],
      [.679,1.73],[-1.13,1.706]],.203,shadow,.047);
    panel(s,1.284,[[-1.551,1.806],[-1.506,2.05],[-1.024,2.162],[.611,2.179],[1.066,1.979],
      [.65,1.763],[-1.147,1.746]],.037,shell,.028);
    markings(s);
    if(near){
      for(const z of [-1.073,.614]){
        disc(s,1.321,2.085,z,.034,.017,rim,8);
        disc(s,1.321,1.815,z,.034,.017,rim,8);
      }
      for(let j=0;j<4;j++){
        const z=-1.921+j*.197;
        box(s*1.108,1.945,z,.182,.242,.121,moss);
        box(s*1.208,1.95,z,.031,.199,.078,rim);
      }
      // Illustrated textile rolls and bands on the aft corners
      bundle(s);
      for(let j=0;j<6;j++) {
        const z=-3.06+j*.136;
        box(s*.429,1.426,z,.748,.027,.062,dark);
        box(s*.429,1.446,z-.025,.742,.021,.026,rim);
      }
    }
  }

  function markings(s){
    const mark=(points,ink,at=1.328)=>sideMark(s,at,points.map(([a,b])=>[-.25-a*s,1.963+b]),ink);
    mark([[-.473,-.175],[.439,-.175],[.494,.175],[-.417,.175]],0x425347,1.323);
    mark([[-.355,-.175],[-.298,-.175],[-.243,.175],[-.3,.175]],brass);
    mark([[-.137,-.135],[-.066,-.135],[-.066,.135],[-.137,.135]],ivory);
    mark([[-.204,.045],[-.129,.084],[-.129,.135],[-.204,.096]],ivory);
    for(const y of [-.135,-.029,.082])mark([[.013,y],[.214,y],[.214,y+.053],[.013,y+.053]],ivory);
    mark([[.013,.023],[.081,.023],[.081,.083],[.013,.083]],ivory);
    mark([[.147,-.083],[.214,-.083],[.214,-.028],[.147,-.028]],ivory);
    if(near)for(let j=0;j<3;j++){
      const z=.565+j*.093;
      sideMark(s,1.325,[[z,1.865],[z+.041,1.884],[z+.129,2.046],[z+.086,2.069]],j===0?brass:ivory);
    }
  }

  function bundle(s){
    const x=s*.644,y=1.628,z=-2.482;
    // Hexagonal cross sections give the soft packs a pressed-in waist.
    const row=(d,t)=>[[-.408,-.14],[-.326,-.186],[.326,-.186],[.408,-.14],[.408,.075],
      [.302,.177],[-.296,.177],[-.408,.089]].map(([a,b])=>[x+a*t,y+b*t,z+d]);
    solid([row(-.31,.77),row(-.255,1),row(-.158,.96),row(.011,1.04),row(.157,.97),row(.247,1),row(.31,.79)],canvas);
    for(const d of [-.173,.164]){
      solid([row(d-.033,1.055),row(d+.033,1.055)],0x4a4938);
      box(x+s*.222,y+.189,z+d,.111,.026,.101,dust);
      box(x+s*.222,y+.206,z+d,.055,.019,.052,dark);
    }
    box(x,y+.189,z-.024,.228,.012,.089,0xaca580);
    for(let j=0;j<3;j++)box(x-.065+j*.042,y+.198,z-.024,.017,.012,.057,moss);
  }

  if(near) {
    for(const [x,z,r] of [[-.446,-.24,.358],[.401,.083,.302]]){
      medallion(x,2.39,z,r,.047,dark);
      medallion(x,2.428,z,r*.93,.062,shell);
      medallion(x,2.483,z,r*.73,.015,edge);
      box(x,2.509,z,.293,.038,.058,moss);
      box(x,2.526,z,.194,.021,.054,rim);
    }
    // Graphic trim on the crown. It follows the two sloping display facets.
    for(let i=0;i<4;i++){
      const z=-1.183-i*.131,y=2.37+(z+.955)*.18/.73;
      plank(0,y+.014,z,1.085,.042,.065,.019,moss);
    }
    for(const s of [-1,1]) {
      const ridge=(t,h)=>[s*(.935+(.698-.935)*t)*h,2.375-.16*t,.665+.721*t];
      const nose=(t,h)=>[s*(.698+(.382-.698)*t)*h,2.215-.185*t,1.386+.562*t];
      for(const line of [ridge,nose]) {
        face([line(0,.87),line(0,.948),line(1,.948),line(1,.87)],moss,[0,1,0]);
        face([line(0,.85),line(0,.87),line(1,.87),line(1,.85)],dust,[0,1,0]);
      }
      for(let i=0;i<3;i++) {
        const k=.13+i*.13;
        face([ridge(k,.58),ridge(k,.727),ridge(k+.061,.727),ridge(k+.061,.58)],i?rim:brass,[0,1,0]);
      }
      // Oblique paint slivers, laid into the front shoulders
      for(let i=0;i<2;i++) {
        const x=s*(1.057+i*.119);
        const p=(x,z)=>[x,1.426-(z-1.895)*(.195/1.13),z];
        face([p(x,2.089),p(x+s*.074,2.089),p(x-s*.062,2.634),p(x-s*.136,2.634)],i?moss:edge,[0,1,0]);
      }
    }
  }else{
    for(const x of [-.436,.401])plank(x,2.45,-.09,.564,.119,.537,.152,moss);
  }
  {
    // Printed wing symbol across the sloping nose
    function stamp(points,ink){
      face(points.map(([x,z])=>[x,1.426-(z-1.895)*(.195/1.13),z]),ink,[0,1,0]);
    }
    for(const s of [-1,1]){
      for(let i=0;i<3;i++){
        const z=2.173+i*.127;
        stamp([[.028*s,z+.097],[.068*s,z],[s*(.628-i*.139),z-.085],[s*(.509-i*.138),z+.01]],i===2?brass:ivory);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.computeVertexNormals();geo.computeBoundingBox();geo.computeBoundingSphere();
  geo.name='F27 / 15 / '+(near?'near':'far');
  return geo;
}
