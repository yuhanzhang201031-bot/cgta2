"""Re-open compact stage and locally reconstructed scene, verify dependencies in scene, and render final two camera views."""
from pathlib import Path
import bpy,json
from mathutils import Vector
P=Path(__file__).resolve().parent;O=P/'output';W=P/'work'
proof=json.loads((O/'assembly-proof.json').read_text());meta={}
def camera_fix():
 s=bpy.context.scene
 c=bpy.data.objects['PA91 pedestrian street view'];c.location=(5,-58,2.7);c.rotation_euler=(Vector((-20,-38,4.8))-c.location).to_track_quat('-Z','Y').to_euler();c.data.lens=28
 s.camera=bpy.data.objects['PA91 quarter panorama'];s.render.resolution_x=1360;s.render.resolution_y=820;s.cycles.samples=36;s.render.resolution_percentage=100
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.open_mainfile(filepath=str(O/'PA91-quarter-template.blend'));camera_fix()
s=bpy.context.scene;place=[o for o in s.objects if o.name.startswith('PA91 placement | ')];trees=[o for o in s.objects if o.name.startswith('PA91 tree reference | ')]
assert len(place)==7 and len(trees)==7 and all(not o.children for o in place) and all(o.instance_collection is None for o in trees)
assert all(o.name.startswith('PA91 stage | ') for o in s.objects if o.type=='MESH')
meta['template']={'building_placeholder_count':len(place),'tree_placeholder_count':len(trees),'stage_meshes':sum(o.type=='MESH'for o in s.objects),'no_original_asset_meshes':True}
bpy.ops.wm.save_as_mainfile(filepath=str(O/'PA91-quarter-template.blend'),compress=True)
bpy.ops.wm.open_mainfile(filepath=str(W/'PA91-assembled-local.blend'));camera_fix();bpy.context.view_layer.update();s=bpy.context.scene
def desc(o):
 return [x for c in o.children for x in [c]+desc(c)]
def bounds(obs):
 lo=[float('inf')]*3;hi=[-float('inf')]*3
 for o in obs:
  if o.type!='MESH':continue
  for v in o.data.vertices:
   q=o.matrix_world@v.co
   for j in range(3):lo[j]=min(lo[j],q[j]);hi[j]=max(hi[j],q[j])
 return [lo,hi]
def tri(obs):
 n=0
 for o in obs:
  if o.type=='MESH':o.data.calc_loop_triangles();n+=len(o.data.loop_triangles)
 return n
final=[]
for g in proof['groups']:
 k=g['key']
 if k=='maple-prop':continue
 root=bpy.data.objects['PA91 placement | '+k];meshes=[o for o in desc(root) if o.type=='MESH']
 assert len(meshes)==g['source_meshes'] and tri(meshes)==g['model_triangles']
 b=bounds(meshes);err=max(abs(a-b)for x,y in zip(b,g['placed_bounds'])for a,b in zip(x,y));assert err<1e-5
 final.append({'key':k,'reopened_mesh_count':len(meshes),'reopened_triangles':tri(meshes),'bounds_difference_max':err})
trees=[o for o in s.objects if o.name.startswith('PA91 tree reference | ')];assert len(trees)==7 and len({o.instance_collection for o in trees})==1
coll=trees[0].instance_collection;assert coll and tri(coll.objects)==16518
packed=[{'name':i.name,'size':list(i.size),'packed':bool(i.packed_file)} for i in bpy.data.images if i.source=='FILE' and i.size[0]>0];assert packed and all(x['packed'] for x in packed)
meta['assembled']={'building_member_count':len(final),'building_groups':6,'reopened_group_checks':final,'tree_linked_instances':len(trees),'tree_source_triangles':tri(coll.objects),'packed_images':packed,'no_missing_texture_in_original_import':True}
meta['render_settings']={'renderer':'Blender '+bpy.app.version_string+' Cycles CPU','samples':36,'width':1360,'height':820,'camera_views':['PA91 quarter panorama','PA91 pedestrian street view'],'note':'Actual still renders of reopened local art scene, not game.'}
(O/'reopened-verification.json').write_text(json.dumps(meta,indent=2))
j=json.loads((O/'stage-layout.json').read_text());j['camera_choices']['near']=list(bpy.data.objects['PA91 pedestrian street view'].location);j['camera_choices']['near_target']=[-20,-38,4.8];j['camera_choices']['near_lens_mm']=28
(O/'stage-layout.json').write_text(json.dumps(j,indent=2))
bpy.ops.wm.save_as_mainfile(filepath=str(W/'PA91-assembled-local.blend'),compress=True)
for k,name in [('PA91 quarter panorama','01-overall-quarter'),('PA91 pedestrian street view','02-street-level')]:
 s.camera=bpy.data.objects[k];s.render.filepath=str(O/(name+'.jpg'));bpy.ops.render.render(write_still=True)
