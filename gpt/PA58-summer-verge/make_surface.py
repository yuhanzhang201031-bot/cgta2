from pathlib import Path
import numpy as np, json, hashlib
from scipy.ndimage import map_coordinates, gaussian_filter
from PIL import Image, ImageDraw
import math
root=Path.cwd(); out=root/'input';out.mkdir(exist_ok=True)
assets=root.parent/'PA-51-autumn-slope/work/assets'
rng=np.random.default_rng(582026)
nx,ny=1536,1024
x=np.linspace(-3,3,nx);y=np.linspace(2,-2,ny);X,Y=np.meshgrid(x,y)
def edge(y):return -1.30+.34*np.sin(1.32*y+.80)+.12*np.sin(3.0*y-.45)
def nfield(shape,sigma=0):
 a=rng.random(shape).astype('float32');a=gaussian_filter(a,sigma) if sigma else a
 a=(a-a.min())/max(.001,a.max()-a.min())
 return np.array(Image.fromarray((a*255).astype('uint8')).resize((nx,ny),Image.Resampling.BICUBIC),dtype=np.float32)/255
large=nfield((10,16),.8);med=nfield((48,64),.6);fine=nfield((450,650),.5)
def sample(path,u,v):
 a=np.asarray(Image.open(path).convert('RGB'),dtype=np.float32)/255
 coords=[(v%1)*(a.shape[0]-1),(u%1)*(a.shape[1]-1)]
 return np.stack([map_coordinates(a[:,:,i],coords,order=1,mode='wrap') for i in range(3)],axis=2)
# Sample multiple independently phase-warped scans; grid-pattern repetition mostly concealed by broad organic variations.
u=X/2.25+.065*np.sin(Y*1.9)+.25;v=-Y/2.25+.065*np.cos(X*1.7)+.45
u2=(.87*X+.5*Y)/1.7+.32;v2=(.5*X-.87*Y)/1.7+.12
mask=np.clip(.3+.5*med,.2,.8)[...,None]
g0=sample(assets/'grass_ground/Diffuse.jpg',u,v);g1=sample(assets/'grass_ground/Diffuse.jpg',u2,v2)
g=g0*(1-mask)+g1*mask
lum=g@np.array([.299,.587,.114]);chrom=g[:,:,1]-g[:,:,0]
# Summer tint derivative; preserve original scan contrast, no invented photogrammetric claim.
shade=np.clip(.88+1.7*(lum-lum.mean())+.22*(large-.5)+.18*(med-.5),.57,1.21)
warm=np.clip(.35+1.5*(large-.53)+.8*(med-.48)-2.1*chrom,0,1)
lush=np.array([.205,.325,.095]);straw=np.array([.335,.385,.145])
turf=(lush[None,None,:]*(1-warm[...,None])+straw[None,None,:]*warm[...,None])*shade[...,None]
# Fine original curved blade pattern layered over the original grass-ground scan.
# Art texture only, leaf strokes are not geometry and counts not plant counts.
rgb=Image.fromarray(np.uint8(np.clip(turf,0,1)*255));draw=ImageDraw.Draw(rgb)
relief=Image.new('L',(nx,ny),110);dh=ImageDraw.Draw(relief)
for k in range(48000):
 px=int(rng.integers(0,nx));py=int(rng.integers(0,ny));xx=x[px];yy=y[py]
 dist=xx-edge(yy)
 if dist<-.15 or rng.random()<.12:continue
 L=float(rng.uniform(2.8,12.8));a=float(rng.uniform(0,2*np.pi));b=float(rng.uniform(-.9,.9));dx=np.cos(a);dy=np.sin(a)
 pts=[(px,py),(px+L*.46*dx,py+L*.46*dy),(px+L*(.78*dx-.20*b*dy),py+L*(.78*dy+.20*b*dx)),(px+L*(dx-.38*b*dy),py+L*(dy+.38*b*dx))]
 base=turf[py,px]*float(rng.uniform(.65,1.39));base+=float(rng.uniform(-.012,.022));col=tuple(np.uint8(np.clip(base,0,1)*255))
 draw.line(pts,fill=col,width=int(rng.choice([1,1,1,2])))
 dh.line(pts,fill=int(rng.integers(145,220)),width=1)
turf=np.array(rgb,dtype=np.float32)/255
gr=sample(assets/'gravel_ground_01/Diffuse.jpg',X/1.50+.13*np.sin(Y*2.5),-Y/1.50+.08*np.cos(X*2.3))
gr*=np.clip(.99+.12*(large-.5)+.08*(med-.5),.85,1.10)[...,None]
# Patches in transition not broad bare ground inside lawn.
d=X-edge(Y)
threshold=np.clip((d+.10+.22*(med-.5)+.08*(fine-.5))/.40,0,1)
a=threshold*threshold*(3-2*threshold)
a=np.clip(a*(.94+.07*large)+.03*med,0,1)
# Outer grass area always covered by a lush carpet, underlying scan is visible in transition.
a[d>.6]=np.clip(.975+.025*(med[d>.6]-.3),.96,1)
color=turf*a[...,None]+gr*(1-a[...,None])
g_normal=sample(assets/'grass_ground/nor_gl.jpg',u,v)*2-1
r_normal=sample(assets/'gravel_ground_01/nor_gl.jpg',X/1.50+.13*np.sin(Y*2.5),-Y/1.50+.08*np.cos(X*2.3))*2-1
normal=g_normal*a[...,None]+r_normal*(1-a[...,None])
h=gaussian_filter(np.asarray(relief,dtype=np.float32)/255,.68);dy,dx=np.gradient(h)
normal[:,:,0]+=(-dx)*.55*a;normal[:,:,1]+=(dy)*.55*a
normal/=np.linalg.norm(normal,axis=2,keepdims=True).clip(.0001)
rgh=.79+.12*a+.035*(med-.5)
Image.fromarray(np.uint8(np.clip(color,0,1)*255)).save(out/'summer-surface-color.jpg',quality=91)
Image.fromarray(np.uint8(np.clip(normal*.5+.5,0,1)*255)).save(out/'summer-surface-normal.jpg',quality=91)
Image.fromarray(np.uint8(np.clip(rgh,0,1)*255)).save(out/'summer-surface-rough.jpg',quality=90)
Image.fromarray(np.uint8(a*255)).save(out/'summer-transition-mask.png')
paths=[assets/'grass_ground/Diffuse.jpg',assets/'grass_ground/nor_gl.jpg',assets/'gravel_ground_01/Diffuse.jpg',assets/'gravel_ground_01/nor_gl.jpg']
manifest={str(p.relative_to(root.parent)):{'bytes':p.stat().st_size,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()}for p in paths}
(root/'pack'/'surface-inputs.json').write_text(json.dumps(manifest,indent=2))
