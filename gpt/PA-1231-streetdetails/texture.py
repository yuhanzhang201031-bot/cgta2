from pathlib import Path
from PIL import Image
import numpy as np
from scipy.ndimage import gaussian_filter as gf
P=Path(__file__).parent/'sources';N=512;rng=np.random.default_rng(7301);y,x=np.mgrid[:N,:N];r=rng.normal(0,1,(N,N))
def norm(a):return (a-a.mean())/(a.std()+1e-6)
co=norm(gf(r,10,mode='wrap'));fine=norm(gf(r,1.6,mode='wrap'));grain=norm(gf(r,(.65,12),mode='wrap'))
def write(n,base,t,scale):Image.fromarray(np.clip(np.array(base)+t[:,:,None]*scale,0,255).astype('uint8')).save(P/n,quality=94)
write('weathered-enamel.jpg',[58,82,72],co*4+fine*2+r*1.2,[.85,1,.9])
write('brushed-metal.jpg',[151,159,160],grain*5+co*2+fine*.8+r*.7,[.9,1,1.])
write('cast-iron.jpg',[61,62,57],co*6+fine*5+r*3,[1.1,.93,.80])
write('paving.jpg',[156,151,141],co*4+fine*2.6+r*2.4,[1.,.95,.89])
