import bpy,json
from pathlib import Path
from mathutils import Vector
P=Path(__file__).resolve().parent;B=P.parent/'PA-1231-rainline-curb'
bpy.ops.wm.open_mainfile(filepath=str(B/'Rainline-Curb-PA82.blend'))
s=bpy.context.scene;s.frame_set(2)
c=bpy.data.cameras.new('PA92 camera evaluated metadata');ob=bpy.data.objects.new('PA92 camera evaluated metadata',c);s.collection.objects.link(ob);ob.location=(22.65,-12.82,1.12);ob.rotation_euler=(Vector((21.20,-14.18,.13))-ob.location).to_track_quat('-Z','Y').to_euler();c.lens=36;s.camera=ob;bpy.context.view_layer.update()
p=P/'settings.json';r=json.loads(p.read_text());r['camera_matrix']=[[float(v) for v in a] for a in ob.matrix_world];r['camera_matrix_record_note']='Evaluated Blender dependency graph after setting the same temporary camera; original first metadata read was before graph update. Both actual renders used the evaluated camera.'
p.write_text(json.dumps(r,indent=2)+'\n')
