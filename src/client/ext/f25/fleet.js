/* F25 | Pelagic silhouettes. Original, static art. No external imports.
 * Reference frame for the art only: nose at -X, up at +Y. No world units.
 * All six profiles are drawn independently. Rings are [station, offset, radius A, radius B].
 */
(function (root, build) {
  const api = build();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else Object.defineProperty(root, 'F25Art', {value:api, configurable:true});
})(globalThis, function () {
'use strict';
const designs = [
  {
    id:'f25-cn-qinglan', country:'CN', name:'青岚', title:'Qinglan', alias:'青嵐',
    detail:'玉色弧背与长弯月尾，沿舷山纹像一幅展开的青绿长卷。',
    colors:['153d45','29646b','132332','90dcbd','f8c467','e0f5e7'],
    round:.97, crown:.73,
    body:[[-5,-.02,.04,.044],[-4.95,-.02,.25,.27],[-4.79,-.014,.46,.49],[-4.38,0,.626,.633],[-3.8,.018,.692,.694],[-2.65,.04,.717,.68],[-1.5,.06,.721,.65],[0,.074,.67,.59],[1.32,.07,.61,.53],[2.5,.034,.516,.444],[3.53,-.02,.346,.321],[4.2,-.037,.218,.19],[4.86,-.028,.113,.099],[4.98,-.023,.053,.049],[5,-.02,.012,.016]],
    sail:[[.51,-1.08,1.42,.315],[.788,-1.22,1.22,.293],[.86,-1.31,.942,.267],[1.06,-1.406,.625,.213],[1.36,-1.335,.43,.157],[1.655,-1.13,.323,.13],[1.74,-1.04,.24,.113]],
    crest:[[.06,4.08,.686,.116],[.27,4.07,.56,.092],[.6,4.27,.35,.076],[.98,4.67,.17,.047],[1.02,4.766,.06,.022]],
    fluke:[[0,4.1,.53,.116],[.41,4.15,.47,.094],[.93,4.37,.315,.062],[1.36,4.8,.13,.04],[1.39,4.9,.052,.027]],
    chin:[[-.66,4.62,.097,.024],[-.51,4.44,.177,.047],[-.16,4.12,.386,.097],[.01,4.08,.54,.122]],
    ribbons:[[-3.27,-.032,.014,.014],[-2.78,-.011,.073,.064],[-1.96,.022,.079,.078],[.4,.077,.054,.058],[.94,.105,.012,.015]]
  },
  {
    id:'f25-cn-danxia', country:'CN', name:'丹霞', title:'Danxia', alias:'丹霞号',
    detail:'朱砂色短脊，方圆相接的饱满首部，尾端收成上扬的双瓣。',
    colors:['3a2c33','984134','1b202e','fc704b','ffd47b','ffe9cb'],
    round:.77, crown:.56,
    body:[[-5,-.11,.047,.063],[-4.97,-.098,.3,.336],[-4.81,-.054,.552,.608],[-4.52,0,.684,.79],[-3.72,.04,.764,.871],[-2.45,.068,.79,.905],[-1.47,.106,.815,.905],[-.5,.144,.857,.884],[.73,.146,.859,.845],[1.34,.112,.79,.76],[2.0,.02,.611,.636],[3.0,-.081,.404,.407],[4.27,-.055,.261,.244],[4.9,-.012,.186,.148],[5,0,.116,.097]],
    sail:[[.728,-.47,1.11,.388],[1.04,-.506,1.01,.39],[1.12,-.59,.874,.356],[1.32,-.686,.77,.295],[1.46,-.732,.709,.287],[1.665,-.768,.63,.26],[1.71,-.726,.532,.22]],
    crest:[[.001,4.0,.598,.12],[.226,4.071,.558,.098],[.57,4.17,.425,.086],[.663,4.25,.353,.059]],
    fluke:[[0,4.106,.59,.14],[.42,4.096,.52,.127],[.83,3.966,.443,.076],[1.145,3.76,.28,.055],[1.23,3.71,.176,.036]],
    forks:true, step:.338,
    back:[[-3.1,.72,.041,.077],[-2.6,.743,.126,.331],[-1.1,.869,.226,.418],[.1,.925,.196,.423],[1.48,.79,.168,.347],[2.34,.441,.064,.157],[2.5,.32,.041,.083]]
  },
  {
    id:'f25-us-cascadia', country:'US', name:'卡斯卡迪亚', title:'Cascadia', alias:'卡斯卡迪亞',
    detail:'深海蓝细长艇身，靠前的高直脊与尾部短翼形成清晰的节奏。',
    colors:['1a304a','325577','101c2e','d9e6ee','ff6e49','f2f6f8'],
    round:1, crown:.59,
    body:[[-5,.055,.038,.041],[-4.952,.055,.229,.236],[-4.837,.054,.399,.392],[-4.602,.042,.521,.527],[-4.3,.026,.588,.601],[-3.7,.013,.6,.611],[-2.74,0,.59,.61],[-1,.01,.589,.611],[1.3,.019,.586,.591],[2.36,.008,.558,.52],[3.294,-.01,.44,.407],[4.32,-.022,.227,.244],[4.915,-.015,.122,.125],[5,-.015,.076,.077]],
    sail:[[.369,-2.08,.787,.243],[.596,-2.092,.714,.213],[.707,-2.166,.556,.166],[.96,-2.19,.484,.152],[1.409,-2.197,.457,.151],[1.579,-2.182,.433,.144],[1.61,-2.173,.392,.14]],
    crest:[[0,4.002,.52,.106],[.347,4.088,.346,.077],[.7,4.127,.279,.06],[.819,4.15,.254,.05]],
    chin:[[-.65,4.191,.191,.039],[-.43,4.15,.255,.052],[-.207,4.076,.366,.096],[0,4.04,.459,.118]],
    fluke:[[0,4.027,.411,.108],[.236,4.047,.37,.082],[.856,4.163,.241,.041],[.975,4.182,.216,.036]],
    back:[[-3.74,.544,.016,.046],[-3.27,.575,.075,.26],[-.53,.574,.084,.28],[1.02,.559,.065,.219],[1.55,.539,.019,.083]]
  },
  {
    id:'f25-us-emberbay', country:'US', name:'霞湾', title:'Emberbay', alias:'Ember Bay',
    detail:'奶油白水滴首，低矮后掠背冠与橙色侧弧相连，尾端向上分叉。',
    colors:['435268','dee2df','203344','ff8746','ffd26e','fff7db'],
    round:.96, crown:.83,
    body:[[-5,.096,.056,.063],[-4.924,.091,.369,.352],[-4.641,.066,.679,.682],[-4.27,.032,.818,.855],[-3.601,.011,.906,.99],[-2.62,.001,.92,.995],[-1.62,.036,.855,.945],[-.43,.066,.763,.859],[1.27,.039,.662,.726],[2.4,.016,.513,.539],[3.67,.035,.325,.39],[4.5,.053,.212,.247],[4.932,.067,.119,.129],[5,.08,.033,.072]],
    sail:[[.444,.034,1.75,.411],[.717,.145,1.622,.39],[.97,.22,1.094,.343],[1.22,.305,.713,.296],[1.335,.39,.644,.241],[1.45,.55,.477,.197],[1.476,.63,.36,.16]],
    crest:[[.015,3.96,.72,.152],[.324,4.04,.49,.109],[.65,4.332,.353,.07],[1,4.48,.272,.048],[1.164,4.49,.157,.038]],
    fluke:[[0,4.01,.633,.124],[.51,4.049,.558,.117],[.949,4.119,.421,.08],[1.309,4.235,.18,.052],[1.37,4.29,.061,.036]],
    forks:true, step:.24,
    ribbons:[[-4.32,-.351,.025,.018],[-3.64,-.32,.236,.168],[-2.784,-.328,.259,.214],[-1.06,-.342,.26,.222],[.826,-.309,.148,.142],[1.925,-.273,.024,.036]]
  },
  {
    id:'f25-ru-ladoga', country:'RU', name:'拉多加', title:'Ladoga', alias:'Ладога',
    detail:'宽扁石墨灰肩线接入双层长背。冰白色阶纹下嵌入一抹暗红。',
    colors:['303c46','55646e','30242a','cbdadf','e05548','fcf5dc'],
    round:.7, crown:.51,
    body:[[-5,-.134,.073,.096],[-4.86,-.097,.336,.51],[-4.54,-.047,.537,.811],[-4.04,-.011,.682,.974],[-3.43,.015,.737,1.05],[-2.61,.021,.757,1.09],[-.92,.024,.758,1.088],[.72,.021,.756,1.072],[1.79,.013,.724,1.021],[2.55,-.037,.625,.941],[3.36,-.064,.486,.744],[4.12,-.064,.352,.486],[4.758,-.017,.232,.261],[5,.019,.144,.17]],
    sail:[[.674,.37,1.234,.498],[1.018,.35,1.196,.443],[1.207,.117,.977,.359],[1.29,.046,.947,.329],[1.549,.045,.892,.307],[1.831,-.065,.77,.287],[1.899,-.123,.665,.249]],
    crest:[[.01,4.008,.809,.157],[.378,4.068,.666,.123],[.568,4.138,.49,.106],[.89,4.404,.318,.065],[.989,4.51,.25,.05]],
    chin:[[-.62,4.353,.233,.048],[-.369,4.197,.391,.097],[.036,4.012,.51,.149]],
    fluke:[[0,3.89,.657,.124],[.653,3.93,.56,.11],[1.06,4.01,.488,.089],[1.368,4.194,.311,.053]],
    back:[[-4.277,.524,.035,.159],[-3.54,.667,.151,.497],[-2.29,.725,.212,.648],[-.96,.729,.257,.666],[.139,.75,.316,.657],[1.64,.723,.34,.621],[2.34,.637,.359,.538],[2.71,.508,.313,.441],[3.37,.32,.116,.287],[3.6,.26,.041,.14]],
    ribbons:[[-3.77,-.014,.018,.026],[-2.13,-.045,.168,.195],[1.139,-.047,.191,.229],[2.746,-.014,.196,.183],[3.93,.024,.064,.092]]
  },
  {
    id:'f25-ru-severina', country:'RU', name:'塞维里娜', title:'Severina', alias:'Северина',
    detail:'冰蓝色弓背，前缘圆润，细尾下垂后再上翘。极光纹沿侧面展开。',
    colors:['22344d','596898','16223c','86cde0','f27566','e1f6ff'],
    round:.955, crown:.89,
    body:[[-5,-.237,.04,.066],[-4.9,-.217,.276,.318],[-4.588,-.127,.48,.581],[-4.115,-.005,.563,.699],[-3.289,.123,.651,.773],[-2.215,.227,.724,.819],[-1.471,.24,.748,.804],[-.361,.179,.74,.745],[.829,.08,.666,.671],[1.966,-.051,.526,.559],[2.838,-.169,.368,.371],[3.833,-.225,.21,.222],[4.4,-.169,.15,.186],[4.882,-.048,.121,.108],[5,.029,.051,.065]],
    sail:[[.603,-1.716,1.277,.352],[.962,-1.76,1.079,.293],[1.116,-1.634,.801,.269],[1.38,-1.443,.691,.236],[1.803,-1.148,.563,.196],[1.97,-1.007,.389,.142],[2.002,-.951,.269,.128]],
    crest:[[-.348,3.808,.681,.133],[.004,3.853,.5,.103],[.415,3.902,.371,.086],[.73,3.871,.285,.054],[.876,3.728,.142,.043]],
    chin:[[-.898,3.72,.126,.036],[-.749,3.925,.258,.053],[-.421,3.985,.348,.071],[-.207,3.92,.443,.091]],
    fluke:[[0,3.81,.59,.119],[.41,3.723,.429,.088],[.73,3.59,.318,.07],[1.032,3.423,.247,.06],[1.21,3.305,.083,.027]],
    flukeY:-.18
  }
];
const catalog = Object.freeze(designs.map(({id,country,name,title,alias,detail,colors}) =>
  Object.freeze({id,country,name,title,alias,detail,accent:'#'+colors[3]})));
function find(id){
  const d = designs.find(x=>x.id===id);
  if (!d) throw new RangeError('Unknown F25 art ID '+id);
  return d;
}
const pi=Math.PI, tau=2*pi;
const power=(v,e)=>Math.sign(v)*Math.pow(Math.abs(v)<1e-9?0:Math.abs(v),e);
const mix=(a,b,t)=>a+(b-a)*t;
function rgb(s){return [0,2,4].map(i=>parseInt(s.slice(i,i+2),16)/255)}
function lerpSet(rows,x){
  const a=rows.findIndex(t=>t[0]>=x);
  if(a<0) return rows[rows.length-1];
  if(a===0) return rows[0];
  const left=rows[a-1], right=rows[a];
  return left.map((v,i)=>mix(v,right[i],(x-left[0])/(right[0]-left[0])));
}
// Shape-preserving Hermite subdivision; do not round away a profile's extremum.
function subdivide(rows,n) {
  if(n===1)return rows;
  const slope=(i,k)=>(rows[i+1][k]-rows[i][k])/(rows[i+1][0]-rows[i][0]);
  function tangent(i,k){
    if(!i)return slope(0,k);
    if(i===rows.length-1)return slope(i-1,k);
    const u=slope(i-1,k),v=slope(i,k);
    return u*v>0?2*u*v/(u+v):0;
  }
  const out=[];
  for(let i=0;i<rows.length-1;i++) {
    let a=rows[i],b=rows[i+1],dx=b[0]-a[0];
    for(let j=0;j<n;j++) {
      const t=j/n, s=1-t;
      out.push(a.map((v,k)=>k===0?mix(v,b[k],t):
        mix(v,b[k],t*t*(3-2*t))+dx*t*s*(s*tangent(i,k)-t*tangent(i+1,k))));
    }
  }
  return out.concat([rows[rows.length-1]]);
}
function geometry(id,level='near'){
  const d=find(id), far=level==='far';
  if(!far&&level!=='near') throw new RangeError('F25 LOD must be near or far');
  const position=[],normal=[],uv=[],color=[],index=[],parts=[];
  const add=(p,n,t,col)=>{position.push(...p);normal.push(...n);uv.push(...t);color.push(...col);return position.length/3-1};
  const c=d.colors.map(rgb),white=[1,1,1];
  function cross(a,b){return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]}
  function unit(a){const n=Math.hypot(...a);return a.map(x=>x/n)}
  function diff(a,b){return a.map((v,k)=>v-b[k])}
  function loft(label,axis,rows,sides,exp,paint,offset=()=>0){
    const start=index.length, count=rows.length, from=rows[0][0], range=rows[count-1][0]-from;
    let rings=rows.map(([x,o,r,h])=>Array.from({length:sides},(_,j)=>{
      const th=tau*j/sides,p=o+r*power(Math.cos(th),exp),q=h*power(Math.sin(th),exp), shift=offset(x);
      if(axis===0) return [x,p,q+shift];
      if(axis===1) return [p,x,shift-q];
      return [p,shift+q,x];
    }));
    const ringIds=rings.map((pts,k)=>Array.from({length:sides+1},(_,j)=>{
      const x=rows[k][0],f=(x-from)/range,i=j%sides;
      const along=diff(rings[Math.min(count-1,k+1)][i],rings[Math.max(0,k-1)][i]);
      const side=diff(pts[(i+1)%sides],pts[(i+sides-1)%sides]);
      const n=unit(cross(side,along)), a=j/sides,pt=pts[i];
      let tex=[.995,.995],col=white;
      if(paint==='main')tex=[(4+2040*f)/2048,(4+1440*a)/2048];
      else if(paint==='sail')tex=[(4+2040*a)/2048,(1456+480*(1-f))/2048];
      else col=paint(f,a,pt);
      return add(pt,n,tex,col);
    }));
    for(let k=0;k<count-1;k++) for(let j=0;j<sides;j++){
      const a=ringIds[k][j],b=ringIds[k+1][j];
      index.push(a,a+1,b,b,a+1,b+1);
    }
    for(let k of [0,count-1]){
      const n=[0,0,0],p=[0,0,0];n[axis]=k?1:-1;
      rings[k].forEach(pt=>pt.forEach((v,i)=>{p[i]+=v/sides}));
      const col=paint==='main'?c[0]:paint==='sail'?c[1]:paint(k?1:0,0,p);
      const center=add(p,n,[.995,.995],col);
      const cap=rings[k].map(pt=>add(pt,n,[.995,.995],col));
      for(let j=0;j<sides;j++){
        const a=cap[j],b=cap[(j+1)%sides];index.push(center,k?a:b,k?b:a);
      }
    }
    parts.push({label,first:start,count:index.length-start});
  }
  const main=subdivide(d.body,far?1:4);
  loft('body',0,main,far?12:48,d.round,'main');
  loft('crown',1,subdivide(d.sail,far?1:3),far?10:48,d.crown,'sail');
  const small=far?6:20;
  function plumage(f){return f>.94?c[4]:f>.86?c[3]:f>.61?c[1]:c[0]}
  if(d.back) loft('mantle',0,subdivide(d.back,far?1:3),far?8:28,.71,
    (f,a)=>a<.158||a>.842?c[1]:c[0]);
  if(d.ribbons)for(const side of [-1,1]){
    const shape=d.ribbons;
    const shift=x=>{
      const [,o,r,w]=lerpSet(main,x),[,h]=lerpSet(shape,x);
      const v=Math.min(.985,Math.abs(h-o)/r);
      const rim=w*Math.pow(1-Math.pow(v,2/d.round),d.round/2);
      return side*(rim-.025);
    };
    loft('relief'+side,0,subdivide(shape,far?1:4),small,.84,
      (f,a)=>f>.86?c[0]:(a<.1||a>.9)?c[3]:c[1],shift);
  }
  for(const s of [-1,1]){
    const fluke=(s>0?d.fluke:d.fluke.slice().reverse()).map(([x,...r])=>[x*s,...r]);
    loft('petal'+s,2,subdivide(fluke,far?1:3),small,.8,
      (f)=>plumage(s>0?f:1-f),z=>(d.flukeY||0)+Math.abs(z)*(d.step||0)*.62);
  }
  for(const s of d.forks?[-1,1]:[0]) {
    loft('crest'+s,1,subdivide(d.crest,far?1:3),small,.8,plumage,
      y=>s*(.12+y*(d.step||0)));
  }
  if(d.chin)loft('curl',1,subdivide(d.chin,far?1:3),small,.86,f=>plumage(1-f));
  if(position.length/3>=65536) throw new RangeError('F25 index budget exceeded');
  return {position:new Float32Array(position),normal:new Float32Array(normal),
    color:new Float32Array(color),uv:new Float32Array(uv),index:new Uint16Array(index),parts};
}
// One authored paint atlas. All marks are flat pigment, never holes or internal parts.
// canvasFactory lets a headless art tool supply its own Canvas implementation.
function paint(id,level='near',canvasFactory=()=>document.createElement('canvas')){
  const d=find(id), ix=designs.indexOf(d), canvas=canvasFactory();
  if(level!=='near'&&level!=='far')throw new RangeError('Invalid F25 LOD');
  canvas.width=canvas.height=level==='near'?2048:512;
  const k=canvas.getContext('2d',{alpha:false}), [base,top,low,mark,edge,paper]=d.colors.map(s=>'#'+s);
  const ink='#071423', silver='#c6e8ed';
  k.scale(canvas.width/2048,canvas.height/2048);
  function rect(x,y,w,h,fill,alpha=1){k.globalAlpha=alpha;k.fillStyle=fill;k.fillRect(x,y,w,h);k.globalAlpha=1}
  function path(pts,fill,width=0,alpha=1){
    k.globalAlpha=alpha;k.beginPath();
    for(let i=0;i<pts.length;i++){
      const t=pts[i];
      if(t.length===6)k.bezierCurveTo(...t);
      else if(t.length===4)k.quadraticCurveTo(...t);
      else if(i===0)k.moveTo(...t);else k.lineTo(...t);
    }
    if(width){k.lineJoin='round';k.lineWidth=width;k.strokeStyle=fill;k.stroke()}
    else {k.fillStyle=fill;k.fill()}
    k.globalAlpha=1;
  }
  function circle(x,y,r,col,alpha=1){k.beginPath();k.arc(x,y,r,0,tau);k.globalAlpha=alpha;k.fillStyle=col;k.fill();k.globalAlpha=1}
  function star(cx,cy,r,n,col){
    path(Array.from({length:2*n},(_,j)=>{
      const a=j*pi/n,r1=(j%2?.4:1)*r;return [cx+Math.sin(a)*r1,cy-Math.cos(a)*r1]
    }),col)
  }
  function text(str,x,y,size,col,flip){
    k.save();k.translate(x,y);if(flip)k.scale(-1,1);
    k.font='bold '+size+'px Arial, sans-serif'; k.fillStyle=col;
    k.textAlign='center';k.textBaseline='middle';k.fillText(str,0,0);k.restore();
  }
  let seed=(ix+1)*2967;
  const rand=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296};
  function emblem(cx,cy,r){
    k.save();k.translate(cx,cy);k.scale(r,r);
    if(d.country==='CN'){
      circle(0,0,.94,edge);
      path([[-1,.15],[-.52,.36],[.22,-.74],[.01,-.08],[1,.12],[1,.47],[-1,.62]],base);
      path([[-1.1,.56],[-.7,.8,.88,.14,1.21,.44]],paper,.09);
    }else if(d.country==='US'){
      star(0,0,.92,5,paper);
      for(let s of [-1,1])for(let a=0;a<3;a++)rect(s*.93,-.27+a*.22,s*(.85-a*.18),.134,a===1?edge:paper)
    }else {
      for(let s=0;s<3;s++)path([[-1,s*.47-.15],[0,s*.47-.92],[1,s*.47-.15],[1,s*.47+.2],[0,s*.47-.57],[-1,s*.47+.2]],[paper,mark,edge][s]);
    }
    k.restore();
  }
  function motif(){
    if(ix===0){
      path([[70,416],[358,442,514,387,875,377],[1336,373,1425,236,1895,319],[1680,335,1537,445,1272,454],[672,478,242,476,70,416]],mark,0,.77);
      path([[117,451],[923,547,1110,369,1702,291]],edge,5);
      for(let j=0;j<3;j++){
        const a=815+j*145;
        path([[a,368],[a+184,236-j*7],[a+242,275],[a+323,245],[a+482,333],[a+257,295],[a+204,331],[a+194,267]],mark,0,.5+j*.15);
      }
      circle(1336,204,34,edge);
    }else if(ix===1){
      path([[40,427],[661,483,1007,354,1272,223],[1500,110,1761,140,2025,166],[1811,172,1621,161,1319,307],[985,489,491,514,40,427]],mark);
      for(let j=0;j<3;j++)path([[239,464+j*14],[1304,547+j*12,1169,147+j*56,1882,147+j*25]],j===1?edge:paper,4+j,.75);
      for(let j=0;j<3;j++)path([[501+j*77,131],[533+j*77,131],[636+j*77,329],[604+j*77,329]],edge,0,.76);
    }else if(ix===2){
      rect(-9,349,2070,29,mark);rect(-9,390,2070,6,edge);
      path([[910,349],[1094,349],[1259,188],[1714,188],[1683,218],[1281,218],[1114,378],[910,378]],mark);
      for(let s=0;s<3;s++)path([[1356+s*91,275],[1414+s*91,275],[1354+s*91,339],[1296+s*91,339]],s===1?edge:paper);
      rect(332,0,14,440,edge);rect(358,0,5,430,mark);rect(1775,0,23,720,edge);
    }else if(ix===3){
      path([[-10,295],[492,304,637,321,996,281],[1419,230,1585,84,2055,120],[2055,-5],[-10,-5]],top);
      path([[-10,305],[604,314,985,313,1455,181],[1641,127,1761,98,2050,108],[2050,180],[1790,147,1519,220,1343,264],[785,398,435,336,-10,323]],mark);
      path([[-5,350],[1153,454,1501,135,2052,211]],edge,6);
      for(let j=0;j<3;j++)path([[1337+j*53,340],[1366+j*53,332],[1292+j*53,449],[1267+j*53,450]],j===0?mark:paper);
      rect(257,0,64,300,mark);rect(333,0,10,300,base);
    }else if(ix===4){
      rect(-8,384,2060,335,'#692e32');
      rect(-8,370,2060,24,ink);rect(-8,363,2060,5,paper);
      path([[152,175],[776,175],[870,254],[1674,254],[1729,319],[846,319],[743,222],[196,222]],mark,0,.91);
      path([[99,158],[775,158],[873,238],[1615,238]],edge,6);
      for(let i=0;i<5;i++)rect(1129+i*59,250,22,74,base);
      rect(1555,-4,17,245,mark);rect(1591,-4,45,245,edge);
    }else{
      path([[-8,448],[302,460,753,335,920,293],[1114,235,1428,111,1922,274],[1375,174,1006,494,527,495],[69,469]],mark,0,.9);
      for(let i=0;i<6;i++)path([[379+i*44,457+i*9],[1017+i*56,451-i*24,1176,82+i*33,1907,228+i*23]],i%2?paper:top,i===1?11:5,.78);
      for(let j=0;j<9;j++) star(960+rand()*542,128+rand()*75,8+rand()*9,4,paper);
    }
  }
  rect(0,0,2048,2048,'white');
  for(let side=0;side<2;side++){
    k.save();k.translate(4,side?1444:4);if(side)k.scale(1,-1);
    k.beginPath();k.rect(-4,-4,2048,724);k.clip();
    const bg=k.createLinearGradient(0,0,0,720);
    [[0,top],[.28,top],[.5,base],[.64,base],[.646,low],[1,low]].forEach(([a,b])=>bg.addColorStop(a,b));
    rect(-5,-6,2060,740,bg);
    rect(-5,435,2060,8,ink,.52);
    motif();
    // Countershading, fine staggered enamel panels and ink registration marks.
    for(let j=0;j<8;j++){
      const y=j*93;
      for(let x=-34-(j%2)*71;x<2045;x+=144) {
        rect(x,y,143,92,rand()>.5?ink:paper,rand()*.044);
        rect(x,y,1.9,93,ink,.27);rect(x+2,y,1.4,93,paper,.17);
        if(j<4){rect(x+8,y+8,8,2.3,ink,.46);rect(x+18,y+8,2.4,2.3,ink,.46)}
      }
      rect(-6,y,2060,1.6,ink,.22);rect(-6,y+2,2060,1.4,paper,.14);
    }
    for(const n of [142,392,786,1326,1642,1860]){
      rect(n,0,5,720,ink,.47);rect(n+5,0,2,720,silver,.48)
    }
    rect(-5,-5,2060,61,ink,.34);
    rect(-5,57,2060,3,mark,.75);rect(-4,64,2060,2,silver,.4);
    for(let j=0;j<36;j++) rect(167+j*47,38,j%4===0?22:7,4,mark,.78);
    for(let j=0;j<13;j++)rect(1439+j*14,490,6,j%4===0?25:11,paper,.64);
    const y=ix===3?181:(ix===4?284:278);
    if(ix===3){circle(441,y,51,base);emblem(441,y,28)}else emblem(269,y,33);
    if(ix!==3&&ix!==4)text('0'+(ix+1),464,ix===0?250:283,56,paper,side);
    for(let j=0;j<1600;j++)rect(rand()*2028,rand()*710,1+rand()*18,1+rand()*1.4,rand()>.5?ink:paper,.09);
    rect(-4,-6,11,740,base);rect(2033,-6,15,740,base);
    k.restore();
  }
  // Crown painted like a glazed enamel miniature. The wrap band is opaque.
  k.save();k.translate(4,1456);
  rect(-4,-9,2048,498,top);
  rect(-4,0,2048,45,base);
  rect(-4,39,2048,8,edge);
  rect(-4,64,2048,67,ink);
  rect(-4,68,2048,5,silver,.72);
  rect(-4,78,2048,19,'#55828e',.62);
  rect(-4,128,2048,9,mark);
  rect(-4,349,2048,138,base);
  rect(-4,399,2048,89,ink,.36);
  for(let j=0;j<32;j++){
    rect(j*63.75-5,64,11,65,base);rect(j*63.75-4,64,1.6,65,paper,.35);
    if(j%4===0)rect(j*63.75,139,2,351,ink,.27);
  }
  for(let j=0;j<=2;j++){
    let x=j*1020;
    rect(x-93,137,186,211,mark);rect(x-37,137,74,211,edge);
  }
  for(let j=0;j<2;j++) {
    const x=510+j*1020;
    rect(x-196,174,392,149,base,.84);
    text('0'+(ix+1),x,249,119,paper,false);
    rect(x-128,292,256,6,edge);
    for(let s of [-1,1]) rect(x+s*266-23,202,46,137,mark);
  }
  k.restore();
  return canvas;
}

// Consumer owns the returned mesh. No side effects on scene, camera or registry.
function makeThree(T,id,level='near',factory){
  const {index,position,uv,color,normal}=geometry(id,level);
  const geo=new T.BufferGeometry();
  for(const [n,a] of Object.entries({position,normal,uv,color}))
    geo.setAttribute(n,new T.BufferAttribute(a,n==='uv'?2:3));
  geo.setIndex(new T.BufferAttribute(index,1));geo.computeBoundingSphere();
  // Colors here were authored in sRGB. Three expects linear vertex color.
  for(let i=0;i<color.length;i++)color[i]=color[i]<=.04045?color[i]/12.92:((color[i]+.055)/1.055)**2.4;
  const texture=new T.CanvasTexture(paint(id,level,factory));
  texture.flipY=false;texture.colorSpace=T.SRGBColorSpace;texture.needsUpdate=true;
  const mat=new T.MeshStandardMaterial({vertexColors:true,map:texture,metalness:.24,roughness:.44});
  const mesh=new T.Mesh(geo,mat);
  mesh.name=id+'-'+level; mesh.rotation.y=-Math.PI/2;
  return mesh;
}
function disposeThree(mesh){
  mesh.material.map.dispose();mesh.material.dispose();mesh.geometry.dispose();
}
return Object.freeze({catalog,geometry,paint,makeThree,disposeThree});
});

