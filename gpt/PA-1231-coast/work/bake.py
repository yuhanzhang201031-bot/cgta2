from PIL import Image
import numpy as np
from pathlib import Path
import json
np.random.seed(812)
H,W=1200,1180;y,d=np.meshgrid(np.linspace(27,-27,H,dtype='f'),np.linspace(0,33,W,dtype='f'),indexing='ij')
def noise(n,m):
 a=(np.random.rand(m,n)*255).astype('uint8')
 return np.asarray(Image.fromarray(a).resize((W,H),Image.Resampling.BICUBIC),dtype='f')/127.5-1
n=noise(14,24); f=noise(38,62); c=noise(110,185); p=noise(300,490); fine=noise(600,890)
def smooth(lo,hi,x):
 k=np.clip((x-lo)/(hi-lo),0,1);return k*k*(3-2*k)
q=d+.31*np.sin(y*.71)+.27*np.sin(y*.29+2)+.40*n+.14*f+.08*c
def cells(a,b):
 ix=np.floor(a);iy=np.floor(b); m1=np.full_like(a,8.0);m2=m1.copy()
 for i in (-1,0,1):
  for j in (-1,0,1):
   x=ix+i;yy=iy+j
   r=(np.sin(x*33.7+yy*91.13)*15477.23)%1;t=(np.sin(x*78.83+yy*38.71)*22782.79)%1
   ds=(x+.1+.8*r-a)**2+(yy+.1+.8*t-b)**2
   m2=np.minimum(m2,np.maximum(m1,ds));m1=np.minimum(m1,ds)
 return np.sqrt(m2)-np.sqrt(m1)
cv=cells(d*1.6+f*.41+c*.16,y*1.8+n*.51+c*.15)
lace=1-smooth(.025,.20,cv); aerated=.37+.63*lace
foam=np.clip(np.exp(-np.maximum(d-.12,0)*2.25)*(1+.4*c+.3*p),0,1)
for i,(center,width,power) in enumerate([(1.2,.59,1),(3.75,.90,.96),(7.3,1.05,.84),(12.7,.99,.48),(21.0,1.18,.26)]):
 phase=q-center-(.15+.11*i)*np.sin(.16*y+i*.9)-.24*np.sin(.41*y-i*1.2)-.12*np.sin(.92*y+i)
 shift=np.where(phase>0,width*.27,width)
 crest=np.exp(-((phase/shift)**2))
 breaker=(.53+.53*smooth(-.3,.35,n+.6*f+.35*np.sin(.38*y+i*2.738)))*(1-i*.075)
 foam+=power*breaker*crest*np.clip(aerated+.26*c+.24*p+.12*fine,0,1)
 foam+=.2*np.exp(-((phase+width*.85)/(width*.73))**2)*lace*smooth(-.45,.65,c+.7*f)
foam=np.clip(foam,0,1)
deep=smooth(0,17,d+1.3*n);wet=np.exp(-d/1.65)
base=np.stack([(.28-.195*deep)+wet*.18,(.59-.295*deep)+wet*.015,(.56-.195*deep)-wet*.07],axis=-1)
base+=((.030*n+.016*f+.009*c+.008*p)*(1-.6*deep))[:,:,None]
white=np.stack([.89+.035*c,.945+.025*c,.93+.018*c],axis=-1);base=base*(1-foam[:,:,None])+white*foam[:,:,None]
def write(name,arr):Image.fromarray((np.clip(arr,0,1)*255).astype('uint8')).save(name,quality=93)
alpha=np.clip((d+.055*c+.025*p)/.75,0,1);alpha=alpha*alpha*(3-2*alpha);alpha=.012+.988*alpha
rgba=np.concatenate([base,alpha[:,:,None]],axis=2);Image.fromarray((np.clip(rgba,0,1)*255).astype('uint8')).save('surf_color.png')
# tangent-space normals for finescale ripples; U toward sea, V along shore
z=(.019*np.sin(d*5.8+y*.54+n*1.9+.9*f)+.012*np.sin(d*8.7-y*1.55+n*2.4)+.006*np.sin(d*15+y*2.2+1.7*c))*(.23+.72*smooth(0,4,d))
z+=.012*p+.002*fine
ny,nx=np.gradient(z,54/(H-1),33/(W-1)); vec=np.stack([-nx,ny,np.ones_like(z)],axis=2);vec/=np.linalg.norm(vec,axis=2)[:,:,None]
write('surf_normal.jpg',vec*.5+.5);write('surf_rough.jpg',np.clip(.195+.40*foam+.025*f,.15,.72))
# trim packed upstream maps to preserve 20MB zip ceiling
for n in list(Path('.').glob('*_normal.jpg'))+list(Path('.').glob('*_albedo.jpg'))+list(Path('upstream/textures').glob('*.jpg')):
 if n.name.startswith('surf'):continue
 im=Image.open(n).convert('RGB');im.thumbnail((768,768));out=n.with_name(n.stem+'_768.jpg');im.save(out,quality=88)
