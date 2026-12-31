"""New original subtle architectural metal and mineral material swatches, no photographs or downloads."""
from pathlib import Path
import numpy as np
from PIL import Image
P=Path(__file__).resolve().parent/'texture';P.mkdir(exist_ok=True);rng=np.random.default_rng(190)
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
n=512;y,x=np.indices((n,n));a=noise(n);b=noise(n);vein=np.sin(2*np.pi*(y/512*11+a*2.+.4*np.sin(2*np.pi*x/512)))
col=np.array([153,156,151.])[None,None,:]+a[...,None]*60+b[...,None]*25+vein[...,None]*1.8
maps('mist-mineral',col,np.clip(.76+a*.45,.52,.93),a*1.5+b*.5+vein*.13)
a=noise(n);b=noise(n);fine=np.sin(2*np.pi*(x/512*78.+a*.8))
col=np.array([165,173,169.])[None,None,:]+a[...,None]*19+b[...,None]*11+fine[...,None]*2
maps('silver-green-metal',col,np.clip(.43+a*.28+b*.12+fine*.025,.29,.67),b*.45+fine*.11)
