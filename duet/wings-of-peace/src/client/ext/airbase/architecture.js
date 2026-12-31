import {type,blend} from './surfaces.js'
import {shells} from './brazil.js'

const {PI,sin,cos} = Math
const ink=0x263b42, glass=0x547989, mineral=0xaea698, white=0xfff6d9, brass=0xe6af4e
export const styles = {
  gb:{name:'英国',town:'赤榆',id:'ELM',wall:0xc57753,base:0x793d31,trim:0xefe4c7,roof:0x56757c,accent:0x215654,kind:'brick'},
  jp:{name:'日本',town:'青岬',id:'AO', wall:0xe7e8db,base:0x647582,trim:0xc28550,roof:0x455d78,accent:0xa43724,kind:'metal'},
  ma:{name:'摩洛哥',town:'琥珀谷',id:'AMBAR',wall:0xe2a274,base:0xac5f40,trim:0xffe3ab,roof:0x36887e,accent:0x116460,kind:'plaster'},
  br:{name:'巴西',town:'晴湾',id:'SOL',wall:0xf6ecd2,base:0x597488,trim:0xf8b52f,roof:0x317598,accent:0x0b5382,kind:'plaster'}
}

function arch(b,p,x,y,z,r,h) {
  const n=b.near?14:6
  const arc=(i,s,d)=>[x+s*cos(i*PI/n),y+h+s*sin(i*PI/n),z+d]
  for(let i=0;i<n;i++) {
    b.face(ink,[[x,y+h,z],arc(i,r,0),arc(i+1,r,0)],'glass')
    b.face(i%2?p.trim:white,[arc(i,r,.04),arc(i,r+.18,.04),arc(i+1,r+.18,.04),arc(i+1,r,.04)])
    if (b.near) b.beam(p.trim,arc(i,r+.18,.06),arc(i+1,r+.18,.06),.14,.08)
  }
  b.box(ink,x,y+h/2,z-.035,2*r,h,.07,'glass')
  for (const s of [-1,1]) b.box(p.trim,x+s*(r+.09),y+h/2,z+.05,.18,h,.19)
  if(b.near) {
    b.box(p.roof,x,y+h*.45,z+.02,r*1.8,h*.9,.06,'metal')
    b.box(p.trim,x,y+h*.46,z+.06,.04,h*.92,.04)
    for(const s of [-1,1]) b.box(brass,x+s*.13,y+h*.51,z+.11,.09,.15,.07)
  }
}

function tileBand(b,p,x,y,z,w,h) {
  b.box(p.accent,x,y,z,w,h,.12,'paint')
  if(!b.near)return
  const n=Math.floor(w/h)
  for(let i=0;i<n;i++) {
    const u=x+((i+.5)/n-.5)*w,d=z+.07,a=.43*h
    b.face(i%2?p.trim:white,[[u-a,y,d],[u,y-a,d],[u+a,y,d],[u,y+a,d]],'paint')
    b.face(p.roof,[[u-a*.45,y,d+.01],[u,y-a*.45,d+.01],[u+a*.45,y,d+.01],[u,y+a*.45,d+.01]],'paint')
  }
}

function windows(b,p,x,y,z,w,h,n) {
  b.box(ink,x,y,z,w,h,.125,'metal')
  if(!b.mid)return
  const step=w/n, direction=z<0?-1:1
  for(let i=0;i<n;i++) {
    const u=x-w*.5+step*(i+.5)
    b.box(i%4===2?0x7193a0:glass,u,y,z+direction*.06,step-.13,h-.18,.08,'glass')
  }
  b.box(p.trim,x,y-h/2,z+direction*.08,w+.24,.13,.32)
  if(b.near)b.box(ink,x,y+.16*h,z+direction*.117,w,.055,.045,'metal')
}

function sideBays(b,p,w,d,h,bays,style) {
  for(const s of [-1,1]) {
    b.box(p.wall,s*(w/2-.18),h/2,0,.36,h,d,p.kind)
    b.box(p.base,s*(w/2+.03),.48,0,.17,.95,d)
    if (!b.mid)continue
    for(let i=0;i<=bays;i++) {
      const z=d*(i/bays-.5)
      b.box(style==='gb'?p.base:p.trim,s*(w/2+.04),h/2,z,.24,h,.3,p.kind)
      if(i===bays)continue
      const u=z+d/bays/2
      b.box(ink,s*(w/2+.025),h*.68,u,.12,h*.26,d/bays*.74,'metal')
      if(b.near) {
        b.box(glass,s*(w/2+.085),h*.68,u,.08,h*.26-.16,d/bays*.74-.14,'glass')
        for(const k of [-1,0,1])b.box(ink,s*(w/2+.145),h*.68,u+k*d/bays*.18,.08,h*.26,.068,'metal')
        b.box(p.trim,s*(w/2+.16),h*.55,u,.25,.1,d/bays*.8)
        if(style==='br' || style==='jp')b.box(p.trim,s*(w/2+.48),h*.83,u,1.15,.16,d/bays*.87)
      }
    }
    if(b.near) for (const z of [-d/2+.49,d/2-.49]) {
      b.ring(p.roof,s*(w/2+.26),z,.14,h-.08,.087,.087,7)
      for(let i=1;i<h;i+=2) b.ring(p.base,s*(w/2+.26),z,i,.06,.11,.11,7)
    }
  }
}

// The shed cross-sections are unique to the four fictional collections.
function section(b,s,w,y,rise,store) {
  if(s==='gb') {
    const n=b.near?20:b.mid?12:6
    return Array.from({length:n+1},(_,i)=>[-w/2+w*i/n,y+rise*4*(i/n)*(1-i/n)])
  }
  if(s==='jp') return [[-w/2,y+rise*.65],[-w*.14,y+.18],[w*.12,y+.18],[w/2,y+rise]]
  if(s==='ma')return [[-w/2,y+.4],[w/2,y+.4]]
  const n=store?2:3
  return Array.from({length:n},(_,i)=>[[-w/2+w*i/n,y],[-w/2+w*(i+.91)/n,y+rise]]).flat().concat([[w/2,y]])
}

function roof(b,s,p,w,d,y,rise,store=false) {
  const a=section(b,s,w,y,rise,store)
  const depth=d/2+.55
  // Close the elevated eaves and articulate the Japanese clerestory.
  if(s==='jp'||s==='ma')for(const sign of [-1,1]) {
    const dh=(sign<0?a[0]:a[a.length-1])[1]-y
    const x=sign*(w*.5-.21)
    b.box(p.wall,x,y+dh*.5,0,.31,dh+.026,d+.03,p.kind)
    if(s==='jp'&&b.mid) {
      b.box(ink,x+sign*.17,y+dh*.52,0,.09,dh*.69,d-.55,'metal')
      const n=store?6:10
      for(let i=0;i<n;i++) {
        b.box(i%3?glass:0x749aa8,x+sign*.225,y+dh*.52,(d-.75)*((i+.5)/n-.5),.07,dh*.69-.12,(d-.75)/n-.115,'glass')
      }
      b.box(p.roof,x+sign*.24,y+dh*.945,0,.25,.14,d+.49,'metal')
    }
  }
  for(let i=0;i<a.length-1;i++) {
    const [x,h]=a[i], [u,t]=a[i+1], drop=s==='br'&&t<h
    const c=drop?0x6bafbc:p.roof
    const panel=(v,k)=>[[x,h+k,v],[u,t+k,v]]
    for(const sign of [-1,1]) {
      const z=sign*(d/2+.014)
      b.face(p.wall,[[x,y-.24,z],[u,y-.24,z],[u,t,z],[x,h,z]],p.kind)
      if (b.mid)b.beam(p.trim,...panel(sign*(depth+.02),.05),.19,.28)
    }
    const tail=panel(-depth,.04)
    b.face(c,[...panel(depth,.04),tail[1],tail[0]],drop?'glass':'metal')
    if (b.mid && (s!=='gb'||i%3===0)) b.box(p.roof,x,h,0,.12,.23,depth*2,'metal')
    if (b.near) {
      const pitch=store?5:9
      for(let r=0;r<=pitch;r++) {
        const z=(r/pitch-.5)*(d+.78)
        b.beam(drop?white:p.roof,...panel(z,.12),.075,.105)
        if (!store && s!=='ma') b.beam(ink,...panel(z,-.15),.11,.25)
      }
      if(s==='gb' && i>=a.length/2-2 && i<a.length/2+2) {
        for(const t of [-d*.28,0,d*.28])b.face(0x93c1c7,[...panel(t+1.2,.067),...panel(t-1.2,.067).reverse()],'glass')
      }
    }
  }
  if(s==='ma') {
    if(b.near) {
      const count=store?2:3
      for(let i=0;i<count;i++) {
        const x=(i-(count-1)/2)*w*.235
        b.box(p.accent,x,y+.55,0,w*.125,.35,d*.54,'metal')
        b.box(0x8ab6ae,x,y+.74,0,w*.125-.26,.13,d*.54-.28,'glass')
        for(let j=-2;j<=2;j++)b.box(p.trim,x,y+.83,d*.098*j,w*.125,.083,.095)
        b.box(p.accent,x,y+.825,0,.08,.086,d*.53)
      }
    }
    for(const sign of [-1,1]) {
      b.box(p.trim,0,y+.69,sign*d/2,w+.34,.63,.48)
      b.box(p.wall,sign*(w/2-.08),y+.71,0,.48,.68,d)
      if(b.mid)for(let i=0;i<9;i++)b.box(p.wall,(i-4)*(w-.74)/8,y+1.16,sign*d/2,.67,.42,.43)
    }
    if(b.mid)tileBand(b,p,0,y+.13,d/2+.16,w,.43)
  }
  if(s==='jp'&&b.mid) {
    for(const sign of [-1,1]) {
      b.box(p.accent,sign*w/2,y+.16,0,.34,.32,d+1.26,'metal')
      if(b.near) for(let j=0;j<5;j++) b.beam(p.trim,...a.slice(sign<0?0:2,sign<0?2:4).map(([x,h])=>[x,h-.23,j*.17+d/2-.16]),.07,.085)
    }
  }
}

function shutter(b,p,x,z,w,h,letter,window) {
  b.box(p.accent,x,h/2+.1,z,w,h,.21,'metal')
  if (!b.mid)return
  const n=Math.max(2,Math.round(w/1.55))
  for(let i=0;i<n;i++) {
    const u=x-w/2+(i+.5)*w/n
    b.box(p.roof,u,h/2+.1,z+.12,w/n-.1,h-.23,.07,'metal')
    if(b.near)for(let j=1;j<6;j++)b.box(p.accent,u,.08+h*j/6,z+.17,w/n-.12,.046,.03,'metal')
  }
  if(window)windows(b,p,x,h*.78,z+.19,w-.18,h*.15,n*2)
  b.box(p.trim,x,h*.215,z+.19,w,.14,.04,'paint')
  if(letter)type(b,letter,white,x,h*.46,z+.2,h*.33)
  if(b.near) for(const sign of [-1,1])b.box(brass,x+sign*(w/2-.3),h*.27,z+.2,.086,.67,.16,'metal')
}

function crate(b,x,y,z,w) {
  b.box(0xa26a3e,x,y+w*.45,z,w,w*.9,w*.8)
  if(!b.near)return
  for(const s of [-1,1]) {
    b.box(0xcf9a65,x+s*w*.4,y+w*.45,z,w*.09,w*.94,w*.84)
    b.box(0xd2a176,x,y+w*(.45+s*.39),z+w*.41,w,.08,.05)
  }
  b.beam(0xd9aa74,[x-.4*w,y+.08,z+w*.44],[x+.4*w,y+.82*w,z+w*.44],.055,.086)
}

export function hangar(b,s) {
  const p=styles[s],w=32,d=22,h=8.8,f=d/2
  b.box(mineral,0,.07,0,w+.8,.14,d+1)
  sideBays(b,p,w,d,h,6,s)
  b.box(p.wall,0,h/2,-f+.12,w-.68,h,.26,p.kind)
  roof(b,s,p,w+.35,d,h,s==='gb'?4:2.85)
  const lintel=s==='ma'?1.53:1.28
  b.box(p.wall,0,h-lintel/2,f,w,lintel,.46,p.kind)
  b.box(ink,0,h-lintel,f+.11,w,.29,.56,'metal')
  b.box(p.trim,0,h-lintel+.19,f+.38,w+.61,.14,.42,'metal')
  for(const sign of [-1,1]) {
    b.box(p.wall,sign*14.6,h/2,f,2.8,h,.76,p.kind)
    b.box(p.base,sign*14.6,.47,f+.04,2.88,.94,.84)
    shutter(b,p,sign*9.65,f,7.5,h-lintel-.15,sign<0?'0':'7',true)
    if(s==='ma' && b.mid)arch(b,p,sign*14.6,.93,f+.4,.82,4.7)
    if(s==='jp'&&b.mid)for(let i=-3;i<=3;i++)b.box(p.trim,sign*14.6+i*.31,h*.53,f+.43,.13,h*.84,.31)
    if(b.mid) {
      b.box(ink,sign*12,h-.55,f+.37,.75,.38,.28,'metal')
      b.box(white,sign*12,h-.58,f+.53,.57,.2,.08,'paint')
      b.box(brass,sign*5.96,.16,3,.09,.025,16,'paint')
      b.box(p.accent,sign*15.6,h*.47,0,.13,.17,d,'metal')
      for(let i=0;i<5;i++) {
        const z=i*5-10
        b.box(ink,sign*15.43,h*.5,z,.31,h,.23,'metal')
        b.beam(ink,[sign*15.43,h-2,z],[sign*12,h+.04,z],.21,.25)
      }
    }
    if(b.near) {
      for(const t of [-1,1])b.ring(brass,sign*13.7+t*.42,f+.92,.03,1.08,.093,.093,8)
      for(let i=0;i<3;i++)crate(b,sign*(5.2+(i%2)*1.73),.15+Math.floor(i/2)*1.43,1.37,1.58)
    }
  }
  if(b.mid) {
    windows(b,p,0,5.8,-f-.08,21,1.43,12)
    b.box(p.accent,0,h-.51,f+.29,10,.89,.13,'paint')
    type(b,p.id+' 07',white,0,h-.51,f+.366,.64)
    if(s==='gb') {
      windows(b,p,0,h+1.35,f+.08,16.6,1.36,15)
      b.box(p.trim,0,h+2.13,f+.13,17,.17,.28)
    }
    if(s==='br')for(let i=-1;i<=1;i++)windows(b,p,i*10.78+1.92,h+.48,f+.064,4.66,.82,4)
    if(s==='ma') for(const sign of [-1,1]) {
      b.box(p.wall,sign*14.6,h+.48,f,2.86,1.22,1.48)
      b.box(p.trim,sign*14.6,h+1.06,f,3.16,.23,1.7)
      tileBand(b,p,sign*14.6,h+.48,f+.78,2.89,.53)
    }
  }
}

function lantern(b,p,s,x,y,z) {
  const n={gb:12,jp:4,ma:8,br:16}[s], step=PI*2/n
  const r=s==='jp'?4.67:3.85,top=r+.49
  b.ring(p.trim,x,z,y,.31,r+.89,r+.89,n)
  b.ring(ink,x,z,y+.31,.43,r+.14,r+.14,n)
  b.ring(glass,x,z,y+.74,2.66,r,top,n,'glass')
  b.ring(p.roof,x,z,y+3.4,.28,top+.53,top+.53,n)
  b.ring(p.trim,x,z,y+3.68,.18,top+.62,top+.62,n)
  b.ring(p.roof,x,z,y+3.86,s==='ma'?2.43:.42,top+.43,s==='ma'?.24:top-.31,n)
  if(!b.mid)return
  for(let i=0;i<n;i++) {
    const v=(i+.5)*step
    const point=(a,h,d)=>[x+sin(a)*d,y+h,z+cos(a)*d]
    b.beam(ink,point(v,.69,r+.04),point(v,3.44,top+.04),.153,.13)
    if(s==='jp'||b.near) {
      for (let j=1;j<(s==='jp'?4:2);j++) {
        const f=j/(s==='jp'?4:2)
        const pair=(h,d)=>blend(point(v,h,d),point(v+step,h,d),f)
        b.beam(ink,pair(.69,r),pair(3.41,top),.088,.081)
      }
    }
    if(b.near) {
      const rad=r+.75
      b.beam(p.accent,point(v,.31,rad),point(v,1.19,rad),.065)
      for(const h of [.74,1.19])b.beam(p.accent,point(v,h,rad),point(v+step,h,rad),.06)
    }
  }
  const h=y+(s==='ma'?6.29:4.28)
  b.ring(p.base,x,z,h,.22,.39,.33,8)
  b.ring(brass,x,z,h+.22,.32,.23,.23,8,'paint')
  b.ring(ink,x,z,h+.54,.08,.3,.27,8)
}

export function tower(b,s) {
  const p=styles[s], h={gb:12.5,jp:17,ma:14.3,br:15.2}[s]
  if (s==='br') {
    b.ring(p.wall,0,0,0,h,3.24,1.91,16,'plaster')
    b.ring(p.accent,0,0,h-3.1,2.97,2.32,4.27,16)
    if(b.mid)for(let i=0;i<12;i++) {
      const a=PI*i/6,x=sin(a),z=cos(a)
      b.beam(p.trim,[3.25*x,.13,3.25*z],[2.22*x,h-3,2.22*z],.19,.32)
      b.beam(p.wall,[2.17*x,h-3.07,2.17*z],[4.3*x,h,4.3*z],.13,.4)
    }
  } else {
    const w=s==='ma'?5.95:5.6,d=s==='jp'?5.2:w
    b.box(p.wall,0,h/2,0,w,h,d,p.kind)
    b.box(p.base,0,.56,0,w+.36,1.12,d+.36)
    for(const sign of [-1,1]) {
      for(const a of [-1,1])b.box(s==='ma'?p.base:p.trim,sign*w/2,h/2,a*d/2,.36,h,.38)
      if(b.mid) {
        for(let j=0;j<3;j++) {
          const y=h-2.51-j*3.15
          b.box(ink,sign*(w/2+.03),y,0,.12,1.58,d-.95,'glass')
          b.box(p.trim,sign*(w/2+.18),y-.79,0,.35,.13,d-.8)
          if(b.near) for(let k=0;k<4;k++) {
            b.box(glass,sign*(w/2+.096),y,(k-1.5)*(d-.95)/4,.072,1.41,(d-.95)/4-.09,'glass')
          }
          windows(b,p,0,y,-d/2-.052,w-1.16,1.61,4)
        }
      }
    }
    if (s==='gb') {
      for(let i=0;i<3;i++) {
        const w=10-i*1.25, y=2.9+i*3.04
        b.box(p.wall,0,y-1.41,1.22,w,2.98,6.8,p.kind)
        b.box(p.trim,0,y,1.22,w+.48,.31,7.26)
        if(b.mid) {
          windows(b,p,0,y-1.24,4.66,w-.78,1.58,7)
          for(const sign of [-1,1]) {
            b.box(glass,sign*(w/2+.03),y-1.22,2.7,.08,1.58,3.34,'glass')
            if(b.near)for(let k=-1;k<=1;k++)
              b.box(ink,sign*(w/2+.08),y-1.22,2.7+k*.81,.06,1.58,.071,'metal')
          }
        }
      }
      b.box(p.trim,0,h-.32,0,6.48,.46,6.48)
      if (b.mid)type(b,'ELM',white,0,10.53,2.835,1.51)
    } else if (s==='ma') {
      for(const v of [4.7,h-4,h-.29]) b.box(p.trim,0,v,0,w+.47,.32,d+.47)
      if (b.mid) {
        tileBand(b,p,0,h-3.48,3.03,w,.62)
        tileBand(b,p,0,5.15,3.03,w,.47)
        arch(b,p,0,.12,3.18,1.04,2.55)
        for(let i=-1;i<=1;i++)arch(b,p,i*1.64,h-2.87,3,.53,1.25)
        windows(b,p,0,7.7,3.04,2.9,1.83,3)
      }
    } else {
      b.box(p.roof,-.79,h/2,2.69,2.81,h,.27,'metal')
      if (b.mid)for(let i=0;i<10;i++)b.box(p.trim,-2.15+.305*i,h/2,2.86,.12,h,.36)
      for (const t of [4.2,8.4,12.6,h-.44]) {
        b.box(p.roof,0,t,0,6.83,.21,6.61)
        b.box(p.trim,0,t-.2,0,6.12,.18,6.14)
        if(b.mid)windows(b,p,1.58,t-1.48,2.66,1.23,2,2)
      }
      b.box(p.accent,1.61,1.84,2.77,1.5,3.68,.25)
    }
  }
  lantern(b,p,s,0,h,0)
  if(b.mid && s==='gb') {
    b.box(p.accent,0,1.24,4.95,2.4,2.48,.67,'metal')
    b.box(p.trim,0,2.58,5.18,3,.18,1.47)
    windows(b,p,0,1.61,5.29,1.9,1.34,2)
  }
}

// The CC0 shells face -Z in the source kit. Rotate both through π and repaint.
// Only the far level replaces the geometry with hand-fitted envelopes.
function brazil(b,store,p) {
  const model=store?shells.galpao:shells.oficina
  const scale=store?[10.4,8.1,9.1]:[7.3,5.6,6.4]
  const paint={concreto:mineral,metal:0xbec9c5,metal_escuro:ink,telhado_azul:p.roof,
    laranja:0xec782e,vidro:glass,concreto_escuro:0x797e79,amarelo:brass,madeira:0xb47a4e,
    cavaco:0xe2bc7a,escuro:0x263438,asfalto:0x727a78,creme:p.wall,vermelho:0xcb432d,
    vidro_escuro:glass,parede:0xffedd3}
  if (b.mid) {
    for(const [part,[v,ix]] of Object.entries(model)) {
      const k=part.includes('metal')||part==='telhado_azul'?'metal':part.includes('vidro')?'glass':'plaster'
      const pts=[]
      for(let i=0;i<v.length;i+=3)pts.push([-v[i]*scale[0]/1e4,v[i+1]*scale[1]/1e4,-v[i+2]*scale[2]/1e4])
      for(let i=0;i<ix.length;i+=3)b.face(paint[part],[pts[ix[i]],pts[ix[i+1]],pts[ix[i+2]]],k)
    }
  } else {
    const [w,h,d]=scale
    b.box(mineral,0,.03*h,0,w*2,.06*h,d*2)
    if(store) {
      b.box(0xbec9c5,-1.04,3.22,-3.18,16.12,5.89,10.92)
      const a=section(b,'gb',16.95,6.16,2.83,true)
      for(let i=0;i<a.length-1;i++) {
        const u=(i,z)=>[a[i][0]-1.04,a[i][1],z]
        b.face(p.roof,[u(i,2.65),u(i+1,2.65),u(i+1,-9),u(i,-9)])
        for(const z of [2.38,-8.65])b.face(paint.metal,[u(i,z),u(i+1,z),[a[i+1][0]-1.04,6,z],[a[i][0]-1.04,6,z]])
      }
      b.box(ink,-3.64,2.55,2.4,7.28,3.95,.3)
    }else{
      b.box(p.wall,-1.095,2.35,-2.56,10.95,4.03,6.4)
      b.box(p.roof,-1.095,4.64,-2.56,11.24,.56,6.66)
      b.box(p.trim,-1.095,4.1,1.4,10.95,.57,1.86)
      for(let i=0;i<2;i++)b.box(ink,1.45-5.1*i,1.78,.69,4.48,2.94,.2)
      b.box(ink,1.1,5.66,-2.4,3.65,1.27,.3)
    }
  }
  if(!b.mid)return
  if(store) {
    b.box(p.accent,-1,6.04,2.72,10.6,1.19,.29,'metal')
    type(b,'SOL   04',white,-1,6.04,2.88,.79)
    b.box(p.trim,-3.61,5.19,3.29,8,.15,1.68,'metal')
    if(!b.near)return
    for(let i=0;i<9;i++)b.box(p.roof,-7.3+i*.91,5.29,3.28,.061,.083,1.63,'metal')
    for(let i=0;i<7;i++) {
      b.box(p.roof,-9.17,3.31,-8.31+i*1.68,.14,5.58,.097,'metal')
      b.box(p.roof,7.19,3.31,-8.31+i*1.68,.14,5.58,.097,'metal')
    }
    for(let i=0;i<3;i++) b.box(p.accent,5.34-i*.46,3.23,2.51,.14,5.4,.24,'metal')
  } else {
    b.box(p.accent,-1.08,4.74,.84,11.36,.7,.4,'metal')
    type(b,'OFICINA SOL',white,-1.08,4.74,1.055,.48)
    if(!b.near)return
    for(let i=0;i<17;i++)b.box(p.roof,-6.51+i*.68,4.97,-2.59,.076,.086,6.54,'metal')
    for (let x of [-6.18,-1.1,4.02])b.box(p.accent,x,2.1,.85,.14,3.54,.2,'metal')
    for (let i=0;i<5;i++)b.box(p.trim,4.62,3.65,-4.22+i*.87,.48,1.27,.11)
  }
}

export function outbuilding(b,s,store) {
  const p=styles[s]
  if(s==='br')return brazil(b,store,p)
  const w=store?19.2:15.2, d=store?12:8.6, h=store?5.5:4.65, z=d/2
  b.box(p.wall,0,h/2,0,w-.5,h,d,p.kind)
  sideBays(b,p,w,d,h,store?4:3,s)
  roof(b,s,p,w+.29,d,h,store?2.04:1.41,true)
  b.box(mineral,0,.09,z+.68,w+.4,.18,1.94)
  b.box(p.base,0,.4,z+.04,w,.8,.17)
  if(store) {
    for(const sign of [-1,1]) {
      shutter(b,p,sign*4.28,z+.18,5.74,4.19,sign<0?'A':'B',false)
      if(b.mid) {
        b.box(p.trim,sign*4.28,4.61,z+.79,6.42,.2,1.68,'metal')
        for(const u of [-1,1])b.beam(ink,[sign*4.28+u*2.99,3.52,z+.05],[sign*4.28+u*2.99,4.53,z+1.49],.092)
      }
    }
    if (b.near) {
      crate(b,8.35,.18,z+.83,1.28)
      crate(b,8.35,1.34,z+.83,.98)
      for(let i=0;i<7;i++)b.box(brass,-8.58+i*2.8,.186,z+1.47,1.37,.008,.11,'paint')
    }
  } else {
    if(s==='ma'&&b.mid) {
      for(let i=-2;i<=2;i++)arch(b,p,i*2.79,.19,z+.15,1.09,2.34)
    } else {
      for (const sign of [-1,1])windows(b,p,4.3*sign,2.13,z+.11,5.27,2.13,5)
      b.box(p.accent,0,1.72,z+.09,2.46,3.22,.33,'metal')
      windows(b,p,0,2.05,z+.29,2,2.07,2)
      if(b.near)for(const sign of [-1,1])b.box(brass,sign*.15,1.47,z+.48,.07,.44,.09)
    }
    b.box(p.roof,0,3.86,z+1,w+.9,.19,2.48,'metal')
    for (const sign of [-1,1]) for(const x of [1.47,7]) {
      b.box(p.trim,x*sign,1.98,z+1.86,.16,3.76,.16)
      if(b.near) b.beam(p.trim,[x*sign,3.17,z+1.84],[x*sign+.62*sign,3.81,z+1.84],.079)
    }
    if(b.mid) {
      b.box(p.accent,0,4.24,z+2.21,6.1,.92,.17,'paint')
      type(b,p.id+' 5',white,0,4.24,z+2.32,.62)
      if(s==='jp')for (let i=0;i<14;i++)b.box(p.trim,-6.82+i*1.05,4.17,z+.91,.095,.55,2.05)
      if(s==='gb') {
        b.box(p.base,-5.94,h+.86,-1,.86,2.91,.89,'brick')
        b.box(p.trim,-5.94,h+2.25,-1,1,.24,1.03)
      }
    }
  }
  if(b.mid)windows(b,p,0,h*.51,-z-.08,w*.68,h*.37,8)
}
