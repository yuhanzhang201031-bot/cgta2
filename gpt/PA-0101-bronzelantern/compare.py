"""Static same-camera image comparisons from actual independently reimported GLB renders."""
from pathlib import Path
import hashlib,json
import numpy as np
from PIL import Image,ImageFilter,ImageDraw,ImageFont
P=Path(__file__).resolve().parent
def sha(f):
 with f.open('rb')as q:return hashlib.file_digest(q,'sha256').hexdigest()
def rgb(f):
 return np.asarray(Image.open(P/f).convert('RGB'),dtype=np.float64)
def lum(x):return .2126*x[...,0]+.7152*x[...,1]+.0722*x[...,2]
data=[]
for k in (1,2):
 def alpha(lod):
  a=P/f'L{lod}-{k}-outline.png'
  if a.exists():return Image.open(a).getchannel('A')
  return Image.open(P/f'L{lod}-{k}-outline-alpha.png').convert('L')
 a=alpha(0);b=alpha(1)
 am=np.asarray(a)>127;bm=np.asarray(b)>127;inter=(am&bm).sum();union=(am|bm).sum()
 iou=float(inter/union)
 common=Image.fromarray(((am&bm)*255).astype('uint8'),'L').resize((1080,1440),Image.Resampling.NEAREST).filter(ImageFilter.MinFilter(7));mask=np.asarray(common)>127
 per={}
 for phase in ('day','evening'):
  a0=rgb(f'L0-{k}-{phase}.jpg');a1=rgb(f'L1-{k}-{phase}.jpg')
  y0=lum(a0)[mask];y1=lum(a1)[mask];avg0=float(y0.mean());avg1=float(y1.mean())
  per[phase]={'mean_luma_near':avg0,'mean_luma_far':avg1,'mean_luma_change_pct':100*(avg1/avg0-1),'mean_absolute_luma_difference':float(np.abs(y0-y1).mean()),'shared_mask_pixels':int(mask.sum())}
 data.append({'camera':k,'outline_iou_pct_540x720':100*iou,'near_silhouette_pixels':int(am.sum()),'far_silhouette_pixels':int(bm.sum()),'joint_silhouette_pixels':int(inter),'union_silhouette_pixels':int(union),'day_evening_same_camera_luma':per})
 # Build collage with generous margins. This is a direct montage, not independent rendering.
 font='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf';F=ImageFont.truetype(font,25);B=ImageFont.truetype(font,31)
 img=Image.new('RGB',(1512,2080),(24,29,32));d=ImageDraw.Draw(img)
 d.text((30,18),f'Bronze Lantern Forum | camera {k} / actual independent GLB Cycles renders',font=B,fill=(232,236,239))
 for yidx,phase in enumerate(('day','evening')):
  for lod in (0,1):
   p=P/f'L{lod}-{k}-{phase}.jpg';im=Image.open(p).convert('RGB');im.thumbnail((716,956),Image.Resampling.LANCZOS)
   x=30+lod*744;y=88+yidx*998
   d.text((x,y-23),f'LOD{lod} / {phase}',font=F,fill=(218,224,229));img.paste(im,(x,y+4))
 img.save(P/('05-Actual-wide-comparison.jpg' if k==1 else '06-Actual-near-comparison.jpg'),quality=89,subsampling=0)
report={'visual_static_comparison':data,'method':'Two same camera alpha-render silhouettes thresholded >0.5 at 540x720; eroded joint mask maps to 1080x1440, mean display-luma Rec.709 of JPEG images. Not real photometry, collision, or realtime. Actual near and far independently imported GLBs.','expected_far_conditions':'Compare outline and display luma; retain full resolution near details as near candidate; far conditional if visible simplification.'}
(P/'visual-lod-comparison.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps(data,ensure_ascii=False))
