"""New original subtle architectural light brick and mineral material swatches, no photographs or downloads."""
from pathlib import Path
import numpy as np
from PIL import Image
P=Path(__file__).resolve().parent/'texture';P.mkdir(exist_ok=True);rng=np.random.default_rng(193)
def noise(n):
 out=np.zeros((n,n),np.float32)
 for side,w in [(8,.42),(24,.22),(70,.14),(145,.07)]:
  a=rng.random((side,side));a=np.pad(a,((1,1),(1,1)),mode='wrap')
  b=np.asarray(Image.fromarray((a*255).astype(np.uint8),'L').resize((round(n*(side+2)/side),)*2,Image.Resampling.BICUBIC),np.float32);j=(b.shape[0]-n)//2
  out+=w*(b[j:j+n,j:j+n]/255-.5)
 out+=.022*rng.standard_normal((n,n));return out
def maps(name,col,rough,h):
 Image.fromarray(np.clip(col,0,255).astype(np.uint8),'RGB').save(P/(name+'-base.jpg'),quality=93,subsampling=0)
 Image.fromarray(np.clip(rough*255,0,255).astype(np.uint8),'L').save(P/(name+'-rough.jpg'),quality=93)
 dx=(np.roll(h,-1,1)-np.roll(h,1,1))*.5;dy=(np.roll(h,-1,0)-np.roll(h,1,0))*.5
 no=np.stack((-dx,dy,np.ones_like(dx)),axis=-1);no/=np.linalg.norm(no,axis=-1)[...,None];Image.fromarray(np.clip((no+1)*127.5,0,255).astype(np.uint8),'RGB').save(P/(name+'-normal.png'),compress_level=6)

n=512;y,x=np.indices((n,n));a=noise(n);b=noise(n)
# Original lengthened historic pale brick proportions in a stagger-bond decorative tile.
ncol=9;nrow=24;yb=y/n*nrow;row=np.floor(yb).astype(int)
xb=x/n*ncol+.5*(row%2);colid=np.floor(xb).astype(int)%ncol
dx=np.minimum(xb%1,1-xb%1);dy=np.minimum(yb%1,1-yb%1)
u=np.minimum(dx/.045,dy/.075);m=np.clip((u-.56)*2.25,0,1)
bricktones=rng.uniform(-13,13,(nrow,ncol))[row,colid]
stone=np.array([185,170,141.])[None,None,:]+bricktones[...,None]+a[...,None]*45+b[...,None]*30
mortar=np.array([128,122,111.])[None,None,:]+a[...,None]*27+b[...,None]*15
color=mortar*(1-m[...,None])+stone*m[...,None]
maps('linen-brick',color,np.clip(.82+a*.35+b*.13+(1-m)*.04,.62,.96),.62*m+a*.9+b*.4)
a=noise(n);b=noise(n);vein=np.sin(2*np.pi*(y/512*8+a*1.1+.14*np.sin(2*np.pi*x/512)))
col=np.array([176,170,155.])[None,None,:]+a[...,None]*51+b[...,None]*23+vein[...,None]*2.3
maps('pale-mineral',col,np.clip(.73+a*.40,.50,.91),a*.72+b*.44+vein*.13)
