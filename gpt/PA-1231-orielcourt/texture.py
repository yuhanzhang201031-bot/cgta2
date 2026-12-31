from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as gf
P=Path(__file__).parent/'sources';N=1024
rng=np.random.default_rng(18888);y,x=np.mgrid[:N,:N]
noise=rng.normal(0,1,(N,N));coarse=gf(noise,19,mode='wrap');fine=gf(noise,1.5,mode='wrap')
def nrm(v):return (v-v.mean())/(v.std()+1e-6)
xx=(x+((y//64)%2)*64)%128;yy=y%64;brick=(xx>2)&(xx<125)&(yy>3)&(yy<60)
var=rng.normal(0,10,(16,8));idx=((x+(y//64%2)*64)//128)%8
tone=var[y//64,idx]+nrm(coarse)*4+nrm(fine)*3+noise*5
darker=(rng.uniform(0,1,(16,8))[y//64,idx]<.13)*11
raw=np.where(brick[:,:,None],np.array([150,107,88])+tone[:,:,None]*[1.1,.88,.67]-darker[:,:,None],np.array([127,122,115])+noise[:,:,None]*2.5)
Image.fromarray(np.clip(raw,0,255).astype('uint8')).save(P/'russet-brick.jpg',quality=93)
h=gf(brick.astype(float),.9,mode='wrap')*.8+nrm(fine)*.012+noise*.008
gy,gx=np.gradient(h);vec=np.stack([-gx*1.3,gy*1.3,np.ones_like(gx)],axis=2);vec/=np.linalg.norm(vec,axis=2,keepdims=True)
Image.fromarray(np.clip((vec*.5+.5)*255,0,255).astype('uint8')).save(P/'russet-normal.png')
metal=nrm(gf(noise,(36,2.2),mode='wrap'))*2.8+nrm(coarse)*1.7+noise*.8
Image.fromarray(np.clip(np.array([91,122,116])+metal[:,:,None]*np.array([.8,1,.9]),0,255).astype('uint8')).save(P/'zinc-weathering.jpg',quality=94)
stone=nrm(gf(noise,9,mode='wrap'))*2.5+nrm(coarse)*1.6+noise*1.9
Image.fromarray(np.clip(np.array([179,170,147])+stone[:,:,None]*[1.0,.92,.85],0,255).astype('uint8')).save(P/'entry-stone.jpg',quality=93)
