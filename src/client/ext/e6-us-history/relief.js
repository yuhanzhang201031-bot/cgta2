import * as T from 'three'

const tau=Math.PI*2
const mix=(a,b,t)=>a+(b-a)*t

// A single indexed batch per existing material. No texture fetches, font
// dependency or per-frame work. Some projects use an alternate paint slot,
// so factory graphics share the host's normal repaint path.
function relief(bucket,at){
  const groups=new Map(), colors=new Map()
  function grid(mat,hex,nu,nv,place,flip=false){
    if(!groups.has(mat))groups.set(mat,{v:[],n:[],c:[],ix:[]})
    if(!colors.has(hex))colors.set(hex,new T.Color(hex))
    const {v,n,c,ix}=groups.get(mat), color=colors.get(hex), off=v.length/3
    for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
      const [f,angle,lift,shade=1]=place(i/nu,j/nv)
      const [x,y,z,nx,ny,nz]=at(f,angle,lift)
      v.push(x,y,z); n.push(nx,ny,nz)
      c.push(color.r*shade,color.g*shade,color.b*shade)
      if(!i||!j)continue
      const d=off+j*(nu+1)+i,b=d-nu-1,a=b-1,h=d-1
      if(flip)ix.push(a,h,b,b,h,d)
      else ix.push(a,b,h,b,d,h)
    }
  }
  const finish=()=>{
    for(const [mat,{v,n,c,ix}] of groups){
      const geo=new T.BufferGeometry()
      geo.setAttribute('position',new T.Float32BufferAttribute(v,3))
      geo.setAttribute('normal',new T.Float32BufferAttribute(n,3))
      geo.setIndex(ix)
      bucket.add(mat,geo,0xffffff)
      geo.setAttribute('color',new T.Float32BufferAttribute(c,3))
    }
  }
  return {grid,finish}
}

// Hand-drawn outline strokes. The digits are gallery IDs, not unit serials.
const glyphs=[
  [[1,.22],[.73,0],[.27,0],[0,.22],[0,1.37],[.27,1.6],[.73,1.6],[1,1.37],[1,.22]],
  [[.09,1.25],[.59,1.6],[.59,0],[.13,0],[1,0]],
  [[0,1.29],[.21,1.6],[.77,1.6],[1,1.38],[1,.99],[0,.16],[0,0],[1,0]],
  [[0,1.6],[.78,1.6],[1,1.35],[1,1.06],[.71,.84],[.27,.84],[.71,.84],[1,.63],[1,.25],[.76,0],[0,0]],
  [[.78,0],[.78,1.6],[.62,1.6],[0,.55],[0,.43],[1,.43]],
  [[1,1.6],[0,1.6],[0,.88],[.74,.88],[1,.66],[1,.25],[.77,0],[0,0]],
  [[.96,1.6],[.38,1.6],[0,1.18],[0,.22],[.22,0],[.76,0],[1,.22],[1,.69],[.76,.89],[0,.89]],
  [[0,1.6],[1,1.6],[1,1.43],[.29,0]],
  [[.24,.83],[0,1.06],[0,1.37],[.23,1.6],[.77,1.6],[1,1.37],[1,1.06],[.76,.83],[.24,.83],[0,.6],[0,.23],[.24,0],[.76,0],[1,.23],[1,.6],[.76,.83]],
  [[.04,0],[.62,0],[1,.42],[1,1.38],[.78,1.6],[.24,1.6],[0,1.38],[0,.91],[.24,.71],[1,.71]]
]
const numberLocations={
  p59a:.177,f80c:.180,fj1:.152,f84g:.163,t33a:.172,f9f2:.184,
  f86f30:.140,f86f40:.140,f86d:.208,f94c:.236,f89d:.226,
  bellx5:.094,f84f:.171,f9f8:.171,f100d:.170
}
function numbers(grid,s,p,side,station,Lb,ink){
  const f=numberLocations[s.id]
  if(!f)return
  const st=station(s.body,f)
  const scale=Math.min(.151,st.t*.228)
  const a=.405
  for(let k=0;k<p.number.length;k++){
    const path=glyphs[Number(p.number[k])]
    for(let i=1;i<path.length;i++){
      const [x0,y0]=path[i-1], [x1,y1]=path[i]
      const dx=x1-x0,dy=y1-y0,d=Math.hypot(dx,dy)
      grid('paint',ink,2,1,(u,v)=>{
        const x=x0+dx*u+1.33*k-1.17 + (.044*(2*u-1)*dx-.093*(2*v-1)*dy)/d
        const y=y0+dy*u-.80 + (.044*(2*u-1)*dy+.093*(2*v-1)*dx)/d
        const angle=a+y*scale/st.t
        return [f+side*x*scale/Lb,side>0?angle:Math.PI-angle,.0064]
      })
    }
  }
}

function roundel(grid,s,p,side,station,Lb,near){
  if(!p.radius)return
  const f=p.badge, st=station(s.body,f)
  const r=Math.min(p.radius,st.t*.57,st.b*.73), a=s.id==='f84f'?.44:s.id==='f89d'?.26:s.sabre?.015:.115
  const blue=p.coat==='olive'?0x43483f:0x233653
  const white=p.coat==='olive'?0xc4c4b0:0xf4f2e8
  const red=p.coat==='olive'?0x766659:0xb33738
  const xy=(x,y,z)=>{
    const theta=a+Math.asin(Math.max(-.93,Math.min(.93,r*y/st.t)))
    return [f+x*r/Lb,side>0?theta:Math.PI-theta,z]
  }
  // Shared star and field boundary. No front-facing coplanar triangles.
  const z=near?.010:.014
  const edge=p.coat==='navy'||p.coat==='night'
  const field=edge?1.05:1
  const point=(u,v,lo,hi)=>{
    const angle=tau*u, t=u*10, k=Math.floor(t), d=t-k, turn=Math.PI/5
    const r0=k%2?.347:.905, r1=k%2?.905:.347
    const star=r0*r1*Math.sin(turn)/(r1*Math.sin(turn*(1-d))+r0*Math.sin(turn*d))
    const scale=mix(lo??star,hi??star,v)
    return xy(Math.sin(angle)*scale,Math.cos(angle)*scale,z)
  }
  const n=near?40:20
  grid('paint',white,n,near?4:2,(u,v)=>point(u,v,.001,null),side<0)
  grid('paint',blue,n,near?3:2,(u,v)=>point(u,v,null,1),side<0)
  if(edge)grid('paint',white,n,1,(u,v)=>point(u,v,1,field),side<0)
  for(const wing of [-1,1]){
    const section=(y0,y1,inside,outside,col)=>{
      grid('paint',col,near?3:1,near?3:1,(u,v)=>{
        const y=mix(y0,y1,v)
        const x=mix(inside||Math.sqrt(field*field-y*y)-.026,outside,u)
        return xy(x*wing,y,z-.001)
      },wing*side<0)
    }
    section(-.39,-.29,0,1.88,blue)
    section(.29,.39,0,1.88,blue)
    section(-.29,.29,1.78,1.88,blue)
    section(-.29,-.099,0,1.78,white)
    section(.099,.29,0,1.78,white)
    section(-.099,.099,0,1.78,s.id==='p59a'?white:red)
  }
}
// A curved badge and wrap-around trim share the same surface samples on both LODs.
function striping(grid,s,p,n,near){
  const band=(from,to,col,lift)=>{
    grid('paint',col,near?5:2,n,(u,v)=>{
      const a=v*tau
      const centre=p.band + Math.sin(a)*p.lean
      return [centre+p.breadth*mix(from,to,u),a,lift]
    })
  }
  const h=near?.0047:.008
  band(-.5,.5,p.accent,h)
  if(!near)return
  band(-.64,-.50,p.edge,h)
  band(.50,.64,p.edge,h)
  if(p.coat==='navy'||p.coat==='gull'||p.coat==='white')band(-.92,-.79,p.accent,h)
  if(s.id==='p59a'||s.id==='f80c'||s.id==='f107a')band(.78,.88,p.accent,h)
}

function crown(grid,s,p,near){
  const hood=s.canopy.zf0/s.L, back=s.canopy.zf1/s.L
  const start=Math.max(s.body[0].f+.023,(s.livery.radomeTo||0)-.003,hood-.147)
  const finish=hood+.034
  const shade=p.coat==='navy'?0x182733:p.coat==='olive'?0x3f4132:
    s.id==='p59a'||s.id==='f80c'?0x454932:0x293338
  if(finish-start>.032){
    const patch=(u,v,lift)=>{
      const a=(v-.5)*2
      const tip=.30*a*a*(finish-start)
      const spread=.57+.23*u-.22*Math.cos(1.57*u)
      return [mix(start+tip,finish,u),Math.PI*.5+a*spread,lift]
    }
    grid('paint',shade,near?16:5,near?16:6,(u,v)=>patch(u,v,near?.0039:.009))
    if(near)for(const b of [0,.985])
      grid('metal',0x849092,16,1,(u,v)=>patch(u,b+v*.015,.0053))
  }
  if(!near||!p.spine)return
  const end=Math.min(back+.232,p.band-p.breadth*.9,s.body.at(-1).f-.13)
  if(end-back<.056)return
  const hoodColor=p.coat==='navy'?0x3d5266:p.coat==='night'?0x494f53:
    p.coat==='olive'?0x666b4f:p.coat==='white'?0xc4cccd:0x9aa7ad
  // Narrow rolled edges fade into the shoulders behind the canopy.
  for(const sign of [-1,1]){
    grid('paint',hoodColor,24,5,(u,v)=>{
      const t=u*.998+.001
      const angle=Math.PI/2+sign*(.15+.27*(1-t))+(.043+.074*(1-t))*(v-.5)
      return [mix(back-.012,end,u),angle,.002+.014*Math.sin(Math.PI*t)*Math.sin(Math.PI*v),
        .72+.40*Math.sin(Math.PI*v)+.16*sign*(v-.5)]
    })
  }
}

function panelWork(grid,s,p,tools,n){
  const {station,Lb}=tools
  const navy=p.coat==='navy'||p.coat==='night'
  const muted=p.coat==='olive'
  const seam=navy?0x121e2a:muted?0x373f38:0x53616a
  const rim=navy?0x63758a:muted?0x88866c:0xcbd1d0
  const lid=navy?0x384e61:muted?0x777956:0x9caaaf
  const ink=navy?0xe8e6cf:muted?0xbcc09f:0x253340
  const notch=navy?0x172331:0x3a484e
  const front=s.canopy.zf0/s.L,rear=s.canopy.zf1/s.L
  const last=s.body.at(-1).f
  // Nailheads and bevels are shallow relief, sampled directly on the shell.
  function stud(f,a,r,base=.003,h=.0023){
    const st=station(s.body,f)
    const width=r/Lb, arc=r/Math.max(.19,st.t)
    grid('metal',rim,6,1,(u,v)=>{
      const t=u*tau
      return [f+width*Math.cos(t)*(1-.96*v),a+arc*Math.sin(t)*(1-.96*v),base+h*v,.46+.70*v+.16*Math.sin(t)]
    })
  }
  for(const [i,f] of p.seams.entries()){
    if(s.recess&&f<.30)continue
    if(f>=last-.015||Math.abs(f-p.band)<.84*p.breadth+Math.abs(p.lean))continue
    const y=i%3===0?.012:.009
    const nearHood=f>=front&&f<=rear
    const x=nearHood?.885:Math.PI/2
    // Leave a clear arc beneath the canopy sill.
    grid('dark',seam,1,n,(u,v)=>[f+(u-.5)*y/Lb,Math.PI-x+(Math.PI+2*x)*v,.0035])
    if(i%2===0){
      grid('metal',rim,1,n,(u,v)=>[f+(.5*y+u*.005)/Lb,Math.PI-x+(Math.PI+2*x)*v,.0037])
      for(let k=0;k<24;k++){
        const a=(k+.5)*tau/24
        if(nearHood&&Math.sin(a)>.75)continue
        if(Math.abs(f-p.badge)<2*p.radius/Lb&&Math.abs(Math.sin(a)-.16)<.5)continue
        stud(f+.023/Lb,a,.0075)
      }
    }
  }
  for(const sign of [-1,1]){
    const A=a=>sign>0?a:Math.PI-a
    const local=(f,a,z,shade=1)=>[f,A(a),z,shade]
    const line=(from,to,a,b,width,color,depth,mat='dark')=>{
      grid(mat,color,Math.max(6,Math.ceil((to-from)*118)),1,(u,v)=>
        local(mix(from,to,u),mix(a,b,u)+width*(v-.5),depth+.0011),sign<0)
    }
    const cut=(f,a,w,h,port=false)=>{
      // Plate with clipped corners, a shadow reveal, and a rolled bright rim.
      const plate=(t,z,col,material,raised=false)=>{
        grid(material,col,10,10,(u,v)=>{
          const edge=Math.max(0,Math.abs(2*v-1)-.68)
          const d=Math.min(1,Math.min(u,v,1-v,1-u)*9)
          return local(f+w*t*(u-.5)*(1-edge*.54),a+h*t*(v-.5),
            z+(raised?.004*d:0),raised?.79+.20*d+.085*v:1)
        },sign<0)
      }
      plate(1,.0031,notch,'dark')
      plate(.932,.0048,rim,'metal')
      plate(.865,.0061,lid,'paint',true)
      for(const u of [-.33,.33])for(const v of [-.29,.29])stud(f+w*u,A(a+h*v),.009,.0117)
      if(port){
        for(let k=-1;k<=1;k++){
          const aa=a+h*.17*k
          line(f-w*.21,f+w*.21,aa,aa,h*.085,notch,.012)
          line(f-w*.20,f+w*.20,aa-h*.053,aa-h*.053,h*.033,rim,.013,'metal')
        }
      }else{
        line(f-w*.115,f+w*.115,a,a,.036,notch,.012)
        line(f-w*.089,f+w*.089,a-.009,a-.009,.016,rim,.013,'metal')
      }
    }
    // Shoulder reveal, fasteners and a thin lower step under the existing glass.
    const left=front+.013, right=rear-.015
    const shoulder=s.id==='f3d2'?.601:.79
    line(left,right,shoulder,shoulder+.046,.075,seam,.0033)
    line(left,right,shoulder+.018,shoulder+.064,.025,rim,.0044,'metal')
    const count=Math.ceil((right-left)*Lb/.105)
    for(let k=0;k<=count;k++)stud(mix(left,right,k/count),A(shoulder-.012+.046*k/count),.008,.0045)
    const seamStart=Math.max(s.body[0].f+.028,front-.073)
    line(seamStart,.51,-.52,-.59,.014,seam,.0026)
    line(.51,Math.min(last-.079,.855),-.59,-.34,.014,seam,.0026)
    const end=Math.min(last-.095,p.band-p.breadth*.8)
    if(end>rear+.022)line(rear,end,.69,.78,.014,seam,.0025)
    const aft=Math.min(last-.064,p.band+p.breadth*.9+.037)
    if(!s.sabre&&aft>p.band+p.breadth*.77)cut(aft,.225,.036,.32)
    if(!s.sabre&&p.badge<.51&&end>rear+.09)cut(mix(rear,end,.66),.35,.048,.32,true)
    if(!s.sabre&&(p.badge>.52||!p.badge))cut(mix(front,rear,.78),.474,.037,.275,true)
    const cap=Math.max(s.body[0].f+.029,front-.046)
    if(!s.sabre&&Math.abs(cap-p.badge)>.053&&cap>(s.livery.radomeTo||0)+.012){
      const h=station(s.body,cap).t
      const r=Math.min(.096,h*.193)
      for(const [rad,col,z] of [[1,seam,.0031],[.84,rim,.0044],[.71,lid,.0058]]){
        grid('paint',col,22,3,(u,v)=>{
          const a=u*tau,q=(1-v*.996)*rad
          return local(cap+q*r*Math.cos(a)/Lb,-.063+q*r*Math.sin(a)/h,z,.82+.18*v)
        },sign<0)
      }
      line(cap-.032/Lb,cap+.032/Lb,-.063,-.063,.04,notch,.007)
    }
    if(p.number)numbers(grid,s,p,sign,station,Lb,ink)
  }
}

export function drawDetails(s,p,bucket,tools,at,n){
  const {grid,finish}=relief(bucket,at)
  const {near,Lb,station}=tools
  if(near)panelWork(grid,s,p,tools,n)
  crown(grid,s,p,near)
  striping(grid,s,p,n,near)
  for(const side of [-1,1])roundel(grid,s,p,side,station,Lb,near)
  finish()
}
