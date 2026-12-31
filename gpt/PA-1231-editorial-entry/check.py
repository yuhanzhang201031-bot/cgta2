import json,numpy as np
from pathlib import Path
from PIL import Image
P=Path(__file__).resolve().parent
rows=json.loads((P/'render-layout.json').read_text())
def lin(a):return np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4)
def luma(a):return lin(a)@np.array([.2126,.7152,.0722])
R=[]
for r in rows:
 w,h,name=r['w'],r['h'],r['name'];ims=[]
 for kind in ['full','background','foreground']:
  a=np.array(Image.open(P/'work'/f'{name}-{kind}.png').convert('RGBA'),dtype=np.float32)/255
  assert a.shape==(h,w,4);ims.append(a)
 full,bg,fg=ims;lf=luma(full[:,:,:3]);lb=luma(bg[:,:,:3]);cr=(np.maximum(lf,lb)+.05)/(np.minimum(lf,lb)+.05)
 text={}
 for k,b in r['labels'].items():
  x0,y0,x1,y1=b;assert x0>=0 and y0>=0 and x1<=w and y1<=h
  x0=max(0,int(np.floor(x0)));y0=max(0,int(np.floor(y0)));x1=min(w,int(np.ceil(x1)));y1=min(h,int(np.ceil(y1)))
  m=fg[y0:y1,x0:x1,3]>.88;vals=cr[y0:y1,x0:x1][m];assert len(vals)>3,(name,k,len(vals))
  t=3 if k.startswith('title') else 4.5
  text[k]={'font_px':r['sizes'][k],'core_pixels':int(len(vals)),'min_contrast':float(vals.min()),'p05_contrast':float(np.percentile(vals,5)),'threshold':t,'percent_above':100*float((vals>=t).mean())}
 x0,y0,x1,y1=[int(v) for v in r['center']];center=fg[y0:y1,x0:x1,3]
 result={'name':name,'size':[w,h],'scene':r['scene'],'notes':r['info'],'opaque_pct':100*float((full[:,:,3]>.99).mean()),'foreground_pixel_pct':100*float((fg[:,:,3]>.03).mean()),'center_foreground_pixel_pct':100*float((center>.03).mean()),'text':text}
 R.append(result)
 bad=[(k,round(v['min_contrast'],2),round(v['percent_above'],1)) for k,v in text.items() if v['min_contrast']<v['threshold']]
 print(name,'bad',bad,'center',result['center_foreground_pixel_pct'])
(P/'actual-pixel-check.json').write_text(json.dumps(R,indent=2))
