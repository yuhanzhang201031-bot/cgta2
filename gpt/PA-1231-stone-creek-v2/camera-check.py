from pathlib import Path
import bpy,json,hashlib
R=Path(__file__).resolve().parent;P=R.parent/'PA-1231-stone-creek'
def measure(p):
 bpy.ops.wm.open_mainfile(filepath=str(p));S=bpy.context.scene
 return {'cameras':{o.name:{'matrix':[[float(x) for x in a] for a in o.matrix_world],'lens':o.data.lens,'sensor_width':o.data.sensor_width,'clip_start':o.data.clip_start,'clip_end':o.data.clip_end} for o in S.objects if o.type=='CAMERA'},'lights':{o.name:{'matrix':[[float(x) for x in a] for a in o.matrix_world],'energy':o.data.energy,'color':list(o.data.color)} for o in S.objects if o.type=='LIGHT'},'resolution':[S.render.resolution_x,S.render.resolution_y,S.render.resolution_percentage],'samples':S.cycles.samples,'view':S.view_settings.view_transform,'exposure':S.view_settings.exposure}
a=measure(P/'Creek-Arch-editable.blend');b=measure(R/'Creek-v2-editable.blend');assert a==b
q={'matched':True,'settings':a,'before_actual_PA42_images':{n:hashlib.sha256((P/n).read_bytes()).hexdigest() for n in ['01-village-wide.jpg','02-arch-close.jpg']},'render_near':{'size':[1120,700],'sample_count':48},'render_far':{'size':[896,560],'sample_count':28},'limitations':'Near samples fixed same camera and light settings. Far is same overview camera at lower resolution and sampling.'};(R/'camera-check.json').write_text(json.dumps(q,indent=2,ensure_ascii=False));print('Matched camera and lighting settings')
