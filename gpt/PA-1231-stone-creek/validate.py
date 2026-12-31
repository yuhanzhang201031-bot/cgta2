import bpy,hashlib,struct,json,math
from mathutils import Vector
from pathlib import Path
R=Path(__file__).resolve().parent;BASE=R.parent
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
for line in (R/'sources/selected-MANIFEST.tsv').read_text().splitlines():
 f,n,h,*_=line.split('\t');p=R/'sources'/Path(f).name;assert p.stat().st_size==int(n) and sha(p)==h
assert sha(BASE/'PA-1231-alpine-houses/Alpine-Lane-far.glb')=='466c0317c5d4a1b76bf505c13fa9a8ab391fc4b316fbd8e8d2b6c9f31d1a2b0c'
def center(y):return .62*math.sin(y*.105)+.24*math.sin(y*.22)+6.5*(max(0,y-11)/18)**1.85
def roadcx(side,y):return center(y)*.54+side*(6.7+.18*math.sin(y*.17))
def inner(x):return .14+2.27*math.sqrt(max(0,1-(x/4.2)**2))
def bbox(obs):
 ps=[o.matrix_world@Vector(v) for o in obs for v in o.bound_box];return [[min(p[i] for p in ps) for i in range(3)],[max(p[i] for p in ps) for i in range(3)]]
def measure(p):
 data=p.read_bytes();g=json.loads(data[20:20+struct.unpack_from('<I',data,12)[0]])
 assert data[:4]==b'glTF' and struct.unpack_from('<I',data,8)[0]==len(data);assert all('uri' not in a for a in g['buffers']+g.get('images',[]));assert not g.get('animations') and not g.get('cameras')
 bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(p));S=bpy.context.scene;bpy.context.view_layer.update();d=bpy.context.evaluated_depsgraph_get();obs=[o for o in S.objects if o.type=='MESH'];tri=0
 for o in obs:o.data.calc_loop_triangles();tri+=len(o.data.loop_triangles)
 B=[o for o in obs if o.name.startswith('01 •')]
 assert any('Continuous open barrel rim' in o.name for o in B) and any('wedge voussoirs' in o.name for o in B)
 def ray(p,dir,dist):
  h,P,N,idx,o,M=S.ray_cast(d,Vector(p),Vector(dir),distance=dist);return {'hit':h,'where':list(P),'object':o.name if h else None}
 # 37? independent straight visual clearance rays through open arch, excluding the intentionally buried abutment.
 openchecks=[]
 for x in [-3.,-2.6,-2.1,-1.5,-.70,0,.70,1.50,2.1,2.6,3.0]:
  for z in [.25,.65,1.03,1.35,1.65,1.95,2.23]:
   if z>inner(x)-.20:continue
   a=ray((x,-2.15,z),(0,1,0),4.30);openchecks.append({'x':x,'z':z,**a})
 blocked=[a for a in openchecks if a['hit']]
 # Check solid crown where it should be solid.
 crown=ray((0,-2.3,2.70),(0,1,0),4.6);assert crown['hit'] and '01 •' in crown['object']
 seams=[]
 for s in [-1,1]:
  u=ray((s*5.77,0,5),(0,0,-1),5);v=ray((s*5.87,0,5),(0,0,-1),5)
  gap=abs(u['where'][2]-v['where'][2]);seams.append({'side':s,'bridge':u,'approach':v,'height_difference_m':gap})
 route=[]
 for side in [-1,1]:
  for y in [-12.5,-9,-6,-3,3,6,9,12.5]:
   for offset in [-.92,0,.92]:
    x=roadcx(side,y)+offset;h=ray((x,y,7),(0,0,-1),7);route.append({'x':x,'y':y,'offset':offset,**h})
 route_misses=[a for a in route if not (a['hit'] and 'Continuous cobbled cr' in a['object'] and abs(a['where'][2]-2.242)<.025)]
 w=[]
 for y in [-12,-7,-3,-1,0,1,3,7,12]:
  h=ray((center(y),y,.13),(0,0,-1),.70);w.append({'y':y,**h})
 water_misses=[a for a in w if not (a['hit'] and 'Creek water' in a['object'])]
 return {'bytes':len(data),'sha256':sha(p),'mesh_objects':len(obs),'triangles':tri,'materials':len(g['materials']),'embedded_images':len(g.get('images',[])),'outside_uris':0,'glb_extensions':g.get('extensionsUsed',[]),'bridge_bbox':bbox(B),'scene_bbox':bbox(obs),'arch_visual_clearance_rays':len(openchecks),'arch_blocked_samples':blocked,'solid_arch_crown_hit':crown,'bridge_approach_seams':seams,'creekside_path_contact_samples':len(route),'path_blocked_samples':route_misses,'water_surface_contact_samples':len(w),'water_missed_samples':water_misses}
near=measure(R/'Creek-Arch-LOD0.glb');far=measure(R/'Creek-Arch-LOD1.glb')
out={'blender':bpy.app.version_string,'near':near,'far':far,'triangle_reduction_pct':round(100*(1-far['triangles']/near['triangles']),2),'prior_PA36_source_sha256':sha(BASE/'PA-1231-alpine-houses/Alpine-Lane-far.glb'),'game_or_navigation_tested':False,'sample_scope':'static coarse ray visibility and seam checks, not physics/collision/structural engineering.'}
out['max_bridge_bbox_difference_m']=max(abs(x-y) for a,b in zip(near['bridge_bbox'],far['bridge_bbox']) for x,y in zip(a,b))
bpy.ops.wm.open_mainfile(filepath=str(R/'Creek-Arch-editable.blend'));S=bpy.context.scene;images=[i for i in bpy.data.images if i.source=='FILE' and i.users];assert all(i.packed_file for i in images)
out['blend_packed_images']=len(images);out['cameras']=[o.name for o in S.objects if o.type=='CAMERA']
(R/'verification.json').write_text(json.dumps(out,indent=2,ensure_ascii=False))
for k in ('near','far'):
 d=out[k];print(k,{q:d[q] for q in ['mesh_objects','triangles','embedded_images','arch_visual_clearance_rays','arch_blocked_samples','bridge_approach_seams','path_blocked_samples','water_missed_samples']})
assert not near['arch_blocked_samples'] and not far['arch_blocked_samples']
assert not near['path_blocked_samples'] and not far['path_blocked_samples']
assert not near['water_missed_samples'] and not far['water_missed_samples']
assert all(a['height_difference_m']<.05 for k in ('near','far') for a in out[k]['bridge_approach_seams'])
assert far['triangles']<near['triangles']*.65
print('PASS',out['triangle_reduction_pct'],out['max_bridge_bbox_difference_m'])
