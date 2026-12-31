"""Original stylized fired-clay/limestone surface art, not photographs or building engineering data."""
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
from pathlib import Path
import hashlib,json
P=Path(__file__).resolve().parent/'images';P.mkdir(exist_ok=True)
R=Path.cwd();src=R/'PA-51-autumn-slope/work/assets/gravel_ground_01';rng=np.random.default_rng(18809)
sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
assert sha(src/'Diffuse.jpg')=='c3a12b0e3a9399913158dd5cfa1d67ede066970acd1f99e5b89969ac13f89089'
assert sha(src/'nor_gl.jpg')=='3a832b27276d1457031b164147434558bd245469dc27fd1ff6ae075bde0b12b2'
# actual previously licensed source downsampled only for small decorative planter
Image.open(src/'Diffuse.jpg').resize((512,512),Image.Resampling.LANCZOS).save(P/'cc0-gravel-color.jpg',quality=91)
a=np.asarray(Image.open(src/'nor_gl.jpg').resize((512,512),Image.Resampling.LANCZOS),dtype=np.float32)/127.5-1;a/=np.maximum(np.linalg.norm(a,axis=2,keepdims=True),1e-6);Image.fromarray(np.clip((a*.5+.5)*255,0,255).astype('uint8')).save(P/'cc0-gravel-normal.jpg',quality=94,subsampling=0)
# tileable dark red handmade brick pattern with variable individual brick faces and real procedural mortar depth.
n=1024;y,x=np.mgrid[0:n,0:n];rows=14;cols=5
row=(y*rows//n);cy=(y*rows/n)%1.;px=(x*cols/n+(row%2)*.5)%cols;col=np.floor(px).astype(int);cx=px%1.
# narrower mortar joints, slight irregular boundary from coherent fine grain
grain=rng.normal(0,1,(n,n));m=gaussian_filter(grain,1.15,mode='wrap');m/=m.std();macro=gaussian_filter(grain,5.5,mode='wrap');macro/=macro.std();b=gaussian_filter(grain,22,mode='wrap');b/=b.std()
edge=np.minimum(np.minimum(cx,1-cx)*n/cols,np.minimum(cy,1-cy)*n/rows)
edge+=.75*m
skin=np.clip((edge-2.1)/2.7,0,1);skin=skin*skin*(3-2*skin)
palette=rng.normal(0,8,(rows,cols,3));vari=palette[row,col]
br=np.array([100.,58.,43.])+vari+np.stack([5*m+3*macro+2*b,3*m+2*macro+b,3*m+2*macro+b],2)
# mortar toned grey-brown, no white chess grid
mo=np.stack([91+2.5*m+2*macro,82+2.5*m+2*macro,68+2.5*m+2*macro],2)
ar=skin[:,:,None]*br+(1-skin[:,:,None])*mo
Image.fromarray(np.clip(ar,0,255).astype('uint8')).save(P/'brick-art-color.jpg',quality=92,subsampling=0)
height=.22+.53*skin+(m*.035+macro*.022)*skin+.012*m
dx=(np.roll(height,-1,1)-np.roll(height,1,1))*.66;dy=(np.roll(height,-1,0)-np.roll(height,1,0))*.66
normal=np.stack([-dx,dy,np.ones_like(dx)],2);normal/=np.linalg.norm(normal,axis=2,keepdims=True)
Image.fromarray(np.clip((normal*.5+.5)*255,0,255).astype('uint8')).save(P/'brick-art-normal.png',optimize=True)
# separate new subtly textured pale limestone trim art
n=512;q=rng.normal(0,1,(n,n));h=gaussian_filter(q,.68,mode='wrap');h/=h.std();w=gaussian_filter(q,4.0,mode='wrap');w/=w.std();b=gaussian_filter(q,19,mode='wrap');b/=b.std()
po=gaussian_filter((rng.random((n,n))>.997).astype(float),.7,mode='wrap');po/=po.max()
al=np.stack([190+3*h+3*w+2*b-11*po,185+3*h+2.6*w+2*b-10*po,170+3*h+2.4*w+2*b-9*po],2)
Image.fromarray(np.clip(al,0,255).astype('uint8')).save(P/'stone-art-color.jpg',quality=92)
Z=.45+.12*h+.06*w+.02*b-.10*po;dx=(np.roll(Z,-1,1)-np.roll(Z,1,1))*.20;dy=(np.roll(Z,-1,0)-np.roll(Z,1,0))*.20
normal=np.stack([-dx,dy,np.ones_like(dx)],2);normal/=np.linalg.norm(normal,axis=2,keepdims=True);Image.fromarray(np.clip((normal*.5+.5)*255,0,255).astype('uint8')).save(P/'stone-art-normal.png',optimize=True)
