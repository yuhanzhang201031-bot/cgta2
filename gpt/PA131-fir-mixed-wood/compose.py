"""Single decorative fir addition to an independent ordinary PA114 woodland review stage.
No original objects, materials, camera, lights, or ground geometry are edited.
"""
import bpy, math, json, hashlib
from pathlib import Path
import numpy as np
from mathutils import Vector, Matrix
from bpy_extras.object_utils import world_to_camera_view
from mathutils.bvhtree import BVHTree
r=Path.cwd();p=r.parent;pack=r/'pack'
sha=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
old=p/'PA114-forest-boundary/work/PA114-review-stage.blend';fir=p/'PA123-fir-tree/pack/PA123-Fir-LOD0.glb';far=p/'PA123-fir-tree/pack/PA123-Fir-LOD2.glb'
assert sha(old)=='7a4a36b2c93be7ab25e35fb5f27a11be1f07ab3d4ef09861644e1bef8e882ff3'
assert sha(fir)=='6574f63b645d308c8911ebb59faea6523eab2e33867f1c07aa7fe69307f9a814'
assert sha(far)=='f64f0937a4e8c281a60c4fc4c92008108fe7d0bc49f20a767f811b832dc79d23'
bpy.ops.wm.open_mainfile(filepath=str(old));s=bpy.context.scene;bpy.context.preferences.filepaths.save_version=0
flags={c.name:c.hide_viewport for c in bpy.data.collections};oflags={o.name:o.hide_viewport for o in bpy.data.objects}
def visible_all():
 for c in bpy.data.collections:c.hide_viewport=False
 for o in bpy.data.objects:o.hide_viewport=False
 bpy.context.view_layer.update()
def mat_sig(m):
 if not m.use_nodes:return (m.name,tuple(m.diffuse_color))
 n=m.node_tree.nodes;l=m.node_tree.links;ret=[(a.name,a.type, getattr(a,'image',None).name if getattr(a,'image',None) else None,[(i.name,repr(i.default_value) if hasattr(i,'default_value') else None)for i in a.inputs])for a in n]
 # Use stable numeric socket values, not object memory addresses.
 def stable(v):
  if isinstance(v,(int,float,str,bool)):return repr(v)
  try:return repr(tuple(v))
  except:return type(v).__name__
 ret=[(a.name,a.type,getattr(a,'image',None).name if getattr(a,'image',None) else None,[(i.name,stable(i.default_value) if hasattr(i,'default_value') else None)for i in a.inputs])for a in n]
 return (m.name,ret,sorted((q.from_node.name,q.from_socket.name,q.to_node.name,q.to_socket.name)for q in l))
def geom(o):
 m=o.data;v=np.empty(len(m.vertices)*3,np.float32);m.vertices.foreach_get('co',v);lo=np.empty(len(m.loops),np.int32);m.loops.foreach_get('vertex_index',lo)
 h=[v.tobytes(),lo.tobytes(),str(tuple(tuple(x)for x in o.matrix_world)).encode(),str([m.name for m in m.materials]).encode()]
 for u in m.uv_layers:
  a=np.empty(len(u.data)*2,np.float32);u.data.foreach_get('uv',a);h.append(a.tobytes())
 return hashlib.sha256(b''.join(h)).hexdigest()
def static_obj(o):
 return (o.type,tuple(tuple(x)for x in o.matrix_world),o.hide_render, o.data.name if o.data else None)
def old_images():
 return {im.name:hashlib.sha256(im.packed_file.data).hexdigest()for im in bpy.data.images if im.packed_file}
visible_all();obj_before={o.name:static_obj(o)for o in bpy.data.objects};mesh_before={o.name:geom(o)for o in bpy.data.objects if o.type=='MESH'}
mat_before={m.name:hashlib.sha256(repr(mat_sig(m)).encode()).hexdigest()for m in bpy.data.materials}
image_before=old_images()
for c in bpy.data.collections:c.hide_viewport=flags[c.name]
for o in bpy.data.objects:o.hide_viewport=oflags[o.name]
bpy.context.view_layer.update()
cam=s.camera;cam_state=(cam.name,tuple(cam.location),tuple(cam.rotation_euler),cam.data.lens,s.cycles.samples,s.render.resolution_x,s.render.resolution_y)
# A single smaller ordinary fir on existing scenic visual slope, in the opening at the left.
g=bpy.data.objects['PA114 left boundary soft rise']
bvh=BVHTree.FromPolygons([g.matrix_world@v.co for v in g.data.vertices],[list(f.vertices)for f in g.data.polygons])
x,y,scale,angle=-11.8,5.4,.53,.82
pt,*_=bvh.ray_cast(Vector((x,y,5)),Vector((0,0,-1)),10)
assert pt is not None
before=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=str(fir));new=[a for a in bpy.data.objects if a not in before];assert len(new)==2 and all(q.type=='MESH'for q in new)
col=bpy.data.collections.new('PA131 licensed young fir accent — presentation only');s.collection.children.link(col)
for o in new:
 for c in list(o.users_collection):c.objects.unlink(o)
 col.objects.link(o)
bpy.context.view_layer.update()
# Align the unchanged author trunk base to existing static soil. Only the scene placement, not mesh data, changes.
wood=next(o for o in new if 'Bark_Mat'in o.data.materials[0].name)
T=Matrix.Translation((x,y,pt.z))@Matrix.Rotation(angle,4,'Z')@Matrix.Scale(scale,4)
base=[T@wood.matrix_world@v.co for v in wood.data.vertices];z0=min(v.z for v in base)
support=[]
for v in base:
 if v.z>z0+.05:continue
 hit,*_=bvh.ray_cast(Vector((v.x,v.y,5)),Vector((0,0,-1)),10)
 if hit is not None:support.append(hit.z-v.z)
assert support
dz=float(np.median(support))-.009
T=Matrix.Translation((0,0,dz))@T
for j,o in enumerate(new):
 o.name='PA131 young ordinary fir — '+('bark' if o==wood else 'needle clusters');o.matrix_world=T@o.matrix_world
bpy.context.view_layer.update()
projected=[world_to_camera_view(s,cam,o.matrix_world@v.co)for o in new for v in o.data.vertices]
stats={'source_stage_sha256':sha(old),'source_tree_GLBSHA256':sha(fir),'unused_distant_tree_GLBSHA256':sha(far),'author_LOD0_used':True,'why_LOD0':'Small foreground gap allows needle silhouette readable, and source LOD0 avoids distant sparse middle crown in this fixed image. No automatic LOD function. LOD2 is paired only as an optional truly distant source model in PA123, not tested in this composition.','number_of_new_tree_placements':1,'new_model_identities':0,'static_placement_xy_in_art_scene':[x,y],'uniform_scale':scale,'rotation':angle,'soil_surface_z':pt.z,'trunk_visual_contact_median_m':-.009,'contact_samples':len(support),'projection_extent_xy':[[min(v.x for v in projected),min(v.y for v in projected)],[max(v.x for v in projected),max(v.y for v in projected)]],'objects':[]}
for o in new:
 o.data.calc_loop_triangles();stats['objects'].append({'name':o.name,'vertices':len(o.data.vertices),'triangles':len(o.data.loop_triangles),'original_material':o.data.materials[0].name})
assert sum(o['triangles']for o in stats['objects'])==6813
src_manifest=json.loads((p/'PA123-fir-tree/pack/source-files-and-exact-pack.json').read_text())
target={q['sha256']for q in src_manifest['author_Lod_outputs']['0']['material_images_original_bytes_exact']}
sources={hashlib.sha256(n.image.packed_file.data).hexdigest()for o in new for n in o.data.materials[0].node_tree.nodes if n.type=='TEX_IMAGE'and n.image.packed_file}
assert sources==target
stats['source_exact_embedded_original_image_hashes']=sorted(sources)
# Verify every original object, mesh, material, and original packed image remains unchanged.
visible_all();assert all(static_obj(bpy.data.objects[n])==h for n,h in obj_before.items())
assert all(geom(bpy.data.objects[n])==h for n,h in mesh_before.items())
assert all(hashlib.sha256(repr(mat_sig(bpy.data.materials[n])).encode()).hexdigest()==h for n,h in mat_before.items())
assert all(old_images()[n]==h for n,h in image_before.items())
stats.update({'old_objects_exact':len(obj_before),'old_meshes_exact':len(mesh_before),'old_materials_exact':len(mat_before),'old_packed_images_exact':len(image_before),'camera_lights_ground_unchanged':True})
for c in bpy.data.collections:
 if c.name in flags:c.hide_viewport=flags[c.name]
for o in bpy.data.objects:
 if o.name in oflags:o.hide_viewport=oflags[o.name]
assert cam_state==(cam.name,tuple(cam.location),tuple(cam.rotation_euler),cam.data.lens,s.cycles.samples,s.render.resolution_x,s.render.resolution_y)
bpy.context.view_layer.update()
(pack/'composition.json').write_text(json.dumps(stats,indent=2))
bpy.ops.file.pack_all()
bpy.data.libraries.write(filepath=str(pack/'PA131-one-fir-placement.blend'),datablocks={col},fake_user=True,compress=True)
# Preview actual scene before saving a full copy or acceptance; standalone layer is editable Blender source.
s.cycles.samples=16;s.cycles.adaptive_min_samples=8;s.render.resolution_x=700;s.render.resolution_y=455;s.render.filepath=str(r/'draft.jpg');bpy.ops.render.render(write_still=True)
