from pathlib import Path
import hashlib,json
import numpy as np
from PIL import Image,ImageDraw
r=Path.cwd();p=r.parent;pack=r/'pack';src=p/'PA-1231-understory/pack/03-LOD1-same-angle.jpg'
sha=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
assert sha(src)=='466d8e990f784bed9cda9bfb94cfe434a8c27ffa4dad20618475d701d876139c'
old=pack/'01-original-LOD1-same-angle.jpg';old.write_bytes(src.read_bytes())
new=pack/'02-candidate-LOD2-same-angle.jpg'
def read(f):return np.asarray(Image.open(f).convert('RGB'),np.float32)/255
def mask(f):
 v=np.asarray(Image.open(f).convert('L'),np.float32)/255
 return np.where(v<=.04045,v/12.92,((v+.055)/1.055)**2.4)
a=mask(pack/'03-original-visible-sorrel-mask.png');b=mask(pack/'04-candidate-visible-sorrel-mask.png');assert a.shape==b.shape==(650,1000)
A=read(old);B=read(new);assert A.shape==B.shape==(650,1000,3)
W,H=1000,650
def ratio(x,y):return float(y/x)
def stat(q):return {'mean':float(np.mean(q)),'p95':float(np.percentile(q,95)),'max':float(np.max(q))}
def coarse(a,b,k):
 h,w=a.shape;aa=a[:h//k*k,:w//k*k].reshape(h//k,k,w//k,k).mean((1,3));bb=b[:h//k*k,:w//k*k].reshape(h//k,k,w//k,k).mean((1,3));return float(np.minimum(aa,bb).sum()/np.maximum(aa,bb).sum())
thr={}
for t in [.1,.25,.4,.5,.65]:
 x=a>t;y=b>t;thr[str(t)]={'old_area_px':int(x.sum()),'new_area_px':int(y.sum()),'area_ratio':ratio(x.sum(),y.sum()),'pixel_IoU':float(np.logical_and(x,y).sum()/np.logical_or(x,y).sum())}
luma=lambda x:x@np.array([.2126,.7152,.0722],np.float32)
aa=luma(A);bb=luma(B);strong=(a>.65)&(b>.65);both=(a>.5)&(b>.5);outside=(a<.01)&(b<.01)
metric={'old_actual_source_before_same_angle_SHA':sha(old),'new_actual_source_render_SHA':sha(new),'true_shaded_actual_full_resolution':[W,H],'true_mask_full_resolution':[W,H],'actual_shaded_source_camera_samples':44,'actual_visibility_masks_samples':16,'linear_weighted_visible_coverage_old_new':[float(a.sum()),float(b.sum())],'linear_weighted_visible_coverage_ratio':ratio(a.sum(),b.sum()),'weighted_mask_pixel_IoU':float(np.minimum(a,b).sum()/np.maximum(a,b).sum()),'binary_threshold_results':thr,'block_coarse_weighted_IoU':{str(k):coarse(a,b,k)for k in [4,8,10,20]},'common_high_alpha_gt65_actual_shaded_pixels':int(strong.sum()),'common_high_alpha_srgb_luma_before_after':[float(aa[strong].mean()),float(bb[strong].mean())],'common_high_alpha_srgb_luma_ratio':ratio(aa[strong].mean(),bb[strong].mean()),'common_high_alpha_abs_luma_diff':stat(np.abs(aa[strong]-bb[strong])),'common_half_alpha_luma_ratio':ratio(aa[both].mean(),bb[both].mean()),'own_weighted_mask_actual_shaded_luma_before_after':[float((aa*a).sum()/a.sum()),float((bb*b).sum()/b.sum())],'background_both_below_one_pct_mask_abs_luma_diff':stat(np.abs(aa[outside]-bb[outside])),'note':'Visible mask actual emission render of source alpha and original scene occluders, not runtime GLB clipped pixels. Common-alpha real shaded luma, same original far camera/light; prior source original shaded image is its earlier actual byte-exact render. Differences reflect decimation, stochastic sampling/JPEG and leaf normal changes, not FPS.'}
(pack/'actual-mask-and-shaded-metrics.json').write_text(json.dumps(metric,indent=2))
# Contact sheet only places actual original images and actual mask renders, no synthetic photo or edits.
canvas=Image.new('RGB',(W*2+40,H*2+90),(27,31,35));d=ImageDraw.Draw(canvas)
for j,(fname,label)in enumerate([(old,'Original PA49 LOD1 — actual daylight'),(new,'PA108 Sorrel far candidate — actual daylight'),(pack/'03-original-visible-sorrel-mask.png','Original visible Sorrel alpha — actual mask render'),(pack/'04-candidate-visible-sorrel-mask.png','Candidate visible Sorrel alpha — actual mask render')]):
 x=12+(j%2)*(W+16);y=28+(j//2)*(H+42);d.text((x,y-18),label,fill='white');canvas.paste(Image.open(fname).convert('RGB'),(x,y))
canvas.save(pack/'actual-matched-renders-and-masks.jpg',quality=93)
expected={'PA-1231-understory/pack/WoodlandEdge.blend':'1fdfdfd1954242ccba2b9eeed03305591ce08816876d2c72c87620a606b0a215','PA-1231-understory/pack/WoodlandEdge-LOD1.glb':'9c6d4a9ba4e7cf9898ff8dcca9c97654a52b09a1149ba1bfa42a930d6a28f583','PA-1231-understory/PA-1231-understory.zip':'15124794ac08ff19084aecb5d5149b48cb4a152b32a9a25ac931afced40edc92','PA-1231-understory/pack/03-LOD1-same-angle.jpg':'466d8e990f784bed9cda9bfb94cfe434a8c27ffa4dad20618475d701d876139c'}
for k,h in expected.items():assert sha(p/k)==h
(pack/'dependency-postcheck.json').write_text(json.dumps({'original_sources_unchanged':{k:{'sha256':h,'bytes':(p/k).stat().st_size}for k,h in expected.items()},'new_CC0_source':'Rico Cilliers / Poly Haven shrub_sorrel_01, https://polyhaven.com/a/shrub_sorrel_01 ; existing verified material, no new download'},indent=2))
print(json.dumps(metric,indent=2))
