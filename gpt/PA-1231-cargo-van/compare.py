from pathlib import Path
from PIL import Image,ImageDraw,ImageFilter
import numpy as np,hashlib,json
P=Path(__file__).resolve().parent;R=P/'renders';M=P/'masks'
def h(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def mask(p):return np.asarray(Image.open(p).convert('RGBA'))[:,:,3]>127
out={'source_and_candidate_comparison':'Real Blender Cycles output from independently reimported GLBs, fixed 1200x800 48 samples, front and rear; masks 8 samples, no runtime/game performance. Source-front is original decoded author art under same lighting/calibrated composition.','render_sha256':{p.name:h(p) for p in R.glob('*.png') if not p.name.startswith('preview')},'static_silhouette':{}}
for s in ['front','rear']:
 a=mask(M/f'near-{s}.png');b=mask(M/f'far-{s}.png');u=(a|b).sum();i=(a&b).sum();x=np.asarray(Image.open(R/f'near-{s}.png').convert('RGB'))@np.array([.2126,.7152,.0722]);y=np.asarray(Image.open(R/f'far-{s}.png').convert('RGB'))@np.array([.2126,.7152,.0722]);m=np.asarray(Image.fromarray((a&b).astype('uint8')*255).filter(ImageFilter.MinFilter(5)))>127
 out['static_silhouette'][s]={'near_pixels':int(a.sum()),'far_pixels':int(b.sum()),'xor_pixels':int((a^b).sum()),'intersection_over_union':float(i/u),'encoded_luma_old':float(x[m].mean()),'encoded_luma_far':float(y[m].mean()),'encoded_luma_relative_change_pct':float(100*(y[m].mean()/x[m].mean()-1)),'mask_sha':[h(M/f'near-{s}.png'),h(M/f'far-{s}.png')]}
# Document 2x2 same view, plus source reimport before palette and opaque glazing.
w,hh=600,400;outim=Image.new('RGB',(w*2,(hh+28)*3),(24,32,42));draw=ImageDraw.Draw(outim)
rows=[('source-front','near-front'),('near-front','far-front'),('near-rear','far-rear')]
for row,ls in enumerate(rows):
 for col,v in enumerate(ls):
  x=col*w;y=row*(hh+28);im=Image.open(R/f'{v}.png').convert('RGB').resize((w,hh),Image.Resampling.LANCZOS);outim.paste(im,(x,y+28));draw.text((x+10,y+6),v,fill=(243,243,243))
outim.save(P/'同位实渲对照.jpg',quality=93,subsampling=0)
(P/'visual-review.json').write_text(json.dumps(out,ensure_ascii=False,indent=2));print(json.dumps(out,ensure_ascii=False,indent=2))
