"""Matched true render pixel audit. No physical realism / runtime FPS inference."""
from pathlib import Path
from PIL import Image,ImageDraw
from scipy.ndimage import gaussian_filter
import numpy as np,hashlib,json
P=Path(__file__).resolve().parent.parent;r=P/'renders';old=P.parent/'PA-1231-quayworks-v2/renders'
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(r/'01-full-day.jpg')==sha(old/'02-after-day.jpg')
assert sha(r/'03-full-dusk.jpg')==sha(old/'04-after-dusk.jpg')
def load(p):
 i=Image.open(p).convert('RGB');assert i.size==(1240,720);a=np.asarray(i,dtype=np.float32);return a,a@np.array([.2126,.7152,.0722]),i
def boundary(a):
 # Top-sky color proxy: first 5-row run differing from initial per-column sky color.
 # Works on these matched images, not general-purpose semantic segmentation.
 sky=np.median(a[0:55],axis=0)
 far=np.mean(abs(a[:320]-sky),axis=2)>22
 valid=np.sum([far[q:q+315] for q in range(5)],axis=0)>=5
 assert np.all(valid.any(axis=0))
 return valid.argmax(axis=0)
regions={'hill_interior':(310,205,920,267),'water':(22,539,1218,710),'warehouse':(438,315,796,407),'walkway':(440,438,797,461),'overview':(0,0,1240,720)}
report={'regions_pixels':regions,'interpretation':'pixel structure and silhouette proxies of these fixed images only; raw differences include Cycles sample noise, smoothed differences reduce grain. No FPS or real terrain data.'};ims=[]
for typ,fs in [('day',['01-full-day.jpg','02-reduced-day.jpg']),('dusk',['03-full-dusk.jpg','04-reduced-dusk.jpg'])]:
 x,l,i=load(r/fs[0]);y,m,j=load(r/fs[1]);ims.extend([i,j])
 d=np.abs(boundary(x)-boundary(y))
 q={'files':[{'name':n,'sha256':sha(r/n),'bytes':(r/n).stat().st_size} for n in fs],'skyline_delta_pixels':{'mean':float(d.mean()),'p95':float(np.quantile(d,.95)),'max':int(d.max()),'columns_delta_le2px':float(np.mean(d<=2))},'region_differences':{}}
 for n,(x0,y0,x1,y1) in regions.items():
  a,b=l[y0:y1,x0:x1],m[y0:y1,x0:x1];diff=np.abs(a-b)
  ha=gaussian_filter(a,1.3);hb=gaussian_filter(b,1.3)
  sa=gaussian_filter(a,1.6)-gaussian_filter(a,9);sb=gaussian_filter(b,1.6)-gaussian_filter(b,9)
  q['region_differences'][n]={'raw_luma_MAE':float(diff.mean()),'smoothed_luma_MAE':float(np.abs(ha-hb).mean()),'raw_abs_difference_p95':float(np.quantile(diff,.95)),'before_medium_luma_RMS':float(np.sqrt(np.mean(sa*sa))),'after_medium_luma_RMS':float(np.sqrt(np.mean(sb*sb))),'mean_before':float(a.mean()),'mean_after':float(b.mean())}
 report[typ]=q
# Only screen-space visual acceptance for this camera. Keep original as full quality.
day,dusk=report['day'],report['dusk']
report['screen_space_check']={'skyline_p95_le_2px':all(x['skyline_delta_pixels']['p95']<=2 for x in [day,dusk]),'day_target_smoothed_MAE_le_2_5':all(day['region_differences'][n]['smoothed_luma_MAE']<=2.5 for n in ['hill_interior','water']),'dusk_target_smoothed_MAE_le_5':all(dusk['region_differences'][n]['smoothed_luma_MAE']<=5 for n in ['hill_interior','water'])}
(P/'render-comparison.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n')
canvas=Image.new('RGB',(1240,784),(18,22,25));d=ImageDraw.Draw(canvas)
for k,im in enumerate(ims):
 x=(k%2)*620;y=(k//2)*392;d.text((x+12,y+10),['DAY / FULL','DAY / REDUCED','DUSK / FULL','DUSK / REDUCED'][k],fill=(230,234,220));canvas.paste(im.resize((620,360),Image.Resampling.LANCZOS),(x,y+32))
canvas.save(P/'实渲前后对照.jpg',quality=95)
print(json.dumps({k:{'skyline':report[k]['skyline_delta_pixels'],'region_diffs':{n:(round(v['raw_luma_MAE'],3),round(v['smoothed_luma_MAE'],3),round(v['before_medium_luma_RMS'],3),round(v['after_medium_luma_RMS'],3)) for n,v in report[k]['region_differences'].items()}} for k in ['day','dusk']},indent=2),report['screen_space_check'])
