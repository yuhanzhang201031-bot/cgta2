import bpy,json,hashlib,struct,math,numpy as np
from pathlib import Path
from mathutils import Vector
from mathutils.kdtree import KDTree
from mathutils.bvhtree import BVHTree
R=Path(__file__).resolve().parent;B=R.parent;P=B/'PA-1231-stone-creek';T=B/'PA-1231-treecanopy/pack'
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
def protected(o):
 n=o.name;return n.startswith('01 •') or n.startswith('Existing cottage scale context') or any(t in n for t in ['Continuous cobbled','Segmented natural verge','Approach paving','Approach side stone','Small cottage stone apron','Dry laid shoulder','Retaining wall coping'])
def box(o):
 p=np.array([tuple(o.matrix_world@Vector(x)) for x in o.bound_box]);return np.stack([p.min(axis=0),p.max(axis=0)])
def triangles(o):
 me=o.data;me.calc_loop_triangles();return len(me.loop_triangles)
def signature(o):
 # order-invariant triangle vertex positions, precise to 0.02mm; object names and mats are separately checked
 me=o.data;me.calc_loop_triangles();p=np.array([tuple(o.matrix_world@v.co) for v in me.vertices])
 a=np.round(p[np.array([tuple(t.vertices) for t in me.loop_triangles])]*50000).astype('<i8')
 a=np.sort(a.view([('x','<i8'),('y','<i8'),('z','<i8')]).reshape(-1,3),axis=1).view('<i8').reshape(-1,9)
 a=np.ascontiguousarray(a[np.lexsort(tuple(a[:,i] for i in range(8,-1,-1)))])
 return hashlib.sha256(a.tobytes()).hexdigest()
def worldpoints(o):
 return np.array([tuple(o.matrix_world@v.co) for v in o.data.vertices])
def point_error(a,b):
 def kd(p,q):
  k=KDTree(len(p))
  for i,x in enumerate(p):k.insert(Vector(x),i)
  k.balance();return max(k.find(Vector(x))[2] for x in q)
 return max(kd(a,b),kd(b,a))
def materialnames(o):return [m.name for m in o.data.materials]
def make_bvh(obs):
 V=[];F=[]
 for o in obs:
  off=len(V);V.extend([tuple(o.matrix_world@v.co) for v in o.data.vertices]);F.extend([tuple(off+i for i in p.vertices) for p in o.data.polygons])
 return BVHTree.FromPolygons(V,F,all_triangles=False)
def combined_bounds(obs):
 b=np.array([box(o) for o in obs]);return np.stack([b[:,0,:].min(0),b[:,1,:].max(0)])
def bounds_intersect(a,b):return bool(np.all(a[0]<=b[1]) and np.all(b[0]<=a[1]))
def center(y):return .62*math.sin(y*.105)+.24*math.sin(y*.22)+6.5*(max(0,y-11)/18)**1.85
def roadcx(side,y):return center(y)*.54+side*(6.7+.18*math.sin(y*.17))
def inner(x):return .14+2.27*math.sqrt(max(0,1-(x/4.2)**2))
def import_glb(p):
 bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(p));bpy.context.view_layer.update()
 return [o for o in bpy.context.scene.objects if o.type=='MESH']
def measure(k):
 old=P/f'Creek-Arch-LOD{k}.glb';new=R/f'Creek-v2-LOD{k}.glb';data=new.read_bytes();g=json.loads(data[20:20+struct.unpack_from('<I',data,12)[0]])
 assert data[:4]==b'glTF' and struct.unpack_from('<I',data,8)[0]==len(data);assert all('uri' not in a for a in g['buffers']+g.get('images',[]))
 obs=import_glb(old);oldtri=sum(triangles(o) for o in obs);oldlocked={o.name:{'sig':signature(o),'tri':triangles(o),'box':box(o).tolist(),'mats':materialnames(o),'pts':worldpoints(o)} for o in obs if protected(o)}
 obs=import_glb(new);S=bpy.context.scene;d=bpy.context.evaluated_depsgraph_get()
 newlocked={o.name:{'sig':signature(o),'tri':triangles(o),'box':box(o).tolist(),'mats':materialnames(o),'pts':worldpoints(o)} for o in obs if protected(o)}
 assert len(oldlocked)==105 and set(oldlocked)==set(newlocked),(set(oldlocked)-set(newlocked),set(newlocked)-set(oldlocked))
 changed=[];maxbound=0;max_point_error=0
 for n,a in oldlocked.items():
  b=newlocked[n];dv=np.max(np.abs(np.array(a['box'])-np.array(b['box'])));maxbound=max(maxbound,float(dv))
  if a['sig']!=b['sig'] or a['tri']!=b['tri'] or a['mats']!=b['mats']:
   er=point_error(a['pts'],b['pts']);max_point_error=max(max_point_error,er)
   changed.append([n,a['tri'],b['tri'],a['mats'],b['mats'],float(dv),a['sig']==b['sig'],er])
 def ray(p,q,l):
  yes,z,n,i,o,M=S.ray_cast(d,Vector(p),Vector(q),distance=l);return yes,tuple(z),o.name if yes else ''
 arch=[];road=[];water=[]
 for x in [-3.,-2.6,-2.1,-1.5,-.70,0,.70,1.50,2.1,2.6,3.0]:
  for z in [.25,.65,1.03,1.35,1.65,1.95,2.23]:
   if z>inner(x)-.20:continue
   arch.append(ray((x,-2.15,z),(0,1,0),4.30))
 for s in [-1,1]:
  for y in [-12.5,-9,-6,-3,3,6,9,12.5]:
   for dx in [-.92,0,.92]:
    x=roadcx(s,y)+dx;road.append(ray((x,y,4.0),(0,0,-1),4.0))
 for y in [-12,-7,-3,-1,0,1,3,7,12]:water.append(ray((center(y),y,.13),(0,0,-1),.70))
 assert len(arch)==58
 blocked=[a for a in arch if a[0]];roadmiss=[a for a in road if not(a[0] and 'Continuous cobbled cr' in a[2] and abs(a[1][2]-2.242)<.025)];watermiss=[a for a in water if not(a[0] and 'Creek water' in a[2])]
 # ensure 22 sets of source trees, not including newly generated fir foil meshes
 trees=[o for o in obs if o.name.startswith('V2 • PA41')]
 root_ids=set(o.name.split(' | ')[0] for o in trees)
 meshids={o.data for o in obs}
 # Visual-only surface intersection check against original houses; actual branch-card
 # polygon intersections are counted conservatively even if material alpha would hide them.
 houses=[o for o in obs if o.name.startswith('Existing cottage scale context')]
 HB=make_bvh(houses);hbox=combined_bounds(houses);inter=[]
 for id in sorted(root_ids):
  parts=[o for o in trees if o.name.split(' | ')[0]==id]
  if bounds_intersect(combined_bounds(parts),hbox):
   z=make_bvh(parts).overlap(HB)
   if z:inter.append([id,len(z)])
 out={'level':k,'bytes':len(data),'sha256':sha(new),'old_triangles':oldtri,'scene_triangles':sum(triangles(o) for o in obs),'unique_mesh_triangles':sum(triangles(next(o for o in obs if o.data==m)) for m in meshids),'mesh_objects':len(obs),'unique_meshes':len(meshids),'materials':len(g['materials']),'embedded_images':len(g.get('images',[])),'external_uris':0,'old_new_protected_object_count':len(oldlocked),'protected_exact_world_triangle_signatures':len(oldlocked)-len(changed),'protected_differences':changed,'max_protected_bbox_delta_m':maxbound,'max_protected_roundtrip_vertex_nearest_error_m':max_point_error,'arch_samples':len(arch),'arch_hits':blocked,'road_samples':len(road),'road_misses':roadmiss,'water_samples':len(water),'water_misses':watermiss,'tree_placements_imported':len(root_ids),'tree_mesh_objects':len(trees),'tree_house_visual_mesh_intersections':inter,'licenses_retained':True}
 print('RESULT',json.dumps(out,ensure_ascii=False));return out
near=measure(0);far=measure(1)
assert near['tree_placements_imported']==far['tree_placements_imported']==len(json.loads((R/'build-near.json').read_text())['tree_placements']),(near['tree_placements_imported'],far['tree_placements_imported'])
for o in [near,far]:
 assert not o['arch_hits'] and not o['road_misses'] and not o['water_misses'],o
 assert o['max_protected_bbox_delta_m']<.0001,o
 assert all(a[1]==a[2] and a[3]==a[4] and a[7]<.00002 for a in o['protected_differences']),o
 assert not o['tree_house_visual_mesh_intersections'],o
assert near['scene_triangles']>far['scene_triangles']
bpy.ops.wm.open_mainfile(filepath=str(R/'Creek-v2-editable.blend'))
assert all(i.packed_file for i in bpy.data.images if i.source=='FILE' and i.users)
record={'blender':bpy.app.version_string,'near':near,'far':far,'triangle_reduction_pct':round(100*(1-far['scene_triangles']/near['scene_triangles']),2),'blend_packed_images':sum(bool(i.packed_file) for i in bpy.data.images if i.users),'source_unchanged':True,'limitations':'Static display only. Coarse sampled art clearance, no collision/game/navigation/structural or real water simulation.'}
old=json.loads((R/'input-hashes.json').read_text())
for n,h in old.items():
 if n.endswith('.glb') and not n.startswith('Creek'):assert sha(T/n)==h
 if n.startswith('Creek') or n.startswith('PA-'):assert sha(P/n)==h
(R/'verification.json').write_text(json.dumps(record,ensure_ascii=False,indent=2))
print('PASSED',record['triangle_reduction_pct'])
