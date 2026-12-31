"""Original deterministic fine-grained pale mineral surface for this art asset only."""
import numpy as np
from PIL import Image
from pathlib import Path
from scipy.ndimage import gaussian_filter
P=Path(__file__).resolve().parent/'images';P.mkdir(exist_ok=True)
rng=np.random.default_rng(18550);n=1024
grain=rng.normal(0,1,(n,n));high=gaussian_filter(grain,.62,mode='wrap');high/=max(high.std(),.01);m=gaussian_filter(grain,3.1,mode='wrap');m/=max(m.std(),.01);b=gaussian_filter(grain,30,mode='wrap');b/=max(b.std(),.01)
# faint stone pores and subtle aggregate, not a photographic scan.
pores=gaussian_filter((rng.random((n,n))>.997).astype(float),.75,mode='wrap');pores=pores/max(pores.max(),1e-5)
h=.52+.13*high+.055*m+.03*b-.12*pores
col=np.stack([203+3*high+3.4*m+2.1*b-13*pores,194+2.8*high+2.8*m+2.3*b-12*pores,177+3.1*high+2.6*m+2.4*b-10*pores],2)
Image.fromarray(np.clip(col,0,255).astype('uint8')).save(P/'mineral-albedo.jpg',quality=92,subsampling=0)
dx=(np.roll(h,-1,axis=1)-np.roll(h,1,axis=1))*.24;dy=(np.roll(h,-1,axis=0)-np.roll(h,1,axis=0))*.24
norm=np.stack([-dx,dy,np.ones_like(h)],2);norm/=np.linalg.norm(norm,axis=2)[:,:,None]
Image.fromarray(np.clip((norm*.5+.5)*255,0,255).astype('uint8')).save(P/'mineral-normal.png',optimize=True)
