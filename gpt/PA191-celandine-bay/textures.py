"""Original architectural color/normal art; not photographs, engineering or location data."""
from pathlib import Path
from PIL import Image
from scipy.ndimage import gaussian_filter
import numpy as np
import os
P=Path(os.environ.get('CELANDINE_IMAGES','PA191-celandine-bay/work/images'));P.mkdir(parents=True,exist_ok=True)
rng=np.random.default_rng(19152)
n=512
Y,X=np.mgrid[0:n,0:n]
for name,c,rough in [('chalk',(191,187,176),.15),('sand',(152,141,125),.22)]:
 q=rng.normal(0,1,(n,n));h=gaussian_filter(q,.6,mode='wrap');h/=h.std();m=gaussian_filter(q,4.7,mode='wrap');m/=m.std();w=gaussian_filter(q,23,mode='wrap');w/=w.std()
 po=gaussian_filter((rng.random((n,n))>.995).astype(float),.7,mode='wrap');po/=max(po.max(),1e-6)
 # no macro repeated stripe; soft mineral speckles and subtle irregular small pores
 v=h*2.25+m*3.7+w*2.8-po*10
 a=np.stack([k+v*(1-i*.1)for i,k in enumerate(c)],2)
 Image.fromarray(np.clip(a,0,255).astype('uint8')).save(P/(name+'-color.jpg'),quality=91)
 z=.55+rough*h+.044*m-.12*po
 dx=(np.roll(z,-1,1)-np.roll(z,1,1))*.21;dy=(np.roll(z,-1,0)-np.roll(z,1,0))*.21
 N=np.stack([-dx,dy,np.ones_like(dx)],2);N/=np.linalg.norm(N,axis=2,keepdims=True)
 Image.fromarray(np.clip((N*.5+.5)*255,0,255).astype('uint8')).save(P/(name+'-normal.jpg'),quality=94,subsampling=0)
