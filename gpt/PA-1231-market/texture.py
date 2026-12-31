from PIL import Image
import numpy as n
from scipy.ndimage import gaussian_filter as f
rng=n.random.default_rng(42); H=256; W=1024
y,x=n.mgrid[0:H,0:W];z=rng.uniform(-1,1,(H,W))
def norm(a):return (a-a.mean())/(a.std()+1e-6)
kn=f(z,(2,46),mode='wrap'); r=f(z,(3,20),mode='wrap'); a=n.sin((y+norm(kn)*.8+3*n.sin(x/W*2*n.pi))*1.1)
fleck=n.clip(norm(f(z,(1,20),mode='wrap'))-1.3,0,2)
tone=norm(f(z,(2.5,42),mode='wrap'))*5+a*3+z*9+fleck*13
rgb=n.clip(n.array([102,75,48])+tone[:,:,None]*n.array([1.04,1,.9]),0,255).astype('uint8');Image.fromarray(rgb).save('sources/market-timber.png')
