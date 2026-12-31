import numpy as np,json,hashlib
from scipy.ndimage import map_coordinates
from PIL import Image
from pathlib import Path
p=Path.cwd();a=p/'input'/'leafy_grass';o=p/'leafy_surface';o.mkdir(exist_ok=True)
nx,ny=1536,1024;x=np.linspace(-3,3,nx);y=np.linspace(2,-2,ny);X,Y=np.meshgrid(x,y)
blend=np.asarray(Image.open(p/'input/summer-transition-mask.png'),dtype=np.float32)/255
def sample(q,u,v):
 im=np.asarray(Image.open(q).convert('RGB'),dtype=np.float32)/255;coords=[(v%1)*(im.shape[0]-1),(u%1)*(im.shape[1]-1)]
 return np.stack([map_coordinates(im[:,:,i],coords,order=1,mode='wrap')for i in range(3)],axis=2)
u=X/1.65+.12*np.sin(Y*1.1)+.13;v=-Y/1.65+.09*np.cos(X*1.45)+.25
u1=(.78*X+.626*Y)/1.65+.33;v1=(.626*X-.78*Y)/1.65+.45
weight=np.clip(.49+.29*np.sin(X*1.3+Y*2.0)+.13*np.cos(Y*1.6-X*.3),.09,.91)
def mix(name):
 z=sample(a/name,u,v);q=sample(a/name,u1,v1)
 if name=='nor_gl.jpg':
  z=z*2-1;q=q*2-1;xx=q[:,:,0].copy();yy=q[:,:,1].copy();q[:,:,0]=.78*xx-.626*yy;q[:,:,1]=.626*xx+.78*yy
  q=z*(1-weight[...,None])+q*weight[...,None];q/=np.linalg.norm(q,axis=2,keepdims=True).clip(.001);return q*.5+.5
 return z*(1-weight[...,None])+q*weight[...,None]
for nm,src in [('color','Diffuse.jpg'),('normal','nor_gl.jpg'),('rough','Rough.jpg')]:
 q=mix(src);old=np.asarray(Image.open(p/'input'/f'summer-surface-{nm}.jpg').convert('RGB'),dtype=np.float32)/255
 mask=blend[...,None]*.98
 if nm=='color':
  # Keep authentic photo detail and source color; gently harmonize the two scans at the edge only.
  q=np.clip(q*np.array([.84,1.10,.82])*(.94+.06*np.sin(X*.8+Y*.45)[...,None]),0,1)
 elif nm=='normal':
  q=q*2-1;old=old*2-1;q=q*mask+old*(1-mask);q/=np.linalg.norm(q,axis=2,keepdims=True).clip(.0001);im=q*.5+.5
 else:q=q
 if nm!='normal':im=q*mask+old*(1-mask)
 Image.fromarray(np.uint8(np.clip(im,0,1)*255)).save(o/f'leafy-surface-{nm}.jpg',quality=92)
