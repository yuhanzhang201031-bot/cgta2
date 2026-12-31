from pathlib import Path
from PIL import Image
from scipy.ndimage import gaussian_filter,map_coordinates
import numpy as np,json
# Single unique artistic normal field across the camera's visible shore; not a water dynamics model.
n=1536;rng=np.random.default_rng(372026);Y,X=np.mgrid[:n,:n].astype('f');wx=np.linspace(-130,160,n,dtype='f');wy=np.linspace(200,-130,n,dtype='f');yg,xg=np.meshgrid(wy,wx,indexing='ij')
def unit(a):
 return (a-a.mean())/(a.std()+1e-5)
def gfield(sy,sx):
 v=gaussian_filter(rng.normal(size=(n,n)).astype('f'),(sy,sx),mode='wrap')
 return unit(v)
def low(n0):
 return gfield(n0,n0)
def smooth(a,b,t):
 q=np.clip((t-a)/(b-a),0,1);return q*q*(3-2*q)
# Low-frequency displacement gives wide and narrow ripple groups wandering toward rather than regular interference cells.
warp_x=7.7*low(45)+3.8*low(21);warp_y=5.6*low(58)+2.4*low(17)
coords=[Y+warp_y,X+warp_x]
def warp(v):
 return map_coordinates(v,coords,order=1,mode='wrap')
def rotfield(sy,sx,a):
 v=gfield(sy,sx);ca=np.cos(a);sa=np.sin(a);xx=X-(n-1)/2;yy=Y-(n-1)/2
 return map_coordinates(v,[yy*ca-xx*sa+(n-1)/2,yy*sa+xx*ca+(n-1)/2],order=1,mode='wrap')
mix=smooth(-1.2,1.2,low(50))
wide=warp(rotfield(7.5,28,.18))*(1-mix)+warp(rotfield(5.2,23,-.35))*mix
medium=warp(rotfield(3.4,13,.18))*(1-mix)+warp(rotfield(2.6,11,-.26))*mix
fine=warp(rotfield(1.1,5.0,.30))*(1-mix)+warp(rotfield(1.35,5.8,-.43))*mix
micro=warp(rotfield(.77,2.9,-.05))
# Attenuate detail at far part of artwork and outer field edges; image ends are neutral so large outer ocean plane is unstretched.
distance=np.sqrt((xg-28)**2+(yg+70)**2)
far=1-.91*smooth(42,175,distance);edge=smooth(-130,-108,xg)*(1-smooth(138,160,xg))*smooth(-130,-105,yg)*(1-smooth(172,200,yg))
local=.72+.33*smooth(-1.4,1.5,low(30))
height=(.127*wide+.059*medium+.026*fine+.0072*micro)*far*edge*local
dY,dX=np.gradient(height,330/(n-1),290/(n-1));norm=np.stack([-dX,dY,np.ones_like(height)],axis=-1);norm/=np.linalg.norm(norm,axis=-1)[:,:,None]
# Limit spec hotspots in finer ripple groups while broad wavelets reflect a wider sky patch.
rough=np.clip(.21+.075*(1-far)+.025*medium*far+.019*wide*far,.17,.36)
Image.fromarray(np.uint8(np.clip(norm*.5+.5,0,1)*255)).save('Sea-unique-normal.jpg',quality=95,subsampling=0)
Image.fromarray(np.uint8(np.clip(rough,0,1)*255)).save('Sea-unique-rough.jpg',quality=94)
Path('water-art.json').write_text(json.dumps({'resolution':[n,n],'uv_domain':[-130,160,-130,200],'nonperiodic visible field':True,'near/far artistic attenuation':True,'gradient_RMS':float(np.sqrt(np.mean(dX*dX+dY*dY))),'gradient_95pct':float(np.quantile(np.sqrt(dX*dX+dY*dY),.95)),'source':'original procedural texture, no external asset; decorative static only'},indent=2))
