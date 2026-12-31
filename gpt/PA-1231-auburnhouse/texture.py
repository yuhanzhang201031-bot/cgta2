from pathlib import Path
from PIL import Image
import numpy as np
from scipy.ndimage import gaussian_filter as gf
P=Path(__file__).parent/'sources';N=1024;rng=np.random.default_rng(7050);y,x=np.mgrid[:N,:N];r=rng.normal(0,1,(N,N))
def nrm(a):return (a-a.mean())/(a.std()+1e-6)
c=nrm(gf(r,24,mode='wrap'));f=nrm(gf(r,2.,mode='wrap'))
# Ashlar blocks two-by-one. Subtle limestone variation, thin dark mortar courses with soft edge wear.
xx=(x+(y//128%2)*128)%256;yy=y%128;block=(xx>1)&(xx<254)&(yy>1)&(yy<126)
idx=((x+(y//128%2)*128)//256)%4;t=rng.normal(0,3.8,(8,4))[y//128,idx]+c*2.0+f*1.05+r*1.3
clr=np.where(block[:,:,None],np.array([192,176,150])+t[:,:,None]*np.array([1.0,.86,.72]),np.array([161,150,132])+r[:,:,None]*1.7)
Image.fromarray(np.clip(clr,0,255).astype('uint8')).save(P/'honey-ashlar.jpg',quality=94)
h=gf(block.astype(float),.65,mode='wrap')*.47+f*.016+r*.007;dy,dx=np.gradient(h);n=np.stack([-dx*1.15,dy*1.15,np.ones_like(dx)],-1);n/=np.linalg.norm(n,axis=2,keepdims=True);Image.fromarray(np.clip((n*.5+.5)*255,0,255).astype('uint8')).save(P/'ashlar-normal.png')
# Smooth carved pale limestone with subtle pore mottling.
pore=c*2.1+f*1.4+r*1.9
Image.fromarray(np.clip(np.array([214,198,173])+pore[:,:,None]*np.array([1.0,.92,.81]),0,255).astype('uint8')).save(P/'carved-stone.jpg',quality=93)
# Fine staggered slate shingles with warm/cool natural mineral variation, architectural roof surface.
sx=(x+(y//64%2)*64)%128;sy=y%64;tile=(sx>1)&(sx<126)&(sy>1)&(sy<63);row=rng.normal(0,4.7,(16,8))[y//64,((x+(y//64%2)*64)//128)%8];ton=row+c*2.8+f*1.5+r*1.75
sl=np.where(tile[:,:,None],np.array([65,76,82])+ton[:,:,None]*[.90,1.,1.08],np.array([43,47,49])+r[:,:,None]*.6)
Image.fromarray(np.clip(sl,0,255).astype('uint8')).save(P/'blue-slate.jpg',quality=93)
