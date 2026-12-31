/* 和平之翼 · F14 | Static exhibition art. Unitless coordinates, +Z nose, +Y up.
   This file has no imports, game hooks, timers or I/O. All decals are geometry.
   A classic script for the offline viewer and a CommonJS module for the GLB writer. */
(function (factory) {
  const art = factory();
  if (typeof document !== 'undefined' && document.currentScript)
    document.currentScript.art = art;
  if (typeof module !== 'undefined' && module.exports) module.exports = art;
})(function () {
  'use strict';
  const PI = Math.PI, {sin,cos,abs,pow,sqrt} = Math;
  const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]),
        mul=(a,f)=>a.map(x=>x*f), dot=(a,b)=>a.reduce((t,v,i)=>t+v*b[i],0),
        cross=([a,b,c],[d,e,f])=>[b*f-c*e,c*d-a*f,a*e-b*d],
        unit=a=>mul(a,1/(Math.hypot(...a)||1)), mix=(a,b,t)=>a+(b-a)*t,
        lerp=(a,b,t)=>a.map((x,i)=>mix(x,b[i],t)),
        range=(n,l=0,h=1)=>Array.from({length:n+1},(_,i)=>mix(l,h,i/n)),
        sp=(a,n)=>Math.sign(a)*pow(abs(a),n);
  const rgb=s=>[0,2,4].map(i=>parseInt(s.slice(i,i+2),16)/255);
  const charcoal=rgb('283643'), steel=rgb('b6bdc3'), obsidian=rgb('111f2b'),
        pearl=rgb('ecefe9'), flash=rgb('f8c361'), line=rgb('384957');
  const ids=Object.freeze(['y20','c17','il76']);
  // Hand-drawn sections, wing and tail outlines. Values are drawing-space offsets only.
  const designs={
    y20:{title:'运-20',coat:'石青',code:'020',paint:'74869b',lower:'54677d',mark:'bc3b38',pin:'f9bc52',cap:'506276',power:.785,
      // axial position, vertical offset, half breadth, crown, chin
      body:[[0,-.09,.012,.013,.011],[.055,-.07,.25,.21,.2],[.22,-.04,.46,.39,.39],[.48,-.03,.62,.52,.54],[.78,.005,.72,.68,.66],[1.19,.05,.813,.812,.777],[1.68,.067,.865,.892,.822],[2.39,.054,.889,.933,.846],[5.75,.054,.887,.91,.85],[6.5,.087,.855,.86,.79],[7.3,.19,.731,.73,.636],[8.35,.411,.541,.494,.435],[9.22,.606,.288,.279,.217],[9.87,.707,.11,.124,.106],[10,.723,.018,.019,.019]],
      wing:[[0,3.07,6.38,.814,.222],[1.16,3.53,6.46,.917,.19],[2.72,4.43,6.47,.81,.137],[4.1,5.28,6.72,.681,.096],[5.17,5.94,6.94,.566,.064],[5.58,6.22,7.03,.54,.049],[5.63,6.31,7,.544,.029]],
      fin:[[.615,6.94,9.58,.15],[1.09,7.64,9.559,.151],[2.812,8.615,9.986,.079],[2.985,8.757,10,.061]],
      tail:[[0,8.49,9.96,2.868,.1],[.52,8.79,10,2.878,.09],[2.27,9.797,10.43,2.88,.042],[2.37,9.887,10.442,2.88,.025]],
      shoulder:[2.61,6.72,.91,.729,.389],fair:[2.28,7.48,.776,-.49,.328,.293],
      pods:[[1.97,3.235,.234,.368],[3.822,4.307,.14,.36]],podLen:1.725,
      glass:[.611,.963,1.573,1.239,.976],breaks:[0,.346,.55,.807,1],seam:.465,
      ports:[1.712,2.677,5.835,6.5,7.074],doors:[2.095,6.83]},
    c17:{title:'C-17',coat:'岩灰',code:'017',paint:'828994',lower:'696f78',mark:'29394a',pin:'e7a352',cap:'424c5b',power:.932,
      body:[[0,-.087,.01,.01,.01],[.05,-.06,.228,.211,.203],[.17,-.018,.421,.367,.349],[.45,.018,.629,.512,.558],[.8,.04,.74,.68,.701],[1.168,.066,.773,.793,.744],[1.785,.081,.824,.814,.815],[2.99,.05,.839,.837,.808],[5.82,.05,.835,.826,.817],[6.46,.066,.799,.821,.787],[7.075,.14,.704,.747,.612],[8.24,.393,.509,.548,.388],[9.15,.62,.312,.314,.22],[9.8,.798,.147,.127,.107],[10,.833,.016,.019,.016]],
      wing:[[0,3.21,6.685,.742,.233],[1,3.594,6.666,.807,.19],[2.3,4.2,6.76,.714,.139],[3.31,4.747,6.717,.653,.114],[4.69,5.515,6.723,.473,.074],[5.485,5.979,6.777,.377,.046],[5.57,6.096,6.78,.429,.037]],
      fin:[[.657,6.874,9.03,.192],[1.058,7.314,9.188,.175],[2.64,8.455,9.831,.105],[2.9,8.664,9.867,.08],[2.969,8.801,9.859,.05]],
      tail:[[0,8.308,9.859,2.806,.108],[.7,8.67,9.959,2.819,.087],[2,9.47,10.249,2.852,.049],[2.405,9.778,10.339,2.873,.03]],
      shoulder:[2.778,7.02,.816,.68,.355],fair:[2.67,7.32,.783,-.438,.394,.335],
      pods:[[1.992,2.947,.096,.439],[3.967,4.068,-.026,.43]],podLen:1.598,
      glass:[.475,.934,1.701,1.299,.875],breaks:[0,.237,.467,.681,.84,1],seam:.418,
      ports:[1.737,2.237,2.748,5.948,6.35,6.872],doors:[1.973,6.597]},
    il76:{title:'伊尔-76',coat:'云白',code:'076',paint:'e0e6e6',lower:'9eacb7',mark:'195c9e',pin:'51afd9',cap:'46576e',power:.987,
      body:[[0,-.027,.019,.018,.018],[.05,-.014,.21,.176,.17],[.227,-.005,.414,.346,.353],[.428,-.002,.537,.432,.463],[.646,.002,.602,.521,.562],[.941,.04,.662,.686,.651],[1.273,.058,.695,.732,.725],[1.93,.044,.731,.754,.757],[5.967,.036,.735,.75,.751],[6.737,.044,.713,.728,.731],[7.148,.09,.67,.684,.628],[8.282,.321,.481,.494,.386],[9.21,.537,.252,.264,.221],[9.848,.578,.13,.109,.1],[10,.582,.021,.028,.021]],
      wing:[[0,3.018,5.967,.76,.197],[.915,3.452,6.006,.772,.159],[2.475,4.25,6.152,.658,.119],[2.998,4.566,6.164,.604,.108],[4.67,5.553,6.677,.475,.077],[5.556,6.126,6.947,.38,.049],[5.689,6.246,6.965,.382,.022]],
      fin:[[.562,6.668,9.412,.168],[1.007,7.128,9.419,.139],[2.388,8.074,9.713,.112],[2.884,8.471,9.935,.068],[2.977,8.669,9.933,.052]],
      tail:[[0,8.003,9.782,2.667,.095],[.49,8.267,9.831,2.672,.084],[2.27,9.478,10.331,2.678,.047],[2.418,9.615,10.339,2.688,.029]],
      shoulder:[2.476,6.461,.798,.693,.325],fair:[2.719,7.209,.677,-.428,.295,.257],
      pods:[[1.829,3.02,.153,.324],[3.71,4.174,.016,.317]],podLen:1.81,
      glass:[.574,.939,1.57,1.226,.871],breaks:[0,.191,.418,.634,.84,1],seam:.326,
      ports:[1.75,2.22,2.78,5.924,6.417,7.012,7.336],doors:[2.004,6.754]}
  };
  // Interpolate sections with slope limiting at changes of direction.
  function sample(rows,t,smooth=false){
    let i=0;while(i<rows.length-2&&rows[i+1][0]<t)i++;
    const a=rows[i], b=rows[i+1], dt=b[0]-a[0], u=Math.min(1,Math.max(0,(t-a[0])/dt));
    return a.map((v,k)=>{
      if(!smooth||k===0) return mix(v,b[k],u);
      const slope=j=>(rows[j+1][k]-rows[j][k])/(rows[j+1][0]-rows[j][0]);
      const deriv=j=>{if(j===0||j===rows.length-1)return slope(i);
        const l=slope(j-1), r=slope(j); return l*r<=0?0:2*l*r/(l+r)};
      return mix(v,b[k],u*u*(3-2*u))+u*(1-u)*dt*((1-u)*deriv(i)-u*deriv(i+1));
    });
  }
  const materials=[
    {name:'Enamel',rough:.64,metal:.15},{name:'Brushed edge',rough:.34,metal:.67},
    {name:'Smoked glass',rough:.19,metal:.46},{name:'Matte print',rough:.83,metal:0}];
  function build(id,lod='near'){
    if(!ids.includes(id)||!['near','far'].includes(lod))throw Error('Unknown F14 shell or LOD');
    const far=lod==='far', c=designs[id], isY=id==='y20', isC=id==='c17', isI=id==='il76',
      paint=rgb(c.paint),lower=rgb(c.lower),mark=rgb(c.mark),pin=rgb(c.pin),cap=rgb(c.cap),
      joint=lerp(paint,line,.48),lit=lerp(paint,pearl,.26);
    const chunks=materials.map(m=>({...m,pos:[],col:[],nor:[],idx:[]}));
    // Orient each grid from an explicit exterior normal. Adjacent faces share
    // vertices except at painted panel boundaries, which have their own strips.
    function grid(U,V,point,out,color,mat=0,wrap=false) {
      const b=chunks[far?0:mat],base=b.pos.length/3,n=V.length,tot=U.length*n,pts=[],norms=[],hint=[];
      for(const u of U) for(const v of V){
        const p=point(u,v);pts.push(p);norms.push([0,0,0]);
        hint.push(typeof out==='function'?out(u,v,p):out); b.pos.push(...p);
        let col=typeof color==='function'?color(u,v,p):color;
        b.col.push(...col.map(s=>Math.min(255,Math.max(0,Math.round(255*pow(s,2.2))))));
      }
      const tri=(a,i,j)=>{
        let N=cross(sub(pts[i],pts[a]),sub(pts[j],pts[a]));
        if(Math.hypot(...N)<1e-10)return;
        if(dot(N,add(add(hint[a],hint[i]),hint[j]))<0){[j,i]=[i,j];N=mul(N,-1)}
        b.idx.push(base+a,base+i,base+j);
        for(const k of [a,i,j])norms[k]=add(norms[k],N);
      };
      for(let i=0;i<tot-n;i++)if((i+1)%n){tri(i,i+n,i+1);tri(i+n,i+n+1,i+1)}
      if(wrap)for(let i=0;i<tot;i+=n)norms[i]=norms[i+n-1]=add(norms[i],norms[i+n-1]);
      for(let i=0;i<tot;i++)b.nor.push(...unit(Math.hypot(...norms[i])<1e-10?hint[i]:norms[i]));
    }
    const rings=range(far?12:44,0,2*PI), aft=[0,0,-1], fwd=[0,0,1], up=[0,1,0];
    function section(d,t,h=0){
      const [,y,w,top,bot]=sample(c.body,d,true),a=sin(t),b=cos(t);
      return [(w+h)*sp(a,c.power),y+((b>0?top:bot)+h)*sp(b,c.power),5-d];
    }
    const radial=(d,t)=>[sin(t),cos(t),0];
    function subdiv(rows,k){
      return rows.slice(1).flatMap((b,i)=>range(k,rows[i][0],b[0]).slice(0,-1)).concat(rows.at(-1)[0]);
    }
    const stations=far?c.body.filter((r,i)=>i!==1&&i!==7&&i!==c.body.length-2).map(r=>r[0]):subdiv(c.body,4);
    const bodyColor=(d,t)=>{
      const underside=Math.min(1,Math.max(0,(-cos(t)+(isI?.14:-.28))*6));
      const occl=Math.exp(-pow((d-4.825)/1.84,4))*(.19*Math.exp(-pow((abs(cos(t))-.658)/.317,2))+.061);
      const enamel=lerp(paint,lower,underside);
      return mul(d<c.seam-.012&&!isI?lerp(enamel,cap,.26):enamel,1-occl);
    };
    grid(stations,rings,(d,t)=>section(d,t),radial,bodyColor,0,true);
    for(const d of [0,10])grid([0,1],rings,(u,t)=>lerp([0,sample(c.body,d)[1],5-d],section(d,t),u),d?aft:fwd,lower);
    // Generic patch in two coordinates on a curved skin. Decals follow the
    // surface even on the rounded nose and do not require bitmap textures.
    function patch(surf,normal,corners,h,color,mat=0,nu=1,nv=1){
      const xy=(u,v)=>lerp(lerp(corners[0],corners[1],u),lerp(corners[3],corners[2],u),v);
      grid(range(nu),range(nv),(u,v)=>surf(...xy(u,v),h),
        (u,v)=>normal(...xy(u,v)),color,mat);
    }
    const rect=(u,v,w,h)=>[[u,v],[u+w,v],[u+w,v+h],[u,v+h]];
    const glass=(u,v)=>lerp(rgb('395e71'),obsidian,Math.min(1,.2+.92*v+.14*u));
    function canopy(side,chin=false){
      const [toe,brow,end,lo,hi]=chin?[.083,.361,.782,1.313,.834]:c.glass;
      const panes=chin?[0,.232,.47,.715,1]:c.breaks;
      const theta=t=>side*(chin?PI-t:t);
      const surf=(d,t,h)=>section(d,theta(t),h), dir=(d,t)=>radial(d,theta(t));
      const corner=(a,u)=>{
        const e=isC?.032:isY?.077:.024;
        const angle=a*mix(lo,hi,u);
        if(chin)return [mix(mix(toe,brow,u),end+.037*u,a**1.64),angle+.093*sin(a*PI)];
        return [mix(mix(toe,brow,u),end-(1-u)*e,a**(isY?2.22:isC?1.63:1.9)),angle+(isC?.082:isY?-.052:.022)*sin(PI*a)];
      };
      if(far){
        grid(range(5),range(2),(a,u)=>surf(...corner(a,u),.014),
          (a,u)=>dir(...corner(a,u)),obsidian);
        return;
      }
      for(let j=0;j<panes.length-1;j++){
        const v=panes[j], w=panes[j+1], gap=chin?.019:.015;
        const edges=(delta,dy)=>[corner(v+delta,1-dy),corner(w-delta,1-dy),corner(w-delta,dy),corner(v+delta,dy)];
        patch(surf,dir,edges(.004,0),.02,cap,3,6,4);
        patch(surf,dir,edges(gap,.077),.031,glass,2,6,4);
        if(!far){
          patch(surf,dir,[corner(v+gap,.865),corner(w-gap,.865),corner(w-gap,.825),corner(v+gap,.811)],.035,rgb('6694a5'),2,6,1);
          if(chin){
            patch(surf,dir,[corner(v,.525),corner(w,.525),corner(w,.438),corner(v,.438)],.044,paint,0,5,1);
            patch(surf,dir,[corner(v,.925),corner(v+.023,.925),corner(v+.023,.063),corner(v,.063)],.043,paint,0,1,5);
          }
        }
      }
    }
    for(const side of [-1,1]){canopy(side);if(isI)canopy(side,true)}

    // Painted numbers in a simple stencil, on each side of the nose.
    const digits={'0':'abcdef','1':'bc','2':'abdeg','6':'acdefg','7':'abc'};
    const bars={a:[0,0,.585,.132],b:[.46,0,.125,.551],c:[.46,.45,.125,.55],d:[0,.87,.585,.13],
      e:[0,.45,.128,.55],f:[0,0,.128,.551],g:[0,.443,.585,.133]};
    function number(draw,x,y,size,side,color) {
      let k=0;
      for(const char of c.code){
        for(const bit of digits[char]){
          const [dx,dy,w,h]=bars[bit];draw(rect(x+side*(k*.75+dx)*size,y,w*size*side,h*size*1.07)
            .map(([a,b])=>[a,b+dy*size*1.07]),.019,color,3);
        } k++;
      }
    }
    function hullMarks(side){
      const surf=(d,t,h)=>section(d,side*t,h),dir=(d,t)=>radial(d,side*t);
      const draw=(v,h,col,m=0,n=1,k=1)=>patch(surf,dir,v,h,col,m,n,k);
      const band=(a,b,p,q,h,col,n=36)=>draw(rect(a,p,b-a,q-p),h,col,0,n,1);
      if(isI){
        const stripe=(a,b,h,color)=>grid(range(far?24:72,far?.51:.202,9.67),[a,b],(d,t)=>surf(d,t+Math.max(0,1.56-d)*.051-Math.max(0,d-7)*.046,h),dir,color);
        stripe(1.376,1.523,far?.021:.008,mark);
        if(!far){stripe(1.543,1.59,.008,pin);stripe(1.637,1.657,.007,mark)}
      }
      if(far)return;
      for(const d of [c.seam,1.597,2.424,3.217,3.994,4.852,5.699,6.473,7.312,8.063,8.669,9.202]){
        const w=d===c.seam?.015:.009;draw(rect(d,0,w,PI),.0039,joint,3,1,24);
        draw(rect(d+w,0,.006,PI),.0044,lit,0,1,24);
      }
      for(const q of [.63,1.903,2.468])band(.763,9.42,q,q+.008,.004,joint,51);
      // Round port surrounds and dark enamel centres.
      for(const d of c.ports){
        const y=isI?1.448:1.276;
        grid([0,.71,.76,.88,1],range(12,0,2*PI),(r,a)=>surf(d+cos(a)*r*.048,y+sin(a)*r*.064,.026-r*.011),
          (r,a)=>dir(d,y+a*0),r=>r<.76?obsidian:r>=1?cap:steel,2,true);
      }
      for(const d of c.doors){
        const edge=(x,y,w,h)=>draw(rect(x,y,w,h),.012,joint,3,2,Math.ceil(h*12));
        for(const n of [-1,1])edge(d+.131*n,1.096,.012,.842);
        for(const y of [1.046,1.974])edge(d-.092,y,.197,.015);
        for(const dx of [-1,1])for(const dy of [-1,1])
          draw([[.09,.453],[.13,.415],[.141,.425],[.097,.466]].map(([x,y])=>[d+x*dx,1.516+y*dy]),.013,joint);
        draw(rect(d-.075,1.171,.15,.14),.015,cap,3,2,3);
        draw(rect(d-.053,1.19,.106,.102),.02,obsidian,2,2,3);
        draw(rect(d-.093,1.657,.085,.012),.017,steel,1);
        draw(rect(d+.053,1.66,.034,.035),.018,isI?mark:pin);
      }
      number(draw,side>0?2.376:2.713,isI?1.111:1.402,.158,side,isI?mark:charcoal);
      // A fictional flying crane. Small stencil bars sit next to the emblem.
      const logo=(X,Y,S,L,col)=>{
        for(const path of [[[0,0],[.54,.14],[1,-.21],[.59,.31]],[[.355,.178],[.59,.34],[.71,.24],[.557,.495]]])
          draw(path.map(([a,b])=>[X+S*a,Y+L*b]),.02,col,0,5,2);
      };
      logo(5.848,isI?1.13:1.38,.566,.459,isI?mark:cap);
      for(const d of [1.47,2.815,6.267,7.03]){
        for(let n=0;n<3;n++)draw(rect(d,1.713+.03*n,.115-n*.015,.011),.014,n===0?pin:cap,3,2,1);
      }
      // Rear colour sweep and a reinforced lower contour.
      if(!isI){
        draw([[7.25,1.433],[9.314,1.352],[9.185,1.598],[7.356,1.573]],.009,isY?mark:cap,0,19,3);
        band(7.278,9.098,1.623,1.66,.009,pin,26);
      }
      draw([[7.509,2.57],[9.127,2.346],[9.195,2.347],[7.554,2.595]],.009,cap,3,15,2);
      for(const d of [3.801,4.676,5.455,7.738]){
        draw(rect(d,2.65,.316,.18),.009,joint,3,3,4);
        draw(rect(d+.017,2.67,.281,.14),.013,lower,0,3,4);
      }
    }
    for(const s of [-1,1])hullMarks(s);
    // An indexed rounded section with independently modelled planform breaks.
    // Positive faces point up on wings and out on the vertical stabiliser.
    function plane(rows,side,type){
      const fin=type==='fin', wing=type==='main',letUp=type==='tip', tip=rows.at(-1)[0],
            U=far?rows.map(r=>r[0]):subdiv(rows,wing?4:3),
            V=far?[0,.36,1]:[0,.013,.037,.096,.19,.34,.51,.717,.83,.953,1];
      function shape(u,v,h,sign=1){
        const [,lead,trail,offset,width]=sample(rows,u),thick=width*pow(Math.max(0,sin(PI*pow(v,.696))),.64);
        const lift=offset+sign*(thick+h),z=5-mix(lead,trail,v);
        return fin||letUp?[side*lift,u,z]:[side*u,lift,z];
      }
      for(const sign of [-1,1]){
        const top=sign===1,surf=(u,v,h)=>shape(u,v,h,sign),
          dir=fin||letUp?[side*sign,0,0]:[0,sign,0];
        const draw=(v,h,col,m=0,n=3,k=1)=>patch(surf,()=>dir,v,h,col,m,n,k);
        grid(U,V,(u,v)=>surf(u,v,0),dir,(u,v)=>{
          const base=fin?(isI?paint:lerp(paint,cap,.138)):top?paint:lerp(paint,lower,.59);
          const shade=wing?.76+.24*Math.min(1,u/1.516):fin?.86+.14*Math.min(1,(u-.615)/.8):1;
          return mul(v<.02?lerp(base,steel,.34):base,shade);
        });
        if(fin){
          // Fictional tail artwork is fitted to each fin panel in (height, chord).
          const ink=(v,col,h=.012,n=7,k=4)=>draw(v,far?h+.024:h,col,0,far?2:n,far?2:k);
          if(isY){
            ink([[1.917,.06],[2.726,.061],[2.726,.754],[2.361,.799]],mark);
            ink([[1.795,.05],[1.865,.056],[2.325,.8],[2.241,.81]],pin);
          }else if(isC){
            ink([[2.338,.047],[2.69,.047],[2.692,.965],[2.35,.98]],mark);
            ink([[2.253,.052],[2.308,.056],[2.311,.955],[2.259,.955]],pin);
          }else{
            ink([[1.584,.127],[2.403,.16],[2.385,.746],[2.039,.751]],mark);
            ink([[1.39,.126],[1.532,.135],[1.991,.748],[1.87,.748]],pin);
          }
          const y=isY?2.435:isC?1.963:2.122;
          const emblem=isC?pearl:isY?pin:pearl;
          ink([[y+.109,.191],[y,.423],[y+.192,.61],[y-.098,.449]],emblem,.029);
          if(!far){
            ink([[y-.008,.291],[y-.085,.405],[y-.071,.456],[y-.205,.404]],emblem,.028);
            for(let k=0;k<3;k++)ink(rect(1.428-k*.061,.364,.028,.21-k*.038),isI?cap:charcoal,.018,1,4);
            ink(rect(1.171,.302,.047,.348),isI?mark:pin,.014,1,6);
          }
        }
        if(letUp)draw(rect(.78,.06,.08,.87),far?.017:.007,pin,0,2,6);
        if(far)continue;
        const a=rows[0][0]+.015,width=tip-a-.012;
        // Broad top strips, trailing panel colour steps and a polished leading rim.
        if(!fin&&!letUp){
          grid(U,[.718,.83,.953,.99],(u,v)=>surf(u,v,.003),dir,top?lerp(paint,cap,.177):lower);
          grid(U,[.03,.095,.19,.34,.51],(u,v)=>surf(u,v,.002),dir,lerp(paint,steel,.137));
        }
        grid(U,[.001,.013,.037],(u,v)=>surf(u,v,.004),dir,fin&&isI?cap:steel,1);
        for(const v of [.134,.706,.939]){
          grid(U,[v,v+.008],(u,t)=>surf(u,t,.0056),dir,joint,3);
        }
        const cuts=fin?[.225,.49,.71,.881]:wing?[.226,.345,.471,.58,.689,.753,.858,.95]:[.283,.483,.634,.864];
        for(const t of cuts){
          const x=a+t*width;
          draw(rect(x,.054,.01,.93),.006,joint,3,1,17);
          draw(rect(x+.011,.125,.006,.548),.006,lit,0,1,9);
        }
        if(wing&&top){
          // Broken walkway line and painted fields, flat to the upper skin.
          for(const v of [.206,.64]){
            grid(U,[v,v+.005],(u,t)=>surf(u,t,.006),dir,cap,3);
          }
          for(let i=0;i<13;i++)draw(rect(1.145+i*.21,.594,.104,.01),.009,lit,3,2,1);
          draw(rect(tip-.218,.045,.088,.883),.01,cap,0,2,14);
          draw(rect(tip-.299,.045,.045,.883),.01,isY?mark:isI?mark:pin,0,2,14);
          for(const x of [1.71,2.563,3.266,3.93]){
            draw(rect(x,.39,.139,.087),.006,joint,0,2,3);
            draw(rect(x+.012,.4,.116,.064),.009,paint,0,2,3);
          }
          if(!isC){
            const x=tip-.858;
            draw([[x,.33],[x+.292,.26],[x+.161,.44],[x-.16,.527]],.01,mark,0,4,4);
            draw([[x+.142,.473],[x+.269,.333],[x+.19,.535],[x-.169,.612]],.01,isY?pin:mark,0,4,4);
          }
        }
      }
      grid(V,[0,1],(v,w)=>lerp(shape(tip,v,0,-1),shape(tip,v,0,1),w),fin||letUp?up:[side,0,0],cap);
    }
    const fin=c.fin.map(([y,a,b,w])=>[y,a,b,0,w]);
    plane(fin,1,'fin');
    for(const s of [-1,1]){
      plane(c.wing,s,'main');plane(c.tail,s,'tail');
      if(isC)plane([[.371,6.045,6.78,5.518,.044],[.54,6.135,6.79,5.649,.036],
        [.936,6.423,6.846,5.815,.018],[.98,6.523,6.851,5.825,.009]],s,'tip');
    }
    // Shallow sculpted fairings. They remain solid, with no internal mechanism.
    function fairing(x,y,start,end,w,h,kind){
      const profile=kind==='crown'?[[0,.012],[.09,.497],[.245,.889],[.455,1],[.71,.907],[.88,.613],[1,.012]]:
        kind==='crest'?[[0,.013],[.24,.895],[.564,1],[.844,.866],[1,.013]]:
        isY?[[0,.009],[.09,.508],[.19,.907],[.33,1],[.702,.995],[.875,.754],[1,.011]]:
        isI?[[0,.009],[.091,.627],[.275,.943],[.508,1],[.805,.91],[.934,.421],[1,.012]]:
        [[0,.008],[.065,.53],[.166,.916],[.287,1],[.667,.98],[.823,.837],[.929,.439],[1,.008]];
      const p=(u,t,r=0)=>{
        const v=sample(profile,u,true)[1], j=kind==='side'? .104*pow(2*u-1,2):0,
              m=kind==='side'&&isY?.77:.93;
        return [x+(w*v+r)*sp(sin(t),m),y+j+(h*v+r)*sp(cos(t),m),5-mix(start,end,u)];
      };
      const A=far?range(5):subdiv(profile,3), B=range(far?7:22,0,2*PI);
      grid(A,B,(u,t)=>p(u,t),radial,(u,t)=>{
        const v=kind==='side'?lerp(paint,lower,.416-.375*cos(t)):paint;
        return mul(v,kind==='crown'?1:1-.25*pow(abs(2*u-1),4));
      },0,true);
      for(const u of [0,1])grid([0,1],B,(r,t)=>lerp(lerp(p(u,0),p(u,PI),.5),p(u,t),r),u?aft:fwd,lower);
      if(!far&&kind!=='crest'){
        for(const u of [.206,.435,.669,.816])grid([u,u+.003],B,(u,t)=>p(u,t,.004),radial,joint,3,true);
        if(kind==='side'){
          const s=Math.sign(x);
          for(const t of [1.52,2.162])grid(A,[t,t+.04],(u,t)=>p(u,s*t,.005),(u,t)=>radial(u,s*t),joint,3);
          for(const u of [.283,.534,.71])
            grid([u,u+.047],range(4,1.127,1.41),(a,t)=>p(a,s*t,.008),(a,t)=>radial(a,s*t),cap);
        }
      }
    }
    if(isC&&!far){
      for(const s of [-1,1]){
        const surf=(d,t,h)=>section(d,s*t,h),dir=(d,t)=>radial(d,s*t);
        patch(surf,dir,[[.178,1.657],[.34,1.71],[.392,1.932],[.236,1.941]],.017,cap,0,5,5);
        patch(surf,dir,[[.212,1.715],[.305,1.782],[.343,1.891],[.229,1.861]],.021,obsidian,2,5,3);
        patch(surf,dir,rect(1.168,1.486,.225,.05),.012,cap,3,3,2);
        patch(surf,dir,rect(1.189,1.496,.176,.02),.017,steel,1,3,1);
      }
    }
    const [a,b,w,y,h]=c.shoulder,[l,r,x0,y0,W,H]=c.fair;
    fairing(0,y,a,b,w,h,'crown');
    if(isI)fairing(0,2.71,7.934,9.97,.158,.172,'crest');
    if(isY)fairing(0,2.865,8.361,10.031,.147,.158,'crest');
    if(isC)fairing(0,2.8,8.206,9.911,.16,.128,'crest');
    for(const s of [-1,1])fairing(s*x0,y0,l,r,W,H,'side');
    function pod(side,index){
      const [X,d,Y,R]=c.pods[index], x=X*side,L=c.podLen, Z=5-d;
      // Section sweeps around both ends, closing to a painted inset disc.
      const n=range(far?9:32,0,2*PI);
      const profile=isC?[[0,.922],[.058,.977],[.206,1],[.344,.971],[.513,.9],[.591,.775],[.615,.766],[.648,.59],[.807,.572],[.942,.473],[1,.434]]:
        isY?[[0,.929],[.087,.999],[.279,1],[.585,.901],[.703,.857],[.751,.756],[.813,.692],[.947,.634],[1,.608]]:
        [[0,.933],[.139,1],[.31,.993],[.525,.951],[.697,.841],[.805,.706],[.958,.653],[1,.61]];
      const pt=(u,t,f)=>[x+f*R*sin(t),Y+f*R*cos(t)+.03*u,Z-u*L];
      const rim=(u,t,e=0)=>pt(u,t,sample(profile,u,true)[1]+e);
      let U=far?isC?[0,.325,.569,.661,1]:[0,.28,.694,1]:subdiv(profile,2);
      grid(U,n,(u,t)=>rim(u,t),radial,(u,t)=>{
        const base=u>(isC?.625:.773)?cap:isI?lerp(paint,lower,.176):paint;
        return mul(base,1-.29*pow(Math.max(0,cos(t)),4));
      },0,true);
      // A gloss bead and dark gradients give depth without fans or machinery.
      function inlet(back){
        const edge=back?profile.at(-1)[1]:profile[0][1],axis=back?1:0,dir=back?-1:1;
        const curve=far?[[0,1],[-.014,.83],[.059,.71]]:[[0,1],[-.014,.969],[-.018,.907],[-.011,.852],[.018,.808],[.084,.763],[.11,.673]];
        const pos=(i,t)=>pt(axis+dir*curve[i][0],t,curve[i][1]*edge);
        grid(curve.map((q,i)=>i),n,pos,(i,t)=>[sin(t)*(1.26-i),cos(t)*(1.26-i),dir],
          i=>i===0?lower:i<=(far?1:3)?steel:i===4?cap:obsidian,1,true);
        const depth=curve.at(-1)[0],f=curve.at(-1)[1];
        grid(far?[0,1]:[0,.6,.935,1],n,(v,t)=>pt(axis+dir*depth,t,f*edge*v),back?aft:fwd,
          (v,t)=>lerp(rgb('0e161d'),rgb('334352'),v*.42*(1-cos(t))),3,true);
      }
      inlet(false);inlet(true);
      if(!far){
        for(const u of [.164,.44,isC?.572:.696,.91]){
          grid([u,u+.008],n,(u,t)=>rim(u,t,.008),radial,u>.82?steel:joint,1,true);
        }
        grid([.067,.081],n,(u,t)=>rim(u,t,.009),radial,isI?mark:isC?cap:lower,0,true);
        for(const s of [-1,1]){
          grid(range(7,.139,.581),[1.425,1.45],(u,t)=>rim(u,t*s,.011),(u,t)=>radial(u,t*s),joint,3);
          grid(range(3,.281,.365),range(4,1.512,1.746),(u,t)=>rim(u,t*s,.011),(u,t)=>radial(u,t*s),isI?mark:cap);
          for(let k=0;k<3;k++)grid([.292,.35-.009*k],[1.545+.065*k,1.57+.065*k],(u,t)=>rim(u,t*s,.016),(u,t)=>radial(u,t*s),k?steel:pin);
        }
      }
      // Narrow, swept silhouette linking each painted nacelle to the underside.
      const [,A,B,wingY]=sample(c.wing,X);
      const bracket=[[Y+.55*R,d+.245,d+L*.862,x,.084],[Y+.944*R,d+.297,d+L*.948,x,.094],
        [wingY-.127,A+.053,Math.min(B-.06,A+1.36),x,.082],[wingY,A+.125,Math.min(B-.048,A+1.307),x,.046]];
      for(const s of [-1,1]){
        grid(bracket.map(p=>p[0]),far?[0,.48,1]:[0,.17,.446,.827,1],(u,t)=>{
          const [,a,b,cx,r]=sample(bracket,u);
          return [cx+s*r*sqrt(Math.max(0,sin(PI*t))),u,5-mix(a,b,t)];
        },[s,0,0],(u,t)=>lerp(lower,cap,t*.57));
      }
    }
    for(const s of [-1,1])for(const i of [0,1])pod(s,i);
    return chunks.filter(b=>b.idx.length).map(b=>({...b,pos:new Float32Array(b.pos),nor:new Float32Array(b.nor),
      col:new Uint8Array(b.col),idx:(b.pos.length/3>65535?new Uint32Array(b.idx):new Uint16Array(b.idx))}));
  }
  return Object.freeze({ids,build,labels:ids.map(k=>[designs[k].title,designs[k].coat])});
});
