"""Local source-resolution appearance layer. No changes to source assets or geometry."""
from pathlib import Path
import json, hashlib, os
import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates,gaussian_filter
r=Path.cwd();p=r.parent;out=r/'work';out.mkdir(exist_ok=True)
src=p/'PA64-earth-materials/src/mossy_rock';base=p/'PA77-creekside-path/textures';meta=json.loads((src/'sources.json').read_text());dep=json.loads((p/'PA77-creekside-path/delivery/sources-and-dependencies.json').read_text())
def sha(f):return hashlib.sha256(f.read_bytes()).hexdigest()
def record(f):return {'bytes':f.stat().st_size,'sha256':sha(f)}
def sample(a,u,v,wrap=True):
 h,w=a.shape[:2];co=[((1-v)%1 if wrap else np.clip(1-v,0,1))*h-.5,(u%1 if wrap else np.clip(u,0,1))*w-.5]
 return np.stack([map_coordinates(a[:,:,i],co,order=1,mode='grid-wrap' if wrap else 'nearest',prefilter=False)for i in range(a.shape[2])],axis=-1)
def tolin(a):return np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4)
def tosrgb(a):return np.where(a<=.0031308,a*12.92,1.055*np.maximum(a,0)**(1/2.4)-.055)
def unit(a):return a/np.maximum(np.linalg.norm(a,axis=-1,keepdims=True),.0001)
def read(f,k):
 a=np.asarray(Image.open(f).convert('RGB'),dtype=np.float32)/255
 return tolin(a)if k=='color' else a*2-1 if k=='normal' else a
def smooth(a):
 a=np.clip(a,0,1);return a*a*(3-2*a)
# Local crop follows the original near camera footprint only, with broad edge fade.
xmin,xmax,ymin,ymax=-1.72,.12,-.95,.98;W,H=1536,1600
X,Y=np.meshgrid(xmin+(np.arange(W,dtype=np.float32)+.5)*(xmax-xmin)/W,ymax-(np.arange(H,dtype=np.float32)+.5)*(ymax-ymin)/H)
U,V=X/6+.43,Y/6+.61
u,v=U*2,V*2
d=np.minimum(np.minimum(U,1-U),np.minimum(V,1-V));fade=smooth((d-.045)/.17)
w=np.clip(.50+.34*np.sin(2.3*np.pi*U+.85*np.cos(2.1*np.pi*V))+.18*np.sin(2.7*np.pi*V-.4*np.sin(3*np.pi*U)),.10,.90)*fade
c,s=np.cos(np.deg2rad(31)),np.sin(np.deg2rad(31));u2,v2=c*u-s*v+.27,s*u+c*v+.61
U0=(X+1.8)/3.6;V0=(Y+1.5)/3.
wet=np.asarray(Image.open(base/'transition-mask.png').convert('L'),dtype=np.float32)/255
wet=sample(wet[:,:,None],U0,V0,False)[:,:,0]
# Protect exactly the full wet material and its seam, including the original partial blend area.
edge=np.minimum(np.minimum(X-xmin,xmax-X),np.minimum(Y-ymin,ymax-Y))
outer=smooth((edge-.015)/.23)
mask=outer*smooth((.055-wet)/.055)
mask[wet>=.055]=0
mask_u8=np.uint8(np.rint(mask*255));mask=mask_u8.astype(np.float32)/255
Image.fromarray(mask_u8).save(out/'PA89-local-mask.png')
metrics={}
def stat(a):return {'mean':float(a.mean()),'p95':float(np.percentile(a,95)),'max':float(a.max())}
for k in ['color','normal','arm']:
 f=src/(k+'.jpg');assert sha(f)==meta['files'][k]['sha256'] and Image.open(f).size==(2048,2048)
 bf=base/f'creek-edge-{k}.jpg';assert sha(bf)==dep['composite'][bf.name]['sha256']
 a=read(f,k);A=sample(a,u,v);B=sample(a,u2,v2)
 if k=='normal':
  bx=B[:,:,0].copy();by=B[:,:,1].copy();B[:,:,0]=c*bx+s*by;B[:,:,1]=-s*bx+c*by
 hi=A*(1-w[...,None])+B*w[...,None]
 if k=='normal':hi=unit(hi)
 lo=sample(read(bf,k),U0,V0,False)
 # Use exact Phase A/B blend from prior PA70, at original 2K source density, without old 1K proxy/6m atlas resampling.
 enc=tosrgb(hi)if k=='color' else hi*.5+.5 if k=='normal' else hi
 path=out/f'PA89-local-{k}.jpg';Image.fromarray(np.uint8(np.rint(np.clip(enc,0,1)*255))).save(path,quality=93,subsampling=0)
 hi=read(path,k)
 mix=lo*(1-mask[...,None])+hi*mask[...,None]
 if k=='normal':mix=unit(mix)
 if k=='color':
  l=tosrgb(lo);m=tosrgb(mix);diff=m-l
  lum=lambda q:q@np.array([.2126,.7152,.0722],dtype=np.float32)
  roi=mask>.98;fade_roi=(mask>.01)&(mask<.98)
  # Compare true variation of the sampled original texture vs the previous atlas under identical positions.
  def sharp(l):
   a=lum(l);g=a-gaussian_filter(a,1.55);return float(np.sqrt(np.mean(g[roi]**2)))
  def grad(a):
   l=lum(a);return np.hypot(np.gradient(l,axis=0),np.gradient(l,axis=1))
  origgrad=grad(l);newgrad=grad(m)
  metrics['color']={'strong_layer_pixels':int(roi.sum()),'old_and_new_local_mean_srgb':[l[roi].mean(axis=0).tolist(),m[roi].mean(axis=0).tolist()],'old_and_new_highpass_rms_srgb_luma':[sharp(l),sharp(m)],'active_roi_abs_rgb_diff':stat(np.abs(diff[roi])),'fade_band_abs_rgb_diff':stat(np.abs(diff[fade_roi])),'fade_band_gradient_old_and_new':[stat(origgrad[fade_roi]),stat(newgrad[fade_roi])],'zero_weight_rgb_diff_max':float(np.abs(diff[mask==0]).max()),'protected_wet_rgb_diff_max':float(np.abs(diff[wet>=.055]).max()),'old_and_new_lowpass_abs_rgb_difference':stat(np.abs(gaussian_filter(m,(10,10,0))-gaussian_filter(l,(10,10,0)))[roi])}
  # same-raster before/after diagnostics (not a rendered scene)
  for label,z in [('old',l),('layered',m)]:
   im=Image.fromarray(np.uint8(np.rint(np.clip(z,0,1)*255)));im.thumbnail((900,900));im.save(out/f'{label}-raster-check.jpg',quality=90)
 elif k=='normal':
  q=np.degrees(np.arccos(np.clip((unit(lo)*unit(mix)).sum(axis=-1),-1,1)))
  metrics[k]={'active_angle_diff_degrees':stat(q[mask>.98]),'zero_mask_vector_delta_max':float(np.abs(mix[mask==0]-unit(lo[mask==0])).max())}
 else:
  metrics[k]={'active_abs_channel_diff':stat(np.abs(mix[mask>.98]-lo[mask>.98])),'zero_mask_channel_delta_max':float(np.abs(mix[mask==0]-lo[mask==0]).max())}
manifest={'scope':'local static moss detail layer only; preserve original scene UV, stones, vegetation, wet mud and medium/far base','source':meta,'base_and_prior':{str(f.relative_to(p)):record(f)for f in [p/'PA83-path-vegetation/PA83-CreeksideSparseVegetation.zip',p/'PA83-path-vegetation/pack/CreeksidePathEdge-PA83-editable.blend',p/'PA77-creekside-path/PA77-CreeksidePathEdge.zip',p/'PA70-tile-visual/PA70-TileVisual-UV-Study.zip',p/'PA64-earth-materials/archives/PA64-03-mossy_rock-A-source-textures.zip',base/'transition-mask.png',*[base/f'creek-edge-{k}.jpg'for k in ['color','normal','arm']]]},'crop_xyz_m':[xmin,xmax,ymin,ymax],'actual_dimensions_px':[W,H],'local_effective_source_resolution_px_per_m':2048/3,'old_atlas_underlying_source_resolution_px_per_m':1024/3,'mask':{'protected_wet_threshold':.055,'outer_fade_m':.23,'nonzero_fraction_crop':float((mask>0).mean()),'full_fraction_crop':float((mask>.98).mean()),'wet_max_weight':float(mask[wet>=.055].max()),'crop_boundary_max_weight':float(max(mask[0].max(),mask[-1].max(),mask[:,0].max(),mask[:,-1].max()))},'outputs':{f.name:record(f)for f in out.glob('PA89-local-*')},'metrics':metrics}
(r/'pack'/'source-and-raster-validation.json').write_text(json.dumps(manifest,indent=2))
print(json.dumps(metrics,indent=2))
