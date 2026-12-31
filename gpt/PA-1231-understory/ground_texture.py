import pathlib,numpy as np
from PIL import Image
P=pathlib.Path(__file__).resolve().parent/'src'/'ground';W,H=1536,1792;rng=np.random.default_rng(491226)
X,Y=np.meshgrid(np.linspace(-5.6,5.6,W,dtype='f'),np.linspace(7.3,-5.1,H,dtype='f'))
def noise(n,m=None):
 return np.asarray(Image.fromarray(rng.integers(0,256,(m or round(n*H/W),n),dtype=np.uint8)).resize((W,H),Image.Resampling.BICUBIC),dtype=np.float32)/255-.5
def sample(k,u,v):
 a=np.asarray(Image.open(P/(k+'.jpg')).convert('RGB'),dtype=np.float32)/255;xx=((u%1)*a.shape[1]).astype('i');yy=((1-(v%1))%1*a.shape[0]).astype('i');return a[yy,xx]
# Mix one prior verified forest-floor composite with the author original scan at decorrelated scales.
ax=X*.25+.49;ay=Y*.357+.46;u=(.89*X+.39*Y)*.72;v=(-.39*X+.89*Y)*.72
n0=noise(18);n1=noise(46);n2=noise(180)
patch=np.clip(.45+n0*.84+n1*.32,0,1)
dry=sample('Diffuse',u,v);moss=sample('ground-color',ax,ay)
# Local humid litter hollows, no repeated circles: low noise warps the patch's edge.
wet=np.zeros((H,W),dtype='f')
for x,y,rx,ry in [(-.3,-1.1,1.25,.62),(1.25,.45,.75,.55),(-2.2,2.2,.95,.95),(2.65,2.9,1.8,.65)]:
 D=((X-x+n0*.62)/rx)**2+((Y-y+n1*.25)/ry)**2;wet=np.maximum(wet,np.exp(-D))
wet=np.clip((wet+n1*.15)*1.1,0,1)
m=(dry*.93+np.array([.006,-.012,-.022]))*patch[:,:,None]+moss*(1-patch[:,:,None])
# Darker saturated humus and moist moss, retain texture identity and heterogeneous patches.
green=moss*np.array([.83,.99,.70])
m=m*(1-wet[:,:,None]*.31)+green*(wet[:,:,None]*.31)
m*=.69-wet[:,:,None]*.13; m*=1+n0[:,:,None]*.19+n2[:,:,None]*.07

N0=sample('nor_gl',u,v)*2-1;N1=sample('ground-normal',ax,ay)*2-1;N=N0*patch[:,:,None]+N1*(1-patch[:,:,None]);N/=np.maximum(.0001,np.linalg.norm(N,axis=-1,keepdims=True))
R0=sample('Rough',u,v)[:,:,0];R1=sample('ground-rough',ax,ay)[:,:,0];R=(R0*patch+R1*(1-patch))*(1-.45*wet)
def save(k,a,thumb,q):
 i=Image.fromarray(np.uint8(np.clip(a*255,0,255)));i.thumbnail(thumb,Image.Resampling.LANCZOS);i.save(P/(k+'.jpg'),quality=q,subsampling=0)
save('understory-color',m,(1536,1792),90);save('understory-normal',N*.5+.5,(1024,1280),88);save('understory-rough',R,(640,760),86)
