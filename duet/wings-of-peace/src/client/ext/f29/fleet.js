/* F29 · Cloud shelter caravan. All lengths are unitless display coordinates.
 * Standalone, deterministic, no imports. +Y up, +Z front, +X vehicle left. */
(() => {
'use strict';
const key = Symbol.for('wings-of-peace.art.f29');
if (globalThis[key]) return;
const catalogue = Object.freeze([
 [
  "swift",
  "绯羽",
  "Vermilion Swift",
  "珊瑚红与象牙白",
  "双侧羽冠 · 四轮长车身",
  "#e94b38"
 ],
 [
  "vault",
  "穹灯",
  "Vaultlight",
  "群青与黄铜",
  "穹顶灯舱 · 六轮平板车",
  "#457ada"
 ],
 [
  "scute",
  "翠垒",
  "Jade Scute",
  "孔雀绿与柠檬黄",
  "三层鳞甲 · 四组短履带",
  "#20a68a"
 ],
 [
  "span",
  "虹桥",
  "Sunspan",
  "蜂蜜黄与深靛蓝",
  "彩色拱廊 · 双舱宽体车",
  "#eca323"
 ],
 [
  "ray",
  "雪鳐",
  "Frost Ray",
  "雾白与冰蓝",
  "折翼风筝 · 前滑橇后履带",
  "#76badb"
 ],
 [
  "glow",
  "紫萤",
  "Duskglow",
  "葡萄紫与杏橙",
  "花瓣萤灯 · 后置宽滚轮",
  "#aa74cf"
 ]
].map(
  ([slug,name,en,finish,profile,accent],index) =>
    Object.freeze({id:'f29_'+slug,name,en,finish,profile,accent,index})));
const {sin,cos,PI,abs,sqrt,max,min}=Math, TAU=2*PI;
const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]),
  mul=(a,k)=>a.map(v=>v*k), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),
  cross=([x,y,z],[X,Y,Z])=>[y*Z-z*Y,z*X-x*Z,x*Y-y*X],
  unit=v=>mul(v,1/(Math.hypot(...v)||1)), mix=(a,b,f)=>add(mul(a,1-f),mul(b,f));
const sides=[-1,1];
const ink='152436', seam='243648', shadow='0d1a27', rubber='202532', tread='303645',
  rim='a9bec7', alloy='657b8d', paper='fff1d1', gold='f6ae49', light='fff7cb',
  glow='6ff6ff', red='ff5347', glass='11435a', sky='20637c', darkGlass='103047';
const metals=new Set([rim,alloy,gold,'bc7343','efc77f','bcced5']);
const windows=new Set([glass,sky,darkGlass,'1f6386','1299bd','2b8199','583a82']);
const lamps=new Set([light,glow,red,'ffc551','ff9663','ffa576']);
function style(c) {
  if(lamps.has(c)) return [0.24,0.08,0.85];
  if(windows.has(c)) return [0.16,0.34,0];
  if(metals.has(c)) return [0.31,0.64,0];
  if([tread,rubber,shadow].includes(c)) return [0.88,0,0];
  return [0.44,0.17,0];
}
function build(id,lod='near') {
  const item=catalogue.find(v=>v.id===id);
  if(!item || !['near','far'].includes(lod)) throw new RangeError('Unknown F29 art ID or LOD');
  const fine=lod==='near', mats=new Map();
  let pose=p=>p;
  function at(x,y,z,rx,ry,rz,fn){
    const outer=pose, a=cos(rx),b=sin(rx),c=cos(ry),d=sin(ry),e=cos(rz),f=sin(rz);
    pose=([u,v,w])=>{
      const X=u*e-v*f,Y=u*f+v*e,Z=c*w-d*X;
      return outer([x+c*X+d*w,y+a*Y-b*Z,z+b*Y+a*Z]);
    };
    fn(); pose=outer;
  }
  function tri(a,b,c,paint,n1,n2,n3) {
    const n=cross(sub(b,a),sub(c,a));
    if(dot(n,n)<1e-16) return;
    if(!mats.has(paint)) mats.set(paint,{hex:paint,style:style(paint),p:[],n:[]});
    const m=mats.get(paint),flat=unit(n);
    m.p.push(...a,...b,...c);m.n.push(...(n1||flat),...(n2||flat),...(n3||flat));
  }
  // CCW station rings. A band may have a palette function per facet.
  function skin(stations,paints,smooth=false,cap=true) {
    const rings=stations.map(r=>r.map(pose)),count=rings[0].length;
    const paint=(k,j)=>typeof paints==='function'?paints(k,j):Array.isArray(paints)?paints[k]:paints;
    for(let k=0;k<rings.length-1;k++){
      const a=rings[k], b=rings[k+1];
      const normals=r=>r.map((p,j)=>unit(cross(sub(r[(j+1)%count],r[(j+count-1)%count]),sub(b[j],a[j]))));
      const A=smooth&&normals(a),B=smooth&&normals(b);
      for(let j=0;j<count;j++){
        const t=(j+1)%count,c=paint(k,j);
        tri(a[j],a[t],b[t],c,A&&A[j],A&&A[t],B&&B[t]);
        tri(a[j],b[t],b[j],c,A&&A[j],B&&B[t],B&&B[j]);
      }
    }
    if(cap) for(let j=1;j<count-1;j++){
      const a=rings[0],b=rings[rings.length-1];
      tri(a[0],a[j+1],a[j],paint(0,0));
      tri(b[0],b[j],b[j+1],paint(rings.length-2,0));
    }
  }
  // Each profile row specifies depth, half width, sill, roof and chamfer.
  function loft(rows,colors) {
    skin(rows.map(([z,w,b,t,bevel=.08])=>{
      const r=min(bevel,w*.86,(t-b)*.46);
      return [[w,b+r,z],[w,t-r,z],[w-r,t,z],[r-w,t,z],[-w,t-r,z],[-w,b+r,z],[r-w,b,z],[w-r,b,z]];
    }),colors);
  }
  function box(x,y,z,w,h,l,c,b=.04) {
    if(!fine||b===0){
      skin([z-l/2,z+l/2].map(d=>[[x+w/2,y-h/2,d],[x+w/2,y+h/2,d],[x-w/2,y+h/2,d],[x-w/2,y-h/2,d]]),c);
      return;
    }
    const r=min(b,w*.23,h*.23,l*.23);
    at(x,y,z,0,0,0,()=>loft([[-l/2,w/2-r,-h/2+r,h/2-r,r*.3],[-l/2+r,w/2,-h/2,h/2,r],[l/2-r,w/2,-h/2,h/2,r],[l/2,w/2-r,-h/2+r,h/2-r,r*.3]],c));
  }
  function circle(rows,c,n=fine?24:12,smooth=true) {
    skin(rows.map(([z,r,r2=r])=>Array.from({length:n},(_,j)=>[r*cos(TAU*j/n),r2*sin(TAU*j/n),z])),c,smooth);
  }
  function disc(x,y,z,r,depth,c,n=fine?20:8) {
    at(x,y,z,0,0,0,()=>circle([[-depth/2,r],[depth/2,r]],c,n));
  }
  function up(x,y,z,rows,c,n,smooth) {
    at(x,y,z,-PI/2,0,0,()=>circle(rows,c,n,smooth));
  }
  function poly(points,d,c){
    const area=points.reduce((s,[x,y],j)=>{const q=points[(j+1)%points.length];return s+x*q[1]-y*q[0]},0);
    if(area<0) points=points.slice().reverse();
    skin([-d/2,d/2].map(z=>points.map(([x,y])=>[x,y,z])),c);
  }
  function flank(x,zy,w,c) {
    at(x,0,0,0,PI/2,0,()=>poly(zy.map(([z,y])=>[-z,y]),w,c));
  }
  function bar(a,b,w,c,h=w){
    const [dx,dy,dz]=sub(b,a),m=mix(a,b,.5),l=Math.hypot(dx,dy,dz);
    // Use local Z as the long axis, with a stable orthogonal pair.
    const dir=unit([dx,dy,dz]), X=mul(unit(cross(abs(dir[1])>.985?[0,0,1]:[0,1,0],dir)),w/2);
    const Y=mul(unit(cross(dir,X)),h/2);
    skin([a,b].map(p=>[sub(add(p,X),Y),add(add(p,X),Y),add(sub(p,X),Y),sub(sub(p,X),Y)]),c);
  }
  function line(points,w,c){for(let i=1;i<points.length;i++)bar(points[i-1],points[i],w,c)}
  function wheel(x,z,r,width,accent,y=r,details=true) {
    const s=Math.sign(x)||1;
    at(x,y,z,0,s*PI/2,0,()=>{
      const d=width/2;
      circle(fine?[[-d,.82*r],[-.75*d,r],[.75*d,r],[d,.84*r]]:[[-d,r],[d,r]],rubber,fine?24:12);
      disc(0,0,d,r*.63,.045,fine?alloy:accent);
      if(!fine) return;
      disc(0,0,d+.028,r*.54,.026,ink);
      disc(0,0,d+.05,r*.29,.03,accent,12);
      disc(0,0,d+.069,r*.145,.016,rim,12);
      if(!details)return;
      for(let j=0;j<8;j++)at(0,0,0,0,0,TAU*j/8,()=>{
        box(0,r*.416,d+.047,r*.12,r*.207,.024,rim,0);
        box(0,r*.725,d+.006,r*.14,r*.044,.013,tread,0);
      });
      for(let j=0;j<24;j++)at(0,0,0,0,0,TAU*(j+.5)/24,()=>{
        at(0,r*.986,0,0,.14,0,()=>box(0,0,0,.165*r,.028*r,width*.72,tread,0));
      });
    });
  }
  function belt(x,z,r,len,w,accent,nw=3) {
    const s=Math.sign(x),D=len/2-r;
    at(x,r,z,0,s*PI/2,0,()=>{
      const steps=fine?8:4,outline=[];
      for(const side of [1,-1])for(let i=0;i<=steps;i++){
        const a=PI*i/steps-PI/2;outline.push([side*(D+r*cos(a)),side*r*sin(a)]);
      }
      poly(outline,w,rubber);
      if(!fine)return;
      at(0,0,w/2+.004,0,0,0,()=>poly(outline.map(([x,y])=>[x*.928,y*.77]),.014,shadow));
      const n=Math.ceil(2*D/.17);
      for(const t of sides){
        for(let j=0;j<n;j++)box(-D+(j+.5)*2*D/n,t*(r-.008),0,2*D/n*.76,.016,w+.024,tread,0);
        for(let j=0;j<steps;j++)at(t*D,0,0,0,0,PI*(j+.5)/steps+(t===1?0:PI),()=>box(0,-r+.008,0,.28*r,.022,w+.024,tread,0));
      }
    });
    for(let k=0;k<(fine?nw:2);k++)wheel(x+s*.021,z-D+2*D*k/((fine?nw:2)-1),min(r*.71,D/(nw-1)*.97),w+.018,accent,r,false);
  }
  // Stepped framed glazing, with different side/front pane treatments.
  function canopy(x,b,z,w,h,l,color,top=.73) {
    at(x,b,z,0,0,0,()=>{
      const low=w*.5, high=low*top, a=-l*.5, f=l*.5;
      const rows=[[a,low*.89,0,h*.58,.11],[a+l*.17,low*.95,0,h*.93,.13],
        [a+l*.57,high+.04,0,h,.13],[f-l*.13,low*.92,0,h*.52,.12],[f,low*.79,0,h*.2,.075]];
      loft(rows,(k,j)=>j>=5&&j<=7?ink:j===2?(k===1?sky:glass):j===0||j===4?darkGlass:glass);
      box(0,h*.978,a+l*.385,high*2+.13,h*.13,l*.47,color,.06);
      box(0,.022,0,w*.985,.09,l+.026,ink);
      if(fine){
        for(const s of sides){
          box(s*(low*.787),.018,f-.104,.108,.041,.14,alloy,.008);
        }
      }
      if(fine) {
        for(const j of [1,2]){
          const [d,u,v,t,r]=rows[j];
          for(const s of sides){
            line([[s*(u+.008),.018,d],[s*(u+.008),t-r,d],[s*(u-r),t+.009,d],[0,t+.009,d]],.044,ink);
          }
        }
        for(const s of sides){
          line([[s*(high-.085),h+.013,a+l*.57],[s*(low*.92-.12),h*.52+.012,f-l*.13],[s*(low*.79-.075),h*.2+.012,f]],.039,color);
          box(s*(low+.02),h*.39,0,.095,.126,.22,color);
          box(s*(low-.046),h*.32,0,.2,.034,.042,rim,0);
          box(s*high*.77,h*1.066,a+l*.385,.055,.04,l*.38,rim,0);
        }
        line([[0,h+.016,a+l*.57],[0,h*.52+.01,f-l*.13],[0,h*.2+.01,f]],.026,ink);
      }
    });
  }
  function lampsAt(z,y,w,back=false){
    const dir=back?-1:1;
    for(const s of sides){
      box(s*w,y,z,.315,.162,.098,ink);
      box(s*w,y,z+.054*dir,.248,.092,.045,back?red:light,.014);
      if(fine) box(s*(w+.184),y,z,.055,.106,.073,'ffc551',.008);
    }
  }
  function chevron(x,y,z,w,h,c=paper){
    for(const s of sides)at(x,y,z,0,0,0,()=>poly([[0,h*.52],[s*w,.06*h],[s*w,-.37*h],[0,.08*h]],.022,c));
  }
  function panel(s,x,y,z,h,l,c,trim,n=4) {
    box(s*x,y,z,.083,h,l,c);
    if(!fine)return;
    box(s*(x+.045),y,z,.029,h*.76,l*.83,ink,.01);
    for(let j=0;j<n;j++)
      at(s*(x+.069),y,z+l*.74*((j+.5)/n-.5),-.25,0,0,
        ()=>box(0,0,0,.032,h*.55,.072,j===0?trim:alloy,.01));
    for(const t of sides)box(s*(x+.043),y+h*.31,z+t*l*.45,.032,.04,.04,rim,0);
  }
  function tail(z,y,w,trim) {
    if(!fine)return;
    at(0,y,z,0,PI,0,()=>{
      box(0,0,0,w,.274,.13,ink);
      for(const s of sides)for(let j=0;j<3;j++)
        at(s*(.172+j*.117),0,.072,0,0,-s*.32,()=>box(0,0,0,.062,.151,.025,trim,0));
      chevron(0,-.011,.083,.117,.147,light);
    });
  }
  function swift() {
    const body='d7352b', trim='ff7141', cream='ffecd0';
    loft([[-2.35,.74,.4,.85],[-1.96,1.06,.27,1.18,.18],[-.47,.96,.31,1.09,.15],
      [.86,.94,.33,1.05,.13],[2.13,.85,.36,.83],[2.53,.57,.48,.67]],body);
    loft([[-2.32,.78,.32,.5],[-1.91,1.04,.24,.5],[.4,.98,.22,.45],[2.34,.83,.32,.51],[2.56,.59,.4,.52]],ink);
    canopy(0,1,-.04,1.63,.77,2.56,cream,.81);
    box(0,1.15,-1.58,1.65,.18,.89,ink,.06);
    for(const s of sides){
      wheel(s*1.025,-1.52,.565,.42,gold);wheel(s*.985,1.55,.46,.365,body);
      box(s*1.028,.58,-.03,.157,.19,2.13,cream);
      panel(s,.998,.825,-.25,.335,1.32,body,gold,5);
      flank(s*1.011,[[-2.16,.96],[-2.23,1.12],[-1.8,1.29],[-1.02,1.24],[-.76,.98]],.484,body);
      flank(s*.99,[[.84,.813],[1.1,1.064],[1.81,1.01],[2.18,.812]],.43,cream);
      // Asymmetrically tapered feather pairs set into the rear fenders.
      at(s*.72,1.086,-.72,0,0,-s*.25,()=>{
        flank(0,[[-.76,0],[-1.99,1.61],[-1.73,1.57],[-.63,.996],[.15,0]],.135,body);
        flank(s*.072,[[-1.8,1.47],[-1.67,1.46],[-.694,.894],[-.296,.4]],.025,cream);
        flank(s*.081,[[-1.72,1.328],[-1.38,1.15],[-.581,.276],[-.83,.328]],.018,trim);
        flank(0,[[-1.268,0],[-2.123,.852],[-1.79,.83],[-.83,.045]],.096,cream);
        if(fine){
          flank(-s*.076,[[-1.799,1.47],[-1.67,1.46],[-.694,.894],[-.297,.4]],.027,cream);
          flank(s*.062,[[-1.426,.242],[-1.94,.738],[-1.71,.665],[-1.254,.2]],.023,gold);
          bar([0,.993,-.63],[0,1.563,-1.73],.049,light);
        }
      });
      bar([s*.475,.95,1.284],[s*.32,.835,2.118],.112,cream,.03);
      bar([s*.32,.835,2.118],[s*.21,.684,2.512],.09,cream,.03);
      if(fine)for(let j=0;j<5;j++)box(s*.41,1.266,-1.925+.166*j,.65,.052,.079,alloy,.008);
    }
    tail(-2.35,.659,.776,cream);
    lampsAt(2.422,.641,.48);lampsAt(-2.329,.677,.538,true);
    chevron(0,.567,2.54,.19,.15,light);
  }
  function vault() {
    const body='244293', blue='406bcb', brass='efc77f', frost='bcced5';
    box(0,.53,0,1.84,.51,5.65,ink,.103);
    box(0,.805,-.275,1.792,.244,4.849,ink);
    box(0,1.057,-.155,2.16,.302,5.31,body,.072);
    box(0,1.237,-.956,2.091,.141,3.698,brass);
    loft([[.73,1.088,.762,1.523,.119],[2.413,1.08,.661,1.403,.145],[2.895,.967,.69,1.31,.12]],blue);
    canopy(0,1.365,1.84,2.03,.846,1.94,body,.84);
    tail(-2.836,.641,.99,brass);
    lampsAt(2.873,1.115,.709);lampsAt(-2.82,.696,.687,true);
    box(0,.664,2.86,2.107,.182,.23,frost);box(0,1.018,2.916,.856,.425,.077,ink);
    if(fine)for(let j=0;j<5;j++)box(0,.863+j*.077,2.962,.758,.023,.036,alloy,0);
    chevron(0,1.031,2.962,.227,.216,brass);
    for(const s of sides){
      for(const z of [-1.994,-.725,1.936])wheel(s*1.003,z,.537,.424,brass);
      panel(s,1.016,.738,.581,.55,1.153,blue,brass,5);
      box(s*1.083,1.152,-.812,.069,.056,3.639,frost);
      box(s*1.073,1.275,1.844,.098,.189,1.91,brass);
      if(fine) {
        box(s*.66,2.294,1.531,.256,.078,.375,ink);
        box(s*.66,2.347,1.531,.202,.089,.292,'ffc551');
        for(const z of [-2.612,.706])box(s*.899,1.498,z,.265,.415,.285,blue);
        for(let i=0;i<5;i++)box(s*1.091,1.266,-2.275+.629*i,.076,.107,.152,brass,0);
      }
    }
    // Large stained glass lamp, faceted into six alternating panes.
    const z=-.97,ns=fine?24:12;
    up(0,1.28,z,[[0,1.026],[.155,1.158],[.333,1.157],[.424,1.023]], [ink,blue,brass],ns,false);
    const profile=[[1.686,1.028],[1.958,1.181],[2.505,1.126],[2.936,.813],[3.163,.405]];
    up(0,0,z,profile,(i,j)=>['1299bd','2b8199','1f6386'][((i>1?1:0)+Math.floor(j/(ns/12)))%3],ns,false);
    for(let j=0;j<(fine?12:6);j++){
      const a=j*TAU/(fine?12:6);
      line(profile.map(([h,r])=>[(r+.005)*cos(a),h,z+(r+.005)*sin(a)]),fine?.053:.076,brass);
    }
    if(fine) {
      for(const [y,r] of profile.slice(1,-1))up(0,y,z,[[-.019,r+.022],[.018,r+.022]],brass,ns,false);
      for(let j=0;j<12;j++)at(0,2.242,z,0,TAU*(j+.5)/12,0,()=>{
        at(0,0,1.143,0,0,0,()=>poly([[0,-.184],[.113,0],[0,.184],[-.113,0]],.051,glow));
      });
    }
    up(0,3.144,z,[[0,.458],[.086,.444],[.151,.316],[.214,.218],[.234,.105]], [brass,body,brass,glow],ns);
  }
  function scute(){
    const jade='11806b',green='1c9a73',lime='eee15c',pine='155349';
    box(0,.635,-.145,2.243,.73,3.988,pine,.165);
    box(0,1.104,0,2.872,.307,3.93,jade,.076);
    loft([[-1.992,1.027,1.121,1.325],[-1.58,1.31,1.104,1.764,.234],
      [.594,1.225,1.082,1.627,.24],[1.835,1.042,.759,1.314,.137],[2.314,.696,.815,1.095]],jade);
    canopy(0,1.309,1.246,1.903,.637,1.644,pine,.751);
    for(const s of sides){
      for(const t of sides){
        belt(s*1.223,t*1.101,.503,2.054,.722,lime,3);
        flank(s*1.224,[[t*1.095-1.058,.933],[t*1.095-.773,1.312],[t*1.095+.585,1.31],[t*1.095+1.084,.939]],.796,pine);
        box(s*1.62,1.075,t*1.102,.056,.081,1.354,lime,.018);
      }
      panel(s,1.35,1.372,.896,.294,.892,jade,lime);
    }
    // Broad layered scutes over four separate low track pods.
    for(let i=0;i<3;i++){
      const z=-1.529+i*.757,y=1.708+.177*(1-abs(i-1)),w=1.455+.123*(1-abs(i-1));
      loft([[z-.637,w-.137,y-.413,y+.424,.364],[z-.425,w,y-.443,y+.52,.43],
        [z+.2,w-.058,y-.418,y+.297,.421],[z+.394,w-.178,y-.374,y+.087,.209]],
        (k,j)=>k===0?pine:j===2?(i===1?jade:green):j===1||j===3?jade:pine);
      for(const s of sides) {
        if(fine)bar([s*(w-.437),y+.539,z-.418],[s*(w-.009),y+.09,z-.419],.097,i===1?lime:rim,.04);
        bar([s*(w-.445),y+.525,z-.424],[s*(w-.483),y+.301,z+.205],.102,i===1?lime:rim,.032);
        if(fine){
          flank(s*(w-.02),[[z-.463,y-.237],[z-.438,y+.069],[z-.08,y-.042],[z+.182,y-.281]],.082,green);
          box(s*(w+.029),y-.095,z-.298,.047,.095,.129,lime,0);
        }
      }
      if(fine)for(let k=0;k<4;k++)bar([-.353,y+.541-.047*k,z-.408+.132*k],[.353,y+.541-.047*k,z-.408+.132*k],.063,pine,.041);
    }
    lampsAt(2.326,.977,.482);lampsAt(-2.145,.833,.747,true);
    tail(-2.156,.775,1.014,lime);
    box(0,1.746,-2.177,1.403,.501,.077,pine);
    box(0,1.746,-2.221,1.181,.357,.047,ink);
    if(fine) {
      for(let j=0;j<9;j++)box(-.489+j*.122,1.745,-2.25,.047,.283,.049,alloy,.006);
      for(const s of sides)box(s*.884,1.797,-2.171,.209,.092,.041,red,.011);
    }
    box(0,.71,2.085,1.692,.188,.284,ink);chevron(0,.966,2.331,.259,.213,lime);
  }
  function span(){
    const yellow='eda520',amber='ffca40',plum='25325b';
    box(0,.643,-.183,3.224,.436,2.376,plum,.098);
    box(0,.929,-.193,3.418,.184,1.771,alloy);
    if(fine)for(let i=0;i<6;i++)box(0,1.036,-.825+i*.253,1.35,.054,.087,plum,.012);
    for(const s of sides){
      at(s*1.122,0,0,0,0,0,()=>{
        loft([[-2.013,.457,.58,1.224],[-1.485,.612,.459,1.562,.227],[.287,.614,.448,1.474,.19],
          [1.567,.549,.487,1.412,.181],[2.166,.442,.656,1.052,.147]],yellow);
        canopy(0,1.411,1.034,1.06,.634,1.505,plum,.81);
        box(0,.686,2.117,.947,.211,.328,plum);
        box(0,.885,2.155,.695,.169,.093,ink);
        box(0,.892,2.216,.513,.087,.043,light);
        box(0,1.032,-2.013,.738,.261,.075,plum);
        box(0,1.032,-2.054,.618,.132,.048,red);
        box(0,.698,-1.981,.943,.129,.165,plum);
        if(fine)for(const q of sides)box(q*.218,.699,-2.066,.154,.066,.04,rim,.01);
        box(0,1.5,-1.376,.983,.248,.881,plum);
        if(fine) {
          for(let i=0;i<4;i++)box(0,1.643,-1.671+i*.157,.793,.084,.079,alloy,.012);
          chevron(0,1.047,2.173,.142,.085,paper);
        }
      });
      for(const t of sides)wheel(s*1.611,t*1.277,.705,.492,yellow);
      panel(s,1.736,.953,-.001,.618,.903,plum,amber,4);
      box(s*1.595,1.49,-.463,.283,.155,2.349,amber);
    }
    // Arch bridge with an open centre and coloured clerestory.
    const verts=(x,y)=>[x,y,-.512];
    const paths=[[-1.161,1.381],[-1.193,2.16],[-.935,2.693],[-.449,3.01],[.449,3.01],[.935,2.693],[1.193,2.16],[1.161,1.381]];
    const colors=['ef6c3d','ffc551','fff7cb','6ff6ff','59c2bb','529bda','6155bc'];
    for(let i=0;i<7;i++){
      const a=verts(...paths[i]),b=verts(...paths[i+1]);
      const d=sub(b,a),L=Math.hypot(...d);
      at(...mix(a,b,.5),0,0,Math.atan2(d[1],d[0]),()=>{
        box(0,0,0,L+.101,.415,.645,plum);
        box(0,.171,0,L+.068,.17,.728,yellow);
        for(const s of sides){
          box(0,0,s*.337,L*.886,.224,.048,colors[i]);
          if(fine)box(0,-.135,s*.333,L*.645,.035,.046,rim,0);
        }
        if(fine){
          box(0,.271,0,L*.83,.049,.386,amber,.012);
          for(const s of sides)box(0,.287,s*.251,.094,.07,.093,paper,.008);
        }
      });
    }
  }
  function ray(){
    const white='e9f0ec',blue='325989',teal='54c5df',hot='ff612c';
    loft([[-2.668,.535,.751,1.238],[-1.772,.873,.548,1.541,.204],[-.48,.957,.554,1.412,.16],
      [.85,.769,.658,1.261,.14],[2.662,.312,.749,.884,.065]],white);
    loft([[-2.534,.544,.543,.807],[-1.073,.93,.354,.744],[.553,.845,.434,.803],[2.564,.308,.632,.758]],blue);
    loft([[.656,.728,1.1,1.278],[1.355,.692,1.007,1.276],[1.774,.589,.934,1.269],[1.847,.512,.944,1.152],[2.631,.294,.786,.892,.041]],white);
    canopy(0,1.242,.568,1.454,.726,2.304,blue,.68);
    for(const s of sides){
      belt(s*.966,-1.448,.49,2.286,.64,hot,4);
      box(s*.968,1.047,-1.494,.808,.187,2.338,white);
      panel(s,1.297,1.154,-1.519,.281,1.582,blue,hot,7);
      const x=s*1.057;
      at(x,0,0,0,0,0,()=>{
        loft([[.086,.189,.117,.167],[.491,.256,0,.24],[2.505,.256,0,.216],[3.035,.216,.286,.408],[3.15,.166,.409,.491]],blue);
        loft([[.324,.229,.191,.233],[.526,.273,.19,.309],[2.465,.273,.151,.312],[3.144,.177,.441,.49]],teal);
      });
      if(fine){
        box(x,.314,1.325,.053,.042,1.93,white,0);
        bar([x,.286,2.409],[x,.466,3.031],.207,hot,.082);
      }
      bar([s*.553,.729,.662],[x,.233,.945],.201,ink);
      bar([s*.453,.779,1.548],[x,.255,1.776],.177,alloy);
      box(x,.284,1.327,.322,.219,1.223,white);
      box(x,.411,1.781,.293,.056,.234,hot,.02);
      // A folded kite roof with a broad swept, upturned hem.
      at(0,1.527,-.572,0,0,0,()=>{
        const pts=[[s*.21,.138,.514],[s*1.44,.415,-.275],[s*2.485,.754,-1.519],
          [s*1.681,.462,-1.705],[s*.274,.05,-1.438]];
        const C=[s*.966,.507,-.554];
        for(let i=0;i<5;i++){
          const a=pts[i],b=pts[(i+1)%5];
          const lower=v=>add(v,[0,-.086,0]),A=lower(a),B=lower(b);
          const surface=(p,q,r,c)=>s>0?tri(pose(p),pose(q),pose(r),c):tri(pose(q),pose(p),pose(r),c);
          surface(a,b,C,[white,teal,hot,white,blue][i]);
          surface(B,A,lower(C),blue);surface(a,A,B,blue);surface(a,B,b,blue);
          if(fine) {
            bar(a,b,.041,white);
            bar(a,C,.037,blue);
            if(i===1||i===3)bar(mix(a,C,.37),mix(b,C,.37),.068,hot);
          }
        }
        bar([s*.449,-.175,-.951],[s*.988,.461,-.562],.167,blue);
        bar([s*.211,.069,-.112],[s*.293,-.239,-.21],.191,alloy);
      });
      bar([s*.428,1.279,1.745],[s*.359,1.153,1.853],.078,hot,.05);
      bar([s*.359,1.153,1.853],[s*.227,.901,2.631],.078,hot,.049);
    }
    lampsAt(2.531,.785,.27);lampsAt(-2.654,.999,.296,true);
    box(0,1.536,-1.534,.732,.279,1.572,blue);
    if(fine)for(let i=0;i<8;i++)box(0,1.69,-2.091+.169*i,.552,.043,.072,i<2?hot:alloy,0);
  }
  function glowbug(){
    const plum='713e94',mauve='be8cdb',apricot='ffa576',blackberry='442e60';
    // One continuous wide drum and two much smaller front wheels.
    at(0,.873,-1.024,0,PI/2,0,()=>{
      circle([[-1.181,.759],[-1.052,.873],[1.052,.873],[1.181,.759]],rubber,fine?32:12);
      if(fine)for(let j=0;j<28;j++)at(0,0,0,0,0,TAU*(j+.5)/28,()=>{
        box(0,.857,0,.134,.033,2.12,tread,0);
      });
    });
    for(const s of sides){
      at(1.177*s,.873,-1.024,0,s*PI/2,0,()=>{
        disc(0,0,0,.648,.108,plum);
        disc(0,0,.057,.513,.074,mauve);
        disc(0,0,.101,.359,.046,blackberry);
        disc(0,0,.126,.205,.043,apricot);
        if(fine)for(let i=0;i<10;i++)at(0,0,0,0,0,TAU*i/10,()=>box(0,.441,.103,.072,.074,.055,ink,.01));
      });
      wheel(s*.836,1.195,.425,.419,mauve);
      flank(s*.968,[[-1.538,1.606],[-1.113,1.925],[-.251,1.657],[.372,.724],[.039,.658]],.272,plum);
      bar([s*1.122,1.766,-.721],[s*1.027,.881,.352],.106,gold);
      box(s*.856,.927,1.155,.44,.212,1.014,mauve);
      box(s*.889,.867,1.787,.216,.14,.121,light);
    }
    loft([[-.452,.74,.87,1.981,.217],[.133,.961,.586,1.671,.239],[1.261,.913,.451,1.246,.143],[2.021,.658,.633,.967]],plum);
    loft([[.146,.784,1.282,1.764,.126],[.4,.854,1.309,2.076,.235],[.974,.785,1.277,2.123,.213],
      [1.477,.694,1.137,1.734,.213],[1.742,.548,.994,1.412,.139]],(k,j)=>j===2?sky:darkGlass);
    box(0,2.101,.692,1.309,.107,.759,mauve);
    for(const s of sides) {
      line([[s*.779,1.281,.947],[s*.793,1.911,.972],[s*.591,2.112,.969]],.068,mauve);
      line([[s*.754,1.31,.219],[s*.793,1.903,.391],[s*.661,2.084,.403]],.095,plum);
      bar([s*.613,1.222,1.611],[s*.632,1.374,1.654],.169,mauve);
    }
    box(0,.665,2.008,1.421,.211,.169,blackberry);
    lampsAt(1.988,.889,.49);lampsAt(-1.992,1.856,.681,true);
    chevron(0,.87,2.029,.242,.202,apricot);
    box(0,1.874,-1.094,2.076,.308,1.892,blackberry,.07);
    // Open flower shape around a single glowing amber jewel.
    const y=2.496,z=-1.09;
    up(0,1.967,z,[[0,.759],[.183,.871],[.291,.64]],[plum,gold],fine?16:8);
    up(0,y,z,[[-.349,.314],[-.169,.576],[.297,.591],[.722,.363],[.903,.079]],
      ['d95854','ee7859','ff9663','ffc551'],fine?12:8,false);
    for(const s of sides) {
      // The high and low petals alternate, leaving openings for the amber colour.
      at(s*.448,2.066,z,0,0,0,()=>{
        const paths=[[0,0,.637],[.52,.303,.579],[.811,.901,.394],[.956,1.613,.11],[.865,1.927,.014]];
        const wrap=(offset,paint)=>{
          const rings=paths.map(([x,h,w])=>{
            const a=s*(x+offset);
            return [[a+.073,h,w],[a+.073,h,-w],[a-.073,h,-w],[a-.073,h,w]];
          });
          skin(rings,(i,j)=>j===1||j===3?gold:paint);
        };
        wrap(0,plum);
        if(fine)for(const q of sides)line(paths.map(([x,h,w])=>[s*(x+.073),h,q*.618*w]),.044,mauve);
      });
      at(0,2.034,z,0,s>0?-PI/2:PI/2,0,()=>{
        skin([[.474,0,.526],[.787,.268,.661],[.947,.632,.378],[.988,1.024,.041]].map(([x,h,w])=>
          [[x+.069,h,w],[x+.069,h,-w],[x-.069,h,-w],[x-.069,h,w]]),[plum,mauve,plum]);
        if(fine)line([[.859,.273,0],[1.02,.633,0],[1.059,1.028,0]],.077,gold);
      });
      if(fine)for(let i=0;i<3;i++)box(s*.931,1.217,.264+.18*i,.068,.212,.09,gold,.01);
    }
  }
  [swift,vault,scute,span,ray,glowbug][item.index]();
  // Different JS engines may return tiny nonzero trig residues or negative zero.
  const clean=v=>abs(v)<1e-10?0:v;
  const groups=[...mats.values()].map(({hex,style,p,n})=>({
    hex,style,positions:Float32Array.from(p,clean),normals:Float32Array.from(n,clean)
  }));
  const low=[Infinity,Infinity,Infinity],high=[-Infinity,-Infinity,-Infinity];
  let triangles=0;
  for(const g of groups){
    triangles+=g.positions.length/9;
    g.positions.forEach((v,i)=>{const j=i%3;low[j]=Math.min(low[j],v);high[j]=Math.max(high[j],v)});
  }
  // Keep both LODs exactly tangent to the preview floor.
  for(const g of groups)for(let j=1;j<g.positions.length;j+=3)g.positions[j]-=low[1];
  high[1]-=low[1];low[1]=0;
  return {id,lod,groups,min:low,max:high,triangles};
}
globalThis[key]=Object.freeze({catalogue,build});
})();

