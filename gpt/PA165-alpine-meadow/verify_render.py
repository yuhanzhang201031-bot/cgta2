import bpy,os,hashlib,json,math,struct
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree
root=Path.cwd();task=root/'PA165-alpine-meadow';pack=task/'pack';work=task/'work'
src=pack/'PA165-AlpineMeadow-editable.blend';j=json.loads((work/'build-proof.json').read_text())
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def msh(o):
 m=o.data;h=hashlib.sha256()
 for v in m.vertices:h.update(struct.pack('<3f',*v.co))
 for p in m.polygons:h.update(struct.pack('<I',len(p.vertices)));h.update(struct.pack('<'+'I'*len(p.vertices),*p.vertices))
 for u in m.uv_layers:
  h.update(u.name.encode())
  for l in u.data:h.update(struct.pack('<2f',*l.uv))
 return h.hexdigest()
bpy.ops.wm.open_mainfile(filepath=str(src));s=bpy.context.scene
bpy.context.view_layer.update()
terr=bpy.data.objects['Alpine grass verge | single decorative slope']
tmesh=terr.data
bvh=BVHTree.FromPolygons([v.co for v in tmesh.vertices],[p.vertices[:] for p in tmesh.polygons])
def zmesh(x,y):return bvh.ray_cast(Vector((x,y,500)),Vector((0,0,-1)),1000)[0].z
# check packed bytes & no external resources, exact geometry and reused source files
ims={im.name:hashlib.sha256(im.packed_file.data).hexdigest() for im in bpy.data.images if im.type=='IMAGE' and im.packed_file}
sizes={im.name:list(im.size) for im in bpy.data.images if im.type=='IMAGE'}
assert ims==j['source_image_sha']
ext=[im.name for im in bpy.data.images if im.type=='IMAGE' and not im.packed_file];assert not ext,ext
input_ok={k:sha(root/v['path'])==v['sha256'] for k,v in j['inputs'].items()};assert all(input_ok.values())
assert msh(bpy.data.objects['PA100 | broken ridge sculptural study'])==j['original_mesh_and_texture_refs']['ridge']['mesh']
source_mesh_proofs={};source_by_mesh={}
for pl in j['placements']:
 o=bpy.data.objects[pl['name']]
 if o.data not in source_by_mesh:source_by_mesh[o.data]=msh(o)
 assert source_by_mesh[o.data]==pl['geometry_sha'],o.name
 source_mesh_proofs[pl['source']]=pl['geometry_sha']
 root_point=min((o.matrix_world@v.co for v in o.data.vertices),key=lambda p:p.z)
 # evaluate the visible lowest vertex against visual ground directly at that location.
 # Tree crown groups intentionally have high roots; evaluate whole group below.
 if pl['name'].startswith('Lower slope Fir'):continue
 # normal lowest vertex is sufficient only for visual anchor check; not collision/physics.
 gap=root_point.z-zmesh(root_point.x,root_point.y)
 pl['reopened_lowest_vertex_gap_art_units']=gap
trees={}
for o in s.objects:
 if o.name.startswith('Lower slope Fir'):
  name=' '.join(o.name.split()[:4]);trees.setdefault(name,[]).append(o)
tree_gaps=[]
for k,objs in trees.items():
 p=min((o.matrix_world@v.co for o in objs for v in o.data.vertices),key=lambda p:p.z)
 tree_gaps.append({'name':k,'low_vertex_gap_art_units':p.z-zmesh(p.x,p.y)})
# retained original visual mesh data, not geometry edits to source
expanded=0;meshes=set();records=[]
for o in s.objects:
 if o.type=='MESH':
  o.data.calc_loop_triangles();expanded+=len(o.data.loop_triangles);meshes.add(o.data)
unique=sum(len(m.loop_triangles) for m in meshes);assert expanded==j['expanded_mesh_triangles'] and unique==j['unique_mesh_triangles']
for c in s.collection.children:
 mesh=[o for o in c.all_objects if o.type=='MESH'];records.append({'collection':c.name,'objects':len(mesh),'expanded_triangles':sum(len(o.data.loop_triangles) for o in mesh)})
gaps=[(pl['name'],pl['reopened_lowest_vertex_gap_art_units']) for pl in j['placements'] if 'reopened_lowest_vertex_gap_art_units' in pl]
plant_gaps=[g for n,g in gaps if n.startswith(('Low green tuft','Short sparse stalk','Subdued low plant'))]
rock_gaps=[g for n,g in gaps if n.startswith(('Small mixed rock','Sparse natural pebble'))]
proof={'scene_sha256':sha(src),'scene_bytes':src.stat().st_size,'input_after_unchanged':input_ok,'packed_images':{n:{'sha256':h,'size':sizes[n]} for n,h in ims.items()},'external_images':ext,'source_mesh_exact':source_mesh_proofs,'unique_meshes':len(meshes),'expanded_triangles':expanded,'unique_triangles':unique,'collections':records,'plant_lowest_vertex_visual_gap':{'maximum':max(plant_gaps),'minimum':min(plant_gaps),'positive_over_5cm':sum(g>.05 for g in plant_gaps)},'rock_lowest_vertex_visual_gap':{'maximum':max(rock_gaps),'minimum':min(rock_gaps),'positive_over_5cm':sum(g>.05 for g in rock_gaps)},'fir_group_lowest_vertex_visual_gap':tree_gaps,'gap_scope':'Static lowest vertex visual contact checking, not collision, simulation, location or botanical measurement.'}
(pack/'actual-reopen-proof.json').write_text(json.dumps(proof,ensure_ascii=False,indent=2))
# render final actual pictures from the opened packed source, two true cameras; day and overcast identical C1
s.render.engine='CYCLES';s.render.threads_mode='FIXED';s.render.threads=2;s.cycles.device='CPU';s.cycles.samples=48;s.cycles.seed=654;s.cycles.use_adaptive_sampling=True;s.cycles.adaptive_threshold=.018
s.render.resolution_percentage=100;s.render.resolution_x=960;s.render.resolution_y=690;s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=92
s.cycles.use_denoising=False
day=bpy.data.worlds['01-Daybreaks'];over=bpy.data.worlds['02-Overcast'];sol=bpy.data.objects['Soft side sun | still art illumination']
energy=sol.data.energy
cam1=bpy.data.objects['C1 | layered meadow from grass'];cam2=bpy.data.objects['C2 | lower gravel edge']
frames=[]
for name,cam,w,light in [('01-day-meadow.jpg',cam1,day,energy),('02-day-oblique.jpg',cam2,day,energy),('03-overcast-same-meadow.jpg',cam1,over,.18)]:
 s.camera=cam;s.world=w;sol.data.energy=light;s.render.filepath=str(pack/name)
 bpy.ops.render.render(write_still=True)
 frames.append({'file':name,'actual_sha':sha(pack/name),'size':[s.render.resolution_x,s.render.resolution_y],'camera_pos':list(cam.location),'camera_rot':list(cam.rotation_euler),'lens':cam.data.lens,'world':w.name,'sun':light,'cycles_max_samples':s.cycles.samples,'adaptive_threshold':s.cycles.adaptive_threshold,'seed':s.cycles.seed,'denoise':False})
 (pack/'actual-frames.json').write_text(json.dumps(frames,ensure_ascii=False,indent=2))
