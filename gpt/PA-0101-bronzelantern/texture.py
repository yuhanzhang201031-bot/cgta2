"""New original painted stone, weathered copper, and dark porch stone maps."""
from pathlib import Path
import numpy as np
from PIL import Image
P=Path(__file__).resolve().parent/'texture';P.mkdir(exist_ok=True)
rng=np.random.default_rng(186)
def noise(n):
 out=np.zeros((n,n),np.float32)
 for side,weight in [(7,.35),(18,.28),(48,.16),(150,.088)]:
  a=rng.random((side,side))
  a=np.pad(a,((1,1),(1,1)),mode='wrap')
  im=Image.fromarray((255*a).astype(np.uint8),'L').resize((round(n*(side+2)/side),)*2,Image.Resampling.BICUBIC)
  b=np.asarray(im,np.float32);k=(b.shape[0]-n)//2;out+=(b[k:k+n,k:k+n]/255-.5)*weight
 out+=.021*rng.standard_normal((n,n))
 return out
def maps(name,col,rough,height):
 Image.fromarray(np.clip(col,0,255).astype(np.uint8),'RGB').save(P/(name+'-base.jpg'),quality=93,subsampling=0)
 Image.fromarray(np.clip(rough*255,0,255).astype(np.uint8),'L').save(P/(name+'-rough.jpg'),quality=92)
 dx=(np.roll(height,-1,axis=1)-np.roll(height,1,axis=1))*.5;dy=(np.roll(height,-1,axis=0)-np.roll(height,1,axis=0))*.5
 n=np.stack((-dx,dy,np.ones_like(dx)),axis=-1);n/=np.linalg.norm(n,axis=-1)[...,None]
 Image.fromarray(np.clip(127.5*(n+1),0,255).astype(np.uint8),'RGB').save(P/(name+'-normal.png'),compress_level=6)
n=512;y,x=np.indices((n,n));A=noise(n);B=noise(n);vein=np.sin(2*np.pi*(y/512*9+.55*np.sin(2*np.pi*x/512)+2.2*A))
# subdued elongated mineral sediment, not a repeating painted facade picture
col=np.array([196,176,151.])[None,None,:]+A[...,None]*65+B[...,None]*28+vein[...,None]*2
maps('honey-stone',col,np.clip(.71+.24*A+.04*vein,.48,.92),A*1.8+B*.6+vein*.13)
A=noise(n);B=noise(n);pat=np.clip((.3-A)*1.7,0,1);streak=(.4*np.sin(2*np.pi*(x/512*17+A))+B)
# satin dark copper with faint verdigris patches; metallic material uses these actual color and roughness maps
warm=np.array([132,88,49.])[None,None,:];green=np.array([66,104,92.])[None,None,:];blend=np.clip((A-.025)*4.1,0,.58)
col=warm*(1-blend[...,None])+green*blend[...,None]+streak[...,None]*13
maps('tarnished-copper',col,np.clip(.55+A*.8+B*.25,.35,.85),B*.65+streak*.07)
A=noise(n);B=noise(n)
col=np.array([104,99,90.])[None,None,:]+A[...,None]*80+B[...,None]*25
maps('dark-porch-granite',col,np.clip(.80+A*.5,.58,.97),A*2.0+B*.65)
