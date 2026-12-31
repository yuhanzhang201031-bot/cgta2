import bpy, json, struct
from pathlib import Path
import numpy as np
P=Path.cwd();O=P/'final'
O.mkdir(exist_ok=True);bpy.ops.wm.open_mainfile(filepath=str(P/'refined'/'SummerVerge-editable.blend'));s=bpy.context.scene
bpy.context.preferences.filepaths.save_version=0
lods=[bpy.data.collections[f'LOD{i} grass geometries']for i in range(2)];opt=[bpy.data.collections[f'LOD{i} optional meadow flowers']for i in range(2)];shared=bpy.data.collections['Shared landscape surface']
mat=bpy.data.materials.new('Turf blades · per-corner color atlas, single material');mat.use_nodes=True
nd=mat.node_tree.nodes;links=mat.node_tree.links;bs=nd.get('Principled BSDF');bs.inputs['Roughness'].default_value=.83
vcol=nd.new('ShaderNodeVertexColor');vcol.layer_name='BladeColor';links.new(vcol.outputs['Color'],bs.inputs['Base Color'])
for c in lods:
 for o in c.objects:
  if not o.name.startswith('CurvedTurf_'):continue
  m=o.data;palette=np.array([list(a.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value)for a in m.materials],dtype=np.float32)
  rgba=np.empty((len(m.loops),4),np.float32)
  for p in m.polygons:rgba[p.loop_start:p.loop_start+p.loop_total]=palette[p.material_index]
  at=m.color_attributes.new(name='BladeColor',type='FLOAT_COLOR',domain='CORNER');at.data.foreach_set('color',rgba.ravel())
  m.color_attributes.active_color=at
  m.materials.clear();m.materials.append(mat);m.polygons.foreach_set('material_index',[0]*len(m.polygons));m.update()
for k in range(2):
 for j in range(2):lods[j].hide_render=j!=k;lods[j].hide_viewport=j!=k;opt[j].hide_render=j!=k;opt[j].hide_viewport=j!=k
 bpy.ops.object.select_all(action='DESELECT')
 for o in list(shared.objects)+list(lods[k].objects)+list(opt[k].objects):o.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(O/f'SummerVerge_LOD{k}.glb'),export_format='GLB',use_selection=True,export_texcoords=True,export_yup=True,export_materials='EXPORT',export_extras=True)
 # Confirm vertex color present on all turf primitives.
 r=(O/f'SummerVerge_LOD{k}.glb').read_bytes();n=struct.unpack_from('<I',r,12)[0];h=json.loads(r[20:20+n]);turf=[m for m in h['meshes'] if m['name'].startswith('CurvedTurf_')]
 assert len(turf)==7 and all(len(m['primitives'])==1 and 'COLOR_0' in m['primitives'][0]['attributes'] for m in turf)
for j in range(2):lods[j].hide_render=j!=0;lods[j].hide_viewport=j!=0;opt[j].hide_render=j!=0;opt[j].hide_viewport=j!=0
bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=str(O/'SummerVerge-editable.blend'),compress=True)
for k in range(2):
 for j in range(2):lods[j].hide_render=j!=k;lods[j].hide_viewport=j!=k;opt[j].hide_render=j!=k;opt[j].hide_viewport=j!=k
 s.render.filepath=str(O/f'0{k+1}-edge-LOD{k}.jpg');bpy.ops.render.render(write_still=True)
from mathutils import Vector
cam=s.camera;cam.location=(-.15,-.58,.42);cam.rotation_euler=(Vector((-1.10,.10,.02))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.lens=54
for j in range(2):lods[j].hide_render=j!=0;lods[j].hide_viewport=j!=0;opt[j].hide_render=j!=0;opt[j].hide_viewport=j!=0
s.render.filepath=str(O/'03-turf-detail.jpg');bpy.ops.render.render(write_still=True)
