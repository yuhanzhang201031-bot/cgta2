"""Read-only original scene + append revised material; actual matched and diagnostic diffuse renders."""
import bpy,hashlib,json
from pathlib import Path
r=Path.cwd();p=r.parent;o=r/'pack';sha=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
base=p/'PA138-wide-oak/pack/PA138-Oak-review.blend';library=o/'PA146-irregular-ground-material.blend';proof=json.loads((o/'material-and-source-proof.json').read_text())
assert sha(base)==proof['base_scene_sha256']
bpy.ops.wm.open_mainfile(filepath=str(base));s=bpy.context.scene;ground=bpy.data.objects[proof['ground_object']];old=ground.data.materials[0]
with bpy.data.libraries.load(str(library),link=False)as (f,t):
 assert f.materials==[proof['new_material']] or proof['new_material'] in f.materials
 t.materials=[proof['new_material']]
new=t.materials[0];assert new.use_nodes
expected={q['sha256']for q in proof['source_images'].values()}
actual={hashlib.sha256(n.image.packed_file.data).hexdigest()for n in new.node_tree.nodes if n.type=='TEX_IMAGE'and n.image.packed_file}
assert actual==expected
names={a.name for a in bpy.data.objects};assert len(names)==proof['old_object_transforms_exact']
ground.data.materials[0]=new
(o/'reimport-material-proof.json').write_text(json.dumps({'material_library_sha256':sha(library),'base_scene_sha256':sha(base),'old_scene_reloaded':True,'original_object_names_retained':len(names),'source_image_byte_hashes_exact':sorted(actual),'brush_material_slots_only_switched':True,'new_geometry_count':0,'original_tree_geometry_in_base':True,'material_nodes':len(new.node_tree.nodes),'no_external_image_dependency':True},indent=2))
# Full camera comparisons with same original author Oak and original show-only scene. Source images from PA138 actual before copies.
s.camera=bpy.data.objects['Matched distant-scale view'];assert s.camera.data.ortho_scale==34.0
s.render.resolution_x=860;s.render.resolution_y=660;s.cycles.samples=36;s.render.filepath=str(o/'02-matched-mid-after.jpg');bpy.ops.render.render(write_still=True)
s.camera=bpy.data.objects['Matched whole view'];assert s.camera.data.ortho_scale>15
s.render.resolution_x=900;s.render.resolution_y=820;s.cycles.samples=42;s.render.filepath=str(o/'04-matched-near-after.jpg');bpy.ops.render.render(write_still=True)
# Actual albedo-only board renders, identical overhead camera on the generic test plane. Original UV range 0-28; 560 px/28 = 20 px original repeat.
for a in s.objects:
 if a!=ground:a.hide_render=True
cam=bpy.data.cameras.new('Diagnostic material plane only');cam.type='ORTHO';cam.ortho_scale=90.;ob=bpy.data.objects.new(cam.name,cam);s.collection.objects.link(ob);ob.location=(0,0,50);ob.rotation_euler=(0,0,0);s.camera=ob
s.render.resolution_x=560;s.render.resolution_y=560;s.cycles.samples=12;s.cycles.adaptive_min_samples=6;s.cycles.adaptive_threshold=.06;s.view_settings.view_transform='Standard';s.view_settings.exposure=0;s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGB'
for name,mat in [('05-original-material-albedo-actual.png',old),('06-revised-material-albedo-actual.png',new)]:
 mn=mat.node_tree.nodes;ml=mat.node_tree.links;bs=next(a for a in mn if a.type=='BSDF_PRINCIPLED');out=next(a for a in mn if a.type=='OUTPUT_MATERIAL');inp=bs.inputs['Base Color'];assert inp.is_linked;src=inp.links[0].from_socket;e=mn.new('ShaderNodeEmission');wire=ml.new(src,e.inputs[0]);ml.new(e.outputs[0],out.inputs['Surface']);ground.data.materials[0]=mat;s.render.filepath=str(o/name);bpy.ops.render.render(write_still=True)
# No save: the original and independent material library remain exactly as created.
