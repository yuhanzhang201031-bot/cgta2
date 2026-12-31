from pathlib import Path
import bpy,json,hashlib,struct,numpy as np
from mathutils import Vector
P=Path(__file__).resolve().parent;root=P.parent
models={
 'bus':{'label':'Harbor Teal city bus (PA76 near, PA60 far)','near':root/'PA-1231-bus-wheel-occlusion/Harbor-Teal-City-Bus-LOD0-PA76.glb','far':root/'PA-1231-transit-vehicles/models/Harbor-Teal-City-Bus-LOD1.glb','author':'PandhuWibowo','license':'CC BY 4.0'},
 'cargo':{'label':'Slate Parcel closed cargo van (PA116)','near':root/'PA-1231-cargo-van/Slate-Parcel-LOD0.glb','far':root/'PA-1231-cargo-van/Slate-Parcel-LOD1.glb','author':'Patrick Li','license':'MIT'},
 'micro':{'label':'Sage Cream micro passenger van (PA60 V2)','near':root/'PA-1231-transit-vehicles/models/Sage-Cream-Microvan-LOD0.glb','far':root/'PA-1231-transit-vehicles/models/Sage-Cream-Microvan-LOD1.glb','author':'PandhuWibowo','license':'CC BY 4.0'}
}
expected={
 'bus':{'near':'154efc0a05ef216e862cda7ecccbd8568205269865d653c1d6b0e66b2820f773','far':'2c9dc1f2f877656fa24fdde65a5d7fbc2f3c3abcd68e34c658d262e4d64d2f9f'},
 'cargo':{'near':'cee3ab40f10a311e33bea7628a8b33ea44bf5865c400614b6894826f26b98ba6','far':'a08be09fcff7b226bf0883e08cc20756c5bf89d64877eae61aa68519000ccb6f'},
 'micro':{'near':'937a5d2a72bfd008cdbacebe9549dbafbb99665fc033de0dbd824517de2b6eae','far':'fcc091bd51975d186fd07d8d66fdd6f0e88ee74d81b1367ed432266416e1d355'}}
def meta(p):
 b=p.read_bytes();n=struct.unpack_from('<I',b,12)[0];j=json.loads(b[20:20+n]);bin=b[28+n:];images={}
 for i,im in enumerate(j.get('images',[])):
  if 'bufferView' in im:
   bv=j['bufferViews'][im['bufferView']];off=bv.get('byteOffset',0);ibb=bin[off:off+bv['byteLength']]
   images[f'{i}:{im.get("name","image")}']={'bytes':len(ibb),'sha256':hashlib.sha256(ibb).hexdigest(),'mime':im.get('mimeType')}
 mats=[]
 for i,m in enumerate(j.get('materials',[])):
  def im_for(tex):
   if not tex:return None
   t=j['textures'][tex['index']];idx=t.get('source');return (j['images'][idx].get('name') or f'image_{idx}') if idx is not None else None
  pm=m.get('pbrMetallicRoughness',{})
  mats.append({'index':i,'name':m.get('name'),'alpha_mode':m.get('alphaMode','OPAQUE'),'base_alpha':pm.get('baseColorFactor',[1,1,1,1])[3],'base_color':pm.get('baseColorFactor'),'base_image':im_for(pm.get('baseColorTexture')),'roughness_image':im_for(pm.get('metallicRoughnessTexture')),'normal_image':im_for(m.get('normalTexture')),'emissive_image':im_for(m.get('emissiveTexture'))})
 return {'sha256':hashlib.sha256(b).hexdigest(),'bytes':len(b),'images':images,'material_count':len(mats),'materials':mats,'external_uris':[v['uri'] for v in j.get('images',[])+j.get('buffers',[]) if 'uri' in v and not v['uri'].startswith('data:')],'animations':len(j.get('animations',[])),'skins':len(j.get('skins',[])),'cameras':len(j.get('cameras',[])),'required_ext':j.get('extensionsRequired',[]),'meshopt': 'EXT_meshopt_compression' in j.get('extensionsUsed',[])}
def geom(p,kind):
 bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(p))
 obs=[o for o in bpy.context.scene.objects if o.type=='MESH'];minv=np.ones(3)*1e20;maxv=-minv;tri=0;wheels=[];mats_used=[]
 for o in obs:
  o.data.calc_loop_triangles();tri+=len(o.data.loop_triangles);coords=np.empty(len(o.data.vertices)*3,dtype='float32');o.data.vertices.foreach_get('co',coords);coords=coords.reshape((-1,3));mx=np.array(o.matrix_world,dtype=np.float64);p=coords@mx[:3,:3].T+mx[:3,3];lo=p.min(0);hi=p.max(0);minv=np.minimum(minv,lo);maxv=np.maximum(maxv,hi)
  mnames=[m.name for m in o.data.materials];name=o.name
  wheel=(kind=='cargo' and 'Wheel' in name and 'Tyre' in name) or (kind in ('micro','bus') and 'wheel_' in name.lower())
  if wheel:wheels.append({'name':name,'bottom_z':float(lo[2]),'bounds':[lo.tolist(),hi.tolist()],'materials':mnames})
  mats_used.extend(mnames)
 return {'mesh_count':len(obs),'triangles':tri,'bounds':[minv.tolist(),maxv.tolist()],'dimensions':(maxv-minv).tolist(),'wheel_contacts':wheels,'used_material_names':sorted(set(mats_used))}
result={}
for k,x in models.items():
 row={key:x[key] for key in ['label','author','license']}
 for l in ['near','far']:
  p=x[l];m=meta(p);g=geom(p,k);assert m['sha256']==expected[k][l];assert not m['external_uris'] and not m['animations'] and not m['skins'] and not m['cameras']
  assert len(g['wheel_contacts'])==4 and max(abs(w['bottom_z']) for w in g['wheel_contacts'])<.0001
  row[l]={'file':p.name,'source_dir':p.parent.name,'archive_hash_match_expected':True,'metadata':m,'geometry':g}
  print(k,l,g['triangles'],g['dimensions'],len(m['images']),m['material_count'])
 a=row['near']['geometry'];b=row['far']['geometry'];row['near_far']={'max_dimension_delta_art_units':float(max(abs(x-y) for x,y in zip(a['dimensions'],b['dimensions']))),'max_bbox_delta_art_units':max(abs(a['bounds'][i][j]-b['bounds'][i][j]) for i in range(2) for j in range(3)),'triangle_reduction_pct':100*(1-b['triangles']/a['triangles']),'byte_reduction_pct':100*(1-row['far']['metadata']['bytes']/row['near']['metadata']['bytes'])}
 result[k]=row
(P/'actual-model-audit.json').write_text(json.dumps(result,ensure_ascii=False,indent=2));print('AUDIT_PASS')
