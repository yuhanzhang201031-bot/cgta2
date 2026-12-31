"""Compute image difference between old actual PA40 overview renders and new independent PA45 renders."""
from pathlib import Path
import hashlib,json,numpy as np
from PIL import Image,ImageDraw,ImageFont
r=Path(__file__).resolve().parent.parent
orig=r.parent/'PA-1231-plaza-composition';baseline_manifest=json.loads((r/'source/baseline-render-verification.json').read_text())
comparisons=[('day','01-before-day.jpg','02-after-day.jpg','01-Overview-day.jpg'),('evening','03-before-evening.jpg','04-after-evening.jpg','03-Overview-evening.jpg')]
stats={}
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def lum(a):return a@np.array([.2126,.7152,.0722])
canvas=Image.new('RGB',(1400,1030),(29,36,40));d=ImageDraw.Draw(canvas);font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',24);small=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',16)
d.text((15,10),'PA45 | PA40 existing renders vs optimized scene',font=font,fill=(235,239,232))
heat=[]
for i,(t,before,after,base) in enumerate(comparisons):
 p,q=r/'renders'/before,r/'renders'/after;assert digest(p)==baseline_manifest[base]['sha256']
 aa=Image.open(p).convert('RGB');bb=Image.open(q).convert('RGB');assert aa.size==bb.size
 a=np.asarray(aa,dtype=np.float64);b=np.asarray(bb,dtype=np.float64);L=lum(a);R=lum(b);dl=np.abs(L-R);dp=np.max(np.abs(a-b),axis=2);mse=np.mean((a-b)**2)
 stats[t]={'baselineSHA256':digest(p),'afterSHA256':digest(q),'resolution':list(aa.size),'meanLumaBefore':float(L.mean()),'meanLumaAfter':float(R.mean()),'meanSignedLumaDelta':float((R-L).mean()),'meanAbsLumaDelta':float(dl.mean()),'p95AbsLumaDelta':float(np.percentile(dl,95)),'fractionPixelsLumaDeltaOver10':float(np.mean(dl>10)),'fractionPixelsLumaDeltaOver20':float(np.mean(dl>20)),'meanAbsRGBDelta':float(np.abs(a-b).mean()),'pixelExactFractionRGB':float(np.mean(np.all(a==b,axis=2))),'PSNR_dB':float(10*np.log10(255**2/mse)) if mse else None}
 for j,(im,lab) in enumerate([(aa,'Original PA40 render'),(bb,'New PA45 render')]):
  im.thumbnail((688,458));x=j*700+(700-im.width)//2;y=46+i*485
  canvas.paste(im,(x,y));d.text((j*700+15,y+460),f'{t.title()} | {lab}',font=small,fill=(233,233,230))
 # difference heatmap is derived numeric image, not another rendered view.
 hot=np.zeros((dl.shape[0],dl.shape[1],3),np.uint8);hot[:,:,0]=np.rint(np.minimum(255,dl*8));hot[:,:,1]=np.rint(np.minimum(255,dl*3));Image.fromarray(hot).save(r/f'{t}-luma-difference-map.png')
canvas.save(r/'真实渲染前后.jpg',quality=92)
(r/'render-comparison.json').write_text(json.dumps(stats,indent=2))
print(json.dumps(stats,indent=2))
