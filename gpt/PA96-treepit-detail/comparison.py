from pathlib import Path
from PIL import Image,ImageDraw
import numpy as np,hashlib,json
from scipy.ndimage import gaussian_filter
r=Path.cwd();p=r/'pack';files=[p/'01-original-treepit.jpg',p/'02-after-treepit.jpg']
ims=[Image.open(f).convert('RGB')for f in files];assert ims[0].size==ims[1].size==(1000,700)
W,H=ims[0].size;canvas=Image.new('RGB',(W*2+44,H+64),(27,31,34));draw=ImageDraw.Draw(canvas)
for i,im in enumerate(ims):
 x=14+i*(W+16);draw.text((x,10),['Original PA47 v2 tree pit — actual render','PA96 local leaf bed and sparse plants — actual render'][i],fill='white');canvas.paste(im,(x,33))
canvas.save(p/'actual-before-after.jpg',quality=93)
A,B=[np.asarray(im,dtype=np.float32)/255 for im in ims]
def stat(a):return {'mean':float(np.mean(a)),'p95':float(np.percentile(a,95))}
def lum(a):return a@np.array([.2126,.7152,.0722],dtype=np.float32)
def details(a):q=lum(a);return float(np.sqrt(np.mean((q-gaussian_filter(q,2.4))**2)))
regions={'local_bare_original_soil_front_center_crop':[330,555,665,620],'upper_background_civic_pavement_crop':[670,145,805,205]}
out={}
for k,(x0,y0,x1,y1)in regions.items():
 a=A[y0:y1,x0:x1];b=B[y0:y1,x0:x1];out[k]={'bounds_px':[x0,y0,x1,y1],'mean_srgb_before_after':[a.mean(axis=(0,1)).tolist(),b.mean(axis=(0,1)).tolist()],'mean_abs_color_change':stat(np.abs(a-b)),'highpass_luminance_RMS_before_after':[details(a),details(b)]}
out['full_image_source_sha256']={f.name:hashlib.sha256(f.read_bytes()).hexdigest()for f in files};out['note']='Crop selection is visual inspection of known original image, not a semantic segmentation test. Render differences include actual new indirect shadows and stochastic noise; no FPS or physics interpretation. Contact sheet only original images, not a fabricated rendering.'
(p/'matched-render-comparison.json').write_text(json.dumps(out,indent=2));print(json.dumps(out,indent=2))
