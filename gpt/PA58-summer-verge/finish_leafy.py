import bpy,json,struct,hashlib
from pathlib import Path
from mathutils import Vector
P=Path.cwd();O=P/'leafy-final';O.mkdir(exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=str(P/'final'/'SummerVerge-editable.blend'));s=bpy.context.scene;bpy.context.preferences.filepaths.save_version=0
lods=[bpy.data.collections[f'LOD{i} grass geometries']for i in range(2)];opt=[bpy.data.collections[f'LOD{i} optional meadow flowers']for i in range(2)];shared=bpy.data.collections['Shared landscape surface']
m=bpy.data.materials['Composite of CC0 summer grass and natural gravel']
for n in m.node_tree.nodes:
 if n.type=='TEX_IMAGE':
  old=n.image;key=old.name.split('-')[-1].split('.')[0]
  assert key in ['color','normal','rough'],old.name
  im=bpy.data.images.load(str(P/'leafy_surface'/f'leafy-surface-{key}.jpg'));im.colorspace_settings.name='sRGB' if key=='color' else 'Non-Color';n.image=im
  if not old.users:bpy.data.images.remove(old)
m.name='CC0 Leafy Grass + Grass Ground + gravel composite'
for k in range(2):
 for j in range(2):lods[j].hide_render=j!=k;lods[j].hide_viewport=j!=k;opt[j].hide_render=j!=k;opt[j].hide_viewport=j!=k
 bpy.ops.object.select_all(action='DESELECT')
 for o in list(shared.objects)+list(lods[k].objects)+list(opt[k].objects):o.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(O/f'SummerVerge_LOD{k}.glb'),export_format='GLB',use_selection=True,export_texcoords=True,export_yup=True,export_materials='EXPORT',export_extras=True)
 r=(O/f'SummerVerge_LOD{k}.glb').read_bytes();n=struct.unpack_from('<I',r,12)[0];h=json.loads(r[20:20+n]);turf=[m for m in h['meshes'] if m['name'].startswith('CurvedTurf_')]
 assert len(turf)==7 and all(len(m['primitives'])==1 and 'COLOR_0' in m['primitives'][0]['attributes'] for m in turf)
for j in range(2):lods[j].hide_render=j!=0;lods[j].hide_viewport=j!=0;opt[j].hide_render=j!=0;opt[j].hide_viewport=j!=0
s.cycles.samples=40;s.render.resolution_x=900;s.render.resolution_y=600
bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=str(O/'SummerVerge-editable.blend'),compress=True)
for k in range(2):
 for j in range(2):lods[j].hide_render=j!=k;lods[j].hide_viewport=j!=k;opt[j].hide_render=j!=k;opt[j].hide_viewport=j!=k
 s.render.filepath=str(O/f'0{k+1}-edge-LOD{k}.jpg');bpy.ops.render.render(write_still=True)
cam=s.camera;cam.location=(-.15,-.58,.42);cam.rotation_euler=(Vector((-1.10,.10,.02))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.lens=54
for j in range(2):lods[j].hide_render=j!=0;lods[j].hide_viewport=j!=0;opt[j].hide_render=j!=0;opt[j].hide_viewport=j!=0
s.render.filepath=str(O/'03-turf-detail.jpg');bpy.ops.render.render(write_still=True)
