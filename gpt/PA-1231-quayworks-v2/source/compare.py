"""Measured image changes from four genuine matched frames; descriptive pixel proxy only."""
from pathlib import Path
from PIL import Image,ImageDraw
import numpy as np,hashlib,json
from scipy.ndimage import gaussian_filter
P=Path(__file__).resolve().parent.parent
r=P/'renders';o=P.parent/'PA-1231-quayworks/renders'
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def luma(p):
 im=Image.open(p);im.load();assert im.size==(1240,720)
 a=np.asarray(im,dtype=np.float32);return a@np.array([.2126,.7152,.0722]),im
assert sha(r/'01-before-day.jpg')==sha(o/'01-day-overview.jpg')
assert sha(r/'03-before-dusk.jpg')==sha(o/'02-dusk-overview.jpg')
# Fixed shared scene crops (water and interior hillside). Avoid skyline boundary and wall/foreground.
regions={'interior_hill':[310,205,920,267],'water_interior':[22,539,1218,710],'warehouse_facade':[438,315,796,407],'street_pavement':[440,438,797,461]}
def stat(a,box):
 x0,y0,x1,y1=box;t=a[y0:y1,x0:x1]
 # medium-scale brightness structure, attenuate sampling-grain via Gaussian before difference.
 local=gaussian_filter(t,1.6)-gaussian_filter(t,9)
 return {'meanLuma':float(t.mean()),'structureRMS':float(np.sqrt(np.mean(local*local))),'p95_p05Luma':float(np.quantile(t,.95)-np.quantile(t,.05))}
j={'fixedROI_pixels':regions,'interpretation':'Image luminance structure proxy, not physical realism or geometry; new surface and indirect lighting can affect the unchanged objects pixels. Comparison excludes skyline edge.'}
ims=[]
for typ,fns in [('day',['01-before-day.jpg','02-after-day.jpg']),('dusk',['03-before-dusk.jpg','04-after-dusk.jpg'])]:
 arr=[]
 for fn in fns:
  a,i=luma(r/fn);arr.append(a);ims.append(i)
 a,b=arr
 j[typ]={'files':[{'name':fn,'sha256':sha(r/fn),'bytes':(r/fn).stat().st_size} for fn in fns], 'regions':{}}
 for n,box in regions.items():
  x0,y0,x1,y1=box;sa=stat(a,box);sb=stat(b,box)
  j[typ]['regions'][n]={'before':sa,'after':sb,'structureRMS_ratio':sb['structureRMS']/max(1e-5,sa['structureRMS']),'luma_MAE':float(np.abs(a-b)[y0:y1,x0:x1].mean())}
(P/'render-comparison.json').write_text(json.dumps(j,indent=2,ensure_ascii=False)+'\n')
# Labelled contact sheet solely for review, retains four originals separately.
canvas=Image.new('RGB',(1240,2*360+64),(18,22,25));d=ImageDraw.Draw(canvas)
for i,im in enumerate(ims):
 x=(i%2)*620;y=(i//2)*392;d.text((x+12,y+10),['DAY / BEFORE','DAY / AFTER','DUSK / BEFORE','DUSK / AFTER'][i],fill=(239,234,220));canvas.paste(im.resize((620,360),Image.Resampling.LANCZOS),(x,y+32))
canvas.save(P/'真实实渲前后拼图.jpg',quality=95)
print(json.dumps({k:{n:(round(m['before']['structureRMS'],3),round(m['after']['structureRMS'],3),round(m['luma_MAE'],3)) for n,m in j[k]['regions'].items()} for k in ['day','dusk']},indent=2))
