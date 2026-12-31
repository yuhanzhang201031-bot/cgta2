from PIL import Image
import numpy as np
from pathlib import Path
import hashlib
P=Path(__file__).resolve().parent/'textures';p=P/'Original-market-timber.png'
assert hashlib.sha256(p.read_bytes()).hexdigest()=='7b7f00dbb029272389e7e00b6a52a7eb6456bd61635a7b11bae0a90a98ba10b8'
im=np.asarray(Image.open(p).convert('RGB'),dtype=np.float32)
lum=im@np.array([.2126,.7152,.0722]);g=(lum-np.median(lum));rng=np.random.default_rng(129)
wim=im.shape[1];him=im.shape[0]
# Derive matching painted cedar from the same original project's wood grain. Preserve
# its material detail; add only very mild old paint color variation, no external imagery.
def f(n,wh):
 v=(rng.random((wh,wh))*255).astype('uint8');return np.array(Image.fromarray(v).resize((wim,him),Image.Resampling.BICUBIC),np.float32)/255-.5
cloud=f('weather',9)*4+f('patches',27)*1.7;grain=g*.80+cloud
colors={'Cedar-painted-soft':(112,146,135),'Cedar-painted-light':(124,153,143),'Cedar-painted-deep':(101,135,125),'Cedar-dark-foot':(66,94,86)}
for n,c in colors.items():
 rgb=np.stack([c[i]+grain for i in range(3)],axis=2);Image.fromarray(np.clip(rgb,0,255).astype('uint8')).save(P/(n+'.png'))
dy,dx=np.gradient(lum/255);nx=-dx*.65;ny=-dy*.65;n=np.stack([nx,ny,np.ones_like(nx)],axis=2);n/=np.linalg.norm(n,axis=2,keepdims=True);Image.fromarray(np.clip((n*.5+.5)*255,0,255).astype('uint8')).save(P/'Cedar-grain-normal.png')
