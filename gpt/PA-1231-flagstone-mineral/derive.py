from pathlib import Path
from PIL import Image
import numpy as np,hashlib,json
from scipy.ndimage import gaussian_filter as gf
P=Path(__file__).resolve().parent;R=P.parent;S=R/'PA-1231-stone-creek/sources';D=P/'derived';D.mkdir(exist_ok=True)
src_c=S/'seaside_rock_diff_1k.jpg';src_n=S/'seaside_rock_nor_gl_1k.jpg'
h=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
manifest={x.split('\t')[0]:x.split('\t') for x in (S/'selected-MANIFEST.tsv').read_text().splitlines()}
assert h(src_c)==manifest['seaside_rock/1k/seaside_rock_diff_1k.jpg'][2] and h(src_n)==manifest['seaside_rock/1k/seaside_rock_nor_gl_1k.jpg'][2]
# Reuse the already verified mineral-grain scan, but not its dark broad rock color/large rough shape.
im=np.asarray(Image.open(src_c).convert('RGB'),dtype=np.float64)/255
rgb=np.where(im<=.04045,im/12.92,((im+.055)/1.055)**2.4);Y=rgb@[.2126,.7152,.0722];L=np.log(np.maximum(Y,1e-5))
high=gf(L,1.05,mode='wrap')-gf(L,17.,mode='wrap');mid=gf(L,2.5,mode='wrap')-gf(L,36.,mode='wrap')
f=.77*high+.23*mid;f=(f-np.median(f))/(np.quantile(np.abs(f-np.median(f)),.86)+1e-8)
# Grayscale mask remapped in Blender into mild 0.77..1.19 linear multiplier. No direct dark original face transfer.
fac=np.clip(.54+.205*f,.08,.96)
im=Image.fromarray(np.round(fac*255).astype('uint8')).resize((768,768),Image.Resampling.LANCZOS);im.save(D/'scan-mineral-grain-factor.png')
# Real existing normal scan: take attenuated small slopes after removing broad underlying rock tilt.
n=np.asarray(Image.open(src_n).convert('RGB'),dtype=np.float64)/127.5-1
n/=np.maximum(np.linalg.norm(n,axis=-1,keepdims=True),1e-8)
s=n[:,:,:2]/np.maximum(n[:,:,2:],.32);micro=s-gf(s,[12,12,0],mode='wrap')
micro=np.stack([gf(micro[:,:,i],.65,mode='wrap') for i in range(2)],axis=-1)
# 0.30 retains subtle mineral pitting rather than making the slabs visibly pebbled or rocky.
micro=np.clip(micro,-1.15,1.15)*.30
v=np.concatenate([micro,np.ones((micro.shape[0],micro.shape[1],1))],axis=-1);v/=np.linalg.norm(v,axis=-1,keepdims=True)
v=np.asarray(Image.fromarray(np.round((v*.5+.5)*255).astype('uint8')).resize((768,768),Image.Resampling.LANCZOS),dtype=np.float64)/127.5-1
v/=np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-8);Image.fromarray(np.round((v*.5+.5)*255).astype('uint8')).save(D/'scan-mineral-micro-normal.png')
# Document source and derivative distributions, not physical measurements.
r={'selected_scan':'Seaside Rock / Dimitrios Savva / Poly Haven CC0','source_bytes_and_hashes':{str(z.relative_to(R)):{'sha256':h(z),'bytes':z.stat().st_size} for z in [src_c,src_n,S/'selected-MANIFEST.tsv',S/'LICENSE-polyhaven-mirror.txt']},'fixed_github_commit':'76baa16421e3102fbd8a4c0009d9a569205a81f9','derivatives':{str(z.relative_to(P)):{'sha256':h(z),'bytes':z.stat().st_size,'resolution':list(Image.open(z).size)} for z in D.iterdir()},'factor_mean_std_pre_raster':[float(fac.mean()),float(fac.std())],'factor_percentiles':np.percentile(fac,[0,5,25,50,75,95,100]).tolist(),'attenuated_normal_xy_mean_abs':float(np.abs(v[:,:,:2]).mean()),'note':'Fine mineral color and tangent normal attenuation only. Roughness adjustment derives artistically from grain mask; not a scanned roughness or a new scan.'}
(P/'derivation.json').write_text(json.dumps(r,indent=2)+'\n');print(r)
