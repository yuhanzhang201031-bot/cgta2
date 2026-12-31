from pathlib import Path
from PIL import Image
import numpy as np, json, math, hashlib
P=Path(__file__).resolve().parent
def lum(rgb):
 x=rgb.astype(float)/255
 x=np.where(x<=.04045,x/12.92,((x+.055)/1.055)**2.4)
 return x[...,0]*.2126+x[...,1]*.7152+x[...,2]*.0722
rows=[]
for r in json.loads((P/'layout.json').read_text()):
 stem=r['scene']+'-'+r['name'];w,h=r['w'],r['h']
 full=np.asarray(Image.open(P/'preview'/f'{stem}.png').convert('RGB'))
 bg=np.asarray(Image.open(P/'work'/f'{stem}-bg.png').convert('RGB'))
 mask=np.asarray(Image.open(P/'work'/f'{stem}-all.png').convert('RGBA'))
 assert full.shape==bg.shape==(h,w,3) and mask.shape==(h,w,4)
 l1,l0=lum(full),lum(bg); c=(np.maximum(l1,l0)+.05)/(np.minimum(l1,l0)+.05)
 labels={}
 for n,box in r['bboxes'].items():
  x0,y0,x1,y1=box;assert x0>=0 and y0>=0 and x1<=w and y1<=h
  x0,y0,x1,y1=map(int,(math.floor(x0),math.floor(y0),math.ceil(x1),math.ceil(y1)))
  sel=mask[y0:y1,x0:x1,3]>=235
  a=c[y0:y1,x0:x1][sel]
  assert len(a)>20,(stem,n,len(a))
  threshold=3 if n.startswith('title') else 4.5
  labels[n]={'pixels_solid':int(len(a)),'min_contrast':round(float(a.min()),2),'p05_contrast':round(float(np.percentile(a,5)),2),'median_contrast':round(float(np.median(a)),2),'sample_pct_meeting_threshold':round(float(np.mean(a>=threshold)*100),2),'contrast_threshold':threshold,'letter_height_px':round(r['bboxes'][n][3]-r['bboxes'][n][1],2),'font_size_px':round(r['font_sizes_px'][n],2),'bounds_px':[x0,y0,x1,y1]}
 # Full nontransparent decorative/text mask, gradient not counted. This is a static art coverage metric, not runtime UI.
 area=float(np.count_nonzero(mask[:,:,3]>0)/(w*h)*100)
 cx0,cx1=int(w*.47), int(w*.79); cy0,cy1=int(h*.20), int(h*.52)
 ctr=float(np.count_nonzero(mask[cy0:cy1,cx0:cx1,3]>0)/((cy1-cy0)*(cx1-cx0))*100)
 # Actual foreground glyph boxes do not touch/cross each other.
 for i,(n,b) in enumerate(r['bboxes'].items()):
  for m,a in list(r['bboxes'].items())[i+1:]:
   assert min(b[2],a[2])<=max(b[0],a[0]) or min(b[3],a[3])<=max(b[1],a[1]),(stem,n,m)
 rows.append(dict(stem=stem,dimensions=[w,h],foreground_pixel_coverage_percent=round(area,3),central_sample_foreground_coverage_percent=round(ctr,3),checked_nonoverlapping=True,labels=labels))
 print(stem,'coverage',round(area,2),'center',round(ctr,2),'contrast',[(n,z['p05_contrast'],z['sample_pct_meeting_threshold']) for n,z in labels.items()])
(P/'actual-readability.json').write_text(json.dumps({'renderer':'Inkscape 1.4 native SVG raster export; no browser nor device screenshot','method':'Full SVG render, same SVG pixels without typography/graphic layer, and transparent foreground-only actual rendered mask. Sample solid interior glyph pixels (alpha >=235); calculate per-pixel WCAG relative luminance contrast. This is local static artwork review, not web/mobile accessibility certification. Foreground occupancy counts all nonzero alpha text/graphics; non-opaque image fades excluded.','rows':rows},ensure_ascii=False,indent=2))
