"""Render isolated civilian artwork scene from independent static viewpoints."""
from pathlib import Path
import bpy,os,json,hashlib
R=Path(__file__).resolve().parent;F=R/'PA154-parked-street-art.blend';O=R/'renders';O.mkdir(exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=str(F));S=bpy.context.scene
preview=os.getenv('PA154_PREVIEW')=='1'
ids=[int(x) for x in os.getenv('PA154_CAMERAS','1,2' if not preview else '1,2,3').split(',')]
S.render.resolution_x=900 if preview else 1480;S.render.resolution_y=560 if preview else 920;S.render.resolution_percentage=100;S.cycles.samples=12 if preview else 52
S.cycles.use_denoising=False;S.render.threads_mode='FIXED';S.render.threads=3;S.render.image_settings.file_format='JPEG';S.render.image_settings.quality=93
records=[]
for i in ids:
 cam=next(x for x in S.objects if x.type=='CAMERA' and x.name.startswith(f'PA154 0{i} '));S.camera=cam
 fn=O/f'{"preview" if preview else "actual"}-{i:02d}.jpg';S.render.filepath=str(fn);bpy.ops.render.render(write_still=True)
 records.append({'name':fn.name,'sha256':hashlib.sha256(fn.read_bytes()).hexdigest(),'camera':cam.name,'position':list(cam.location),'rotation':list(cam.rotation_euler),'lens':cam.data.lens,'samples':S.cycles.samples,'resolution':[S.render.resolution_x,S.render.resolution_y],'actual_blender_render':True})
(R/('preview-records.json' if preview else 'render-records.json')).write_text(json.dumps(records,indent=2,ensure_ascii=False));print('RENDER_PASS')
