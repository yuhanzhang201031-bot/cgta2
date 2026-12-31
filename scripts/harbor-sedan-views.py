"""Mesh-only identical-camera regression sheets; not device/WebGL performance."""
import json,sys,numpy as np
from PIL import Image,ImageDraw,ImageFont
data=json.load(open(sys.argv[1]))
W,H=864,528
def unit(v):return v/np.linalg.norm(v)
def mesh(which):
 def fetch(k):return np.array(data[k]['p']).reshape(-1,3,3),np.array(data[k]['rgb']).reshape(-1,3,3)[:,0]
 a,c=fetch(which); pos=[a];colors=[c]
 for s in [-1,1]:
  for axle in [-1,1]:
   p,co=fetch('wheel');p=p.copy()
   if s<0:p[:,:,[0,2]]*=-1
   p+=np.array([s*(.94-.06),.346,axle*(2.1-.64)])
   pos.append(p);colors.append(co)
 return np.vstack(pos),np.vstack(colors)
def draw(which,eye):
 p,colors=mesh(which)
 n=np.cross(p[:,1]-p[:,0],p[:,2]-p[:,0]);n/=np.maximum(1.e-9,np.linalg.norm(n,axis=1)[:,None]);v=unit(np.array(eye));u=unit(np.cross([0,1,0],v));up=np.cross(v,u)
 # Exact orthographic scale, target and lighting shared between each pair.
 target=np.array([0,.75,0]);q=p-target
 xx=q@u*165+W/2;yy=H*.52-(q@up)*165; zz=q@v
 out=np.zeros((H,W,3),dtype=float);ym,xm=np.mgrid[:H,:W];bg=.96-(ym/H)*.115
 out[:]=bg[:,:,None]*np.array([208,216,216])
 # Project a soft contact shadow onto the same ground as the four true tires.
 # The shadow is shared in shape and position for both rows.
 for x in np.arange(-.7,.71,.17):
  for z in np.arange(-1.7,1.71,.24):
   vtx=np.array([x,0,z])-target;sx=(vtx@u)*165+W/2;sy=H*.52-(vtx@up)*165
   x0,x1=max(0,int(sx-64)),min(W,int(sx+64));y0,y1=max(0,int(sy-28)),min(H,int(sy+28))
   if x1>x0 and y1>y0:out[y0:y1,x0:x1]*=(1-.047*np.exp(-((xm[y0:y1,x0:x1]-sx)/37)**2-((ym[y0:y1,x0:x1]-sy)/12)**2))[:,:,None]
 zbuf=np.full((H,W),-1e3)
 for i in range(len(p)):
  if np.dot(n[i],v)<.00001:continue
  x,y,d=xx[i],yy[i],zz[i];x0,x1=max(0,int(x.min())),min(W,int(x.max())+2);y0,y1=max(0,int(y.min())),min(H,int(y.max())+2)
  if x1<=x0 or y1<=y0:continue
  dx=xm[y0:y1,x0:x1]+.5-x[0];dy=ym[y0:y1,x0:x1]+.5-y[0];ux=x[1]-x[0];uy=y[1]-y[0];vx=x[2]-x[0];vy=y[2]-y[0];det=ux*vy-vx*uy
  if abs(det)<1e-5:continue
  a=(vy*dx-vx*dy)/det;b=(ux*dy-uy*dx)/det;depth=d[0]+a*(d[1]-d[0])+b*(d[2]-d[0])
  ztile=zbuf[y0:y1,x0:x1];mask=(a>=0)&(b>=0)&(a+b<=1)&(depth>ztile)
  if not np.any(mask):continue
  l=.51+.66*max(0,n[i]@unit(np.array([.35,1,.60])))+.16*max(0,n[i]@unit(np.array([-1,.6,-.3])))
  lin=np.clip(colors[i]*l,0,1);srgb=255*np.where(lin>.0031308,1.055*lin**(1/2.4)-.055,12.92*lin)
  tile=out[y0:y1,x0:x1];tile[mask]=srgb;ztile[mask]=depth[mask]
 return Image.fromarray(np.uint8(out)).resize((432,264),Image.Resampling.LANCZOS)
font='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
sheet=Image.new('RGB',(1344,686),'#16232c');d=ImageDraw.Draw(sheet)
def label(x,y,t,size,fill):d.text((x,y),t,font=ImageFont.truetype(font,size),fill=fill)
label(20,9,'STEEL HORIZON   /   Harbor commuter',26,'#effaf7');label(983,18,'CITY ASSETS  /  FIXED-VIEW CHECK',16,'#a5ccc6')
for row,which in enumerate(['base','candidate']):
 y=66+row*315;label(20,y-13,'V132 baseline' if row==0 else 'Wheel-arch rebuild   /   candidate',18,'#a3ded7')
 for j,(title,loc) in enumerate([('Front quarter',(.86,.44,1.14)),('Side',(1,.095,0)),('Rear quarter',(.86,.42,-1.16))]):
  x=16+j*440;sheet.paste(draw(which,loc),(x,y+16));label(x+3,y+282,title,15,'#cfe1e2')
sheet.save(sys.argv[2])
