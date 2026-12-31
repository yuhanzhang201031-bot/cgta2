from pathlib import Path
from PIL import Image
import numpy as np
from scipy.ndimage import gaussian_filter as gf
P=Path(__file__).parent/'sources';N=1024;rng=np.random.default_rng(59502);y,x=np.mgrid[:N,:N];r=rng.normal(0,1,(N,N))
def norm(a):return (a-a.mean())/(a.std()+1e-7)
co=norm(gf(r,20,mode='wrap'));fine=norm(gf(r,1.6,mode='wrap'))
def rgb(n,base,t,scale):Image.fromarray(np.clip(np.array(base)+t[:,:,None]*np.array(scale),0,255).astype('uint8')).save(P/n,quality=94)
# Modular pale stone with restrained joints, natural mottling and tactile micro-bump.
xx=(x+((y//160)%2)*256)%512;yy=y%160;region=(xx>2)&(xx<510)&(yy>2)&(yy<158)
tone=co*3.4+fine*1.1+r*.8
v=np.where(region[:,:,None],np.array([209,208,201])+tone[:,:,None]*[1.,1.,.9],np.array([176,176,168])+r[:,:,None])
Image.fromarray(np.clip(v,0,255).astype('uint8')).save(P/'shell-stone.jpg',quality=94)
height=gf(region.astype(float),.7,mode='wrap')*.42+.009*fine+.005*r;dy,dx=np.gradient(height);na=np.stack([-dx*1.3,-dy*1.3,np.ones_like(dx)],-1);na/=np.linalg.norm(na,axis=2,keepdims=True)
Image.fromarray(np.clip((na*.5+.5)*255,0,255).astype('uint8')).save(P/'shell-stone-normal.png')
# Timber grain runs vertically with long fine natural irregular veins and subtle finishing dark marks.
grain=norm(gf(r,(26,1.05),mode='wrap'));w=norm(gf(r,(35,10),mode='wrap'));g=grain*7.0+w*4.0+fine*1.4+r*.75
rgb('cedar-grain.jpg',[151,108,70],g,[1.15,1.,.78])
# Paving / dark grey vertical stone plates with a smooth speckled basalt character.
rb=norm(gf(r,5.,mode='wrap'))*2.6+fine*2.1+r*2.5
rgb('basalt-stone.jpg',[92,94,93],rb,[1.,1.,.93])
rgb('white-satin-stone.jpg',[223,220,209],co*2.1+fine*1.2+r*1.1,[1.,1.,.85])
