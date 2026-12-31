import numpy as np
from PIL import Image,ImageDraw,ImageFilter
from pathlib import Path
P=Path(__file__).resolve().parent/'textures';P.mkdir(exist_ok=True)
w=768;r=np.random.default_rng(1213120)
def field(sz):
 a=(r.random((sz,sz))*255).astype('uint8')
 return np.array(Image.fromarray(a).resize((w,w),Image.Resampling.BICUBIC),np.float32)/255-.5
f=.045*field(10)+.022*field(64)+r.normal(0,.006,(w,w))
# Soft fading and fine surface wear kept restrained; no real manufacturer's paint referenced.
yy,xx=np.mgrid[0:w,0:w];f+=.035*(yy/w-.5)
im=np.clip(np.stack([35+f*145,74+f*165,76+f*150],axis=2),0,255).astype('uint8')
img=Image.fromarray(im);d=ImageDraw.Draw(img)
for i in range(65):
 x=int(r.integers(2,w-2));y=int(r.integers(2,w-2));l=int(r.integers(1,10));d.line((x,y,x+int(r.integers(-1,2)),min(w-1,y+l)),fill=(57,91,90),width=1)
img.save(P/'Original-weathered-enamel-color.png')
rough=np.clip((.48+f*.8)*255,0,255).astype('uint8');Image.fromarray(rough).save(P/'Original-weathered-enamel-roughness.png')
h=.012*field(55)+.004*field(200)+r.normal(0,.0009,(w,w))
dy,dx=np.gradient(h);nx=-dx*9;ny=-dy*9;nz=np.ones_like(nx);n=np.stack([nx,ny,nz],axis=2);n/=np.linalg.norm(n,axis=2,keepdims=True);Image.fromarray(np.clip((n*.5+.5)*255,0,255).astype('uint8')).save(P/'Original-enamel-faint-normal.png')
