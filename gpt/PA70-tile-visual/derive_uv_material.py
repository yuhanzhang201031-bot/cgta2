import hashlib,json,math
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates
root=Path.cwd();prior=root.parent/'PA64-earth-materials';out=root/'textures';out.mkdir(exist_ok=True)
names=['mud_cracked_dry_03','mossy_rock'];seen={}
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def load_asset(n):
 s=prior/'src'/n;m=json.loads((s/'sources.json').read_text());seen[n]=m
 for k in ('color','normal','arm'):
  p=s/m['files'][k]['file'];assert sha(p)==m['files'][k]['sha256']
  assert Image.open(p).size==(2048,2048)
 return s
def srgb_lin(x):return np.where(x<=.04045,x/12.92,((x+.055)/1.055)**2.4)
def lin_srgb(x):return np.where(x<=.0031308,12.92*x,1.055*np.maximum(x,0)**(1/2.4)-.055)
def normalized(a):return a/np.maximum(np.linalg.norm(a,axis=2,keepdims=True),.00001)
def resized(im,kind,n=1024):
 a=np.asarray(Image.open(im).convert('RGB'),dtype=np.float32)/255
 if kind=='color':a=srgb_lin(a)
 if kind=='normal':a=a*2-1
 resized=np.stack([np.asarray(Image.fromarray(a[:,:,i],mode='F').resize((n,n),Image.Resampling.LANCZOS),dtype=np.float32)for i in range(3)],axis=-1)
 if kind=='normal':resized=normalized(resized)*.5+.5
 if kind=='color':resized=lin_srgb(resized)
 return np.clip(resized,0,1)
def save(a,p):Image.fromarray(np.uint8(np.rint(np.clip(a,0,1)*255))).save(p,quality=91,subsampling=0)
sources={}
for n in names:
 s=load_asset(n);label='dry' if n.startswith('mud') else 'moss';sources[label]={}
 for kind in ['color','normal','arm']:
  a=resized(s/(kind+'.jpg'),kind);p=out/f'{label}-{kind}-1024.jpg';save(a,p)
  sources[label][kind]=np.asarray(Image.open(p),dtype=np.float32)/255
# Continuous 2x2 atlas (one metre-scale tile per original source dimensions).
# Use source proxy pixels and continuous wrapped sampling with pixel centers.
N=2048;u=(np.arange(N,dtype=np.float32)+.5)/N;V,U=np.meshgrid(1-u,u,indexing='ij')
x=U*2;y=V*2
# Fade alternate phase off at all outer border strips, exactly 0 at border.
d=np.minimum(np.minimum(U,1-U),np.minimum(V,1-V));fade=np.clip((d-.045)/.17,0,1);fade=fade*fade*(3-2*fade)
# Smooth spatial masks, no stochastic noise. B rotated 31°, subtle natural phase variation.
p1=.50+.34*np.sin(2.3*np.pi*U+.85*np.cos(2.1*np.pi*V))+.18*np.sin(2.7*np.pi*V-.4*np.sin(3*np.pi*U))
w=np.clip(p1,.10,.90)*fade
theta=math.radians(31);co=math.cos(theta);si=math.sin(theta)
u2=co*x-si*y+.27;v2=si*x+co*y+.61
def sample(a,u,v):
 h,w=a.shape[:2]
 # Source texel centres and toroidal wrapping; texture V up -> image row down.
 coords=[((1-v)%1)*h-.5,(u%1)*w-.5]
 return np.stack([map_coordinates(a[:,:,i],coords,order=1,mode='grid-wrap',prefilter=False)for i in range(3)],axis=-1)
for kind,a in sources['moss'].items():
 a=srgb_lin(a) if kind=='color' else a*2-1 if kind=='normal' else a
 A=sample(a,x,y);B=sample(a,u2,v2)
 if kind=='normal':
  bx=B[:,:,0].copy();by=B[:,:,1].copy()
  B[:,:,0]=co*bx+si*by;B[:,:,1]=-si*bx+co*by
 C=A*(1-w[...,None])+B*w[...,None]
 if kind=='normal':C=normalized(C)*.5+.5
 if kind=='color':C=lin_srgb(C)
 save(C,out/f'moss-blend-{kind}-2048.jpg')
# Quantities from actual edited raster outputs, not runtime FPS.
def edge_stats(a):
 def v(q):return {'mean_abs_rgb':float(np.mean(np.abs(q))),'p95_abs_rgb':float(np.percentile(np.abs(q),95))}
 return {'opposite_x':v(a[:,0]-a[:,-1]),'opposite_y':v(a[0]-a[-1]),'ordinary_neighbor_x':v(np.diff(a,axis=1)),'ordinary_neighbor_y':v(np.diff(a,axis=0))}
def corr(a,b):
 a=a.ravel().astype(np.float64);b=b.ravel().astype(np.float64)
 return float(np.corrcoef(a,b)[0,1])
def period_stats(a):
 l=a@np.array([.2126,.7152,.0722]);n=l.shape[0]//2
 return {'one_tile_shift_x_luminance_corr':corr(l[:,:n],l[:,n:]),'one_tile_shift_y_luminance_corr':corr(l[:n,:],l[n:,:]),'x_central_seam':float(np.mean(np.abs(a[:,n]-a[:,n-1]))),'y_central_seam':float(np.mean(np.abs(a[n]-a[n-1]))),'x_neighbor_mean':float(np.mean(np.abs(np.diff(a,axis=1)))),'y_neighbor_mean':float(np.mean(np.abs(np.diff(a,axis=0))))}
a=sources['dry']['color'];periodic=np.tile(a,(2,2,1));rot=periodic.copy()
# Rotate NE visual tile 90 degrees (CCW in 2D raster); its inverse orientation in render may differ.
rot[:1024,1024:]=np.rot90(a,k=1)
m=sources['moss']['color'];base=np.tile(m,(2,2,1));blend=np.asarray(Image.open(out/'moss-blend-color-2048.jpg'),dtype=np.float32)/255
metrics={'dry_source_proxy_edges':edge_stats(a),'dry_continuous':period_stats(periodic),'dry_rotated_NE_strict_test':period_stats(rot),'moss_source_proxy_edges':edge_stats(m),'moss_periodic':period_stats(base),'moss_blended':period_stats(blend),'moss_blended_outer_edge':edge_stats(blend),'note':'Measurements are relative 0-1 sRGB pixel values; seam is adjacent pixel difference and period correlation, not seam visibility objective test or geometric pass.'}
(root/'pack'/'raster-seam-metrics.json').write_text(json.dumps(metrics,indent=2))
manifest={'source_archives':'PA64 three verified materials, selected dry cracked and mossy rock only, no new third-party asset','original_sources':[seen[n]for n in names],'derivatives':{p.name:{'bytes':p.stat().st_size,'sha256':sha(p),'dimensions':Image.open(p).size}for p in out.glob('*.jpg')},'math':'1k downsample sRGB linearized then re-encoded, normal vector normalized, ARM linear. Moss atlas 2x2 2048, smooth phase mixing in linear color, second UV rotated 31 degrees with inverse tangent normal rotation; fade to base tile at outer border. No added visual noise/hand painted texture.'}
(root/'pack'/'sources-and-derivatives.json').write_text(json.dumps(manifest,indent=2))
print(json.dumps(metrics,indent=2))
