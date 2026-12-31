import bpy,hashlib,struct,json,math
from pathlib import Path
from mathutils import Vector,Matrix
P=Path(__file__).resolve().parent
r={};kinds=['StreetBin','CycleRack','DrainGrate']
pos={'StreetBin':(-1.42,.57,0),'CycleRack':(.94,.34,0),'DrainGrate':(-.45,-.92,-.136)}
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def bounds(obs,T=None):
 T=T or Matrix.Identity(4);v=[T@o.matrix_world@Vector(a) for o in obs for a in o.bound_box]
 return [[min(x[k] for x in v) for k in range(3)],[max(x[k] for x in v) for k in range(3)]]
def tris(obs):
 t=0
 for ob in obs:ob.data.calc_loop_triangles();t+=len(ob.data.loop_triangles)
 return t
for k in kinds:
 r[k]={}
 for l in [0,1]:
  p=P/f'{k}-LOD{l}.glb';raw=p.read_bytes();d=json.loads(raw[20:20+struct.unpack('<I',raw[12:16])[0]])
  ext=[(a,v['uri']) for a in ('images','buffers') for v in d.get(a,[]) if v.get('uri')];assert not ext and all('bufferView'in i for i in d.get('images',[]))
  bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(p));obs=[ob for ob in bpy.context.scene.objects if ob.type=='MESH']
  r[k][f'LOD{l}']={'bytes':len(raw),'sha256':sha(p),'triangles':tris(obs),'mesh_instances':len(obs),'bounds':bounds(obs),'images_embedded':len(d.get('images',[])),'externalURIs':ext}
 a=r[k]['LOD0'];b=r[k]['LOD1'];d=max(abs(x-y) for aa,bb in zip(a['bounds'],b['bounds']) for x,y in zip(aa,bb));assert d<.025
 r[k]['cross_LOD_bounds_delta_max']=d;r[k]['far_triangle_reduction_percent']=100*(1-b['triangles']/a['triangles'])
bpy.ops.wm.open_mainfile(filepath=str(P/'StreetDetails.blend'));sc=bpy.context.scene
for k in kinds:
 for l in [0,1]:
  c=bpy.data.collections[f'{k} LOD{l}'];c.hide_viewport=False;bpy.context.view_layer.update();obs=[o for o in c.objects if o.type=='MESH'];assert tris(obs)==r[k][f'LOD{l}']['triangles']
  T=Matrix.Translation(Vector(pos[k]))
  if k=='StreetBin':T=T@Matrix.Rotation(math.pi,4,'Z')
  d=max(abs(x-y) for aa,bb in zip(bounds(obs,T.inverted()),r[k][f'LOD{l}']['bounds']) for x,y in zip(aa,bb));print(k,l,'local bounds diff',d,flush=True);assert d<.003
  r[k][f'LOD{l}']['reopened_editable_local_bounds_delta']=d
i={x.name:{'packed':bool(x.packed_file),'size':list(x.size),'sha256':hashlib.sha256(x.packed_file.data).hexdigest() if x.packed_file else None} for x in bpy.data.images if x.users and x.source=='FILE'}
assert len(i)==4 and all(v['packed'] for v in i.values())
r['editable_packed_images']=i;r['Blender']=bpy.app.version_string
r['total_near_triangles']=sum(r[k]['LOD0']['triangles'] for k in kinds);r['total_far_triangles']=sum(r[k]['LOD1']['triangles'] for k in kinds)
r['total_reduction_pct']=100*(1-r['total_far_triangles']/r['total_near_triangles'])
r['upstream_bin_sha256']=sha(P/'sources/lixeira.glb');r['upstream_bike_rack_sha256']=sha(P/'sources/bicicletario.glb')
(P/'verify.json').write_text(json.dumps(r,indent=2)+'\n')
print(json.dumps(r,indent=2))
