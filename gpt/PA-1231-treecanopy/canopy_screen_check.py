from PIL import Image
import numpy as np,pathlib,json,hashlib
from scipy.ndimage import binary_dilation
P=pathlib.Path(__file__).resolve().parent/'pack';arr=[]
for L in range(3):arr.append(np.asarray(Image.open(P/f'mask-LOD{L}.png').convert('RGBA'),dtype=np.float32)/255)
H,W=arr[0].shape[:2]
out={'description':'same orthographic camera 700x500; transparent background with tree-only objects and 6 spp. Individual fine alpha coverage is sensitive to leaf card detail. Coarse IoU dilates mask 3 px before overlap; not FPS or dynamic LOD certification. Measured on editable scene high detail texture atlas; compacted GLB uses identical per-species textures across its levels.'}
for k,Hx in [('maple',(0,W//2)),('pine',(W//2,W))]:
 a=[x[:,Hx[0]:Hx[1],:] for x in arr]
 seen=[]
 for i,x in enumerate(a):
  alpha=x[:,:,3];mask=alpha>.35;pts=np.where(mask);bb=[int(pts[1].min()),int(pts[0].min()),int(pts[1].max()),int(pts[0].max())]
  # Color from fully covered upper crowns; exclude majority of bark foot.
  cutoff=bb[1]+int((bb[3]-bb[1])*.53);crop=x[bb[1]:cutoff]
  rgb=crop[crop[:,:,3]>.72,:3];mean=rgb.mean(axis=0) if len(rgb) else np.zeros(3)
  seen.append({'mask':mask,'bbox':bb,'alpha_sum':float(alpha.sum()),'upper_crown_mean_sRGB':mean.tolist()})
 b=seen[0]['mask'];wide=binary_dilation(b,iterations=3);v=[]
 for L,z in enumerate(seen):
  m=z.pop('mask');wc=binary_dilation(m,iterations=3)
  z['LOD']=L;z['pixel_IoU_vs_LOD0']=float(np.logical_and(b,m).sum()/np.logical_or(b,m).sum());z['dilated_IoU_vs_LOD0']=float(np.logical_and(wide,wc).sum()/np.logical_or(wide,wc).sum());z['alpha_area_ratio_vs_LOD0']=z['alpha_sum']/seen[0]['alpha_sum'];v.append(z)
 out[k]=v
for i,x in enumerate(arr):
 f=P/f'mask-LOD{i}.png';# preserve alpha-only small raw derived comparison in archive
 Image.fromarray(np.uint8(x[:,:,3]*255)).save(P/f'silhouette-LOD{i}.png')
 out[f'raw_mask_LOD{i}_sha256']=hashlib.sha256(f.read_bytes()).hexdigest()
(P/'silhouette-coverage.json').write_text(json.dumps(out,indent=2));print(json.dumps({k:v for k,v in out.items() if k in ('maple','pine')},indent=2))
