"""Retouch only existing fictional window lettering on a licensed decorative asset."""
from pathlib import Path
import json,struct,io,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter,binary_dilation
R=Path(__file__).resolve().parent
b=(R/'sources/angkot_hero_1k.glb').read_bytes();l=struct.unpack_from('<I',b,12)[0];j=json.loads(b[20:20+l]);im=next(i for i in j['images'] if i['name']=='glass_color');v=j['bufferViews'][im['bufferView']];off=28+l+v.get('byteOffset',0)
a=np.array(Image.open(io.BytesIO(b[off:off+v['byteLength']])).convert('RGBA')).astype(float)
# Clone analogous neighboring sections of the same window graphic, avoiding
# any change to the physical shape or surface structure; include alpha.
for (x1,y1,x2,y2),(sx,sy) in [((311,292,386,330),(311,334)),((356,419,436,461),(356,461)),((253,468,288,495),(230,435)),((6,477,42,498),(44,477))]:
 patch=a[sy:sy+y2-y1,sx:sx+x2-x1].copy()
 q=a[y1:y2,x1:x2,:3];r,g,b=q.transpose(2,0,1)
 ink=(np.min(q,2)>140)|((r>148)&(r-g>38)&(r-b>30))|((r>150)&(g>125)&(r-b>55))
 mask=gaussian_filter(binary_dilation(ink,iterations=2).astype(float),.80)[:,:,None]
 a[y1:y2,x1:x2]=a[y1:y2,x1:x2]*(1-mask)+patch*mask
Image.fromarray(np.round(a).astype(np.uint8),'RGBA').save(R/'texture/angkot-hero-glass-color.png')
