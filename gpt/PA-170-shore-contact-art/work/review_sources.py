from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
from scipy.ndimage import gaussian_filter
import numpy as np, json, hashlib, zipfile
o=Path(__file__).resolve().parent.parent;root=o.parent;sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
p=json.loads((o/'diagnosis-proof.json').read_text());assert sha(o/'before-actual.png')==p['true_before_render_sha']
for f,h in p['diagnostic_passes_sha'].items():assert sha(o/'work'/f)==h
A=np.asarray(Image.open(o/'before-actual.png').convert('RGB'),dtype=np.float32);h,w=A.shape[:2];Y,X=np.mgrid[:h,:w];l=A@np.array([.2126,.7152,.0722],dtype=np.float32)
def rx(name):return np.asarray(Image.open(o/'work'/f'{name}-0001.png').convert('RGB'),dtype=np.float32)
rock=rx('rock-mask')[:,:,0]/255.;water=rx('water-mask')[:,:,0]/255.;land=rx('land-mask')[:,:,0]/255.
assert len(np.unique(np.round(rock)))==2 and len(np.unique(np.round(water)))==2
# Hand-labelled frame crop of the dark contact line, not a reconstruction of geography.
guide_x=np.array([250,285,330,400,470,545,610,685,760,830,895,955,1010])
guide_y=np.array([500,521,531,536,541,550,555,557,558,557,558,549,529])
guide=np.interp(np.arange(w),guide_x,guide_y);D=Y-guide[None,:]
area=(X>=285)&(X<955)&(D>=-8)&(D<=13)
dark=area&(l<24.)&(rock+water>.5)
dry=(X>690)&(X<880)&(Y>=389)&(Y<450)&(rock>.8)
openwater=(X>300)&(X<850)&(Y>=606)&(Y<680)&(water>.8)
passes={k:rx(k) for k in ['albedo','diffuse-direct','diffuse-indirect','glossy-direct','glossy-indirect']}
def stats(mask):
 z={'pixels':int(np.sum(mask))}
 if not z['pixels']:return z
 z['combined_display_luma_mean']=float(l[mask].mean())
 z['pass_display_rgb_means']={k:[round(float(a),5) for a in val[mask].mean(axis=0)] for k,val in passes.items()}
 return z
r={'scope':'Hand-selected pixels on a single static natural art image. Pass values are display RGB, never physical lighting or terrain data.','dark_band_all':stats(dark),'dark_band_rock':stats(dark&(rock>.8)),'dark_band_water':stats(dark&(water>.8)),'dark_band_other':stats(dark & (rock<=.8)&(water<=.8)),'unchanged_upper_rock':stats(dry),'open_water':stats(openwater),'guide_display_xy':list(zip(guide_x.tolist(),guide_y.tolist())),'threshold_display_luma':24}
assert r['dark_band_all']['pixels']>100 and r['dark_band_water']['pixels']>50 and r['dark_band_rock']['pixels']>50
(o/'layer-diagnosis.json').write_text(json.dumps(r,indent=2))
print(json.dumps(r,indent=2))
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',18)
# Contact band overlays show mask attribution, not injected game data.
cro=(245,465,990,590);x0,y0,x1,y1=cro
photo=Image.fromarray(A.astype('uint8')).crop(cro);size=photo.size
overview=Image.new('RGB',(size[0],size[1]*4+4*30),(232,229,222));d=ImageDraw.Draw(overview)
images=[('Original render — contact strip',photo)]
seg=np.zeros((h,w,3),dtype=np.uint8);seg[:,:,0]=(rock*185).astype('uint8');seg[:,:,1]=(water*160+rock*40).clip(0,255).astype('uint8');seg[:,:,2]=(water*220).astype('uint8')
ov=(A*.5+seg.astype(np.float32)*.5).clip(0,255).astype('uint8')
images.append(('Object ID: rock reddish / decorative water blue',Image.fromarray(ov).crop(cro)))
images.append(('Original diffuse-color pass',Image.fromarray(passes['albedo'].astype('uint8')).crop(cro)))
images.append(('Original indirect diffuse pass',Image.fromarray(passes['diffuse-indirect'].astype('uint8')).crop(cro)))
for i,(title,im) in enumerate(images):
 y=i*(size[1]+30);d.text((6,y+2),title,fill='#262422',font=font);overview.paste(im,(0,y+30))
overview.save(o/'diagnostic-strip.jpg',quality=94)
