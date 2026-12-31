"""New original tileable ordinary exterior art maps; entirely self-drawn procedural pixels."""
from pathlib import Path
import math
import numpy as np
from PIL import Image,ImageFilter
P=Path(__file__).resolve().parent/'texture';P.mkdir(exist_ok=True)
rng=np.random.default_rng(183)
def fbm(n):
 out=np.zeros((n,n),np.float32)
 for side,amp in [(8,.45),(20,.24),(64,.15),(160,.08)]:
  a=rng.random((side,side),dtype=np.float32)
  b=np.pad(a,((1,1),(1,1)),mode='wrap')
  im=Image.fromarray((b*255).astype(np.uint8),'L').resize((int(n*(side+2)/side),)*2,Image.Resampling.BICUBIC)
  a=np.asarray(im,dtype=np.float32)
  gap=(a.shape[0]-n)//2
  out+=amp*(a[gap:gap+n,gap:gap+n]/255-.5)
 out+=.034*rng.standard_normal((n,n),dtype=np.float32)
 return out
def maps(name,col,rough,height):
 n=height.shape[0]
 Image.fromarray(np.clip(col,0,255).astype(np.uint8),'RGB').save(P/(name+'-base.jpg'),quality=94,subsampling=0)
 Image.fromarray(np.clip(rough*255,0,255).astype(np.uint8),'L').save(P/(name+'-rough.jpg'),quality=94)
 dx=(np.roll(height,-1,axis=1)-np.roll(height,1,axis=1))*.5
 dy=(np.roll(height,-1,axis=0)-np.roll(height,1,axis=0))*.5
 # glTF / OpenGL tangent space (+Y)
 normal=np.stack((-dx,dy,np.ones_like(dx)),axis=-1);normal/=np.linalg.norm(normal,axis=-1)[...,None]
 Image.fromarray(np.clip(127.5*(normal+1),0,255).astype(np.uint8),'RGB').save(P/(name+'-normal.png'),compress_level=6)
n=1024;y,x=np.indices((n,n))
noise=fbm(n);row=np.floor(y*16/n).astype(np.int32);u=(x+n/12*(row%2))%(n);colid=np.floor(u*6/n).astype(np.int32)
dy=np.minimum(y%(n/16),(n/16)-y%(n/16));dx=np.minimum(u%(n/6),(n/6)-u%(n/6))
dist=np.minimum(dx,dy);dist=dist+noise*12
brick=np.clip((dist-2.0)/5.2,0,1);brick=brick*brick*(3-2*brick)
colors=np.array([[162,124,96],[172,139,110],[147,112,86],[179,146,116],[154,128,106],[158,116,93],[188,155,126],[138,106,84]],dtype=float)
idh=rng.integers(0,len(colors),(16,6));cv=colors[idh[row,colid]]
mortar=np.array([161,156,143],float)+noise[...,None]*30
brcol=cv+noise[...,None]*60
# cool-darker upper firing stains subtle, not checkerboard.
stain=.97+.04*np.sin(y*.077)+.025*np.cos(x*.047)
brcol*=stain[...,None]
albedo=brcol*brick[...,None]+mortar*(1-brick[...,None])
height=brick*5.0+noise*1.25
maps('clinker',albedo,np.clip(.80+noise*.20+(1-brick)*.08,.57,.94),height)
n=512;noise=fbm(n);y,x=np.indices((n,n))
f=fbm(n)
stone=np.array([203,197,182.],float)+noise[...,None]*65
vein=np.clip(np.sin((x+f*40)/512*2*np.pi*5)*.65+.35,0,1)
stone+=vein[...,None]*np.array([4.,2.,-4.]);stone+=f[...,None]*28
maps('limestone',stone,np.clip(.70+noise*.20,.48,.88),noise*1.7+f*.43)
n=512;noise=fbm(n)
concrete=np.array([159,155,146.],float)+noise[...,None]*68
maps('concrete',concrete,np.clip(.84+noise*.22,.65,.96),noise*1.95)
