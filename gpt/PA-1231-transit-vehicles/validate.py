from pathlib import Path
import bpy,struct,json,hashlib,numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
R=Path(__file__).resolve().parent;M=R/'models';S=R/'sources';B=R.parent
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
for manifest in ['source-hashes.json','hero-attempt.json']:
 for a in json.loads((R/manifest).read_text()):
  p=S/a['file'];assert p.stat().st_size==a['bytes'] and sha(p)==a['sha256']
def verts(o):
 a=np.empty(len(o.data.vertices)*3,np.float32);o.data.vertices.foreach_get('co',a);a=a.reshape(-1,3);W=np.array(o.matrix_world);return a@W[:3,:3].T+W[:3,3]
def box(obs):
 q=np.concatenate([verts(o) for o in obs]);return [q.min(0),q.max(0)]
def measure(p):
 b=p.read_bytes();assert b[:4]==b'glTF' and struct.unpack_from('<I',b,8)[0]==len(b);g=json.loads(b[20:20+struct.unpack_from('<I',b,12)[0]])
 assert not g.get('animations') and not g.get('cameras') and not g.get('skins')
 assert all('uri' not in a for a in g['buffers']+g.get('images',[]))
 assert g['asset']['extras']['staticArtOnly'] and 'PandhuWibowo' in g['asset']['copyright']
 bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(p));bpy.context.view_layer.update()
 obs=[o for o in bpy.context.scene.objects if o.type=='MESH'];lo,hi=box(obs);tri=0
 for o in obs:o.data.calc_loop_triangles();tri+=len(o.data.loop_triangles)
 assert abs(lo[2])<.004 and max(abs((lo[i]+hi[i])/2) for i in (0,1))<.025
 wheels=[o for o in obs if 'wheel' in o.name.lower()];assert len(wheels)==4
 contact=[{'object':o.name,'bottom_z':float(box([o])[0][2])} for o in wheels]
 assert all(abs(a['bottom_z'])<.004 for a in contact),contact
 assert not any(m.get('emissiveFactor') and sum(m['emissiveFactor'])>.001 for m in g['materials'])
 mats=[m.get('name','') for m in g['materials']]
 for m in g['materials']:
  if m['name'].endswith((' | bus_plate',' | bus_sign',' | city_bus_bus_sign')):
   assert 'baseColorTexture' not in m.get('pbrMetallicRoughness',{}),m
 assert any('-color' in m.get('name','') for m in g.get('images',[])),[i.get('name') for i in g['images']]
 return {'bytes':len(b),'sha256':sha(p),'triangles':tri,'mesh_objects':len(obs),'bbox':[lo.tolist(),hi.tolist()],'dimensions':(hi-lo).tolist(),'wheel_contacts':contact,'materials':len(mats),'embedded_images':len(g.get('images',[])),'normal_maps':sum('normalTexture' in m for m in g['materials']),'external_uris':0,'animations':0,'license':g['asset']['extras']['license']}
res={p.name:measure(p) for p in sorted(M.glob('*.glb'))};paired={}
for n in ['Harbor-Teal-City-Bus','Sage-Cream-Microvan']:
 a=res[n+'-LOD0.glb'];b=res[n+'-LOD1.glb'];dd=max(abs(x-y) for x,y in zip(a['dimensions'],b['dimensions']));assert dd<.006 and b['triangles']<a['triangles']*.30
 paired[n]={'near':a['triangles'],'far':b['triangles'],'reduction_pct':round(100*(1-b['triangles']/a['triangles']),2),'maximum_dimension_delta_m':dd}
edit={}
for p in sorted(M.glob('*.blend')):
 bpy.ops.wm.open_mainfile(filepath=str(p));images=[i for i in bpy.data.images if i.source=='FILE' and i.users];assert all(i.packed_file for i in images)
 cs=[c for c in bpy.data.collections if c.name.endswith('Near artwork') or c.name.endswith('Far artwork')]
 assert len(cs)==2 and all(c.hide_render and c.hide_viewport for c in cs if 'Far artwork' in c.name)
 edit[p.name]={'bytes':p.stat().st_size,'sha256':sha(p),'collections':[c.name for c in cs],'packed_images':len(images)}
bpy.ops.wm.open_mainfile(filepath=str(R/'Transit-PhotoContext.blend'));sc=bpy.context.scene;bpy.context.view_layer.update()
groups={}
for c in bpy.data.collections:
 if c.name.startswith('PA60_NEAR / '):groups[c.name.split(' / ')[1]]=[o for o in c.objects if o.type=='MESH']
assert len(groups)==2
V=[];F=[]
for o in sc.objects:
 if o.type!='MESH' or o.name.startswith('PA60_NEAR / '):continue
 if any(w in o.name for w in ('Surface - asphalt','Sidewalk','sidewalk','Surfaces','Kerb','kerb','curb')):
  me=o.data;off=len(V);V.extend([tuple(o.matrix_world@v.co) for v in me.vertices]);F.extend([tuple(off+i for i in f.vertices) for f in me.polygons])
assert V and F
ctx=BVHTree.FromPolygons(V,F,all_triangles=False);support=[]
for n,items in groups.items():
 w=[o for o in items if 'wheel' in o.data.name.lower()];assert len(w)==4,[(o.name,o.data.name) for o in items]
 for o in w:
  a,b=box([o]);xy=(a+b)*.5;p,_,_,_=ctx.ray_cast(Vector((xy[0],xy[1],a[2]+.5)),Vector((0,0,-1)),.85)
  assert p is not None
  dz=float(a[2]-p.z);assert -.007<=dz<=.010,(o.name,dz)
  support.append({'item':n,'wheel_mesh':o.data.name,'surface_contact_gap_m':dz})
aabbs={n:box(v) for n,v in groups.items()};over=[]
for i,(n,(a,b)) in enumerate(aabbs.items()):
 for m,(c,d) in list(aabbs.items())[i+1:]:
  if np.all(a<d) and np.all(c<b):over.append([n,m])
assert not over and len(support)==8
out={'format':'static civilian vehicle surface art, no game validation','blender':bpy.app.version_string,'models':res,'LOD_pairs':paired,'editable':edit,'stage_contacts':support,'stage_bbox_overlaps':over,'stage_source_unchanged':sha(B/'PA-1231-block-opt/Morrow-Folio-Arcstep-batched.blend')=='4c4ababb099a246b35b1c9a283118c0b8713f9eac1cab7bffba72f4d361f4be9'}
assert out['stage_source_unchanged'];(R/'verification.json').write_text(json.dumps(out,ensure_ascii=False,indent=2));print('PASS',paired,'contacts',len(support),'overlaps',over)
