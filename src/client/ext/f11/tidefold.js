/* F11 · 折潮 / Tidefold. Original, decorative geometry in arbitrary art units.
 * No imports. Used by the standalone gallery and by bake.mjs only.
 * Axis convention: Y up, nose towards -Z. All levels keep both apertures.
 */
(() => {
  'use strict';
  const materials = {
    shell:   ['#c9d8e0', .30, .38],
    pearl:   ['#f1f1e9', .23, .31],
    mist:    ['#93afc1', .39, .38],
    slate:   ['#415a74', .53, .34],
    ink:     ['#152941', .48, .32],
    fold:    ['#234571', .48, .31],
    blue:    ['#16588d', .53, .26],
    night:   ['#0d1c2b', .31, .43],
    copper:  ['#efa351', .68, .26],
    coral:   ['#ff592e', .22, .35],
    enamel:  ['#05506b', .67, .115],
    glint:   ['#71ece4', .24, .21, '#35a79e'],
    seam:    ['#526d80', .27, .45]
  };
  const mix = (a,b,t) => a + (b-a)*t;
  const add = (a,b) => a.map((x,i)=>x+b[i]);
  const sub = (a,b) => a.map((x,i)=>x-b[i]);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => {const n=Math.hypot(...a)||1;return a.map(x=>x/n)};
  const tau = 2*Math.PI;
  const pow = (x,p) => Math.sign(x)*Math.abs(x)**p;
  const range = (n,a=0,b=1) => Array.from({length:n+1},(_,i)=>mix(a,b,i/n));
  const refine = (a,k) => a.slice(0,-1).flatMap((x,i)=>range(k,x,a[i+1]).slice(0,-1)).concat(a.at(-1));
  function sample(table,x,rounded=true) {
    let i=1;
    while (i<table.length-1 && table[i][0]<x) i++;
    const a=table[i-1], b=table[i], c=table[Math.max(0,i-2)], d=table[Math.min(table.length-1,i+1)];
    const step=b[0]-a[0], t=Math.max(0,Math.min(1,(x-a[0])/step));
    return a.slice(1).map((av,k)=>{
      const j=k+1, bv=b[j];
      if(!rounded) return mix(av,bv,t);
      const slope=(u,v)=>u*v<=0?0:2*u*v/(u+v);
      const s=(bv-av)/step;
      const left=i===1?s:slope((av-c[j])/(a[0]-c[0]),s);
      const right=i===table.length-1?s:slope(s,(d[j]-bv)/(d[0]-b[0]));
      return mix(av,bv,t*t*(3-2*t))+step*t*(1-t)*((1-t)*left-t*right);
    });
  }
  function build(level='near') {
    const lod=['near','mid','far'].indexOf(level);
    if(lod<0) throw new Error('F11 expects near, mid or far');
    const near=lod===0, far=lod===2, detail=(a,b,c)=>[a,b,c][lod];
    const mesh={};
    // One indexed primitive per finish. Normals are accumulated across material boundaries.
    function sheet(us,vs,point,paint,reverse=false) {
      const stride=vs.length, p=[], n=[], tris=[];
      for(const u of us) for(const v of vs) {p.push(point(u,v)); n.push([0,0,0])}
      const face=(a,b,c,key)=>{
        if(reverse) [b,c]=[c,b];
        const norm=cross(sub(p[b],p[a]),sub(p[c],p[a]));
        if(Math.hypot(...norm)<1e-10) return;
        for (const i of [a,b,c]) n[i]=add(n[i],norm);
        tris.push([key,a,b,c]);
      };
      for(let i=0;i<us.length-1;i++) for(let j=0;j<vs.length-1;j++) {
        const r=i*stride+j;
        const key=typeof paint==='string'?paint:paint((us[i]+us[i+1])/2,(vs[j]+vs[j+1])/2);
        face(r,r+stride,r+1,key);face(r+1,r+stride,r+stride+1,key);
      }
      const ids={};
      for(const [key,...tri] of tris) {
        const g=mesh[key]??={positions:[],normals:[],indices:[]};
        const refs=ids[key]??=[];
        for(const i of tri) {
          if(refs[i]===undefined) {
            refs[i]=g.positions.length/3;
            g.positions.push(...p[i]); g.normals.push(...unit(n[i]));
          }
          g.indices.push(refs[i]);
        }
      }
    }
    // The spine is a faceted porcelain spindle. Its stones are closed individually.
    function stone(rows,paint,segments,facets,exponent=.78,offset=0) {
      const zs=refine(rows.map(a=>a[0]),segments), angles=range(facets,-Math.PI,Math.PI);
      function on(z,a,raise=0) {
        const [width,up,down,y]=sample(rows,z);
        const c=Math.cos(a);
        return [offset+(width+raise)*pow(Math.sin(a),exponent),
          y+((c>0?up:down)+raise)*pow(c,exponent),z];
      }
      sheet(zs,angles,on,paint);
      for(const f of [0,1]){
        const z=zs[f?zs.length-1:0], y=sample(rows,z)[3];
        sheet(angles,[0,1],(a,u)=>u?on(z,a):[offset,y,z], 'ink',!f);
      }
      return on;
    }
    const mainRows=[
      [-5.35,.027,.025,.027,.045],[-4.90,.18,.108,.110,.07],[-4.08,.423,.236,.193,.085],
      [-3.31,.651,.345,.257,.112],[-2.27,.906,.439,.39,.139],[-1.17,1.158,.484,.478,.143],
      [.04,1.332,.455,.532,.118],[1.04,1.168,.379,.418,.1],[1.85,.821,.279,.288,.082],
      [2.58,.477,.157,.166,.12],[3.18,.124,.056,.069,.19],[3.36,.019,.023,.019,.229]
    ];
    const body=stone(mainRows,(z,a)=>{
      a=Math.abs(a);
      if(z<-4.91)return 'slate';
      if(a>2.32)return 'mist';
      if(a>1.74)return 'ink';
      if(a>1.41)return 'fold';
      if(z>1.86)return a<.45?'mist':'slate';
      return a<.8?'pearl':'shell';
    },detail(5,2,1),detail(48,24,12),.77);
    const capRows=[
      [-3.92,.032,.031,.024,.318],[-3.56,.193,.19,.076,.366],
      [-2.98,.33,.354,.111,.446],[-2.39,.376,.399,.13,.521],
      [-1.77,.334,.314,.112,.58],[-1.10,.183,.155,.074,.61],
      [-.68,.033,.024,.025,.61]
    ];
    const rimRows=capRows.map(([z,w,t,d,y])=>[z,w+.056,t*.48,d+.065,y-.026]);
    stone(rimRows,'night',detail(3,2,1),detail(28,16,8),.84);
    const cap=stone(capRows,(z,a)=>Math.abs(a)>1.30?'ink':'enamel',
      detail(6,3,1),detail(40,20,10),.91);
    // A swept line follows the surface in its own coordinate chart.
    function piping(on,us,a,b,mat,raise=.009,reverse=false) {
      sheet(us,[0,1],(u,i)=>on(u,(i?b:a)(u),raise),mat,reverse);
    }
    function constant(on,us,x,w,mat,raise,rev){
      piping(on,us,()=>x-w/2,()=>x+w/2,mat,raise,rev);
    }
    if(!far) {
      for(const side of [-1,1]) {
        constant(cap,range(detail(31,16),-3.76,-.84),side*1.292,.069,'copper',.012);
        constant(body,range(detail(42,22),-4.86,1.82),side*1.486,.063,'copper',.016);
        constant(body,range(detail(30,16),-4.3,1.12),side*.972,.025,'seam',.014);
        if(near){
          constant(cap,range(19,-3.46,-1.91),side*1.182,.019,'glint',.009);
          for(let j=0;j<5;j++) constant(body,range(3,-3.58+.115*j,-3.526+.115*j),side*1.661,.135,'pearl',.013);
        }
      }
      if(near) for(const z of [-4.39,-3.81,-2.96,-1.19,.43,1.28,2.25,2.91]){
        sheet([z,z+.012],range(48,-Math.PI,Math.PI),(u,v)=>body(u,v,.004),'seam');
      }
    }
    // Each folded wing splits into two independent bands surrounding a genuine open window.
    // Columns describe the drawn contour and its folded highlights in local art space.
    const wingRows=[
      [.32,-3.71,1.96,.079,.14,.062],[.84,-3.12,2.56,.045,.264,.188],
      [1.19,-2.63,3.59,.052,.244,.251],[1.49,-2.22,4.21,.117,.183,.207],
      [1.61,-2.084,4.17,.14,.159,.194],[1.82,-1.863,3.64,.122,.14,.177],
      [2.12,-1.564,3.155,.076,.122,.157],[2.47,-1.214,2.813,.023,.114,.107],
      [3.47,-.24,2.181,-.069,.101,-.033],[4.41,.656,1.81,-.042,.084,-.097],
      [4.86,1.058,1.765,.018,.073,-.117],[5.29,1.431,1.915,.153,.063,-.128],
      [5.97,2.037,2.377,.451,.044,-.127],[6.10,2.151,2.412,.497,.026,-.12]
    ];
    const opening=[
      [.32,.48,.48],[1.19,.311,.311],[1.49,.29,.29],[1.61,.29,.29],
      [1.82,.300,.716],[2.12,.306,.771],[2.47,.317,.791],
      [3.47,.373,.755],[4.41,.496,.634],[4.86,.57,.57],[5.29,.57,.57],[6.10,.47,.47]
    ];
    const xs=refine(wingRows.map(a=>a[0]),detail(5,2,1));
    const vs=near?[0,.019,.05,.081,.107,.17,.246,.369,.50,.652,.765,.84,.915,.94,.964,.988,1]:
      far?[0,.1,.54,.864,1]:[0,.05,.105,.175,.358,.586,.76,.91,.955,1];
    for(const side of [-1,1]) {
      const reverse=side>0;
      function raw(x,v,up=1,rise=0){
        const [front,back,base,thick,twist]=sample(wingRows,x,false);
        const z=mix(front,back,v);
        const k=Math.min(1,v*10,(1-v)*12);
        const taper=.25+.75*Math.sqrt(Math.max(k,0));
        const lift=base+twist*(v-.5)+.06*Math.sin(Math.PI*v)*Math.max(0,1-x/5.5);
        const ridge=1-.38*Math.abs(2*v-1);
        return [x*side,lift+up*(thick*taper*ridge+rise),z];
      }
      function band(rear,up=1){
        return (x,v,lift=0)=>{
          const [first,last]=sample(opening,x,false);
          const q=rear?mix(last,1,v):mix(0,first,v);
          const p=raw(x,q,up,lift);
          const width=Math.min(1,(last-first)*12);
          const edge=rear?v:1-v;
          p[1]+=width*(.055*Math.max(0,1-edge*3)-up*.034*Math.max(0,1-edge*17));
          return p;
        };
      }
      const fore=band(false), aft=band(true);
      for(const rear of [false,true]){
        const top=rear?aft:fore, lower=band(rear,-1);
        const colour=(x,v)=>{
          if(x>5.97)return 'coral';
          if(x>5.29)return v<.11&&!rear?'copper':'fold';
          if(!rear){
            if(v<.05)return 'ink';
            if(v<.108)return 'blue';
            if(v>.91&&x>1.61&&x<4.86)return v>.96?'copper':'fold';
            if(x<1.19)return 'mist';
            if(x>4.41)return 'shell';
            return v<.373?'shell':'pearl';
          }
          if(x<1.19)return 'slate';
          if(x>4.86)return 'shell';
          if(x<1.61)return v>.764?'fold':(v<.248?'shell':'mist');
          if(v<.109)return 'ink';
          return v>.765?'mist':(x<2.12?'fold':'blue');
        };
        sheet(xs,vs,top,colour,reverse);
        sheet(xs,vs,lower,(x,v)=>x>5.97?'coral':rear?(v>.86?'slate':'fold'):(v<.24?'ink':'mist'),!reverse);
        for(const edge of [0,1]){
          const inner=rear?!edge:edge;
          const path=inner?xs.filter(x=>x>=1.61&&x<=4.86):xs;
          sheet(path,[0,1],(x,i)=>(i?top:lower)(x,edge),inner?'copper':'night',edge?!reverse:reverse);
        }
        for(const x of [xs[0],xs.at(-1)]) sheet(vs,[0,1],(v,i)=>(i?top:lower)(x,v),'ink',x===xs[0]?!reverse:reverse);
      }
      // Faceted blue pauldrons and raised, folded feather crests.
      function petal(rows,mat){
        const zValues=refine(rows.map(a=>a[0]),detail(4,2,1));
        function on(z,a,raise=0){
          const [x,y,w,h,lean]=sample(rows,z);
          const c=pow(Math.cos(a),.69);
          return [side*(x+(w+raise)*pow(Math.sin(a),.82)+c*lean),y+(h+raise)*c,z];
        }
        const angles=range(detail(24,12,8),-Math.PI,Math.PI);
        sheet(zValues,angles,on,mat,side<0);
        for(const f of [0,1]){
          const z=zValues[f?zValues.length-1:0], [x,y]=sample(rows,z);
          sheet(angles,[0,1],(a,u)=>u?on(z,a):[side*x,y,z], 'ink',f?side<0:side>0);
        }
        return on;
      }
      const petalTop=petal([
        [-2.26,.81,.289,.025,.026,.002],[-1.27,1.082,.30,.188,.167,.028],
        [-.38,1.241,.292,.286,.227,.07],[.53,1.311,.282,.253,.237,.089],
        [1.37,1.337,.245,.202,.185,.078],[2.61,1.394,.219,.143,.159,.061],
        [3.64,1.471,.254,.096,.103,.042],[4.30,1.51,.307,.024,.032,.012]
      ],(z,a)=>Math.abs(a)<.63?(z>3.64?'coral':'shell'):Math.abs(a)>1.67?'night':'fold');
      const crest=petal([
        [-.64,1.23,.444,.028,.031,.009],[.36,1.36,.503,.109,.123,.064],
        [1.32,1.487,.593,.113,.247,.178],[2.33,1.627,.73,.09,.366,.312],
        [2.89,1.711,.828,.06,.43,.407],[3.04,1.746,.846,.043,.45,.426],
        [3.19,1.714,.739,.032,.411,.373],[3.55,1.526,.369,.015,.081,.068]
      ],(z,a)=>Math.abs(a)<.62?(z>2.89?'coral':'copper'):a>0?'blue':'ink');
      if(!far){
        constant(petalTop,range(detail(42,19),-.97,3.65),1.001,.122,'glint',.014,side<0);
        constant(crest,range(detail(29,12),.44,2.93),1.128,.137,'pearl',.013,side<0);
        constant(crest,range(detail(27,12),.93,3.04),-1.47,.066,'slate',.016,side<0);
        if(near){
          for(let i=0;i<4;i++){
            const z=2.38+i*.108;
            sheet([z,z+.043],range(8,-1.331,-1.075),(u,v)=>crest(u+.12*(v+1),v,.014),i===3?'coral':'shell',side<0);
          }
          constant(crest,range(16,1.15,2.91),-.87,.039,'blue',.012,side<0);
        }
        const stripe=(fn,from,to,a,w,m,h=.012)=>constant(fn,refine([from,...xs.filter(x=>x>from&&x<to),to],1),a,w,m,h,reverse);
        stripe(fore,.99,5.29,.136,.049,'coral');
        stripe(fore,1.84,4.37,.835,.017,'slate');
        stripe(aft,2.17,4.61,.319,.055,'glint');
        stripe(aft,2.17,4.61,.684,.044,'copper');
        stripe(aft,1.28,1.571,.87,.056,'coral');
        if(near){
          for(const [a,b] of [[1.35,1.55],[1.71,2.19],[2.41,3.60],[3.72,4.21],[4.44,4.82]]) {
            stripe(fore,a,b,.255,.012,'seam',.005);
          }
          // Fine flush joints, inlaid scallops and wingtip chevrons.
          function slash(fn,x,v0,v1,w,dx,m,h=.01){
            const path=Array.from(new Set([v0,...vs.filter(v=>v>v0&&v<v1),v1])).sort((a,b)=>a-b);
            sheet([0,1],refine(path,3),(u,v)=>fn(x+w*u+dx*(v-v0)/(v1-v0),v,h),m,reverse);
          }
          for(const x of [1.227,1.565,1.78,2.431,3.453,4.432,4.786,5.261,5.67]){
            slash(fore,x,.11,.98,.011,.043,'seam',.006);
            slash(aft,x,.01,.89,.011,.041,'slate',.006);
          }
          for(const x of [5.48,5.63]){
            slash(fore,x,.02,.999,.048,.062,'pearl');
            slash(aft,x+.062,.001,.973,.048,-.055,'pearl');
          }
          for(let i=0;i<9;i++) slash(fore,1.88+.054*i,.617,.755,.025,.026,i<2?'coral':'mist');
          for(let i=0;i<6;i++) slash(aft,3.01+.064*i,.403,.601,.022,.022,'shell');
          // Two marks forming 11, with a small burnt-orange stop.
          for(const x of [3.68,3.85]){
            slash(fore,x,.4,.764,.071,-.068,'fold');
            slash(fore,x-.077,.4,.494,.082,-.013,'fold');
          }
          slash(fore,3.964,.66,.765,.053,-.019,'coral');
          for(const x of [2.837,3.083]) {
            slash(fore,x,.46,.598,.085,.12,'blue');
            slash(fore,x+.12,.598,.762,.085,-.12,'fold');
          }
          slash(fore,2.66,.54,.667,.078,.058,'coral');
          const under=band(false,-1), tail=band(true,-1);
          constant(under,xs.filter(x=>x>=1.19&&x<=5.29),.311,.086,'copper',.019,!reverse);
          constant(under,xs.filter(x=>x>=1.61&&x<=4.86),.821,.065,'fold',.012,!reverse);
          constant(tail,xs.filter(x=>x>=1.82&&x<=4.41),.49,.106,'shell',.014,!reverse);
          for(const u of [2.21,2.32,2.43,3.51,3.62,3.73,4.51]){
            sheet([u,u+.047],range(11,.416,.681),(x,v)=>under(x+.276*(v-.42),v,.013),u>4?'coral':'slate',!reverse);
          }
        }
      }
    }
    // Narrow ceramic inlays across both sides of the hull.
    const spine=range(detail(44,23,12),-.759,2.844);
    const waist=z=>.019+.164*Math.sin(Math.PI*(z+.76)/3.61)**.62;
    sheet(spine,range(detail(8,4,2),-1,1),(z,s)=>body(z,s*waist(z),far?.025:.011),'fold');
    if(!far){
      for(const side of [-1,1]){
        piping(body,spine,z=>side*waist(z)-.012,z=>side*waist(z)+.012,'copper',.021);
        const path=range(detail(54,26),-3.29,2.49);
        const width=z=>.027+.446*Math.sin(Math.PI*(z+3.29)/5.79)**.76;
        sheet(path,range(detail(9,5),0,1),(z,v)=>body(z,Math.PI+side*width(z)*v,.014),
          (_z,v)=>v<.125?'ink':v>.88?'fold':'shell',side<0);
        piping(body,path,z=>Math.PI+side*width(z)*.79-.018,z=>Math.PI+side*width(z)*.79+.018,'copper',.023);
        if(near){
          for(let i=0;i<6;i++){
            const z0=-.31+i*.201;
            sheet([z0,z0+.066],range(6,.019,.115),(z,v)=>body(z-.81*v,v*side,.025),i<2?'glint':'mist',side<0);
          }
          for(const z0 of [-2.28,-1.47,-.46,.55,1.58]){
            sheet([z0,z0+.02],range(12,.02,.83),(z,v)=>body(z+.54*v,Math.PI+v*width(z+.54*v)*side,.024),'slate',side<0);
          }
          for(const z0 of [-.75,-.49]){
            sheet([z0,z0+.09],range(6,.0,.23),(z,v)=>body(z+1.06*v,Math.PI+v*side,.036),'coral',side<0);
          }
        }
      }
      constant(body,range(detail(17,9),1.166,2.401),0,.034,'copper',.02);
    }
    const parts=Object.entries(mesh).map(([name,g])=>({
      name,positions:Float32Array.from(g.positions),normals:Float32Array.from(g.normals),
      indices:g.positions.length/3<65536?Uint16Array.from(g.indices):Uint32Array.from(g.indices)
    }));
    return {id:'f11_tidefold',level,materials,parts,triangles:parts.reduce((s,p)=>s+p.indices.length/3,0)};
  }
  Object.defineProperty(globalThis,'WopF11Tidefold',{value:Object.freeze({build}),configurable:true});
})();
