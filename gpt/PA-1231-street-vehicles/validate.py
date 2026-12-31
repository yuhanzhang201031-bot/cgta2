from pathlib import Path
import bpy,struct,json,hashlib,numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
R=Path(__file__).resolve().parent;M=R/'models';S=R/'sources';B=R.parent
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
for a in json.loads((R/'source-hashes.json').read_text()):
 p=S/a['file'];assert p.stat().st_size==a['bytes'] and sha(p)==a['sha256']
assert sha(S/'bicicletario.glb')=='636c60c39577660bc58a455201a265aec8be99d728df078842c31a578960063d'
def box(obs):
 q=np.array([tuple(o.matrix_world@Vector(v)) for o in obs for v in o.bound_box]);return [q.min(0),q.max(0)]
def measure(p):
 b=p.read_bytes();assert b[:4]==b'glTF' and struct.unpack_from('<I',b,8)[0]==len(b);g=json.loads(b[20:20+struct.unpack_from('<I',b,12)[0]])
 assert not g.get('animations') and not g.get('cameras') and not g.get('skins')
 assert all('uri' not in a for a in g['buffers']+g.get('images',[]))
 assert g['asset']['extras']['staticArtOnly'] and ('PandhuWibowo' in g['asset']['copyright'] or 'Kayque' in g['asset']['copyright'])
 bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(p));bpy.context.view_layer.update()
 obs=[o for o in bpy.context.scene.objects if o.type=='MESH'];lo,hi=box(obs);tri=0
 for o in obs:o.data.calc_loop_triangles();tri+=len(o.data.loop_triangles)
 assert abs(lo[2])<.004 and max(abs((lo[i]+hi[i])/2) for i in (0,1))<.025
 mats=[a.get('name','') for a in g['materials']]
 assert all(not m.endswith('plate_text') for m in mats)
 wheels=[o for o in obs if ('wheel_' in o.name and 'Bicycle' not in p.name) or ('tyre_' in o.name and 'Bicycle' in p.name)]
 contact=[{'object':o.name,'bottom_z':float(box([o])[0][2])} for o in wheels]
 if 'Bicycle' in p.name:assert len(wheels)==2
 elif 'Stand' not in p.name:assert len(wheels)==4
 assert all(abs(a['bottom_z'])<.004 for a in contact)
 paint=[i for i,x in enumerate(mats) if x.endswith(' | paint')]
 colorPrim=sum('COLOR_0' in q['attributes'] for z in g['meshes'] for q in z['primitives'] if q.get('material') in paint)
 if paint:
  assert colorPrim>0 and all('metallicRoughnessTexture' in g['materials'][i]['pbrMetallicRoughness'] for i in paint)
  rubber=next(m for m in g['materials'] if m['name'].endswith(' | rubber'))
  assert rubber.get('normalTexture')
  assert not any(m.get('emissiveFactor') and sum(m['emissiveFactor'])>0.001 for m in g['materials'])
 if 'Stand' in p.name:
  assert len(mats)==2 and all(m.endswith(('concreto','amarelo')) for m in mats),mats
 return {'bytes':len(b),'sha256':sha(p),'triangles':tri,'mesh_objects':len(obs),'bbox':[lo.tolist(),hi.tolist()],'dimensions':(hi-lo).tolist(),'wheel_contacts':contact,'materials':len(mats),'embedded_images':len(g.get('images',[])),'outside_uris':0,'animations':0,'paint_primitives_with_colors':colorPrim,'license':g['asset']['extras']['license']}
res={p.name:measure(p) for p in sorted(M.glob('*.glb'))};paired={}
for n in ['Willow-Petrol-SUV','Mica-Silver-MPV','Redwood-Parked-Bicycle']:
 a=res[n+'-LOD0.glb'];b=res[n+'-LOD1.glb'];dd=max(abs(x-y) for x,y in zip(a['dimensions'],b['dimensions']));assert dd<.009
 assert b['triangles']<a['triangles']*.3
 paired[n]={'near':a['triangles'],'far':b['triangles'],'reduction_pct':round(100*(1-b['triangles']/a['triangles']),2),'maximum_dimension_delta_m':dd}
edit={}
for p in sorted(M.glob('*.blend')):
 bpy.ops.wm.open_mainfile(filepath=str(p));images=[i for i in bpy.data.images if i.source=='FILE' and i.users];assert all(i.packed_file for i in images)
 cs=[c for c in bpy.data.collections if c.name.endswith(' | near') or c.name.endswith(' | far')]
 assert len(cs)==(1 if 'Stand' in p.name else 2);assert all(c.hide_render and c.hide_viewport for c in cs if c.name.endswith('far'))
 edit[p.name]={'bytes':p.stat().st_size,'sha256':sha(p),'collections':[c.name for c in cs],'packed_images':len(images)}
# Photograph-stage contact on the old static surface and no overlap between vehicle silhouettes.
bpy.ops.wm.open_mainfile(filepath=str(R/'Street-Vehicle-PhotoContext.blend'));sc=bpy.context.scene;bpy.context.view_layer.update()
groups={}
for o in sc.objects:
 if o.type=='MESH' and o.name.startswith('PHOTO / '):
  tag=o.name.split(' / ')[1];groups.setdefault(tag,[]).append(o)
assert len(groups)==4
# The support surfaces are the original context mesh, filtered from individual rays.
V=[];F=[]
for o in sc.objects:
 if o.type!='MESH' or o.name.startswith('PHOTO / '):continue
 if any(w in o.name for w in ('Surface - asphalt','Sidewalk','sidewalk','Surfaces','Kerb','kerb','curb')):
  me=o.data;off=len(V);V.extend([tuple(o.matrix_world@v.co) for v in me.vertices]);F.extend([tuple(off+i for i in f.vertices) for f in me.polygons])
assert V and F
ctx=BVHTree.FromPolygons(V,F,all_triangles=False)
support=[]
for n,items in groups.items():
 if 'Bicycle' in n:
  # Blender truncated duplicate long display names, identify the two visual tyre
  # silhouettes by actual ground-bottom and round-height bounds instead.
  w=[o for o in items if box([o])[0][2]<.18 and (box([o])[1][2]-box([o])[0][2])>.65]
  assert len(w)==2,(n,[o.name for o in w])
 elif 'stand' in n.lower():w=[]
 else:
  w=[o for o in items if 'wheel_' in o.name];assert len(w)==4
 for o in w:
  a,b=box([o]);xy=(a+b)*.5;p,_,_,_=ctx.ray_cast(Vector((xy[0],xy[1],a[2]+.5)),Vector((0,0,-1)),.85)
  if p is None:raise RuntimeError(('support miss',o.name))
  dz=float(a[2]-p.z);assert -.007<=dz<=.026,(o.name,dz)
  support.append({'item':n,'wheel':o.name,'surface_contact_gap_m':dz})
aabbs={n:box(v) for n,v in groups.items()};overs=[]
for i,(n,(a,b)) in enumerate(aabbs.items()):
 for m,(c,d) in list(aabbs.items())[i+1:]:
  if np.all(a<d) and np.all(c<b):overs.append([n,m])
assert not overs and len(support)==10,(overs,len(support))
out={'format':'static art exterior; no real operation or game validation','blender':bpy.app.version_string,'models':res,'LOD_pairs':paired,'editable':edit,'stage_contacts':support,'stage_bbox_overlaps':overs,'stage_source_unchanged':sha(B/'PA-1231-block-opt/Morrow-Folio-Arcstep-batched.blend')=='4c4ababb099a246b35b1c9a283118c0b8713f9eac1cab7bffba72f4d361f4be9'}
assert out['stage_source_unchanged'];(R/'verification.json').write_text(json.dumps(out,ensure_ascii=False,indent=2));print('PASS',paired,'contacts',len(support),'overlaps',overs)
