from pathlib import Path
import bpy,json,hashlib
from mathutils import Vector
P=Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(P/'HelioArc.blend'));bpy.context.preferences.filepaths.save_version=0;sc=bpy.context.scene;c0=bpy.data.collections['LOD0 / Helio Arc'];c1=bpy.data.collections['LOD1 / Helio Arc']
names=['L1 / Rounded roof parapet','L1 / Continuous top metal coping','L1 / Atrium upper dark coping']
changes=[]
near_sha=hashlib.sha256((P/'HelioArc-LOD0.glb').read_bytes()).hexdigest();far_before=hashlib.sha256((P/'HelioArc-LOD1.glb').read_bytes()).hexdigest()
for o in c1.objects:
 if not any(o.name.startswith(n) for n in names):continue
 old=o.data;v=[tuple(x.co) for x in old.vertices];f=[tuple(x.vertices) for x in old.polygons];assert len(v)%8==0 and len(f)==len(v)//8*3,(o.name,len(v),len(f))
 for i in range(0,len(v),8):
  f.extend([tuple(i+j for j in a) for a in [(4,7,6,5),(0,4,5,1),(3,2,6,7)]])
 me=bpy.data.meshes.new(old.name+' / restored roof faces');me.from_pydata(v,[],f);me.update()
 for m in old.materials:me.materials.append(m)
 o.data=me
 if old.uv_layers:
  uv=me.uv_layers.new(name='Material repeat');S=3.1 if me.materials[0].name=='Fine limestone' else 2.35
  for p in me.polygons:
   a=max(range(3),key=lambda k:abs(p.normal[k]))
   for li in p.loop_indices:
    q=me.vertices[me.loops[li].vertex_index].co;uv.data[li].uv=((q.y if a==0 else q.x)/S,(q.y if a==2 else q.z)/S)
 changes.append({'object':o.name,'added_faces':len(f)-len(old.polygons),'unchanged_vertices':len(v)})
assert len(changes)>=3,changes
def show(c):
 for q in [c0,c1]:q.hide_render=q!=c;q.hide_viewport=q!=c
show(c1);bpy.ops.object.select_all(action='DESELECT')
for o in c1.objects:o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(P/'HelioArc-LOD1.glb'),export_format='GLB',use_selection=True,export_animations=False,export_extras=True,export_texcoords=True)
assert hashlib.sha256((P/'HelioArc-LOD0.glb').read_bytes()).hexdigest()==near_sha
(P/'roof-repair.json').write_text(json.dumps({'changed_far_roof_objects':changes,'near_GLBSHA256_unchanged':near_sha,'far_before_SHA256':far_before,'far_after_SHA256':hashlib.sha256((P/'HelioArc-LOD1.glb').read_bytes()).hexdigest()},indent=2)+'\n')
# Exact camera and lighting in saved .blend; final near pictures from last reframe remain valid.
o=sc.camera;cam=o.data
bg=sc.world.node_tree.nodes.get('Background');sun=bpy.data.objects['Warm daylight'];fill=bpy.data.objects['Cool bounced daylight'];lobby=bpy.data.objects['Lobby warm spill'];warm=[m for m in bpy.data.materials if m.name.startswith('Office interior shade')];opal=bpy.data.materials['Entrance warm glass']
def lighting(night):
 sun.data.energy=.50 if night else 3.20;sun.data.color=(1,.57,.36) if night else (1,.83,.66);fill.data.energy=290 if night else 3300;bg.inputs[0].default_value=(.16,.25,.46,1) if night else (.54,.65,.73,1);bg.inputs[1].default_value=.31 if night else .55;lobby.data.energy=460 if night else 12
 for m in warm+[opal]:m.node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value=(2.0 if m in warm else 2.9) if night else .06
show(c0);lighting(False);bpy.ops.wm.save_as_mainfile(filepath=str(P/'HelioArc.blend'),compress=True)
for night,name in [(False,'02-Far-day.jpg'),(True,'04-Far-night.jpg')]:
 show(c1);lighting(night);sc.render.filepath=str(P/name);bpy.ops.render.render(write_still=True)
show(c0);lighting(False);cam.type='PERSP';cam.lens=36;o.location=(11,-28,5.3);o.rotation_euler=(Vector((0,-5.5,5.0))-o.location).to_track_quat('-Z','Y').to_euler();sc.render.resolution_x=1280;sc.render.resolution_y=820;sc.cycles.samples=24;sc.render.filepath=str(P/'06-Lobby-detail.jpg');bpy.ops.render.render(write_still=True)
