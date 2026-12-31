import json,struct,hashlib,copy,io
from pathlib import Path
import numpy as np
from scipy.ndimage import distance_transform_edt
from PIL import Image
w=Path(__file__).resolve().parent;o=w.parent;root=o.parent
base=root/'PA-61-winter-ridge';old=base/'Slate-Needle-art-proxy.glb';native=base/'Slate-Needle-final.blend'
oldqa=json.loads((base/'QA.json').read_text())
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(old)==oldqa['glb_sha256'] and sha(native)==oldqa['native_sha256']
rawrows=json.loads((o/'raw-bakes.json').read_text());assert len(rawrows)==18
src={ (r['key'],r['role']):r for r in rawrows}
for r in rawrows:assert sha(w/'baked'/r['raw_file'])==r['raw_sha256']
maps=w/'portable';maps.mkdir(exist_ok=True)
def fill_invalid(data,valid):
 if valid.all():return data,0
 assert valid.any()
 ix=distance_transform_edt(~valid,return_distances=False,return_indices=True)
 n=data.copy();bad=~valid
 if data.ndim==2:n[bad]=data[ix[0][bad],ix[1][bad]]
 else:n[bad,:]=data[ix[0][bad],ix[1][bad],:]
 return n,int(bad.sum())
maprows=[]
for k in sorted({a['key'] for a in rawrows}):
 rn=w/'baked'/src[k,'normal']['raw_file'];rr=w/'baked'/src[k,'rough']['raw_file']
 nor=np.asarray(Image.open(rn).convert('RGB'),dtype=np.uint8)
 rough=np.asarray(Image.open(rr).convert('RGB'),dtype=np.uint8)
 # A valid tangent normal is non-black with positive hemisphere Z. Dilation repairs unbaked pixels only.
 v=nor.astype(np.float32)*(2/255)-1;length=np.linalg.norm(v,axis=2);valid=(nor[:,:,2]>=128)&(length>.68)&(length<1.36)
 normal,nfill=fill_invalid(nor,valid)
 tangent_normals=normal.astype(np.float32)*(2/255)-1
 vectors=tangent_normals/np.maximum(1e-7,np.linalg.norm(tangent_normals,axis=2,keepdims=True))
 dev=np.degrees(np.arccos(np.clip(vectors[:,:,2],-1,1)))
 # Valid original RGB bytes are untouched. Store lossless PNG, no color profile or gamma transform.
 npth=maps/(k+'-normal.png');Image.fromarray(normal,'RGB').save(npth,optimize=True)
 vrough=rough[:,:,0];assert np.max(np.abs(rough.astype(int)-vrough[:,:,None].astype(int)))<=1
 rfilled,rfill=fill_invalid(vrough,vrough>0)
 mr=np.zeros((*vrough.shape,3),dtype=np.uint8);mr[:,:,0]=255;mr[:,:,1]=rfilled;mr[:,:,2]=0
 rpth=maps/(k+'-metallic-roughness.png');Image.fromarray(mr,'RGB').save(rpth,optimize=True)
 check=np.asarray(Image.open(rpth).convert('RGB'));assert np.array_equal(check,mr)
 assert np.array_equal(np.asarray(Image.open(npth).convert('RGB')),normal)
 assert np.array_equal(normal[valid],nor[valid])
 assert np.array_equal(rfilled[vrough>0],vrough[vrough>0])
 maprows.append({'key':k,'normal_file':npth.name,'normal_sha':sha(npth),'normal_size_bytes':npth.stat().st_size,'normal_px':list(normal.shape[:2][::-1]),'normal_valid_pixels_exact':True,'normal_unbaked_pixels_dilated':nfill,'normal_median_direction_from_flat_deg':round(float(np.median(dev)),4),'normal_p95_direction_from_flat_deg':round(float(np.quantile(dev,.95)),4),'roughness_file':rpth.name,'roughness_sha':sha(rpth),'roughness_size_bytes':rpth.stat().st_size,'roughness_px':list(rfilled.shape[::-1]),'roughness_valid_samples_exact':True,'roughness_unbaked_pixels_dilated':rfill,'roughness_green_minmax_0_to_255':[int(rfilled.min()),int(rfilled.max())],'roughness_green_std':round(float(rfilled.std()),4),'metallic_blue_byte_all_zero':True})
print('MAPS',sum(r['normal_size_bytes']+r['roughness_size_bytes'] for r in maprows),flush=True)
# Keep original binary and geometry/accessor/node/image bytes intact. Only append image payloads and texture references.
blob=old.read_bytes();magic,ver,total=struct.unpack_from('<4sII',blob);assert magic==b'glTF' and ver==2 and total==len(blob)
jl,typ=struct.unpack_from('<I4s',blob,12);assert typ==b'JSON';j0=json.loads(blob[20:20+jl])
bl,typ=struct.unpack_from('<I4s',blob,20+jl);assert typ==b'BIN\0';origbin=blob[28+jl:28+jl+bl]
assert len(origbin)==bl and j0['buffers'][0]['byteLength']<=bl
j=copy.deepcopy(j0);binary=bytearray(origbin);maps_by_key={r['key']:r for r in maprows}
def append_tex(path,name):
 while len(binary)%4:binary.append(0)
 start=len(binary);data=path.read_bytes();binary.extend(data)
 viewidx=len(j['bufferViews']);j['bufferViews'].append({'buffer':0,'byteOffset':start,'byteLength':len(data)})
 imageidx=len(j['images']);j['images'].append({'bufferView':viewidx,'mimeType':'image/png','name':name})
 texidx=len(j['textures']);j['textures'].append({'sampler':0,'source':imageidx,'name':name})
 return texidx
for mat in j['materials']:
 key=mat['name'].split(' | ')[0];r=maps_by_key[key]
 ni=append_tex(maps/r['normal_file'],key+' | tangent normal OpenGL +Y')
 mi=append_tex(maps/r['roughness_file'],key+' | metallic roughness linear G rough B zero')
 mat['normalTexture']={'index':ni,'texCoord':0,'scale':1.0}
 mat['pbrMetallicRoughness']['metallicRoughnessTexture']={'index':mi,'texCoord':0}
 mat['pbrMetallicRoughness']['metallicFactor']=0.0;mat['pbrMetallicRoughness']['roughnessFactor']=1.0
 r['material_name']=mat['name'];r['normal_texture_index']=ni;r['metallic_roughness_texture_index']=mi
# Retain all original mesh, node and accessor structures; source texture payload and sampling unchanged.
assert j['nodes']==j0['nodes'] and j['meshes']==j0['meshes'] and j['accessors']==j0['accessors']
assert j['bufferViews'][:len(j0['bufferViews'])]==j0['bufferViews'] and j['images'][:len(j0['images'])]==j0['images'] and j['textures'][:len(j0['textures'])]==j0['textures']
assert bytes(binary[:len(origbin)])==origbin
while len(binary)%4:binary.append(0)
j['buffers'][0]['byteLength']=len(binary);j['asset']['generator']='Original PA61 Blender glTF; static art PBR channel extension only'
jb=json.dumps(j,ensure_ascii=False,separators=(',',':')).encode()
while len(jb)%4:jb+=b' '
result=struct.pack('<4sII',b'glTF',2,12+8+len(jb)+8+len(binary))+struct.pack('<I4s',len(jb),b'JSON')+jb+struct.pack('<I4s',len(binary),b'BIN\0')+binary
out=o/'Slate-Needle-PBR-art.glb';out.write_bytes(result)
report={'old_native_sha256':sha(native),'old_color_proxy_sha256':sha(old),'new_glb_sha256':sha(out),'new_glb_bytes':out.stat().st_size,'original_glb_bytes':old.stat().st_size,'original_BIN_prefix_bytes_exact':len(origbin),'original_BIN_prefix_sha256':hashlib.sha256(origbin).hexdigest(),'original_meshes_nodes_accessors_bufferViews_albedo_image_texture_payloads_unchanged':True,'new_images':len(j['images'])-len(j0['images']),'embedded_images_total':len(j['images']),'new_materials_count':len(j['materials']),'maps':maprows,'tangent_convention':'Blender tangent space POS_X POS_Y POS_Z; linear normal maps OpenGL +Y; glTF viewers use UV-derived tangents because original geometry does not contain TANGENT attributes; no alteration to geometry','roughness_convention':'Linear G channel actual artist material roughness bake; B=0 metallic R=255 neutral. Original roughnessFactor .84 replaced with 1.0 so texture controls roughness, metallicFactor=0.0 kept.'}
(o/'patch-validation.json').write_text(json.dumps(report,indent=2,ensure_ascii=False))
print('GLB',out.stat().st_size,sha(out),flush=True)
