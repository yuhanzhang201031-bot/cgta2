// Orthographic proof renderer. No game imports, external codecs, WebGL or network.
const {sin,cos,hypot,max,min,ceil,floor,pow}=Math;
const clamp=(x,a,b)=>max(a,min(x,b));
export function render(ctx,model,{yaw=30,pitch=17,zoom=1,ink=false,fast=false,blank=false}={}){
  const {width:w,height:h}=ctx.canvas;
  const {position:p,color,gloss}=model;
  const radians=Math.PI/180, c=cos(yaw*radians),s=sin(yaw*radians),k=cos(pitch*radians),t=sin(pitch*radians);
  const q=new Float32Array(p.length);
  let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
  for(let i=0;i<p.length;i+=3){
    const x=p[i],y=p[i+1],z=p[i+2],f=-c*x+s*z,u=c*z+s*x,v=k*y-t*f;
    q[i]=u;q[i+1]=v;q[i+2]=t*y+k*f;
    x0=min(x0,u);x1=max(x1,u);y0=min(y0,v);y1=max(y1,v);
  }
  const unit=min(w*.83/(x1-x0),h*.733/(y1-y0),w/6.35)*zoom;
  const cx=w/2-(x0+x1)*unit/2,cy=h*.481+(y0+y1)*unit/2;
  const sky=ctx.createLinearGradient(0,0,0,h);
  sky.addColorStop(0,'#dbded8');sky.addColorStop(.6,'#f1eee4');sky.addColorStop(1,'#e4dfd1');
  ctx.fillStyle=ink?'#f4f1e7':sky;ctx.fillRect(0,0,w,h);
  if(blank)return {pixels:0};
  // Ground shadow from the actual projected surface.
  const step=fast?4:2, mw=ceil(w/step),mh=ceil(h/step);
  const shadow=ink?null:document.createElement('canvas');
  if(shadow){shadow.width=mw;shadow.height=mh}
  const sc=shadow?.getContext('2d'), mask=sc?.createImageData(mw,mh);
  const zbuf=new Float32Array(w*h).fill(-1e5),face=new Int32Array(w*h).fill(-1),norm=new Float32Array(q.length/3);
  const flat=new Float32Array(q.length);
  for(let i=0;i<p.length;i+=3){
    const u=q[i],v=q[i+1],d=q[i+2];
    flat[i]=(cx+unit*(u+.43*p[i+1]))/step;
    flat[i+1]=(cy+unit*t*(k*d-t*v-.39*p[i+1]))/step;
    q[i]=cx+unit*u;q[i+1]=cy-unit*v;q[i+2]*=unit;
  }
  function raster(v,i,ground){
    const x=v[i],y=v[i+1],z=v[i+2],a=v[i+3]-x,b=v[i+4]-y,d=v[i+5]-z,
      e=v[i+6]-x,f=v[i+7]-y,g=v[i+8]-z,area=a*f-b*e;
    if(ground?Math.abs(area)<.001:area>=-.00001)return;
    const width=ground?mw:w,height=ground?mh:h;
    const loX=max(0,ceil(x+min(0,a,e))),hiX=min(width-1,floor(x+max(0,a,e))),
      loY=max(0,ceil(y+min(0,b,f))),hiY=min(height-1,floor(y+max(0,b,f)));
    if(loX>hiX||loY>hiY)return;
    if(!ground){
      const X=d*f-b*g,Y=d*e-a*g,Z=-area,l=1/hypot(X,Y,Z);
      norm[i/3]=X*l;norm[i/3+1]=Y*l;norm[i/3+2]=Z*l;
    }
    const du=f/area,dv=-b/area;
    for(let j=loY;j<=hiY;j++){
      let u=((loX-x)*f-(j-y)*e)/area,v=((j-y)*a-(loX-x)*b)/area,idx=width*j+loX;
      for(let l=loX;l<=hiX;l++,u+=du,v+=dv,idx++){
        if(u<-.000001||v<-.000001||u+v>1.000001)continue;
        if(ground){mask.data[idx*4+3]=255;continue}
        const depth=z+d*u+g*v;
        if(depth>zbuf[idx]){zbuf[idx]=depth;face[idx]=i}
      }
    }
  }
  for(let i=0;i<p.length;i+=9){
    if(!ink)raster(flat,i,true);
    raster(q,i,false);
  }
  if(!ink){
    sc.putImageData(mask,0,0);ctx.save();
    ctx.filter='blur('+max(2,unit*.118)+'px)';ctx.globalAlpha=.235;
    ctx.drawImage(shadow,0,0,w,h);
    ctx.filter='blur('+max(3,unit*.062)+'px)';ctx.globalAlpha=.145;
    ctx.drawImage(shadow,-unit*.06,unit*.02,w,h);
    ctx.restore();
    ctx.save();ctx.translate(cx,cy);ctx.scale(unit,unit*t);ctx.rotate(yaw*radians);
    const spot=ctx.createRadialGradient(0,0,0,0,0,3.52);
    spot.addColorStop(0,'rgba(36,28,21,.67)');spot.addColorStop(.63,'rgba(45,39,31,.35)');spot.addColorStop(1,'rgba(60,50,37,0)');
    ctx.scale(1,.54);ctx.fillStyle=spot;ctx.fillRect(-4,-4,8,8);ctx.restore();
  }
  const im=ctx.getImageData(0,0,w,h),data=im.data;
  const count=fast?0:24,rt=max(4,.22*unit),dirs=[];
  for(let j=0;j<count;j++){
    const a=j*2.4, r=2+rt*((j+.5)/count)**1.45;
    const x=Math.round(cos(a)*r),y=Math.round(sin(a)*r);
    dirs.push([x+y*w,x,-y,x*x+y*y]);
  }
  let pixels=0;
  for(let idx=0;idx<w*h;idx++){
    const i=face[idx];if(i<0)continue;
    pixels++;
    if(ink){data[idx*4]=32;data[idx*4+1]=51;data[idx*4+2]=57;continue}
    const d=zbuf[idx],nx=norm[i/3],ny=norm[i/3+1],nz=norm[i/3+2];
    const y=floor(idx/w),x=idx-y*w,up=k*ny+t*nz,height=(k*(cy-y)+t*d)/unit;
    let ao=0;
    for(let j=0;j<count;j++){
      const dir=dirs[j],dz=zbuf[idx+dir[0]]-d;
      if(!(dz>-rt&&dz<rt*1.67))continue;
      const len=Math.sqrt(dir[3]+dz*dz),horizon=(dir[1]*nx+dir[2]*ny+dz*nz)/len-.085;
      if(horizon>0)ao+=horizon*(1-len/(rt*2.1));
    }
    const vis=clamp(1-ao*.066,.42,1)*clamp(.73+height*.32,.69,1);
    const key=max(0,-.52*nx+.759*ny+.386*nz),fill=max(0,.76*nx+.52*ny-.37*nz);
    const hl=gloss[i/3],rim=pow(1-nz,4);
    const energy=(.732+.16*up+key*.468+fill*.23)*vis;
    const glint=pow(max(0,-.303*nx+.458*ny+.835*nz),hl>.8?38:18);
    const reflection=(glint*92+rim*39+max(0,up)*14)*hl*vis;
    const jitter=(((Math.imul(x,177721)^Math.imul(y,91243)^Math.imul(idx,467))>>>4)%19-9)*.36;
    for(let j=0;j<3;j++){
      const film=j===0?1.02:j===2?.974:1;
      const reflected=reflection*(j===2?1.09:1)+(1-vis)*[3,6,8][j];
      data[idx*4+j]=color[i+j]*energy*film+reflected+jitter;
    }
  }
  ctx.putImageData(im,0,0);
  return {pixels};
}
