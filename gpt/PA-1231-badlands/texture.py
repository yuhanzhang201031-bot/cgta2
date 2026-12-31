import numpy as np,pathlib
from PIL import Image
p=pathlib.Path(__file__).resolve().parent/'src';rng=np.random.default_rng(351231)
def n(w,h,k,l=None):
 a=np.asarray(Image.fromarray(rng.integers(0,256,(l or max(2,round(k*h/w)),k),dtype=np.uint8)).resize((w,h),Image.Resampling.BICUBIC),dtype=np.float32)/255-.5;return a
def sample(asset,typ,u,v):
 ar=np.asarray(Image.open(p/(asset+'-'+typ+'.jpg')).convert('RGB'),dtype=np.float32)/255.0
 xx=(np.mod(u,1)*ar.shape[1]).astype('i');yy=(np.mod(1-np.mod(v,1),1)*ar.shape[0]).astype('i')
 return ar[yy,xx]
def save(name,a,thumb=None,q=90):
 im=Image.fromarray(np.clip(255*a,0,255).astype(np.uint8)); 
 if thumb:im.thumbnail(thumb,Image.Resampling.LANCZOS)
 im.save(p/(name+'.jpg'),quality=q,subsampling=0)
# A single UV atlas for the exposed original sandstone stratum mesh.
w,h=1024,1792;U,V=np.meshgrid(np.linspace(0,1,w,dtype=np.float32),np.linspace(1,0,h,dtype=np.float32))
T=np.clip(V+.0035*np.sin(2*np.pi*U*2.5)+.0028*n(w,h,24),0,1)
# Gradual lithological bands alternate weaker weathered sediment and denser ochre rock.
keys=np.array([0,.17,.205,.234,.296,.317,.352,.421,.455,.472,.554,.591,.613,.674,.734,.768,.802,.881,.918,.96,1])
colors=np.array([[.61,.45,.30],[.66,.45,.27],[.78,.56,.35],[.70,.43,.24],[.84,.61,.39],[.63,.35,.19],[.76,.46,.27],[.82,.61,.37],[.66,.37,.21],[.87,.71,.49],[.75,.46,.24],[.83,.59,.33],[.67,.36,.19],[.79,.56,.31],[.85,.66,.42],[.68,.39,.21],[.76,.45,.24],[.86,.62,.37],[.70,.43,.26],[.85,.65,.43]])
palette=np.zeros((*T.shape,3),np.float32)
for i,c in enumerate(colors):
 low,high=keys[i],keys[i+1];left=np.clip((T-low+.0022)/.0044,0,1) if i else np.ones_like(T);right=np.clip((high+.0022-T)/.0044,0,1) if i!=len(colors)-1 else np.ones_like(T)
 weight=left*right;palette+=weight[:,:,None]*c
# weathered surfaces desaturate the bed palette; broad bands remain legible without a painted striped look
common=np.array([.745,.515,.315]);palette=palette*.53+common*.47
palette+=n(w,h,48,16)[:,:,None]*np.array([.076,.063,.041])
base=sample('sandstone_cracks','Diffuse',U*3.8+.13,V*5.7+.24);tone=(base@np.array([.3,.59,.11])-.60)
# Dark vertical drip grooves and many fine geological seams interrupt the large bedding.
vertical=.065*n(w,h,63,9)+.037*np.sin(U*92+2.8*np.sin(V*14))*(.45+.55*np.sin(V*8.4)**2)
micro=.018*np.sin(T*480+2.4*n(w,h,18,50))+.024*np.sin(T*240+.3*np.sin(U*24))
seams=np.zeros_like(V)
for pos in keys[1:-1]:seams+=np.exp(-((T-pos)/.0012)**2)
col=palette*(.94+tone[:,:,None]*1.02+vertical[:,:,None]+micro[:,:,None])-seams[:,:,None]*np.array([.055,.041,.031])
# Rock fragments and scree over lower pediment, from licensed dry ground scan.
scree=sample('dry_ground_rocks','Diffuse',U*4.5+.23,V*2.8+.19);mix=np.clip((.225-T)/.052,0,1)
col=col*(1-mix[:,:,None])+(scree*np.array([1.02,.9,.79])+np.array([.025,.008,.001]))*mix[:,:,None]
nm=sample('sandstone_cracks','nor_gl',U*3.8+.13,V*5.7+.24)*2-1
screeN=sample('dry_ground_rocks','nor_gl',U*4.5+.23,V*2.8+.19)*2-1;nm=nm*(1-mix[:,:,None])+screeN*mix[:,:,None]
grad=np.gradient(seams*.013)[0];nm[:,:,1]+=grad*3;nm/=np.maximum(.0001,np.linalg.norm(nm,axis=-1,keepdims=True))
rough=sample('sandstone_cracks','Rough',U*3.8+.13,V*5.7+.24)[:,:,0]*(1-mix)+sample('dry_ground_rocks','Rough',U*4.5+.23,V*2.8+.19)[:,:,0]*mix
save('strata-color',col,q=91);save('strata-normal',nm*.5+.5,(1024,1536),86);save('strata-rough',rough,(512,896),85)
# Natural dry ground – windblown sandy streaks and stony sheets mixed in world texture.
w,h=1792,2176;X,Y=np.meshgrid(np.linspace(-14,14,w,dtype=np.float32),np.linspace(25,-9,h,dtype=np.float32))
dr=sample('dry_ground_rocks','Diffuse',X*.25+.22,Y*.25+.18);sa=sample('sand_01','Diffuse',X*.67+.08,Y*.67+.32)
wash_center=2.1*np.sin(Y*.37+.4)+.4*np.sin(Y*.91);dist=np.abs(X-wash_center)
bl=np.clip(.64-dist*.19+n(w,h,34)*.48+n(w,h,95)*.18,0,1)
dr_col=dr*.93+np.array([.04,.013,-.007]);sa_col=sa*np.array([1.10,.93,.73])
col=dr_col*(1-bl[:,:,None])+sa_col*bl[:,:,None]
col*=1+n(w,h,14)[:,:,None]*.2+n(w,h,69)[:,:,None]*.06
n0=sample('dry_ground_rocks','nor_gl',X*.25+.22,Y*.25+.18)*2-1;n1=sample('sand_01','nor_gl',X*.67+.08,Y*.67+.32)*2-1
nw=n0*(1-bl[:,:,None])+n1*bl[:,:,None]
nw/=np.maximum(.0001,np.linalg.norm(nw,axis=-1,keepdims=True))
rough=sample('dry_ground_rocks','Rough',X*.25+.22,Y*.25+.18)[:,:,0]*(1-bl)+sample('sand_01','Rough',X*.67+.08,Y*.67+.32)[:,:,0]*bl
save('desert-color',col,q=90);save('desert-normal',nw*.5+.5,(1280,1536),85);save('desert-rough',rough,(640,780),85)
