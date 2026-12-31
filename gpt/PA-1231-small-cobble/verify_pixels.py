from pathlib import Path
from PIL import Image
import numpy as np,json,struct,io,hashlib
P=Path(__file__).resolve().parent;raw=(P/'PA117-WetCobble-SingleTile.glb').read_bytes();l=struct.unpack_from('<I',raw,12)[0];doc=json.loads(raw[20:20+l]);buf=raw[20+l+8:]
p=next(i for i in doc['images'] if i['name']=='damp-roughness');v=doc['bufferViews'][p['bufferView']];b=v.get('byteOffset',0);img=np.asarray(Image.open(io.BytesIO(buf[b:b+v['byteLength']])).convert('RGB'))
wet=np.asarray(Image.open(P/'derived/damp-roughness.png').convert('L'))
diff=np.abs(img[:,:,1].astype(float)-wet.astype(float));assert diff.max()==0
r={'exported_metallic_roughness_texture_green_equals_wet_source_pixel_bytes':True,'green_channel_max_abs_diff':float(diff.max()),'packed_metallic_blue_minmax':[int(img[:,:,2].min()),int(img[:,:,2].max())]}
(P/'pixel-verify.json').write_text(json.dumps(r,indent=2)+'\n');print(r)
