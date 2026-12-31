from PIL import Image
import numpy as np,json,hashlib
from scipy.ndimage import distance_transform_edt
from pathlib import Path
w=Path(__file__).resolve().parent;o=w.parent;b=w/'bake';pd=w/'portable';pd.mkdir(exist_ok=True)
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
proof=json.loads((o/'bake-proof.json').read_text())
for role in ['color','normal','rough']:assert sha(b/(role+'-raw.png'))==proof['raw_bakes'][role]['raw_sha256']
def fill(a,v):
 assert v.any()
 if v.all():return a,0
 idx=distance_transform_edt(~v,return_distances=False,return_indices=True);x=a.copy();x[~v]=a[idx[0][~v],idx[1][~v]]
 assert np.array_equal(a[v],x[v]);return x,int((~v).sum())
color=np.asarray(Image.open(b/'color-raw.png').convert('RGB'));normal=np.asarray(Image.open(b/'normal-raw.png').convert('RGB'));rough=np.asarray(Image.open(b/'rough-raw.png').convert('RGB'))
validc=color.max(axis=2)>0;color,nc=fill(color,validc)
v=normal.astype(np.float32)*2/255-1;vl=np.linalg.norm(v,axis=2);validn=(normal[:,:,2]>=128)&(vl>.68)&(vl<1.36)
normal,nn=fill(normal,validn)
r=rough[:,:,0];assert np.max(abs(rough.astype(int)-r[:,:,None].astype(int)))<=1
r,nr=fill(r,r>0);mr=np.zeros((*r.shape,3),dtype=np.uint8);mr[:,:,0]=255;mr[:,:,1]=r
imgs={'base-color.png':color,'normal.png':normal,'metallic-roughness.png':mr}
rows={}
for name,data in imgs.items():
 p=pd/name;Image.fromarray(data,'RGB').save(p,optimize=True);assert np.array_equal(np.asarray(Image.open(p).convert('RGB')),data)
 rows[name]={'sha256':sha(p),'bytes':p.stat().st_size,'size_px':list(data.shape[:2][::-1]),'format':'lossless RGB PNG','colorspace':'sRGB' if name=='base-color.png' else 'linear Non-Color'}
proof['portable_maps']=rows;proof['invalid_texels_dilated_only_counts']={'color':nc,'normal':nn,'roughness':nr};proof['actual_total_new_texture_bytes']=sum(row['bytes'] for row in rows.values())
(o/'bake-proof.json').write_text(json.dumps(proof,indent=2))
print(json.dumps(rows,indent=2), 'total',proof['actual_total_new_texture_bytes'])
