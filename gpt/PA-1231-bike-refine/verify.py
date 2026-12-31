import bpy,hashlib,struct,json,math
from pathlib import Path
from mathutils import Vector,Matrix
P=Path(__file__).resolve().parent;B=P.parent/'PA-1231-streetdetails';T=Matrix.Translation(Vector((.94,.34,0)))
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def bounds(obs,T=None):
 T=T or Matrix.Identity(4);v=[T@o.matrix_world@Vector(a) for o in obs for a in o.bound_box]
 return [[min(x[k] for x in v) for k in range(3)],[max(x[k] for x in v) for k in range(3)]]
def tris(obs):
 t=0
 for o in obs:o.data.calc_loop_triangles();t+=len(o.data.loop_triangles)
 return t
TARGET=('Upstream retained bicycle saddle and grip elements','Upstream retained bicycle frame tubes','Upstream retained bicycle hub / original metal detail')
def fp(ob):
 me=ob.data;h=hashlib.sha256();h.update(ob.name.encode());h.update(struct.pack('<16d',*(a for row in ob.matrix_world for a in row)))
 for v in me.vertices:h.update(struct.pack('<3f',*v.co))
 for f in me.polygons:
  h.update(struct.pack('<2I',len(f.vertices),f.material_index));h.update(struct.pack('<'+'I'*len(f.vertices),*f.vertices))
 for u in me.uv_layers:
  h.update(u.name.encode())
  for z in u.data:h.update(struct.pack('<2f',*z.uv))
 for m in me.materials:h.update(m.name.encode())
 return h.hexdigest()
r={}
# Clean independent imports.
for k in ['BicycleBody','CycleRack']:
 r[k]={}
 for l in [0,1]:
  p=P/f'{k}-v2-LOD{l}.glb';raw=p.read_bytes();d=json.loads(raw[20:20+struct.unpack('<I',raw[12:16])[0]]);ext=[(a,v['uri']) for a in ['images','buffers'] for v in d.get(a,[]) if v.get('uri')]
  assert not ext and all('bufferView' in i for i in d.get('images',[]))
  bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(p));obs=[o for o in bpy.context.scene.objects if o.type=='MESH']
  r[k][f'LOD{l}']={'bytes':len(raw),'sha256':sha(p),'triangles':tris(obs),'mesh_instances':len(obs),'bounds':bounds(obs),'embedded_images':len(d.get('images',[])),'externalURIs':ext}
 r[k]['cross_LOD_bounds_delta_max']=max(abs(a-b) for aa,bb in zip(r[k]['LOD0']['bounds'],r[k]['LOD1']['bounds']) for a,b in zip(aa,bb))
 r[k]['far_triangle_reduction_percent']=100*(1-r[k]['LOD1']['triangles']/r[k]['LOD0']['triangles'])
 assert r[k]['cross_LOD_bounds_delta_max']<.025
# Original archive and all original GLBs remain at prior documented source SHA.
src=json.loads((B/'verify.json').read_text());r['original_files_sha256']={n:sha(B/n) for n in ['PA-73-StreetDetails.zip','StreetDetails.blend']+[f'{k}-LOD{l}.glb' for k in ['StreetBin','CycleRack','DrainGrate'] for l in [0,1]]}
assert r['original_files_sha256']['PA-73-StreetDetails.zip']=='f3b95137f4fd9a891dcbabcc255ae1ec650d56c8274c2c6dea5a0122ea58e335'
for k in ['StreetBin','CycleRack','DrainGrate']:
 for l in [0,1]:assert r['original_files_sha256'][f'{k}-LOD{l}.glb']==src[k][f'LOD{l}']['sha256']
r['original_full_rack_bounds_delta']={}
for l in [0,1]:
 delta=max(abs(x-y) for aa,bb in zip(src['CycleRack'][f'LOD{l}']['bounds'],r['CycleRack'][f'LOD{l}']['bounds']) for x,y in zip(aa,bb));r['original_full_rack_bounds_delta'][f'LOD{l}']=delta;assert delta<.025
# Independent reopened both original and revised editable scenes; verify all retained objects unchanged, not only creation-time state.
bpy.ops.wm.open_mainfile(filepath=str(B/'StreetDetails.blend'))
for c in bpy.context.scene.collection.children:c.hide_viewport=False
bpy.context.view_layer.update();orig={o.name:fp(o) for o in bpy.context.scene.objects if o.type=='MESH' and not any(o.name.startswith(t) for t in TARGET)}
bpy.ops.wm.open_mainfile(filepath=str(P/'StreetDetails-BikeRefine.blend'));sc=bpy.context.scene
for c in sc.collection.children:c.hide_viewport=False
bpy.context.view_layer.update();new={o.name:fp(o) for o in sc.objects if o.type=='MESH' and o.name in orig};assert orig==new
with open(P/'unchanged-mesh-fingerprints.json') as f:prior=json.load(f)
assert prior['original']==orig and prior['revised']==new
r['reopen_retained_mesh_fingerprints_all_match']=orig==new;r['unchanged_mesh_instances']=len(orig)
r['preserved_wheel_base_subgroups']={}
for l in [0,1]:
 c=bpy.data.collections[f'CycleRack LOD{l}'];allobs=[o for o in c.objects if o.type=='MESH'];body=[o for o in allobs if o.get('art_revision')=='PA80 visual body refinement only']
 for k,obs in [('CycleRack',allobs),('BicycleBody',body)]:
  assert tris(obs)==r[k][f'LOD{l}']['triangles']
  d=max(abs(a-b) for aa,bb in zip(bounds(obs,T.inverted()),r[k][f'LOD{l}']['bounds']) for a,b in zip(aa,bb));r[k][f'LOD{l}']['reopened_native_bounds_delta']=d;assert d<.002
 ty=[o for o in allobs if o.name.startswith('Actual open bicycle rubber tire')];base=[o for o in allobs if o.name.startswith('Upstream retained concrete rack pad')]
 z0=bounds(ty,T.inverted())[0][2];z1=bounds(base,T.inverted())[1][2]
 r['preserved_wheel_base_subgroups'][f'LOD{l}']={'wheel_foot_z':z0,'rack_pad_top_z':z1,'contact_delta':z0-z1,'all_original_wheel_tire_rim_spoke_and_axle_objects_unchanged':all(o.name in orig and fp(o)==orig[o.name] for o in allobs if o.name.startswith(('Actual open bicycle rubber tire','Brushed bicycle wheel metal rim','Individual radial bicycle spokes','Bike axle stub','Upstream retained concrete rack pad')))}
 assert abs(z0-z1)<.003 and r['preserved_wheel_base_subgroups'][f'LOD{l}']['all_original_wheel_tire_rim_spoke_and_axle_objects_unchanged']
imgs={i.name:{'packed':bool(i.packed_file),'size':list(i.size)} for i in bpy.data.images if i.users and i.source=='FILE'}
assert len(imgs)==4 and all(v['packed'] for v in imgs.values());r['editable_packed_images']=imgs;r['Blender']=bpy.app.version_string
(P/'verify.json').write_text(json.dumps(r,indent=2)+'\n');print(json.dumps(r,indent=2))
