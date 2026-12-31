from pathlib import Path
import hashlib,json
from PIL import Image
from scipy.ndimage import gaussian_filter
import numpy as np
o=Path(__file__).resolve().parent.parent
W,H=1260,760
yy,xx=np.mgrid[:H,:W].astype(np.float32)
rng=np.random.default_rng(157)
def field(sy,sx):
 a=gaussian_filter(rng.normal(size=(H,W)).astype(np.float32),(sy,sx),mode='reflect');return (a-a.mean())/(a.std()+1e-8)
def smooth(a,b,x):
 t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
# Authored 2D tonal wash, not a weather/visibility model. Fixed art camera coordinates, no measurements.
f1=field(42,95);f2=field(16,40);f3=field(30,175);f4=field(5,33);f5=field(8,89)
# Broad down-hanging dark visual cloud with soft irregular edges; old light gray photographic sky remains visible through it.
lip=245+24*f3+10*f2
upper=(1-smooth(lip-60,lip+100,yy))
cloud=np.clip(.44+.24*f1+.10*f2,0,1)
darkA=.34*upper*(.32+.68*smooth(.08,.92,cloud))
darkA+=.075*np.exp(-((yy-(235+13*f3))/84)**2)*smooth(-.35,.85,.6*f1+.4*f2)
darkA=np.clip(darkA,0,.36)
# Broad nonuniform low pale veil, strongest near the old distant rock and horizon, feathered before the foreground.
center=412+7.5*f3+4.5*f5
band=np.exp(-((yy-center)/44)**2)
wide=np.exp(-((yy-(373+13*f3+5*f2))/78)**2)
wisps=smooth(-.75,1.35,.55*f3+.30*f5+.15*f4)
fogA=band*(.11+.18*wisps)+.065*wide*(.6+.4*smooth(-.7,1.15,f1))
# Reduce coverage of highest island rim and avoid a rigid single horizontal band.
fogA*=1-smooth(480,545,yy)
fogA=np.clip(fogA,0,.35)
dark=np.stack([.245+.035*smooth(-1.4,1.2,f1),.292+.036*smooth(-1.4,1.2,f1),.340+.038*smooth(-1.4,1.2,f1)],2)
fog=np.stack([.855+.028*wisps,.885+.030*wisps,.895+.030*wisps],2)
a=fogA+darkA*(1-fogA)
rgb=(fog*fogA[:,:,None]+dark*darkA[:,:,None]*(1-fogA[:,:,None]))/np.maximum(a[:,:,None],1e-6)
rgba=np.concatenate([np.clip(rgb,0,1),a[:,:,None]],2)
dst=o/'authored-low-mist-wash.png';Image.fromarray(np.uint8(np.clip(rgba,0,1)*255+.5),'RGBA').save(dst,optimize=True)
report={'origin':'Entirely original static visual RGBA overlay generated in artistic screen pixels, no third party / no measurements, not atmosphere or real visibility simulation','size':[W,H],'seed':157,'sha256':hashlib.sha256(dst.read_bytes()).hexdigest(),'alpha_range':[float(a.min()),float(a.max())],'foreground_y550plus_alpha_max':float(a[550:].max()),'low_veil_region_mean_alpha':float(a[360:455].mean())}
(o/'overlay-proof.json').write_text(json.dumps(report,ensure_ascii=False,indent=2));print(report)
