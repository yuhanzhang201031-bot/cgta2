import * as T from 'three'
import { type } from './surfaces.js'
const {PI,sin,cos}=Math
const red=0xe85d31, eggshell=0xfff6d9, ink=0x283d47, blue=0x388ca9, gold=0xe6af4e

export function windsock(b) {
  b.box(0x938d80,0,.09,0,1.31,.18,1.31)
  b.ring(ink,0,0,.17,.51,.31,.2,8)
  for(let i=0;i<6;i++) b.ring(i%2?eggshell:red,0,0,.63+.87*i,.87,.078,.078,b.mid?8:5)
  b.ring(ink,0,0,5.82,.19,.133,.133,8)
  b.ring(gold,0,0,6.01,.13,.11,.081,8)
  const n=b.near?16:b.mid?8:5
  const point=(i,t)=>{
    const a=2*PI*i/n, r=(.48-.298*t)*(1+.035*sin(3*a+t*7))
    return [.64+3.01*t,5.61-.22*t-.94*t*t+r*cos(a),r*sin(a)+.14*sin(3*t)]
  }
  for(let i=0;i<n;i++) {
    if(b.mid) {
      b.beam(ink,point(i,0),point(i+1,0),.041)
      if(i%4===0) b.beam(ink,[0,5.72,0],point(i,0),.023)
    }
    const steps=b.near?3:1
    for(let j=0;j<5*steps;j++) {
      const t=j/(5*steps),u=(j+1)/(5*steps)
      b.face(Math.floor(j/steps)%2?eggshell:red,[point(i,t),point(i+1,t),point(i+1,u),point(i,u)],'cloth')
    }
  }
  if(!b.mid)b.beam(ink,[0,5.72,0],point(0,0),.07)
}

export function beacon(b) {
  const n=b.near?16:b.mid?10:6
  b.box(0xb9b0a2,0,.046,0,.6,.092,.6)
  b.ring(ink,0,0,.092,.054,.239,.227,n)
  b.ring(gold,0,0,.146,.22,.108,.074,n)
  b.ring(ink,0,0,.366,.094,.154,.158,n)
  b.ring(0x48bce1,0,0,.46,.14,.142,.138,n,'glass')
  b.ring(0x94e9ff,0,0,.60,.05,.138,.084,n,'glass')
  if(b.near) {
    b.ring(eggshell,0,0,.53,.013,.143,.143,n)
    for(let j=0;j<4;j++) {
      const x=.173*(j%2?1:-1),z=.173*(j<2?1:-1)
      b.ring(ink,x,z,.089,.052,.018,.018,6)
    }
    for(let i=0;i<4;i++) {
      const a=i*PI/2
      b.beam(ink,[.147*sin(a),.45,.147*cos(a)],[.142*sin(a),.622,.142*cos(a)],.012)
    }
  }
}

export function marker(b) {
  for(const s of [-1,1]) {
    b.box(0xb0a99a,s*.73,.065,0,.46,.13,.45)
    b.box(ink,s*.73,.35,0,.11,.67,.11,'metal')
  }
  b.box(gold,0,.8,0,2.19,.85,.19,'paint')
  b.box(ink,0,.8,0,2.084,.75,.218,'paint')
  if(!b.mid) return
  type(b,'P 4',gold,0,.8,.114,.51)
  if(!b.near)return
  for(const s of [-1,1]) {
    b.box(gold,s*.798,.8,.116,.088,.57,.022,'paint')
    b.box(0x54656a,s*.73,.77,-.141,.11,.81,.09,'metal')
  }
}

export function trolley(b) {
  b.box(ink,0,.348,0,2.61,.163,1.39,'metal')
  b.box(gold,0,.452,0,2.71,.094,1.47,'metal')
  for(const s of [-1,1]) {
    for(const t of [-1,1]) {
      const x=s*.98,z=t*.603
      const loop=(r,d)=>Array.from({length:b.near?16:8},(_,i)=>{
        const a=i*PI/(b.near?8:4)
        return [x+r*cos(a),.212+r*sin(a),z+d]
      })
      b.shell(0x233137,loop(.212,-.088),loop(.212,.088))
      if(b.mid)b.shell(0xa5abad,loop(.108,t*.089),loop(.108,t*.107),'metal')
    }
    b.box(blue,s*1.27,.935,0,.08,.89,1.4,'metal')
    if(b.mid) {
      b.box(ink,s*1.27,1.41,0,.11,.072,1.47,'metal')
      for(const t of [-1,1])b.box(ink,s*1.27,.93,t*.66,.1,.94,.084,'metal')
      for(let i=0;i<5;i++)b.box(eggshell,i*.51-1.01,.452,s*.738,.23,.064,.008,'paint')
    }
  }
  const bag=(x,y,z,w,h,d,c)=>{
    b.box(c,x,y+h/2,z,w,h,d,'cloth')
    if(!b.near)return
    for(const s of [-1,1])b.box(ink,x+s*w*.29,y+h/2,z,.046,h+.012,d+.016,'cloth')
    b.box(eggshell,x,y+h*.62,z+d/2+.013,w*.25,h*.17,.02,'paint')
  }
  bag(-.71,.5,.07,.87,.44,.96,0xb25432)
  bag(-.7,.95,.09,.76,.27,.79,0xc99861)
  bag(.06,.5,0,.56,.75,1.05,0x346e70)
  bag(.757,.5,-.04,.73,.51,1.11,0x895339)
  if(b.mid) {
    b.beam(ink,[-1.26,.33,0],[-2.19,.57,0],.075)
    b.box(gold,-2.21,.572,0,.087,.074,.38,'metal')
  }
}

// Visual cloth sculpture. The two authored poses share topology.
// No forces, aircraft, rigging parameters, or time source enter this module.
export function canopy(b,paints) {
  const stripes=12, samples=b.near?8:b.mid?4:2, n=samples*stripes
  const rows=b.near?13:b.mid?7:4
  const p=[],fold=[],colors=[],uv=[],indices=[]
  const color=[red,eggshell,0x214e65,0xffad50].map(x=>paints.color(x))
  const point=(i,j,closed,trim=0)=>{
    const a=i*2*PI/n, t=j/rows
    const pleat=sin(a*stripes/2)**2
    const crown=t*1.53
    const r=closed ? .12+.22*t+.045*sin(6*a)+.052*pleat :
      .162+2.03*sin(crown)+.081*pleat*sin(crown*1.39)+trim
    const z=closed ? 1.5-1.19*t+.055*sin(4*a)*t :
      3.02+1.64*cos(crown)+.16*pleat*t+.017*sin(3*a+11*t)*t+trim
    return [r*cos(a),r*sin(a),z]
  }
  function strip(i,j,kind,w=1,dy=1,lift=0) {
    const k=p.length/3
    for(const [a,t] of [[i,j],[i+w,j],[i+w,j+dy],[i,j+dy]]) {
      p.push(...point(a,t,false,lift))
      fold.push(...point(a,t,true,lift))
      colors.push(...color[kind])
      uv.push(a/n*16,t/rows*4)
    }
    indices.push(k,k+2,k+1,k,k+3,k+2)
  }
  for(let i=0;i<n;i++) {
    const index=Math.floor(i/samples)
    for(let j=0;j<rows;j++) {
      strip(i,j,j===0?2:j===rows-1?(index%2?3:2):index%2)
      if(b.near&&i%samples===0)strip(i,j,2,.12,1,.009)
    }
    if(i%samples===0) {
      const a=i*2*PI/n, anchor=(dx)=>[dx*cos(a)-.009*sin(a),dx*sin(a)+.009*cos(a),0]
      const k=p.length/3
      for (const target of [p,fold]) {
        const rim=point(i,rows,target===fold)
        target.push(...anchor(.046),...anchor(.065),rim[0]+.014*cos(a),rim[1]+.014*sin(a),rim[2],...rim)
        // Wider tangential edge keeps the ribbon visible from the side.
        target[target.length-6]-=.015*sin(a)
        target[target.length-5]+=.015*cos(a)
      }
      for(let j=0;j<4;j++){colors.push(...color[2]);uv.push(j%2,j>>1)}
      indices.push(k,k+1,k+2,k,k+2,k+3)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(indices)
  g.computeVertexNormals()
  const alt=new T.BufferGeometry()
  alt.setIndex(indices)
  alt.setAttribute('position',new T.Float32BufferAttribute(fold,3))
  alt.computeVertexNormals()
  g.morphAttributes.position=[alt.getAttribute('position')]
  g.morphAttributes.normal=[alt.getAttribute('normal')]
  g.computeBoundingBox()
  g.computeBoundingSphere()
  const mesh=new T.Mesh(g,paints.get('cloth'))
  mesh.name='canopy/cloth/LOD'+b.lod
  mesh.castShadow=mesh.receiveShadow=true
  const group=b.finish('canopy')
  group.add(mesh)
  group.userData.triangles=indices.length/3
  return group
}
