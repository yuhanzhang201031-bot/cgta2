from pathlib import Path
import numpy as np,json,hashlib
from PIL import Image
from scipy.ndimage import gaussian_filter
o=Path(__file__).resolve().parent.parent;sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
p=json.loads((o/'layer-diagnosis.json').read_text());b=np.asarray(Image.open(o/'before-actual.png').convert('RGB'),dtype=np.float32);h,w=b.shape[:2];Y,X=np.mgrid[:h,:w];l=b@np.array([.2126,.7152,.0722],dtype=np.float32)
def mask(n):return np.asarray(Image.open(o/'work'/(n+'-0001.png')).convert('L'),dtype=np.float32)/255.
rock=mask('rock-mask');water=mask('water-mask')
def smooth(a,b,x):
 t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
coords=np.asarray(p['guide_display_xy']);guide=np.interp(np.arange(w),coords[:,0],coords[:,1]);D=Y-guide[None,:]
# Screen-space artist's band on this one immutable composition. Not a shoreline model or physical water evaluation.
spatial=(smooth(250,290,X)*(1-smooth(940,1000,X)) * smooth(-22,-9,D)*(1-smooth(9,17,D)))
rng=np.random.default_rng(170);var=gaussian_filter(rng.normal(size=(h,w)).astype(np.float32),(3.,12.));var=var/max(1e-8,var.std());var=np.clip(.76+.14*var,.43,1.0)
dark=1-smooth(14,36,l);masks={}
for name,obj,strength in [('rock-shadow-softening',rock,.8),('water-shadow-softening',water,.49)]:
    v=np.clip(gaussian_filter(spatial*dark*obj*var*strength,1.1),0,1)
    v[np.abs(D)>24]=0;v[(X<245)|(X>1005)]=0
    Q=np.round(v*255).astype(np.uint8)
    dst=o/(name+'.png');Image.fromarray(Q).save(dst,optimize=True)
    masks[name]={'sha':sha(dst),'bounds_xyxy':list(Image.fromarray(Q).getbbox()),'nonzero_pixels':int(np.count_nonzero(Q)),'max':int(Q.max())}
(o/'mask-proof.json').write_text(json.dumps({'scope':'Original artistic screen-space masks for that fixed scene; no physical or navigation meaning','masks':masks,'original_image_sha':sha(o/'before-actual.png')},indent=2))
print(masks)
