/**
 * 月翎 / Moonplume · isolated, original surface relief for Three.js.
 * XY is the art plane. The back is at Z = 0. No world scale, sockets or state.
 * Call dispose() on the returned object when this copy leaves the art scene.
 */
export const id = 'f32-moonplume'
const PI = Math.PI
const tau = PI * 2
const mix = (a, b, t) => a + (b - a) * t
const clamp = t => Math.min(1, Math.max(0, t))

// Opposing cubic outlines. Each feather has its own sweep, tip and section.
const leaves = [
  [[-1.69,.68, -.91,1.40, .65,.48, 2.66,1.05],
   [-1.69,.68, -.91,1.04, .88,-.03, 2.66,1.05], 0x247b98,0xfaffdf],
  [[-1.04,.38, -.21,.82, 1.07,-.04, 2.91,.82],
   [-1.04,.38, -.38,.46, 1.43,-.62, 2.91,.82], 0x205da0,0x55ecd9],
  [[-.81,.15, .30,.51, 1.20,-.64, 2.71,.34],
   [-.81,.15, .33,.01, 1.48,-1.21, 2.71,.34], 0x174270,0x23baca],
  [[-.82,-.10, .08,.02, 1.06,-1.06, 2.38,-.21],
   [-.82,-.10, -.12,-.32, .98,-1.61, 2.38,-.21], 0x194870,0x8bf3d6],
  [[-.98,-.36, -.26,-.38, .43,-1.20, 1.70,-.77],
   [-.98,-.36, -.41,-.77, .38,-1.45, 1.70,-.77], 0x3085a1,0xf6fff5],
  [[-2.11,-.54, -1.53,-1.16, -.75,-.28, .31,-1.08],
   [-2.11,-.54, -1.68,-1.36, -.68,-.72, .31,-1.08], 0x1e657f,0x74dccc],
]
function cubic(a, t) {
  const s = 1 - t
  const xy = i => s*s*s*a[i] + 3*s*s*t*a[i+2] + 3*s*t*t*a[i+4] + t*t*t*a[i+6]
  return [xy(0), xy(1)]
}

// One indexed mesh per finish, including the individually cut channels.
function batch(T, name, props, unlit = false) {
  const p = [], c = [], index = []
  function surface(n, rows, sample) {
    const base = p.length / 3
    for (let j = 0; j < rows.length; ++j) for (let i = 0; i <= n; ++i) {
      const [x,y,z,color] = sample(i/n, rows[j], j)
      p.push(x,y,z)
      c.push(color.r, color.g, color.b)
      if (i && j) {
        const b = base + j*(n+1) + i, a = b-n-1
        index.push(a-1,a,b, a-1,b,b-1)
      }
    }
  }
  function finish(root) {
    if (!index.length) return
    const geom = new T.BufferGeometry()
    geom.setAttribute('position', new T.Float32BufferAttribute(p,3))
    geom.setAttribute('color', new T.Float32BufferAttribute(c,3))
    geom.setIndex(index)
    geom.computeVertexNormals()
    geom.computeBoundingSphere()
    const mat = new (unlit ? T.MeshBasicMaterial : T.MeshStandardMaterial)({vertexColors:true,side:T.DoubleSide,...props})
    const mesh = new T.Mesh(geom,mat)
    mesh.name = mat.name = id + '/' + name
    mesh.castShadow = !unlit
    mesh.receiveShadow = !unlit
    root.add(mesh)
  }
  return {surface,finish}
}

export function createMoonplume(T, {lod = 'near', radiance = .65} = {}) {
  if (!Number.isFinite(radiance)) throw new TypeError('Finite radiance required')
  if (lod !== 'near' && lod !== 'far') throw new RangeError('Use near or far')
  const fine = lod === 'near'
  const root = new T.Group()
  root.name = id + '/' + lod
  const color = hex => new T.Color(hex)
  const metal = batch(T,'gold',{metalness:.72,roughness:.27})
  const enamel = batch(T,'enamel',{metalness:.21,roughness:.24})
  const velvet = fine ? batch(T,'midnight',{metalness:.23,roughness:.43}) : enamel
  const opal = batch(T,'opal',{metalness:.08,roughness:.18,emissive:0x47edd6})
  const corona = fine ? batch(T,'corona',{
    transparent:true,depthWrite:false,toneMapped:false,forceSinglePass:true,
    blending:T.AdditiveBlending
  },true) : null
  const gold = color(0xffc66b), light = color(0xffecb2), edge = color(0x875733)
  const black = color(0x0c2235), lagoon = color(0x135e70)
  const white = color(0xe4fff6), ice = color(0x38ddde)
  const cx = -1.46, cy = .016
  const count = fine ? 80 : 30

  // Crown and shadow rim. Polar surfaces run anticlockwise, outside to inside.
  function ring(b,x,y,start,sweep,n,profile) {
    b.surface(n,profile,(t,[r,z,tint])=>{
      const a = start + sweep*t
      return [x+Math.cos(a)*r,y+Math.sin(a)*r,z,tint]
    })
  }
  function arc(b,x,y,r,w,z,a,len,tint,n) {
    ring(b,x,y,a,len,n,[[r+w,z,tint],[r-w,z,tint]])
  }
  function bead(b,x,y,r,z,h,a,d,n) {
    const profile = fine ? [[1,0,a],[.84,.43,a],[.61,.77,d],[.32,.95,d],[.0001,1,d]]
                         : [[1,0,a],[.0001,1,d]]
    ring(b,x,y,0,tau,n,profile.map(([k,v,col])=>[k*r,z+v*h,col]))
  }

  // Additive gradients fall to black at the rim without a transparency texture.
  function halo(x,y,z,r) {
    if (!corona) return
    const intensities = [[1,0],[.74,.0003],[.52,.009],[.30,.11],[.12,.52],[.0001,.84]]
    ring(corona,x,y,0,tau,24,intensities.map(([u,v])=>[u*r,z,color(0x36f9ee).multiplyScalar(v)]))
  }
  // Near silhouette: fluted edge, two interrupted golden circles, individual
  // vitreous barbs and fine curved glints. Far silhouette keeps the same tips.
  for (const [j,[upper,lower,base,tip]] of leaves.entries()) {
    const n = fine ? 40 : 9
    const dark = color(base), bright = color(tip)
    const point = (t,v,h=0) => {
      const a = cubic(upper,t), b = cubic(lower,t)
      return [mix(a[0],b[0],v),mix(a[1],b[1],v),h]
    }
    const z = .039 + (5-j)*.008
    const profile = fine ? [[0,0],[.05,.021],[.39,.068],[.48,.071],[.54,.062],[.89,.037],[1,0]]
                         : [[0,0],[.44,.069],[1,0]]
    const height = (t,v) => {
      const k = profile.findIndex(row=>row[0]>=v)
      const [x0,y0] = profile[Math.max(0,k-1)], [x1,y1] = profile[k]
      return z + (x0===x1 ? y1 : mix(y0,y1,(v-x0)/(x1-x0))) * Math.sin(PI*t)**.55
    }
    const pos = (t,v,delta=0) => point(t,v,height(t,v)+delta)
    // A slight trim at the ends avoids degenerate cap triangles.
    const u = t => .001+.998*t
    velvet.surface(n,[[0,.001],[0,z],[1,z],[1,.001]],(t,[v,h])=>[...point(u(t),v,h),black])
    enamel.surface(n,profile,(t,[v])=>{
      const k = u(t)
      const paint = dark.clone().lerp(bright,clamp(.02+.57*k+.20*Math.sin(PI*k)+.18*Math.cos(k*8+j)))
      paint.multiplyScalar(.47+.51*Math.sin(v*PI)+.13*Math.cos(6*PI*k+v*5))
      if (v===.48) paint.lerp(white,.17)
      return [...pos(k,v),paint]
    })
    function stroke(b,v0,v1,z0,tint) {
      b.surface(n,[v0,v1],(t,v)=>[...pos(u(t),v,z0),tint])
    }
    stroke(metal,.005,fine ? .043:.09,.003,gold)
    if (!fine) {
      if (j===1 || j===4) stroke(opal,.385,.51,.011,ice)
      continue
    }
    stroke(metal,.93,.986,.003,light)
    stroke(metal,.432,.458,.003,light)
    if (j===1 || j===4) {
      stroke(opal,.466,.543,.006,ice)
      corona.surface(n,[.22,.48,.81],(t,v)=>{
        const s = v===.48 ? .38*Math.sin(t*PI)**.65 : 0
        return [...pos(u(t),v,.022),ice.clone().multiplyScalar(s)]
      })
    }
    // Slim raised gold branches with a second, darker edge.
    for (let k=0;k<8;++k) {
      const f = .20+k*.085
      metal.surface(6,[0,.0045],(t,d)=>{
        const q = f+.091*t-.025*t*t+d
        return [...pos(q,.553+t*.36,.004), t<.5 ? light:gold]
      })
    }
  }

  ring(velvet,cx,cy,.45,tau,count, fine ?
    [[.812,.002,black],[.812,.079,black],[.795,.115,lagoon],[.747,.135,black],
     [.710,.144,lagoon],[.555,.150,black],[.0001,.166,lagoon]] :
    [[.81,.002,black],[.81,.13,black],[.726,.147,lagoon],[.0001,.166,black]])
  ring(metal,cx,cy,.4,tau,count, fine ?
    [[.82,.086,edge],[.819,.130,gold],[.803,.156,light],[.781,.162,gold],[.764,.139,edge]] :
    [[.827,.136,gold],[.76,.161,gold]])
  if (fine) {
    arc(metal,cx,cy,.719,.006,.156,0,tau,light,76)
    for(let k=0;k<52;k++){
      const a = k*tau/52
      arc(metal,cx,cy,.673,k%4===0 ? .031:.011,.154,a,.014,gold,1)
    }
    arc(metal,cx,cy,.899,.014,.11,1.84,2.49,light,36)
    arc(metal,cx,cy,.965,.006,.085,2.12,1.46,gold,24)
    arc(opal,cx,cy,.899,.019,.113,2.68,.62,ice,16)
    for (const a of [1.85,2.36,3.74,4.31]) {
      bead(metal,cx+.899*Math.cos(a),cy+.899*Math.sin(a),.035,.118,.025,gold,light,9)
    }
  }

  // Sculpted moon. The concave inner contour is independent of the outer arc.
  const sections = fine ? [[0,0,edge],[.035,.03,light],[.27,.088,gold],[.53,.099,light],[.9,.049,gold],[1,0,edge]]
                        : [[0,0,gold],[.42,.089,light],[1,0,gold]]
  metal.surface(fine?44:14,sections,(t,[v,h,col])=>{
    const u = .001+.998*t, a = 1.24 + (tau-2*1.24)*u
    const x = .573*Math.cos(a)+.353*Math.sin(PI*u)*v
    return [cx+x,cy+.573*Math.sin(a),.175+h*Math.sin(PI*u),col]
  })
  bead(opal,cx+.13,cy,.205,.172,.138,ice,white,fine?40:20)
  halo(cx+.13,cy,.219,.478)
  arc(metal,cx+.13,cy,.225,.014,.181,0,tau,light,fine?48:20)
  if (fine) {
    arc(metal,cx+.13,cy,.312,.006,.171,-1.4,2.8,gold,32)
    bead(metal,cx+.457,cy,.031,.174,.039,gold,light,12)
    for (const a of [-1.16,.85,1.41]) {
      bead(opal,cx+.13+.365*Math.cos(a),cy+.365*Math.sin(a),.018,.17,.02,ice,white,8)
    }
  }
  // Small four-point light cuts and a thin, tapering wake.
  function star(x,y,r) {
    halo(x,y,.071,1.65*r)
    for (const sign of [-1,1]) {
      opal.surface(6,[0,1],(t,v)=>{
        const k = .978*t
        return [x+(2*v-1)*r*.64*(1-k)**2.6,y+sign*k*r,.054+.018*(1-k),white]
      })
    }
  }
  star(-2.67,.057,.216)
  star(1.65,.952,.12)
  if (fine) {
    star(-2.50,.47,.074)
    star(-2.72,-.27,.06)
    star(.85,.925,.058)
    star(2.27,-.655,.083)
    for(const side of [-1,1]){
      metal.surface(30,[0,1],(t,v)=>{
        const [x,y] = cubic(side===1?[-.74,1.014,-.06,1.18,.59,.728,1.446,.931]:
          [1.95,-.95,2.5,-.85,2.78,-.22,2.90,.25],t)
        return [x,y+v*(.004+.012*Math.sin(PI*t)),.041,gold]
      })
    }
  }

  for(const b of new Set([velvet,enamel,metal,opal])) b.finish(root)
  if (corona) corona.finish(root)
  const haloMaterial = root.getObjectByName(id+'/corona')?.material
  const lightMaterial = root.getObjectByName(id+'/opal').material
  function setRadiance(amount) {
    if (!Number.isFinite(amount)) throw new TypeError('Finite radiance required')
    lightMaterial.emissiveIntensity = clamp(amount)*1.15
    if (haloMaterial) haloMaterial.opacity = .53*clamp(amount)**2
  }
  setRadiance(radiance)
  let disposed = false
  function dispose() {
    if (disposed) return
    disposed = true
    root.removeFromParent()
    for (const mesh of root.children) {
      mesh.geometry.dispose()
      mesh.material.dispose()
    }
    root.clear()
  }
  return {root,setRadiance,dispose}
}
