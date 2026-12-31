"""Actual independent render at small intended on-screen size plus opacity mask; don't modify saved stage."""
import bpy,hashlib,json
from pathlib import Path
from mathutils import Vector
r=Path.cwd();p=r/'pack';bpy.ops.wm.open_mainfile(filepath=str(p/'PA138-Oak-review.blend'));s=bpy.context.scene
cols=[bpy.data.collections[n]for n in ['Original author Oak — exact near','Adapted Oak — distant only']]
# Reopen self-contained editor; confirm original 3 encoded source images packed in both author materials.
source=json.loads((p/'geometry-and-source-proof.json').read_text())
imgs={q['sha256']for q in source['original_encoded_images_unchanged']}
for c in cols:
 assert len([o for o in c.objects if o.type=='MESH'])==2
 packed={hashlib.sha256(n.image.packed_file.data).hexdigest()for o in c.objects if o.type=='MESH'for n in o.data.materials[0].node_tree.nodes if n.type=='TEX_IMAGE'and n.image.packed_file}
 assert packed==imgs
# Projection size: no atlas crop or post-resize; actual render with smaller visual object.
s.camera=bpy.data.objects['Matched distant-scale view'];s.camera.data.ortho_scale=72.;s.render.resolution_x=900;s.render.resolution_y=660;s.cycles.samples=28;s.cycles.adaptive_min_samples=10;s.cycles.adaptive_threshold=.04;s.cycles.use_denoising=False
# This is a generic neutral art stage; farther ground edges are deliberate; no placement/navigation functionality.
for i,c in enumerate(cols):
 for k,q in enumerate(cols):q.hide_render=q.hide_viewport=k!=i
 s.render.filepath=str(p/f'0{5+i}-small-projection-{"original"if i==0 else"distant"}.jpg');bpy.ops.render.render(write_still=True)
# Whole-view silhouette measurement, opacity branch identical; no save of this temporary pass.
s.camera=bpy.data.objects['Matched whole view'];s.render.resolution_x=560;s.render.resolution_y=510;s.cycles.samples=12;s.cycles.adaptive_min_samples=5;s.view_settings.view_transform='Standard';s.view_settings.exposure=0;s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGB';s.world.node_tree.nodes['Background'].inputs[0].default_value=(0,0,0,1);s.world.node_tree.nodes['Background'].inputs[1].default_value=0
for q in bpy.data.collections['Neutral static art review'].objects:
 if q.type!='CAMERA':q.hide_render=True
for mat in {o.data.materials[0]for o in cols[0].objects if o.type=='MESH'}:
 n=mat.node_tree.nodes;l=mat.node_tree.links;bs=next(q for q in n if q.type=='BSDF_PRINCIPLED');out=n.get('Material Output');e=n.new('ShaderNodeEmission');e.inputs[0].default_value=(1,1,1,1);e.inputs[1].default_value=1
 if 'Oak_Bark'in mat.name:l.new(e.outputs[0],out.inputs['Surface'])
 else:
  a=bs.inputs['Alpha'].links[0].from_socket;mix=n.new('ShaderNodeMixShader');tr=n.new('ShaderNodeBsdfTransparent');l.new(a,mix.inputs[0]);l.new(tr.outputs[0],mix.inputs[1]);l.new(e.outputs[0],mix.inputs[2]);l.new(mix.outputs[0],out.inputs['Surface'])
for i,c in enumerate(cols):
 for k,q in enumerate(cols):q.hide_render=q.hide_viewport=k!=i
 s.render.filepath=str(p/f'actual-opacity-{"original"if i==0 else"distant"}.png');bpy.ops.render.render(write_still=True)
