/* Small orthographic rasterizer for the isolated file:// viewer. No
   dependencies, network, match state, animation loop or GPU requirement. */
(function(host){
  'use strict';
  function camera(p,az,el,w,h,zoom){
    const x=Math.sin(az),z=Math.cos(az),y=Math.sin(el),horiz=Math.cos(el);
    const out=new Float32Array(p.length);
    let lo=Infinity,hi=-Infinity,top=Infinity,btm=-Infinity;
    for(let i=0;i<p.length;i+=3){
      const u=z*p[i]-x*p[i+2],r=x*p[i]+z*p[i+2];
      const v=y*r-horiz*p[i+1];
      out[i]=u;out[i+1]=v;out[i+2]=horiz*r+y*p[i+1];
      lo=Math.min(lo,u);hi=Math.max(hi,u);top=Math.min(top,v);btm=Math.max(btm,v);
    }
    const scale=Math.min(w/(hi-lo),h/(btm-top))*zoom;
    for(let j=0;j<p.length;j+=3){
      out[j]=w/2+(out[j]-(lo+hi)/2)*scale;
      out[j+1]=h/2+(out[j+1]-(top+btm)/2)*scale;
    }
    return {out,scale,x:x*horiz,y,z:z*horiz};
  }
  // Two depth passes. First from the light for self-shadow, then from the
  // viewing direction. Colour, world normals and depth are interpolated.
  function draw(canvas,model,az,el,zoom=1,quick=false){
    const w=canvas.width,h=canvas.height;
    const {position:p,index,normal:n,color:c,surface}=model;
    const cameraView=camera(p,az,el,w,h,.885*zoom);
    const size=quick?0:Math.min(1728,Math.max(w,h));
    const light=camera(p,-.73,1.06,size,size,.95);
    const shadow=new Float32Array(size*size).fill(-Infinity);
    const depth=new Float32Array(w*h).fill(-Infinity);
    const ctx=canvas.getContext('2d'),image=ctx.createImageData(w,h),pixels=image.data;
    const hx=light.x+cameraView.x,hy=light.y+cameraView.y,hz=light.z+cameraView.z;
    const il=1/(Math.hypot(hx,hy,hz)||1);
    function pass(pos,width,height,buffer,lit){
      for(let t=0;t<index.length;t+=3){
        const a=index[t]*3,b=index[t+1]*3,d=index[t+2]*3;
        const ax=pos[a],ay=pos[a+1],bx=pos[b],by=pos[b+1],dx=pos[d],dy=pos[d+1];
        const det=(by-dy)*(ax-dx)+(dx-bx)*(ay-dy);
        if(det>=-.000001)continue;
        const umin=Math.max(0,Math.floor(Math.min(ax,bx,dx))),umax=Math.min(width-1,Math.ceil(Math.max(ax,bx,dx)));
        const vmin=Math.max(0,Math.floor(Math.min(ay,by,dy))),vmax=Math.min(height-1,Math.ceil(Math.max(ay,by,dy)));
        const finish=surface[index[t]],glass=finish===1,metal=finish===2;
        for(let v=vmin;v<=vmax;v++)for(let u=umin;u<=umax;u++){
          const i=v*width+u;
          const A=((by-dy)*(u+.5-dx)+(dx-bx)*(v+.5-dy))/det;
          const B=((dy-ay)*(u+.5-dx)+(ax-dx)*(v+.5-dy))/det;
          const D=1-A-B;
          if(A<-.00001||B<-.00001||D<-.00001)continue;
          const z=A*pos[a+2]+B*pos[b+2]+D*pos[d+2];
          if(z<=buffer[i])continue;
          buffer[i]=z;
          if(!lit)continue;
          let nx=n[a]*A+n[b]*B+n[d]*D,ny=n[a+1]*A+n[b+1]*B+n[d+1]*D,nz=n[a+2]*A+n[b+2]*B+n[d+2]*D;
          const k=1/(Math.sqrt(nx*nx+ny*ny+nz*nz)||1);
          nx*=k;ny*=k;nz*=k;
          const sun=Math.max(0,nx*light.x+ny*light.y+nz*light.z);
          const view=Math.min(1,Math.max(0,nx*cameraView.x+ny*cameraView.y+nz*cameraView.z));
          const half=Math.max(0,(nx*hx+ny*hy+nz*hz)*il);
          let vis=1;
          if(!quick&&sun>.02){
            const r=light.out;
            const sx=Math.floor(A*r[a]+B*r[b]+D*r[d]),sy=Math.floor(A*r[a+1]+B*r[b+1]+D*r[d+1]);
            const sl=A*r[a+2]+B*r[b+2]+D*r[d+2]+.031+.017/(.11+sun);
            const at=sy*size+sx;
            let occ=0;
            for(let row=-1;row<=1;row++) for(let col=-1;col<=1;col++)
              if(shadow[at+row*size+col]>sl)occ++;
            vis-=.079*occ;
          }
          const diffuse=.47+.11*ny+.134*view+.389*sun*vis+.17*Math.max(0,-cameraView.y)*Math.max(0,-ny);
          const rim=Math.pow(1-view,3)*(glass?.72:.161);
          const hot=Math.pow(half,glass?82:metal?40:23)*vis*(glass?.95:metal?.36:.104);
          const reflection=2*view*ny-cameraView.y;
          const glow=glass?(.038+Math.max(0,reflection)*.31+.32*Math.exp(-180*(reflection-.27)**2)):0;
          const j=i*4;
          for(let m=0;m<3;m++){
            const albedo=c[a+m]*A+c[b+m]*B+c[d+m]*D;
            const wash=(rim+glow)*(glass&&model.id==='yf17'?1-m*.16:.55+m*.215);
            pixels[j+m]=255*(albedo*(diffuse+(m-1)*.035*(1-sun))+hot+wash);
          }
          pixels[j+3]=255;
        }
      }
    }
    if(!quick) pass(light.out,size,size,shadow,false);
    pass(cameraView.out,w,h,depth,true);
    if(!quick){
      // Contact shade at intersecting silhouettes, bounded in drawing units.
      const r=Math.max(1,Math.round(cameraView.scale*.053));
      const offsets=[r,-r,r*w,-r*w,r*w+r,-r*w-r,r*w-r,-r*w+r];
      for(let i=0;i<depth.length;i++){
        if(depth[i]===-Infinity)continue;
        let f=1;
        for(const offset of offsets){
          const gap=depth[i+offset]-depth[i];
          if(gap>.062&&gap<.67)f-=.032*(1-gap/.67);
        }
        const j=i*4;
        pixels[j]*=f;pixels[j+1]*=f;pixels[j+2]*=f;
      }
    }
    ctx.putImageData(image,0,0);
  }
  host.F9Studio=Object.freeze({draw});
})(globalThis);
