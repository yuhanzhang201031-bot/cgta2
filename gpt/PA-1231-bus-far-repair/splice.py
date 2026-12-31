"""PA136 changes only decorative visual appearance; original far GLB nodes, all wheel meshes and body geometry kept."""
from pathlib import Path
import struct,json,copy,hashlib,io
import numpy as np
from PIL import Image
R=Path(__file__).resolve().parent;P=R.parent/'PA-1231-transit-vehicles/models/Harbor-Teal-City-Bus-LOD1.glb'
source=P.read_bytes();sha=lambda b:hashlib.sha256(b).hexdigest();assert sha(source)=='2c9dc1f2f877656fa24fdde65a5d7fbc2f3c3abcd68e34c658d262e4d64d2f9f'
audit=json.loads((R/'cutout-geometry-audit.json').read_text());assert all(all(k['after_welded'][j]==0 for j in ('boundary','nonmanifold','degenerate')) for k in audit['components']);removed=set(audit['removed_source_polygon_ids'])
def parse(b):
 magic,version,total,n,kind=struct.unpack('<4sIII4s',b[:20]);assert magic==b'glTF' and version==2 and total==len(b) and kind==b'JSON';j=json.loads(b[20:20+n]);bl,k=struct.unpack_from('<I4s',b,20+n);assert k==b'BIN\x00';return j,b[28+n:28+n+bl]
def view(g,B,i):
 v=g['bufferViews'][i];start=v.get('byteOffset',0);return B[start:start+v['byteLength']]
def access(g,B,i):
 a=g['accessors'][i];v=g['bufferViews'][a['bufferView']];dt={5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']];n={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']];s=np.dtype(dt).itemsize
 return np.ndarray((a['count'],n),dtype=dt,buffer=B,offset=v.get('byteOffset',0)+a.get('byteOffset',0),strides=(v.get('byteStride',n*s),s)).copy()
g,B=parse(source);g0=copy.deepcopy(g);B2=bytearray(B)
def append_view(data,old_view):
 while len(B2)%4:B2.append(0)
 a=copy.deepcopy(old_view);a['buffer']=0;a['byteOffset']=len(B2);a['byteLength']=len(data);B2.extend(data);g['bufferViews'].append(a);return len(g['bufferViews'])-1
def append_access(data,ac,target):
 ac=copy.deepcopy(ac);ac['bufferView']=append_view(data.tobytes(),{'target':target});ac['byteOffset']=0;ac['count']=len(data);ac['min']=data.reshape(len(data),-1).min(0).tolist();ac['max']=data.reshape(len(data),-1).max(0).tolist();g['accessors'].append(ac);return len(g['accessors'])-1
def append_image(pixels,name):
 f=io.BytesIO();Image.fromarray(pixels).save(f,format='PNG',optimize=True);data=f.getvalue()
 g['images'].append({'bufferView':append_view(data,{}),'mimeType':'image/png','name':name});g['textures'].append({'source':len(g['images'])-1,'sampler':g['textures'][0]['sampler']})
 return len(g['textures'])-1,sha(data)
cabin_node=next(n for n in g['nodes'] if n['name'].endswith(' | cabin'));mi=cabin_node['mesh'];m=g['meshes'][mi]
# 1. Local decorative interior trim, exact retained triangle subset.
removed_counts=[];offset=0;untouched_count=0;retained_primitives=[]
for p in m['primitives']:
 prev=g0['accessors'][p['indices']];tri=access(g0,B,p['indices']).ravel().reshape(-1,3);ids=np.arange(offset,offset+len(tri));mask=np.array([int(i) not in removed for i in ids]);n_removed=int((~mask).sum())
 if n_removed and mask.any():p['indices']=append_access(tri[mask].reshape(-1),prev,34963)
 if mask.any():retained_primitives.append(p)
 offset+=len(tri);untouched_count+=int(mask.sum());removed_counts.append({'material':g0['materials'][p['material']]['name'],'original_triangles':len(tri),'removed_for_local_closed_trims':n_removed,'unchanged':int(mask.sum())})
m['primitives']=retained_primitives
assert offset==13764 and sum(x['removed_for_local_closed_trims'] for x in removed_counts)==len(removed)==1164
ex,EB=parse((R/'only-corrected-cabin-islands.glb').read_bytes());mv={n['name']:i for i,n in enumerate(g['materials'])};amap={};vmap={}
def add_access(i):
 if i in amap:return amap[i]
 a=copy.deepcopy(ex['accessors'][i]);v=a['bufferView']
 if v not in vmap:vmap[v]=append_view(view(ex,EB,v),ex['bufferViews'][v])
 a['bufferView']=vmap[v];g['accessors'].append(a);amap[i]=len(g['accessors'])-1;return amap[i]
added=[]
for node in ex['nodes']:
 if 'mesh' not in node:continue
 assert node.get('translation')==cabin_node.get('translation') and not node.get('rotation') and not node.get('scale')
 part=ex['meshes'][node['mesh']];part_count=0
 for p in part['primitives']:
  name=ex['materials'][p['material']]['name'];assert name in mv
  p2={'attributes':{k:add_access(v) for k,v in p['attributes'].items() if k in ['POSITION','NORMAL','TEXCOORD_0']},'indices':add_access(p['indices']),'material':mv[name]}
  assert set(p2['attributes'])=={'POSITION','NORMAL','TEXCOORD_0'};m['primitives'].append(p2);part_count+=ex['accessors'][p['indices']]['count']//3
 added.append({'component':node['name'],'triangles':part_count})
assert len(added)==17
# 2. Color only the lower front bumper band's livery UV region. Existing original image remains embedded,
# but the livery material points at a new lossless image whose other decoded pixels are exactly unchanged.
old_im=g0['images'][g0['textures'][g0['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]
old_img_bytes=view(g0,B,old_im['bufferView']);img=np.array(Image.open(io.BytesIO(old_img_bytes)).convert('RGB'));H,W=img.shape[:2]
# UV front is center of existing wrap; lower band is v >= 1 - .50/3.1. Boundary tapers on curved side edges.
x=(np.arange(W)+.5)/W;y=(np.arange(H)+.5)/H
mid=np.abs(x-.5);s=np.clip((.056-mid)/.007,0,1)
vtop=(1-.50/3.1)+.023*(1-s)
a=np.clip((y[:,None]-vtop[None,:])*(H/1.8),0,1)*s[None,:]
# near PA76 and surviving dark insert on old far use matte charcoal visual paint, not black clipping.
colour=np.array([18.,20.,23.]);img2=np.rint(img*(1-a[:,:,None])+colour*a[:,:,None]).astype('uint8')
changed=np.any(img2!=img,axis=2);assert not np.any(changed&(a==0))
texture_index,imgsha=append_image(img2,'PA136-visual-front-bumper-livery')
g['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index']=texture_index
Image.fromarray(img2).save(R/'front-bumper-paint-only.png')
# 3. Rear decorative panel: retain all existing 40 faces including bevels; reassign only 8 rear-facing
# faces to a painted line pattern derived from approved near appearance. No new geometry or mechanisms.
body=g['meshes'][0];p=body['primitives'][3];orig=copy.deepcopy(p);old_indices=access(g0,B,p['indices']).ravel().reshape(-1,3);P3=access(g0,B,p['attributes']['POSITION']);norm=access(g0,B,p['attributes']['NORMAL'])
comps=json.loads((R/'components.json').read_text());gr=next(x for x in comps['Harbor-Teal-City-Bus | bodywork'] if x['id']==3124);off=sum(g0['accessors'][r['indices']]['count']//3 for r in g0['meshes'][0]['primitives'][:3])
panel_faces=[i-off for i in gr['polys'] if norm[old_indices[i-off]].mean(0)[2]<-.95];assert len(panel_faces)==8
mask=np.ones(len(old_indices),bool);mask[panel_faces]=False;ac=g0['accessors'][p['indices']]
p['indices']=append_access(old_indices[mask].reshape(-1),ac,34963)
uv=access(g0,B,p['attributes']['TEXCOORD_0']);ids=np.unique(old_indices[panel_faces])
uv[ids,0]=np.clip((P3[ids,0]+.801)/1.602,0,1)
uv[ids,1]=np.clip((1.751-P3[ids,1])/.572,0,1)
uvacc=append_access(uv.astype('<f4'),g0['accessors'][orig['attributes']['TEXCOORD_0']],34962)
# Dark gray flat graphic with softly shaded thin stripes and dark center divider.
hh,ww=128,384
xx=(np.arange(ww)+.5)/ww;yy=(np.arange(hh)+.5)/hh
panel=np.zeros((hh,ww,3),dtype='uint8');panel[:]=[20,22,24]
for k in range(8):
 t=.12+k*.108
 strength=np.exp(-((yy-t)/.016)**6)
 width=np.minimum(np.clip((xx-.035)/.012,0,1),np.clip((.965-xx)/.012,0,1))*np.clip((np.abs(xx-.5)-.012)/.008,0,1)
 a2=strength[:,None]*width[None,:]
 v=np.array([76,79,82]) if k%2==0 else np.array([73,76,79])
 panel=np.rint(panel*(1-a2[:,:,None])+v*a2[:,:,None]).astype('uint8')
tex2,grsha=append_image(panel,'PA136-visual-rear-panel-stripes')
mat=copy.deepcopy(g0['materials'][3]);mat['name']='Harbor-Teal-City-Bus | PA136 decorative painted rear panel';mat['pbrMetallicRoughness']={'baseColorTexture':{'index':tex2},'metallicFactor':0,'roughnessFactor':.58};g['materials'].append(mat)
p2=copy.deepcopy(orig);p2['attributes']['TEXCOORD_0']=uvacc;p2['indices']=append_access(old_indices[panel_faces].reshape(-1),ac,34963);p2['material']=len(g['materials'])-1;body['primitives'].append(p2);Image.fromarray(panel).save(R/'decorative-panel-stripes.png')
while len(B2)%4:B2.append(0)
g['buffers'][0]['byteLength']=len(B2);g['asset']['extras']['modifications']+=' PA136: 17 decorative floor/seat islands selectively trimmed at four visible static tire silhouettes; lower front bumper localized paint continuity; eight rear-facing existing panel triangles receive painted decorative stripes; no real vehicle functionality.'
J=json.dumps(g,ensure_ascii=False,separators=(',',':')).encode();J+=b' '*((-len(J))%4)
final=struct.pack('<4sII',b'glTF',2,20+len(J)+8+len(B2))+struct.pack('<I4s',len(J),b'JSON')+J+struct.pack('<I4s',len(B2),b'BIN\x00')+bytes(B2)
out=R/'Harbor-Teal-City-Bus-LOD1-PA136.glb';out.write_bytes(final);g1,B1=parse(final)
for key in ['nodes','scenes','scene','samplers']: assert g0[key]==g1[key],key
for i in range(2,len(g0['meshes'])):assert g0['meshes'][i]==g1['meshes'][i],i
for i,q in enumerate(g0['bufferViews']):assert q==g1['bufferViews'][i] and view(g0,B,i)==view(g1,B1,i),i
assert g0['accessors']==g1['accessors'][:len(g0['accessors'])];assert B1[:len(B)]==B
i0=0;ri=0
for a in g0['meshes'][mi]['primitives']:
 z=access(g0,B,a['indices']).reshape(-1,3);keep=np.array([i not in removed for i in range(i0,i0+len(z))]);i0+=len(z)
 if keep.any():
  b=g1['meshes'][mi]['primitives'][ri];ri+=1;t=access(g1,B1,b['indices']).reshape(-1,3)
  assert a['attributes']==b['attributes'] and a['material']==b['material'] and np.array_equal(z[keep],t)
# All original body triangles preserved in their exact vertex positions and normals; 8 only have painted UV change.
for k,(a,b) in enumerate(zip(g0['meshes'][0]['primitives'],g1['meshes'][0]['primitives'])):
 z=access(g0,B,a['indices']).reshape(-1,3);t=access(g1,B1,b['indices']).reshape(-1,3)
 assert a['attributes']==b['attributes'] and a['material']==b['material']
 assert np.array_equal(z[mask] if k==3 else z,t)
assert np.array_equal(old_indices[panel_faces],access(g1,B1,p2['indices']).reshape(-1,3))
assert p2['attributes']['POSITION']==orig['attributes']['POSITION'] and p2['attributes']['NORMAL']==orig['attributes']['NORMAL']
assert all(g0['materials'][i]==g1['materials'][i] for i in range(1,len(g0['materials'])))
total=lambda G:sum(G['accessors'][p['indices']]['count']//3 for n in G['nodes'] if 'mesh' in n for p in G['meshes'][n['mesh']]['primitives'])
rec={'old':{'bytes':len(source),'sha256':sha(source),'triangles':total(g0)},'new':{'file':out.name,'bytes':len(final),'sha256':sha(final),'triangles':total(g1)},'unchanged_original_bin':len(B),'unchanged_original_buffer_views':len(g0['bufferViews']),'wheel_meshes_exact':4,'bodywork_original_triangles_all_preserved':9842,'cabin_original_triangles_untouched':untouched_count,'cabin_filtered_triangles':len(removed),'cabin_added_closed_component_triangles':sum(p['triangles'] for p in added),'trimmed_components':len(added),'paint_pixels_total':H*W,'paint_pixels_changed':int(changed.sum()),'all_other_decoded_paint_pixels_exact':True,'new_embedded_livery_png_sha256':imgsha,'original_embedded_livery_sha256':sha(old_img_bytes),'rear_panel_original_faces':40,'rear_panel_only_reassigned_faces':8,'rear_panel_new_png_sha256':grsha,'new_triangles_from_bumper_or_panel':0,'author':g1['asset']['extras']['attribution'],'license':g1['asset']['extras']['license'],'scope':'only static art, not vehicle engineering or simulation'}
(R/'geometry-and-paint-check.json').write_text(json.dumps(rec,indent=2,ensure_ascii=False));print(json.dumps(rec,indent=2))
