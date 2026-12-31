from PIL import Image
import numpy as np
from scipy.ndimage import gaussian_filter as gf
from pathlib import Path
P=Path(__file__).parent/'sources';P.mkdir(exist_ok=True)
rng=np.random.default_rng(6033);N=1024;y,x=np.mgrid[:N,:N]
def norm(a):return (a-a.mean())/(a.std()+1e-5)
fine=rng.uniform(-1,1,(N,N));rv=gf(fine,3,mode='wrap');coarse=gf(fine,24,mode='wrap')
grain=norm(rv)*1.3+norm(coarse)*2.0+fine*2
pl=np.clip(np.array([205,194,174])+grain[:,:,None]*np.array([1.1,1.,.85]),0,255).astype('uint8');Image.fromarray(pl).save(P/'lime-plaster.jpg',quality=92)
bx=(x+(y//64%2)*64)%128;by=y%64;brick=((bx>2)&(bx<125)&(by>2)&(by<61))
ridx=((x+(y//64%2)*64)//128)%8;row=y//64
tone=rng.normal(0,11,(16,8));var=tone[row,ridx]+norm(rv)*4+norm(coarse)*4+fine*6
rgb=np.zeros((N,N,3));mortar=np.array([171,156,135])+grain[:,:,None]*.65
rgb[:]=mortar;color=np.array([147,89,61])+var[:,:,None]*[1.1,.78,.55];rgb[brick]=color[brick];Image.fromarray(np.clip(rgb,0,255).astype('uint8')).save(P/'ochre-brick.jpg',quality=94)
height=gf(brick.astype(float),.8,mode='wrap')*.68 + norm(rv)*.016 +fine*.018
dy,dx=np.gradient(height);n=np.stack([-dx*1.15,dy*1.15,np.ones_like(dx)],-1);n/=np.linalg.norm(n,axis=2,keepdims=True);Image.fromarray(((n*.5+.5)*255).clip(0,255).astype('uint8')).save(P/'brick-normal.png')
