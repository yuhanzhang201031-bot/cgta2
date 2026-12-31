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
# Variable-scale, stretched filaments, entirely new mask applied to the previous tide shape.
cv=cells(d*1.2+f*.84+c*.5,y*1.6+n*.75+c*.35)
cv2=cells(d*3.6+c*.78+p*.28,y*2.8+f*.73+p*.29)
lac1=1-smooth(.035,.135,cv);lac2=1-smooth(.015,.115,cv2)
lace=np.clip(lac1*(.24+.76*smooth(-.50,.54,n+c+f*.30))+lac2*.46*smooth(-.35,.75,c+f*.45),0,1)
aerated=smooth(.20,.85,n*.55+f*.7+c*.65+p*.40)
foam=(np.exp(-np.maximum(d-.12,0)*1.75)*(0.66+.42*c+.32*p+.17*fine))*(.74+.26*smooth(-.35,.70,1.4*n+f))
for i,(center,width,power) in enumerate([(1.2,.59,1),(3.75,.90,.88),(7.3,1.05,.68),(12.7,.99,.38),(21.,1.18,.14)]):
 phase=q-center-(.15+.11*i)*np.sin(.16*y+i*.9)-.24*np.sin(.41*y-i*1.2)-.12*np.sin(.92*y+i)
 phase+=.36*f+.14*p+.13*c
 scale=.58+.64*smooth(-.45,.56,c*.72+f*.7+n*.3)
 front=np.exp(-((phase/(width*.36*scale))**2))
 patches=smooth(-.63+i*.10,.34+i*.09,.75*n+.6*f+.24*c+.49*np.sin(.38*y+i*2.738))
 core=power*patches*front*np.clip(.32+.66*aerated+.42*lace+.12*p+.14*fine,0,1)
 wash=(phase<0)*np.exp(-((phase+.51*width)/(width*1.25))**2)
 tail=power*.60*wash*(.26*aerated+lace*.69)*(.20+.80*patches)
 foam+=core+tail
foam=np.clip(foam,0,1)
deep=smooth(0,17,d+1.3*n);wet=np.exp(-d/1.65)
base=np.stack([(.30-.218*deep)+wet*.18,(.51-.327*deep)+wet*.015,(.47-.250*deep)-wet*.07],axis=-1)
base+=((.030*n+.016*f+.009*c+.008*p)*(1-.6*deep))[:,:,None]
water_nofoam=base.copy()
white=np.stack([.79+.055*c,.84+.045*c,.815+.037*c],axis=-1);base=base*(1-foam[:,:,None])+white*foam[:,:,None]
def write(name,arr):Image.fromarray((np.clip(arr,0,1)*255).astype('uint8')).save(name,quality=93)
write('water_palette.jpg',water_nofoam)
alpha=np.clip((d+.055*c+.025*p)/.75,0,1);alpha=alpha*alpha*(3-2*alpha);alpha=.012+.988*alpha
rgba=np.concatenate([base,alpha[:,:,None]],axis=2);Image.fromarray((np.clip(rgba,0,1)*255).astype('uint8')).save('surf_color.png')
# tangent-space normals for finescale ripples; U toward sea, V along shore
z=(.019*np.sin(d*5.8+y*.54+n*1.9+.9*f)+.012*np.sin(d*8.7-y*1.55+n*2.4)+.006*np.sin(d*15+y*2.2+1.7*c))*(.23+.72*smooth(0,4,d))
z+=.012*p+.002*fine
ny,nx=np.gradient(z,54/(H-1),33/(W-1)); vec=np.stack([-nx,ny,np.ones_like(z)],axis=2);vec/=np.linalg.norm(vec,axis=2)[:,:,None]
write('surf_normal.jpg',vec*.5+.5);write('surf_rough.jpg',np.clip(.135+.59*foam+.025*f,.09,.74));write('foam_mask.jpg',foam)
# trim packed upstream maps to preserve 20MB zip ceiling
for n in list(Path('.').glob('*_normal.jpg'))+list(Path('.').glob('*_albedo.jpg'))+list(Path('upstream/textures').glob('*.jpg')):
 if n.name.startswith('surf'):continue
 im=Image.open(n).convert('RGB');im.thumbnail((768,768));out=n.with_name(n.stem+'_768.jpg');im.save(out,quality=88)
