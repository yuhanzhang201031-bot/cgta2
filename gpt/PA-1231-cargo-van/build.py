import bpy,json,pathlib,math
from mathutils import Matrix,Vector
P=pathlib.Path(__file__).resolve().parent;R=P/'renders';R.mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
for m in bpy.data.materials:pass
def origin_center():
 x=json.loads((P/'inspect-hero.json').read_text())['bounds']
 return Vector(((x[0][0]+x[1][0])/2,(x[0][1]+x[1][1])/2,x[0][2]))
T=Matrix.Rotation(math.pi,4,'Z')@Matrix.Translation(-origin_center())
def roughness_texture(mat,bs,file):
 nt=mat.node_tree;t=nt.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load(str(P/'texture'/file),check_existing=True);t.image.colorspace_settings.name='Non-Color';t.image.pack();nt.links.new(t.outputs['Color'],bs.inputs['Roughness'])
def style(mat):
 if not mat.use_nodes:return
 p=mat.node_tree.nodes.get('Principled BSDF')
 if not p or mat.get('static_visual_style_applied'):return
 mat['static_visual_style_applied']=True
 base=mat.name.split('.')[0]
 if base in ('Paint 1','Livery'):
  # Original unbranded source art, muted slate blue paint. Preserve all physical outline and clearcoat.
  p.inputs['Base Color'].default_value=(.24,.36,.40,1)
  p.inputs['Roughness'].default_value=.32;p.inputs['Metallic'].default_value=.055
  roughness_texture(mat,p,'art-paint-roughness.png')
  mat.diffuse_color=(.24,.36,.40,1)
 if base=='Glass':
  # Exterior-only dark reflective glazing, no simulated cabin or transparent-driving view.
  p.inputs['Alpha'].default_value=1;p.inputs['Base Color'].default_value=(.024,.043,.052,1);p.inputs['Roughness'].default_value=.13;p.inputs['Metallic'].default_value=.15
  mat.diffuse_color=(.024,.043,.052,1)
 if base in ('Tyre','Tyre Tread','Tyre Wall'):
  roughness_texture(mat,p,'art-rubber-roughness.png')
 if base=='License':
  # Blank pale plate only; no text, insignia, country codes or identifiers.
  p.inputs['Base Color'].default_value=(.69,.72,.69,1);mat.diffuse_color=(.69,.72,.69,1)
def import_static(src,name):
 before=set(sc.objects);bpy.ops.import_scene.gltf(filepath=str(P/f'decoded-{src}.glb'))
 allnew=[o for o in sc.objects if o not in before];ms=[o for o in allnew if o.type=='MESH']
 col=bpy.data.collections.new(name);sc.collection.children.link(col)
 # Omit the original hidden cabin mesh: the chosen opaque glazing is static exterior only.
 ms=[o for o in ms if 'interior' not in o.name.lower()]
 mw={o:o.matrix_world.copy() for o in ms}
 for o in ms:
  # Flatten the display nodes into immutable exterior visual meshes. No rig/vehicle data.
  o.parent=None;o.matrix_world=T@mw[o];o.data=o.data.copy();o.data.transform(o.matrix_world);o.matrix_world=Matrix.Identity(4)
  for c in list(o.users_collection):c.objects.unlink(o)
  col.objects.link(o)
  for k in list(o.keys()):del o[k]
  for k in list(o.data.keys()):del o.data[k]
  for mat in o.data.materials:style(mat)
 for o in allnew:
  if o not in ms:bpy.data.objects.remove(o,do_unlink=True)
 return col
c0=import_static('hero','Static exterior LOD0')
c1=import_static('mid','Static exterior LOD1')
for col,fn in [(c0,'Slate-Parcel-LOD0.glb'),(c1,'Slate-Parcel-LOD1.glb')]:
 bpy.ops.object.select_all(action='DESELECT')
 for o in col.objects:o.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(P/fn),export_format='GLB',use_selection=True,export_animations=False,export_skins=False,export_extras=False)
# Editable model-only source, no actual vehicle operational mechanics or game rules.
bpy.context.preferences.filepaths.save_version=0
c0.hide_viewport=False;c0.hide_render=False;c1.hide_viewport=True;c1.hide_render=True
bpy.ops.wm.save_as_mainfile(filepath=str(P/'Slate-Parcel-editable.blend'),compress=True)
print('EXPORT_PASS')
