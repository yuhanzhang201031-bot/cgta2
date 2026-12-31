from pathlib import Path
import bpy,json
from mathutils import Vector
P=Path(__file__).resolve().parent;bpy.ops.wm.open_mainfile(filepath=str(P/'CrossHeight-Lineup.blend'));sc=bpy.context.scene
prefix=('Curtained pane amber','Curtained windows','Office interior shade');fixtures=('Warm opal lighting','Porcelain warm sconce','Entrance warm glass')
changes=[]
for m in bpy.data.materials:
 if not m.use_nodes or not m.name.startswith(prefix+fixtures):continue
 b=next((x for x in m.node_tree.nodes if x.type=='BSDF_PRINCIPLED'),None)
 if not b:continue
 before={'emission_color':list(b.inputs['Emission Color'].default_value),'emission_strength':b.inputs['Emission Strength'].default_value}
 color=list(b.inputs['Base Color'].default_value);b.inputs['Emission Color'].default_value=color;b.inputs['Emission Strength'].default_value=2.0 if m.name.startswith(prefix) else 2.8
 changes.append({'material':m.name,'day_imported_state':before,'night_visual_override':{'emission_color':color,'emission_strength':float(b.inputs['Emission Strength'].default_value)}})
sun=bpy.data.objects['Warm sunlight'];fill=bpy.data.objects['Diffuse blue sky'];bg=sc.world.node_tree.nodes.get('Background')
sun.data.energy=.53;sun.data.color=(1,.58,.34);fill.data.energy=420;bg.inputs[0].default_value=(.17,.28,.47,1);bg.inputs[1].default_value=.36
cam=sc.camera;cam.data.lens=37
def show(sel):
 for c in bpy.data.collections:
  if c.name.startswith(('PA32-L','PA38-L','PA43-L')):
   on=c.name.split(' | ')[0] in sel;c.hide_render=not on;c.hide_viewport=not on
def pose(near):
 cam.location=(52,-207,83) if near else (110,-369,151);p=(0,0,25) if near else (0,0,26);cam.rotation_euler=(Vector(p)-cam.location).to_track_quat('-Z','Y').to_euler()
for name,near,sel in [('05-Mid-night.jpg',True,['PA32-L1','PA38-L1','PA43-L1']),('06-Distant-night-ultra.jpg',False,['PA32-L1','PA38-L1','PA43-L2']),('07-Distant-night-LOD1-reference.jpg',False,['PA32-L1','PA38-L1','PA43-L1'])]:
 show(sel);pose(near);sc.render.filepath=str(P/name);bpy.ops.render.render(write_still=True)
(P/'night-preview.json').write_text(json.dumps({'note':'Original day GLB emission color is premultiplied by day factor. Reconstructed night visual appearance by assigning original warm base color as emission color, strength 2.0 on preview scene material copies. This is not a night system or edit to source GLBs. Saved editable scene retains daytime; rerun this script to preview night.','changed_preview_materials':changes,'far_pair_same_pose':True},indent=2)+'\n')
a=json.loads((P/'audit.json').read_text());a['render_sets']['07-Distant-night-LOD1-reference.jpg']=a['render_sets']['03-Distant-LOD1.jpg'];a['night_preview_note']='See night-preview.json; only preview material copies reassigned emission color to original BaseColor and raised strength. Source GLBs unchanged.';(P/'audit.json').write_text(json.dumps(a,indent=2)+'\n')
