/* F9 • Original display miniatures. All coordinates are invented drawing units.
   The returned triangles use +Y up and +Z toward the painted nose. */
(function (host) {
  'use strict';
  const catalog = Object.freeze([
    { id:'f16xl', name:'F-16XL', title:'折线三角翼', about:'宽阔的翼面沿机身延伸，外缘在翼梢前折转。', accent:'#ff8057' },
    { id:'yf17', name:'YF-17', title:'双垂尾与长边条', about:'细长的肩线过渡到主翼，两片外倾的垂尾夹住后背。', accent:'#f6bf5c' },
    { id:'x29', name:'X-29', title:'前掠翼', about:'向前伸展的翼梢与小前翼之间，留出一对深凹的空隙。', accent:'#fa655e' },
    { id:'x31', name:'X-31', title:'短前翼与切尖翼', about:'短前翼、高尾和宽肩相互呼应，机腹下有一道深色弧线。', accent:'#51d7da' }
  ].map(Object.freeze));
  const mix=(a,b,t)=>a+(b-a)*t;
  const blend=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
  const unit=a=>{const d=Math.hypot(...a)||1;return a.map(v=>v/d)};
  const seq=n=>Array.from({length:n+1},(_,i)=>i/n);
  const rgb=h=>[h>>16,(h>>8)&255,h&255].map(b=>b/255);
  const tint=(color,f)=>rgb(color).map(v=>Math.min(1,v*f));
  const glint=0xdce9ed, ink=0x162638, metal=0x637485, deep=0x0e1825, shadow=0x394d5b;
  const paint={
    f16xl:[0x5e7891,0x223954,0xf46737,0xf0e8d4,0x243e60,0x385569],
    yf17:[0x859897,0x274044,0xffb22e,0xf5ebcf,0x234646,0x1e3640],
    x29:[0xf3f0df,0x173a78,0xe53a36,0xfcf6ed,0xd6e0e1,0x2b3c4c],
    x31:[0xd8e4ee,0x203960,0x07abb8,0xfafffb,0xe6ebee,0x354a61]
  };
  const digits = {1:'bc',2:'abged',3:'abcgd',6:'afgedc',7:'abc',9:'abcdfg'};
  const segments={a:[0,0,1,0],b:[1,0,1,1],c:[1,1,1,2],d:[0,2,1,2],e:[0,1,0,2],f:[0,0,0,1],g:[0,1,1,1]};
  function build(id,level='near'){
    const entry=catalog.find(d=>d.id===id);
    if(!entry||!['near','far'].includes(level)) throw new RangeError('F9 requires a catalog id and near or far');
    const far=level==='far', xl=id==='f16xl', cobra=id==='yf17', arrow=id==='x29';
    const [base,navy,flash,white,tail,nose]=paint[id];
    const arrays={position:[],normal:[],color:[],surface:[],index:[]};
    // Each surface has its own edge normals. Markings follow the same curved
    // evaluator as the underlying skin, so switching the camera keeps parallax.
    function grid(fn,us,vs,color,hint,finish=0,smoothWrap=false){
      const start=arrays.position.length/3, w=vs.length, h=us.length;
      const pos=us.map(u=>vs.map(v=>fn(u,v)));
      let flip;
      for(let i=0;i<h;i++) for(let j=0;j<w;j++){
        const p=pos[i][j], u=us[i],v=vs[j];
        const a=sub(pos[Math.min(i+1,h-1)][j],pos[Math.max(i-1,0)][j]);
        const b=sub(pos[i][j===w-1&&smoothWrap?1:Math.min(j+1,w-1)],pos[i][j===0&&smoothWrap?w-2:Math.max(j-1,0)]);
        let n=unit(cross(a,b));
        if(flip===undefined && Math.hypot(...n)>.1)
          flip=dot(n,typeof hint==='function'?hint(u,v):hint)<0;
        if(flip) n=n.map(x=>-x);
        arrays.position.push(p[0],p[1],-p[2]);
        arrays.normal.push(n[0],n[1],-n[2]);
        arrays.color.push(...(typeof color==='function'?color(u,v,p):rgb(color)));
        arrays.surface.push(finish);
      }
      for(let i=0;i<h-1;i++) for(let j=0;j<w-1;j++){
        const a=start+i*w+j,b=a+w,c=b+1,d=a+1;
        if(flip)arrays.index.push(a,b,c,a,c,d);
        else arrays.index.push(a,c,b,a,d,c);
      }
    }
    // Soft oval and chamfered volumes, with capped ends. Profile points are
    // deliberately sparse and stylized. Stations are [depth, width, height, lift].
    function hull(rows,coat,opts={}){
      const {x=0,expo=1,sides=far?8:28,finish=0,caps=true}=opts;
      function section(t){
        const i=Math.min(rows.length-2,Math.floor(t));
        return blend(rows[i],rows[i+1],t-i);
      }
      const arc=v=>[Math.sin(v*Math.PI*2),Math.cos(v*Math.PI*2)];
      const pow=v=>Math.sign(v)*Math.abs(v)**expo;
      const point=(t,v,offset=0)=>{
        const [z,w,h,y]=section(t),[sn,cs]=arc(v);
        return [x+pow(sn)*(w+offset),y+pow(cs)*(h+offset),z];
      };
      const stops=rows.map((_,i)=>i), ring=seq(sides);
      const outward=(_,v)=>[...arc(v),0];
      const colorAt=typeof coat==='function'?coat:(t,v)=>tint(coat, .93+.07*Math.cos(v*2*Math.PI));
      grid(point,stops,ring,colorAt,outward,finish,true);
      if(caps)for(const t of [0,rows.length-1]){
        const [z,w,h,y]=rows[t],origin=[x,y,z],n=t===0?-1:1;
        cap(ring.map(v=>point(t,v)),origin,[0,0,n],opts[t===0?'front':'back']??(typeof coat==='number'?coat:base),finish);
      }
      return {point,ring,outward,stops};
    }
    function cap(loop,center,n,color,finish){
      const k=arrays.position.length/3;
      for(const p of [center,...loop]){
        arrays.position.push(p[0],p[1],-p[2]);
        arrays.normal.push(n[0],n[1],-n[2]);
        arrays.color.push(...rgb(color)); arrays.surface.push(finish);
      }
      const rev=dot(cross(sub(loop[0],center),sub(loop[1],center)),n)>0;
      for(let j=1;j<loop.length;j++)
        arrays.index.push(k,k+j+(rev?1:0),k+j+(rev?0:1));
    }
    const shell=(rows,coat,extra)=>hull(rows,coat,{sides:far?7:16,...extra});
    function trim(vol,t,width,color,finish=0,pad=.005){
      if(!far) grid((a,b)=>vol.point(a,b,pad),[t,t+width],vol.ring,color,vol.outward,finish,true);
    }
    function stripe(vol,from,to,b,c,color,pad=.006){
      const stops=[from,...vol.stops.filter(i=>i>from&&i<to),to];
      for(const s of [-1,1]){
        const left=s>0?b:1-c,right=s>0?c:1-b;
        const vs=[left,...vol.ring.filter(v=>v>left&&v<right),right];
        grid((a,v)=>vol.point(a,v,pad),stops,vs,color,vol.outward);
      }
    }
    // The broad panels are ruled strips. The end plates and the two edges
    // keep their thickness even at grazing angles and in the distant mesh.
    function foil(rows,side,style='wing',cant=0,root=0,bodyColor=base){
      const vertical=style==='fin',main=style==='wing',tiny=style==='fillet';
      const us=rows.map((_,i)=>i),end=us.length-1;
      const chord=far?[0,.36,1]:[0,.055,.25,.55,.89,1];
      const thickness=far?[.25,1,.18]:[.18,.65,1,.88,.43,.14];
      function profile(v){
        const i=chord.findIndex(c=>c>=v);
        if(i<1) return thickness[i===0?0:thickness.length-1];
        return mix(thickness[i-1],thickness[i],(v-chord[i-1])/(chord[i]-chord[i-1]));
      }
      function point(u,v,face=1,pad=0){
        const i=Math.min(end-1,Math.floor(u));
        const [span,leading,trailing,raise,height]=blend(rows[i],rows[i+1],u-i);
        const offset=(profile(v)*height+pad)*face;
        const z=mix(leading,trailing,v);
        if(vertical)return [side*(root+span*cant)+offset,span+raise,z];
        return [span*side,raise+offset,z];
      }
      for(const face of [-1,1]){
        const n=vertical?[face,-cant*side*face,0]:[0,face,0];
        const top=(u,v)=>point(u,v,face);
        grid(top,us,chord,(u,v)=>tint(bodyColor,(u===0?.78:1)*(v<.03?.90:v>.97?.93:1)),n);
        if(tiny)continue;
        const underside=!vertical&&face<0;
        function mark(a,b,c,d,color,lift=.009){
          const uu=[a,...us.filter(u=>u>a&&u<b),b],vv=[c,...chord.filter(v=>v>c&&v<d),d];
          grid((i,j)=>point(i,j,face,lift),uu,vv,color,n);
        }
        if(underside){
          mark(end-(main?(xl?.57:cobra?.50:arrow?.30:.57):.2),end,.001,.999,flash);
          if(main&&!far){
            mark(.19,end-.04,.76,.772,shadow,.012);
            mark(.41,end-.74,.14,.151,metal);
            mark(end-.87,end-.77,.20,.71,navy);
          }
          continue;
        }
        if(vertical){
          mark(end-.58,end,.005,.995,navy);
          mark(end-.66,end-.55,.003,.997,flash,.014);
          if(!far){
            mark(end-.74,end-.70,.02,.98,white,.013);
            mark(.09,end-.80,.765,.777,shadow);
            mark(.10,.15,.04,.92,shadow);
            const code=entry.name.match(/[0-9]+/)[0];
            // Seven-stroke exhibition numerals painted on both sides, aligned
            // to the edges of the fin and kept legible from either side.
            for(let k=0;k<2;k++)for(const c of digits[code[k]]){
              const [x,y,a,b]=segments[c];
              const col=face>0?k:1-k;
              const left=.203+col*.282;
              const lo=face>0?x:1-a,hi=face>0?a:1-x;
              mark(1.45-.29*b-.044,1.45-.29*y+.044,left+.14*lo-.021,left+.14*hi+.021,xl||cobra?white:navy,.016);
            }
          }
        } else if(main){
          const cut=xl?.57:cobra?.50:arrow?.30:.57;
          mark(end-cut,end,.001,.999,flash);
          if(!far){
            mark(end-cut-.10,end-cut-.027,.001,.999,white,.013);
            mark(.24,end-cut-.13,.045,.059,shadow);
            mark(.15,end-.04,.761,.773,shadow,.015);
            mark(.45,end-.07,.789,.795,glint,.014);
            for(let j=1;j<end;j++)mark(j-.009,j+.009,.065,.742,shadow);
            mark(.54,.56,.13,.55,metal);
            // Concentric exhibition emblem, painted in the tangent plane.
            // Invert the local strip interpolation to keep the roundel circular.
            const center=xl?1.47:cobra?1.40:arrow?1.42:1.56;
            const i=Math.floor(center),a=rows[i],b=rows[i+1];
            const cx=mix(a[0],b[0],center-i),cz=point(center,.37)[2];
            const radius=xl?.278:cobra?.211:arrow?.178:.169;
            function ring(lower,upper,color,offset){
              grid((r,t)=>{
                const x=cx+r*radius*Math.sin(t*Math.PI*2);
                const z=cz+r*radius*Math.cos(t*Math.PI*2);
                const f=(x-a[0])/(b[0]-a[0]);
                const l=mix(a[1],b[1],f),h=mix(a[2],b[2],f);
                return point(i+f,(z-l)/(h-l),face,offset);
              },[lower,upper],seq(20),color,n,0,true);
            }
            ring(.69,1,navy,.016);ring(.42,.70,white,.018);
            ring(.035,.43,flash,.020);
            for(const tick of [1.28,1.64]){
              mark(tick,tick+.008,.56,.66,metal);
            }
            if(xl){
              mark(1.28,1.64,.55,.557,shadow);
              mark(1.28,1.64,.66,.667,shadow);
              mark(2.14,2.82,.586,.595,metal);
              mark(2.14,2.82,.336,.342,metal);
              mark(2.14,2.15,.342,.586,metal);
              mark(2.81,2.82,.342,.586,metal);
            }
          }
          if(xl) {
            mark(.33,end-cut-.14,.063,.168,navy,.012);
            mark(.35,end-cut-.14,.171,.21,white,.013);
          } else if(arrow) {
            mark(.38,end-cut-.11,.61,.70,navy);
            mark(.38,end-cut-.11,.56,.605,flash,.012);
          } else if(cobra) {
            mark(.4,end-cut-.13,.07,.14,navy);
            mark(.4,end-cut-.13,.14,.176,flash,.012);
          } else {
            mark(.32,end-cut-.12,.49,.68,navy);
            mark(.32,end-cut-.12,.68,.74,flash,.012);
          }
        } else {
          mark(end-.20,end,.01,.99,flash);
          if(!far)mark(.16,end-.05,.77,.785,metal,.015);
        }
      }
      for(const edge of [0,1]){
        grid((u,f)=>point(u,edge,f),us,[-1,1],edge===0?bodyColor:metal,[0,0,edge===0?-1:1]);
        const i=edge*end;
        grid((v,f)=>point(i,v,f),chord,[-1,1],edge&&!tiny?flash:bodyColor,
          vertical?[0,edge?1:-1,0]:[side*(edge?1:-1),0,0]);
      }
    }
    function pair(rows,style='wing',color=base){
      for(const side of [-1,1])foil(rows,side,style,0,0,color);
    }
    // Four individual fuselage drawings, not scaled variants of a shared mesh.
    const profiles={
      f16xl:[[-5,.029,.034,-.17],[-4.57,.17,.16,-.135],[-3.9,.32,.30,-.08],[-3.36,.402,.384,-.02],[-2.54,.489,.441,.024],[-1.89,.516,.48,.05],[-.81,.627,.562,.05],[.23,.656,.59,.02],[1.4,.62,.596,0],[2.62,.59,.54,-.033],[3.88,.51,.484,-.014],[4.36,.457,.431,.018]],
      yf17:[[-5,.026,.03,-.206],[-4.52,.165,.14,-.156],[-3.7,.32,.278,-.09],[-3.19,.38,.352,-.035],[-2.38,.449,.410,.03],[-1.66,.50,.474,.033],[-.67,.65,.458,.015],[.08,.773,.438,-.013],[1.31,.797,.407,-.038],[2.38,.697,.356,-.052],[3.5,.458,.299,-.063],[4.18,.157,.148,.01]],
      x29:[[-5,.025,.025,-.15],[-4.26,.163,.15,-.113],[-3.56,.306,.267,-.081],[-3.01,.35,.344,-.013],[-2.29,.415,.401,.029],[-1.45,.449,.434,.031],[-.81,.529,.454,.03],[.23,.549,.478,.036],[1.36,.592,.556,.028],[2.49,.58,.55,.01],[3.64,.488,.486,.006],[4.34,.402,.389,0]],
      x31:[[-5,.058,.063,-.228],[-4.49,.229,.198,-.152],[-3.86,.334,.317,-.09],[-3.25,.382,.396,-.038],[-2.53,.471,.469,.021],[-1.73,.517,.526,.024],[-.8,.62,.609,.011],[.09,.746,.638,-.013],[1.18,.753,.657,-.03],[2.47,.645,.600,-.012],[3.81,.533,.519,.013],[4.31,.446,.430,.019]]
    };
    const rows=profiles[id];
    const skin={expo:cobra?.86:1,front:nose,back:metal};
    const body=hull(rows,base,skin);
    const mask=rows.slice(0,3).map(([z,w,h,y],i)=>[z-(i===0?.004:0),w+.003,h+.003,y]);
    hull(mask,nose,{...skin,back:nose});
    trim(body,1.99,.053,ink);
    if(!far){
      for(const i of [3.65,5.8,7.13,8.08,9.54,10.3])trim(body,i,.014,metal);
      for(const t of [3.18,3.43,4.66])trim(body,t,.012,shadow);
      stripe(body,2.09,5.44,.207,.238,navy);
      stripe(body,2.24,5.14,.243,.256,flash);
      stripe(body,3,4.6,.285,.303,white);
      for(let i=0;i<5;i++) stripe(body,4.69+.084*i,4.735+.084*i,.148,.181,ink);
      for(let i=0;i<4;i++) stripe(body,8.06+i*.093,8.10+i*.093,.075,.104,shadow);
    }
    if(arrow||id==='x31'){
      stripe(body,5.11,10.03,.11,.146,navy);
      stripe(body,5.11,9.99,.148,.163,flash);
    }
    // Dark recessed-looking *solid* front caps and metallic rear medallions.
    function cheek(x,z,w,h,y,flat){
      const s=flat?.65:.86;
      const p=shell([[z,w*.88,h*.847,y],[z+.06,w,h,y+.01],[z+.33,w*1.05,h*1.07,y+.04],
        [z+1.09,w*1.11,h*1.11,y+.091],[z+2.25,w*.85,h*.96,y+.19],[z+3.05,w*.34,h*.41,y+.25]],
        base,{x,expo:s,front:ink,sides:far?8:24});
      if(!far){
        trim(p,.78,.28,metal);
        trim(p,2.4,.038,shadow);
        shell([[z-.011,w*.723,h*.70,y],[z+.026,w*.73,h*.71,y]],deep,{x,expo:s,sides:24,front:deep});
      }
    }
    function medallion(x,w,y,start){
      const rear=hull([[start,w*1.09,w*1.067,y],[4.41,w*1.062,w*1.042,y],[4.55,w,w,y],[4.84,w*.91,w*.91,y],[4.96,w*.87,w*.87,y]],metal,
        {x,sides:far?8:28,back:deep,finish:2});
      if(far)return;
      trim(rear,.84,.22,ink,2);trim(rear,1.76,.15,glint,2);trim(rear,3.6,.39,ink,2);
      for(let i=0;i<12;i++)grid((u,v)=>rear.point(u,v,.005),[2.05,3,3.55],[i/12,(i+.18)/12],shadow,rear.outward,2);
      hull([[4.962,w*.82,w*.82,y],[4.972,w*.78,w*.78,y]],metal,{x,back:shadow,finish:2,sides:24});
      hull([[4.973,w*.65,w*.65,y],[4.985,w*.625,w*.625,y]],ink,{x,back:deep,sides:24});
    }
    if(xl){
      pair([[.164,-2.20,4.32,0,.132],[.84,-1.53,4.205,.01,.123],[2.39,.77,3.49,.012,.082],[3.76,1.49,3.28,.012,.047],[4.19,1.8,3.01,.043,.032]]);
      foil([[.04,1.05,4.48,.25,.112],[.52,1.98,4.49,.25,.091],[1.3,2.86,4.39,.25,.064],[1.91,3.52,4.36,.25,.027]],1,'fin',0,0,tail);
      cheek(0,-1.68,.501,.312,-.51,false);medallion(0,.446,.02,4.21);
      shell([[-1.02,.26,.14,.417],[.74,.33,.155,.478],[2.32,.283,.136,.47],[3.98,.116,.081,.43]],base);
    }else if(cobra){
      pair([[.21,-2.03,2.16,.049,.113],[.65,-1.76,2.18,.076,.105],[1.14,-.36,2.02,.066,.07],[1.69,.41,1.75,.081,.035]],'fillet');
      pair([[.46,-.376,2.59,.055,.132],[1.37,.151,2.5,.074,.107],[2.62,1.016,2.55,.069,.071],[3.86,1.75,2.64,.02,.044]]);
      pair([[.387,2.73,4.47,0,.09],[1.17,3.025,4.61,.01,.088],[2.23,3.887,4.71,-.063,.033]],'stab');
      for(const sign of [-1,1]){
        foil([[.12,1.43,4.19,.09,.096],[.484,1.836,4.124,.09,.085],[1.37,2.85,4.11,.09,.041],[1.86,3.21,3.984,.09,.026]],sign,'fin',.35,.689,tail);
        const x=sign*.487;
        shell([[-.49,.353,.303,-.121],[.47,.446,.422,-.09],[1.36,.479,.467,-.06],[2.67,.421,.401,-.061],[4.31,.354,.341,-.029]],base,{x,expo:.86,sides:far?8:24});
        cheek(.635*sign,-.934,.304,.29,-.207,true);
        medallion(x,.349,-.029,4.17);
      }
    }else if(arrow){
      pair([[.32,1.51,3.21,.032,.109],[.93,1.176,2.78,.05,.103],[2.40,.53,1.689,.102,.074],[3.55,-.141,.686,.149,.036]]);
      pair([[.225,-1.82,-.541,.16,.087],[.83,-1.46,-.44,.18,.059],[1.79,-.83,-.294,.194,.032]],'canard');
      pair([[.31,1.96,4.27,.018,.066],[.781,2.42,4.127,.042,.047],[.983,2.71,3.83,.043,.022]],'fillet');
      foil([[0,1.03,4.28,.20,.105],[.58,2.02,4.29,.20,.086],[1.39,2.78,4.195,.20,.064],[1.91,3.318,4.094,.20,.027]],1,'fin',0,0,tail);
      for(const sign of [-1,1])cheek(sign*.482,-1.126,.242,.292,-.095,true);
      medallion(0,.395,.008,4.256);
      shell([[-1.25,.197,.09,.39],[.54,.265,.151,.415],[2.18,.2,.128,.53],[3.44,.145,.111,.43]],base);
    }else{
      pair([[.271,-1.14,3.78,.011,.13],[.98,-.15,3.56,.023,.113],[1.71,.82,3.44,.027,.091],[3.33,1.94,3.16,.04,.041]]);
      pair([[.21,-2,-.604,.135,.097],[.769,-1.56,-.651,.16,.055],[1.54,-.976,-.611,.203,.031]],'canard');
      foil([[.05,.86,4.33,.20,.12],[.672,1.94,4.116,.20,.095],[1.51,2.76,4.01,.20,.075],[2.096,3.02,3.844,.20,.038]],1,'fin',0,0,tail);
      cheek(0,-2.02,.525,.324,-.568,true);medallion(0,.44,.009,4.18);
      shell([[-1.58,.169,.167,.36],[.036,.341,.206,.513],[1.58,.237,.17,.581],[3.41,.117,.129,.43]],base);
    }
    const shape=xl?[-3.28,-.847,.398,.842]:cobra?[-3.32,-1.18,.35,.764]:arrow?[-3.24,-1.21,.34,.765]:[-3.46,-1.01,.383,.863];
    const [a,b,w,h]=shape;
    const canopyRows=[[0,.21,.13,.29],[.154,.71,.283,.373],[.316,.94,.404,.498],[.485,1,.423,.577],[.65,.95,.386,.581],[.84,.72,.261,.568],[1,.224,.102,.527]];
    const glass=hull(canopyRows.map(([t,r,d,y])=>[mix(a,b,t),w*r,d*h*(xl?1.14:cobra?.89:1),y*h]),
      (t,v)=>tint(xl?0x264753:cobra?0x544021:arrow?0x1a3b54:0x22435b,1.00+.28*Math.cos(v*2*Math.PI)),{sides:far?8:28,expo:xl?1.05:cobra?.9:arrow?.81:.96,finish:1,front:ink,back:ink});
    if(!far){
      trim(glass,1.85,.12,ink); trim(glass,1.98,.073,metal);
      trim(glass,4.854,.287,ink);trim(glass,5.149,.218,base);
      stripe(glass,.71,5.65,.201,.253,ink,.01);
      stripe(glass,1,5.63,.207,.224,metal,.016);
      stripe(glass,2.11,4.36,.059,.067,0x739dac,.006);
    }
    return {
      id,level,name:entry.name,
      position:new Float32Array(arrays.position), normal:new Float32Array(arrays.normal),
      color:new Float32Array(arrays.color),surface:new Uint8Array(arrays.surface),
      index:new Uint32Array(arrays.index)
    };
  }
  // Host-owned Three.js stays outside this distribution. One indexed geometry
  // and three finish groups. The caller mounts and scales the group as desired.
  function createThree(T,id,level='near'){
    const data=build(id,level),geo=new T.BufferGeometry(),bins=[[],[],[]];
    for(let i=0;i<data.index.length;i+=3){
      const a=data.index[i];
      bins[data.surface[a]].push(a,data.index[i+1],data.index[i+2]);
    }
    geo.setIndex(bins.flat());
    let start=0;
    bins.forEach((b,k)=>{geo.addGroup(start,b.length,k);start+=b.length});
    const linear=data.color.map(c=>c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4));
    for(const [k,a] of [['position',data.position],['normal',data.normal],['color',linear]])
      geo.setAttribute(k,new T.BufferAttribute(a,3));
    geo.computeBoundingSphere();
    const materials=[[.56,.14],[.18,.38],[.33,.54]].map(([roughness,metalness])=>
      new T.MeshStandardMaterial({roughness,metalness,vertexColors:true}));
    const obj=new T.Mesh(geo,materials);
    obj.name='f9/'+id+'/'+level;
    return obj;
  }
  function release(obj){
    obj.geometry.dispose();
    obj.material.forEach(m=>m.dispose());
  }
  host.PeaceF9=Object.freeze({catalog,build,createThree,release});
})(globalThis);
