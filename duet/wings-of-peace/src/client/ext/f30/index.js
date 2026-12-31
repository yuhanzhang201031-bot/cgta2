// F30 | Fictional exhibition bodies. All coordinates are unitless art-space values.
// xy is the drawn profile. The public mesh rotates it to +Z forward, +Y up.
export const catalogue = Object.freeze([
  ['tin-egret','锡鹭','Tin Egret','长履带 · 银白折羽','42716c','88a297','e6dbb7','dd7040'],
  ['ochre-badger','棕獾','Ochre Badger','半履带 · 高背折线','875442','ba8752','ffe0a2','d85332'],
  ['jade-sturgeon','青鲟','Jade Sturgeon','大轮拱 · 流线鱼脊','26555d','447f88','d1d5b5','efa34b'],
  ['maple-gale','赤枫','Maple Gale','平头六轮 · 斜纹披盖','8c4236','b66549','efcb8c','f0a939'],
  ['dune-swift','砂燕','Dune Swift','短履带 · 分色燕翼','a97745','d4ac72','ffe3ae','377984'],
  ['dusk-whale','暮鲸','Dusk Whale','八轮长车 · 双层云背','3d516a','7088a0','d5d7c2','ee8040']
].map(([slug,name,en,note,...palette],i)=>Object.freeze({
  id:'f30-'+slug, name,en,note,family:i<3?'自行火炮题材':'火箭炮题材',palette:Object.freeze(palette)
})));

const TAU=Math.PI*2, sides=[-1,1], {sin,cos,hypot,atan2}=Math;
const times=(n,f)=>{for(let i=0;i<n;i++) f(i,i/n)};
const ring=(n,f)=>Array.from({length:n},(_,i)=>f(TAU*i/n));
const rgb=h=>[0,2,4].map(i=>parseInt(h.slice(i,i+2),16));
const finish=(hex,sheen=.23)=>[...rgb(hex),sheen];
const tint=(p,t)=>[...p.slice(0,3).map(v=>Math.min(255,v*t)),p[3]];
const iron=finish('424846',.59), dark=finish('222c2f',.09), tire=finish('24292b',.045),
      edge=finish('938d79',.7), brass=finish('cd9b59',.67), red=finish('ca492e',.42),
      lamp=finish('ffedb4',.74), glass=finish('254558',.93), shine=finish('86b4bd',.78),
      canvas=finish('847454',.03), leather=finish('533f34',.18);

export function mesh(id,lod='near'){
  const type=catalogue.findIndex(v=>v.id===id);
  if(type<0||!['near','far'].includes(lod))throw new RangeError('F30: invalid art id or LOD');
  const near=lod==='near', n=near?32:12;
  const [base,light,ivory,pop]=catalogue[type].palette.map(c=>finish(c));
  const seam=tint(base,.54), trim=tint(light,1.14), shade=tint(base,.76);
  const pos=[], color=[], gloss=[];
  let transform=(x,y,z)=>[x,y,z];
  function place(x,y,z,a,draw,axis=2){
    const old=transform, c=cos(a),s=sin(a);
    transform=axis===2?(u,v,w)=>old(x+u*c-v*s,y+u*s+v*c,z+w):
      axis===1?(u,v,w)=>old(x+u*c+w*s,y+v,z+w*c-u*s):
               (u,v,w)=>old(x+u,y+v*c-w*s,z+w*c+v*s);
    draw(); transform=old;
  }
  function tri(a,b,c,p){
    for(const v of [a,b,c]){
      const [x,y,z]=transform(...v);
      pos.push(-z,y,x); color.push(p[0],p[1],p[2]); gloss.push(p[3]);
    }
  }
  function strip(a,b,p){
    a.forEach((v,i)=>{const j=(i+1)%a.length;tri(v,a[j],b[j],p);tri(v,b[j],b[i],p)});
  }
  function cap(r,p,reverse=false){
    const c=r.reduce((a,v)=>a.map((s,j)=>s+v[j]/r.length),[0,0,0]);
    r.forEach((v,i)=>{const w=r[(i+1)%r.length];reverse?tri(c,w,v,p):tri(c,v,w,p)});
  }
  // Convex side profiles with optional pressed edges.
  function panel(pts,z,d,p,b=0){
    if(!near)b=0;
    const l=pts.length;
    if(pts.reduce((s,[x,y],i)=>s+x*pts[(i+1)%l][1]-y*pts[(i+1)%l][0],0)<0)pts=pts.slice().reverse();
    const mid=pts.reduce(([u,v],[x,y])=>[u+x/l,v+y/l],[0,0]);
    const get=(h,t=0)=>pts.map(([x,y])=>[x+(mid[0]-x)*t,y+(mid[1]-y)*t,z+h]);
    const cut=Math.min(b,d*.33), back=get(-d/2+cut), front=get(d/2-cut);
    strip(back,front,p);
    if(cut){
      const k=Math.min(.17,cut*2/Math.min(...pts.map(([x,y])=>hypot(x-mid[0],y-mid[1]))));
      const a=get(-d/2,k),b=get(d/2,k);
      strip(a,back,tint(p,1.12));strip(front,b,tint(p,1.12));
      cap(a,p,true);cap(b,p);
    }else {cap(back,p,true);cap(front,p)}
  }
  function rect(x,y,l,h,r=0){
    const a=x-l/2,b=x+l/2,c=y-h/2,d=y+h/2;
    r=Math.min(r,l*.46,h*.46);
    return r?[[a+r,c],[b-r,c],[b,c+r],[b,d-r],[b-r,d],[a+r,d],[a,d-r],[a,c+r]]:
      [[a,c],[b,c],[b,d],[a,d]];
  }
  function box(x,y,z,l,h,d,p,r=0,b=0){panel(rect(x,y,l,h,r),z,d,p,b)}
  // Draw successive rounded horizontal sections, listed from foot to crest.
  function loft(rows,p){
    let old;
    for(const [y,x,l,d,r,t=1] of rows){
      const q=rect(x,0,l,d,r).map(([u,v])=>[u,y,-v]);
      if(old)strip(old,q,tint(p,t));else cap(q,p,true);
      old=q;
    }
    cap(old,p);
  }
  function disc(x,y,z,r,d,p,count=n,b=.012){
    panel(ring(count,a=>[x+r*cos(a),y+r*sin(a)]),z,d,p,near?Math.min(b,r*.24):0);
  }
  function oval(x,y,z,w,h,d,p){
    panel(ring(n,a=>[x+w*cos(a),y+h*sin(a)]),z,d,p,.018);
  }
  function stroke(x1,y1,x2,y2,z,w,d,p){
    place((x1+x2)/2,(y1+y2)/2,z,atan2(y2-y1,x2-x1),()=>box(0,0,0,hypot(x2-x1,y2-y1),w,d,p));
  }
  const face=(x,draw)=>place(x,0,0,Math.PI/2,draw,1);
  const roof=(y,draw)=>place(0,y,0,-Math.PI/2,draw,0);
  function beadline(a,b,y,z,count,r=.018){
    if(near)times(count,(i)=>disc(a+(b-a)*i/(count-1),y,z,r,.021,edge,7,0));
  }
  // Small broken paint marks are geometry too, so they also survive the engine adapter.
  let seed=type+13;
  const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  function wear(x,y,z,l,s,p){
    if(!near)return;
    times(Math.ceil(l*6),()=>{
      const u=x+l*(rnd()-.5),v=y+.019*(rnd()-.5),w=.017+.083*rnd(),h=.004+.012*rnd();
      const a=[u-w*.48,v,z],b=[u+w*.55,v+h*.4,z],c=[u-w*.23,v+h,z];
      tri(a,s>0?b:c,s>0?c:b,tint(p,.7+.55*rnd()));
    });
  }
  function hatch(x,y,z,l,h,s){
    if(!near)return;
    box(x,y,z,l,h,.027,seam,.038);box(x,y,z+s*.019,l-.04,h-.04,.029,light,.024,.006);
    box(x,y+h*.19,z+s*.045,l*.32,.042,.043,iron,.01);
    box(x,y+h*.19+.014,z+s*.065,l*.25,.018,.011,edge);
    beadline(x-l*.36,x+l*.36,y-h*.3,z+s*.04,3,.012);
    wear(x,y-h*.5+.041,z+s*.036,l*.72,s,light);
  }
  function badge(x,y,z,r,s){
    if(!near)return;
    disc(x,y,z,r,.024,seam,24);disc(x,y,z+s*.015,r*.86,.023,ivory,24);
    disc(x,y,z+s*.03,r*.68,.02,pop,24);
    const pts=[[-.52,-.38],[.59,.13],[-.52,.43],[-.14,.04]];
    const q=pts.map(([u,v])=>[x+u*r,y+v*r,z+s*.043]);
    for(const j of [0,1]){const a=q[j],b=q[j+1],c=q[3];s===1?tri(a,b,c,ivory):tri(a,c,b,ivory)}
  }
  function ribbing(x,y,z,l,h,num,s){
    if(!near)return;
    box(x,y,z,l,h,.032,seam,.023);
    times(num,(i,t)=>box(x-l*.43+(t+.5/num)*l*.86,y,z+s*.025,l*.46/num,h*.8,.044,trim,.009));
  }
  function wheel(x,y,z,r,d,s,road=true){
    const outside=z+s*d/2;
    disc(x,y,z,r,d,road?tire:iron,n,.034);
    disc(x,y,outside,r*.73,.046,near?dark:base,n);
    disc(x,y,outside+s*.026,r*.60,.044,light,n);
    if(!near)return;
    disc(x,y,outside+s*.055,r*.5,.028,shade,n);
    disc(x,y,outside+s*.075,r*.34,.044,base,20);
    disc(x,y,outside+s*.108,r*.2,.045,edge,16);
    disc(x,y,outside+s*.132,r*.14,.023,brass,12);
    times(8,(i,t)=>disc(x+r*.416*cos(t*TAU),y+r*.416*sin(t*TAU),outside+s*.075,r*.042,.023,edge,6,0));
    if(road){
      times(36,(i,t)=>place(x,y,z,t*TAU,()=>{
        box(0,r*.984,0,r*.113,r*.06,d*1.01,i%4?tint(iron,.73):iron,.005);
      }));
      disc(x,y,outside+s*.008,r*.81,.02,iron,n,0);
    }
  }
  function tires(xs,r,z,d){
    for(const s of sides)for(const x of xs)wheel(x,r*(near?1.014:1),s*z,r,d,s);
  }
  function track(center,len,z,d,count,h,style=0){
    for(const s of sides){
      const q=s*z,outer=q+s*d/2,r=h*.29;
      const a=center-len/2,b=center+len/2;
      const pts=[[a+.4,0],[b-.48,0],[b,h*.52],[b-.07,h*.88],[b-.38,h],[a+.28,h],[a,h*.73],[a,h*.34]];
      const contract=k=>pts.map(([x,y])=>[x+(center-x)*k*.5,y+(h/2-y)*k]);
      panel(pts,q,d,iron,.038);panel(contract(.16),q,d+.018,dark,.015);
      if(near)pts.forEach(([x,y],i)=>{
        const [u,v]=pts[(i+1)%pts.length],num=Math.max(1,Math.round(hypot(u-x,v-y)/.165));
        times(num,(j,t)=>place(x+(u-x)*(t+.5/num),y+(v-y)*(t+.5/num),q,atan2(v-y,u-x),()=>{
          box(0,.008,0,hypot(u-x,v-y)/num*.87,.065,d+.064,j%5?iron:tint(iron,1.2),.008);
          box(0,-.025,0,.039,.026,d*.91,edge);
        }));
      });
      const step=(len-.99)/count;
      if(near)for(const x of [a+.29,b-.31])wheel(x,h*.61,outer-s*.083,h*.225,.155,s,false);
      times(count,(i,t)=>wheel(a+.5+(i+.5)*step,r+.1+(style?i%2*.055:0),outer-s*.055,Math.min(r,step*.485),.18,s,false));
      box(center,h+.064,q,len+.14,.116,d+.21,base,.047,.023);
      if(near){
        box(center,h+.095,outer+s*.103,len,.04,.019,trim,.014);
        beadline(a+.14,b-.14,h+.028,outer+s*.108,count*3);
        wear(center,h+.01,outer+s*.113,len-.18,s,edge);
      }
    }
  }
  function arch(x,y,z,r,d){
    const count=near?19:8;
    times(count,(i,t)=>{
      const a=.08+(Math.PI-.16)*(t+.5/count);
      place(x,y,z,a-Math.PI/2,()=>box(0,r,0,r*Math.PI/count*1.02,.077,d,base));
    });
  }
  function lamps(x,y,z){
    face(x,()=>{for(const s of sides){
      disc(z*s,y,0,.132,.099,dark,near?20:8);
      disc(z*s,y,.06,.102,.048,brass,near?20:8);
      disc(z*s,y,.094,.079,.031,lamp,near?20:8);
      if(near)box(z*s,y+.03,.112,.11,.018,.012,ivory);
    }});
  }
  function tail(x,y,z){
    face(x,()=>{for(const s of sides){
      box(s*z,y,0,.29,.136,.055,iron,.028);
      box(s*z,y,-.037,.216,.081,.03,red,.021);
      if(near)box(s*z,y+.02,-.056,.14,.019,.008,pop);
    }});
  }
  function baggage(x,y,z,l,h,d){
    if(!near)return;
    box(x,y,z,l,h,d,canvas,.082,.056);
    for(const s of sides){
      box(x+l*.28*s,y,z,.056,h+.016,d+.008,leather,.05);
      for(const q of sides)box(x+l*.28*s,y,z+q*d*.5,.069,.055,.024,brass,.008);
    }
  }
  function skylight(x,y,z,r){
    if(!near)return;
    roof(y,()=>{
      disc(x,-z,0,r,.056,seam);disc(x,-z,.045,r*.91,.061,light);
      disc(x,-z,.08,r*.73,.026,base);
      box(x,-z,.119,r*.69,.044,.08,iron,.017);
      box(x,-z,.156,r*.71,.052,.02,edge,.012);
      times(12,(i,t)=>disc(x+.82*r*cos(TAU*t),-z+.82*r*sin(TAU*t),.087,.015,.024,edge,6,0));
    });
  }
  function screen(x,y,z,w,h,s){
    box(x,y,z,w,h,.036,dark,.055);
    box(x,y,z+s*.017,w-.064,h-.052,.033,glass,.04);
    if(near){
      stroke(x-w*.37,y+h*.3,x+w*.33,y+h*.3,z+s*.036,.026,.009,shine);
      stroke(x-w*.32,y-h*.27,x-w*.15,y+h*.27,z+s*.036,.022,.01,tint(shine,.72));
    }
  }
  function cab(x,y,l,w,h){
    box(x,y+h*.5,0,l,h,w,base,.129,.06);
    box(x,y+h-.022,0,l+.096,.109,w+.115,light,.044,.02);
    box(x,y+h*.4,0,l+.04,.079,w+.03,ivory,.027);
    for(const s of sides){
      const z=s*w/2;
      screen(x,y+h*.666,z,l*.78,h*.36,s);
      hatch(x,y+h*.2,z,l*.69,h*.29,s);
      if(near){
        box(x,y-.028,z,l*.85,.064,.32,iron,.026);
        box(x-l*.34,y+h*.921,z,.148,.045,.062,pop,.015);
        box(x+l*.466,y+h*.64,z+s*.09,.047,.26,.21,iron,.012);
        box(x+l*.466,y+h*.674,z+s*.186,.091,.235,.089,shade,.026);
      }
    }
    face(x+l/2,()=>{
      for(const s of sides)screen(s*w*.216,y+h*.666,0,w*.395,h*.38,1);
      ribbing(0,y+h*.207,0,w*.51,h*.249,10,1);
    });
    lamps(x+l/2+.006,y+.23,w*.377);
  }
  // A solid folded pennant. Blunt, painted ends and asymmetric creases.
  function feather(pts,z,d){
    panel(pts,z,d,base,.021);
    const [a,b,c,e]=pts;
    const line=(u,v,k)=>u.map((x,i)=>x+(v[i]-x)*k);
    const patch=(k0,k1,t0,t1,p,o)=>{
      const at=(k,t)=>line(line(a,e,t),line(b,c,t),k);
      panel([at(k0,t0),at(k1,t0),at(k1,t1),at(k0,t1)],z,d+o,p);
    };
    patch(.025,.98,.49,.89,ivory,.012);
    patch(.76,.84,.08,.93,pop,.026);
    if(near){
      patch(.025,.755,.35,.418,trim,.018);
      patch(.877,.903,.11,.9,brass,.02);
      patch(.07,.26,.15,.282,shade,.021);
    }
  }
  function visor(x,y,angle,z,l,h){
    place(x,y,0,angle,()=>face(0,()=>{
      for(const sign of sides)screen(sign*z,0,.012,l,h,1);
    }));
  }
  function embossed(x,y,z,w,h,s){
    if(!near)return;
    box(x,y,z,w,h,.036,seam,.043);
    box(x,y,z+s*.018,w-.052,h-.052,.031,base,.03);
    for(const a of sides)beadline(x-.41*w,x+.41*w,y+a*(h/2-.082),z+s*.036,5,.012);
  }
  function deckSeams(y,x,l,w){
    if(!near)return;
    roof(y,()=>{
      for(const s of sides){
        box(x,s*w*.453,.014,l,.039,.049,shade,.014);
        beadline(x-l*.455,x+l*.455,s*w*.453,.049,8,.016);
      }
    });
  }
  function stern(x,y,w,h){
    if(!near)return;
    face(x,()=>{
      for(const sign of sides){
        hatch(w*.25*sign,y,-.014,w*.477,h,-1);
        box(w*.451*sign,y,-.059,.051,h*.614,.048,edge,.021);
      }
    });
  }
  function frontTrim(x,y,angle,w){
    place(x,y,0,angle,()=>face(0,()=>{
      box(0,0,0,w,.105,.032,shade,.033);
      box(0,0,.018,.926*w,.046,.023,ivory,.022);
      if(near)for(const sign of sides){
        box(sign*w*.328,0,.03,.061,.103,.024,brass,.01);
        box(sign*w*.36,0,.031,.023,.101,.024,brass);
      }
    }));
  }
  switch(type){
    case 0: {
      track(-.54,5.55,.94,.56,6,1.06);
      loft([[.39,-.65,4.68,1.47,.29],[.97,-.52,5.94,2.02,.3,.8],
            [1.28,-.51,5.92,2.28,.31],[1.58,-.71,5.29,2.14,.29,1.16]],base);
      box(-1.25,1.61,0,3.19,.152,2.08,seam,.07);
      panel([[-2.98,1.66],[.51,1.66],[.78,1.87],[.26,2.46],[-.19,2.61],[-2.39,2.61],[-2.85,2.3]],0,2.02,base,.081);
      box(-1.32,2.596,0,2.11,.094,1.81,light,.045,.028);
      feather([[-.25,1.84],[3.74,2.54],[3.61,2.7],[-.49,2.42]],0,.45);
      for(const s of sides){
        const q=s*1.013;
        panel([[-2.76,1.79],[.47,1.79],[.58,1.92],[-2.76,1.92]],q,.04,ivory);
        badge(-1.83,2.213,q,.252,s);
        wear(-1.244,1.807,q+s*.024,2.896,s,ivory);
        screen(-.333,2.272,q,.77,.203,s);
        ribbing(-2.424,2.224,q,.397,.38,6,s);
        for(let i=0;i<5;i++)hatch(-2.76+i*.845,1.352,s*1.105,.78,.256,s);
        baggage(-2.85,1.816,.769*s,.721,.435,.47);
        if(near)beadline(-2.08,-.281,2.495,s*1.018,14);
      }
      skylight(-1.64,2.652,.3,.423);skylight(-.678,2.652,-.33,.31);
      roof(1.578,()=>{ribbing(1.187,0,0,.8,1.38,12,1);});
      lamps(2.451,1.15,.765);tail(-3.481,1.144,.722);
      deckSeams(2.642,-1.32,1.96,1.719);
      frontTrim(2.442,1.149,-.033,1.149);
      place(2.183,1.43,0,1.041,()=>face(0,()=>embossed(0,0,.002,1.389,.407,1)));
      place(-2.917,2.035,0,-.2,()=>stern(0,0,1.175,.498));
      break;
    }
    case 1: {
      track(-1.45,3.74,.94,.482,4,1.068,1);
      tires([2.114],.627,1.004,.47);
      box(-.221,.873,0,6.12,.376,1.64,dark,.117);
      box(-1.336,1.279,0,4.194,.31,2.41,base,.088,.028);
      cab(.818,.964,1.36,1.94,1.229);
      box(2.102,1.321,0,1.45,.699,1.505,light,.093,.059);
      face(2.831,()=>ribbing(0,1.346,0,1.184,.496,12,1));
      box(2.908,.901,0,.178,.209,2.099,iron,.059);
      box(2.701,1.326,0,.171,.158,1.817,base,.042);
      lamps(2.77,1.325,.887);
      for(const s of sides){
        arch(2.114,.638,s*1.025,.711,.614);
        ribbing(2.19,1.462,s*.754,.785,.281,8,s);
      }
      panel([[-3.19,1.408],[-.2,1.408],[.024,1.936],[-.32,2.858],[-2.797,2.858],[-3.19,2.431]],0,1.988,base,.076);
      box(-1.582,2.871,0,2.563,.128,2.053,light,.052,.03);
      feather([[-1.04,2.118],[3.275,3.243],[3.014,3.478],[-1.126,2.808]],0,.613);
      for(const s of sides){
        const z=s*.999;
        panel([[-3.06,1.65],[-.177,1.65],[-.132,1.821],[-3.06,1.821]],z,.03,light);
        panel([[-2.775,2.573],[-.342,2.573],[-.409,2.705],[-2.712,2.705]],z,.03,ivory);
        wear(-1.577,2.591,z+s*.018,2.164,s,ivory);
        hatch(-2.526,2.167,z,.6,.635,s);badge(-1.631,2.188,z,.317,s);
        ribbing(-.662,2.181,z,.602,.55,7,s);
        baggage(-2.308,1.558,s*1.119,1.306,.383,.292);
        if(near){
          beadline(-2.856,-.469,1.857,z+s*.021,15);
          for(const x of [-3.03,-.358])box(x,1.326,s*1.209,.142,.276,.061,edge,.02);
        }
      }
      skylight(-2.187,2.942,.246,.415);
      tail(-3.424,1.22,.834);stern(-3.184,1.943,1.669,.735);
      deckSeams(2.935,-1.582,2.275,1.855);
      baggage(-1.044,3.066,-.214,.964,.277,1.018);
      if(near)for(const side of sides){
        box(2.116,1.677,side*.493,1.143,.041,.056,base,.019);
        beadline(.314,1.297,2.122,side*.976,6,.014);
      }
      break;
    }
    case 2: {
      tires([-2.001,1.861],.819,.992,.548);
      box(-.054,.876,0,5.483,.392,1.668,dark,.115);
      panel([[-2.921,.965],[2.489,.965],[2.831,1.384],[2.693,1.694],[1.609,1.951],
            [-1.658,1.951],[-2.82,1.571]],0,1.795,base,.055);
      for(const s of sides){
        for(const x of [-2.001,1.861])arch(x,.828,s*1.059,.919,.731);
        box(-.043,.897,s*1.03,1.972,.388,.462,shade,.085,.03);
        box(-.043,.748,s*1.077,1.99,.105,.541,edge,.047);
        hatch(-.552,1.344,s*.918,.887,.577,s);
        ribbing(.511,1.333,s*.918,.866,.492,8,s);
        box(0,1.808,s*.903,3.642,.063,.043,ivory,.026);
      }
      panel([[-2.432,1.785],[1.751,1.785],[1.247,2.163],[.325,2.496],[-1.296,2.522],[-2.062,2.237]],0,1.606,light,.063);
      feather([[-.133,2.036],[3.409,2.252],[3.623,2.498],[-.287,2.521]],0,.39);
      oval(-.827,2.492,0,.973,.332,1.346,base);
      for(const s of sides){
        const z=s*.804;
        screen(-.207,2.214,z,1.068,.306,s);
        badge(-1.405,2.119,z,.224,s);
        wear(-.03,1.811,s*.93,2.848,s,ivory);
        for(let j=0;j<3;j++)stroke(1.411-j*.209,1.929,1.06-j*.209,2.14,z+s*.013,.052,.03,pop);
        if(near)beadline(-1.997,.797,1.9,z+s*.015,18);
      }
      skylight(-.928,2.811,0,.321);
      place(2.66,1.18,0,-.685,()=>{lamps(0,0,.663);frontTrim(0,0,0,1.025)});
      place(2.226,1.804,0,1.337,()=>face(0,()=>ribbing(0,0,.012,1.117,.639,13,1)));
      place(-2.882,1.246,0,-.168,()=>{tail(0,0,.62);stern(0,0,.87,.327)});
      if(near)for(const sign of sides)beadline(-.87,.799,.839,sign*1.272,11,.019);
      break;
    }
    case 3: {
      tires([-2.496,-1.073,2.22],.627,1,.492);
      box(0,.837,0,6.452,.435,1.741,iron,.12);
      box(-.073,1.142,0,6.328,.378,1.821,shade,.093);
      box(-1.25,1.41,0,4.386,.277,2.539,base,.099,.024);
      box(.16,.873,0,.952,.587,2.196,shade,.087,.033);
      cab(2.123,1.238,2.086,2.285,1.505);
      box(3.188,1.02,0,.237,.23,2.38,iron,.069);
      box(1.343,1.587,0,.39,.771,2.053,base,.05);
      skylight(2.153,2.78,-.304,.379);
      for(const s of sides){
        hatch(.16,.885,s*1.107,.845,.492,s);
        arch(2.22,.638,s*1.046,.69,.514);
        baggage(.294,1.826,s*.607,1.093,.583,.782);
      }
      panel([[-3.158,1.514],[-.35,1.514],[-.311,1.952],[-2.875,2.731]],0,1.934,shade,.035);
      // One continuous lacquered canopy with a raised decorative border.
      place(-1.522,2.504,0,-.288,()=>{
        box(0,0,0,4.138,1.126,2.208,base,.19,.075);
        box(0,.511,0,3.931,.144,2.254,light,.059,.021);
        for(const s of sides){
          const z=s*1.103;
          box(0,.308,z,3.931,.093,.065,ivory,.032);
          box(0,-.375,z,3.853,.073,.051,shade,.022);
          badge(.814,-.025,z,.267,s);
          wear(.028,.332,z+s*.035,3.726,s,ivory);
          times(5,(i)=>stroke(-1.854+i*.36,-.288,-1.491+i*.36,.251,z+s*.01,.134,.033,i===2?ivory:pop));
          ribbing(1.557,-.015,z,.441,.512,5,s);
        }
        if(near)roof(.584,()=>{times(4,i=>box(-1.36+i*.912,0,0,.088,2.124,.048,trim,.019))});
      });
      tail(-3.446,1.377,.948);
      if(near){
        for(const sign of sides){
          box(-1.778,1.353,sign*1.277,2.997,.029,.024,ivory,.006);
          beadline(-3.167,-.405,1.468,sign*1.274,17,.012);
          box(-1.819,1.249,sign*1.094,2.873,.073,.461,shade,.031);
        }
        place(-1.522,2.504,0,-.288,()=>{
          stern(-2.079,0,1.768,.722);
          roof(.594,()=>{for(let i=0;i<3;i++)embossed(-.904+i*.912,0,.003,.718,1.786,1)});
        });
        deckSeams(2.783,2.123,1.833,2.258);
      }
      break;
    }
    case 4: {
      track(0,5.204,.958,.578,4,1.437,1);
      loft([[.502,0,4.016,1.399,.288],[1.451,.064,5.479,2.392,.285],
        [1.827,.013,4.906,2.203,.292,1.096]],base);
      panel([[.568,1.771],[2.436,1.771],[2.251,2.212],[1.806,2.569],[.633,2.569],[.468,2.428]],0,1.855,light,.061);
      box(1.238,2.574,0,1.302,.087,1.966,ivory,.042,.013);
      visor(2.344,1.997,.398,.393,.695,.304);
      frontTrim(2.642,1.623,.764,1.295);
      lamps(2.803,1.462,.768);
      for(const s of sides){
        screen(1.411,2.27,s*.933,1.226,.332,s);
        for(let j=0;j<6;j++)hatch(-1.99+j*.801,1.612,s*1.166,.687,.238,s);
        // A single flared pennant on each side, with a continuous opaque face.
        const pts=[[-2.216,1.788],[.247,1.788],[.322,2.232],[-1.763,3.301],[-2.823,3.424],[-2.634,2.593]];
        panel(pts,s*.663,.898,base,.057);
        const z=s*1.11;
        panel([[-2.213,2.711],[-.096,2.031],[-.282,2.287],[-2.687,3.337]],z,.035,ivory);
        panel([[-2.091,2.062],[-.768,2.14],[-2.522,2.781]],z,.046,pop);
        badge(-1.823,2.371,z+s*.04,.225,s);
        wear(-1.081,1.843,z+s*.009,2.01,s,edge);
        if(near){
          stroke(-2.67,3.356,-1.785,3.247,z+s*.015,.042,.041,brass);
          stroke(-1.755,3.244,.219,2.219,z+s*.015,.044,.042,trim);
          beadline(-2.089,.027,1.917,z+s*.015,13);
          baggage(-.287,1.914,s*1.069,.929,.273,.349);
        }
      }
      skylight(1.212,2.618,0,.293);
      place(-2.561,1.576,0,-.688,()=>tail(0,0,.688));
      if(near)for(const sign of sides){
        place(-2.724,2.997,sign*.663,.225,()=>face(0,()=>embossed(0,0,-.012,.731,.619,-1)));
        place(-.721,2.775,sign*.663,-.474,()=>roof(0,()=>ribbing(0,0,0,1.032,.534,9,1)));
        place(-2.288,3.366,sign*.663,-.116,()=>roof(0,()=>embossed(0,0,.006,.736,.601,1)));
      }
      break;
    }
    case 5: {
      tires([-2.931,-1.566,1.319,2.737],.593,1.033,.479);
      box(-.118,.841,0,7.476,.383,1.817,iron,.156);
      box(-.234,1.347,0,7.349,.259,2.6,base,.118,.029);
      box(-.088,1.084,0,7.35,.434,1.82,shade,.099);
      box(-.138,.936,0,1.575,.608,2.397,shade,.082,.026);
      panel([[.956,1.377],[3.57,1.377],[3.632,1.862],[3.291,2.315],[2.832,2.545],[1.379,2.545],[.928,2.24]],0,2.217,base,.084);
      visor(3.464,2.088,.645,.477,.879,.372);frontTrim(3.605,1.611,-.12,1.393);
      box(3.563,1.239,0,.259,.349,2.383,iron,.108);
      lamps(3.595,1.602,.871);
      for(const s of sides){
        screen(2.353,2.108,s*1.111,1.583,.495,s);
        hatch(-.519,.944,s*1.203,.696,.48,s);ribbing(.29,.944,s*1.203,.649,.457,7,s);
        stroke(1.15,1.593,3.43,1.593,s*1.104,.107,.045,ivory);
        badge(1.338,1.939,s*1.113,.181,s);
      }
      loft([[1.39,-1.493,4.628,2.15,.217],[1.729,-1.459,4.857,2.488,.405],
        [2.216,-1.461,4.712,2.451,.312,1.15],[2.442,-1.391,4.21,2.152,.231,1.24]],base);
      panel([[-3.404,2.398],[.667,2.398],[.639,2.577],[.287,2.848],[-2.614,3.041],[-3.148,2.816]],0,1.795,light,.058);
      for(const s of sides){
        const z=s*1.239;
        box(-1.469,1.933,z,3.953,.141,.052,ivory,.061);
        for(let j=0;j<3;j++)stroke(-3.228+j*.304,1.826,-3.116+j*.304,2.109,z+s*.027,.127,.032,pop);
        badge(-.263,1.948,z+s*.029,.261,s);
        wear(-1.412,1.889,z+s*.033,3.511,s,ivory);
        ribbing(-1.898,2.65,s*.901,1.384,.291,12,s);
        if(near)beadline(-3.166,.21,1.716,z+s*.012,22);
      }
      skylight(2.108,2.544,.338,.397);
      tail(-3.915,1.321,.917);
      place(-3.848,1.919,0,-.145,()=>stern(0,0,1.488,.381));
      if(near){
        place(-1.211,2.948,0,-.0664,()=>roof(0,()=>{
          for(const sign of sides)embossed(-.189,sign*.411,0,1.943,.673,1);
        }));
        for(const sign of sides){
          box(-.224,1.352,sign*1.296,6.941,.048,.034,light,.021);
          beadline(-3.607,3.159,1.417,sign*1.305,32,.013);
          for(const x of [-2.242,2.031])box(x,1.201,sign*1.083,2.762,.073,.489,shade,.036);
        }
      }
      break;
    }
  }
  const position=new Float32Array(pos);
  // Ground the display by the actual outer tread, including the near relief.
  let low=Infinity;
  for(let i=1;i<position.length;i+=3)low=Math.min(low,position[i]);
  for(let i=1;i<position.length;i+=3)position[i]-=low;
  return {position, color:new Uint8ClampedArray(color),gloss:new Float32Array(gloss)};
}

// Caller supplies the project's Three namespace. No scene or registry side effects.
export function createF30(THREE,id,lod='near'){
  const {position,color,gloss}=mesh(id,lod);
  const root=new THREE.Group();
  root.name=id+'-'+lod;
  const batches=[[],[],[]], swatches=[[],[],[]];
  const linear=Array.from({length:256},(_,i)=>THREE.ColorManagement.colorSpaceToWorking(
    new THREE.Color(i/255,i/255,i/255),THREE.SRGBColorSpace).r);
  for(let i=0;i<position.length;i+=9){
    const g=gloss[i/3],k=g>.8?2:g>.4?1:0;
    for(let j=i;j<i+9;j++){batches[k].push(position[j]);swatches[k].push(linear[color[j]])}
  }
  batches.forEach((positions,k)=>{
    if(!positions.length)return;
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(swatches[k],3));
    geometry.computeVertexNormals();geometry.computeBoundingSphere();
    const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:[.76,.46,.23][k],metalness:[.13,.42,.16][k]});
    const part=new THREE.Mesh(geometry,mat);
    part.name=['enamel','trim','glazing'][k];part.castShadow=part.receiveShadow=true;
    root.add(part);
  });
  return root;
}
export function disposeF30(group){
  for(const item of group.children){item.geometry.dispose();item.material.dispose()}
  group.clear();
}
