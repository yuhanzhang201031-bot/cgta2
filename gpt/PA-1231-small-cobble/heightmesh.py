from pathlib import Path
import numpy as np,json
from PIL import Image
from scipy.ndimage import gaussian_filter as gf
P=Path(__file__).resolve().parent
h=np.asarray(Image.open(P/'sources/displacement.png'),dtype=np.float64)/65535
h=gf(h,1.0,mode='wrap');W=h.shape[1];H=h.shape[0];N=64;L=1.8;A=.019;med=float(np.median(h))
def samp(u,v):
 x=u*W-.5;y=(1-v)*H-.5;x0=np.floor(x).astype(int);y0=np.floor(y).astype(int);a=x-x0;b=y-y0
 return (1-a)*(1-b)*h[y0%H,x0%W]+a*(1-b)*h[y0%H,(x0+1)%W]+(1-a)*b*h[(y0+1)%H,x0%W]+a*b*h[(y0+1)%H,(x0+1)%W]
uu,vv=np.meshgrid(np.linspace(0,1,N+1),np.linspace(0,1,N+1));zz=(samp(uu,vv)-med)*A
# Custom shading normals derived at tile-grid scale rather than repeated high-frequency detail.
e=1/N;dx=(samp(uu+e,vv)-samp(uu-e,vv))*A/(2*e*L);dy=(samp(uu,vv+e)-samp(uu,vv-e))*A/(2*e*L)
norm=np.stack([-dx,-dy,np.ones_like(dx)],axis=-1);norm/=np.linalg.norm(norm,axis=-1,keepdims=True)
d={'N':N,'tile_size':L,'height_amplitude_art_only':A,'z':zz.tolist(),'normals':norm.tolist(),'edge_height_delta_max':float(max(np.abs(zz[:,0]-zz[:,-1]).max(),np.abs(zz[0]-zz[-1]).max())),'edge_normal_delta_max':float(max(np.abs(norm[:,0]-norm[:,-1]).max(),np.abs(norm[0]-norm[-1]).max())),'z_bounds':[float(zz.min()),float(zz.max())],'source_height_is_original_16_bit':True}
assert d['edge_height_delta_max']<1e-12 and d['edge_normal_delta_max']<1e-12
(P/'heightmesh.json').write_text(json.dumps(d,separators=(',',':')));print({k:v for k,v in d.items() if k!='z' and k!='normals'})
