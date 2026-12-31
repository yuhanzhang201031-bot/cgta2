from PIL import Image
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter as gf
rng=np.random.default_rng(4403);N=1024
P=Path(__file__).parent/'sources'
r=rng.normal(0,1,(N,N))
def norm(a):return (a-a.mean())/(a.std()+1e-6)
c=norm(gf(r,21,mode='wrap'));f=norm(gf(r,2,mode='wrap'))
A=norm(gf(r,(46,3),mode='wrap'))
def put(name,base,tone,scale):
 arr=np.clip(np.array(base)+tone[:,:,None]*np.array(scale),0,255).astype('uint8')
 Image.fromarray(arr).save(P/name,quality=94)
put('porcelain.jpg',[205,209,208],c*1.65+f*.72+r*.65,[1,.95,.92])
put('anodized-bronze.jpg',[142,122,96],A*2.6+c*1.75+r*.87,[1,.84,.65])
put('lime-stone.jpg',[185,178,164],c*2.8+f*1.2+r*2.6,[1,.96,.83])
