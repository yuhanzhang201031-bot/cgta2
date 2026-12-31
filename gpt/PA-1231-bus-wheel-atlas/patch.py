"""PA72: isolated licensed decorative shared color atlas cleanup, no geometry/material changes."""
from pathlib import Path
import struct,json,hashlib,zipfile,io,copy
import numpy as np
from PIL import Image,ImageDraw
R=Path(__file__).resolve().parent;S=R.parent/'PA-1231-transit-vehicles'
original_zip=S/'PA-1231-PA60-01-Harbor-Teal-City-Bus.zip'
expected_archive='dd79a8d75a30fc83510e832f71629fa2a9d7e37ef16421732e6a9edb20e8a247'
expected_model='dff1d90157270b98dd541c63508a051e3e274bea73266fe4c2a2a643ddb4105a'
sha=lambda b:hashlib.sha256(b).hexdigest()
assert sha(original_zip.read_bytes())==expected_archive
with zipfile.ZipFile(original_zip) as z:
 assert z.testzip() is None
 old=z.read('models/Harbor-Teal-City-Bus-LOD0.glb')
assert sha(old)==expected_model
glass_rects=[(220,313,250,414),(373,429,398,534),(286,342,336,449),(503,378,515,439),(617,567,630,627)]
def parse(b):
 magic,version,length,n,kind=struct.unpack('<4sIII4s',b[:20]);assert magic==b'glTF' and version==2 and length==len(b) and kind==b'JSON'
 j=json.loads(b[20:20+n]);bn,t=struct.unpack_from('<I4s',b,20+n);assert t==b'BIN\x00';return j,b[28+n:28+n+bn]
def bv(j,data,i):
 v=j['bufferViews'][i];o=v.get('byteOffset',0);return data[o:o+v['byteLength']]
g,B=parse(old);g0=copy.deepcopy(g)
clean_idx=next(i for i,x in enumerate(g['images']) if x.get('name')=='city_bus-hero-color');raw_idx=next(i for i,x in enumerate(g['images']) if x.get('name')=='main_color')
raw_v=g['images'][raw_idx]['bufferView'];clean_v=g['images'][clean_idx]['bufferView']
img0=bv(g,B,raw_v);clean=bv(g,B,clean_v)
assert sha(img0)=='4eebb8b27eab2c500b3fffe82ebbac51abc80903c30a6cb2607dad196916b7ae'
a=np.array(Image.open(io.BytesIO(img0)).convert('RGB'));b=np.array(Image.open(io.BytesIO(clean)).convert('RGB'));assert a.shape==b.shape==(1024,1024,3)
out=a.copy();mask=np.zeros(a.shape[:2],dtype=bool);h,w=mask.shape
# Use exactly the existing PA60 cleaned body-image pixels only inside the
# known prior lettering and fictitious plate region rectangles. No global
# recoloring; existing wheel/lamp regions are otherwise pixel-identical.
for r in glass_rects:
 x1,y1,x2,y2=map(int,(r[0]*w/640,r[1]*h/640,r[2]*w/640,r[3]*h/640))
 mask[y1:y2,x1:x2]=True
out[mask]=b[mask]
assert np.array_equal(a[~mask],out[~mask])
buf=io.BytesIO();Image.fromarray(out,'RGB').save(buf,format='PNG',compress_level=9)
patched_image=buf.getvalue();assert np.array_equal(np.array(Image.open(io.BytesIO(patched_image)).convert('RGB')),out)
(R/'wheel-shared-color-clean.png').write_bytes(patched_image)
# Surgical binary splice of this one image buffer; only alignment padding and
# subsequent byte offsets differ. All unrelated bufferView payloads retained.
v=g['bufferViews'][raw_v];start=v['byteOffset'];end=start+((v['byteLength']+3)//4)*4
assert start%4==0 and all(not (i!=raw_v and q.get('byteOffset',0)<end and q.get('byteOffset',0)+q['byteLength']>start) for i,q in enumerate(g['bufferViews']))
assert all(q.get('bufferView')!=raw_v for q in g['accessors'])
replacement=patched_image+b'\x00'*((-len(patched_image))%4);delta=len(replacement)-(end-start)
B2=B[:start]+replacement+B[end:]
v['byteLength']=len(patched_image)
for i,q in enumerate(g['bufferViews']):
 if i!=raw_v and q.get('byteOffset',0)>=end:q['byteOffset']+=delta
g['buffers'][0]['byteLength']=len(B2)
g['images'][raw_idx]['mimeType']='image/png';g['images'][raw_idx]['name']='main_color-shared-cleaned-PA72'
g['asset']['extras']['modifications']+=' PA72: replaced only known printed rectangles of shared decorative image with already approved neutral body-atlas pixels; no mesh or material parameter change.'
JJ=json.dumps(g,ensure_ascii=False,separators=(',',':')).encode();JJ+=b' '*((-len(JJ))%4)
patched=struct.pack('<4sII',b'glTF',2,20+len(JJ)+8+len(B2))+struct.pack('<I4s',len(JJ),b'JSON')+JJ+struct.pack('<I4s',len(B2),b'BIN\x00')+B2
f=R/'Harbor-Teal-City-Bus-LOD0-PA72.glb';f.write_bytes(patched)
g1,bb=parse(f.read_bytes())
for key in ['nodes','meshes','materials','accessors','textures','samplers','scenes','scene','extensionsUsed']:
 assert g0.get(key)==g1.get(key),key
for i in range(len(g0['bufferViews'])):
 if i!=raw_v:assert bv(g0,B,i)==bv(g1,bb,i),i
assert bv(g1,bb,raw_v)==patched_image and img0 not in f.read_bytes()
assert all('uri' not in q for q in g1['buffers']+g1['images'])
assert g1['asset']['copyright']==g0['asset']['copyright']
# Independent UV coverage check for every material that references this
# shared texture (including lenses). The patch changes no pixels outside
# known lettering rectangles. Pixel coverage is conservative rasterization.
def accessor(j,blob,i):
 a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];dt={5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']]
 n={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']];sz=np.dtype(dt).itemsize
 return np.ndarray((a['count'],n),dtype=dt,buffer=blob,offset=v.get('byteOffset',0)+a.get('byteOffset',0),strides=(v.get('byteStride',n*sz),sz)).copy()
change=(a!=out).any(2)
coverage=[]
for mi,m in enumerate(g0['materials']):
 tex=m.get('pbrMetallicRoughness',{}).get('baseColorTexture')
 if not tex or g0['textures'][tex['index']].get('source')!=raw_idx:continue
 ink=Image.new('1',(w,h),0);draw=ImageDraw.Draw(ink);count=0
 for node in g0['nodes']:
  if 'mesh' not in node:continue
  for p in g0['meshes'][node['mesh']]['primitives']:
   if p.get('material')!=mi:continue
   uv=accessor(g0,B,p['attributes'][f'TEXCOORD_{tex.get("texCoord",0)}'])
   ids=accessor(g0,B,p['indices']).ravel().reshape(-1,3);count+=len(ids)
   for aa in uv[ids]:draw.polygon([(float(x*w),float(y*h)) for x,y in aa],fill=1)
 iv=np.array(ink,dtype=bool);coverage.append({'material':m['name'],'triangle_instances':count,'atlas_covered_pixels':int(iv.sum()),'rectangles_overlap_pixels':int((iv&mask).sum()),'actual_changed_pixels_in_uv_coverage':int((iv&change).sum())})
rec={'original_zip':{'filename':original_zip.name,'sha256':expected_archive},'replace_only':'models/Harbor-Teal-City-Bus-LOD0.glb','original_model':{'bytes':len(old),'sha256':expected_model},'patched_model':{'filename':f.name,'bytes':f.stat().st_size,'sha256':sha(patched)},'license':g1['asset']['extras']['license'],'author':g1['asset']['extras']['attribution'],'source':g1['asset']['extras']['source'],'original_shared_atlas':{'sha256':sha(img0),'bytes':len(img0),'view':raw_v},'new_shared_atlas':{'sha256':sha(patched_image),'bytes':len(patched_image),'mode':'RGB PNG','size':[w,h]},'cleaned_body_image_used_for_rectangles':{'sha256':sha(clean),'bytes':len(clean)},'texture_exact_decoded_pixels_outside_rectangles':int((~mask).sum()),'rectangles_pixels':int(mask.sum()),'actual_changed_pixels':int(change.sum()),'buffer_views_byte_identical_except_single_image':len(g1['bufferViews'])-1,'unchanged_json_sections':['nodes','meshes','materials','accessors','textures','samplers','scenes'],'UV_material_coverage':coverage,'no_external_uris':True,'scope':'static art texture change only; no game or render runtime acceptance'}
(R/'修补验证.json').write_text(json.dumps(rec,ensure_ascii=False,indent=2))
im=Image.fromarray(out);im.thumbnail((640,640));im.save(R/'修补后纹理预览.jpg',quality=90)
print(json.dumps(rec,ensure_ascii=False,indent=2))
