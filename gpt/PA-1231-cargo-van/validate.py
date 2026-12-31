import bpy,json,pathlib,hashlib,struct,collections,math
from mathutils import Matrix,Vector
P=pathlib.Path(__file__).resolve().parent
def sh(p):return hashlib.sha256(p.read_bytes()).hexdigest()
q=json.loads((P/'inspect-hero.json').read_text())['bounds'];center=Vector(((q[0][0]+q[1][0])/2,(q[0][1]+q[1][1])/2,q[0][2]));T=Matrix.Rotation(math.pi,4,'Z')@Matrix.Translation(-center)
def canon(name):
 while len(name)>4 and name[-4]=='.' and name[-3:].isdigit():name=name[:-4]
 return name
def glbmeta(f):
 b=f.read_bytes();ln=struct.unpack_from('<I',b,12)[0];d=json.loads(b[20:20+ln]);bin=b[28+ln:];im={}
 for x in d.get('images',[]):
  if 'bufferView' in x:
   v=d['bufferViews'][x['bufferView']];off=v.get('byteOffset',0);im[x.get('name','image')]=hashlib.sha256(bin[off:off+v['byteLength']]).hexdigest()
 return {'bytes':len(b),'sha256':sh(f),'images':im,'external_uris':[v['uri'] for v in d.get('buffers',[])+d.get('images',[]) if 'uri'in v and not v['uri'].startswith('data:')],'extensions_required':d.get('extensionsRequired',[]),'animation_count':len(d.get('animations',[])),'skin_count':len(d.get('skins',[])),'node_extras_count':sum('extras'in n for n in d.get('nodes',[]))}
def stats(f,norm=False,exclude=False):
 bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(f))
 objs=[o for o in bpy.context.scene.objects if o.type=='MESH' and (not exclude or 'interior' not in o.name.lower())]
 coords=[];tris=collections.Counter();per={};bm=[]
 for o in objs:
  m=o.data;m.calc_loop_triangles();mw=(T@o.matrix_world) if norm else o.matrix_world
  vs=[mw@v.co for v in m.vertices];coords+=vs
  name=canon(o.name);bounds=[[min(v[k] for v in vs) for k in range(3)],[max(v[k] for v in vs) for k in range(3)]]
  per[name]={'triangle_count':len(m.loop_triangles),'bounds':bounds,'materials':[canon(mat.name) for mat in m.materials]}
  if 'Tyre' in name and 'Wheel' in name:bm.append((name,bounds[0][2]))
  for f in m.loop_triangles:
   p=tuple(sorted(tuple(round(float(k),4) for k in vs[i]) for i in f.vertices));tris[(name,p)]+=1
 out={'mesh_instances':len(objs),'triangles':sum(tris.values()),'bounds':[[min(v[k] for v in coords) for k in range(3)],[max(v[k] for v in coords) for k in range(3)]],'wheel_bottoms':bm,'per_object':per}
 return out,tris
r={}
for kind,s in [('LOD0','hero'),('LOD1','mid')]:
 a,at=stats(P/f'decoded-{s}.glb',True,True);f=P/f'Slate-Parcel-{kind}.glb';b,bt=stats(f)
 overlap=(at&bt);d={'source_no_interior':a,'candidate':b,'glb':glbmeta(f),'unmatched_triangles_quantized_4dp':sum((bt-at).values()),'source_triangle_missing_quantized_4dp':sum((at-bt).values()),'max_object_bbox_delta_abs':max(abs(a['per_object'][k]['bounds'][i][j]-b['per_object'][k]['bounds'][i][j]) for k in a['per_object'] for i in range(2) for j in range(3)),'per_object_triangle_and_material_name_match':all(a['per_object'][k]['triangle_count']==b['per_object'][k]['triangle_count'] and a['per_object'][k]['materials']==b['per_object'][k]['materials'] for k in a['per_object'])}
 r[kind]=d;print(kind,b['triangles'],b['bounds'],d['max_object_bbox_delta_abs'],d['unmatched_triangles_quantized_4dp'],b['wheel_bottoms'])
 assert a['triangles']==b['triangles'] and d['max_object_bbox_delta_abs']<1e-4 and len(b['wheel_bottoms'])==4 and max(abs(z) for _,z in b['wheel_bottoms'])<1e-4
 assert not d['glb']['external_uris'] and d['glb']['animation_count']==0 and d['glb']['skin_count']==0 and d['glb']['node_extras_count']==0 and not any(x in d['glb']['extensions_required'] for x in ['EXT_meshopt_compression','KHR_draco_mesh_compression'])
bpy.ops.wm.open_mainfile(filepath=str(P/'Slate-Parcel-editable.blend'))
r['editable_reopen']={'meshes':sum(o.type=='MESH' for o in bpy.context.scene.objects),'collections':[{'name':c.name,'meshes':sum(o.type=='MESH' for o in c.objects),'hide_render':c.hide_render} for c in bpy.context.scene.collection.children],'images':[{'name':x.name,'packed':bool(x.packed_file),'size':list(x.size)} for x in bpy.data.images if x.name not in ['Render Result']]}
r['cross_lod_bounds_delta_max']=max(abs(r['LOD0']['candidate']['bounds'][i][j]-r['LOD1']['candidate']['bounds'][i][j]) for i in range(2) for j in range(3))
(P/'verification.json').write_text(json.dumps(r,indent=2));print('VALIDATION_PASS')
