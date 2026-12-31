from pathlib import Path
from PIL import Image
from scipy.ndimage import gaussian_filter,map_coordinates
import hashlib,json,numpy as np
o=Path(__file__).resolve().parent.parent;root=o.parent
src=root/'PA-79-sea-polish/work/Sea-polished-normal.jpg';srcR=root/'PA-79-sea-polish/work/Sea-polished-rough.jpg'
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(src)=='0fc7aca6d4ea20a5d68999c8e6a8cda7a3f3c7f9ac671af6626c0f3377c8dde2'
assert sha(srcR)=='3f3739375a74ea3517854477721438b74cd1300be8d5fd394b6544c3d776dedb'
oldRGB=np.asarray(Image.open(src).convert('RGB'));oldR=np.asarray(Image.open(srcR).convert('L'))
n=oldRGB.shape[0];assert oldRGB.shape==(1536,1536,3) and oldR.shape==(1536,1536)
old=oldRGB.astype(np.float32)*(2./255.)-1.;r0=oldR.astype(np.float32)/255
Y,X=np.mgrid[:n,:n].astype(np.float32);rng=np.random.default_rng(160)
def field(sy,sx):
 a=gaussian_filter(rng.normal(size=(n,n)).astype(np.float32),(sy,sx),mode='reflect')
 return (a-a.mean())/(a.std()+1e-8)
def smooth(a,b,x):
 t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def rotfield(sy,sx,ang):
 a=field(sy,sx);t=np.cos(ang);s=np.sin(ang);xx=X-(n-1)/2;yy=Y-(n-1)/2
 return map_coordinates(a,[yy*t-xx*s+(n-1)/2,yy*s+xx*t+(n-1)/2],order=1,mode='reflect')
def normal_xy(h):
 dy,dx=np.gradient(h);return np.stack([-dx,dy],axis=-1)
# Static art texture, no simulated wave, water flow, physical time, real sea or geographic data.
# Affect the near-facing part of PA151/157's fixed one-off UV mapping only. The prior far art remains byte-exact.
mask=smooth(1005,1320,Y)*smooth(95,290,X)*(1-smooth(1240,1450,X))
warp=[Y+4.7*field(18,32)+2.2*field(8,15),X+6.2*field(31,16)+2.5*field(13,10)]
p=smooth(-.75,.88,field(24,33)+.24*field(8,21))
q=smooth(-1.1,1.0,field(45,61))
a=map_coordinates(rotfield(1.7,4.5,-.49),warp,order=1,mode='reflect')
b=map_coordinates(rotfield(2.0,5.6,.71),warp,order=1,mode='reflect')
c=map_coordinates(rotfield(2.9,7.7,.20),warp,order=1,mode='reflect')
d=map_coordinates(rotfield(1.0,2.3,-.82),warp,order=1,mode='reflect')
h=(a*(1-p)+p*b)*(.75+.25*q)+.41*c*(.5+.5*q)+.20*d
new=normal_xy(h)
sl=new.std((0,1));new/=np.maximum(sl,1e-6)
# Restore some old photo-like art detail but reduce dominant long-direction marks; no physical parameters.
oldxy=old[:,:,:2]
old_detail=np.stack([oldxy[:,:,k]-gaussian_filter(oldxy[:,:,k],(6.0,11.5)) for k in range(2)],axis=-1)
target=.39*oldxy+.34*old_detail+.068*new
# Vary reflection detail broadly, not periodic tile repeat. Tunable art shaping only.
local=.64+.48*smooth(-1.0,.9,field(32,27))
target*=local[:,:,None]
target=np.clip(target,-.29,.29)
xy=oldxy*(1-mask[:,:,None])+target*mask[:,:,None]
z=np.sqrt(np.maximum(.001,1-(xy**2).sum(2)))
norm=np.uint8(np.clip(np.concatenate([xy,z[:,:,None]],2)*.5+.5,0,1)*255+.5)
norm[mask==0]=oldRGB[mask==0]
rpaint=np.clip(r0+.026+.032*smooth(-.65,1.15,field(13,38))+.010*(.5*c+.5*b),.2,.48)
rough=np.uint8(np.clip((r0*(1-mask)+rpaint*mask)*255,0,255)+.5);rough[mask==0]=oldR[mask==0]
nd=o/'Forewater-crossed-art-normal.png';rd=o/'Forewater-varied-art-roughness.png'
Image.fromarray(norm,'RGB').save(nd,optimize=True);Image.fromarray(rough,'L').save(rd,optimize=True)
roi=mask>.7
assert np.array_equal(norm[mask==0],oldRGB[mask==0]) and np.array_equal(rough[mask==0],oldR[mask==0])
def ac(g,lag):
 x=g-g.mean();return float(np.mean(x[:,lag:]*x[:,:-lag])/(np.mean(x*x)+1e-8))
proof={'scope':'Original static artistic texture derivative, not physical waves/sea or environment simulation; prior one-off PA79 source art reused, no material from external source.','source_normal_sha256':sha(src),'source_rough_sha256':sha(srcR),'new_normal_sha256':sha(nd),'new_rough_sha256':sha(rd),'resolution':[1536,1536],'old_pixels_outside_art_mask_exact':True,'old_rough_pixels_outside_mask_exact':True,'nonzero_art_mask_fraction':float((mask>1e-6).mean()),'near_old_xy_RMS':list(map(float,np.sqrt(np.mean(oldxy[roi]**2,axis=0)))),'near_new_xy_RMS':list(map(float,np.sqrt(np.mean(xy[roi]**2,axis=0)))),'near_old_rough_mean':float(r0[roi].mean()),'near_new_rough_mean':float((rough[roi]/255).mean()),'art_tex_long_x_corr_y_channel':{str(k):{'old':ac(oldxy[1250:1480,370:1160,1],k),'new':ac(xy[1250:1480,370:1160,1],k)} for k in [8,16,24,32,48,64,96]},'source_color_Tint_unchanged':'Actual sea base-color attribute unchanged; only normal/roughness images are blended in near UV mask.'}
(o/'texture-proof.json').write_text(json.dumps(proof,ensure_ascii=False,indent=2));print(proof)
