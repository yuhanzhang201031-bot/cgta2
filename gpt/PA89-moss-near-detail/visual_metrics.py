from pathlib import Path
import json,hashlib
from PIL import Image,ImageDraw
import numpy as np
from scipy.ndimage import gaussian_filter,binary_erosion
r=Path.cwd();o=r/'pack';p=r.parent/'PA83-path-vegetation/pack'
def read(f):return np.asarray(Image.open(f).convert('RGB'),dtype=np.float32)/255
def lum(a):return a@np.array([.2126,.7152,.0722],dtype=np.float32)
def sha(f):return hashlib.sha256(f.read_bytes()).hexdigest()
def val(a):return {'mean':float(a.mean()),'p95':float(np.percentile(a,95)),'max':float(a.max())}
def sharp(a,mask):
 x=lum(a);return float(np.sqrt(np.mean((x-gaussian_filter(x,1.45))[mask]**2)))
def stats(a,b,mask):
 assert mask.sum()>10
 z=np.abs(a-b)
 return {'pixels':int(mask.sum()),'mean_before_srgb':a[mask].mean(axis=0).tolist(),'mean_after_srgb':b[mask].mean(axis=0).tolist(),'abs_srgb_difference':val(z[mask]),'highpass_rms_luma_before_after':[sharp(a,mask),sharp(b,mask)],'lowpass_luma_difference':val(np.abs(gaussian_filter(lum(a)-lum(b),8))[mask])}
A=read(o/'01-original-near.jpg');B=read(o/'02-local-detail-near.jpg');old=read(p/'01-after-near-LOD0.jpg');oldmg=read(p/'02-after-medium-LOD1.jpg');newmg=read(o/'03-original-far-material-medium.jpg')
m=read(o/'visible-near-detail-mask.png')[:,:,0];assert m.shape==A.shape[:2]
wet=np.asarray(Image.open(p/'visible-near-wet-substrate.png').convert('L').resize((1080,720),Image.Resampling.BILINEAR),dtype=np.float32)/255
roi=binary_erosion(m>.87,iterations=4);edge=binary_erosion((m>.15)&(m<.75),iterations=2);wetroi=binary_erosion(wet>.98,iterations=6)
result={'actual_before_after_reopened_original_same_camera':True,'visible_local_layer_strong':stats(A,B,roi),'visible_local_layer_fade':stats(A,B,edge),'protected_original_wet_interior':stats(A,B,wetroi),'actual_reproduction_of_PA83_near':val(np.abs(A-old)),'actual_original_far_material_PA83_medium_match':val(np.abs(oldmg-newmg)),'image_sha256':{f.name:sha(f)for f in o.glob('*.jpg')},'original_images_sha256':{f.name:sha(f)for f in [p/'01-after-near-LOD0.jpg',p/'02-after-medium-LOD1.jpg']},'note':'True scene-rendered before, after and original far medium, same original cameras; visible detail mask true scene emission; area masks eroded to avoid silhouettes. Image differences include stochastic lighting/JPEG. Raster wet mask remains mathematically zero. No runtime/performance claim.'}
(o/'render-difference-metrics.json').write_text(json.dumps(result,indent=2))
# true local 1:1 crop in the same rendered images; no resampling or paint in their content.
crop=(90,240,805,470)
before=Image.open(o/'01-original-near.jpg').convert('RGB');after=Image.open(o/'02-local-detail-near.jpg').convert('RGB')
w,h=crop[2]-crop[0],crop[3]-crop[1]
canvas=Image.new('RGB',(w+32,2*h+100),(25,29,32));draw=ImageDraw.Draw(canvas)
draw.text((16,12),'PA83 · original medium atlas (actual crop, 1:1)',fill='white')
canvas.paste(before.crop(crop),(16,35));draw.text((16,h+50),'PA89 · original 2K-derived local source detail (same crop)',fill='white');canvas.paste(after.crop(crop),(16,h+73));canvas.save(o/'actual-local-crop-comparison.jpg',quality=95)
print(json.dumps(result,indent=2))
