import { sides, shade, lerp, sample } from './surface.mjs'

// Art-directed cross sections. No imported reference data, fittings or interiors.
export function hull(b, p, rows, serial, labelZ, labelY, scale, carrier=false) {
  const {quad,tri,far,rod,box,decal} = b
  // Fraction of the side band, width, pigment.
  const bands = far
    ? [[0,.82,p.keel],[.14,.89,p.boot],[.19,.91,p.shadow],[.94,1,p.hull],[1,1,p.lip]]
    : [[0,.79,p.keel],[.085,.865,p.red],[.128,.9,p.boot],[.172,.908,p.deep],
       [.207,.918,p.ice],[.237,.924,p.shadow],[.39,.95,shade(p.hull,.67)],
       [.73,1,p.hull],[.754,1.003,shade(p.hull,.85)],[.93,1.006,shade(p.hull,1.07)],
       [.961,1.012,p.shadow],[.989,1.014,p.lip],[1,1,p.light]]
  function edge(z,sign,u,over=0) {
    const [,w,h] = sample(rows,z)
    const [,r]=sample(bands.map(([t,v])=>[t,v]),u)
    return [sign*(w*r+over),lerp(-1.15,h,u),z]
  }
  for (let i=1;i<rows.length;i++) {
    const [a,wa,ha]=rows[i-1], [d,wd,hd]=rows[i]
    quad([-wa,ha,a],[wa,ha,a],[wd,hd,d],[-wd,hd,d],p.deck)
    quad(edge(a,1,0),edge(a,-1,0),edge(d,-1,0),edge(d,1,0),p.keel)
    for (const sign of sides) {
      for (let k=1;k<bands.length;k++) {
        const u=bands[k-1][0], [v,,ink]=bands[k]
        const t=far?1:1+.043*Math.sin(5*i+sign*2)
        quad(edge(a,sign,u),edge(a,sign,v),edge(d,sign,v),edge(d,sign,u),shade(ink,t))
      }
    }
  }
  for(const [z] of [rows[0],rows.at(-1)]) {
    for (let i=1;i<bands.length;i++){
      const u=bands[i-1][0], [v,,col]=bands[i]
      quad(edge(z,-1,u),edge(z,1,u),edge(z,1,v),edge(z,-1,v),col)
    }
  }
  if(far) return
  for(const s of sides) {
    // Wrap each serial stroke onto the sloped side at its own height.
    function wrap([,y,z]) {
      const [,,h] = sample(rows,z)
      const u=(y+1.15)/(h+1.15)
      const [x] = edge(z,s,u,.055)
      return [x,y,z]
    }
    decal([0,labelY,labelZ], [0,0,-s*scale],[0,scale,0],p.ice,wrap).digits(serial)
    const left=rows[0][0]+.7,right=rows.at(-1)[0]-1.5
    for(let z=left;z<right;z+=1.73) {
      if(Math.abs(z-labelZ)<scale*.89) continue
      const [x,y]=edge(z,s,.84,.027)
      const hole=decal([x,y,z],[0,0,s],[0,1,0],p.deep)
      if(Math.sin(z)>.27 || carrier) {
        hole.stroke(-.18,.02,.18,.02,.19)
        hole.stroke(-.18,-.108,.18,-.108,.05,p.light)
      }
      if(Math.cos(z*2.3)>.06) {
        const end=.59+.095*Math.sin(z)
        quad(edge(z,s,.72,.027),edge(z+.108,s,.72,.027),edge(z+.05,s,end,.028),edge(z,s,end,.028),shade(p.hull,.69))
      }
    }
    for(let z=left+1.3;z<right;z+=4.31) {
      if(Math.abs(z-labelZ)<scale*.95) continue
      for(const [u,v] of [[.41,.727],[.757,.91]]) {
        quad(edge(z,s,u,.02),edge(z+.039,s,u,.02),edge(z+.039,s,v,.02),edge(z,s,v,.02),shade(p.hull,.84))
      }
    }
    if(!carrier) {
      // Thin pearl rail, fixed to the deck silhouette.
      for(let i=1;i<rows.length;i++){
        const a=rows[i-1][0],d=rows[i][0]
        const pt=(z,r)=>{const [x,y]=edge(z,s,1);return [x*.983,y+r,z]}
        const m = Math.ceil((d-a)/2.45)
        for(let k=0;k<m;k++){
          const z=lerp(a,d,k/m)
          rod(pt(z,0),pt(z,.55),.038,p.light,4)
        }
        for(const r of [.29,.55]) rod(pt(a,r),pt(d,r),.036,p.light,4)
      }
    }
    // Fine register marks at the waterline.
    for(const z of [rows[1][0]+.6, right-5.3]) {
      for(let j=0;j<5;j++){
        const u=.235+j*.029
        quad(edge(z,s,u,.025),edge(z+(j%2?.24:.42),s,u,.025),edge(z+(j%2?.24:.42),s,u+.011,.025),edge(z,s,u+.011,.025),p.ice)
      }
    }
  }
  // Stylised stern transom.
  const [stern,w,h]=rows[0]
  decal([0,h*.57,stern-.037],[-w*.46,0,0],[0,1.3,0],p.ice).wing()
  // Chamfered crown to make the narrowing tip legible against bright water.
  const [tip,tw,th]=rows.at(-1)
  tri([0,th+.14,tip],[-tw,th,tip],[tw,th,tip],p.lip)
  if (!carrier) box(0,th,tip-.9,.32,.26,1.28,p.lip,.12,1)
}

// Chamfered deckhouses, hand-tinted ribbon windows and cutout brows.
export function bridge(b,p,x,y,z,w,h,d,style=0) {
  const {loft,box,far}=b
  const s=style ? -.73 : -.36
  const c=.17*Math.min(w,d)
  loft([[y,x,z,w,d*.98],[y+h*.74,x,z+s,w*.81,d*.87],[y+h,x,z+s,w*.8,d*.87]],c,[p.hull,p.light,p.lip])
  const top=y+h
  if(!far) box(x,top-.12,z+s,w*.94,.17,d*.95,p.shadow,c)
  loft([[top,x,z+s,w*.9,d*.93],[top+.88,x,z+s+.12,w,d]],c,[p.glass],2)
  box(x,top+.88,z+s+.1,w*1.05,.28,d*1.04,p.light,c)
  if (far) return
  box(x,top+1.16,z+s+.1,w*.91,.075,d*.84,p.roof,c)
  for (const t of sides) {
    const n=Math.max(2,Math.ceil((d-2*c)/.75))
    for(let i=0;i<=n;i++){
      const q=(i/n-.5)
      b.rod([x+t*(w*.45+.02),top,z+s+q*(d*.93-2*c)],[x+t*(w*.5+.02),top+.91,z+s+.12+q*(d-2*c)],.055,p.light,4)
    }
    const m=Math.max(3,Math.ceil((w-2*c)/.81))
    for(let i=0;i<=m;i++){
      const q=i/m-.5
      b.rod([x+q*(w*.9-2*c),top,z+s+t*(d*.465+.02)],[x+q*(w-2*c),top+.91,z+s+.12+t*(d*.5+.02)],.06,p.light,4)
    }
  }
}
export function panel(b,p,x,y,z,s,width,height,col=p.deep) {
  if (b.far) return
  b.box(x,y,z,.085,height,width,p.lip)
  b.box(x+s*.045,y+.06,z,.08,height-.12,width-.18,col)
  const n=Math.ceil(height/.25)
  for(let k=1;k<n;k++) b.box(x+s*.09,y+k*(height/n),z,.04,.044,width-.18,p.hull)
}
export function badge(b,p,x,y,z,s) {
  if (b.far) return
  b.decal([x,y,z],[0,0,-s],[0,1,0],p.red).ring(.399,.134,24,[p.red,p.red,p.red,p.red,p.ice,p.ice])
}
export function crown(b,p,x,y,z,k) {
  // A plain tapered spire with a coloured finial.
  b.rod([x,y,z],[x,y+k,z],.15,p.lip,6,1,.081)
  if(!b.far) b.disc(x,y+k-.23,z,.155,p.gold,.29,7)
}
export function roundel(b,p,z,y,r) {
  if (b.far) return
  b.disc(0,y+.015,z,r,p.roof,.022,40)
  const stamp=b.decal([0,y+.057,z],[r,0,0],[0,0,-r],p.ice)
  stamp.ring(.94,.038,48)
  stamp.ring(.808,.013,48)
  b.decal([0,y+.062,z],[r*.677,0,0],[0,0,-r*.79],p.ice).wing()
  for(const s of sides) stamp.stroke(.86*s,0,s*1.15,0,.095,p.gold)
}
export function topTrim(b,p,x,y,z,w,d) {
  if (b.far) return
  b.box(x,y,z,w,.135,d,p.shadow,.21)
  b.box(x,y+.135,z,w*.93,.105,d*.92,p.lip,.17)
  for (let k=-1;k<=1;k++) b.box(x+k*w*.245,y+.24,z,w*.072,.068,d*.64,p.light)
}
