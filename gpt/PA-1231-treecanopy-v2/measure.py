from PIL import Image
import pathlib,json,hashlib,numpy as np
from scipy.ndimage import binary_dilation
P=pathlib.Path(__file__).resolve().parent/'pack';out={}
groups={'editable':['mask-near-pa41.png','mask-far-pa41.png','mask-far-v2.png'],'reimported_compact_glb':['glb-mask-near.png','glb-mask-oldfar.png','glb-mask-newfar.png']}
for group,names in groups.items():
 arr=[np.asarray(Image.open(P/n).convert('RGBA'),dtype='f')/255 for n in names];h,w=arr[0].shape[:2];g={}
 for kind,lo,hi in [('Maple',0,w//2),('Pine',w//2,w)]:
  r=[]
  for x in arr:
   a=x[:,lo:hi];alpha=a[:,:,3];m=alpha>.35;ij=np.where(m);bb=[int(ij[1].min()),int(ij[0].min()),int(ij[1].max()),int(ij[0].max())];crop=a[bb[1]:bb[1]+int((bb[3]-bb[1])*.53)];rgb=crop[crop[:,:,3]>.72,:3];mean=rgb.mean(axis=0)
   r.append((alpha,m,bb,mean))
  ba,bm,_,bc=r[0];bw=binary_dilation(bm,iterations=3)
  g[kind]={}
  for label,(a,m,bbox,c) in zip(['near','oldfar','newfar'],r):
   mw=binary_dilation(m,iterations=3)
   g[kind][label]={'alpha_area_ratio':float(a.sum()/ba.sum()),'pixel_iou':float((bm&m).sum()/(bm|m).sum()),'dilated_3px_iou':float((bw&mw).sum()/(bw|mw).sum()),'upper_crown_mean_srgb':list(map(float,c)),'upper_rgb_l2_distance_from_near':float(np.linalg.norm(c-bc)),'bbox_px':bbox}
 out[group]=g
out['note']='700x500 orthographic same camera, original light, transparent world with 6 spp, tree-only mask. Area is opacity-weighted; raw IoU threshold .35; coarse IoU dilated 3px. Upper crown color mean over opaque pixels only. Internal and independently reimported compact GLB tests are separate, not performance.'
(P/'mask-comparison.json').write_text(json.dumps(out,indent=2))
for gr,g in out.items():
 if not isinstance(g,dict):continue
 for kind,d in g.items():
  for l,x in d.items():print(gr,kind,l,round(x['alpha_area_ratio']*100,2),round(x['dilated_3px_iou']*100,2),[round(i,4) for i in x['upper_crown_mean_srgb']],round(x['upper_rgb_l2_distance_from_near'],5))
