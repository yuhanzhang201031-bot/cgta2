// Local artwork coordinates only. A unit has no physical scale. X across, Y up, +Z bow.
// Geometry is emitted in three material batches. Every vertex carries a painted linear colour.
export const sides = [-1, 1]
export const lerp = (a, b, u) => a + u * (b - a)
const blend = (a, b, u) => a.map((v, i) => lerp(v, b[i], u))
export const shade = (col, f) => col.map(v => v * f)
export const rgb = n => [16,8,0].map(s => {
  const x = ((n >> s) & 255) / 255
  return x <= .04045 ? x/12.92 : Math.pow((x+.055)/1.055,2.4)
})
export function palette(spec) {
  const p = {}
  for (const [key,value] of Object.entries(spec)) p[key] = rgb(value)
  return p
}
const {sin, cos, PI} = Math
const TAU = 2 * PI
export function paint(far) {
  const groups = Array.from({length:3},()=>({position:[],color:[]}))
  function tri(a,b,c,col,slot=0) {
    const g = groups[far ? 0 : slot]
    g.position.push(...a,...b,...c)
    g.color.push(...col,...col,...col)
  }
  function quad(a,b,c,d,col,slot=0) {
    tri(a,b,c,col,slot)
    tri(a,c,d,col,slot)
  }
  function cap(loop,col,slot=0) {
    // Convex or star-shaped loops only.
    const centre = [0,1,2].map(i=>loop.reduce((a,p)=>a+p[i],0)/loop.length)
    loop.forEach((a,i)=>tri(a,loop[(i+1)%loop.length],centre,col,slot))
  }
  function skin(bottom,top,col,slot=0) {
    bottom.forEach((a,i)=>{
      const j=(i+1)%bottom.length
      quad(a, bottom[j], top[j], top[i],col,slot)
    })
  }
  function profile(x,y,z,w,d,c) {
    const a=w/2,b=d/2,r=Math.min(c,a*.9,b*.9)
    const path = r > 0 ? [[-a+r,-b],[a-r,-b],[a,-b+r],[a,b-r],[a-r,b],[-a+r,b],[-a,b-r],[-a,-b+r]]
                       : [[-a,-b],[a,-b],[a,b],[-a,b]]
    return path.map(([u,v])=>[x+u,y,z+v])
  }
  // Stacked hand-drawn silhouettes. Rows describe a level, centre, width and length.
  function loft(rows,c,colors,slot=0) {
    const loops = rows.map(([y,x,z,w,d])=>profile(x,y,z,w,d,c))
    for(let i=1;i<loops.length;i++) skin(loops[i-1],loops[i],colors[i-1],slot)
    cap(loops[0],shade(colors[0],.59),slot)
    cap(loops.at(-1),colors.at(-1),slot)
  }
  function box(x,y,z,w,h,d,col,c=0,slot=0) {
    loft([[y,x,z,w,d],[y+h,x,z,w,d]],c,[col],slot)
  }
  function rod(a,b,r,col,n=5,slot=1,rEnd=r) {
    const axis=b.map((v,i)=>v-a[i])
    const len = Math.hypot(...axis)
    const [x,y,z] = axis.map(v=>v/len)
    const u = Math.abs(y)>.97 ? [y,-x,0] : [z,0,-x]
    const t = Math.hypot(...u)
    const [i,j,k] = u.map(v=>v/t)
    const v = [y*k-z*j,z*i-x*k,x*j-y*i]
    function circle(pt,rad) {
      return Array.from({length:n},(_,l)=>{
        const ang = TAU*l/n
        return pt.map((p,q)=>p+rad*(u[q]/t*cos(ang)+v[q]*sin(ang)))
      })
    }
    const first=circle(a,r),last=circle(b,rEnd)
    skin(first,last,col,slot)
    cap(first,col,slot)
    cap(last,col,slot)
  }
  function disc(x,y,z,r,col,h=.1,n=16,top=r,slot=0) {
    rod([x,y,z],[x,y+h,z],r,col,n,slot,top)
  }
  // Painted graphics on any two basis vectors.
  function decal(origin,u,v,col,warp=pt=>pt) {
    const point = (s,t)=>warp(origin.map((a,i)=>a+s*u[i]+t*v[i]))
    function mark(a,b,c,d,ink=col) {
      if(d) quad(point(...a),point(...b),point(...c),point(...d),ink)
      else tri(point(...a),point(...b),point(...c),ink)
    }
    function stroke(x,y,x1,y1,width,ink=col) {
      const f=.5*width/Math.hypot(x1-x,y1-y)
      const a=(y-y1)*f,b=(x1-x)*f
      mark([x+a,y+b],[x-a,y-b],[x1-a,y1-b],[x1+a,y1+b],ink)
    }
    function ring(r,width,n=32,inks=[col]) {
      const xy = (a,b)=>[cos(TAU*a/n)*b,sin(TAU*a/n)*b]
      for (let i=0;i<n;i++) mark(xy(i,r),xy(i,r-width),xy(i+1,r-width),xy(i+1,r),inks[i%inks.length])
    }
    function digits(num) {
      const paths = '0'+num
      ;[...paths].forEach((d,i)=>{
        const segments = [
          [-.27,.5,.27,.5],[.215,.5,.215,0],[.215,0,.215,-.5],
          [-.27,-.5,.27,-.5],[-.215,0,-.215,-.5],[-.215,.5,-.215,0],[-.27,0,.27,0]
        ]
        for(const k of ['012345','12','01643','01623'][+d]) {
          const [a,b,c,e]=segments[+k], x=i*.71-.355
          stroke(x+a,b,x+c,e,.115)
        }
      })
    }
    function wing() {
      for (const s of sides) {
        mark([0,-.45],[s, .55],[s*.2,.26],null)
        mark([s*.27,-.36],[s*.8,.15],[s*.54,-.18],null)
      }
    }
    return {mark,stroke,ring,digits,wing}
  }
  return {groups,tri,quad,skin,cap,loft,box,rod,disc,decal,far}
}

export function sample(rows,t) {
  let i = 1
  while (i < rows.length-1 && rows[i][0]<t) i++
  const a=rows[i-1], b=rows[i]
  return blend(a,b,(t-a[0])/(b[0]-a[0]))
}
