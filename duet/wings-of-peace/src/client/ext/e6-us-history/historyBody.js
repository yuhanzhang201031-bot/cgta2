import * as T from 'three'
import {historyProfile} from './portraits.js'
import {drawDetails} from './relief.js'

const tau = Math.PI * 2
const clamp = x => Math.min(1, Math.max(0, x))
const swell = (x, a, b) => Math.sin(Math.PI * clamp((x-a)/(b-a))) ** 2

// Sculpt the rendered shell only. The section table, canopy, adjoining parts,
// end loops, outer length, scale and origin stay owned by the base builder.
function sculptShell(s, p, geo, n, m, {zN,Lb}) {
  const {position:v} = geo.attributes
  const first = s.body[0].f, end = s.body.at(-1).f
  const hood = s.canopy.zf0/s.L, rear = s.canopy.zf1/s.L
  const nose = Math.max(first, s.livery.radomeTo || 0)
  const fs = [], stride = n+1
  for(let i=0; i<=m; i++){
    const f = (zN-v.getZ(i*stride))/Lb
    fs.push(f)
    const front = swell(f, nose, Math.max(nose+.092, hood+.025))
    const chin = swell(f, nose+.019, Math.max(nose+.14, hood+.075))
    const crest = swell(f, rear-.012, Math.min(end-.085, rear+.325))
    const taper = swell(f, Math.max(.54,rear+.065), end-.050)
    for(let j=0; j<=n; j++){
      const k = i*stride+j, a = tau*j/n
      const c = Math.cos(a), h = Math.sin(a)
      const shoulder = Math.max(0,h)**3
      // Slightly fuller cheeks and chin, a faired crown and a tucked tail.
      v.setX(k,v.getX(k)*(1+.009*(p.cheek*front*c*c+p.tail*taper*shoulder)))
      const dy = .0055*p.spine*crest*Math.max(0,h)**10 -
        .0039*p.chin*chin*Math.min(0,h)**4
      v.setY(k,v.getY(k)+dy)
    }
  }
  geo.computeVertexNormals()
  // The loft uses separate vertices on either side of its circumferential seam.
  const normal = geo.attributes.normal
  const a = new T.Vector3(), b = new T.Vector3()
  for(let i=0; i<=m; i++){
    const k = i*stride
    a.fromBufferAttribute(normal,k).add(b.fromBufferAttribute(normal,k+n)).normalize()
    normal.setXYZ(k,a.x,a.y,a.z)
    normal.setXYZ(k+n,a.x,a.y,a.z)
  }
  return fs
}

// Sample the existing triangle, including its diagonal. This keeps narrow inlays
// seated on both LODs even where a smooth mathematical curve would float above it.
function skinSampler(geo,fs,n) {
  const {position,normal} = geo.attributes
  const m=fs.length-1, stride=n+1
  return function at(f,angle,lift=0){
    let lo=0, hi=m
    while(hi-lo>1){
      const mid=(lo+hi)>>1
      if(fs[mid] <= f) lo=mid
      else hi=mid
    }
    const x=clamp((f-fs[lo])/(fs[hi]-fs[lo]))
    const v=(angle/tau-Math.floor(angle/tau))*n
    const j=Math.min(n-1,Math.floor(v)), y=v-j
    const i=lo*stride+j, d=i+stride+1
    const upper=x+y>1
    const i0=upper?d:i, i1=i+stride, i2=i+1
    const w1=upper?1-y:x, w2=upper?1-x:y, w0=1-w1-w2
    const mix=(attr,k)=>attr.array[i0*3+k]*w0+attr.array[i1*3+k]*w1+attr.array[i2*3+k]*w2
    const nx=mix(normal,0), ny=mix(normal,1), nz=mix(normal,2)
    return [mix(position,0)+nx*lift,mix(position,1)+ny*lift,mix(position,2)+nz*lift,nx,ny,nz]
  }
}

function temper(s,p,body,fs,n){
  const color=body.attributes.color
  const alloy=p.coat==='alloy'||p.coat==='plain'
  const dark=p.coat==='night'||p.coat==='navy'
  const t=new T.Color(), wash=new T.Color(0x637885)
  for(let i=0; i<fs.length; i++){
    const f=fs[i], panel=p.seams.filter(line=>line<f).length
    const sheen=[.035,-.04,.007,.052,-.033,.021,-.026,.017,-.051,.034,-.008][panel%11]
    for(let j=0;j<=n;j++){
      const a=tau*j/n, j0=i*(n+1)+j, h=Math.sin(a)
      const row=(h>.68?.025:h<-.56?-.044:-.012)
      const tooth=Math.cos(347*f+31*h)*.008+Math.cos(119*f-13*h)*.007
      const shade=1+(alloy?1.6:dark?1.9:1)*(sheen+row+tooth)
      t.fromBufferAttribute(color,j0)
      if(f>(s.livery.radomeTo||0)){
        t.multiplyScalar(shade)
        if(dark)t.lerp(wash,.048+.05*Math.max(h,0))
        if(alloy)t.b*=1+.022*Math.cos(panel*1.8+h)
      }
      color.setXYZ(j0,t.r,t.g,t.b)
    }
  }
}

// Return false to leave every other builder path untouched.
export function historyBody(s,bucket,tools,options){
  const p=historyProfile(s.id)
  if(!p)return false
  const {near,Lb,zN,loft}=tools
  // Retain the Sabre's original lip vertex count at both distances.
  // The F106A gallery outline has a fixed topology contract in v0.
  const fixed=s.id==='f106a'
  const n=fixed?(near?32:12):(near?48:(s.sabre?24:16))
  // Three early Sabre studies depend on the original forward surface grid.
  const m=fixed?(near?60:14):(near?(s.recess?72:84):(s.sabre?25:18))
  const body=loft(s.body,Lb,zN,n,m,{...options,openNose:!!s.noseIntake,openTail:!!s.openTail})
  const fs=sculptShell(s,p,body,n,m,tools)
  drawDetails(s,p,bucket,tools,skinSampler(body,fs,n),n)
  // Leave the body last within its existing paint bucket, as v0 expects.
  bucket.add('paint',body,undefined,true)
  temper(s,p,body,fs,n)
  return true
}
