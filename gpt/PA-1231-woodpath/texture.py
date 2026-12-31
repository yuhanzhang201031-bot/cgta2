from pathlib import Path
from PIL import Image
import numpy as np
p=Path(__file__).resolve().parent/'src';W,H=2048,2730
X,Y=np.meshgrid(np.linspace(-10,10,W,dtype='f'),np.linspace(18,-8,H,dtype='f'))
rng=np.random.default_rng(261231)
def n(nx,ny=None):
 return np.asarray(Image.fromarray(rng.integers(0,256,(ny or round(nx*H/W),nx),dtype=np.uint8)).resize((W,H),Image.Resampling.BICUBIC),dtype=np.float32)/255-.5
def scan(name,freqx,freqy,offx=0,offy=0):
 a=np.asarray(Image.open(p/(name+'.jpg')).convert('RGB'),dtype=np.float32)/255
 xx=((X*freqx+offx)%1*a.shape[1]).astype('i');yy=((1-(Y*freqy+offy)%1)%1*a.shape[0]).astype('i');return a[yy,xx]
center=.86*np.sin((Y+3)*.43)+.30*np.sin(Y*.89)
width=1.10+.14*np.sin(.87*Y)+.11*np.cos(Y*.43+.6)
ed=np.abs(X-center)-width+n(69)*.35+n(170)*.18
path=np.clip(-ed/.43+.4,0,1);path=path*path*(3-2*path)
blend=np.clip(.35+n(38)*.63+n(151)*.16,0,1)[:,:,None]
C=scan('ground-color',.25,.357,.5,.5)*(1-blend)+scan('Diffuse',.83,.83,.114,.278)*.72*blend
# compact fine brown-grit trail with a broad, worn, slightly desaturated centre
D=scan('Diffuse',1.1,1.1,.73,.24);L=D@np.array([.3,.6,.10]);M=n(100)*.14+n(377)*.1+n(1250)*.1;centerFade=np.clip(np.abs(X-center)/1.25,0,1)
packed=(np.array([.42,.343,.254])[None,None,:]+(M+(L-.50)*.48+.045*(1-centerFade)+n(37)*.08)[:,:,None]*np.array([1.04,.91,.75]))
C=C*(1-path[:,:,None])+packed*path[:,:,None]
N=scan('ground-normal',.25,.357,.5,.5)*2-1;original=scan('nor_gl',1.1,1.1,.73,.24)*2-1;N=N*(1-path[:,:,None])+original*path[:,:,None]
N=N/np.maximum(.00001,np.linalg.norm(N,axis=-1,keepdims=True));R=scan('ground-rough',.25,.357,.5,.5)[:,:,0]*(1-path)+(.84+.1*M)*path
def save(name,a,size,q):
 im=Image.fromarray(np.clip(a*255,0,255).astype(np.uint8));im.thumbnail(size,Image.Resampling.LANCZOS);im.save(p/(name+'.jpg'),quality=q,subsampling=0)
save('walkpath-color',C,(2048,2730),90);save('walkpath-normal',N*.5+.5,(1536,2048),84);save('walkpath-rough',R,(768,1024),87)
