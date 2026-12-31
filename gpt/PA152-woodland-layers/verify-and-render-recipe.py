"""Reopen the self-contained static scene, verify source-mesh/texture integrity and render sunlight/shade views."""
import bpy,hashlib,json
import numpy as np
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree
r=Path.cwd();p=r.parent;o=r/'pack';sha=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
proof=json.loads((o/'source-and-scene-proof.json').read_text());blend=o/'PA152-WoodlandLayers-editable.blend'
bpy.ops.wm.open_mainfile(filepath=str(blend));s=bpy.context.scene;bpy.context.view_layer.update()
def meshhash(m):
 v=np.empty(len(m.vertices)*3,np.float32);m.vertices.foreach_get('co',v);l=np.empty(len(m.loops),np.int32);m.loops.foreach_get('vertex_index',l);bs=[v.tobytes(),l.tobytes()]
 for u in m.uv_layers:
  a=np.empty(len(u.data)*2,np.float32);u.data.foreach_get('uv',a);bs.append(a.tobytes())
 return hashlib.sha256(b''.join(bs)).hexdigest()
for n,v in proof['reused_model_mesh_hashes'].items():assert meshhash(bpy.data.meshes[n])==v
expected=set()
for k,a in proof['source_assets'].items():
 if 'relative_source'in a:
  f=p/a['relative_source'];assert sha(f)==a['sha256']
 for h in a.get('image_source_sha256',[]):expected.add(h)
 for v in a.get('source_images',{}).values():expected.add(v['sha256'])
 for name,v in a.get('source_file_hashes',{}).items():
  f=p/name;assert sha(f)==v['sha256']
  if f.suffix.lower() in ('.jpg','.png','.jpeg'):expected.add(v['sha256'])
# Every actually referenced image packed; exact known source bytes, old source files untouched.
images={}
for m in bpy.data.materials:
 if not m.use_nodes:continue
 for n in m.node_tree.nodes:
  if n.type=='TEX_IMAGE'and n.image:
   im=n.image;assert im.packed_file is not None,im.name
   images[im.name]={'sha256':hashlib.sha256(im.packed_file.data).hexdigest(),'bytes':len(im.packed_file.data),'dimensions':list(im.size),'colorspace':im.colorspace_settings.name}
assert all(v['sha256']in expected for v in images.values()),set(v['sha256']for v in images.values())-expected
assert len(set(v['sha256']for v in images.values()))==len(set((v['sha256'],v['colorspace'])for v in images.values()))
# Confirm the independent material uses exactly six licensed source images & existing visible static ground grid.
g=bpy.data.objects['Generic ordinary woodland art swatch'];m=g.data.materials[0]
assert m.name=='PA146 – irregular leaf and earth photo-scan blend'
G={hashlib.sha256(n.image.packed_file.data).hexdigest()for n in m.node_tree.nodes if n.type=='TEX_IMAGE'and n.image}
assert G=={v['sha256']for v in proof['source_assets']['ground']['source_images'].values()}
objs=[x for x in s.objects if x.type=='MESH']
for a in objs:a.data.calc_loop_triangles()
assert len(s.objects)==proof['object_count'] and sum(len(a.data.loop_triangles)for a in objs)==proof['expanded_mesh_triangles']
# Recorded nearest root visually supported at low source vertex samples (not collision/physics).
tree=[q['nearest_abs_support_gap_m']for q in proof['placements']if q['kind']=='tree'];plant=[q['nearest_abs_support_gap_m']for q in proof['placements']if q['kind']=='plant'];assert max(tree)<.025 and max(plant)<.025
verify={'scene_sha256':sha(blend),'actual_reopened_blender_version':bpy.app.version_string,'original_source_file_hashes_reverified':True,'visible_reused_mesh_geometryUV_exact_count':len(proof['reused_model_mesh_hashes']),'all_used_images_packed_and_source_sha_exact_count':len(images),'packed_images':images,'source_image_count_unique':len(set(q['sha256']for q in images.values())),'all_ground_source_six_sha_exact':True,'object_total':len(s.objects),'expanded_triangles':proof['expanded_mesh_triangles'],'unique_triangles':proof['unique_mesh_triangles'],'tree_low_visual_support_max_gap_m':max(tree),'plant_low_visual_support_max_gap_m':max(plant),'actual_art_scene_only':True}
(o/'reopen-and-source-proof.json').write_text(json.dumps(verify,indent=2))
c1=bpy.data.objects['C1 lower fern and mixed grove'];c2=bpy.data.objects['C2 shaded branch and fir view']
sun=bpy.data.objects['Filtered warm daylight'];fill=bpy.data.objects['Soft blue sky fill'];rim=bpy.data.objects['Soft background fill'];bg=s.world.node_tree.nodes['Background']
# 2 fixed camera positions, 2 actual static lights. No source file change here.
# Keep full-resolution real render evidence compact without altering rendered pixel content afterward.
s.render.resolution_x=960;s.render.resolution_y=690;s.render.image_settings.quality=89;s.cycles.samples=48;s.cycles.adaptive_min_samples=14;s.cycles.adaptive_threshold=.04;s.cycles.use_denoising=False
for i,weather in enumerate(['filtered-day','soft-overcast']):
 if i==0:
  bg.inputs[0].default_value=(.56,.68,.84,1);bg.inputs[1].default_value=.52;sun.data.energy=1.85;sun.data.angle=.16;sun.data.color=(1,.94,.82);fill.data.energy=800;rim.data.energy=1100
 else:
  bg.inputs[0].default_value=(.74,.82,.94,1);bg.inputs[1].default_value=.78;sun.data.energy=.28;sun.data.angle=.64;sun.data.color=(.91,.96,1);fill.data.energy=650;rim.data.energy=850
 for k,c in enumerate([c1,c2],1):
  s.camera=c;s.render.filepath=str(o/f'{i*2+k:02}-{weather}-camera-{k}.jpg');bpy.ops.render.render(write_still=True)
