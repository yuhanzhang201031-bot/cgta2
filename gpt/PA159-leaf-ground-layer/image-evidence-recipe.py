"""Actual same-camera original and additive-only renders: foreground color proxies, and crop contact sheet."""
from pathlib import Path
import hashlib,json
from PIL import Image,ImageDraw
import numpy as np
r=Path.cwd();p=r/'pack';sha=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
expected={'01-before-camera-1.jpg':'1c303f0c7abc07b8819f45a6a0f095b74bcc7fe732e8fa8b49f557d9b977c94d','03-before-camera-2.jpg':'542f96b27b39ef307e8555986e36ec239f4db72b512a924b958d7092ac8c29ae'}
assert all(sha(p/k)==h for k,h in expected.items())
data={'renderer':'Blender 4.3.2 CPU Cycles actual pre/post; no post edits or composites for originals','same_camera_lighting_resolution_samples':{'resolution':[960,690],'samples':48,'denoised':False,'camera_and_lights_unchanged':True},'foreground_ROI_pixel_box':[0,490,960,690],'upper_reference_ROI_pixel_box':[0,0,960,380],'color_proxy_definitions':'Green proxy G>1.08R and G>1.10B; tan proxy R>1.035G, G>1.09B, luminance(0-1)>.27; approximate sRGB color pixels, not true foliage/soil area or ecology. Render noise and indirect lighting can cause residual differences.','pairs':{},'image_sha256':{}}
def info(z):
 R,G,B=[z[:,:,k]for k in range(3)];Y=.2126*R+.7152*G+.0722*B
 return {'green_color_pixel_proxy_fraction':float(((G>R*1.08)&(G>B*1.10)).mean()),'tan_color_pixel_proxy_fraction':float(((R>G*1.035)&(G>B*1.09)&(Y>.27)).mean()),'foreground_mean_luminance':float(Y.mean()),'foreground_luminance_std':float(Y.std())}
for i,(a,b) in enumerate([('01-before-camera-1.jpg','02-after-camera-1.jpg'),('03-before-camera-2.jpg','04-after-camera-2.jpg')],1):
 f,g=p/a,p/b;im,jm=[Image.open(n).convert('RGB')for n in [f,g]];assert im.size==jm.size==(960,690)
 x,y=[np.asarray(n,dtype=np.float32)/255 for n in [im,jm]]
 aa=info(x[490:]);bb=info(y[490:])
 data['pairs'][str(i)]={'original':a,'after':b,'original_foreground':aa,'new_foreground':bb,'foregound_mean_abs_RGB_diff':float(abs(x-y)[490:].mean()),'upper_reference_mean_abs_RGB_diff':float(abs(x-y)[:380].mean()),'tan_proxy_fraction_change':bb['tan_color_pixel_proxy_fraction']-aa['tan_color_pixel_proxy_fraction'],'green_proxy_fraction_change':bb['green_color_pixel_proxy_fraction']-aa['green_color_pixel_proxy_fraction']}
 for z in [f,g]:data['image_sha256'][z.name]={'sha256':sha(z),'bytes':z.stat().st_size}
 # Real pixels from existing originals in a clearly labeled lower-view contact sheet; not a replacement camera render.
 panel=Image.new('RGB',(980,452),(238,238,237));draw=ImageDraw.Draw(panel)
 draw.text((10,7),f'Actual Camera {i} foreground / original',fill=(12,12,12));panel.paste(im.crop((0,490,960,690)),(10,23));draw.text((10,231),f'Actual Camera {i} foreground / optional PA159 layer',fill=(12,12,12));panel.paste(jm.crop((0,490,960,690)),(10,247))
 panel.save(p/f'actual-foreground-crop-comparison-camera-{i}.jpg',quality=94)
(p/'actual-matched-render-evidence.json').write_text(json.dumps(data,indent=2))
print(json.dumps(data['pairs'],indent=2))
