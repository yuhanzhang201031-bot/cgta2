/* v0 display surfaces only, reduced for paint approval. Never load the game.
 * Art provenance and exclusions in SOURCES.md. Coordinates are local to each sample.
 * Each point is [x,y,z,u,v]. v=0 is the top of a canvas. */
(() => {
  'use strict';
  const tau=2*Math.PI;
  const mix=(a,b,t)=>a+(b-a)*t;
  const sub=(a,b)=>a.slice(0,3).map((x,i)=>x-b[i]);
  function normal(a,b){
    const x=a[1]*b[2]-a[2]*b[1],y=a[2]*b[0]-a[0]*b[2],z=a[0]*b[1]-a[1]*b[0];
    const h=Math.hypot(x,y,z)||1;
    return [x/h,y/h,z/h]
  }
  const surfaces={
    air:{name:'Heron T-4',zh:'运输机',origin:[0,1,0],size:30.6,alt:2.2,angle:[.94,.61]},
    ship:{name:'Boatyard · 03',zh:'工作小艇',origin:[0,.46,0],size:7.41,alt:.55,angle:[1.19,.33]},
    ground:{name:'Inspection cart',zh:'巡检车',origin:[0,.72,0],size:3.12,alt:.01,angle:[1.02,.37]}
  };
  function build(family,lod='near'){
    const near=lod==='near', groups=new Map();
    const info=surfaces[family];
    if(!info||!['near','far'].includes(lod))throw new RangeError('Unknown sample');
    function vertex(color,p,n){
      const [hex,panel='fixed']=color.split('/');
      if(!groups.has(color))groups.set(color,{hex,panel,vertices:[]});
      groups.get(color).vertices.push(...sub(p,info.origin),...n,p[3]??.5,p[4]??.5)
    }
    function quad(col,a,b,c,d){
      const n=normal(sub(b,a),sub(d,a));
      for(const p of [a,b,c,a,c,d])vertex(col,p,n);
    }
    function grid(col,n,m,get){
      const at=(i,j)=>get(Math.min(n,Math.max(0,i))/n,Math.min(m,Math.max(0,j))/m);
      let prev;
      for(let i=0;i<=n;i++){
        const row=[];
        for(let j=0;j<=m;j++){
          const p=at(i,j),nor=normal(sub(at(i+1,j),at(i-1,j)),sub(at(i,j+1),at(i,j-1)));
          row.push([p,nor]);
          if(i&&j)for(const v of [prev[j-1],row[j-1],row[j],prev[j-1],row[j],prev[j]])vertex(col,...v)
        }
        prev=row
      }
    }
    function box(x,y,z,w,h,d,col,rot=0,top=false){
      // Short panels use a crop, so an entire long strip is not compressed into a square.
      const aspect=col.endsWith('/side')?Math.min(1,d/h/3.3):1;
      const pt=(a,b,k,u,v)=>[x+a*w/2,y+(b*h*Math.cos(rot)-k*d*Math.sin(rot))/2,z+(k*d*Math.cos(rot)+b*h*Math.sin(rot))/2,u,v];
      for(const s of [-1,1]){
        quad(col,pt(s,1,1,0,0),pt(s,1,-1,1,0),pt(s,-1,-1,1,1),pt(s,-1,1,0,1));
        quad(col,pt(1,1,s,0,0),pt(-1,1,s,1,0),pt(-1,-1,s,1,1),pt(1,-1,s,0,1));
        quad(top?col.split('/')[0]+'/top':col,pt(1,s,1,.49,0),pt(1,s,-1,.9,0),pt(-1,s,-1,.9,1),pt(-1,s,1,.49,1))
      }
    }
    function wheel(x,y,z,r,w,col,m){
      const p=(a,s,k=1)=>[x+w*s/2,y+k*r*Math.cos(a*tau/m),z+k*r*Math.sin(a*tau/m)];
      for(let j=0;j<m;j++){
        quad(col,p(j,1),p(j+1,1),p(j+1,-1),p(j,-1));
        for(const s of [1,-1])quad(col,p(j,s),p(j+1,s),p(j,s,0),p(j,s,0))
      }
    }
    if(family==='ground'){
      // inspectionCart.ts / cartMesh. Preserve art slots independently from the paint.
      box(0,.43,0,1.62,.25,2.76,'334650');
      box(0,.78,-.55,1.47,.49,1.31,'278e98/side',0,true);
      box(0,.94,.54,1.44,.74,1.02,'d9e5d9/side');
      box(0,1.34,.59,1.50,.10,1.12,'f1eddd/edge',0,true);
      for(const z of [1.057,-.026])box(0,1.13,z,1.13,.33,.028,'34586c');
      if(near)box(0,1.12,1.076,.046,.30,.016,'cdd9d8');
      box(0,.88,-1.222,1.21,.084,.06,'f6b755');
      for(const side of [-1,1]){
        box(side*.727,1.13,.53,.027,.29,.66,'44667b');
        box(side*.60,.63,1.085,.26,.145,.05,'ffeab9');
        box(side*.65,.55,-1.27,.18,.15,.08,'ef785b');
        for(const z of [-.88,.80]){
          wheel(side*.83,.333,z,.328,.213,'292d33',near?10:7);
          wheel(side*.84,.333,z,.149,.227,'9aa9a6',near?8:5)
        }
        for(const z of [-.98,-.73,-.48])box(side*.739,.79,z,.018,.29,.11,'f2ba59',.40)
      }
      box(0,1.42,.51,.28,.10,.19,'44565b')
    }
    if(family==='ship'){
      // Separate only the sh_petrel style-3 decorative tender, not its parent ship.
      const L=7.41,H=L*.132,W=L*.118;
      const rows=[-.5,-.42,-.25,.05,.236,.39,.47,.5],widths=[.38,.86,.99,1,.94,.66,.32,.037];
      const p=(i,s,y)=>[s*widths[i]*W,(y+(i===7?.263:i===6?.17:i===0?.12:0))*H,rows[i]*L,.5-rows[i],(.74-y)/.76];
      const indices=near?[0,1,2,3,4,5,6,7]:[0,1,3,4,5,7];
      for(let k=1;k<indices.length;k++){
        const i=indices[k-1],j=indices[k];
        for(const s of [-1,1]){
          function plank(col,x,y,X,Y){quad(col,p(i,s*x,y),p(j,s*x,y),p(j,s*X,Y),p(i,s*X,Y))}
          plank('374653',0,-.5,.86,-.02);
          plank('9aabb7/side',.86,-.02,1,.49);
          plank('50b0bb/side',1,.49,1,.742);
          plank('dfe6e7',1,.742,.78,.742);
          plank('374653',.78,.742,.56,.195)
        }
        quad('465966',p(i,-.56,.195),p(j,-.56,.195),p(j,.56,.195),p(i,.56,.195))
      }
      for(const i of [0,7])quad('9aabb7/edge',[...p(i,-1,.73).slice(0,3),0,0],[...p(i,1,.73).slice(0,3),1,0],[...p(i,.86,-.018).slice(0,3),1,1],[...p(i,-.86,-.018).slice(0,3),0,1]);
      if(near)for(const t of [-.31,-.11,.09,.284]){
        const z=t*L,w=(t>.25?.57:.7)*W,y=.58*H;
        quad('dfe6e7',[-w,y,z-.15],[w,y,z-.15],[w,y,z+.15],[-w,y,z+.15])
      }
      box(0,H*.835,L*.11,.76,.49*H,L*.192,'374653');
      box(0,H*1.276,L*.11,.64,H*.412,L*.157,'375a6d');
      box(0,H*1.479+.045,L*.102,.92,.09,L*.225,'dfe6e7/edge',0,true)
    }
    if(family==='air'){
      // models_air.ts / transportBody, heron, civilHeavyDetails. Static exhibit only.
      const body=[[0,.09,.08,.07,2,.18],[.045,.87,.70,.55,2,.23],[.104,1.5,1.22,1.02,2.3,.11],[.18,1.96,1.75,1.48,2.8,0],[.31,2.05,1.79,1.57,3,0],[.64,2.04,1.78,1.50,3,0],[.77,1.65,1.59,.96,2.4,.25],[.91,.91,.96,.48,2,.55],[1,.14,.15,.13,2,.69]];
      const coat='7d868d/side',edge='7d868d/edge',wing='7d868d/top';
      const power=(x,p)=>Math.sign(x)*Math.pow(Math.abs(x),p);
      function shell(f,a,offset=0){
        let i=1;while(i<body.length-1&&body[i][0]<f)i++;
        const t=(f-body[i-1][0])/(body[i][0]-body[i-1][0]);
        function value(k){
          const [p,q,r,s]=[i-2,i-1,i,i+1].map(n=>body[Math.max(0,Math.min(body.length-1,n))][k]);
          return q+.5*t*(r-p+t*(2*p-5*q+4*r-s+t*(3*(q-r)+s-p)))
        }
        const n=2/value(4),u=power(Math.sin(a),n),v=power(Math.cos(a),n);
        return [(value(1)+offset)*u,value(5)+v*(value(v>0?2:3)+offset),15-30*f,f,(1-v)*.5]
      }
      // heronSculpt.ts. The saddles join the pods to the wing even at far LOD.
      const shoulder=[[.48,0,-.06,.035,.035],[.29,0,-.032,.194,.10],[.06,0,.015,.302,.165],[-.37,0,.10,.334,.222],[-.84,0,.162,.295,.246],[-1.24,0,.207,.208,.232],[-1.66,0,.259,.092,.137],[-1.9,0,.301,.028,.038]];
      const lower=[[3.66,-.16,.05,.045,.042],[3.22,-.08,.06,.31,.25],[2.68,-.01,.06,.55,.46],[1.76,.036,.03,.695,.565],[.96,.063,-.014,.725,.574],[-.48,.077,-.027,.72,.56],[-1.45,.066,-.015,.655,.527],[-2.36,.026,.048,.498,.435],[-3.08,-.043,.12,.31,.315],[-3.62,-.132,.214,.096,.118],[-3.84,-.20,.25,.036,.038]];
      function wrap(rows,x,y,z,sign,exp,m){
        grid(edge,rows.length-1,m,(u,v)=>{
          const [dz,dx,dy,rx,ry]=rows[Math.round(u*(rows.length-1))];
          return [x+sign*(dx+rx*power(Math.cos(v*tau),exp)),y+dy+ry*power(Math.sin(v*tau),exp),z+dz,u,v]
        })
      }
      grid(coat,near?80:24,near?44:14,(f,k)=>shell(f,k*tau));
      for(const s of [-1,1]){
        wrap(near?lower:[lower[0],lower[3],lower[6],lower[10]],s*1.77,-.91,-2,s,.76,near?22:6);
        for(const [x0,x1,z0,z1,c0,c1,y0,y1,t] of [[1.35,15.3,9.4,12.32,7.13,2.68,1.27,.83,.098],[.6,5.65,23.30,25.63,4.85,1.82,1.15,1.17,.108]]){
          const skin=(u,v,h)=>{
            const chord=mix(c0,c1,u),dz=mix(z0,z1,u)+chord*v;
            return [s*mix(x0,x1,u),mix(y0,y1,u)+h*chord*t*.5*Math.sqrt(4*v*(1-v))*(1.32-.72*v),15-dz,u,v]
          };
          for(const h of [-1,1])grid(wing,near?18:3,near?20:6,(u,v)=>skin(u,v,h));
          grid(edge,1,near?20:6,(u,v)=>skin(1,v,2*u-1))
        }
        grid(coat,near?9:2,near?15:5,(u,v)=>[s*.19*Math.sqrt(4*v*(1-v))*(1-.6*u),1.25+5.37*u,15-mix(20.9,25.8,u)-mix(7.3,2.15,u)*v,v,1-u]);
        // Panes from v0 heronObserverGlass.ts, simplified reflective coating.
        for(const [bl,br,tl,tr,lo,hi] of [[.102,.151,.119,.158,.34,.99],[.154,.213,.161,.220,.34,1.01],[.216,.250,.223,.251,.38,.89]]){
          const pane=(u,v)=>{
            const trim=.04*Math.max(0,Math.abs(2*v-1)-.72)/.28;
            const f=mix(mix(bl,br,u*(1-2*trim)+trim),mix(tl,tr,u*(1-2*trim)+trim),v);
            return shell(f,s*(Math.PI/2-mix(lo,hi,v)),.05)
          };
          if(near){
            grid('193244',5,4,(u,v)=>pane(u,v*.57));
            grid('305469',5,4,(u,v)=>pane(u,.57+v*.43))
          }else grid('1c3848',3,3,pane)
        }
        if(near){
          for(let j=0;j<8;j++)grid('243b45',3,3,(u,v)=>shell(.235+j*.056+.011*u,s*(1.12+.15*v),.023));
          grid('53606a',1,14,(u,v)=>shell(.64+.002*u,s*(.52+2.16*v),.013))
        }
        for(const [ax,y,tip] of [[5.75,.77,8.03],[9.4,.62,8.9]]){
          const x=s*ax,z=15-tip;
          wrap(near?shoulder:[shoulder[0],shoulder[4],shoulder[7]],x,y+.37,z-1.28,1,.81,near?14:5);
          function turn(col,profile,m){
            for(let j=1;j<profile.length;j++){
              const [z0,r0]=profile[j-1],[z1,r1]=profile[j];
              grid(col,1,m,(u,v)=>[x+mix(r0,r1,u)*Math.cos(v*tau),y+mix(r0,r1,u)*Math.sin(v*tau),z+mix(z0,z1,u),(u+j-1)/(profile.length-1),v])
            }
          }
          turn(edge,near?[[.72,.40],[.59,.55],[.12,.577],[-1.42,.55],[-2.03,.32],[-2.15,.22],[-2.15,0]]:[[.72,.40],[.12,.577],[-1.4,.55],[-2.15,0]],near?18:8);
          turn('253140',[[.728,0],[.728,.41]],near?18:8);
          turn('a7b0b4',[[.62,.22],[.81,.19],[1,0]],near?18:8);
          if(near)turn('d3d6cd',[[.586,.46],[.586,.53]],18);
          for(let n=0;n<6;n++){
            const a=n*tau/6;
            function blade(r,shift){return [x+Math.sin(a)*r+Math.cos(a)*shift,y+Math.cos(a)*r-Math.sin(a)*shift,z+.74]}
            for(const [r0,r1,w0,w1,b0,b1] of (near?[[.18,.48,.047,.082,0,.032],[.48,.912,.082,.067,.032,.074],[.912,1.057,.067,.026,.074,.051]]:[[.18,1.057,.07,.057,0,.051]]))
              quad(r0>.9?'d2c7a5':'24313a',blade(r0,b0-w0),blade(r1,b1-w1),blade(r1,b1+w1),blade(r0,b0+w0))
          }
        }
      }
    }
    const batches=Array.from(groups.values(),g=>({...g,vertices:new Float32Array(g.vertices)}));
    return {info,batches,triangles:batches.reduce((a,g)=>a+g.vertices.length/24,0)}
  }
  globalThis.F40Samples=Object.freeze({surfaces,build});
})();
