from pathlib import Path
import numpy as np,hashlib,json
from PIL import Image
from scipy.ndimage import gaussian_filter as gf
P=Path(__file__).resolve().parent;S=P/'sources';D=P/'derived';D.mkdir(exist_ok=True)
al=np.asarray(Image.open(S/'diffuse.jpg').convert('RGB'),dtype=np.float32)/255
ro=np.asarray(Image.open(S/'roughness.jpg').convert('L'),dtype=np.float32)/255
ht=np.asarray(Image.open(S/'displacement.png'),dtype=np.float32)/65535
normal=np.asarray(Image.open(S/'normal-gl.jpg').convert('RGB'),dtype=np.float32)/255
N=al.shape[0];rng=np.random.default_rng(11702)
mois=gf(rng.normal(size=(N,N)),32,mode='wrap');mois=(mois-mois.mean())/(mois.std()+1e-6)
# Artistic dampness modulation is periodic. Slight stronger darkening at low recesses with smoother exposed stones.
wet=np.clip(.64+.09*mois+.18*(.5-ht),.42,.90)
lin=np.where(al<=.04045,al/12.92,((al+.055)/1.055)**2.4)
Y=lin@[.2126,.7152,.0722]
damp=lin*(1-.31*wet[:,:,None])
gray=damp@[.2126,.7152,.0722]
damp=damp*.91+gray[:,:,None]*.09
damp*=np.array([.985,1.005,1.045])
srgb=np.where(damp<=.0031308,damp*12.92,1.055*np.maximum(damp,0)**(1/2.4)-.055)
# Damp stone tops receive gentle, irregular reduction; dirt joints stay rough enough not to appear varnished.
stone=np.clip((ht-.20)/.40,0,1)
wetrough=np.clip(ro-(.31+.24*stone)*wet, .29,.76)
Image.fromarray(np.round(np.clip(srgb,0,1)*255).astype('uint8')).save(D/'damp-diffuse.jpg',quality=96,subsampling=0)
Image.fromarray(np.round(wetrough*255).astype('uint8')).save(D/'damp-roughness.png')
def check(a):
 if a.ndim==2:a=a[:,:,None]
 dx=float(np.abs(np.diff(a,axis=1)).mean());dy=float(np.abs(np.diff(a,axis=0)).mean());sx=float(np.abs(a[:,0]-a[:,-1]).mean());sy=float(np.abs(a[0]-a[-1]).mean())
 return {'x_boundary_mean_step':sx,'x_interpixel_mean_step':dx,'boundary_to_neighbor_x':sx/max(dx,1e-10),'y_boundary_mean_step':sy,'y_interpixel_mean_step':dy,'boundary_to_neighbor_y':sy/max(dy,1e-10)}
r={'original_albedo':check(al),'original_normal':check(normal),'original_height':check(ht),'original_rough':check(ro),'derived_damp_albedo_prejpeg':check(srgb),'derived_damp_rough':check(wetrough),'linear_color_darkening_is_artistic_not_measurement':True,'source_dry_rough_percentiles':np.percentile(ro,[0,5,25,50,75,95,100]).tolist(),'damp_rough_percentiles':np.percentile(wetrough,[0,5,25,50,75,95,100]).tolist(),'sources_sha256':{p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in [S/'diffuse.jpg',S/'normal-gl.jpg',S/'roughness.jpg',S/'displacement.png']},'derivative_sha256':{p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in D.iterdir()}}
(P/'material-derivation.json').write_text(json.dumps(r,indent=2)+'\n');print(r)
