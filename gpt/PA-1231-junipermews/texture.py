from pathlib import Path
from PIL import Image
import numpy as np
from scipy.ndimage import gaussian_filter as gf
P=Path(__file__).parent/'sources';N=1024;rng=np.random.default_rng(67012);y,x=np.mgrid[:N,:N];r=rng.normal(0,1,(N,N))
def norm(a):return (a-a.mean())/(a.std()+1e-7)
co=norm(gf(r,19,mode='wrap'));fine=norm(gf(r,1.7,mode='wrap'))
def rgb(n,base,t,scale):Image.fromarray(np.clip(np.array(base)+t[:,:,None]*np.array(scale),0,255).astype('uint8')).save(P/n,quality=94)
# Muted olive-gray and charcoal-brown long contemporary brick facing. Staggered actual running bond texture.
px=(x+(y//64%2)*128)%256;py=y%64;region=(px>2)&(px<254)&(py>2)&(py<62)
t=rng.normal(0,6.0,(16,4))[y//64,((x+(y//64%2)*128)//256)%4]+co*3.1+fine*1.8+r*1.8
clr=np.where(region[:,:,None],np.array([145,145,126])+t[:,:,None]*[1.0,.96,.86],np.array([114,115,106])+r[:,:,None]*1.8)
Image.fromarray(np.clip(clr,0,255).astype('uint8')).save(P/'olive-brick.jpg',quality=94)
hh=gf(region.astype(float),.6,mode='wrap')*.35+.012*fine+.006*r;dy,dx=np.gradient(hh);nn=np.stack([-dx*1.1,-dy*1.1,np.ones_like(dx)],-1);nn/=np.linalg.norm(nn,axis=2,keepdims=True)
Image.fromarray(np.clip((nn*.5+.5)*255,0,255).astype('uint8')).save(P/'brick-normal.png')
# Warm gray architectural concrete with restrained joint micro-lines.
yy=y%256;xx=x%512;region=((yy>1)&(yy<254)&(xx>1)&(xx<510))
t=co*3.0+fine*1.5+r*1.3
cl=np.where(region[:,:,None],np.array([209,202,188])+t[:,:,None]*[1.0,.93,.83],np.array([182,177,165])+r[:,:,None]*1.5)
Image.fromarray(np.clip(cl,0,255).astype('uint8')).save(P/'cast-stone.jpg',quality=93)
rgb('ground-basalt.jpg',[83,86,81],co*3.1+fine*2.2+r*2.0,[1.,1.,.94])
rgb('smoked-clay.jpg',[160,114,87],co*2.2+fine*1.5+r*1.5,[1.1,.88,.70])
