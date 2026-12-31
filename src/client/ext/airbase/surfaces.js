import * as T from 'three'

// One surface atlas per asset. All silhouettes are built directly at the requested LOD.
const { PI, cos, sin } = Math
const profiles = {
  plaster: [.89, .01, 3.2], metal: [.48, .28, 3.5], glass: [.2, .32, 5],
  brick: [.96, 0, 2.64], cloth: [.91, 0, .6], paint: [.64, .12, 0]
}

function swatch(kind) {
  const n = 128, bytes = new Uint8Array(n*n*4)
  let state = 1425
  const rand = () => (state = (Math.imul(state,1664525) + 1013904223) >>> 0) / 4294967296
  const streak = Array.from({length:n}, () => rand())
  for (let y=0; y<n; y++) for (let x=0; x<n; x++) {
    const row = y>>3, bx = x + (row%2)*8
    let k = 240 + 19*(rand()-.5) + 3*sin(x*.34+y*.08)
    if (kind==='brick') k = (bx%16===0 || y%8===0) ? 252 : 192+28*rand()+20*sin((bx>>4)*41+row*17)
    if (kind==='metal') k = 233+11*streak[x]+7*rand() - (x%16===0?23:0) + (x%16===1?10:0)
    if (kind==='cloth') k = 241 + 5*(x%2) - 8*(y%2) + rand()*6
    if (kind==='glass') k = 219 + 16*cos((x+y*.6)*PI/32) + 15*sin(y*PI/64)
    const i = (y*n+x)*4
    bytes[i] = bytes[i+1] = bytes[i+2] = Math.min(255,k)
    bytes[i+3] = 255
  }
  const map = new T.DataTexture(bytes,n,n)
  map.wrapT = map.wrapS = T.RepeatWrapping
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.needsUpdate=true
  map.name='airbase/'+kind
  return map
}

export function palette() {
  const materials = new Map(), colors = new Map()
  return {
    color(hex) {
      if (!colors.has(hex)) colors.set(hex, new T.Color(hex).toArray())
      return colors.get(hex)
    },
    get(kind) {
      if (!materials.has(kind)) {
        const [roughness,metalness,period] = profiles[kind]
        const mat = new T.MeshStandardMaterial({
          name:'airbase/'+kind, vertexColors:true, roughness, metalness,
          side:T.DoubleSide, map:period ? swatch(kind) : null
        })
        if(kind==='glass') mat.emissive.setHex(0x12202a)
        materials.set(kind, mat)
      }
      return materials.get(kind)
    },
    dispose() {
      for (const mat of materials.values()) { mat.map?.dispose(); mat.dispose() }
      materials.clear()
      colors.clear()
    }
  }
}

const sub = (a,b)=>a.map((x,i)=>x-b[i])
const cross = ([a,b,c],[d,e,f])=>[b*f-c*e,c*d-a*f,a*e-b*d]
const unit = a=>{ const s=Math.hypot(...a);return a.map(v=>v/s) }
export const blend = (a,b,t) => a.map((x,i)=>x+(b[i]-x)*t)
export function builder(lod, paints) {
  const near=lod===0, mid=lod<2, buckets=new Map()

  // A planar triangle or convex quad, with per-face normal and world-oriented UVs.
  function face(c,v,kind='plaster',factor=1) {
    const [a,b,d]=v
    const axis = cross(sub(b,a),sub(d,a))
    if (Math.hypot(...axis)<1e-9) return
    const normal=unit(axis)
    const [nx,ny,nz]=normal.map(Math.abs)
    const flat = ny>nx && ny>nz
    const period = profiles[kind][2] || 1
    const key = mid ? kind : 'paint'
    if (!buckets.has(key)) buckets.set(key,{p:[],n:[],c:[],u:[],i:[]})
    const buf=buckets.get(key)
    const index=buf.p.length/3, col=paints.color(c)
    for (const [x,y,z] of v) {
      const ao = kind==='glass' ? .66+.38*Math.min(1, Math.max(0,(y-Math.min(...v.map(p=>p[1])))*.7)) :
        .76+.24*Math.min(1,Math.max(y*.64,0))
      const f=ao*factor
      buf.p.push(x,y,z)
      buf.n.push(...normal)
      buf.c.push(col[0]*f,col[1]*f,col[2]*f)
      buf.u.push((nx>nz&&!flat?z:x)/period,(flat?z:y)/period)
    }
    buf.i.push(index,index+1,index+2)
    if (v.length===4) buf.i.push(index,index+2,index+3)
  }
  function shell(c,a,b,k='plaster',caps=true) {
    for(let i=0;i<a.length;i++) {
      const j=(i+1)%a.length
      face(c,[a[i],a[j],b[j],b[i]],k)
    }
    if (!caps) return
    for(let i=1;i<a.length-1;i++) {
      face(c,[a[0],a[i+1],a[i]],k)
      face(c,[b[0],b[i],b[i+1]],k)
    }
  }
  function box(c,x,y,z,w,h,d,k='plaster') {
    const l=x-w/2,r=x+w/2,b=y-h/2,t=y+h/2,f=z+d/2,a=z-d/2
    face(c,[[l,b,f],[r,b,f],[r,t,f],[l,t,f]],k)
    face(c,[[r,b,a],[l,b,a],[l,t,a],[r,t,a]],k)
    face(c,[[r,b,f],[r,b,a],[r,t,a],[r,t,f]],k)
    face(c,[[l,b,a],[l,b,f],[l,t,f],[l,t,a]],k)
    face(c,[[l,t,f],[r,t,f],[r,t,a],[l,t,a]],k)
    if (b>.001) face(c,[[l,b,a],[r,b,a],[r,b,f],[l,b,f]],k,.83)
  }
  function beam(c,a,b,w,h=w,k='metal') {
    const vec=unit(sub(b,a))
    const u=unit(cross(vec,Math.abs(vec[1])>.99?[1,0,0]:[0,1,0]))
    const v=cross(vec,u)
    const end=p=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([s,t])=>
      p.map((x,i)=>x+(s*w*u[i]+t*h*v[i])*.5))
    shell(c,end(a),end(b),k)
  }
  function ring(c,x,z,y,h,r,R=r,n=12,k='metal',off=PI/n) {
    const loop=(s,t)=>Array.from({length:n},(_,i)=>{
      const angle=off+PI*2*i/n
      return [x+s*sin(angle),t,z+s*cos(angle)]
    })
    shell(c,loop(r,y),loop(R,y+h),k)
  }
  function finish(name) {
    const group=new T.Group()
    group.name=name+'/LOD'+lod
    let count=0
    for(const [kind,b] of buckets) {
      const geo=new T.BufferGeometry()
      for(const [attr,data,n] of [['position',b.p,3],['normal',b.n,3],['color',b.c,3],['uv',b.u,2]]) {
        geo.setAttribute(attr,new T.Float32BufferAttribute(data,n))
      }
      geo.setIndex(b.i)
      geo.computeBoundingBox()
      geo.computeBoundingSphere()
      const mesh=new T.Mesh(geo,paints.get(kind))
      mesh.name=group.name+'/'+kind
      mesh.castShadow=mesh.receiveShadow=true
      group.add(mesh)
      count+=b.i.length/3
    }
    group.userData.triangles=count
    return group
  }
  return {lod,near,mid,face,box,beam,ring,shell,finish}
}

// A compact hand-drawn stencil alphabet for the building fascia. No external fonts.
const alphabet={
  A:'0e11111f111111', B:'1e11111e11111e', C:'0f10101010100f', D:'1e11111111111e',
  E:'1f10101e10101f', F:'1f10101e101010', G:'0f10101311110e', H:'1111111f111111',
  I:'1f04040404041f', J:'0702020212120c', K:'11121418141211', L:'1010101010101f',
  M:'111b1515111111', N:'11191915131311', O:'0e11111111110e', P:'1e11111e101010',
  Q:'0e11111115120d', R:'1e11111e141211', S:'0f10100e01011e', T:'1f040404040404',
  U:'1111111111110e', V:'11111111110a04', W:'11111115151b11', X:'11110a040a1111',
  Y:'11110a04040404', Z:'1f01020408101f', '0':'0e11131519110e', '1':'040c040404040e',
  '2':'0e11010204081f','3':'1e01010e01011e', '4':'02060a121f0202','5':'1f10101e01011e',
  '6':'0e10101e11110e','7':'1f010204040404','8':'0e11110e11110e','9':'0e11110f01010e'
}
export function type(b,str,c,x,y,z,h) {
  if(!b.mid) return
  const s=h/7, start=x-(str.length*6-1)*s/2
  ;[...str].forEach((ch,i)=>{
    const glyph=alphabet[ch]
    if(!glyph)return
    for(let row=0;row<7;row++) {
      const bits=parseInt(glyph.slice(2*row,2*row+2),16)
      const v=y+(.5*7-1-row)*s
      for(let j=0;j<5;j++) if(bits&(16>>j)) {
        const u=start+(6*i+j)*s
        while(j<4 && (bits&(8>>j))) j++
        const t=start+(6*i+j+1)*s
        b.face(c,[[u,v,z],[t,v,z],[t,v+s,z],[u,v+s,z]],'paint')
      }
    }
  })
}
