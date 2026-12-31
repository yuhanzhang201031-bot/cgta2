import bpy,json,hashlib
from pathlib import Path
from array import array
w=Path(__file__).resolve().parent;o=w.parent;root=o.parent;proof=json.loads((o/'bake-proof.json').read_text())
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
bpy.ops.wm.open_mainfile(filepath=str(w/'compact-rock-temp.blend'));s=bpy.context.scene;obj=bpy.data.objects['PA71 | snow-dusted rock 02'];m=obj.data
mat=bpy.data.materials.new('Rock02 compact UV | authored PBR color, normal and roughness');mat.use_nodes=True;ns=mat.node_tree.nodes;lk=mat.node_tree.links;bs=ns.get('Principled BSDF')
pt=w/'portable'
def image(name,non=False):
 p=pt/name;assert sha(p)==proof['portable_maps'][name]['sha256'];im=bpy.data.images.load(str(p));im.colorspace_settings.name='Non-Color' if non else 'sRGB';im.pack();node=ns.new('ShaderNodeTexImage');node.image=im;return node.outputs['Color']
lk.new(image('base-color.png'),bs.inputs['Base Color'])
n=ns.new('ShaderNodeNormalMap');n.space='TANGENT';n.inputs['Strength'].default_value=1;lk.new(image('normal.png',True),n.inputs['Color']);lk.new(n.outputs['Normal'],bs.inputs['Normal'])
mr=image('metallic-roughness.png',True);sep=ns.new('ShaderNodeSeparateColor');sep.mode='RGB';lk.new(mr,sep.inputs[0]);lk.new(sep.outputs['Green'],bs.inputs['Roughness']);lk.new(sep.outputs['Blue'],bs.inputs['Metallic'])
m.materials.clear();m.materials.append(mat)
# Keep original UV in editable .blend; export clone only retains compact render UV.
m.uv_layers['Compact scenic bake UV'].active_render=True;m.uv_layers.active_index=len(m.uv_layers)-1
bpy.ops.outliner.orphans_purge(do_local_ids=True,do_linked_ids=True,do_recursive=True)
bpy.context.preferences.filepaths.save_version=0;bpy.ops.file.pack_all()
for im in bpy.data.images:
 if im.packed_file:im.filepath='//packed/'+im.name
bpy.ops.wm.save_as_mainfile(filepath=str(o/'Snow-dusted-rock-02-close.blend'),compress=True)
# For glTF export, retaining compact UV as sole map avoids renderer texture-coordinate ambiguity.
m.uv_layers.remove(m.uv_layers['Original source scan UV']);m.uv_layers.active_index=0
bpy.ops.object.select_all(action='DESELECT');obj.select_set(True);bpy.context.view_layer.objects.active=obj
bpy.ops.export_scene.gltf(filepath=str(o/'Snow-dusted-rock-02-close.glb'),export_format='GLB',use_selection=True,export_apply=False,export_texcoords=True,export_normals=True,export_tangents=True,export_materials='EXPORT',export_image_format='AUTO',export_yup=True,export_cameras=False,export_lights=False)
print('EXPORTED',sha(o/'Snow-dusted-rock-02-close.glb'),(o/'Snow-dusted-rock-02-close.glb').stat().st_size,flush=True)
