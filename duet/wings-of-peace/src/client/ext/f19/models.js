/* F19 | 1937 • miniature gallery. Static, arbitrary art units, +Z faces forward.
 * The independent mesh builder has no imports or application state.
 * Usage: F19.build(id, "near" | "far", optionalKi15Panels).
 */
(function(scope){
'use strict'
const items=[
 ['hawk','霍克 III','Curtiss Hawk III','双翼之间的交叉细线、短粗的深绿机首和蓝白条纹尾面。','墨绿织物',0x405b45,0xaeb9ad],
 ['gamma','伽马 2E','Northrop Gamma 2E','银色圆鼻与后移的长座舱之间留出一段平直的背线，翼下有两只水滴形轮罩。','雾银蒙皮',0xaab8b9,0xb1bfc6],
 ['martin','马丁 139WC','Martin 139WC','宽圆的翼根接着两只短舱。沿机背可以看到三段各自成形的玻璃穹顶。','灰橄榄漆',0x617056,0xb9bdae],
 ['s72','萨伏亚 S.72','Savoia-Marchetti S.72','上置长翼架在方正的机身上。两侧的圆形短舱下垂，与中间的机鼻形成三点。','苔绿机身',0x536553,0xabae9e],
 ['a5m','三菱 A5M','Mitsubishi A5M','红色尾帽，金属亮面，低矮的敞舱。短小的轮罩与圆翼尖遥相呼应。','铝银与朱红',0xc3caca,0xb8c2c4],
 ['g3m','三菱 G3M','Mitsubishi G3M','深绿与褐色的斑块跨过长翼，细长机身在两片分开的垂尾之间收尖。','松绿褐斑',0x3f5b4c,0xaaa996],
 ['e8n','中岛 E8N','Nakajima E8N','长主浮筒居中，两侧各悬一只短浮筒。抬高视角可以看到上下翼的宽度差。','海灰与赤尾',0x99a8a4,0xbcc4bd],
 ['ki15','三菱 Ki-15','Mitsubishi Ki-15-I','长条形分格舱盖延续到后背。两只轮罩的外皮改自 riktov 的公开模型。','青灰涂层',0x98aba5,0xc2c9bf]
].map(([key,zh,name,caption,finish,paint,under],i)=>Object.freeze({
  id:'f19-'+key,key,zh,name,caption,finish,paint,under,region:i<4?'中国':'日本',number:String(i+1).padStart(2,'0')}))
Object.freeze(items)
const {hypot,sin,cos,PI,abs,max,min,pow,sqrt}=Math, tau=2*PI, signs=[-1,1]
const red=0xb22e27, wine=0x942922, blue=0x183f84, cream=0xf9f3db, coal=0x19222b,
  steel=0x879399, rim=0xd3c7a8, amber=0xe0a944, pane=0x254b5f, line=0x48565a
const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i])
const mul=(a,k)=>a.map(x=>x*k), dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const unit=v=>mul(v,1/(hypot(...v)||1))
const rgb=c=>[(c>>16)/255,((c>>8)&255)/255,(c&255)/255]
const mix=(a,b,f)=>a.map((x,i)=>x+(b[i]-x)*f)
function shade(c,f){if(c===-1)return c;return rgb(c).map(a=>min(255,Math.round(a*255*f))).reduce((a,v)=>a*256+v,0)}
function lookup(rows,x) {
  const i=rows.findIndex(r=>r[0]>=x)
  if(i===0)return rows[0]
  if(i<0)return rows[rows.length-1]
  const a=rows[i-1],b=rows[i]
  return mix(a,b,(x-a[0])/(b[0]-a[0]))
}
function build(id,lod='near',panels){
  const item=items.find(a=>a.id===id)
  if(!item||!['near','far'].includes(lod))throw new Error('Unknown F19 exhibit or level')
  const detail=lod==='near', p=item.paint, under=item.under, type=item.key, cn=item.region==='中国'
  if(type==='ki15' && !panels)throw new Error('Include ki15-panels.js for Ki-15')
  const data=[], sides=detail?28:10, sections=detail?18:8
  const mottled=type==='g3m', alloy=type==='a5m'||type==='gamma'
  const enamel=alloy ? .52:.2, seam=shade(p,.65), edge=shade(p,1.22)
  function tri(a,b,c,color,shine=.2,N){
    if(color===-1&&!N)color=p
    if(color===-1) {
      // Clip the painted patches against each face to avoid a stepped pattern.
      const polygon=[a,b,c].map((v,i)=>{
        const [x,y,z]=v
        return {v,n:N[i],k:cos(z*3.3+x*1.28)+.53*sin(x*2.6-z*1.4)+.4*sin(x*4.6+z*3.2+y*3)-.31}
      })
      for(const s of signs) {
        let out=[]
        for(let i=0;i<3;i++){
          const A=polygon[i],B=polygon[(i+1)%3]
          if(A.k*s>=0)out.push(A)
          if((A.k*s>=0)!==(B.k*s>=0)){
            const f=A.k/(A.k-B.k)
            out.push({v:mix(A.v,B.v,f),n:unit(mix(A.n,B.n,f))})
          }
        }
        for(let i=1;i<out.length-1;i++){
          const P=[out[0],out[i],out[i+1]]
          tri(P[0].v,P[1].v,P[2].v,s===1?0x815c42:p,shine,P.map(x=>x.n))
        }
      }
      return
    }
    const dir=cross(sub(b,a),sub(c,a))
    if(hypot(...dir)<1e-9)return
    const n=unit(dir), col=rgb(color)
    if(!N)N=[n,n,n]
    if(dot(dir,N[0])<0){[b,c]=[c,b];N=[N[0],N[2],N[1]]}
    data.push(...a,...N[0],...col,shine,...b,...N[1],...col,shine,...c,...N[2],...col,shine)
  }
  // Sweep rows of closed, hand-shaped sections with shared vertex normals.
  function wrap(rows,count,point,color,shine=.2,faceted=false){
    const rings=rows.map((r,i)=>Array.from({length:count},(_,j)=>point(r,j*tau/count,i)))
    const normals=rings.map((ring,i)=>ring.map((v,j)=>{
      const across=sub(ring[(j+1)%count],ring[(j+count-1)%count])
      const along=sub(rings[min(i+1,rows.length-1)][j],rings[max(0,i-1)][j])
      let n=unit(cross(across,along))
      if(dot(n,sub(v,ring[(j+count/2)%count]))<0)n=mul(n,-1)
      return n
    }))
    for(let i=1;i<rows.length;i++)for(let j=0;j<count;j++){
      const u=(j+1)%count,a=rings[i-1][j], b=rings[i-1][u], c=rings[i][u],d=rings[i][j]
      const col=typeof color==='function'?color(i-1,(j+.5)*tau/count,mix(a,c,.5)):color
      const A=normals[i-1][j], B=normals[i-1][u], C=normals[i][u],D=normals[i][j]
      tri(a,b,c,col,shine,faceted?null:[A,B,C]);tri(a,c,d,col,shine,faceted?null:[A,C,D])
    }
    for(let i of [0,rings.length-1]){
      const ring=rings[i], center=mix(ring[0],ring[count/2],.5)
      const colorEnd=typeof color==='function'?color(i?i-1:0,0,center):color
      for(let j=0;j<count;j++)tri(center,ring[j],ring[(j+1)%count],colorEnd,shine)
    }
  }
  function ell(x,y,z,w,h,d,c,sh=.25,n=detail?16:8){
    const rows=Array.from({length:n/2+1},(_,i)=>PI*(i*2/n-.5)*.994)
    wrap(rows,n,(v,a)=>[x+w*cos(v)*cos(a),y+h*cos(v)*sin(a),z+d*sin(v)],c,sh)
  }
  function rod(a,b,r,c,sh=.26,r2=r,n=detail?6:4){
    const v=unit(sub(b,a)),u=unit(cross(v,abs(v[0])<.8?[1,0,0]:[0,1,0])),w=cross(v,u)
    wrap([0,1],n,(i,t)=>add(i?b:a,mul(add(mul(u,cos(t)),mul(w,sin(t))),i?r2:r)),c,sh)
  }
  function stroke(points,r,c,sh=.28){
    if(detail)for(let i=1;i<points.length;i++)rod(points[i-1],points[i],r,c,sh,r,4)
  }
  const path=(count,fn)=>Array.from({length:count+1},(_,j)=>fn(j/count))
  // A painted disc projected onto a curved surface. The twelve white rays are
  // built into the mesh so the viewer needs no decal images or fonts.
  function badge(project,scale,side=false){
    const ring=(r,depth,n,color)=>{
      for(let i=0;i<n;i++){
        let a=tau*i/n, b=tau*(i+1)/n
        const m=side?(detail?5:3):1, pt=(rad,t)=>project(r*rad*cos(t),r*rad*sin(t),depth)
        for(let j=1;j<=m;j++){
          const A=pt((j-1)/m,a),B=pt(j/m,a),C=pt(j/m,b),D=pt((j-1)/m,b)
          tri(A,B,C,color,.12);if(j>1)tri(A,C,D,color,.12)
        }
      }
    }
    if(!cn){ring(scale,.012,detail?36:14,red);return}
    ring(scale,.011,detail?36:14,blue)
    if(detail)for(let k=0;k<12;k++){
      const v=k*tau/12,T=(t,r)=>project(scale*r*cos(t),scale*r*sin(t),.022)
      tri(T(v-.235,.463),T(v,.852),T(v+.235,.463),cream,.13)
    }
    ring(scale*.399,.026,detail?24:10,cream)
  }
  function paint(base){
    return mottled&&base===p ? -1 : base
  }
  function shell(rows,base=p,x=0,square=1,trim=true,bottom=under,sh=enamel) {
    const power=t=>Math.sign(t)*pow(abs(t),square)
    const point=([z,y,w,h],a,k=0)=>[x+(w+k)*power(cos(a)),y+(h+k)*power(sin(a)),z]
    const palette=(i,a,[X,Y,Z])=>sin(a)<-.56?bottom:shade(paint(base),!detail?1:[1,.979,1.016,.99][i%4])
    wrap(rows,sides,(r,a)=>point(r,a),palette,sh)
    if(trim&&detail)for(let j=1;j<rows.length-1;j++){
      const r=rows[j]
      if(r[2]<.12)continue
      const g=r[0]+.008
      wrap([r,[g,...r.slice(1)]],sides,(row,t)=>point(row,t,.002),shade(base,.69),.19)
    }
    const hull=(z,a,k)=>point(lookup(rows,z),a,k)
    if(detail&&cn&&x===0&&trim&&rows.length>6){
      const z0=({hawk:-1.18,gamma:-1.763,martin:-1.991,s72:-1.36})[type]
      const v=type==='gamma'?coal:cream
      const curves={
        '0':[[[0,.1],[.18,0],[.82,0],[1,.1],[1,.9],[.82,1],[.18,1],[0,.9],[0,.1]]],
        '1':[[[.11,.79],[.53,1],[.53,0]],[[.06,0],[1,0]]],
        '2':[[[0,.86],[.14,1],[.86,1],[1,.84],[1,.66],[0,0],[1,0]]],
        '3':[[[0,.94],[.8,1],[1,.79],[.8,.53],[.41,.53],[.8,.53],[1,.28],[.8,.03],[0,.03]]],
        '4':[[[.82,0],[.82,1],[0,.3],[1,.3]]]
      }
      for(const s of signs)for(let i=0;i<2;i++){
        const at=([X,Y])=>{
          const z=z0-s*((X-.5)*.15+(i-.5)*.222)
          const [a,b]=hull(z,(Y-.49)*.887,.006)
          return [a*s,b,z]
        }
        for(let curve of curves[item.number[i]])for(let j=1;j<curve.length;j++)
          stroke(path(3,t=>at(mix(curve[j-1],curve[j],t))),.016,v,.18)
      }
    }
    return hull
  }
  // Wing rows are arbitrary exhibit coordinates: span, centre, half width,
  // height and thickness. Paint follows each sculpted surface.
  function wing(rows,mark=0,base=p,tail=false){
    for(const s of signs){
      const pt=([x,z,d,y,h],t)=>[s*x,y+h*sin(t)*(1+.21*cos(t)),z+d*cos(t)]
      const surf=(x,z,offset=0)=>{
        const [,Z,D,y,h]=lookup(rows,x),f=min(1,max(-1,(z-Z)/D))
        return [s*x,y+h*sqrt(1-f*f)*(1+.21*f)+offset,z]
      }
      const top=(x,t,k=0)=>{const [,z,d]=lookup(rows,x);return surf(x,z+d*t,k)}
      let wingRows=rows
      if((detail||mottled)&&!tail){
        wingRows=rows.flatMap((r,i)=>i===rows.length-1?[r]:[
          r,...path(max(1,Math.round((rows[i+1][0]-r[0])/(detail ? .29:.56))),t=>mix(r,rows[i+1],t)).slice(1,-1)])
      }
      wrap(wingRows,sections,pt,(i,t,[x,y,z])=>sin(t)<0?under:shade(paint(base),detail?[1,.979,1.014,1.001][i%4]:1),enamel)
      if(mark){
        const cx=rows.at(-1)[0]*.714,cz=lookup(rows,cx)[1]
        badge((u,v,k)=>surf(cx+u,cz+v,k),mark)
      }
      if(!detail)continue
      const end=rows.at(-1)[0]
      stroke(wingRows.slice(0,-1).map(r=>top(r[0],-.66,.001)),.007,seam)
      stroke(wingRows.slice(0,-1).map(r=>top(r[0],.76,.001)),.005,edge)
      const step=tail ? .35:.445
      for(let x=step;x<end*.94;x+=step){
        if(mark&&abs(x-end*.714)<mark+.04)continue
        stroke(path(7,t=>top(x,t*1.82-.97,.001)),.005,shade(base,.73))
        if(!tail)for(let t of [-.62,-.32,.12,.48,.73]){
          const [a,b,c]=top(x+.024,t,.003)
          ell(a,b,c,.009,.006,.009,shade(base,1.18),.4,4)
        }
      }
      if(!tail){
        const [a,b,c]=top(end*.983,.11)
        ell(a,b+.007,c,.05,.037,.069,s>0?0x42948a:red,.87,10)
      }
    }
  }
  function fin(rows,x=0,base=p,stripe=cn,cap=0){
    // y, fore-aft centre, half width, half thickness
    const t=rows[0][0],h=rows.at(-1)[0]-t
    let bands=rows.map(r=>r[0])
    if(stripe)for(let k=1;k<9;k++)bands.push(t+h*k/9)
    if(cap)bands.push(t+h*.78)
    const r=[...new Set(bands)].sort((a,b)=>a-b).map(y=>lookup(rows,y))
    const point=([y,z,d,w],a)=>[x+w*sin(a),y,z+d*cos(a)]
    wrap(r,detail?14:8,point,(i,a,[X,Y])=>{
      const f=(Y-t)/h
      if(stripe&&cos(a)<.02)return Math.floor(f*9)%2?cream:blue
      if(cap&&f>.78)return cap
      return base
    },enamel)
    for(let s of signs)stroke(r.map(([y,z,d,w])=>[x+s*w,y,z]),.007,shade(base,.63))
  }
  function glass(x,y,z,w,h,d,panes,frame=p){
    const rows=[[ -1,.44,.24],[-.79,.91,.87],[-.62,1,1],[.58,1,1],[.87,.8,.68],[1,.59,.18]]
    const point=([v,k,l],a)=>[x+w*k*cos(a),y+h*l*sin(a),z+d*v]
    wrap(rows,detail?14:8,point,(i,a)=>sin(a)<-.11?coal:sin(a)>.68?0x507888:pane,.91,true)
    if(detail){
      for(let i=0;i<=panes;i++){
        const row=lookup(rows,-.78+i*1.61/panes)
        stroke(path(10,u=>point(row,u*PI)),.017,frame)
      }
      for(let u of [.005,.306,.694,.995])stroke(rows.map(r=>point(r,PI*u)),.016,frame)
      stroke(rows.map(r=>point(r,PI*.35)),.008,0x91b7b7,.81)
    }
  }
  function openCab(y,z,w,d){
    ell(0,y,z,w,.075,d,0x55382a)
    ell(0,y+.026,z,w*.9,.066,d*.92,coal)
    ell(0,y+.071,z-d*.68,w*.69,.147,.103,0x754931)
    glass(0,y+.055,z+d*.70,w*.92,w*.74,.137,1,rim)
  }
  function wheel(x,y,z,r,cover=false) {
    const s=Math.sign(x)||1
    rod([x-r*.27,y,z],[x+r*.27,y,z],r,coal,.05,r,detail?20:8)
    if(detail)for(let j of signs){
      const ca=u=>[x+r*j*u,y,z]
      rod(ca(.27),ca(.30),r*.65,steel,.38,r*.64,16)
      rod(ca(.3),ca(.33),r*.48,seam,.21,r*.47,12)
      rod(ca(.33),ca(.36),r*.19,rim,.51,r*.17,10)
    }
    if(cover){
      const coverRows=[
        [-2.03,.67,.04,.078],[-1.4,.58,.263,.502],[-.47,.47,.473,.89],
        [.337,.43,.55,1.041],[1.05,.39,.466,.834],[1.411,.33,.291,.52],[1.552,.27,.089,.148]
      ].map(([u,v,w,h])=>[z+u*r,y+v*r,w*r,h*r])
      shell(coverRows,p,x,.91,false,shade(p,.84),enamel)
      if(detail)ell(x+s*r*.512,y+r*.57,z+r*.287,r*.075,r*.077,r*.44,type==='a5m'?red:seam)
    }
  }
  function smallWheel(y,z,r=.118){
    rod([0,y+.34,z+.13],[0,y,z],r*.235,seam)
    wheel(0,y,z,r)
  }
  function prop(x,y,z,r,num,body,blade=steel,center=rim,angle=.34){
    // Static sculpted ring, solid dark centre and leaf shapes. No internals.
    const cowl=[[z-r*.82,y,r*.84,r*.84],[z-r*.65,y,r,r],[z-r*.12,y,r,r],[z,y,r*.94,r*.94]]
    shell(cowl,body,x,1,detail,body,.4)
    rod([x,y,z-.001],[x,y,z+.008],r*.789,coal,.05,r*.789,sides)
    if(detail){
      for(let f of [.16,.581]){
        const R=r*(f>.5?1.005:1.003)
        rod([x,y,z-f*r],[x,y,z-(f+.015)*r],R,shade(body,.58),.21,R,sides)
      }
    }
    if(detail)for(let a of path(15,t=>t*tau).slice(1)){
      const X=x+cos(a)*r*.866,Y=y+sin(a)*r*.866
      ell(X,Y,z+.008,.014,.014,.008,rim,.52,6)
    }
    for(let k=0;k<num;k++){
      let a=tau*k/num+angle
      wrap([[.08,.054],[.51,.113],[1.27,.15],[1.81,.099],[1.93,.067],[1.96,.013]],detail?8:4,
        ([u,w],b)=>[x+r*(u*cos(a)-w*sin(a)*cos(b)),y+r*(u*sin(a)+w*cos(a)*cos(b)),z+r*(.219+.041*sin(b))],
        i=>i>=3?amber:blade,.42)
    }
    ell(x,y,z+r*.26,r*.3,r*.3,r*.39,center,.5)
  }
  function sidespot(body,z,r){
    for(let s of signs)badge((u,v,k)=>{
      const [x,y,Z]=body(z+u,Math.asin(v/(r*1.53)),k)
      return [s*x,y,Z]
    },r,true)
  }
  function braces(x1,z1,y1,x2,z2,y2,span){
    for(let s of signs){
      const a=[x1*s,y1,z1+span],b=[x1*s,y1,z1-span],c=[x2*s,y2,z2+span],d=[x2*s,y2,z2-span]
      for(let [from,to] of [[a,c],[b,d],[a,d]])rod(from,to,.029,seam)
      if(detail)for(let t of [-1,1]){
        rod([s*.26,y1,z1+t*span],[s*x2,y2,z2+t*span],.008,steel)
        rod([s*.42,y2,z2+t*span],[s*x1,y1,z1+t*span],.008,steel)
        rod([s*.28,.25,z1+t*span],[s*.64,y2,z2+t*span],.03,seam)
      }
    }
  }
  switch(type){
    case 'hawk':{
      shell([[-2.97,.12,.04,.076],[-2.51,.1,.13,.181],[-1.7,.072,.237,.288],[-.72,.043,.337,.401],[-.26,.029,.417,.46],[.43,.02,.487,.518],[1.12,.01,.498,.543],[1.63,0,.474,.48],[1.97,0,.48,.46]])
      wing([[0,.41,.67,-.277,.089],[1.01,.41,.67,-.27,.08],[2.71,.4,.636,-.17,.066],[3.04,.34,.555,-.142,.05],[3.22,.26,.38,-.125,.04],[3.27,.19,.18,-.12,.018]])
      wing([[0,.96,.57,1.04,.088],[.52,.91,.734,1.04,.102],[2.8,.78,.737,1.09,.084],[3.58,.754,.69,1.13,.071],[3.8,.718,.604,1.14,.05],[3.94,.62,.461,1.15,.043],[3.986,.56,.14,1.15,.017]],.504)
      wing([[0,-2.33,.72,.112,.057],[.96,-2.399,.537,.123,.048],[1.24,-2.5,.397,.129,.036],[1.38,-2.59,.124,.13,.012]],0,p,true)
      fin([[-.05,-2.56,.51,.052],[.27,-2.43,.65,.069],[.63,-2.515,.504,.044],[.827,-2.59,.314,.033],[.88,-2.63,.111,.021]])
      braces(2.37,.4,-.145,2.58,.79,1.055,.44)
      openCab(.455,.007,.282,.416)
      prop(0,0,2.19,.565,3,0x304639,0x43484d,rim,.7)
      for(let s of signs){
        rod([.3*s,-.29,.88],[.68*s,-.997,1.106],.077,p)
        rod([.22*s,-.331,.09],[.68*s,-.997,1.105],.048,seam)
        wheel(s*.68,-1,1.106,.297)
      }
      smallWheel(-.268,-2.55)
      break
    }
    case 'gamma':{
      shell([[-3.37,.08,.04,.083],[-2.89,.09,.109,.149],[-2.14,.093,.176,.217],[-1.45,.075,.245,.291],[-.628,.044,.349,.38],[.18,.015,.376,.438],[1.2,0,.392,.449],[1.91,0,.37,.39],[2.25,.004,.409,.421]],p,0,.95)
      wing([[0,.59,.979,-.262,.144],[1.39,.59,.968,-.25,.124],[2.8,.59,.694,-.159,.097],[4.26,.58,.477,-.043,.063],[4.54,.574,.38,-.022,.05],[4.698,.57,.211,-.012,.037],[4.74,.57,.042,-.01,.013]],.407)
      wing([[0,-2.65,.503,.15,.06],[.5,-2.74,.448,.15,.051],[1.364,-2.938,.23,.17,.043],[1.52,-3.007,.062,.177,.01]],0,p,true)
      fin([[.005,-2.9,.506,.068],[.22,-2.782,.651,.073],[.58,-2.994,.413,.061],[.905,-3.078,.326,.043],[.95,-3.1,.243,.025]])
      glass(0,.351,-.419,.294,.319,.825,6,steel)
      prop(0,0,2.624,.488,3,steel,0x455058,0xbdc6c5,1.26)
      for(let s of signs){
        ell(s*1.029,-.626,1.061,.137,.469,.397,steel)
        wheel(1.029*s,-1.065,1.055,.25,true)
      }
      smallWheel(-.241,-2.95,.102)
      break
    }
    case 'martin':{
      shell([[-3.74,.126,.037,.092],[-3.215,.13,.098,.148],[-2.44,.114,.173,.247],[-1.61,.079,.239,.343],[-.44,.046,.31,.418],[.57,.019,.369,.472],[1.29,.02,.372,.5],[2.07,.028,.353,.439],[2.566,.035,.316,.297],[2.855,.077,.211,.198],[2.96,.083,.087,.099]],p,0,.81)
      wing([[0,.406,1.18,-.09,.196],[1.57,.406,1.18,-.073,.178],[3.37,.235,.776,.083,.13],[4.566,.106,.505,.192,.078],[4.892,.065,.382,.221,.061],[5.095,.03,.227,.229,.043],[5.16,.02,.04,.235,.009]],.486)
      wing([[0,-2.998,.57,.18,.05],[.85,-3.06,.467,.18,.041],[1.53,-3.119,.318,.19,.032],[1.775,-3.137,.088,.2,.022]],0,p,true)
      fin([[.05,-3.156,.609,.087],[.356,-3.104,.673,.071],[.862,-3.214,.497,.062],[1.12,-3.318,.297,.04],[1.17,-3.361,.144,.017]])
      glass(0,.396,1.357,.288,.319,.617,4)
      glass(0,.333,-1.296,.214,.226,.721,4)
      glass(0,.184,2.466,.315,.388,.451,4)
      for(let s of signs){
        let x=s*1.45
        shell([[-.833,-.171,.049,.083],[-.51,-.151,.156,.196],[.293,-.097,.309,.337],[1.04,-.061,.317,.337],[1.53,-.046,.311,.328],[1.894,-.03,.29,.318]],p,x)
        prop(x,-.03,2.017,.373,3,0x394437,steel,rim,1.57)
        rod([x,-.249,1.07],[x,-.861,1.167],.046,steel)
        rod([x,-.282,.474],[x,-.861,1.167],.033,seam)
        wheel(x,-.88,1.17,.239)
      }
      smallWheel(-.22,-3.19,.089)
      break
    }
    case 's72':{
      shell([[-3.687,.11,.079,.121],[-3.05,.109,.141,.18],[-2.165,.064,.222,.257],[-1.22,.024,.312,.319],[-.395,-.018,.377,.401],[.672,-.044,.393,.42],[1.404,-.061,.383,.395],[1.955,-.06,.338,.344],[2.32,-.057,.283,.296]],p,0,.49)
      wing([[0,.383,1.055,.401,.149],[1.74,.383,1.055,.401,.149],[3.54,.353,.849,.424,.112],[4.918,.262,.632,.461,.09],[5.258,.213,.503,.473,.062],[5.475,.172,.203,.482,.048],[5.5,.158,.08,.488,.019]],.557)
      wing([[0,-2.987,.65,.192,.05],[.951,-2.961,.531,.192,.046],[1.685,-2.945,.352,.192,.041],[1.97,-2.928,.151,.192,.03]],0,p,true)
      fin([[.05,-3.077,.65,.069],[.302,-3.034,.727,.069],[.609,-3.175,.491,.05],[.87,-3.28,.322,.038],[.925,-3.306,.224,.012]])
      glass(0,.315,1.469,.354,.281,.457,3,p)
      prop(0,-.061,2.447,.369,3,0x374541,0x50575a,steel,1.53)
      for(let s of signs){
        let x=1.616*s
        shell([[-.371,-.051,.039,.075],[.05,-.058,.173,.185],[.727,-.071,.302,.296],[1.266,-.084,.311,.308],[1.705,-.087,.284,.299]],p,x)
        prop(x,-.084,1.838,.359,3,0x374541,0x50575a,steel,1.53)
        for(let t of signs){
          rod([x+t*.191,.392,.19],[x,-.039,.861],.036,seam)
          rod([x+t*.191,.392,1.232],[x,-.039,.861],.036,seam)
          rod([x+t*.15,-.184,1.09],[x,-.978,1.099],.041,steel)
        }
        rod([s*.32,-.327,.027],[x,-.994,1.099],.038,p)
        rod([s*.34,-.253,.487],[x*1.7,.391,.437],.039,edge)
        rod([x,-.213,.066],[x,-.99,1.099],.043,p)
        wheel(x,-1.036,1.049,.273,true)
        if(detail)for(let i=0;i<3;i++)
          ell(s*(.389-i*.016),.019,.74-.361*i,.018,.094,.105,pane,.8,10)
      }
      smallWheel(-.209,-3.21,.093)
      break
    }
    case 'a5m':{
      const body=shell([[-3.003,.144,.044,.073],[-2.59,.119,.133,.164],[-2.041,.09,.184,.202],[-1.3,.066,.26,.289],[-.38,.053,.354,.397],[.292,.029,.427,.452],[.872,.02,.437,.474],[1.571,.013,.468,.49],[1.941,0,.435,.468]])
      sidespot(body,-.988,.227)
      wing([[0,.393,.887,-.274,.122],[.937,.393,.856,-.259,.109],[2.12,.414,.732,-.171,.087],[3.309,.409,.553,-.042,.067],[3.784,.393,.398,.009,.051],[3.971,.398,.231,.03,.031],[4.038,.404,.057,.039,.01]],.45)
      wing([[0,-2.328,.687,.126,.067],[.91,-2.482,.443,.149,.049],[1.34,-2.589,.291,.159,.039],[1.557,-2.62,.074,.161,.015]],0,red,true)
      fin([[.084,-2.524,.538,.073],[.349,-2.42,.676,.062],[.698,-2.526,.512,.054],[.907,-2.578,.32,.031],[.95,-2.61,.155,.018]],0,red,false,wine)
      openCab(.411,.015,.23,.377)
      ell(0,.355,-.611,.16,.169,.481,p,.47)
      prop(0,0,2.094,.521,3,0x222e37,0x50555c,steel,.86)
      for(let s of signs){
        ell(.884*s,-.514,.798,.129,.346,.234,p,enamel)
        wheel(.884*s,-.973,.857,.233,true)
      }
      smallWheel(-.254,-2.584,.099)
      break
    }
    case 'g3m':{
      const body=shell([[-4.26,.169,.045,.079],[-3.213,.143,.116,.157],[-2.369,.121,.173,.204],[-1.765,.082,.211,.238],[-.923,.048,.233,.26],[.462,.006,.281,.311],[1.367,.011,.291,.336],[2.016,.004,.264,.322],[2.575,.016,.244,.264],[2.995,.023,.201,.211],[3.329,.057,.136,.156],[3.485,.064,.037,.063]])
      sidespot(body,-1.414,.171)
      wing([[0,.524,1.192,.049,.146],[1.53,.481,1.004,.043,.137],[3.34,.237,.696,.156,.103],[5.29,-.043,.419,.284,.069],[5.602,-.09,.291,.311,.041],[5.795,-.123,.104,.32,.023]],.408)
      wing([[0,-3.473,.649,.184,.059],[1.524,-3.534,.471,.192,.045],[1.892,-3.539,.331,.194,.041],[2.071,-3.542,.131,.201,.02]],0,p,true)
      glass(0,.267,1.824,.269,.254,.667,5)
      glass(0,.128,3.077,.175,.166,.336,3)
      for(let s of signs){
        const x=s*1.473
        fin([[-.133,-3.735,.324,.037],[.16,-3.544,.467,.051],[.621,-3.689,.334,.036],[.871,-3.772,.189,.027],[.894,-3.815,.078,.012]],x,p,false,0x987044)
        shell([[-.865,-.086,.041,.056],[-.522,-.09,.131,.156],[.077,-.071,.238,.271],[1.021,-.044,.254,.295],[1.583,-.022,.259,.28],[1.81,0,.252,.272]],p,x)
        prop(x,0,1.988,.302,3,0x2e3536,steel,0xc7bfad,.42)
        rod([x,-.216,1.26],[x,-.743,1.237],.039,steel)
        rod([x,-.209,.414],[x,-.743,1.237],.026,seam)
        wheel(x,-.795,1.234,.205)
        if(detail)for(let j=0;j<4;j++)ell(s*(.271-.011*j),.061,.354-.306*j,.024,.049,.059,pane,.84,10)
      }
      smallWheel(-.131,-3.342,.075)
      break
    }
    case 'e8n':{
      const body=shell([[-3.446,.072,.046,.079],[-2.917,.07,.111,.12],[-2.114,.042,.174,.207],[-1.278,.04,.231,.281],[-.341,.021,.296,.361],[.493,.008,.352,.39],[1.141,0,.38,.397],[1.72,0,.391,.386],[1.921,0,.352,.369]])
      sidespot(body,-1.4,.169)
      wing([[0,.39,.602,-.237,.076],[1.04,.39,.575,-.211,.066],[2.908,.39,.501,-.121,.054],[3.097,.391,.351,-.107,.041],[3.136,.391,.112,-.105,.02]])
      wing([[0,.905,.438,1.022,.072],[.515,.865,.645,1.022,.074],[2.961,.649,.579,1.056,.059],[3.782,.588,.516,1.061,.052],[3.972,.568,.411,1.066,.044],[4.123,.551,.106,1.074,.019]],.389)
      wing([[0,-2.844,.511,.077,.047],[.918,-2.961,.395,.077,.048],[1.278,-3.033,.239,.082,.038],[1.349,-3.055,.074,.085,.014]],0,p,true)
      fin([[.019,-3.025,.499,.064],[.338,-2.987,.516,.062],[.815,-3.136,.361,.041],[.899,-3.141,.206,.022]],0,wine,false,red)
      braces(2.525,.394,-.076,2.728,.68,1.023,.348)
      openCab(.38,.347,.206,.314);openCab(.301,-.558,.201,.383)
      prop(0,0,2.117,.445,2,0x2e3437,0x5e4839,rim,.81)
      shell([[-2.218,-1.016,.049,.07],[-1.363,-1.123,.123,.153],[-.252,-1.235,.18,.195],[.22,-1.237,.202,.237],[.319,-1.266,.212,.258],[1.255,-1.231,.232,.263],[2.268,-1.16,.181,.203],[2.592,-1.071,.091,.126],[2.724,-1.02,.034,.046]],0x9faeae,0,.69,true,0x553a33)
      for(let s of signs){
        const x=2.499*s
        shell([[-.535,-.865,.036,.044],[.017,-.936,.094,.117],[.589,-.957,.119,.163],[1.073,-.909,.093,.108],[1.29,-.815,.039,.05]],p,x,.8,false,0x553a33)
        for(let k of signs){
          rod([x,-.133,.433+k*.351],[x,-.898,.433+k*.214],.026,line)
          rod([s*.249,-.228,.583+k*.741],[s*.108,-1.121,.583+k*.914],.042,line)
        }
        if(detail)rod([x,-.84,.263],[x*.68,-.154,.273],.009,seam)
      }
      break
    }
    case 'ki15':{
      const body=shell([[-3.356,.146,.038,.051],[-2.95,.153,.086,.136],[-2.217,.148,.153,.211],[-1.437,.113,.203,.278],[-.613,.088,.257,.334],[.325,.07,.325,.388],[1.181,.039,.366,.396],[1.746,.014,.372,.388],[2.157,0,.354,.379]])
      sidespot(body,-1.596,.178)
      wing([[0,.657,.832,-.283,.094],[1.213,.667,.747,-.23,.089],[2.517,.729,.571,-.109,.066],[3.798,.787,.393,.054,.045],[4.037,.788,.266,.085,.04],[4.173,.784,.087,.101,.015]],.369)
      wing([[0,-2.779,.534,.135,.049],[.667,-2.84,.413,.146,.041],[1.329,-2.954,.219,.166,.034],[1.464,-2.995,.084,.17,.019]],0,p,true)
      fin([[.051,-2.841,.531,.071],[.317,-2.755,.62,.06],[.791,-2.986,.32,.037],[.876,-3.021,.221,.017]],0,p,false,amber)
      glass(0,.384,-.001,.239,.25,1.07,7)
      prop(0,0,2.387,.449,2,0x293139,0x4c5355,steel,1.024)
      const parts=panels()
      for(let s of signs){
        const x=s*.997
        if(detail)for(let part of parts){
          const v=part.vertices.map(([a,b,c])=>[x+a*s,b-.181,c+1.066])
          for(let face of part.faces)for(let i=1;i<face.length-1;i++)
            tri(v[face[0]],v[face[i]],v[face[i+1]],shade(p,part===parts[0] ? .87:1),.34)
        }else ell(x,-.623,1.081,.151,.523,.491,p)
        wheel(x,-1.063,1.148,.199)
      }
      smallWheel(-.188,-2.92,.082)
      break
    }
  }
  return {item,lod,vertices:new Float32Array(data),triangles:data.length/30}
}
// Optional bridge. No renderer or dependency is constructed until requested.
function toThree(T,model){
  const count=model.vertices.length/10
  const geo=new T.BufferGeometry(),pos=[],norm=[],color=[]
  for(let i=0;i<count;i++){
    const k=i*10,d=model.vertices
    pos.push(d[k],d[k+1],d[k+2]); norm.push(d[k+3],d[k+4],d[k+5])
    const c=new T.Color().setRGB(d[k+6],d[k+7],d[k+8],T.SRGBColorSpace)
    color.push(c.r,c.g,c.b)
  }
  for(let [name,a] of [['position',pos],['normal',norm],['color',color]])
    geo.setAttribute(name,new T.Float32BufferAttribute(a,3))
  const m=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.48,metalness:.17,side:T.DoubleSide}))
  m.name=model.item.id+'-'+model.lod
  return m
}
const api=Object.freeze({items,build,toThree})
if(typeof module!=='undefined'&&module.exports)module.exports=api
else scope.F19=api
})(globalThis)
