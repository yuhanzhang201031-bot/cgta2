import numpy as np
from PIL import Image
n=768;y,x=np.meshgrid(np.linspace(0,2*np.pi,n,endpoint=False),np.linspace(0,2*np.pi,n,endpoint=False),indexing='ij')
rng=np.random.default_rng(3707);height=np.zeros((n,n))
warp1=.51*np.sin(3*x+2*y)+.27*np.sin(7*y-3*x)+.18*np.sin(11*x+2*y);warp2=.49*np.sin(4*y+x)+.26*np.sin(6*x-5*y)
for i in range(40):
 a=int(rng.integers(3,35));b=int(rng.integers(-20,21));phase=rng.uniform(0,2*np.pi);amp=rng.uniform(.2,1)/((a*a+b*b)**.6)
 height+=amp*np.sin(a*x+b*y+warp1*(.5+a/12)+warp2*(.35+abs(b)/10)+phase)
dx=(np.roll(height,-1,1)-np.roll(height,1,1))*10;dy=(np.roll(height,-1,0)-np.roll(height,1,0))*10
v=np.stack([-dx,dy,np.ones_like(dx)],axis=-1);v/=np.linalg.norm(v,axis=2)[:,:,None]
Image.fromarray(np.uint8((.5+.5*v)*255)).save('ripples-interference.jpg',quality=94)
