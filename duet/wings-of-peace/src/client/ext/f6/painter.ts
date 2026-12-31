import * as T from 'three'
import type { F6Tier } from './palette'

export type V = [number,number,number]
type UV = [number,number]
export type Chart = (u:number,v:number)=>V
type Dye = number | ((u:number,v:number)=>number)
type Layer = 'enamel'|'foil'|'ink'|'glass'|'metal'|'print'
const layers:Layer[] = ['enamel','foil','ink','glass','metal','print']
const hues = new Map<number,T.Color>()
const color=(c:number)=>{
  if(!hues.has(c)) hues.set(c,new T.Color(c))
  return hues.get(c)!
}
export const blend=(a:number,b:number,t:number)=>color(a).clone().lerp(color(b),Math.max(0,Math.min(1,t))).getHex()
export const lerp=(a:number,b:number,t:number)=>a+(b-a)*t
export const tau = Math.PI*2
export const pow=(x:number,n:number)=>Math.sign(x)*Math.abs(x)**n
function state(){return {pts:[] as number[], cols:[] as number[], ix:[] as number[]}}
type Batch=ReturnType<typeof state>
function vertex(b:Batch,[x,y,d]:V,tint:number){
  const c=color(tint)
  b.cols.push(c.r,c.g,c.b)
  return b.pts.push(x,y,-d)/3-1
}
// A short curve interpolator for the hand-drawn contours. Uses no physical units.
export function curve(rows:readonly number[][],coord:number,smooth=true){
  const i=Math.min(rows.length-2,Math.max(0,Math.floor(coord)))
  const t=Math.min(1,Math.max(0,coord-i))
  const a=rows[i],b=rows[i+1],p=rows[Math.max(i-1,0)],q=rows[Math.min(i+2,rows.length-1)]
  return a.map((v,j)=>{
    if(!smooth||j===0)return lerp(v,b[j],t)
    const slope=(x:number,y:number)=>x*y<=0?0:2*x*y/(x+y)
    return v+(b[j]-v)*t*t*(3-2*t)+t*(1-t)*((1-t)*slope(v-p[j],b[j]-v)-t*slope(b[j]-v,q[j]-b[j]))
  })
}

export class Painter {
  readonly near:boolean
  readonly far:boolean
  readonly pieces=new Map<Layer,Batch>(layers.map(k=>[k,state()]))
  constructor(readonly lod:F6Tier){
    this.near=lod==='near';this.far=lod==='far'
  }
  steps(a:number,b:number,c:number){return this.near?a:this.far?c:b}
  grid(f:Chart,du:number,dv:number,dye:Dye,layer:Layer='enamel',wrap=false){
    const b=this.pieces.get(layer)!, base=b.pts.length/3, w=wrap?dv:dv+1
    for(let i=0;i<=du;i++)for(let j=0;j<w;j++){
      const u=i/du,v=j/dv
      vertex(b,f(u,v),typeof dye==='number'?dye:dye(u,v))
      if(i<du&&j<dv){
        const l=base+i*w+j,r=base+i*w+(j+1)%w
        b.ix.push(l,l+w,r,r,l+w,r+w)
      }
    }
    // Evaluate decals on this same triangulation, including the final wrap.
    return ((u:number,v:number):V=>{
      u=Math.max(0,Math.min(1,u))*du
      v=(wrap?v-Math.floor(v):Math.max(0,Math.min(1,v)))*dv
      const i=Math.min(du-1,Math.floor(u)),j=Math.min(dv-1,Math.floor(v)),a=u-i,h=v-j
      const l=base+i*w+j,r=base+i*w+(j+1)%w
      const top=a+h<=1, p=top?l:r+w,q=top?l+w:r,s=top?r:l+w
      const mix=(k:number)=>b.pts[p*3+k]*Math.abs(1-a-h)+b.pts[q*3+k]*(top?a:1-a)+b.pts[s*3+k]*(top?h:1-h)
      return [mix(0),mix(1),-mix(2)]
    }) as Chart
  }
  cap(f:Chart,u:number,steps:number,dye:number,layer:Layer='enamel'){
    const b=this.pieces.get(layer)!, points=Array.from({length:steps},(_,j)=>f(u,j/steps))
    const o=vertex(b,points.reduce<V>((a,v)=>[a[0]+v[0]/steps,a[1]+v[1]/steps,a[2]+v[2]/steps],[0,0,0]),dye)
    points.forEach(p=>vertex(b,p,dye))
    for(let j=0;j<steps;j++)b.ix.push(o,o+j+1,o+1+(j+1)%steps)
  }
  band(f:Chart,u0:number,u1:number,v0:number,v1:number,c:Dye,du=1,dv=1,layer:Layer='foil'){
    this.grid((s,t)=>f(lerp(u0,u1,s),lerp(v0,v1,t)),du,dv,c,layer)
  }
  // Four-sided patch and two-point tapered stroke in the surface's local coordinates.
  shape(f:Chart,[a,b,c,d]:[UV,UV,UV,UV],paint:Dye,du=2,dv=2,layer:Layer='print'){
    this.grid((s,t)=>f(lerp(lerp(a[0],b[0],s),lerp(d[0],c[0],s),t),
      lerp(lerp(a[1],b[1],s),lerp(d[1],c[1],s),t)),du,dv,paint,layer)
  }
  bar(f:Chart,[a,b]:UV,[c,d]:UV,width:number,paint:number,n=6,layer:Layer='ink'){
    const l=Math.hypot(c-a,d-b),x=(b-d)/l*width*.5,y=(c-a)/l*width*.5
    this.shape(f,[[a-x,b-y],[c-x,d-y],[c+x,d+y],[a+x,b+y]],paint,n,1,layer)
  }
  number(f:Chart,digits:string,u:number,v:number,w:number,h:number,c:number){
    const segs=[[.12,.05,.88,.05],[.91,.09,.91,.47],[.91,.53,.91,.91],[.12,.95,.88,.95],[.09,.53,.09,.91],[.09,.09,.09,.47],[.12,.5,.88,.5]]
    const masks:Record<string,string>={'0':'012345','2':'01643','4':'5612','6':'023456'}
    for(let i=0;i<digits.length;i++)for(const ch of masks[digits[i]]){
      const [a,b,x,y]=segs[+ch]
      const map=(p:number,q:number):UV=>[u+w*(i*1.26+p+.14*(1-q)),v+h*q]
      this.bar(f,map(a,b),map(x,y),Math.min(Math.abs(w)*.16,Math.abs(h)*.115),c,2)
    }
  }
  finish(name:string){
    const group=new T.Group()
    group.name=name
    for(const [layer,b] of this.pieces){
      if(!b.ix.length)continue
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(b.pts,3))
      g.setAttribute('color',new T.Float32BufferAttribute(b.cols,3))
      g.setIndex(b.ix)
      g.computeVertexNormals()
      g.computeBoundingSphere()
      const off={enamel:0,foil:-1,print:-2,ink:-3,glass:0,metal:0}[layer]
      const mat=new T.MeshStandardMaterial({
        side:T.DoubleSide,vertexColors:true,roughness:layer==='glass'?.18:layer==='metal'?.42:.67,
        metalness:layer==='glass'?.24:layer==='metal'?.57:.09,
        polygonOffset:!!off,polygonOffsetFactor:off*.72,polygonOffsetUnits:off*3
      })
      const part=new T.Mesh(g,mat)
      part.name=name+'/'+layer
      part.castShadow=part.receiveShadow=!off
      group.add(part)
    }
    return group
  }
}

