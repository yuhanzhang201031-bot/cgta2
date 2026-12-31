/* F39 offline 3D study. Original software rasterizer. Canvas 2D is used for
 * compositing only. Static mesh caches are shared across frames of a single view. */
function createF39Studio(canvas, swatch) {
  'use strict';
  const ctx = canvas.getContext('2d');
  const film = document.createElement('canvas'), stream = film.getContext('2d');
  const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const sub = (a,b) => [a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  function unit(a) {
    const d = Math.hypot(...a) || 1;
    return a.map(n => n/d);
  }
  function decode(data) {
    const v = [];
    for (let i=0; i<data.vertices.length; i+=3) v.push(data.vertices.slice(i,i+3).map(n=>n*.001));
    return Object.entries(data.parts).map(([key, seq]) => {
      const tri = [], points = new Set();
      for (let i=0; i<seq.length; i+=4) {
        const [m,a,b,c] = seq.slice(i,i+4);
        points.add(a); points.add(b); points.add(c);
        tri.push({m,a:v[a],b:v[b],c:v[c],ia:a,ib:b,ic:c});
      }
      return {key, tri, points: [...points].map(i=>[i,v[i]])};
    });
  }
  const meshes = {near: decode(swatch.near), far: decode(swatch.far)};
  const light = unit([-.46,1,.45]);
  const white=0xfff3d4, gold=0xffbf4a, vermilion=0xf55438, teal=0x087d81, deep=0x103952;
  const dark=0x162734, brass=0xff9552;
  // In local paint space, details follow the card through every turn and fade.
  function paint(m,x,y,z,edge,near) {
    const a = Math.abs(x);
    if (m === 10) return 0x253e4b;
    if (m === 9) return brass;
    if (m === 11 && edge>.04) return edge>.53 ? brass : gold;
    if (m === 6 || m === 11) {
      const v = a + (z-2)*.32, q = a-3.86, r = z-2.02;
      if (v>5.03) return vermilion;
      if (v>4.88) return white;
      if (v>4.77) return gold;
      if (near && q*q+r*r < .156) {
        // Painted sunrise over water.
        if (q*q+r*r>.129) return white;
        if (r>-.025) return gold;
        if (r>-.085 || (r<-.147 && r>-.19)) return white;
        return deep;
      }
      if (v<1.22) return white;
      if (v<1.39) return gold;
      if (v<1.52) return vermilion;
      if (z>2.55) return deep;
      if (near && z<1.52 && z>1.492 && a<3.2) return 0x76c2b5;
      return teal;
    }
    if (m === 7) return a>1.01 ? gold : dark;
    if (m === 8) return gold;
    if (m === 4) return dark;
    if (m === 5) return y< -1.36 ? vermilion : deep;
    if (m === 3) return 0x15425a;
    if (z< -2.65) {
      if (y>2.47) return vermilion;
      if (y>2.3) return white;
      if (y>2.09) return gold;
      if (y>1.15) return teal;
      if (a>1.72) return vermilion;
      if (a>1.55) return gold;
      if (a>.62) return white;
      if (z<-3.79) return deep;
    }
    if (z>3.62) return vermilion;
    if (z>3.52) return gold;
    if (m===2) return z>2.18 ? vermilion : teal;
    const strip = y+.203*z;
    if (strip<-.66) return deep;
    if (strip<-.27) return teal;
    if (strip<-.17) return gold;
    return white;
  }
  let buffer, zbuffer, w=0,h=0;
  function raster(tri, projected, part, view, half, near, baseEdge) {
    const {a,b,c,ia,ib,ic,m} = tri, A=projected[ia], B=projected[ib], C=projected[ic];
    const dx=B[0]-A[0], dy=B[1]-A[1], ex=C[0]-A[0], ey=C[1]-A[1], det=dx*ey-dy*ex;
    if (Math.abs(det)<.00001) return;
    const xl=Math.max(0,Math.ceil(Math.min(A[0],B[0],C[0]))), xr=Math.min(w-1,Math.floor(Math.max(A[0],B[0],C[0])));
    const yt=Math.max(0,Math.ceil(Math.min(A[1],B[1],C[1]))), yb=Math.min(h-1,Math.floor(Math.max(A[1],B[1],C[1])));
    if (xr<xl || yb<yt) return;
    let norm=unit(cross(sub(B[3],A[3]),sub(C[3],A[3])));
    if (dot(norm,view)<0) norm=norm.map(n=>-n);
    const fresnel = Math.pow(1-dot(norm,view),3);
    const shine = Math.pow(Math.max(0,dot(norm,half)),m===3?20:32)*(m===3?160:48);
    const ambient = .72+.11*norm[1]+.23*Math.max(0,dot(norm,light));
    const gloss = shine + fresnel*(m===3?82:21);
    const qx=ey/det,qy=-ex/det,rx=-dy/det,ry=dx/det;
    const dz=B[2]-A[2],ez=C[2]-A[2], data=buffer.data;
    const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
    for (let j=yt; j<=yb; j++) {
      let q=(xl-A[0])*qx+(j-A[1])*qy,r=(xl-A[0])*rx+(j-A[1])*ry, idx=j*w+xl;
      for (let i=xl; i<=xr; i++,q+=qx,r+=rx,idx++) {
        if (q<-.000002 || r<-.000002 || q+r>1.000002) continue;
        const d=A[2]+q*dz+r*ez;
        if (d<=zbuffer[idx]) continue;
        zbuffer[idx]=d;
        const x=a[0]+q*ux+r*vx,y=a[1]+q*uy+r*vy,z=a[2]+q*uz+r*vz;
        const edge=baseEdge ? (x>0?baseEdge.left.rim:baseEdge.right.rim) : part.rim;
        const color=paint(m,x,y,z,edge,near);
        let tone=ambient, lift=gloss;
        if (m===3) {
          lift+=Math.max(0, y-.17)*93;
          if (near && y+.13*z>.81 && y+.13*z<.852) lift+=39;
        }
        if (m===6 || m===11) {
          tone+=.074*(z-1.8);
          tone-=.14*Math.max(0,1.67-Math.abs(x));
        }
        if (m<=3 && Math.abs(z-1.93)<1.25 && y<.76)
          tone-=.24*Math.max(0,1-Math.abs(z-1.93)*.8)*Math.max(0,y+.42);
        if (m===9 || m===10) lift+=m===9?24:3;
        if (m===11 && edge>0) lift+=edge*14;
        const k=idx*4, cool=1-tone;
        data[k]=(color>>16)*tone+lift;
        data[k+1]=((color>>8)&255)*tone+lift+cool*21;
        data[k+2]=(color&255)*tone+lift+cool*36;
        data[k+3]=part.opacity*255;
      }
    }
  }
  // Use the same composition across selections and progress, including on narrow
  // screens. The envelope comes from the animation, independent of the current cue.
  const envelope = [];
  for (const step of [0,.34,.58,.84,.97]) {
    const all = F39Art.frame({left:true,right:true,tail:true}, step);
    for (const {key,points} of meshes.near) {
      const m=all[key].matrix;
      if (key.endsWith('Edge') || (key==='base' && step!==0)) continue;
      for (const [,[x,y,z]] of points) envelope.push([
        m[0]*x+m[1]*y+m[2]*z+m[3],m[4]*x+m[5]*y+m[6]*z+m[7],m[8]*x+m[9]*y+m[10]*z+m[11]
      ]);
    }
  }
  function compose(right,up,width,height,zoom) {
    let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
    for (const pt of envelope) {
      const x=dot(right,pt), y=dot(up,pt);
      x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
    }
    const padTop = width<=610 ? 49 : 61, padBottom=width<=610 ? 38 : 50;
    const scale=Math.min(w*.945/(x1-x0),h*(1-(padTop+padBottom)/height)/(y1-y0), w/12.45,h/11.15)*zoom;
    const ox=w*.5-scale*(x0+x1)*.5;
    const oy=h*(.5+(padTop-padBottom)*.5/height)+scale*(y0+y1)*.5;
    return {scale,ox,oy};
  }
  function draw({state, yaw, pitch, lod, moving=false, zoom=1}) {
    const rect=canvas.getBoundingClientRect();
    if (rect.width<1 || rect.height<1) return;
    const ratio=Math.min(2,devicePixelRatio||1);
    const width=Math.round(rect.width*ratio),height=Math.round(rect.height*ratio);
    if (width!==canvas.width || height!==canvas.height) {
      canvas.width=width;canvas.height=height;
    }
    const sample=Math.min(moving ? 1.1 : 2.15, Math.sqrt((moving?800000:3150000)/(rect.width*rect.height)));
    const fw=Math.round(rect.width*sample),fh=Math.round(rect.height*sample);
    if (fw!==w || fh!==h) {
      film.width=w=fw; film.height=h=fh;
      buffer=stream.createImageData(w,h);
      zbuffer=new Float32Array(w*h);
    }
    buffer.data.fill(0);zbuffer.fill(-1e5);
    const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
    const view=[sy*cp,sp,cy*cp],right=[cy,0,-sy],up=[-sy*sp,cp,-cy*sp];
    const half=unit(light.map((x,i)=>x+view[i]));
    const scene=meshes[lod];
    const {scale,ox,oy}=compose(right,up,rect.width,rect.height,zoom);
    ctx.clearRect(0,0,width,height);
    ctx.save();ctx.scale(width/w,height/h);
    ctx.fillStyle='#102b3d';
    ctx.filter='blur('+Math.max(3,scale*width/w*.31)+'px)';
    const points=[];
    for (const group of scene) {
      const part=state[group.key];
      if (!part.visible) continue;
      const m=part.matrix;
      for (const [i,[x,y,z]] of group.points) {
        const p=[x*m[0]+y*m[1]+z*m[2]+m[3],x*m[4]+y*m[5]+z*m[6]+m[7],x*m[8]+y*m[9]+z*m[10]+m[11]];
        const s=[p[0]+(p[1]+1.85)*.26,-1.85,p[2]-(p[1]+1.85)*.23];
        points[i]=[ox+scale*dot(right,p),oy-scale*dot(up,p),dot(view,p),p,ox+scale*dot(right,s),oy-scale*dot(up,s)];
      }
      ctx.beginPath();
      for (const t of group.tri) {
        if ((t.m===9 || t.m===10) && part.rim===0) continue;
        const a=points[t.ia],b=points[t.ib],c=points[t.ic];
        ctx.moveTo(a[4],a[5]);
        if ((b[4]-a[4])*(c[5]-a[5])<(c[4]-a[4])*(b[5]-a[5])) {
          ctx.lineTo(c[4],c[5]); ctx.lineTo(b[4],b[5]);
        } else {
          ctx.lineTo(b[4],b[5]); ctx.lineTo(c[4],c[5]);
        }
        ctx.closePath();
        raster(t,points,part,view,half,lod==='near',group.key==='base'?state:null);
      }
      ctx.globalAlpha=.235*part.opacity;
      ctx.fill();
    }
    ctx.restore();
    stream.putImageData(buffer,0,0);
    ctx.imageSmoothingEnabled=true;
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(film,0,0,width,height);
  }
  return {draw};
}
