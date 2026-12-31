from pathlib import Path
from PIL import Image
import numpy as np, json, hashlib
from scipy.ndimage import gaussian_filter,map_coordinates
w=Path(__file__).resolve().parent;root=w.parent.parent;source=root/'PA-37-v2-water'/'work'
normalpath=source/'Sea-unique-normal.jpg';roughpath=source/'Sea-unique-rough.jpg'
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
old=np.asarray(Image.open(normalpath).convert('RGB'),dtype='float32')*(2/255)-1
r0=np.asarray(Image.open(roughpath).convert('L'),dtype='float32')/255
n=old.shape[0];assert n==1536
Y,X=np.mgrid[:n,:n].astype('f');wx=np.linspace(-130,160,n,dtype='f');wy=np.linspace(200,-130,n,dtype='f');yg,xg=np.meshgrid(wy,wx,indexing='ij')
rng=np.random.default_rng(792037)
def field(sy,sx):
 a=gaussian_filter(rng.normal(size=(n,n)).astype('float32'),(sy,sx),mode='reflect');return(a-a.mean())/(a.std()+1e-8)
def smooth(a,b,x):
 q=np.clip((x-a)/(b-a),0,1);return q*q*(3-2*q)
def rotfield(sy,sx,a):
 v=field(sy,sx);co=np.cos(a);sn=np.sin(a);xx=X-(n-1)/2;yy=Y-(n-1)/2
 return map_coordinates(v,[yy*co-xx*sn+(n-1)/2,yy*sn+xx*co+(n-1)/2],order=1,mode='reflect')
# Static fine irregular reflection marks only. No wave, current, depth or physical water calculation.
warp=[Y+4.8*field(31,48)+1.6*field(13,19),X+7.4*field(47,24)+2.2*field(19,13)]
patch=smooth(-1.1,1.2,field(32,43))
a=map_coordinates(rotfield(2.3,8.1,-.38),warp,order=1,mode='reflect')
b=map_coordinates(rotfield(1.6,5.1,.58),warp,order=1,mode='reflect')
c=map_coordinates(rotfield(.91,3.1,-.74),warp,order=1,mode='reflect')
d=map_coordinates(rotfield(4.2,12.2,.36),warp,order=1,mode='reflect')
art=.054*(a*(1-patch)+b*patch)+.013*c+.038*d
distance=np.sqrt((xg-28)**2+(yg+70)**2)
fade=(1-.91*smooth(28,150,distance))*smooth(-130,-107,xg)*(1-smooth(136,160,xg))*smooth(-130,-106,yg)*(1-smooth(174,200,yg))
# Derive from the original one-off art normals, temper broad parallel contrast, add varied orientation tiny marks selectively.
dy,dx=np.gradient(art,330/(n-1),290/(n-1))
newxy=old[:,:,:2]*.73+np.stack([-dx,dy],-1)*fade[:,:,None]*.74
newxy=np.clip(newxy,-.34,.34)
nz=np.sqrt(np.maximum(.001,1-(newxy**2).sum(axis=-1)))
normal=np.concatenate((newxy,nz[:,:,None]),axis=-1)
# Broader graduated roughness patches soften the glossy streaks without making near water look flat.
local=smooth(-1.4,1.5,field(19,68))
rough=np.clip(.055+r0*.83+.045*local*fade+.024*d*fade+.014*a*fade,.205,.405)
Image.fromarray(np.uint8(np.clip(normal*.5+.5,0,1)*255)).save(w/'Sea-polished-normal.jpg',quality=94,subsampling=0)
Image.fromarray(np.uint8(np.clip(rough,0,1)*255)).save(w/'Sea-polished-rough.jpg',quality=94)
def autocorr(x,lag):
 x=x-x.mean();den=np.mean(x*x)+1e-9;return float(np.mean(x[:,lag:]*x[:,:-lag])/den)
report={'source_normal_sha':sha(normalpath),'source_rough_sha':sha(roughpath),'normal_sha':sha(w/'Sea-polished-normal.jpg'),'rough_sha':sha(w/'Sea-polished-rough.jpg'),'resolution':[n,n],'source':'Original PA37-v2 art normals and roughness, original nonperiodic sculpted texture marks; no external asset','old_normal_xy_RMS':float(np.sqrt(np.mean(old[:,:,:2]**2))),'new_normal_xy_RMS':float(np.sqrt(np.mean(newxy**2))),'new_near_region_roughness_range':list(map(float,np.quantile(rough[fade>.65],[.05,.5,.95]))),'horizontal_art_texture_correlation_near_crop':{str(i):{'old':autocorr(old[480:1000,450:1050,0],i),'new':autocorr(newxy[480:1000,450:1050,0],i)} for i in [4,8,16,32,64,96,128]},'art_only':'No real hydrodynamics or physical sea model; static texture design'}
(w.parent/'water-texture-proof.json').write_text(json.dumps(report,indent=2))
print(json.dumps(report,indent=2))
