"""Original art-only atlas masks + reused CC0 forest-ground photos; no simulation."""
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter,map_coordinates
from PIL import Image
R=Path(__file__).resolve().parent
T=R/'texture'
def noise(shape,sigma,rng):
    q=gaussian_filter(rng.normal(size=shape).astype(np.float32),sigma,mode='wrap')
    return np.clip((q-q.mean())/(q.std()+1e-6),-2.8,2.8)
def smooth(a,b,x):
    t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def pic(n,v):
    v=np.asarray(v);Image.fromarray(np.uint8(np.clip(v,0,1)*255+.5)).save(T/n,quality=92,subsampling=0)
def norm(h,xstrength,ystrength):
    dx=(np.roll(h,-1,1)-np.roll(h,1,1))*.5*xstrength;dy=(np.roll(h,-1,0)-np.roll(h,1,0))*.5*ystrength
    v=np.stack((-dx,dy,np.ones_like(h)),axis=2);v/=np.linalg.norm(v,axis=2)[:,:,None];return .5+.5*v
r=np.random.default_rng(421232)
H=W=1536;yy,xx=np.mgrid[0:H,0:W];X=-35+70*xx/(W-1);Y=60-80*yy/(H-1)
c=.62*np.sin(Y*.105)+.24*np.sin(Y*.22)+6.5*(np.maximum(0,Y-11)/18)**1.85
hw=3+.21*np.sin(Y*.16-.5)+.18*np.cos(Y*.29)-.65*np.maximum(0,Y-12)/17
shore=np.abs(X-c)-hw
rc=c*.54 + np.sign(X-c)*(6.7+.18*np.sin(Y*.17))
road=(1-smooth(1.25,2.1,np.abs(X-rc)))*(Y<18.9)
road=np.maximum(road,(np.abs(X)>5.65)*(1-smooth(1.40,2.3,np.abs(Y))))
n0=noise((H,W),42,r);n1=noise((H,W),12,r);n2=noise((H,W),2.8,r);n3=noise((H,W),.75,r)
patch=np.clip(.45+.24*n0+.16*n1+.049*n2,0,1)
moss=np.array([.36,.43,.225]);sun=np.array([.51,.54,.28])
gr=moss+(sun-moss)*patch[:,:,None]
# photo of leaf litter is used only for riparian soil / shaded pockets, not disguised as a meadow scan.
leaf=np.array(Image.open(R/'references/forest-Diffuse.jpg').convert('RGB'),dtype=float)/255.
N=leaf.shape[0];U=(X*.63+Y*.149)*N;V=(Y*.71-X*.167)*N
lp=np.stack([map_coordinates(leaf[:,:,i],[V,U],order=1,mode='wrap') for i in range(3)],axis=2)
lp=np.clip(lp*.82,0,1)
shade=np.zeros((H,W),float)
tree=[(-11.6,4.8),(13.35,4.7),(-11.1,-8.4),(11.8,-10.3),(-11,16.8),(13.2,17.5),(-9.1,20.9),(-14.0,25.0),(-4.9,26.8),(10.3,21.0),(14.0,25.0),(.6,27.4),(-19,12.9),(19.0,11.2),(-21.5,23.5),(19.5,23.5),(5.9,35.2),(-12,34)]
for x,y in tree:shade=np.maximum(shade,np.exp(-((X-x)**2+(Y-y)**2)/3.9)*.9)
leafmask=np.clip(.12+shade*.63+.22*(1-smooth(.12,.95,shore))+.095*n1+.025*n2,0,.90)
v=gr*(1-leafmask[:,:,None])+lp*leafmask[:,:,None]
dry=np.array([.43,.38,.29]);drymask=np.clip(1-smooth(.21,1.25,shore)+road*.65+.17*n1,0,.88)
v=v*(1-drymask[:,:,None])+dry*drymask[:,:,None]
v*=np.clip(1+.085*n2+.042*n3,.74,1.27)[:,:,None]
pic('bank-color.jpg',v)
rgh=np.clip(.86+.038*n1+.035*n2-.10*drymask,.66,.98);pic('bank-rough.jpg',rgh)
height=.10*n2+.047*n3+.034*n1
pic('bank-normal.jpg',norm(height,3.0,3.0))
# Separate photograph micro normal used by terrain leaf/gravel relief; color remains mixed.
# New water art: broadband anisotropic filtered noise, no repeating sine stripes.
H,W=1536,768;yy,xx=np.mgrid[0:H,0:W];X=-8+23*xx/(W-1);Y=29-47*yy/(H-1)
c=.62*np.sin(Y*.105)+.24*np.sin(Y*.22)+6.5*(np.maximum(0,Y-11)/18)**1.85
hw=3+.21*np.sin(Y*.16-.5)+.18*np.cos(Y*.29)-.65*np.maximum(0,Y-12)/17
u=np.clip(np.abs(X-c)/hw,0,1)
broad=noise((H,W),(30,17),r);mid=noise((H,W),(8,4.3),r);fine=noise((H,W),(1.35,3.4),r);narrow=noise((H,W),(1.0,1.55),r);wide=noise((H,W),(3.1,8.8),r)
variation=np.clip(.78+.13*broad+.07*mid,.34,1.22)
warpX=xx+7.4*mid+5*broad;warpY=yy+8.7*mid-6*broad
oblique=map_coordinates(fine,[warpY,warpX],order=1,mode='wrap')
h=.018*wide+.018*oblique*variation+.009*narrow+.017*mid
pic('water-normal.jpg',norm(h,8.7,8.7))
rough=np.clip(.22+.045*broad+.027*mid+.025*np.abs(fine)+.04*u,.105,.365)
pic('water-rough.jpg',rough)
# muted deep reflecting water and shallow warmer river edge. sRGB artwork.
edge=u**3.8
deep=np.array([.235,.31,.29]);shallow=np.array([.38,.41,.345]);base=deep+(shallow-deep)*edge[:,:,None]
base*=np.clip(1+.045*broad+.025*mid,.86,1.15)[:,:,None]
pic('water-color.jpg',base)
