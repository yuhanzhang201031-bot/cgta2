from PIL import Image
import numpy as np
rng=np.random.default_rng(37);n=768;a,b=np.meshgrid(np.linspace(0,2*np.pi,n,endpoint=False),np.linspace(0,2*np.pi,n,endpoint=False))
z=(np.sin(a*10+b*2+np.sin(b*3+a)*.9)*.035+np.sin(a*14-b*3+np.sin(a*2+b*4)*.7)*.023+np.sin(a*23+b*8)*.010+np.sin(a*41-b*11+np.sin(b*3))* .004)
gx=(np.roll(z,-1,1)-np.roll(z,1,1))*70;gy=(np.roll(z,-1,0)-np.roll(z,1,0))*70
vec=np.stack([-gx,gy,np.ones_like(z)],axis=-1);vec/=np.linalg.norm(vec,axis=2)[:,:,None]
Image.fromarray(np.uint8((.5+.5*vec)*255)).save('ripples-strong.jpg',quality=93)
