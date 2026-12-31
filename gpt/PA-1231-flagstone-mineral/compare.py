from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import numpy as np,json
from scipy.ndimage import gaussian_filter as gf
P=Path(__file__).resolve().parent
files=['01-Original-detail.jpg','02-Variant-detail.jpg','03-Original-context.jpg','04-Variant-context.jpg']
imgs=[Image.open(P/n).convert('RGB') for n in files];assert imgs[0].size==imgs[1].size==(1180,800) and imgs[2].size==imgs[3].size==(1180,780)
L=[np.asarray(i,dtype=np.float64)@[.2126,.7152,.0722] for i in imgs]
def measure(a,b,r):
 x,y,X,Y=r;A=a[y:Y,x:X];B=b[y:Y,x:X]
 def rms(z):return float(np.sqrt(((z-gf(z,1.2))**2).mean()))
 return {'coordinates_xyxy':r,'encoded_mean_original':float(A.mean()),'encoded_mean_variant':float(B.mean()),'relative_mean_percent':float(100*(B.mean()/A.mean()-1)),'small_scale_residual_RMS_original':rms(A),'small_scale_residual_RMS_variant':rms(B),'encoded_mean_abs_difference':float(np.abs(A-B).mean())}
regions={'center_slab':(600,420,850,600),'upper_left_slab':(160,330,390,420),'bottom_left_slab':(130,560,390,700),'rear_slab':(400,175,600,238),'unchanged_pebble_control':(1090,520,1160,690)}
r={'near_fixed_actual_camera':True,'context_fixed_actual_camera':True,'detail_ROIs':{k:measure(*L[:2],v) for k,v in regions.items()},'note':'Encoded image luma statistics; small-scale residual RMS after Gaussian sigma 1.2 is a visible fine-texture proxy, not measured physical roughness nor noise-only. Use actual pairs and unchanged pebble control to judge improvement; no generated retouch.'}
(P/'visual-compare.json').write_text(json.dumps(r,indent=2)+'\n');print(r)
F=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',20);W=600;H=407
out=Image.new('RGB',(2*W+36,2*(H+45)+35),(24,31,39));d=ImageDraw.Draw(out)
for j,(i,t) in enumerate(zip(imgs,['ORIGINAL / FIXED DETAIL','VARIANT / FIXED DETAIL','ORIGINAL / FIXED CONTEXT','VARIANT / FIXED CONTEXT'])):
 x=12+j%2*(W+12);y=12+j//2*(H+45);d.text((x,y),t,font=F,fill=(237,242,248));i=i.copy();i.thumbnail((W,H));out.paste(i,(x,y+28))
d.text((12,2*(H+45)+3),'Actual matched-angle Blender outputs, original and mineral-grain material only.',font=F,fill=(165,179,194));out.save(P/'05-Fixed-material-pairs.jpg',quality=94)
# Enlarge the same unchanged slab region and leave both images unretouched.
r=(130,560,390,700);cw,ch=520,280;im=Image.new('RGB',(2*cw+36,ch+74),(24,31,39));d=ImageDraw.Draw(im)
for j,(i,t) in enumerate(zip(imgs[:2],['ORIGINAL','MINERAL GRAIN VARIANT'])):
 x=12+j*(cw+12);d.text((x,10),t,font=F,fill=(239,242,247));im.paste(i.crop(r).resize((cw,ch),Image.Resampling.BICUBIC),(x,39))
d.text((12,ch+45),'Identical crop enlarged for inspection only; no texture overpainting.',font=F,fill=(164,179,191));im.save(P/'06-Identical-grain-crop.jpg',quality=95)
