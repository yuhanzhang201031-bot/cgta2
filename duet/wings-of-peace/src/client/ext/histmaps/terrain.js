// All geometry is authored in local metres. x = right, t = depth (-Z).
import * as T from 'three';
import { rock, bush, tuft, tree } from './botanics.js';

const { sin, cos, sqrt, abs, min, max, floor, hypot, exp } = Math;
const TAU = 2 * Math.PI;
const ease = x => x*x*(3 - 2*x);
function ramp(a,b,x) { return ease(max(0,min(1,(x-a)/(b-a)))); }
function rng(seed) {
  return () => {
    seed = (1664525*seed + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
const rand = rng(22847);
const lookup = Float32Array.from({ length: 65536 }, () => rand()*2-1);
function noise(x,y) {
  const i = floor(x), j = floor(y);
  const a = ease(x-i), b = ease(y-j);
  const s = (i & 255), r = ((i+1)&255);
  const u = (j & 255)<<8, v = ((j+1)&255)<<8;
  return (lookup[u+s]*(1-a) + lookup[u+r]*a)*(1-b)
       + (lookup[v+s]*(1-a) + lookup[v+r]*a)*b;
}
function ashEdge(t) {
  return 31 + 30*sin(.029*t+1.1) + 5*sin(.068*t) + 3*noise(.11*t,10)
    - 161*ramp(152,418,t) - 74*ramp(410,722,t) + 164*ramp(736,1150,t);
}
function chalkEdge(t) {
  return -71 + 51*sin(t*.016+1.46) + 23*sin(t*.028-1.1)
    + .322*t + 12*noise(.052*t,4) + 2.8*noise(.23*t,4);
}
function ashLand(x,t,d) {
  const side = x-136, up = t-684;
  const radius = hypot(side,up);
  const a = Math.atan2(up,side);
  // Eroded, asymmetrical rim, radial gullies and a second older shoulder.
  const rim = 64 + 8*sin(5*a)+6*cos(3*a);
  const r = radius + 16*noise(x/64,t/64) + 17*sin(a*5+radius*.007)+8*cos(a*11);
  const g = noise(a*16+1.2*noise(x*.013,t*.013),radius*.008);
  const cone = 192 * max(0,1-max(0,r-rim)/389)**2.15
    * (.967+.051*g+.04*noise(x/48,t/48)) * (.64+.36*ramp(10,58,radius));
  const ridge = 101*exp(-((x-476)**2/59000+(t-564)**2/39000))
              + 56*exp(-((x-241)**2/19600+(t-240)**2/18500));
  const ripple = 1.4*noise(x/12,t/16)+.54*noise(x/4,t/8);
  return .083*d + ramp(20,120,d)*(10+5.7*noise(.026*x,.018*t)+ripple)
    - max(d-55,0)*.083 + ramp(4,66,d)*(cone+ridge+2.4*noise(x/22,t/23)+ripple*.6)
    + .39*noise(x/7,t/9)*ramp(0,14,d);
}
function cliffTop(x,t) {
  return 64+14*sin(t*.0191+.23)+11*sin(t*.0081-1.7)
    + 9*noise(x*.013,t*.013)+2*noise(x*.054,t*.054)+.57*noise(.2*x,.18*t);
}
function chalkLand(x,t,d) {
  const h = cliffTop(x,t);
  const base = 3+1.5*noise(.18*t,22);
  if (d<10) return base*d*.1;
  if (d<27) {
    const a = (d-10)/17;
    return base+(h-base)*(a*.76+.24*ease(a));
  }
  return h + ramp(27,167,d)*(7.5*noise(x/62,t/82)+4*sin(.035*x+.02*t));
}
function meadow(x,t) {
  return 5*sin(x*.017+t*.009)+4*sin(.033*t-.012*x+.3)
    + 7.5*noise(.011*x,.008*t)+1.3*noise(x*.048,t*.052)
    + .22*noise(x*.27,t*.21)
    + ramp(175,1200,t)*(47+36*noise(x*.004,t*.004)+7*sin(x*.014+t*.024));
}

// Indexed rectangular patches. A higher sampling density near the shore and
// camera retains silhouette detail while reducing triangles towards the horizon.
function grid(nx,ny,point) {
  const pos = new Float32Array((nx+1)*(ny+1)*3), data = new Float32Array(pos.length);
  const index = [];
  for (let j=0, v=0; j<=ny; ++j) {
    for (let i=0; i<=nx; ++i,++v) {
      const [x,y,t,a=0,b=0,c=0] = point(i/nx,j/ny);
      pos.set([x,y,-t],3*v);
      data.set([a,b,c],3*v);
      if(i<nx && j<ny) index.push(v,v+1,v+nx+1,v+1,v+nx+2,v+nx+1);
    }
  }
  const geo = new T.BufferGeometry();
  geo.userData.grid=[nx,ny];
  geo.setAttribute('position',new T.BufferAttribute(pos,3));
  geo.setAttribute('detail',new T.BufferAttribute(data,3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

export const stacks = [[94,256,20,44],[118,269,10,23],[38,158,6.3,12]];
function stack([cx,ct,r,h],lod,seed) {
  return grid(88*lod,26*lod,(u,v) => {
    const a = TAU*u, f = sin(6*a+seed)+.5*cos(11*a)+.36*sin(23*a);
    const q = min(v/.9,1);
    const taper = max(0,1-max(0,v-.9)*10);
    const radial = r*(1.1+.135*f-.42*q+.03*sin(q*24+f)+.03*noise(a*5,9*q))*taper;
    const y = (h+2+(f*.53+sin(a+seed)*1.44)*taper+1.2*(1-taper))*q-2;
    return [cx+cos(a)*radial,y,ct+sin(a)*radial*.8,11+q*15,1,1-taper];
  });
}

function shape({xyz,index},trunk=false) {
  const geo = new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz.map(n=>n*.001),3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  const info = new Float32Array(xyz.length);
  for(let i=0;i<xyz.length;i+=3) {
    info[i] = xyz[i+1]*.001;
    info[i+1] = +(trunk && index.slice(0,72).includes(i/3));
  }
  geo.setAttribute('detail',new T.BufferAttribute(info,3));
  return geo;
}
// Interpolate the rendered ground triangles rather than the analytical
// surface. Stones and trunks then sit on both levels of detail.
function anchorAt(mesh) {
  const [columns,rows]=mesh.geometry.userData.grid;
  const v=mesh.geometry.attributes.position.array, stride=(columns+1)*3;
  return function(x,t){
    let lo=0, hi=rows;
    while(hi-lo>1){
      const mid=(hi+lo)>>1;
      if(-v[mid*stride+2]<t)lo=mid;else hi=mid;
    }
    const row=lo*stride;
    const y=(t+v[row+2])/(v[row+2]-v[row+stride+2]);
    lo=0;hi=columns;
    while(hi-lo>1){
      const mid=(hi+lo)>>1, k=row+mid*3;
      if(v[k]*(1-y)+v[k+stride]*y<x)lo=mid;else hi=mid;
    }
    const a=row+3*lo,b=a+3,c=a+stride,d=c+3;
    const cross=v[c]*y+v[b]*(1-y);
    const slope=x<cross?(v[b+1]-v[a+1])/(v[b]-v[a]):(v[d+1]-v[c+1])/(v[d]-v[c]);
    return v[c+1]*y+v[b+1]*(1-y)+slope*(x-cross);
  };
}

// Fold the four crown lobes to one ellipsoid and keep a short trunk.
function distantTree() {
  const xyz=tree.xyz.slice(), index=tree.index.slice(0,132);
  const canopy=new Set(index.slice(72));
  canopy.forEach(i=>{
    xyz[i*3]*=1.57;
    xyz[i*3+2]*=1.21;
    xyz[i*3+1]-=330;
  });
  return shape({xyz,index},true);
}

// Leaf clusters around the four lobes. Each radial pair carries its own
// local coordinates for cutout twigs rather than a screen-facing sprite.
function sprigs() {
  const r=rng(1849), xyz=[], data=[], index=[];
  for(const [x,y,z] of [[.09,6.59,.28],[-1.32,6.38,.34],[1.08,6.08,.53],[-1.01,5.7,-.33]]){
    for(let j=0;j<18;j++){
      const a=TAU*.618*j+.3*r(), h=2*(j+.5)/18-1, f=sqrt(1-h*h);
      const N=new T.Vector3(f*cos(a),h,f*sin(a));
      const right=new T.Vector3(-sin(a),.08,cos(a)).normalize();
      const up=new T.Vector3().crossVectors(right,N).normalize();
      const center=new T.Vector3(x,y,z).addScaledVector(N,1.49+r()*.38);
      const size=.66+r()*.65;
      const k=xyz.length/3;
      for(const [u,v] of [[-1,-1],[1,-1],[-1,1],[1,1]]) {
        const p=center.clone().addScaledVector(right,u*size).addScaledVector(up,v*size);
        xyz.push(p.x,p.y,p.z); data.push(u,v,p.y);
      }
      index.push(k,k+2,k+1,k+1,k+2,k+3);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute('detail',new T.Float32BufferAttribute(data,3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

function sheaf() {
  // Hand-stacked, steep crowns with an overhanging skirt.
  const ring = [[1.06,-.16],[1.31,.45],[1.16,1.15],[.96,1.59],[.68,1.94],[.34,2.31],[0,2.49]];
  return grid(16,6,(u,v) => {
    const a = u*TAU, [r,h] = ring[Math.round(v*6)];
    const d = r*(1+.046*sin(5*a)+.044*cos(9*a));
    return [cos(a)*d,h+.052*sin(7*a)*r,sin(a)*d,v,0,0];
  });
}

export function build(scene,id,quality,make,uniforms) {
  const ash = id==='ash', inland = id==='steppe';
  const lod = quality==='high'? 1 : .5;
  const edge = ash ? ashEdge : chalkEdge;
  const land = ash ? ashLand : chalkLand;
  const dir = ash? 1 : -1;
  const bind = (name,g,m) => {
    const obj = new T.Mesh(g,m);
    obj.name = name;
    scene.add(obj);
    return obj;
  };
  const strokes = [];
  const model = (name,geo,instances,type) => {
    if(!instances.length) { geo.dispose(); return; }
    const batch = new T.InstancedMesh(geo,make(type),instances.length);
    batch.name = name;
    const obj = new T.Object3D();
    const tint = new T.Color();
    instances.forEach(([x,y,t,s,sy,sz,a,b],i) => {
      obj.position.set(x,y,-t);
      obj.rotation.y = a;
      obj.scale.set(s,sy,sz);
      obj.updateMatrix();
      batch.setMatrixAt(i,obj.matrix);
      batch.setColorAt(i,tint.setRGB(b,b*.96+.04,b*.75+.25));
    });
    scene.add(batch);
  };
  let surface;
  const groundMat = make('ground');
  if (inland) {
    surface=bind('Field rolls',grid(388*lod,312*lod,(u,v) => {
      const h = 2*u-1;
      const x = h*(186+1470*h*h), t = -98+v*(183+v*1732);
      return [x,meadow(x,t),t];
    }),groundMat);
  } else {
    surface=bind('Shore',grid((ash?224:124)*lod,(ash?510:678)*lod,(u,v) => {
      const t = -140+v*(401+v*1560);
      const a = ash?u:1-u;
      const d = ash ? -3+a*(138+a*1040)+725*ramp(.68,1,a)
        : a<.5? -3+60*a : 27+(a-.5)*(120+3130*(a-.5));
      let x = edge(t)+dir*d;
      const y = land(x,t,d);
      if(!ash && d>10 && d<27) {
        const f = (d-10)/17;
        x += sin(Math.PI*f)*(1.57*noise(.37*t,.093*y)+1.28*noise(.65*t,.37*y)
          + 1.37*sin(8*f+t*.084)+4.4*f);
      }
      return [x,y,t,d,0,0];
    }),groundMat);
    bind('Reef and sea',grid(48*lod,(ash?510:678)*lod,(u,v) => {
      const t=-140+v*(401+v*1560), f=ash?1-u:u;
      const d=-12+f*(108+f*f*3400);
      return [edge(t)-dir*d,0,t,d];
    }),make('sea'));
    if(!ash)stacks.forEach((spec,i)=>bind('Chalk column '+(i+1),stack(spec,lod,i),groundMat));
  }

  const anchor=anchorAt(surface);
  const stones = [], trees = [], shrubs = [], grass = [], straw = [];
  const r = rng(ash?5739:inland?9921:2206);
  function place(list,x,y,t,s,sy,sz,w,brightness=1) {
    const turn=r()*TAU, tint=brightness*(.8+.38*r());
    if(list!==stones||y>=0) {
      const ground=anchor(x,t);
      if(!Number.isFinite(ground)||(!inland&&(ground<-.38||(list===stones&&Math.abs(ground-y)>6))))return;
      y=ground-(list===trees?.38:list===shrubs?.17*s:list===straw?.17:list===stones?.067*s:0);
    }
    list.push([x,y,t,s,sy,sz,turn,tint]);
    if(list===trees)strokes.push([x,t,w*.44,sy,false]);
    if(w) strokes.push([x,t,w,sy,list===trees]);
  }
  function plant(x,t,s,canopy) {
    const d = (x-edge(t))*dir;
    if(!inland && d<(ash?51:31))return;
    const y = 0; // The anchor resolves actual vertex altitude for this LOD.
    if(canopy)place(trees,x,y,t,s*(.88+.57*r()),s*(.9+.42*r()),s,3.45*s);
    else place(shrubs,x,y,t,s,s*(.69+.5*r()),s,1.04*s);
  }
  if(!inland) {
    for(let i=0;i<1680;i++){
      const t = 5+r()**1.45*785;
      const d = r()**.65*(ash?65:32)- (ash?13:22);
      const x=edge(t)+dir*d;
      const cluster = noise(t*.032,d*.09);
      const s = (.13+r()**4*(ash?5:3.4))*(cluster+.64);
      if(s<.14||d>10&&!ash)continue;
      const y = d<0?-.22*s:land(x,t,d);
      place(stones,x,y,t,s,s*(.54+.96*r()),s*(.7+.61*r()),s*.89);
    }
    if(!ash) for(const [cx,ct,rad] of stacks) for(let i=0;i<73;i++) {
      const a=r()*TAU, q=rad*(.67+r()*.9), s=.29+3.6*r()**2;
      place(stones,cx+sin(a)*q,-s*.16,ct+cos(a)*q*.82,s,s*1.04,s*.86,0);
    }
    for(let i=0;i<1184;i++) {
      const t=r()**1.31*868, d=(ash?54:34)+r()**1.3*256;
      if((!ash||land(edge(t)+dir*d,t,d)<88)&&noise(d*.023,t*.022)>.029)plant(edge(t)+dir*d,t,.6+2.4*r(),false);
    }
  } else {
    // Irregular groups keep the open area of the meadow intact.
    for(let i=0;i<68;i++) {
      const t = 167+954*r()**1.35, x=(r()-.46)*(1.8*t+120);
      const count = 4+Math.round(20*r());
      for(let j=0;j<count;j++) {
        const dx=x+(r()-.5)*98, dt=t+(r()-.5)*40;
        if(dt<283&&abs(dx)<.32*dt)continue;
        plant(dx,dt,.59+r()*.89,true);
        if(j%2===0)plant(dx+r()*6,dt-3,1.3+r()*2.1,false);
      }
    }
    for(const [x,t,s] of [[-36,78,1.44],[-31,79,1.23],[-27,81,.94],[52,93,1.53],[58,98,1.23],[-116,193,1.36]]) {
      plant(x,t,s,true);
      for(let i=0;i<10;i++)plant(x+r()*14-7,t+r()*8-4,.76+r()*1.78,false);
    }
    for (const [x,t] of [[10,38],[-17,54],[25,62],[5,82],[21,96],[38,92],[-11,109]]) {
      const s=1.09+.39*r();
      place(straw,x,meadow(x,t)-.14,t,s,s,s,s*1.32);
    }
  }
  for(let i=0;i<(inland?13600:4800)*lod;i++) {
    const t=(inland?-6:9)+(inland?148:223)*r();
    const x=inland?(r()-.5)*(50+1.49*t):edge(t)+dir*((ash?44:31)+r()*119);
    if(noise(x*.22,t*.19)<-.45) continue;
    const s=.63+.65*r();
    place(grass,x,0,t,s,s*(.72+.46*r()),s,0);
  }
  // Bake broad contact shadows in ground UVs, without a render target or lights.
  const n=1024*lod;
  const pixels = new Uint8Array(n*n).fill(255);
  const k=n/1024;
  for(const [x,t,rad,h,oak] of strokes) {
    const offset=oak?6.6*h:rad*.54;
    const a=k*(512+x+(ash?1:-1)*offset);
    const b=k*(95+t+offset*.45);
    const w=k*(rad*1.55+offset*.49), l=k*rad*1.37;
    for(let j=max(0,floor(b-l));j<=min(n-1,b+l);j++)for(let i=max(0,floor(a-w));i<=min(n-1,a+w);i++){
      const dr = ((i-a)/w)**2+((j-b)/l)**2;
      const shade = (oak?.5:.42)*(1-ramp(.19,1,dr));
      pixels[j*n+i] = min(pixels[j*n+i],Math.round(255*(1-shade)));
    }
  }
  const mask = new T.DataTexture(pixels,n,n,T.RedFormat);
  mask.magFilter=T.LinearFilter;
  mask.minFilter=T.LinearMipmapLinearFilter;
  mask.generateMipmaps=true;
  mask.needsUpdate=true;
  uniforms.contact.value=mask;
  model('Shingle',shape(rock),stones,'rock');
  model('Hedgerow',shape(bush),shrubs,'shrub');
  model('Dry grasses',shape(tuft),grass,'grass');
  if (inland) {
    const cut=quality==='high'?362:163;
    const near=trees.filter(i=>i[2]<cut);
    model('Crown & trunk',shape(tree,true),near,'tree');
    if(quality==='high')model('Leaf fringe',sprigs(),near,'leaves');
    model('Far grove',distantTree(),trees.filter(i=>i[2]>=cut),'tree');
    model('Hay stooks',sheaf(),straw,'straw');
  }
}
