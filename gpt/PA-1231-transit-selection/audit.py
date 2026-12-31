"""Read-only independent asset-selection audit. Only static art, no runtime or simulation."""
from pathlib import Path
from PIL import Image,ImageDraw
import json,struct,zipfile,hashlib,io,numpy as np
R=Path(__file__).resolve().parent;src=R.parent/'PA-1231-transit-vehicles'
sha=lambda b:hashlib.sha256(b).hexdigest()
index=json.loads((src/'交付模型索引-v2.json').read_text())
verification=json.loads((src/'verification.json').read_text())
renders=json.loads((src/'render-inventory-v2.json').read_text())
archive_checked=[];gdata={}
for a in index:
 p=src/a['file'];assert p.stat().st_size==a['bytes'] and sha(p.read_bytes())==a['sha256']
 with zipfile.ZipFile(p) as z:
  assert z.testzip() is None and len(z.infolist())==a['crc_members']
  lic=z.read('sources/asia-LICENSE').decode();credits=z.read('sources/asia-CREDITS.md').decode()
  assert 'Attribution 4.0 International' in lic and 'made in this project' in credits and 'Vehicles' in credits and 'CC BY 4.0' in credits
  for fn in z.namelist():
   if fn.endswith('.glb'):
    b=z.read(fn);assert sha(b)==verification['models'][Path(fn).name]['sha256'];gdata[Path(fn).name]=b
 archive_checked.append(a)
assert len(gdata)==4
for a in renders:
 p=src/a['path'];b=p.read_bytes();assert len(b)==a['bytes'] and sha(b)==a['sha256']
 im=Image.open(io.BytesIO(b));im.verify();assert Image.open(io.BytesIO(b)).size==(1120,700)
def parse(b):
 magic,v,total,l,kind=struct.unpack('<4sIII4s',b[:20]);assert magic==b'glTF' and v==2 and total==len(b) and kind==b'JSON'
 j=json.loads(b[20:20+l]);bn,btype=struct.unpack_from('<I4s',b,20+l);assert btype==b'BIN\x00'
 return j,memoryview(b)[28+l:28+l+bn]
def bytes_view(j,b,v):
 a=j['bufferViews'][v];off=a.get('byteOffset',0);return bytes(b[off:off+a['byteLength']])
def img_for(j,i):return j['textures'][i]['source']
def material(j,m,images):
 d=j['materials'][m];p=d.get('pbrMetallicRoughness',{})
 get=lambda k:images[img_for(j,p[k]['index'])]['name'] if k in p else None
 norm=d.get('normalTexture')
 return {'name':d['name'],'alpha':d.get('alphaMode','OPAQUE'),'base_image':get('baseColorTexture'),'base_factor':p.get('baseColorFactor',[1,1,1,1]),'orm_image':get('metallicRoughnessTexture'),'roughness_factor':p.get('roughnessFactor',1),'metallic_factor':p.get('metallicFactor',1),'normal_image':images[img_for(j,norm['index'])]['name'] if norm else None}
def accessor(j,b,i):
 a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];dt={5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']]
 n={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']];sz=np.dtype(dt).itemsize
 return np.ndarray((a['count'],n),dtype=dt,buffer=b,offset=v.get('byteOffset',0)+a.get('byteOffset',0),strides=(v.get('byteStride',n*sz),sz)).copy()
res={}
for name,b in sorted(gdata.items()):
 j,bin=parse(b);assert not j.get('animations') and not j.get('cameras') and not j.get('skins')
 assert all('uri' not in p for p in j['buffers']+j.get('images',[]))
 ex=j['asset']['extras'];assert 'PandhuWibowo' in ex['attribution'] and ex['license']=='https://creativecommons.org/licenses/by/4.0/' and ex['staticArtOnly']
 images=[]
 for x in j.get('images',[]):
  by=bytes_view(j,bin,x['bufferView']);im=Image.open(io.BytesIO(by));im.verify();im=Image.open(io.BytesIO(by))
  q={'name':x.get('name',''),'bytes':len(by),'sha256':sha(by),'format':im.format,'dimensions':list(im.size),'mode':im.mode}
  if im.mode=='RGBA':q['alpha_range']=list(im.getchannel('A').getextrema())
  images.append(q)
 assert len(images)==verification['models'][name]['embedded_images']
 wheel=[n for n in j['nodes'] if 'wheel_' in n.get('name','')]
 assert len(wheel)==4
 triangles=0
 for n in j['nodes']:
  if 'mesh' not in n:continue
  for p in j['meshes'][n['mesh']]['primitives']:
   assert p.get('mode',4)==4
   triangles+=(j['accessors'][p['indices']]['count'] if 'indices' in p else j['accessors'][p['attributes']['POSITION']]['count'])//3
 assert triangles==verification['models'][name]['triangles']
 mat_ids=sorted({p['material'] for n in wheel for p in j['meshes'][n['mesh']]['primitives']})
 glass_ids=[i for i,p in enumerate(j['materials']) if p['name'].endswith(('city_bus_clear','bus_glass','angkot_glass'))]
 assert len(glass_ids)==1
 glass=material(j,glass_ids[0],images);assert glass['alpha']=='BLEND'
 wheels=[material(j,m,images) for m in mat_ids];assert all(m['alpha']=='OPAQUE' for m in wheels)
 row={'asset':name,'triangles':triangles,'embedded_images':images,'images_count':len(images),'material_count':len(j['materials']),'glass':glass,'wheel_materials':wheels,'wheel_nodes':len(wheel),'external_uris':0,'source':ex['source'],'license':ex['license'],'source_archive_hash':sha(b)}
 # Bus near wheel mesh uses a shared original atlas. Verify actual wheel UV
 # triangles against the specific printed regions redacted in the body atlas.
 if name=='Harbor-Teal-City-Bus-LOD0.glb':
  mid=next(m for m in mat_ids if j['materials'][m]['name'].endswith('city_bus_main.001'))
  d=j['materials'][mid]['pbrMetallicRoughness']['baseColorTexture'];ii=img_for(j,d['index']);im=images[ii]
  w,h=im['dimensions'];mask=Image.new('1',(w,h),0);draw=ImageDraw.Draw(mask)
  nt=0
  for n in wheel:
   for p in j['meshes'][n['mesh']]['primitives']:
    if p['material']!=mid:continue
    uv=accessor(j,bin,p['attributes'][f"TEXCOORD_{d.get('texCoord',0)}"])
    ids=accessor(j,bin,p['indices']).ravel().reshape(-1,3)
    nt+=len(ids)
    for a in uv[ids]:
     draw.polygon([(float(x*w),float(y*h)) for x,y in a],fill=1)
  ink=Image.new('1',(w,h),0);dr=ImageDraw.Draw(ink)
  rects=[(220,313,250,414),(373,429,398,534),(286,342,336,449),(503,378,515,439),(617,567,630,627)]
  for r in rects:dr.rectangle((r[0]*w/640,r[1]*h/640,r[2]*w/640,r[3]*h/640),fill=1)
  a=np.array(mask,dtype=bool);c=np.array(ink,dtype=bool)
  row['original_shared_atlas_audit']={'image':im,'wheel_triangle_instances':nt,'wheel_atlas_covered_pixels':int(a.sum()),'body_logo_plate_region_pixels':int(c.sum()),'wheel_coverage_overlap_pixels':int((a&c).sum()),'scope':'Rasterizes wheel UV coverage against the prior explicit redaction rectangles; tests these regions only, not all possible image markings. Atlas pixels remain embedded.'}
 res[name]=row
# Same V2 repaired glass maps are exact both levels, not just similar colors.
a=res['Sage-Cream-Microvan-LOD0.glb'];b=res['Sage-Cream-Microvan-LOD1.glb']
img=lambda row,n:next(x for x in row['embedded_images'] if x['name']==n)
glass_hash=img(a,a['glass']['base_image'])['sha256']
assert glass_hash==img(b,b['glass']['base_image'])['sha256']=='a15195f0e9b735026670ea9eca70baa9c86c2cb8ee7aa730d8ac3cef78117dfa'
assert a['wheel_materials'][0]['normal_image']==b['wheel_materials'][0]['normal_image']=='wheel_normal'
out={'source':'Existing PA60 original archive(s); no files changed; no rendering, no new asset created.','archives_verified':archive_checked,'render_files_verified':renders,'artifact_review':res,'V2_glass_same_sha256':glass_hash,'prior_geometry_report_reference':'PA60 verification.json; old measured 8 tire contacts 3.00–3.02mm and no overlap; not re-run for this lightweight audit','counts':'2 models, 4 static GLBs; PA68 is not additional model count.'}
(R/'复核结果.json').write_text(json.dumps(out,ensure_ascii=False,indent=2))
print('PASS archives',len(index),'GLBs',len(res),'renders',len(renders))
for n,x in res.items(): print(n,x['triangles'],x['images_count'],x['glass']['base_image'],[m['name'] for m in x['wheel_materials']],x.get('original_shared_atlas_audit'))
