/* Wings of Peace · F2 · original painted display sculptures.
   Artboard coordinates are arbitrary. No engineering data or interactive parts. */
(() => {
  'use strict';
  const key = Symbol.for('wop.f2.art.v1');
  if (globalThis[key]) return;
  const pi = Math.PI, sin = Math.sin, cos = Math.cos;
  const mix = (a,b,t) => a + (b-a)*t;
  const clamp = t => Math.max(0, Math.min(1,t));
  const pow = (v,p) => Math.sign(v)*Math.pow(Math.abs(v),p);
  const lerp = (a,b,t) => a.map((x,i)=>mix(x,b[i],t));
  const catalog = [
    ['q5','强-5','Q-5','砂岩与松绿','南昌 · 单段座舱 / 后掠翼','043'],
    ['jh7','歼轰-7','JH-7','海雾灰','飞豹 · 阶梯式长座舱 / 高翼','072'],
    ['jf17','枭龙','JF-17','翡翠与银灰','FC-1 · 水滴座舱 / 折线翼根','017']
  ].map(([id,title,code,paint,caption,number])=>Object.freeze({id,title,code,paint,caption,number}));
  // Hand-shaped silhouettes. Rows describe curves in an illustration, front to back.
  const shapes = {
    q5: {
      palette:['#aaa16e','#626e4c','#354f45','#bbd2d3','#384744','#acc8c1','#19292c'],
      hull:[[0,1,1,-24],[18,10,10,-21],[48,21,20,-16],[115,34,33,-9],[175,40,42,-4],[225,44,50,1],[305,48,53,2],[382,54,55,0],[500,61,57,-2],[592,63,56,-2],[681,63,53,-3],[820,61,47,0],[905,58,39,1],[955,53,33,3],[971,49,30,4]],
      cheeks:[[258,48,-2,19,39],[273,50,-2,20,39],[327,52,-3,22,41],[412,48,-5,26,43],[544,40,-5,34,44],[636,36,-5,35,42],[774,31,-4,32,38],[856,26,0,29,34],[913,23,2,25,26]],
      pane:[[118,2,20,4],[143,13,28,14],[176,23,38,23],[198,26,44,27],[227,26,46,27],[267,23,49,23],[292,16,50,14],[306,7,51,5]],
      spine:[[242,14,49,16],[302,22,51,17],[360,18,52,11],[526,13,51,8],[683,12,46,8],[832,9,33,6]],
      wings:[[37,326,700,4,17],[81,374,709,2,14],[158,477,726,-2,10],[279,637,762,-7,6],[308,678,773,-8,4],[312,689,771,-8,2]],
      tail:[[28,756,946,-7,7],[59,782,952,-6,6],[137,882,978,-4,4],[165,922,986,-2,2]],
      fin:[[25,639,950,10],[55,694,957,9],[69,737,960,8],[155,875,973,5],[190,925,979,3],[196,937,975,2]],
      cap:31, bands:[180,194,280], outlets:[[-29,3,29],[29,3,29]], aft:932,
      cheekSlant:6, cheekSoft:.94
    },
    jh7: {
      palette:['#99a9b7','#73899c','#596e83','#d5e1de','#293544','#b5c4cd','#263440'],
      hull:[[0,1,1,-22],[30,15,16,-18],[89,30,31,-9],[154,38,39,-5],[208,39,44,0],[269,42,53,2],[320,45,58,6],[374,46,58,8],[441,48,54,6],[550,53,53,4],[691,61,53,4],[790,64,49,6],[880,65,43,6],[949,61,35,7],[976,59,31,8]],
      cheeks:[[317,51,1,21,39],[340,53,1,22,41],[387,55,0,24,42],[498,52,1,28,44],[647,47,3,31,43],[776,42,4,32,40],[891,35,6,32,34],[962,30,7,29,29]],
      pane:[[138,2,30,2],[177,18,33,17],[211,24,40,27],[243,25,45,27],[268,24,50,22],[284,24,52,26],[309,26,56,31],[333,25,59,28],[362,21,61,20],[394,10,61,6]],
      spine:[[348,16,55,22],[396,29,56,19],[475,27,54,13],[594,21,50,11],[772,15,48,6],[848,13,39,7]],
      wings:[[40,344,684,35,14],[81,385,687,32,13],[166,458,693,25,10],[290,559,703,14,6],[348,608,706,7,4],[350,614,702,7,2]],
      tail:[[29,770,965,6,8],[76,799,970,6,7],[176,894,989,1,4],[208,925,993,-1,2]],
      fin:[[30,639,941,11],[64,694,943,9],[75,737,944,9],[182,845,956,5],[216,872,951,4],[223,887,946,3]],
      cap:135, bands:[203,250,270,295,365], outlets:[[-33,6,31],[33,6,31]], aft:934,
      cheekSlant:14, cheekSoft:.56
    },
    jf17: {
      palette:['#b1bdc4','#81949e','#566d7b','#d2dede','#465762','#c4cdd1','#173a38'],
      hull:[[0,1,1,-15],[44,21,19,-12],[105,36,34,-7],[166,43,44,-2],[222,48,51,1],[295,51,55,1],[363,57,58,2],[457,66,60,1],[567,67,64,0],[694,65,62,3],[751,61,58,6],[825,54,54,5],[894,50,49,4],[920,46,45,4]],
      cheeks:[[287,61,-11,22,37],[325,63,-11,23,38],[383,64,-10,26,40],[459,60,-8,28,39],[565,55,-5,27,39],[655,48,-2,26,36],[724,42,0,24,34],[792,29,3,21,25]],
      pane:[[130,4,31,2],[166,18,38,19],[202,29,43,37],[250,32,46,42],[289,29,49,36],[330,24,54,23],[358,15,55,10],[370,8,55,4]],
      spine:[[299,22,51,22],[370,33,52,18],[465,28,54,15],[585,24,57,14],[700,19,55,11],[795,14,51,9],[834,14,44,5]],
      wings:[[32,172,715,14,16],[56,230,716,18,14],[76,304,714,18,12],[92,373,713,17,12],[124,410,710,16,11],[245,527,698,13,8],[342,613,690,11,5],[346,619,688,11,3]],
      tail:[[33,687,936,2,8],[73,732,944,1,7],[174,844,957,-3,5],[207,886,956,-5,3]],
      fin:[[37,556,898,12],[72,619,896,9],[97,681,900,8],[179,772,926,6],[212,804,932,5],[219,819,927,3]],
      cap:151,bands:[196,333],outlets:[[0,4,46]],aft:882,
      cheekSlant:14,cheekSoft:.70
    }
  };
  // Region painters. All lettering, roundels, stripes and wear are drawn here.
  function paint(id, far, makeCanvas) {
    const a=shapes[id], [base, second, dark, belly, nose, edge, ink]=a.palette;
    const q=id==='q5', j=id==='jh7', f=id==='jf17';
    const serial=catalog.find(s=>s.id===id).number;
    const maps={};
    let ctx, seed=15831;
    function rnd(){ seed=seed*16807%2147483647; return seed/2147483647; }
    function sheet(name,w,h,scale,draw){
      const cn=makeCanvas(); const s=far?.65:scale;
      cn.width=Math.round(w*s); cn.height=Math.round(h*s);
      ctx=cn.getContext('2d',{willReadFrequently:true}); ctx.scale(cn.width/w,cn.height/h);
      ctx.fillStyle=base; ctx.fillRect(0,0,w,h); ctx.save(); draw(); ctx.restore();
      if(!far){
        for(let i=0;i<w*h*.009;i++){
          ctx.fillStyle=rnd()<.5?'#20333319':'#ffffef35';
          ctx.fillRect(w*rnd(),h*rnd(),rnd()*1.4+.1,rnd()*.38+.25);
        }
      }
      maps[name]=cn;
    }
    function path(pts,close=false){
      ctx.beginPath();
      pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y)); if(close)ctx.closePath();
    }
    function fill(c,pts){path(pts,true);ctx.fillStyle=c;ctx.fill();}
    function rect(c,x,y,w,h){ctx.fillStyle=c;ctx.fillRect(x,y,w,h);}
    function circle(c,x,y,r){ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,pi*2);ctx.fill();}
    function line(c,w,pts){path(pts);ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke();}
    function seam(pts,rivets=false){
      if(far)return;
      line('#ffffef55',.66,pts.map(([x,y])=>[x+.7,y+.7]));
      line('#182d367e',.65,pts);
      if(rivets){ctx.setLineDash([.62,3.25]);line('#162b3780',.7,pts.map(([x,y])=>[x+2.2,y+2.2]));ctx.setLineDash([]);}
    }
    function plate(x,y,w,h){
      if(far)return;
      ctx.fillStyle=rnd()<.52?'#fffae91a':'#0a21351a';ctx.fillRect(x,y,w,h);
      seam([[x+3,y],[x+w,y],[x+w,y+h-3],[x+w-3,y+h],[x,y+h],[x,y+3],[x+3,y]]);
    }
    function star(c,x,y,r,turn=0){
      fill(c,Array.from({length:10},(_,n)=>[x+sin(n*pi/5+turn)*r*(n%2?.414:1),y-cos(n*pi/5+turn)*r*(n%2?.414:1)]));
    }
    function marking(x,y,r){
      if(f){circle('#f8f9e9',x,y,r);circle('#005c42',x,y,r*.68);return;}
      const gold='#ffca42',red='#c5392d';
      rect(gold,x-1.86*r,y-.28*r,3.72*r,.56*r);rect(red,x-1.8*r,y-.22*r,3.6*r,.44*r);
      star(gold,x,y,1.16*r);star(red,x,y,r);
      // Hand-painted 八一 mark
      line(gold,r*.093,[[x-.17*r,y-.13*r],[x-.25*r,y+.14*r]]);
      line(gold,r*.093,[[x-.08*r,y-.14*r],[x-.01*r,y+.14*r]]);
      line(gold,r*.10,[[x+.07*r,y],[x+.32*r,y]]);
    }
    let reverse=false;
    function numeral(x,y,height,color,outline){
      ctx.save();ctx.translate(x,y);ctx.scale(height/13,height/13);
      if(reverse){ctx.translate(27,0);ctx.scale(-1,1);}
      const glyphs={'0':'abcdef','1':'bc','2':'abged','3':'abgcd','4':'fgbc','7':'abc'};
      const bars={a:[[.7,.2],[6.3,.2]],b:[[6.7,.6],[6.7,6]],c:[[6.7,6.8],[6.7,12.4]],d:[[.7,12.8],[6.3,12.8]],e:[[.3,6.8],[.3,12.4]],f:[[.3,.6],[.3,6]],g:[[.7,6.4],[6.3,6.4]]};
      ctx.lineCap='square';
      for (const c of serial){for(const b of glyphs[c])line(outline,2.15,bars[b]);for(const b of glyphs[c])line(color,1.28,bars[b]);ctx.translate(10,0);}
      ctx.restore();
    }
    function camo(offset=0){
      if(q){
        for(let i=-1;i<7;i++){
          const t=i*192+offset+sin(i*2.3)*19;
          ctx.fillStyle=second;ctx.beginPath();ctx.moveTo(t-40,-3);
          ctx.bezierCurveTo(t-120+47*sin(i),80,t+58,92,t+21,159);
          ctx.bezierCurveTo(t-18,225,t+103,271,t+27,420);
          ctx.lineTo(t+183,420);ctx.bezierCurveTo(t+238,275,t+13,264,t+130,180);
          ctx.bezierCurveTo(t+205,104,t+66,54,t+102,-3);ctx.fill();
          ctx.fillStyle=dark;ctx.beginPath();ctx.moveTo(t+21,-3);
          ctx.bezierCurveTo(t-54+sin(i*3.8)*45,46,t+173+cos(i*4.8)*67,156,t+29,173);
          ctx.bezierCurveTo(t-40,200,t+7,248,t+39,291);
          ctx.bezierCurveTo(t+30,213,t+188,188,t+92,66);
          ctx.bezierCurveTo(t+63,24,t+77,16,t+86,-3);ctx.fill();
          if(i%2===0){ctx.fillStyle=base;ctx.beginPath();ctx.ellipse(t+69,152,49,16,.35,0,pi*2);ctx.fill();}
        }
      } else if(f){
        fill(second,[[113,-1],[217,35],[291,24],[362,85],[483,58],[681,263],[812,271],[723,102],[872,91],[986,-4]]);
        fill('#8398a2',[[318,-2],[459,65],[591,48],[846,213],[777,80],[879,35],[857,-1]]);
        fill('#667e8b',[[366,-1],[499,42],[584,24],[793,131],[743,63],[818,11],[792,-2]]);
      } else {
        fill('#8fa2b4',[[130,0],[286,74],[477,64],[677,208],[749,210],[600,35],[940,69],[934,0]]);
        fill('#a9b7c266',[[531,-5],[715,141],[847,134],[773,45],[940,4]]);
      }
    }
    function shading(x1,y1,x2,y2,stops,w,h){
      const g=ctx.createLinearGradient(x1,y1,x2,y2);
      stops.forEach(([p,c])=>g.addColorStop(p,c));rect(g,0,0,w,h);
    }
    function ribbon(side){
      const w=1000,h=210;
      camo(side?0:16);
      fill(belly,[[0,q?83:73],[125,102],[252,112],[377,118],[525,q?131:110],[687,122],[810,113],[1010,115],[1010,211],[0,211]]);
      if(!side){
        rect(nose,0,0,a.cap,210);
        rect(ink,a.cap,0,1.7,210); rect(edge,a.cap+2,0,.96,210);
        fill(q?'#243834':nose,[[a.cap,0],[a.cap,36],[170,39],[215,0]]);
        if(q){rect('#c87539',a.cap+7,0,3.8,210);}
      }
      shading(0,0,0,h,[[0,'#05101c16'],[.21,'#fbf9d907'],[.54,'#ffffff00'],[1,'#45566122']],w,h);
      if(!far){
        const breaks=[63,91,149,196,242,308,353,408,464,533,588,656,710,746,806,854,908,945];
        for(const [i,x] of breaks.entries()){
          const u=breaks[i+1]||970;
          rect(rnd()<.55?'#f9f4e40d':'#2737470c',x,0,u-x,210);
          seam([[x,0],[x,53],[x+6,61],[x+6,139],[x,142],[x,210]],i%3===0);
          if(i%3===1)plate(x+11,58,u-x-13,24);
          if(i%2===0)plate(x+9,128,u-x-18,24);
          if(i%3===0){circle('#29383e85',x+17,105,5);circle(edge,x+17,105,3.8);circle(dark,x+17,105,2.75);}
        }
        for(const y of [19,44,84,121,157,189])seam([[60,y],[209,y+3],[355,y],[930,y+1]],y===44);
        for(const t of [238,408,699,785,822]){
          rect('#192935af',t,90,16,7);rect('#f8d178',t+1,91,14,1.6);rect('#d9ebe6',t+1,94,9,1.1);
          for(let i=0;i<8;i++)rect('#25343ca3',t+2+i*2.8,107,1.15,5);
        }
      }
      if(side){
        // Keep the cheek clear of markings under the wing root.
        if(!far){
          for(let k=0;k<4;k++)plate(355+k*13,80,6,15);
          const start=j?45:f?79:98, g=ctx.createLinearGradient(0,start,0,start+50);
          g.addColorStop(0,'#03172958');g.addColorStop(1,'#25374700');rect(g,393,start,312,50);
        }
      } else {
        if(!j)numeral(q?159:197,q?72:113,21,q?'#fcf5d0':'#233944',q?'#731d17':'#b9cbd0');
        else numeral(217,79,24,'#b73529','#ececdb');
        rect('#232c30',a.aft,0,100,210);
      }
    }
    function bilateral(tag,w,h,s,draw){
      sheet(tag,w,h*2,s,()=>{
        for(const flip of [false,true]){
          ctx.save();ctx.translate(0,flip?h:0);ctx.beginPath();ctx.rect(0,0,w,h);ctx.clip();
          reverse=flip;seed=1481;draw();ctx.restore();
        }
        reverse=false;
      });
    }
    bilateral('body',1000,210,2.5,()=>ribbon(false));sheet('cheek',1000,210,2,()=>ribbon(true));
    for(const lower of [false,true]) sheet(lower?'lower':'upper',1000,380,2.5,()=>{
      ctx.translate(0,380);ctx.scale(1,-1);
      if(lower)rect(belly,0,0,1000,380);else camo(39);
      const end=a.wings.at(-1)[0];
      rect(q?'#b23d29':f?'#074739':'#677b8b',0,end-9,1000,26);
      rect(q?'#edd197':'#f0f1de',0,end-12,1000,2.2);
      for(const outline of [a.wings,a.tail]){
        const leading=outline.map(([x,t])=>[t+7,x]);
        const trailing=outline.map(([x,t,b])=>[b-4,x]);
        if(!far){
          line('#d7e0dc85',6,leading);seam(leading,true);seam(trailing);
          for(const c of [.2,.54,.73]){
            const pts=outline.map(([x,t,b])=>[mix(t,b,c),x]);
            if(c===.73)line('#132e354f',2.2,pts);
            seam(pts,true);
          }
          for(let x=86;x<outline.at(-1)[0];x+=38)seam([[300,x],[690,x],[720,x+2],[999,x+2]],x===162);
          for(const x of [95,126,168,217]){plate(611,x,28,20);circle('#3343427d',675,x,4.4);circle('#d9dec599',675,x,3.4);}
        }
        if(outline===a.wings){
          const tip=end-26;
          line('#ffffff55',1.25,[[566,tip],[746,tip]]);
          shading(0,41,0,113,[[0,'#0c172c60'],[1,'#162b4100']],1000,380);
        }
      }
      ctx.save();ctx.translate(q?613:j?603:614,q?185:214);ctx.rotate(-pi*.50);
      marking(0,0,f?31:23);ctx.restore();
    });
    bilateral('fin',500,250,2.5,()=>{
      ctx.translate(-500,250);ctx.scale(1,-1);
      rect(f?'#075742':base,500,0,500,250);
      if(q)camo(-7);
      if(f){
        fill('#03483a',[[588,80],[823,186],[966,218],[959,20],[564,10]]);
        fill('#f0f2df',[[641,74],[702,85],[929,89],[917,100],[702,95],[632,79]]);
        circle('#f6f5dd',840,149,41);circle('#075742',852,159,36);
        star('#f6f5dd',862,165,15,pi+.26);
        ctx.save();ctx.translate(744,121);ctx.scale(1,-1);numeral(0,0,13,'#f3f0da','#154435');ctx.restore();
      }else{
        const tip=a.fin.at(-1)[0];
        rect(j?'#34485c':'#b63024',637,tip-16,360,18);
        rect('#f5e9cb',633,tip-20,366,3);
        if(j)rect('#be392e',638,tip-27,360,5);
        ctx.save();ctx.translate(j?852:884,j?118:114);ctx.scale(reverse?-1:1,-1);
        marking(0,0,j?26:20);ctx.restore();
        ctx.save();ctx.translate(q?834:818,q?83:84);ctx.scale(1,-1);
        numeral(0,0,20,j?'#bb2c23':'#f5e9c5',j?'#edeee9':'#39463c');ctx.restore();
      }
      if(!far){
        const lineAt=a.fin.map(([y,a,b])=>[mix(a,b,.78),y]);
        line('#11202880',1.8,lineAt);seam(lineAt,true);
        for (const y of [54,98,141,176,195])seam([[600,y],[980,y]]);
        seam(a.fin.map(([y,x])=>[x+9,y]),true);
      }
    });
    return maps;
  }

  // Subdivide drawn paths without reproducing a real profile.
  function curve(rows,steps){
    if(steps===1)return rows;
    const out=[];
    for(let i=0;i<rows.length-1;i++){
      const a=rows[Math.max(0,i-1)], b=rows[i], c=rows[i+1], d=rows[Math.min(i+2,rows.length-1)];
      for(let k=0;k<steps;k++){
        const u=k/steps, w=u*u*(3-2*u);
        out.push(b.map((v,j)=>{
          if(j===0)return mix(v,c[j],u);
          const p=(c[j]-a[j])/(c[0]-a[0]), q=(d[j]-b[j])/(d[0]-b[0]);
          return mix(v,c[j],w)+(c[0]-b[0])*u*(1-u)*(p*(1-u)-q*u);
        }));
      }
    }
    return out.concat([rows.at(-1)]);
  }
  function along(path,t){
    let n=1;
    while(n<path.length-1 && path[n][0]<t)n++;
    return lerp(path[n-1],path[n],clamp((t-path[n-1][0])/(path[n][0]-path[n-1][0])));
  }
  function build(id, lod='near', makeCanvas=()=>document.createElement('canvas')){
    const a=shapes[id]; if(!catalog.some(m=>m.id===id)||!['near','far'].includes(lod))throw Error('Unknown F2 artwork/LOD');
    const far=lod==='far', q=id==='q5', j=id==='jh7', f=id==='jf17';
    const maps=paint(id,far,makeCanvas);
    const colors={body:0xffffff,cheek:0xffffff,fin:0xffffff,upper:0xffffff,lower:0xffffff,
      glass:0x173e50,band:0x233039,rim:0xafbcb7,dull:0x52616b,metal:0x778188,
      inner:0x18272e,hole:0x0f191f,green:0x40cfa0,red:0xee412c,ivory:0xf8ebcc};
    const parts=new Map();
    function grid(k,n,m,orient,fn){
      let g=parts.get(k);
      if(!g){
        g={material:k,color:colors[k],image:maps[k],position:[],normal:[],uv:[],index:[]};parts.set(k,g);
      }
      const start=g.position.length/3, row=m+1, all=[];
      for(let i=0;i<=n;i++)for(let h=0;h<=m;h++){
        const p=fn(i,h,h/m,i/n);
        all.push(p);g.position.push(p[0]*.01,p[1]*.01,p[2]*.01);
        g.uv.push(p[3]||0,p[4]||0);
      }
      for(let i=0;i<=n;i++)for(let h=0;h<=m;h++){
        const b=i*row+h;
        const u=all[b+(i<n?row:0)],v=all[b-(i?row:0)],w=all[b+(h<m?1:0)],t=all[b-(h?1:0)];
        const x=u[0]-v[0], y=u[1]-v[1], z=u[2]-v[2], X=w[0]-t[0],Y=w[1]-t[1],Z=w[2]-t[2];
        const nx=y*Z-z*Y, ny=z*X-x*Z,nz=x*Y-y*X;
        const inv=orient/(Math.hypot(nx,ny,nz)||1);
        g.normal.push(nx*inv,ny*inv,nz*inv);
        if(i<n&&h<m){
          const b0=start+b,d=b0+row;
          if(orient>0)g.index.push(b0,d,d+1,b0,d+1,b0+1);
          else g.index.push(b0,d+1,d,b0,b0+1,d+1);
        }
      }
    }
    const loose=far?1:3, around=far?7:24;
    const body=curve(a.hull,loose), cheek=curve(a.cheeks,loose);
    const cabin=curve(a.pane,loose), spine=curve(a.spine,loose);
    function simple(path){return far?path.filter((_,i)=>!i||i===path.length-1||i%2):path;}
    // Complete sides, including the painted lower return.
    for(const side of [-1,1]){
      const hull=simple(body);
      grid('body',hull.length-1,around,-side,(i,h,v)=>{
        const [t,w,r,y]=hull[i];
        const p=mix(1,j?.78:.94,clamp((t-230)/140));
        return [side*w*pow(sin(pi*v),p),y+r*pow(cos(pi*v),p),500-t,t/1000,(v+(side<0?1:0))*.5];
      });
      function lip([t,x,y,w,r],angle,scale=1,shift=0){
        const h=pow(cos(angle),a.cheekSoft),b=pow(sin(angle),a.cheekSoft);
        const sweep=a.cheekSlant*clamp(1-(t-cheek[0][0])/112);
        const u=t-h*sweep+shift;
        return [side*(x+w*b*scale),y+r*h*scale,500-u,u/1000,Math.acos(clamp((h+1)*.5)*2-1)/pi];
      }
      const cheekPath=simple(cheek);
      grid('cheek',cheekPath.length-1,around*2,-side,(i,h,v)=>lip(cheekPath[i],2*pi*v));
      grid('rim',1,around*2,side,(i,h,v)=>lip(cheek[0],2*pi*v,i?.872:1,i?-1.9:0));
      grid('inner',1,around*2,side,(i,h,v)=>lip(cheek[0],2*pi*v,i?.739:.872,i?3:-1.9));
      grid('hole',1,around*2,side,(i,h,v)=>lip(cheek[0],2*pi*v,i?.001:.739,i?3.2:3));
      function hood([t,w,y,r],v,e=0){
        const arc=pi*v*.61;
        return [side*(w+e)*sin(arc),y+(r+e)*cos(arc),500-t,t/1000,.01+v*.088];
      }
      for(const [k,p] of [['body',spine],['glass',cabin]]){
        const path=simple(p);
        grid(k,path.length-1,far?4:12,-side,(i,h,v)=>hood(path[i],v));
      }
      for(const u of far?[]:a.bands){
        const width=(j&&u===270)?7:1.55;
        grid('band',1,14,-side,(i,h,v)=>hood(along(cabin,u+(i*2-1)*width),v,.85));
        grid('rim',1,14,-side,(i,h,v)=>hood(along(cabin,u+(i*2-1)*.42-width+.5),v,1.13));
      }
      if(!far){
        grid('band',cabin.length-1,1,-side,(i,h,v)=>hood(cabin[i],.76+v*.22,1.3));
        grid('rim',cabin.length-1,1,-side,(i,h,v)=>hood(cabin[i],.769+v*.028,1.5));
      }
      for(const path of [a.wings,a.tail]){
        const outline=curve(path,far?1:2);
        function point([x,t,b,y,r],v,sign){
          const u=mix(t,b,v), lift=.11+.89*Math.pow(Math.max(sin(pi*v),0),.50)*(1.21-.55*v);
          return [side*x,y+sign*r*lift,500-u,u/1000,1-x/380];
        }
        for(const sign of [-1,1]){
          grid(sign===1?'upper':'lower',outline.length-1,far?4:17,sign*side,
            (i,h,v)=>point(outline[i],.5-.5*cos(pi*v),sign));
        }
        for(const end of [0,1])grid('dull',outline.length-1,1,(end===0?1:-1)*side,
          (i,h,v)=>point(outline[i],end,2*v-1));
        grid('dull',1,far?4:17,-side,(i,h,v)=>point(outline.at(-1),.5-.5*cos(pi*v),2*i-1));
        if(!far && path===a.wings){
          const [x,t,b,y]=outline.at(-1);
          dot(side>0?'green':'red',side*x,y,500-mix(t,b,.23),1.7,2.25,5.4);
        }
      }
    }
    const fin=curve(a.fin,far?1:2);
    function crest([y,t,b,w],v,sign){
      const u=mix(t,b,v);
      return [sign*w*(.12+.9*Math.pow(Math.max(sin(pi*v),0),.53)),y,500-u,(u-500)/500,(1-y/250+(sign<0?1:0))*.5];
    }
    for(const side of [-1,1])grid('fin',fin.length-1,far?4:14,-side,(i,h,v)=>crest(fin[i],.5-.5*cos(pi*v),side));
    for(const end of [0,1])grid('dull',fin.length-1,1,end===0?-1:1,(i,h,v)=>crest(fin[i],end,2*v-1));
    grid('dull',1,far?4:14,-1,(i,h,v)=>crest(fin.at(-1),.5-.5*cos(pi*v),2*i-1));
    function dot(k,x,y,z,w,r,l){
      grid(k,6,9,1,(i,h,v,t)=>[x+w*sin(2*pi*v)*sin(pi*(.001+t*.998)),y+r*cos(2*pi*v)*sin(pi*(.001+t*.998)),z+l*cos(pi*(.001+t*.998))]);
    }
    // Graphic end caps painted in concentric shades. No interior parts.
    const [t,w,h,y]=a.hull.at(-1);
    grid('inner',1,around*2,-1,(i,b,v)=>[sin(v*pi*2)*w*(i?.001:1),y+cos(v*pi*2)*h*(i?.001:1),500-t]);
    for(const [x,y,r] of a.outlets){
      const rings=far?[[a.aft,.98,'dull'],[998,.9,'rim'],[999,.8,'hole'],[999,.001,null]]:
        [[a.aft,.98,'band'],[a.aft+6,1.04,'dull'],[a.aft+10,1.04,'rim'],[a.aft+12,1.04,'metal'],[mix(a.aft+12,976,.39),1.03,'dull'],[mix(a.aft+12,976,.45),1.03,'metal'],[mix(a.aft+12,976,.84),1.02,'dull'],[976,1.02,'band'],[979,1,'dull'],[995,.91,'rim'],[999,.89,'dull'],[999,.78,'inner'],[998,.72,'hole'],[998,.001,null]];
      rings.slice(0,-1).forEach(([t,s,k],i)=>{
        const [t2,s2]=rings[i+1];
        grid(k,1,far?12:48,-1,(i,h,v,u)=>[x+r*mix(s,s2,u)*sin(2*pi*v),y+r*mix(s,s2,u)*cos(2*pi*v),500-mix(t,t2,u)]);
      });
    }
    dot('band',0,a.hull[0][3],499.65,1.1,1.1,1.65);
    return {id,lod,parts:[...parts.values()].map(p=>({
      ...p,position:new Float32Array(p.position),normal:new Float32Array(p.normal),
      uv:new Float32Array(p.uv),index:new Uint16Array(p.index)
    }))};
  }
  function dispose(root){
    root?.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.map?.dispose();o.material.dispose();}});
    root?.removeFromParent();
  }
  // External THREE instance supplied by the caller. No dependency on a game entry.
  function makeThree(THREE,id,lod='near',makeCanvas){
    const data=build(id,lod,makeCanvas), group=new THREE.Group();
    group.name='f2-art-'+id+'-'+lod;
    for(const p of data.parts){
      const g=new THREE.BufferGeometry();
      for(const [name,dim] of [['position',3],['normal',3],['uv',2]])g.setAttribute(name,new THREE.BufferAttribute(p[name],dim));
      g.setIndex(new THREE.BufferAttribute(p.index,1));g.computeBoundingSphere();
      const map=p.image?new THREE.CanvasTexture(p.image):null;
      if(map){map.flipY=false;map.colorSpace=THREE.SRGBColorSpace;}
      const glass=p.material==='glass';
      const m=new THREE.MeshStandardMaterial({map,color:p.color,roughness:glass?.16:p.image?.63:.39,
        metalness:glass?.34:p.image?.12:.42,side:THREE.DoubleSide});
      const o=new THREE.Mesh(g,m);o.name=p.material;group.add(o);
    }
    return group;
  }
  Object.defineProperty(globalThis,key,{value:Object.freeze({catalog:Object.freeze(catalog),build,makeThree,dispose})});
})();

