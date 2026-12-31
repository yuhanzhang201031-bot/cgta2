from pathlib import Path
from PIL import Image
from scipy.ndimage import gaussian_filter
import numpy as np
R=Path(__file__).resolve().parent/'texture';r=np.random.default_rng(531231)
N=512
def n(s):
 p=gaussian_filter(r.normal(size=(N,N)),s,mode='wrap');return np.clip((p-p.mean())/p.std(),-2.8,2.8)
def image(n,v):Image.fromarray(np.uint8(np.clip(v,0,1)*255+.5)).save(R/n,quality=93,subsampling=0)
# Not tire tread specifications: tiny, isotropic weathering/surface grain on an ornamental asset.
q=.023*n(.7)+.016*n(2.2)
dx=(np.roll(q,-1,1)-np.roll(q,1,1))*.8;dy=(np.roll(q,-1,0)-np.roll(q,1,0))*.8
V=np.stack((-dx,-dy,np.ones_like(q)),axis=2);V/=np.linalg.norm(V,axis=2)[:,:,None]
image('rubber-grain-normal.jpg',.5+.5*V)
image('rubber-rough.jpg',.79+.045*n(8)+.04*n(.8))
image('paint-rough.jpg',.275+.025*n(13)+.008*n(.75))
image('glass-rough.jpg',.088+.014*n(10)+.003*n(1))
