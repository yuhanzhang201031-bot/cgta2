import json,numpy as np,hashlib
from pathlib import Path
from PIL import Image
P=Path(__file__).resolve().parent;rows=json.loads((P/'layout.json').read_text())
def lin(a):return np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4)
def luma(a):return lin(a)@np.array([.2126,.7152,.0722])
results=[]
for r in rows:
 w,h=r['w'],r['h'];name=f'{w}x{h}';imgs=[]
 for k in ['full','background','foreground']:
  a=np.array(Image.open(P/'work'/f'{name}-{k}.png').convert('RGBA'),dtype=np.float32)/255;assert a.shape==(h,w,4);imgs.append(a)
 full,bg,fg=imgs
 lf=luma(full[:,:,:3]);lb=luma(bg[:,:,:3]);cr=(np.maximum(lf,lb)+.05)/(np.minimum(lf,lb)+.05)
 B=r['boxes'];metrics={}
 for k,b in B.items():
  x0,y0,x1,y1=b;assert x0>0 and y0>0 and x1<w and y1<h
  x0=max(0,int(np.floor(x0)));y0=max(0,int(np.floor(y0)));x1=min(w,int(np.ceil(x1)));y1=min(h,int(np.ceil(y1)))
  m=(fg[y0:y1,x0:x1,3]>.88);values=cr[y0:y1,x0:x1][m];assert len(values)>8,(name,k,len(values))
  t=3 if k.startswith('title') else 4.5
  metrics[k]={'font_px':r['fonts'][k],'glyph_height_px':b[3]-b[1],'min_contrast':float(values.min()),'p05_contrast':float(np.percentile(values,5)),'median_contrast':float(np.median(values)),'threshold':t,'pct_solid_pixels_above_threshold':100*float((values>=t).mean()),'solid_px':len(values)}
 for i,(k,a) in enumerate(B.items()):
  for k2,b in list(B.items())[i+1:]:
   assert min(a[2],b[2])-max(a[0],b[0])<=.001 or min(a[3],b[3])-max(a[1],b[1])<=.001,(name,k,k2)
 art_coverage=100*float((full[:,:,3]>.99).mean())
 center=fg[int(.2*h):int(.52*h),int(.47*w):int(.79*w),3]
 row={'size':name,'min_regular_font_size':min(v['font_px'] for k,v in metrics.items() if not k.startswith('title')),'full_viewport_opaque_pct':art_coverage,'art_foreground_nontransparent_pct':100*float((fg[:,:,3]>.03).mean()),'central_window_foreground_pct':100*float((center>.03).mean()),'text':metrics}
 results.append(row)
 print(name,'opacity',round(art_coverage,2),'min',[(k,round(v['min_contrast'],2),round(v['p05_contrast'],2),round(v['pct_solid_pixels_above_threshold'],1)) for k,v in metrics.items() if v['min_contrast']<v['threshold']])
(P/'actual-layout-check.json').write_text(json.dumps(results,indent=2))
