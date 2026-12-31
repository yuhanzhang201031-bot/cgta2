from PIL import Image
import numpy as np,json
from pathlib import Path
r=Path.cwd();p=r/'pack'
def a32(n):return np.asarray(Image.open(p/n).convert('RGBA'),dtype=np.float32)/255
def linear(x):return np.where(x<=.04045,x/12.92,((x+.055)/1.055)**2.4)
near=a32('visible-near-LOD0.png')[:,:,3];m0=a32('visible-medium-LOD0.png')[:,:,3];m1=a32('visible-medium-LOD1.png')[:,:,3];wn=a32('visible-near-wet-substrate.png');wm=a32('visible-medium-wet-substrate.png')
def maskstats(a,w):
 wet=linear(w[:,:,0])*w[:,:,3];interior=(wet>.85)
 return {'visible_plant_alpha_weighted_screen_pct':float(100*a.mean()),'nearly_pure_wet_source_screen_pct':float(100*interior.mean()),'visible_plant_overlap_pure_wet_pct_of_wet_pixels':float(100*(a*interior).sum()/max(1,interior.sum())),'wet_weighted_overlap_pct':float(100*(a*wet).sum()/wet.sum())}
q0=m0>.5;q1=m1>.5
# Actual normally shaded same-camera renders, evaluate robust overlap of visible foliage pixels.
f0=np.array(Image.open(p/'03-after-medium-LOD0.jpg').convert('RGB'),dtype=np.float32)/255;f1=np.array(Image.open(p/'02-after-medium-LOD1.jpg').convert('RGB'),dtype=np.float32)/255
def resize_mask(a):return np.asarray(Image.fromarray(np.uint8(np.rint(a*255))).resize((f0.shape[1],f0.shape[0]),Image.Resampling.BILINEAR),dtype=np.float32)/255
a0=resize_mask(m0);a1=resize_mask(m1);common=np.minimum(a0,a1);sel=common>.75
y0=f0@np.array([.2126,.7152,.0722]);y1=f1@np.array([.2126,.7152,.0722])
b0=float(np.mean(y0[sel]));b1=float(np.mean(y1[sel]))
xy=np.array([v['xy']for v in json.loads((p/'geometry-and-contact.json').read_text())['lods']['0']['placements']]);d=np.linalg.norm(xy[:,None,:]-xy[None,:,:],axis=2);np.fill_diagonal(d,np.inf);nn=np.min(d,axis=1)
r0={'near_actual_visible_mask':maskstats(near,wn),'medium_actual_visible_LOD1_mask':maskstats(m1,wm),'same_medium_camera_mask':{'LOD0_alpha_weighted_area_pct':float(m0.mean()*100),'LOD1_alpha_weighted_area_pct':float(m1.mean()*100),'far_near_area_ratio':float(m1.sum()/m0.sum()),'threshold_50pct_IoU':float((q0&q1).sum()/(q0|q1).sum())},'same_medium_camera_actual_shaded_foliage_comparison':{'both_visible_high_alpha_common_pixels':int(sel.sum()),'sRGB_luma_mean_LOD0':b0,'sRGB_luma_mean_LOD1':b1,'LOD1_over_LOD0_luma_ratio':b1/b0,'mean_absolute_luma_difference':float(np.abs(y0[sel]-y1[sel]).mean()),'p95_absolute_luma_difference':float(np.percentile(np.abs(y0[sel]-y1[sel]),95))},'authored_spacing_m':{'nearest_neighbor_min':float(nn.min()),'nearest_neighbor_median':float(np.median(nn)),'nearest_neighbor_max':float(nn.max()),'nearest_neighbor_stdev':float(nn.std())},'note':'Masks actually rendered with original base occlusion using holdout, leaf texture alpha and no lights; wet-source mask rendered from exact prior blend mask on unchanged ground. Brightness uses actual equally lit same camera images (high-confidence common plant pixels only); screen metrics do not imply runtime FPS, geometry physics, collision or all-camera consistency.'}
(p/'visual-metrics.json').write_text(json.dumps(r0,indent=2));print(json.dumps(r0,indent=2))
